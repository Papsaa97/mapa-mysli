import { describe, expect, it } from 'vitest';
import {
  EXPLORATION_ITEMS,
  EXPLORATION_STAGES,
  SCENARIO_STYLES,
  getDemoExplorationAnswers,
  optionOrder,
} from '../../src/data/exploration';
import { getDemoAnswers } from '../../src/data/questions';
import { buildMindMapReport } from '../../src/engine/archetypes';
import {
  countDriveWins,
  isExplorationComplete,
  sanitizeExploration,
} from '../../src/engine/exploration';
import { buildPortrait, describeLeader } from '../../src/engine/portrait';
import { summarizeReliability } from '../../src/engine/reliability';
import { formatReportForTts } from '../../src/engine/ttsFormatter';
import { AXIS_IDS, type ExplorationResult } from '../../src/types/mindMap';
import {
  exportReportToJson,
  exportReportToMarkdown,
  parseImportedReportJson,
} from '../../src/utils/export';
import {
  clearHistory,
  loadHistory,
  reconstructReport,
  saveReportToHistory,
} from '../../src/utils/storage';

function answered(
  overrides: (item: (typeof EXPLORATION_ITEMS)[number]) => number | undefined = () => undefined,
): ExplorationResult {
  return {
    rushedCount: 0,
    answers: Object.fromEntries(
      EXPLORATION_ITEMS.map((item) => [
        item.id,
        overrides(item) ??
          (item.type === 'likert' ? 3 : item.type === 'scenario' ? 0 : 0),
      ]),
    ),
  };
}

const deep = (exploration?: ExplorationResult) =>
  buildMindMapReport(getDemoAnswers('deep'), {
    mode: 'deep',
    id: 'test-pruzkum',
    completedAt: new Date('2026-12-26T20:00:00Z'),
    exploration,
  });

describe('otázky Velkého průzkumu', () => {
  it('mají jedinečná označení i znění a vyvážené směry', () => {
    const ids = EXPLORATION_ITEMS.map((item) => item.id);
    expect(new Set(ids).size).toBe(ids.length);
    const texts = EXPLORATION_ITEMS.filter((item) => item.type === 'likert').map((item) => item.text);
    expect(new Set(texts).size).toBe(texts.length);
    for (const axisId of AXIS_IDS) {
      const items = EXPLORATION_ITEMS.filter(
        (item) => item.type === 'likert' && item.scale.kind === 'axis' && item.scale.axis === axisId,
      );
      expect(items).toHaveLength(2);
      expect(items.filter((item) => item.type === 'likert' && item.reverse)).toHaveLength(1);
    }
    for (const kind of ['reactivity', 'reassurance', 'distance'] as const) {
      const items = EXPLORATION_ITEMS.filter(
        (item) => item.type === 'likert' && item.scale.kind === kind,
      );
      expect(items.filter((item) => item.type === 'likert' && item.reverse)).toHaveLength(
        items.length / 2,
      );
    }
  });

  it('postaví každou motivaci proti každé právě jednou a nabídne různá znění', () => {
    const pairs = EXPLORATION_ITEMS.flatMap((item) =>
      item.type === 'pair' && item.meaning.kind === 'drive'
        ? [[...item.meaning.ids].sort().join('-')]
        : [],
    );
    expect(pairs).toHaveLength(15);
    expect(new Set(pairs).size).toBe(15);
    const statements = EXPLORATION_ITEMS.flatMap((item) =>
      item.type === 'pair' && item.meaning.kind === 'drive' ? [...item.options] : [],
    );
    expect(new Set(statements).size).toBe(30);
  });

  it('míchá pořadí možností, takže styl nejde poznat podle místa', () => {
    for (const stage of EXPLORATION_STAGES) {
      for (const item of stage.items) {
        expect([...optionOrder(item)].sort()).toEqual(
          item.type === 'scenario' ? [0, 1, 2, 3, 4] : [0, 1],
        );
      }
    }
    const firsts = EXPLORATION_ITEMS.filter((item) => item.type === 'scenario').map(
      (item) => optionOrder(item)[0],
    );
    expect(new Set(firsts).size).toBeGreaterThanOrEqual(4);
  });
});

