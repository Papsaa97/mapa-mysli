import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  AXES,
  DEMO_ANSWERS,
  getDemoAnswers,
  getQuestionsForMode,
} from '../../src/data/questions';
import { buildMindMapReport } from '../../src/engine/archetypes';
import {
  buildExportFilename,
  compareReports,
  exportReportToJson,
  exportReportToMarkdown,
  parseImportedReportJson,
  triggerFileDownload,
} from '../../src/utils/export';
import {
  MAX_HISTORY_ITEMS,
  STORAGE_KEYS,
  clearDraft,
  clearHistory,
  deleteFromHistory,
  loadDraft,
  loadHistory,
  loadTheme,
  reconstructReport,
  saveDraft,
  saveReportToHistory,
  saveTheme,
} from '../../src/utils/storage';
import {
  AXIS_IDS,
  type AnswerMap,
  type SavedReportRecord,
} from '../../src/types/mindMap';

function buildUniformAnswers(mode: 'quick' | 'deep', value: 1 | 2 | 3 | 4 | 5): AnswerMap {
  const answers: AnswerMap = {};
  for (const q of getQuestionsForMode(mode)) {
    answers[q.id] = q.reverse ? ((6 - value) as 1 | 2 | 3 | 4 | 5) : value;
  }
  return answers;
}

describe('exportReportToMarkdown', () => {
  it('renders complete Czech Markdown with metadata, archetype, 8-axis table respecting Axis 1 polarity, all 3 open bands, contrasts, strengths, challenges, and disclaimer', () => {
    const report = buildMindMapReport(DEMO_ANSWERS, {
      mode: 'deep',
      isDemo: true,
      id: 'md-test-01',
      completedAt: new Date('2026-06-15T10:30:00.000Z'),
    });

    const md = exportReportToMarkdown(report);

    expect(md).toContain('# Mapa Mysli – Profil osobnosti a způsobu myšlení');
    expect(md).toContain('Hloubkový profil (64 z 64 otázek)');
    expect(md).toContain('Ukázkový profil');
    expect(md).toContain('## 1. Syntetizovaný archetyp');
    expect(md).toContain('Strategický průzkumník');
    expect(md).toContain('## 2. Přehled 8 bipolárních os');

    // Verify Axis 1 (honesty) polarity in table: left=Přímý a férový (72 %), right=Strategický a ambiciózní (28 %)
    expect(md).toContain(
      '| Poctivost a pokora | Přímý a férový (72 %) | Strategický a ambiciózní (28 %) | 72 % | Vysoké |',
    );

    // Every axis appears in overview table and deep-dive with all 3 bands visible
    for (const axis of AXES) {
      expect(md).toContain(axis.name);
      expect(md).toContain(axis.bands.low.title);
      expect(md).toContain(axis.bands.balanced.title);
      expect(md).toContain(axis.bands.high.title);
    }

    // Active band marker appears exactly 8 times (once per axis)
    const activeMarkers = md.match(/► Vaše pásmo/g) ?? [];
    expect(activeMarkers).toHaveLength(8);

    // Contrasts, 3 strengths, 3 challenges + solutions, disclaimer
    expect(md).toContain('## 4. Vnitřní kontrasty a synergie');
    for (const contrast of report.synthesis.contrasts) {
      expect(md).toContain(contrast.title);
      expect(md).toContain(contrast.practicalTip);
    }
    expect(md).toContain('## 5. Klíčové silné stránky a priority myšlení');
    for (const strength of report.synthesis.strengths) {
      expect(md).toContain(strength.title);
    }
    expect(md).toContain('## 6. Potenciální výzvy a praktická řešení');
    for (const challenge of report.synthesis.challenges) {
      expect(md).toContain(challenge.title);
      expect(md).toContain(challenge.risk);
      expect(md).toContain(challenge.solution);
    }
    expect(md).toContain('## Poznámka k interpretaci');
    expect(md).toContain('nepředstavuje klinickou');
    expect(md.endsWith('\n')).toBe(true);
  });

  it('notes incomplete profile when not all questions are answered', () => {
    const partial = buildMindMapReport(
      { q01: 4, q02: 2 },
      { mode: 'quick', id: 'partial-1' },
    );
    const md = exportReportToMarkdown(partial);
    expect(md).toContain('Neúplný profil');
    expect(md).toContain('2 z 32 otázek');
  });

  it('uses Czech "neuvedeno" fallback for invalid or empty completedAtIso and escapes backslashes before pipes in table cells', () => {
    const base = buildMindMapReport(DEMO_ANSWERS, {
      mode: 'deep',
      id: 'md-edge-01',
    });

    const invalidDateMd = exportReportToMarkdown({
      ...base,
      completedAtIso: 'not-a-date',
    });
    expect(invalidDateMd).toContain('- **Datum vyhodnocení:** neuvedeno');
    expect(invalidDateMd).not.toContain('not-a-date');

    const emptyDateMd = exportReportToMarkdown({
      ...base,
      completedAtIso: '',
    });
    expect(emptyDateMd).toContain('- **Datum vyhodnocení:** neuvedeno');
    expect(emptyDateMd).not.toMatch(/- \*\*Datum vyhodnocení:\*\*\s*\n/);

    const escapedCellReport = {
      ...base,
      scoring: {
        ...base.scoring,
        axes: base.scoring.axes.map((axis, idx) =>
          idx === 0
            ? {
                ...axis,
                bandLabel: 'Vysoké \\| broken' as typeof axis.bandLabel,
              }
            : axis,
        ),
      },
    };
    const escapedMd = exportReportToMarkdown(escapedCellReport);
    const honestyRow = escapedMd
      .split('\n')
      .find((line) => line.startsWith('| Poctivost a pokora |'));
    expect(honestyRow).toBeDefined();
    expect(honestyRow).toContain('Vysoké \\\\\\| broken');
    // Count unescaped column delimiters (a | preceded by an even number of backslashes)
    const unescapedPipes = (honestyRow ?? '').match(/(?<!\\)(?:\\\\)*\|/g) ?? [];
    expect(unescapedPipes).toHaveLength(6);
  });
});

