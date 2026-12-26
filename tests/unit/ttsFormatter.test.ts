import { describe, expect, it } from 'vitest';
import {
  DEMO_ANSWERS,
  getDemoAnswers,
  getQuestionsForMode,
} from '../../src/data/questions';
import {
  ARCHETYPES,
  buildMindMapReport,
  synthesizeProfile,
} from '../../src/engine/archetypes';
import {
  formatCzechPercent,
  formatReportForTts,
  sanitizeForTts,
} from '../../src/engine/ttsFormatter';
import {
  AXIS_IDS,
  type AnswerMap,
  type AxisScoreResult,
  type MindMapReport,
  type TtsParagraph,
} from '../../src/types/mindMap';

const FORBIDDEN_TTS_REGEX = /[#*%()[\]{}_`•↔→|]/;
const BANNED_ANGLICISMS_REGEX =
  /(?<!\p{L})(report|dashboard|score|feedback|blindspot|mindset|quick|deep|tts|demo)(?!\p{L})/iu;

const ALL_SECTIONS: ReadonlyArray<TtsParagraph['section']> = [
  'intro',
  'archetype',
  'axes',
  'contrasts',
  'strengths',
  'challenges',
  'outro',
];

function buildUniformAnswers(value: 1 | 3 | 5): AnswerMap {
  const answers: AnswerMap = {};
  for (const q of getQuestionsForMode('deep')) {
    answers[q.id] = q.reverse ? ((6 - value) as 1 | 3 | 5) : value;
  }
  return answers;
}

function buildReportFromArchetypeIndex(index: number): MindMapReport {
  const archetype = ARCHETYPES[index];
  const vector = archetype.targetProfile;
  const axes: AxisScoreResult[] = AXIS_IDS.map((axisId) => {
    const score = vector[axisId];
    const leftPercent = axisId === 'honesty' ? score : 100 - score;
    const rightPercent = axisId === 'honesty' ? 100 - score : score;
    const band = score <= 39 ? 'low' : score >= 61 ? 'high' : 'balanced';
    const bandLabel =
      band === 'low' ? 'Nízké' : band === 'high' ? 'Vysoké' : 'Vyvážené';
    return {
      axisId,
      score,
      leftPercent,
      rightPercent,
      band,
      bandLabel,
      dominantPole:
        band === 'balanced'
          ? 'balanced'
          : leftPercent > rightPercent
            ? 'left'
            : 'right',
      answeredCount: 8,
      totalCount: 8,
    };
  });

  return {
    id: `arch-test-${archetype.id}`,
    mode: 'deep',
    isDemo: false,
    completedAtIso: '2026-06-01T12:00:00.000Z',
    answers: {},
    scoring: {
      mode: 'deep',
      axes,
      profileVector: { ...vector },
      answeredQuestions: 64,
      totalQuestions: 64,
      isComplete: true,
    },
    synthesis: synthesizeProfile(vector),
  };
}

describe('formatCzechPercent grammar and edge cases', () => {
  it('formats Czech singular, paucal (2-4), and plural genitive (0, 5..100 including 21..24) accurately', () => {
    expect(formatCzechPercent(0)).toBe('0 procent');
    expect(formatCzechPercent(-0)).toBe('0 procent');
    expect(formatCzechPercent(1)).toBe('1 procento');
    expect(formatCzechPercent(2)).toBe('2 procenta');
    expect(formatCzechPercent(3)).toBe('3 procenta');
    expect(formatCzechPercent(4)).toBe('4 procenta');
    expect(formatCzechPercent(5)).toBe('5 procent');
    expect(formatCzechPercent(21)).toBe('21 procent');
    expect(formatCzechPercent(22)).toBe('22 procent');
    expect(formatCzechPercent(23)).toBe('23 procent');
    expect(formatCzechPercent(24)).toBe('24 procent');
    expect(formatCzechPercent(31)).toBe('31 procent');
    expect(formatCzechPercent(50)).toBe('50 procent');
    expect(formatCzechPercent(100)).toBe('100 procent');
  });

  it('rounds, clamps to [0, 100], and safely defaults non-finite inputs to 0 procent', () => {
    expect(formatCzechPercent(1.4)).toBe('1 procento');
    expect(formatCzechPercent(2.4)).toBe('2 procenta');
    expect(formatCzechPercent(49.6)).toBe('50 procent');
    expect(formatCzechPercent(-0.4)).toBe('0 procent');
    expect(formatCzechPercent(-15)).toBe('0 procent');
    expect(formatCzechPercent(120)).toBe('100 procent');
    expect(formatCzechPercent(Number.NaN)).toBe('0 procent');
    expect(formatCzechPercent(Number.POSITIVE_INFINITY)).toBe('0 procent');
    expect(formatCzechPercent(Number.NEGATIVE_INFINITY)).toBe('0 procent');
  });
});

describe('sanitizeForTts text cleaning pipeline', () => {
  it('preserves Czech compound intra-word hyphens while converting ranges, percents, arrows, markdown, brackets, quotes, and emojis', () => {
    const input = [
      '## **Kognitivní styl** (Analyticko-datový ↔ Intuitivně-celostní)',
      '- Pásmo 0–39 % vs. 40–60 % a 61–100 %',
      '- Shoda: 72 % → stabilní profil (1 % odchylka, 3 % rezerva) ✨',
      '> „Mapa Mysli“ [odkaz](https://example.com) | `kód` *kurzíva* _podtržení_',
    ].join('\n');

    const cleaned = sanitizeForTts(input);

    expect(cleaned).toContain('Analyticko-datový');
    expect(cleaned).toContain('Intuitivně-celostní');
    expect(cleaned).toContain('0 až 39 procent');
    expect(cleaned).toContain('40 až 60 procent');
    expect(cleaned).toContain('61 až 100 procent');
    expect(cleaned).toContain('72 procent');
    expect(cleaned).toContain('1 procento');
    expect(cleaned).toContain('3 procenta');
    expect(cleaned).toContain('oproti');
    expect(cleaned).toContain('vede k');
    expect(cleaned).toContain('odkaz');
    expect(cleaned).not.toContain('https://example.com');
    expect(cleaned).not.toMatch(FORBIDDEN_TTS_REGEX);
    expect(cleaned).not.toMatch(/ {2,}/);
    expect(cleaned).not.toMatch(/✨/);
  });

  it('replaces banned English anglicisms while preserving Czech words containing overlapping substrings', () => {
    const input =
      'Report a dashboard ukazují score, feedback, blindspot, mindset, quick, deep, TTS i demo, zatímco demokratický dialog zůstává.';
    const cleaned = sanitizeForTts(input);

    expect(cleaned).toContain('Výsledek');
    expect(cleaned).toContain('přehled');
    expect(cleaned).toContain('hodnota');
    expect(cleaned).toContain('zpětná vazba');
    expect(cleaned).toContain('slepé místo');
    expect(cleaned).toContain('nastavení mysli');
    expect(cleaned).toContain('rychlý');
    expect(cleaned).toContain('hloubkový');
    expect(cleaned).toContain('hlasové čtení');
    expect(cleaned).toContain('ukázkový');
    expect(cleaned).toContain('demokratický');
    expect(cleaned).not.toMatch(BANNED_ANGLICISMS_REGEX);
  });

  it('handles non-string inputs, unbalanced brackets, stray percent signs, and horizontal rules gracefully', () => {
    expect(sanitizeForTts(null as unknown as string)).toBe('');
    expect(sanitizeForTts(undefined as unknown as string)).toBe('');

    const messy = '---\nHodnota (bez zavření [test % a ještě --- konec!';
    const cleaned = sanitizeForTts(messy);
    expect(cleaned).not.toMatch(FORBIDDEN_TTS_REGEX);
    expect(cleaned).not.toMatch(/ {2,}/);
    expect(cleaned).toContain('procent');
  });

  it('strips full Unicode emoji sequences (VS15/16, ZWJ, keycaps, regional flags, skin tones) with zero leaked codepoints', () => {
    const input = 'Srdce ❤️ a vlajka 🇨🇿 a rodina 👨‍👩‍👧 a 1️⃣ a gesto 👍🏽';
    const cleaned = sanitizeForTts(input);

    expect(cleaned).toBe('Srdce a vlajka a rodina a 1 a gesto');
    expect(cleaned).not.toMatch(
      /[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\u{1F3FB}-\u{1F3FF}\uFE0E\uFE0F\u200D\u20E3]/u,
    );
    expect(cleaned).not.toMatch(/ {2,}/);
  });

  it('preserves signed and >100% free-text percentages in spoken Czech and collapses :,/;, punctuation artifacts', () => {
    expect(sanitizeForTts('Rozdíl činí -12 % oproti minulému měsíci.')).toBe(
      'Rozdíl činí mínus 12 procent oproti minulému měsíci.',
    );
    expect(sanitizeForTts('Posun o -1 % a pak o -2 % a -4 %.')).toBe(
      'Posun o mínus 1 procento a pak o mínus 2 procenta a mínus 4 procenta.',
    );
    expect(sanitizeForTts('Změna -0 % a -0,4 % znamená klid.')).toBe(
      'Změna 0 procent a 0 procent znamená klid.',
    );
    expect(sanitizeForTts('Nárůst o 150 % za rok.')).toBe(
      'Nárůst o 150 procent za rok.',
    );
    expect(sanitizeForTts('Rozsah -5–10 % a také 1–4 % a 0–1 %.')).toBe(
      'Rozsah mínus 5 až 10 procent a také 1 až 4 procenta a 0 až 1 procento.',
    );
    expect(sanitizeForTts('Osa: - 12 %')).toBe('Osa: 12 procent');
    expect(sanitizeForTts('Stav; - 3 %')).toBe('Stav; 3 procenta');
  });

  it('guards leading unary minus against double hyphens and word-hyphenated numbers while preserving genuine signed percentages and Unicode minus', () => {
    expect(sanitizeForTts('--5 %')).toBe('5 procent');
    expect(sanitizeForTts('---5 %')).toBe('5 procent');
    expect(sanitizeForTts('----5 %')).toBe('5 procent');
    expect(sanitizeForTts('--1 %')).toBe('1 procento');
    expect(sanitizeForTts('--2 %')).toBe('2 procenta');
    expect(sanitizeForTts('−−5 %')).toBe('5 procent');
    expect(sanitizeForTts('--10–5 %')).toBe('10 až 5 procent');
    expect(sanitizeForTts('Shoda: --12 % (test)')).toBe(
      'Shoda: 12 procent test',
    );
    expect(sanitizeForTts('A--5 %')).toBe('A 5 procent');
    expect(sanitizeForTts('osa-12 %')).toBe('osa-12 procent');
    expect(sanitizeForTts('osa-1 %')).toBe('osa-1 procento');
    expect(sanitizeForTts('COVID-19 %')).toBe('COVID-19 procent');
    expect(sanitizeForTts('-10--5 %')).toBe('mínus 10 až mínus 5 procent');
    expect(sanitizeForTts('(-5 %)')).toBe('mínus 5 procent');
    expect(sanitizeForTts('Hodnota: -12 %')).toBe('Hodnota: mínus 12 procent');
    expect(sanitizeForTts('−12 %')).toBe('mínus 12 procent');
    expect(sanitizeForTts('−5–−2 %')).toBe('mínus 5 až mínus 2 procenta');
    expect(sanitizeForTts('Osa: − 12 %')).toBe('Osa: 12 procent');
    expect(sanitizeForTts('5-10 %')).toBe('5 až 10 procent');
  });
});

describe('formatReportForTts structured spoken report generation', () => {
  it('generates clean spoken Czech across all 7 sections for Demo Deep, Demo Quick, All-0, All-50, and All-100 reports', () => {
    const reports: MindMapReport[] = [
      buildMindMapReport(DEMO_ANSWERS, { mode: 'deep', isDemo: true }),
      buildMindMapReport(getDemoAnswers('quick'), { mode: 'quick', isDemo: true }),
      buildMindMapReport(buildUniformAnswers(1), { mode: 'deep', isDemo: false }),
      buildMindMapReport(buildUniformAnswers(3), { mode: 'deep', isDemo: false }),
      buildMindMapReport(buildUniformAnswers(5), { mode: 'deep', isDemo: false }),
    ];

    for (const report of reports) {
      const output = formatReportForTts(report);

      // Exact assembly invariant
      expect(output.fullText).toBe(
        output.paragraphs.map((p) => p.text).join('\n\n'),
      );

      // All 7 required section types covered
      const presentSections = new Set(output.paragraphs.map((p) => p.section));
      for (const requiredSection of ALL_SECTIONS) {
        expect(presentSections.has(requiredSection)).toBe(true);
      }

      // Unique non-empty paragraph IDs and clean text
      const seenIds = new Set<string>();
      for (const paragraph of output.paragraphs) {
        expect(seenIds.has(paragraph.id)).toBe(false);
        seenIds.add(paragraph.id);
        expect(paragraph.heading.length).toBeGreaterThan(0);
        expect(paragraph.text.length).toBeGreaterThan(20);
        expect(paragraph.heading).not.toMatch(FORBIDDEN_TTS_REGEX);
        expect(paragraph.text).not.toMatch(FORBIDDEN_TTS_REGEX);
        expect(paragraph.heading).not.toMatch(/ {2,}/);
        expect(paragraph.text).not.toMatch(/ {2,}/);
        expect(paragraph.heading).not.toMatch(BANNED_ANGLICISMS_REGEX);
        expect(paragraph.text).not.toMatch(BANNED_ANGLICISMS_REGEX);
      }
    }
  });

  it('respects Axis 1 (honesty) polarity by pairing Přímý a férový with leftPercent and Strategický a ambiciózní with rightPercent', () => {
    const demoReport = buildMindMapReport(DEMO_ANSWERS, {
      mode: 'deep',
      isDemo: true,
    });
    const output = formatReportForTts(demoReport);
    const honestyAxis = demoReport.scoring.axes.find((a) => a.axisId === 'honesty')!;

    // On DEMO_ANSWERS deep: honesty score=72, leftPercent=72 (Přímý a férový), rightPercent=28 (Strategický a ambiciózní)
    expect(honestyAxis.leftPercent).toBe(72);
    expect(honestyAxis.rightPercent).toBe(28);
    expect(output.fullText).toContain('pól Přímý a férový dosahuje 72 procent');
    expect(output.fullText).toContain(
      'pól Strategický a ambiciózní dosahuje 28 procent',
    );
    expect(output.fullText).toContain('Analyticko-datový');
    expect(output.fullText).toContain('Intuitivně-celostní');
  });

  it('produces zero forbidden symbols, zero double spaces, and zero anglicisms across all 14 archetype profiles', () => {
    for (let i = 0; i < ARCHETYPES.length; i += 1) {
      const report = buildReportFromArchetypeIndex(i);
      const output = formatReportForTts(report);

      expect(output.fullText).toBe(
        output.paragraphs.map((p) => p.text).join('\n\n'),
      );
      expect(output.fullText).not.toMatch(FORBIDDEN_TTS_REGEX);
      expect(output.fullText).not.toMatch(/ {2,}/);
      expect(output.fullText).not.toMatch(BANNED_ANGLICISMS_REGEX);
    }
  });
});