describe('vyhodnocení Velkého průzkumu', () => {
  it('pozná styl z voleb v situacích', () => {
    SCENARIO_STYLES.thinking.forEach((style, index) => {
      const result = answered((item) =>
        item.type === 'scenario' && item.scale === 'thinking' ? index : undefined,
      );
      const portrait = buildPortrait(deep().scoring.profileVector, result);
      expect(portrait.thinking[0].id).toBe(style);
    });
    SCENARIO_STYLES.conflict.forEach((style, index) => {
      const result = answered((item) =>
        item.type === 'scenario' && item.scale === 'conflict' ? index : undefined,
      );
      expect(buildPortrait(deep().scoring.profileVector, result).conflict[0].id).toBe(style);
    });
  });

  it('temperament se řídí přímými otázkami na náladu a vztek', () => {
    const vector = { ...deep().scoring.profileVector, extraversion: 80 };
    const calm = answered((item) =>
      item.type === 'likert' && item.scale.kind === 'reactivity' ? (item.reverse ? 5 : 1) : undefined,
    );
    const stormy = answered((item) =>
      item.type === 'likert' && item.scale.kind === 'reactivity' ? (item.reverse ? 1 : 5) : undefined,
    );
    expect(buildPortrait(vector, calm).temperament.ranked[0].id).toBe('sangvinik');
    expect(buildPortrait(vector, stormy).temperament.ranked[0].id).toBe('cholerik');
  });

  it('motivace počítá jako vítězství v soubojích a procenta dají 100', () => {
    const wins = countDriveWins(answered());
    expect(Object.values(wins).reduce((sum, value) => sum + value, 0)).toBe(15);
    const portrait = buildPortrait(deep().scoring.profileVector, answered());
    for (const list of [portrait.drives, portrait.conflict, portrait.thinking, portrait.stress!]) {
      expect(list.reduce((sum, item) => sum + item.percent, 0)).toBe(100);
    }
  });

  it('zúží rozpětí přesnosti a obrázky posunou osu jen mírně', () => {
    const without = deep();
    const demo = { answers: getDemoExplorationAnswers(), rushedCount: 0 };
    expect(isExplorationComplete(demo.answers)).toBe(true);
    expect(summarizeReliability(deep(demo)).averageMargin).toBeLessThanOrEqual(
      summarizeReliability(without).averageMargin,
    );
    const allLow = answered((item) => (item.type === 'picture' ? 0 : undefined));
    const allHigh = answered((item) => (item.type === 'picture' ? 1 : undefined));
    for (const axisId of AXIS_IDS) {
      const difference =
        deep(allHigh).scoring.profileVector[axisId] - deep(allLow).scoring.profileVector[axisId];
      expect(difference).toBeGreaterThanOrEqual(0);
      expect(difference).toBeLessThanOrEqual(14);
    }
  });

  it('upozorní na přikrášlování a na odpovídání bez čtení', () => {
    const flattering = answered((item) =>
      item.type === 'likert' && item.scale.kind === 'candour' ? 5 : undefined,
    );
    const ids = summarizeReliability(deep({ ...flattering, rushedCount: 40 })).notes.map(
      (note) => note.id,
    );
    expect(ids).toEqual(expect.arrayContaining(['candour', 'rushed']));
  });
});

describe('uložení a záloha', () => {
  const result = { answers: getDemoExplorationAnswers(), rushedCount: 2 };

  it('druhá část přežije historii i zálohu beze změny výsledku', () => {
    clearHistory();
    const report = deep(result);
    saveReportToHistory(report);
    const [record] = loadHistory();
    expect(record.exploration).toEqual(result);
    expect(reconstructReport(record).scoring).toEqual(report.scoring);

    const imported = parseImportedReportJson(exportReportToJson(report));
    expect(imported.ok && imported.report.scoring).toEqual(report.scoring);
    expect(imported.ok && imported.record.exploration).toEqual(result);
    clearHistory();
  });

  it('neúplnou nebo podvrženou druhou část nepustí dál', () => {
    expect(sanitizeExploration(null)).toBeUndefined();
    expect(sanitizeExploration({ answers: { k1: 1 } })).toBeUndefined();
    expect(
      sanitizeExploration({ answers: { ...result.answers, k1: 9 } }),
    ).toBeUndefined();
    const broken = JSON.parse(exportReportToJson(deep(result)));
    broken.exploration.answers.k1 = 9;
    expect(parseImportedReportJson(JSON.stringify(broken)).ok).toBe(false);
  });

  it('starší výsledek bez druhé části funguje dál jako odhad', () => {
    const imported = parseImportedReportJson(exportReportToJson(deep()));
    expect(imported.ok && imported.record.exploration).toBeUndefined();
    const portrait = buildPortrait(deep().scoring.profileVector);
    expect(portrait.isMeasured).toBe(false);
    expect(portrait.stress).toBeNull();
  });

  it('promítne se do textu i předčítání', () => {
    const report = deep(result);
    expect(exportReportToMarkdown(report)).toContain('**Pod tlakem:**');
    expect(formatReportForTts(report).fullText).toContain('V blízkých vztazích');
  });
});

describe('nerozhodný výsledek', () => {
  it('při shodě tří a více možností netvrdí vítěze', () => {
    const tie = [20, 20, 20, 20, 20].map((percent, index) => ({
      id: String(index), name: `N${index}`, text: 'T', percent,
    }));
    expect(describeLeader(tie).isMixed).toBe(true);
    expect(describeLeader([{ ...tie[0], percent: 44 }, ...tie.slice(1)]).name).toBe('N0');
  });
});