describe('exportReportToJson and parseImportedReportJson', () => {
  it('round-trips deep and quick reports cleanly with optional label preserved', () => {
    const deepReport = buildMindMapReport(DEMO_ANSWERS, {
      mode: 'deep',
      isDemo: true,
      id: 'roundtrip-deep',
      completedAt: new Date('2026-05-10T08:15:00.000Z'),
    });

    const deepJson = exportReportToJson(deepReport, '  Jarní měření 2026  ');
    const importedDeep = parseImportedReportJson(deepJson);

    expect(importedDeep.ok).toBe(true);
    if (importedDeep.ok) {
      expect(importedDeep.report.id).toBe('roundtrip-deep');
      expect(importedDeep.report.mode).toBe('deep');
      expect(importedDeep.report.isDemo).toBe(true);
      expect(importedDeep.report.completedAtIso).toBe('2026-05-10T08:15:00.000Z');
      expect(importedDeep.report.scoring.profileVector).toEqual(
        deepReport.scoring.profileVector,
      );
      expect(importedDeep.report.synthesis.archetypeMatch.primary.id).toBe(
        deepReport.synthesis.archetypeMatch.primary.id,
      );
      expect(importedDeep.record.label).toBe('Jarní měření 2026');
    }

    const quickReport = buildMindMapReport(getDemoAnswers('quick'), {
      mode: 'quick',
      isDemo: false,
      id: 'roundtrip-quick',
      completedAt: new Date('2026-05-12T09:00:00.000Z'),
    });
    const quickJson = exportReportToJson(quickReport);
    const importedQuick = parseImportedReportJson(quickJson);
    expect(importedQuick.ok).toBe(true);
    if (importedQuick.ok) {
      expect(importedQuick.report.mode).toBe('quick');
      expect(Object.keys(importedQuick.report.answers)).toHaveLength(32);
      expect(importedQuick.record.label).toBeUndefined();
    }
  });

  it('ignores tampered summary fields and recomputes authentic scores and archetype via the real engine', () => {
    const authentic = buildMindMapReport(DEMO_ANSWERS, {
      mode: 'deep',
      isDemo: false,
      id: 'tamper-test',
      completedAt: new Date('2026-06-01T12:00:00.000Z'),
    });
    const raw = JSON.parse(exportReportToJson(authentic)) as Record<
      string,
      unknown
    >;
    raw.summary = {
      archetypeId: 'falesny-archetyp',
      archetypeName: 'Falešný název',
      profileVector: {
        honesty: 100,
        emotionality: 100,
        extraversion: 100,
        agreeableness: 100,
        conscientiousness: 100,
        openness: 100,
        cognitiveStyle: 100,
        riskAppetite: 100,
      },
    };

    const result = parseImportedReportJson(JSON.stringify(raw));
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.report.scoring.profileVector).toEqual(
        authentic.scoring.profileVector,
      );
      expect(result.report.synthesis.archetypeMatch.primary.id).toBe(
        authentic.synthesis.archetypeMatch.primary.id,
      );
      expect(result.record.archetypeId).toBe(
        authentic.synthesis.archetypeMatch.primary.id,
      );
      expect(result.record.archetypeName).toBe(
        authentic.synthesis.archetypeMatch.primary.name,
      );
    }
  });

  it('exposes top-level SavedReportRecord fields (archetypeId, archetypeName, profileVector) matching summary and ignores tampering on both top-level and summary fields during import', () => {
    const authentic = buildMindMapReport(DEMO_ANSWERS, {
      mode: 'deep',
      isDemo: true,
      id: 'envelope-contract-test',
      completedAt: new Date('2026-06-15T12:00:00.000Z'),
    });

    const parsed = JSON.parse(
      exportReportToJson(authentic, 'Kontrolní export'),
    ) as Record<string, unknown>;

    // Top-level SavedReportRecord fields match real engine output and summary
    expect(parsed.schemaVersion).toBe(1);
    expect(parsed.app).toBe('mapa-mysli');
    expect(parsed.id).toBe('envelope-contract-test');
    expect(parsed.mode).toBe('deep');
    expect(parsed.isDemo).toBe(true);
    expect(parsed.label).toBe('Kontrolní export');
    expect(parsed.archetypeId).toBe(authentic.synthesis.archetypeMatch.primary.id);
    expect(parsed.archetypeName).toBe(
      authentic.synthesis.archetypeMatch.primary.name,
    );
    expect(parsed.profileVector).toEqual(authentic.scoring.profileVector);

    const summary = parsed.summary as Record<string, unknown>;
    expect(summary).toBeDefined();
    expect(summary.archetypeId).toBe(parsed.archetypeId);
    expect(summary.archetypeName).toBe(parsed.archetypeName);
    expect(summary.profileVector).toEqual(parsed.profileVector);

    // Tamper with BOTH top-level and nested summary computed fields
    const fakeVector = {
      honesty: 0,
      emotionality: 0,
      extraversion: 0,
      agreeableness: 0,
      conscientiousness: 0,
      openness: 0,
      cognitiveStyle: 0,
      riskAppetite: 0,
    };
    parsed.archetypeId = 'podvrzeny-top-level';
    parsed.archetypeName = 'Podvržený název na nejvyšší úrovni';
    parsed.profileVector = fakeVector;
    parsed.summary = {
      archetypeId: 'podvrzeny-summary',
      archetypeName: 'Podvržený název v summary',
      profileVector: fakeVector,
    };

    const reimported = parseImportedReportJson(JSON.stringify(parsed));
    expect(reimported.ok).toBe(true);
    if (reimported.ok) {
      expect(reimported.report.scoring.profileVector).toEqual(
        authentic.scoring.profileVector,
      );
      expect(reimported.report.synthesis.archetypeMatch.primary.id).toBe(
        authentic.synthesis.archetypeMatch.primary.id,
      );
      expect(reimported.report.synthesis.archetypeMatch.primary.name).toBe(
        authentic.synthesis.archetypeMatch.primary.name,
      );
      expect(reimported.report.synthesis.contrasts).toEqual(
        authentic.synthesis.contrasts,
      );
      expect(reimported.report.synthesis.strengths).toEqual(
        authentic.synthesis.strengths,
      );
      expect(reimported.report.synthesis.challenges).toEqual(
        authentic.synthesis.challenges,
      );
      expect(reimported.record.archetypeId).toBe(
        authentic.synthesis.archetypeMatch.primary.id,
      );
      expect(reimported.record.archetypeName).toBe(
        authentic.synthesis.archetypeMatch.primary.name,
      );
      expect(reimported.record.profileVector).toEqual(
        authentic.scoring.profileVector,
      );
    }
  });

  it('rejects every malformed, oversized, invalid-date, invalid-Likert, mode-mismatch, and prototype-pollution payload with natural Czech errors and zero throws', () => {
    const validBase = JSON.parse(
      exportReportToJson(
        buildMindMapReport(getDemoAnswers('quick'), {
          mode: 'quick',
          id: 'valid-base',
          completedAt: new Date('2026-06-01T10:00:00.000Z'),
        }),
      ),
    ) as Record<string, unknown>;

    const invalidPayloads: string[] = [
      '',
      '   ',
      'x'.repeat(520_000),
      '{broken json',
      'null',
      '[]',
      '"hello"',
      '123',
      // Prototype pollution at root, answers, summary, deeply nested objects, and arrays
      '{"__proto__":{"polluted":true},"schemaVersion":1,"app":"mapa-mysli","mode":"quick","completedAtIso":"2026-06-01T10:00:00.000Z","answers":{"q01":4}}',
      '{"constructor":{"prototype":{"polluted":true}},"schemaVersion":1,"app":"mapa-mysli","mode":"quick","completedAtIso":"2026-06-01T10:00:00.000Z","answers":{"q01":4}}',
      '{"schemaVersion":1,"app":"mapa-mysli","mode":"quick","completedAtIso":"2026-06-01T10:00:00.000Z","answers":{"__proto__":4,"q01":4}}',
      '{"schemaVersion":1,"app":"mapa-mysli","mode":"quick","completedAtIso":"2026-06-01T10:00:00.000Z","answers":{"q01":4},"summary":{"prototype":{}}}',
      '{"schemaVersion":1,"app":"mapa-mysli","mode":"quick","completedAtIso":"2026-06-01T10:00:00.000Z","answers":{"q01":3},"summary":{"profileVector":{"__proto__":{"polluted":true}}}}',
      '{"schemaVersion":1,"app":"mapa-mysli","mode":"quick","completedAtIso":"2026-06-01T10:00:00.000Z","answers":{"q01":3},"summary":{"profileVector":{"constructor":{"polluted":true}}}}',
      '{"schemaVersion":1,"app":"mapa-mysli","mode":"quick","completedAtIso":"2026-06-01T10:00:00.000Z","answers":{"q01":3},"extra":[{"__proto__":{"polluted":true}}]}',
      '{"schemaVersion":1,"app":"mapa-mysli","mode":"quick","completedAtIso":"2026-06-01T10:00:00.000Z","answers":{"q01":3},"extra":[[{"prototype":{"polluted":true}}]]}',
      // Wrong app / schemaVersion / mode
      JSON.stringify({ ...validBase, app: 'other-app' }),
      JSON.stringify({ ...validBase, schemaVersion: 2 }),
      JSON.stringify({ ...validBase, schemaVersion: '1' }),
      JSON.stringify({ ...validBase, mode: 'ultra' }),
      // Invalid dates including non-existent calendar date Feb 31
      JSON.stringify({ ...validBase, completedAtIso: 'not-a-date' }),
      JSON.stringify({ ...validBase, completedAtIso: '2026-02-31T00:00:00Z' }),
      JSON.stringify({ ...validBase, exportedAtIso: '2026-02-30T10:00:00Z' }),
      // Invalid id / isDemo / label
      JSON.stringify({ ...validBase, id: '   ' }),
      JSON.stringify({ ...validBase, id: 123 }),
      JSON.stringify({ ...validBase, isDemo: 'true' }),
      JSON.stringify({ ...validBase, label: 123 }),
      JSON.stringify({ ...validBase, label: 'a'.repeat(121) }),
      JSON.stringify({ ...validBase, label: 'bad\u0007label' }),
      // Invalid answers container / empty / unknown key / invalid Likert / mode mismatch
      JSON.stringify({ ...validBase, answers: null }),
      JSON.stringify({ ...validBase, answers: [] }),
      JSON.stringify({ ...validBase, answers: {} }),
      JSON.stringify({ ...validBase, answers: { q99: 3 } }),
      JSON.stringify({ ...validBase, answers: { q01: 0 } }),
      JSON.stringify({ ...validBase, answers: { q01: 6 } }),
      JSON.stringify({ ...validBase, answers: { q01: 2.5 } }),
      JSON.stringify({ ...validBase, answers: { q01: '4' } }),
      JSON.stringify({ ...validBase, mode: 'quick', answers: { q33: 4 } }),
    ];

    for (const payload of invalidPayloads) {
      const res = parseImportedReportJson(payload);
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.error.trim().length).toBeGreaterThan(10);
      }
    }

    // Non-string runtime argument never throws
    const nonStringRes = parseImportedReportJson(null as unknown as string);
    expect(nonStringRes.ok).toBe(false);

    // Object.prototype remained completely unpolluted
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  it('generates unique fallback IDs on consecutive same-millisecond imports when id is omitted', () => {
    const payloadWithoutId = JSON.stringify({
      schemaVersion: 1,
      app: 'mapa-mysli',
      mode: 'quick',
      completedAtIso: '2026-06-01T10:00:00.000Z',
      answers: { q01: 4 },
    });

    const nowSpy = vi.spyOn(Date, 'now').mockReturnValue(1_798_261_458_254);
    try {
      const first = parseImportedReportJson(payloadWithoutId);
      const second = parseImportedReportJson(payloadWithoutId);
      expect(first.ok).toBe(true);
      expect(second.ok).toBe(true);
      if (first.ok && second.ok) {
        expect(first.report.id).not.toBe(second.report.id);
        expect(first.record.id).not.toBe(second.record.id);
      }

      // Also verify monotonic counter fallback when crypto.randomUUID is unavailable
      const originalCrypto = globalThis.crypto;
      vi.stubGlobal('crypto', undefined);
      try {
        const third = parseImportedReportJson(payloadWithoutId);
        const fourth = parseImportedReportJson(payloadWithoutId);
        expect(third.ok).toBe(true);
        expect(fourth.ok).toBe(true);
        if (third.ok && fourth.ok) {
          expect(third.report.id).not.toBe(fourth.report.id);
        }
      } finally {
        vi.stubGlobal('crypto', originalCrypto);
      }
    } finally {
      nowSpy.mockRestore();
    }
  });
});

describe('compareReports, buildExportFilename, and triggerFileDownload', () => {
  it('computes signed axis deltas in canonical order, normalizes -0, ranks top-3 largestShifts, and detects archetype shifts', () => {
    const baseline = buildMindMapReport(buildUniformAnswers('deep', 3), {
      mode: 'deep',
      id: 'cmp-base',
      completedAt: new Date('2026-01-10T10:00:00.000Z'),
    });
    const current = buildMindMapReport(DEMO_ANSWERS, {
      mode: 'deep',
      id: 'cmp-curr',
      completedAt: new Date('2026-06-10T10:00:00.000Z'),
    });

    const diff = compareReports(current, baseline);
    expect(diff.currentId).toBe('cmp-curr');
    expect(diff.baselineId).toBe('cmp-base');
    expect(diff.archetypeChanged).toBe(true);
    expect(diff.axisDeltas.map((d) => d.axisId)).toEqual([...AXIS_IDS]);

    // Verify signed deltas match currentScore - baselineScore
    for (const item of diff.axisDeltas) {
      expect(item.delta).toBe(item.currentScore - item.baselineScore);
    }

    // Top 3 largest shifts on DEMO vs all-50: openness (+34), conscientiousness (+28), cognitiveStyle (-28)
    expect(diff.largestShifts).toHaveLength(3);
    expect(diff.largestShifts[0]).toMatchObject({
      axisId: 'openness',
      delta: 34,
    });
    expect(diff.largestShifts[1]).toMatchObject({
      axisId: 'conscientiousness',
      delta: 28,
    });
    expect(diff.largestShifts[2]).toMatchObject({
      axisId: 'cognitiveStyle',
      delta: -28,
    });

    // Identical comparison produces zero shifts, +0 deltas, and archetypeChanged=false
    const same = compareReports(current, current);
    expect(same.archetypeChanged).toBe(false);
    expect(same.largestShifts).toEqual([]);
    for (const item of same.axisDeltas) {
      expect(Object.is(item.delta, 0)).toBe(true);
    }
  });

  it('slugifies Czech archetype names into clean ASCII filenames without double hyphens at the 64-char slice boundary', () => {
    const report = buildMindMapReport(DEMO_ANSWERS, {
      mode: 'deep',
      completedAt: new Date('2026-07-04T14:20:00.000Z'),
    });
    expect(buildExportFilename(report, 'md')).toBe(
      'mapa-mysli-strategicky-pruzkumnik-2026-07-04.md',
    );
    expect(buildExportFilename(report, 'json')).toBe(
      'mapa-mysli-strategicky-pruzkumnik-2026-07-04.json',
    );

    const boundaryReport = {
      ...report,
      synthesis: {
        ...report.synthesis,
        archetypeMatch: {
          ...report.synthesis.archetypeMatch,
          primary: {
            ...report.synthesis.archetypeMatch.primary,
            name: `${'a'.repeat(63)} b`,
          },
        },
      },
    };
    const boundaryFilename = buildExportFilename(boundaryReport, 'md');
    expect(boundaryFilename).toBe(
      `mapa-mysli-${'a'.repeat(63)}-2026-07-04.md`,
    );
    expect(boundaryFilename).not.toContain('--');
  });

  it('triggers DOM file download and always revokes object URL and removes temporary anchor', () => {
    const createUrlSpy = vi
      .spyOn(URL, 'createObjectURL')
      .mockReturnValue('blob:mock-download');
    const revokeUrlSpy = vi
      .spyOn(URL, 'revokeObjectURL')
      .mockImplementation(() => {});
    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => {});

    triggerFileDownload('test.md', '# Obsah', 'text/markdown;charset=utf-8');

    expect(createUrlSpy).toHaveBeenCalledTimes(1);
    expect(clickSpy).toHaveBeenCalledTimes(1);
    expect(revokeUrlSpy).toHaveBeenCalledWith('blob:mock-download');
    expect(document.querySelectorAll('a[download="test.md"]')).toHaveLength(0);

    // Cleanup still runs if click throws
    clickSpy.mockImplementationOnce(() => {
      throw new Error('click blocked');
    });
    expect(() =>
      triggerFileDownload('fail.json', '{}', 'application/json'),
    ).toThrow('click blocked');
    expect(revokeUrlSpy).toHaveBeenCalledTimes(2);
    expect(document.querySelectorAll('a[download="fail.json"]')).toHaveLength(0);

    vi.restoreAllMocks();
  });
});

describe('localStorage persistence (draft, history, theme, resilience)', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
  });

  it('uses exact STORAGE_KEYS matching PROJECT.md and index.html', () => {
    expect(STORAGE_KEYS.draft).toBe('mapa-mysli:v1:draft');
    expect(STORAGE_KEYS.history).toBe('mapa-mysli:v1:history');
    expect(STORAGE_KEYS.theme).toBe('mapa-mysli:v1:theme');
  });

  it('saves, loads, sanitizes, clamps index, and clears quiz drafts', () => {
    expect(loadDraft()).toBeNull();

    saveDraft({
      mode: 'quick',
      currentIndex: 99, // clamped to 31
      answers: {
        q01: 4,
        q02: 2,
        q33: 5, // deep-only -> stripped
        q99: 3, // unknown -> stripped
      } as AnswerMap,
    });

    const loaded = loadDraft();
    expect(loaded).not.toBeNull();
    expect(loaded?.schemaVersion).toBe(1);
    expect(loaded?.mode).toBe('quick');
    expect(loaded?.currentIndex).toBe(31);
    expect(loaded?.answers).toEqual({ q01: 4, q02: 2 });

    // Corrupt JSON or wrong schemaVersion returns null
    window.localStorage.setItem(STORAGE_KEYS.draft, '{not-json');
    expect(loadDraft()).toBeNull();

    window.localStorage.setItem(
      STORAGE_KEYS.draft,
      JSON.stringify({ schemaVersion: 2, mode: 'quick', currentIndex: 0, answers: {}, updatedAtIso: '2026-06-01T10:00:00.000Z' }),
    );
    expect(loadDraft()).toBeNull();

    clearDraft();
    expect(window.localStorage.getItem(STORAGE_KEYS.draft)).toBeNull();
  });

  it('manages history with newest-first sorting, ID upsert, 20-item cap, sibling-safe corruption filtering, and real-engine reconstruction', () => {
    // Save 25 reports with ascending timestamps -> capped at 20, newest first
    for (let i = 1; i <= 25; i += 1) {
      const day = String(i).padStart(2, '0');
      const report = buildMindMapReport(getDemoAnswers('quick'), {
        mode: 'quick',
        id: `hist-${i}`,
        completedAt: new Date(`2026-05-${day}T12:00:00.000Z`),
      });
      saveReportToHistory(report, `Měření ${i}`);
    }

    const history = loadHistory();
    expect(history).toHaveLength(MAX_HISTORY_ITEMS);
    expect(history[0].id).toBe('hist-25');
    expect(history[MAX_HISTORY_ITEMS - 1].id).toBe('hist-6');

    // Upserting existing id updates label without creating duplicates
    const updatedReport = buildMindMapReport(getDemoAnswers('quick'), {
      mode: 'quick',
      id: 'hist-25',
      completedAt: new Date('2026-05-25T12:00:00.000Z'),
    });
    const afterUpsert = saveReportToHistory(updatedReport, 'Upravený popisek');
    expect(afterUpsert).toHaveLength(MAX_HISTORY_ITEMS);
    expect(afterUpsert[0].label).toBe('Upravený popisek');
    expect(afterUpsert.filter((item) => item.id === 'hist-25')).toHaveLength(1);

    // Inject corrupt entries alongside valid ones -> valid entries survive
    const mixed = [
      { broken: true },
      null,
      afterUpsert[0],
      { ...afterUpsert[1], answers: {} }, // invalid empty answers
      afterUpsert[2],
    ];
    window.localStorage.setItem(STORAGE_KEYS.history, JSON.stringify(mixed));
    const resilient = loadHistory();
    expect(resilient.map((r) => r.id)).toEqual(['hist-25', 'hist-23']);

    // reconstructReport recomputes via real engine (even if stored summary were stale)
    const tamperedRecord: SavedReportRecord = {
      ...resilient[0],
      archetypeId: 'stale-id',
      archetypeName: 'Zastaralý název',
    };
    const reconstructed = reconstructReport(tamperedRecord);
    expect(reconstructed.id).toBe('hist-25');
    expect(reconstructed.mode).toBe('quick');
    expect(reconstructed.completedAtIso).toBe('2026-05-25T12:00:00.000Z');
    expect(reconstructed.synthesis.archetypeMatch.primary.id).toBe(
      'strategicky-pruzkumnik',
    );

    // Delete & clear
    const afterDelete = deleteFromHistory('hist-25');
    expect(afterDelete.map((r) => r.id)).toEqual(['hist-23']);
    clearHistory();
    expect(loadHistory()).toEqual([]);
  });

  it('stores theme as raw light/dark string matching index.html anti-FOUC script and rejects JSON-wrapped values', () => {
    expect(loadTheme()).toBeNull();

    saveTheme('dark');
    expect(window.localStorage.getItem(STORAGE_KEYS.theme)).toBe('dark');
    expect(loadTheme()).toBe('dark');

    saveTheme('light');
    expect(window.localStorage.getItem(STORAGE_KEYS.theme)).toBe('light');
    expect(loadTheme()).toBe('light');

    // JSON-encoded string must NOT be accepted
    window.localStorage.setItem(STORAGE_KEYS.theme, JSON.stringify('dark'));
    expect(loadTheme()).toBeNull();
  });

  it('gracefully handles QuotaExceededError by trimming oldest history entries and survives blocked localStorage SecurityError without throwing', () => {
    // Seed 3 valid entries
    for (let i = 1; i <= 3; i += 1) {
      const report = buildMindMapReport(getDemoAnswers('quick'), {
        mode: 'quick',
        id: `q-${i}`,
        completedAt: new Date(`2026-04-0${i}T12:00:00.000Z`),
      });
      saveReportToHistory(report);
    }

    // Simulate QuotaExceededError when array length > 2 using a clean Storage wrapper
    const realStorage = window.localStorage;
    const quotaDescriptor = Object.getOwnPropertyDescriptor(
      window,
      'localStorage',
    );
    const setItemMock = vi.fn((key: string, value: string) => {
      if (key === STORAGE_KEYS.history) {
        const arr = JSON.parse(value) as unknown[];
        if (arr.length > 2) {
          throw new DOMException('Quota exceeded', 'QuotaExceededError');
        }
      }
      realStorage.setItem(key, value);
    });
    const quotaStorage: Storage = {
      get length() {
        return realStorage.length;
      },
      clear: () => realStorage.clear(),
      getItem: (key: string) => realStorage.getItem(key),
      key: (index: number) => realStorage.key(index),
      removeItem: (key: string) => realStorage.removeItem(key),
      setItem: setItemMock,
    };

    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      value: quotaStorage,
    });

    const fourth = buildMindMapReport(getDemoAnswers('quick'), {
      mode: 'quick',
      id: 'q-4',
      completedAt: new Date('2026-04-04T12:00:00.000Z'),
    });
    try {
      const trimmedResult = saveReportToHistory(fourth);
      expect(setItemMock).toHaveBeenCalled();
      expect(trimmedResult.map((r) => r.id)).toEqual(['q-4', 'q-3']);
      expect(loadHistory().map((r) => r.id)).toEqual(['q-4', 'q-3']);
    } finally {
      if (quotaDescriptor) {
        Object.defineProperty(window, 'localStorage', quotaDescriptor);
      }
    }

    // Simulate completely blocked window.localStorage getter (sandboxed iframe SecurityError)
    const originalDescriptor = Object.getOwnPropertyDescriptor(
      window,
      'localStorage',
    );
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      get() {
        throw new DOMException('Access denied', 'SecurityError');
      },
    });

    try {
      expect(() =>
        saveDraft({ mode: 'quick', currentIndex: 2, answers: { q01: 4 } }),
      ).not.toThrow();
      expect(loadDraft()).toBeNull();
      expect(() => clearDraft()).not.toThrow();
      expect(loadHistory()).toEqual([]);
      expect(() => saveReportToHistory(fourth)).not.toThrow();
      expect(deleteFromHistory('q-4')).toEqual([]);
      expect(() => clearHistory()).not.toThrow();
      expect(loadTheme()).toBeNull();
      expect(() => saveTheme('dark')).not.toThrow();
    } finally {
      if (originalDescriptor) {
        Object.defineProperty(window, 'localStorage', originalDescriptor);
      }
    }
  });

  it('enforces empty-answers consistency, unique same-ms fallback IDs, deep prototype-pollution rejection, and control-char filtering in storage', () => {
    // 1. Empty-answer reports are NOT persisted and return consistent history
    const emptyAnsReport = buildMindMapReport(
      {},
      { mode: 'quick', id: 'empty-ans-rep' },
    );
    expect(saveReportToHistory(emptyAnsReport)).toEqual([]);
    expect(loadHistory()).toEqual([]);

    const validReport = buildMindMapReport(getDemoAnswers('quick'), {
      mode: 'quick',
      id: 'valid-sibling',
      completedAt: new Date('2026-06-19T10:00:00.000Z'),
    });
    saveReportToHistory(validReport);
    expect(saveReportToHistory(emptyAnsReport).map((r) => r.id)).toEqual([
      'valid-sibling',
    ]);
    expect(loadHistory().map((r) => r.id)).toEqual(['valid-sibling']);

    // 2. Prototype-polluted and control-char history entries are filtered out without nuking valid siblings
    const validRecord = loadHistory()[0];
    const pollutedRawHistory = `[
      ${JSON.stringify(validRecord)},
      {"__proto__":{"polluted":true},"id":"proto-root","schemaVersion":1,"app":"mapa-mysli","mode":"quick","isDemo":false,"completedAtIso":"2026-06-19T11:00:00.000Z","answers":{"q01":4},"archetypeId":"a","archetypeName":"A","profileVector":{"honesty":50,"emotionality":50,"extraversion":50,"agreeableness":50,"conscientiousness":50,"openness":50,"cognitiveStyle":50,"riskAppetite":50}},
      {"id":"proto-nested","schemaVersion":1,"app":"mapa-mysli","mode":"quick","isDemo":false,"completedAtIso":"2026-06-19T11:00:00.000Z","answers":{"q01":4},"archetypeId":"a","archetypeName":"A","profileVector":{"__proto__":{"polluted":true},"honesty":50,"emotionality":50,"extraversion":50,"agreeableness":50,"conscientiousness":50,"openness":50,"cognitiveStyle":50,"riskAppetite":50}},
      ${JSON.stringify({ ...validRecord, id: 'evil\n## Heading' })},
      ${JSON.stringify({ ...validRecord, id: 'ctrl-arch-id', archetypeId: 'bad\u0007id' })},
      ${JSON.stringify({ ...validRecord, id: 'ctrl-arch-name', archetypeName: 'Bad\rName' })}
    ]`;
    window.localStorage.setItem(STORAGE_KEYS.history, pollutedRawHistory);
    expect(loadHistory().map((r) => r.id)).toEqual(['valid-sibling']);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();

    // 3. loadDraft rejects forbidden prototype keys at root or nested inside answers
    window.localStorage.setItem(
      STORAGE_KEYS.draft,
      '{"__proto__":{"polluted":true},"schemaVersion":1,"mode":"quick","currentIndex":0,"answers":{"q01":4},"updatedAtIso":"2026-06-19T10:00:00.000Z"}',
    );
    expect(loadDraft()).toBeNull();

    window.localStorage.setItem(
      STORAGE_KEYS.draft,
      '{"schemaVersion":1,"mode":"quick","currentIndex":0,"answers":{"constructor":{"polluted":true},"q01":4},"updatedAtIso":"2026-06-19T10:00:00.000Z"}',
    );
    expect(loadDraft()).toBeNull();

    // 4. Consecutive same-ms fallback IDs never collide in saveReportToHistory or reconstructReport
    clearHistory();
    const nowSpy = vi.spyOn(Date, 'now').mockReturnValue(1_798_261_458_999);
    const originalCrypto = globalThis.crypto;
    vi.stubGlobal('crypto', undefined);
    try {
      const noIdReport = { ...validReport, id: '' };
      const afterFirstSave = saveReportToHistory(noIdReport, 'První');
      const afterSecondSave = saveReportToHistory(noIdReport, 'Druhý');
      expect(afterFirstSave).toHaveLength(1);
      expect(afterSecondSave).toHaveLength(2);
      expect(afterSecondSave[0].id).not.toBe(afterSecondSave[1].id);

      const noIdRecord: SavedReportRecord = { ...validRecord, id: '   ' };
      const recA = reconstructReport(noIdRecord);
      const recB = reconstructReport(noIdRecord);
      expect(recA.id).not.toBe(recB.id);
    } finally {
      vi.stubGlobal('crypto', originalCrypto);
      nowSpy.mockRestore();
    }
  });
});
