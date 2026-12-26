import { describe, expect, it } from 'vitest';
import {
  AXES,
  AXIS_MAP,
  DEMO_ANSWERS,
  LIKERT_OPTIONS,
  QUESTIONS,
  getDemoAnswers,
  getQuestionsForMode,
} from '../../src/data/questions';
import { isValidLikertValue } from '../../src/engine/scoring';
import { AXIS_IDS, type AxisId, type BandLevel } from '../../src/types/mindMap';

const EXPECTED_AXES: ReadonlyArray<{
  id: AxisId;
  name: string;
  leftLabel: string;
  rightLabel: string;
  highScorePole: 'left' | 'right';
}> = [
  {
    id: 'honesty',
    name: 'Poctivost a pokora',
    leftLabel: 'Přímý a férový',
    rightLabel: 'Strategický a ambiciózní',
    highScorePole: 'left',
  },
  {
    id: 'emotionality',
    name: 'Emoční reaktivita',
    leftLabel: 'Klidný a odolný',
    rightLabel: 'Citlivý a vnímavý',
    highScorePole: 'right',
  },
  {
    id: 'extraversion',
    name: 'Extraverze a energie',
    leftLabel: 'Tichý pozorovatel',
    rightLabel: 'Společenský tahoun',
    highScorePole: 'right',
  },
  {
    id: 'agreeableness',
    name: 'Přívětivost v konfliktu',
    leftLabel: 'Konfrontační a přímý',
    rightLabel: 'Smířlivý a tolerantní',
    highScorePole: 'right',
  },
  {
    id: 'conscientiousness',
    name: 'Svědomitost a řád',
    leftLabel: 'Spontánní a flexibilní',
    rightLabel: 'Systematický a disciplinovaný',
    highScorePole: 'right',
  },
  {
    id: 'openness',
    name: 'Otevřenost a zvídavost',
    leftLabel: 'Pragmatický realista',
    rightLabel: 'Hledač nových myšlenek',
    highScorePole: 'right',
  },
  {
    id: 'cognitiveStyle',
    name: 'Kognitivní styl',
    leftLabel: 'Analyticko-datový',
    rightLabel: 'Intuitivně-celostní',
    highScorePole: 'right',
  },
  {
    id: 'riskAppetite',
    name: 'Tempo a vztah k riziku',
    leftLabel: 'Opatrný stratég',
    rightLabel: 'Odvážný experimentátor',
    highScorePole: 'right',
  },
];

describe('LIKERT_OPTIONS contract', () => {
  it('defines exact 5-point Czech Likert scale with matching key hints', () => {
    expect(LIKERT_OPTIONS).toHaveLength(5);
    expect(LIKERT_OPTIONS.map((o) => o.value)).toEqual([1, 2, 3, 4, 5]);
    expect(LIKERT_OPTIONS.map((o) => o.keyHint)).toEqual(['1', '2', '3', '4', '5']);
    expect(LIKERT_OPTIONS.map((o) => o.label)).toEqual([
      'Rozhodně nesouhlasím',
      'Spíše nesouhlasím',
      'Neutrální',
      'Spíše souhlasím',
      'Rozhodně souhlasím',
    ]);
    for (const option of LIKERT_OPTIONS) {
      expect(option.shortLabel.trim().length).toBeGreaterThan(0);
    }
  });
});

describe('AXES and AXIS_MAP contract', () => {
  it('matches all 8 bipolar axes, poles, and highScorePole polarities exactly', () => {
    expect(AXES).toHaveLength(8);
    expect(AXES.map((axis) => axis.id)).toEqual([...AXIS_IDS]);

    for (let i = 0; i < EXPECTED_AXES.length; i += 1) {
      const expected = EXPECTED_AXES[i];
      const actual = AXES[i];

      expect(actual.id).toBe(expected.id);
      expect(actual.name).toBe(expected.name);
      expect(actual.leftPole.label).toBe(expected.leftLabel);
      expect(actual.rightPole.label).toBe(expected.rightLabel);
      expect(actual.highScorePole).toBe(expected.highScorePole);
      expect(AXIS_MAP[expected.id]).toBe(actual);
    }
  });

  it('defines complete, TTS-clean descriptions and all 3 bands on every axis', () => {
    const bandSpecs: ReadonlyArray<{
      level: BandLevel;
      label: 'Nízké' | 'Vyvážené' | 'Vysoké';
      rangeLabel: '0–39 %' | '40–60 %' | '61–100 %';
    }> = [
      { level: 'low', label: 'Nízké', rangeLabel: '0–39 %' },
      { level: 'balanced', label: 'Vyvážené', rangeLabel: '40–60 %' },
      { level: 'high', label: 'Vysoké', rangeLabel: '61–100 %' },
    ];

    const forbiddenTtsSymbols = /[#*%()[\]{}_`•↔→|]/;

    for (const axis of AXES) {
      expect(axis.shortName.trim().length).toBeGreaterThan(0);
      expect(axis.summary.trim().length).toBeGreaterThan(20);
      expect(axis.leftPole.description.trim().length).toBeGreaterThan(20);
      expect(axis.rightPole.description.trim().length).toBeGreaterThan(20);

      for (const prose of [
        axis.summary,
        axis.leftPole.description,
        axis.rightPole.description,
      ]) {
        expect(prose).not.toMatch(forbiddenTtsSymbols);
        expect(prose).not.toMatch(/\s{2,}/);
      }

      for (const spec of bandSpecs) {
        const detail = axis.bands[spec.level];
        expect(detail.level).toBe(spec.level);
        expect(detail.label).toBe(spec.label);
        expect(detail.rangeLabel).toBe(spec.rangeLabel);
        expect(detail.title.trim().length).toBeGreaterThan(5);
        expect(detail.description.trim().length).toBeGreaterThan(30);
        expect(detail.title).not.toMatch(forbiddenTtsSymbols);
        expect(detail.description).not.toMatch(forbiddenTtsSymbols);
        expect(detail.title).not.toMatch(/\s{2,}/);
        expect(detail.description).not.toMatch(/\s{2,}/);
      }
    }
  });
});

describe('QUESTIONS and getQuestionsForMode psychometric invariants', () => {
  it('contains 64 unique ordered questions and 32 quick-mode questions', () => {
    expect(QUESTIONS).toHaveLength(64);
    const ids = new Set(QUESTIONS.map((q) => q.id));
    expect(ids.size).toBe(64);

    QUESTIONS.forEach((question, index) => {
      const expectedOrder = index + 1;
      expect(question.order).toBe(expectedOrder);
      expect(question.id).toBe(`q${String(expectedOrder).padStart(2, '0')}`);
      expect(AXIS_IDS).toContain(question.axis);
    });

    const deepQuestions = getQuestionsForMode('deep');
    const quickQuestions = getQuestionsForMode('quick');

    expect(deepQuestions).toHaveLength(64);
    expect(deepQuestions).not.toBe(QUESTIONS);
    expect(deepQuestions).toEqual([...QUESTIONS]);

    expect(quickQuestions).toHaveLength(32);
    expect(quickQuestions.every((q) => q.inQuickMode)).toBe(true);
  });

  it('maintains exact direct/reverse balance per axis in deep, quick, and deep-only subsets', () => {
    const deep = getQuestionsForMode('deep');
    const quick = getQuestionsForMode('quick');
    const deepOnly = QUESTIONS.filter((q) => !q.inQuickMode);

    expect(deepOnly).toHaveLength(32);

    for (const axisId of AXIS_IDS) {
      const deepAxis = deep.filter((q) => q.axis === axisId);
      const quickAxis = quick.filter((q) => q.axis === axisId);
      const deepOnlyAxis = deepOnly.filter((q) => q.axis === axisId);

      expect(deepAxis).toHaveLength(8);
      expect(deepAxis.filter((q) => !q.reverse)).toHaveLength(4);
      expect(deepAxis.filter((q) => q.reverse)).toHaveLength(4);

      expect(quickAxis).toHaveLength(4);
      expect(quickAxis.filter((q) => !q.reverse)).toHaveLength(2);
      expect(quickAxis.filter((q) => q.reverse)).toHaveLength(2);

      expect(deepOnlyAxis).toHaveLength(4);
      expect(deepOnlyAxis.filter((q) => !q.reverse)).toHaveLength(2);
      expect(deepOnlyAxis.filter((q) => q.reverse)).toHaveLength(2);
    }
  });

  it('has zero adjacent same-axis questions in both deep and quick modes', () => {
    for (const mode of ['deep', 'quick'] as const) {
      const modeQuestions = getQuestionsForMode(mode);
      for (let i = 1; i < modeQuestions.length; i += 1) {
        expect(modeQuestions[i].axis).not.toBe(modeQuestions[i - 1].axis);
      }
    }
  });

  it('returns cloned mutable Question objects from getQuestionsForMode without mutating QUESTIONS', () => {
    for (const mode of ['quick', 'deep'] as const) {
      const cloned = getQuestionsForMode(mode);
      const targetIndex = cloned.length - 1;
      const originalInBank = QUESTIONS.find((q) => q.id === cloned[targetIndex].id)!;
      const snapshot = { ...originalInBank };

      expect(cloned[targetIndex]).not.toBe(originalInBank);
      expect(Object.isFrozen(cloned[targetIndex])).toBe(false);

      cloned[targetIndex].text = 'Změněný testovací text.';
      cloned[targetIndex].reverse = !cloned[targetIndex].reverse;
      cloned[targetIndex].inQuickMode = !cloned[targetIndex].inQuickMode;

      expect(originalInBank).toEqual(snapshot);
    }
  });

  it('deep-freezes LIKERT_OPTIONS, AXES, AXIS_MAP, QUESTIONS, and DEMO_ANSWERS', () => {
    expect(Object.isFrozen(LIKERT_OPTIONS)).toBe(true);
    for (const option of LIKERT_OPTIONS) {
      expect(Object.isFrozen(option)).toBe(true);
    }

    expect(Object.isFrozen(AXES)).toBe(true);
    expect(Object.isFrozen(AXIS_MAP)).toBe(true);
    for (const axis of AXES) {
      expect(Object.isFrozen(axis)).toBe(true);
      expect(Object.isFrozen(axis.leftPole)).toBe(true);
      expect(Object.isFrozen(axis.rightPole)).toBe(true);
      expect(Object.isFrozen(axis.bands)).toBe(true);
      expect(Object.isFrozen(axis.bands.low)).toBe(true);
      expect(Object.isFrozen(axis.bands.balanced)).toBe(true);
      expect(Object.isFrozen(axis.bands.high)).toBe(true);
    }

    expect(Object.isFrozen(QUESTIONS)).toBe(true);
    for (const question of QUESTIONS) {
      expect(Object.isFrozen(question)).toBe(true);
    }

    expect(Object.isFrozen(DEMO_ANSWERS)).toBe(true);
    expect(Object.isFrozen(getDemoAnswers('deep'))).toBe(false);
    expect(Object.isFrozen(getDemoAnswers('quick'))).toBe(false);
  });
});

describe('Czech linguistic hygiene and negative constraints', () => {
  it('uses unique, trimmed, properly punctuated, gender-neutral Czech statements', () => {
    const texts = new Set<string>();
    const czechDiacritics = /[áčďéěíňóřšťúůýž]/i;
    const genderedWords = /(?<!\p{L})(rád|ráda|sám|sama)(?!\p{L})/iu;
    const slashGender = /[a-záčďéěíňóřšťúůýž]\/[aá]/iu;
    const wipMarkers = /\b(todo|tbd|fixme|wip|xxx)\b/i;
    const forbiddenSymbols = /[#*%()[\]{}_`•↔→|]/;

    for (const question of QUESTIONS) {
      expect(question.text).toBe(question.text.trim());
      expect(question.text).toMatch(/^\p{Lu}/u);
      expect(question.text.endsWith('.')).toBe(true);
      expect(question.text).toMatch(czechDiacritics);
      expect(question.text).not.toMatch(/\s{2,}/);
      expect(question.text).not.toMatch(genderedWords);
      expect(question.text).not.toMatch(slashGender);
      expect(question.text).not.toMatch(wipMarkers);
      expect(question.text).not.toMatch(forbiddenSymbols);
      texts.add(question.text);
    }

    expect(texts.size).toBe(64);
  });

  it('contains zero WIP markers across AXES and LIKERT_OPTIONS', () => {
    const wipMarkers = /\b(todo|tbd|fixme|wip|xxx)\b/i;

    for (const option of LIKERT_OPTIONS) {
      expect(option.label).not.toMatch(wipMarkers);
      expect(option.shortLabel).not.toMatch(wipMarkers);
    }

    for (const axis of AXES) {
      const fields = [
        axis.name,
        axis.shortName,
        axis.summary,
        axis.leftPole.label,
        axis.leftPole.description,
        axis.rightPole.label,
        axis.rightPole.description,
        axis.bands.low.title,
        axis.bands.low.description,
        axis.bands.balanced.title,
        axis.bands.balanced.description,
        axis.bands.high.title,
        axis.bands.high.description,
      ];
      for (const field of fields) {
        expect(field).not.toMatch(wipMarkers);
      }
    }
  });

  it('uses grammatical Czech singular vykání without pluralisms across all axis and band descriptions', () => {
    const forbiddenPluralisms = /\b(aniž byste|zůstáváte soustředění)\b/iu;

    for (const axis of AXES) {
      const texts = [
        axis.summary,
        axis.leftPole.description,
        axis.rightPole.description,
        axis.bands.low.title,
        axis.bands.low.description,
        axis.bands.balanced.title,
        axis.bands.balanced.description,
        axis.bands.high.title,
        axis.bands.high.description,
      ];
      for (const text of texts) {
        expect(text).not.toMatch(forbiddenPluralisms);
      }
    }
  });
});

describe('DEMO_ANSWERS and getDemoAnswers', () => {
  it('prefills all 64 question IDs with valid Likert values covering the entire 1..5 range', () => {
    const keys = Object.keys(DEMO_ANSWERS);
    expect(keys).toHaveLength(64);

    const seenValues = new Set<number>();
    for (const question of QUESTIONS) {
      const value = DEMO_ANSWERS[question.id];
      expect(isValidLikertValue(value)).toBe(true);
      seenValues.add(value);
    }

    expect([...seenValues].sort()).toEqual([1, 2, 3, 4, 5]);
  });

  it('returns fresh shallow copies for deep and quick modes without aliasing DEMO_ANSWERS', () => {
    const deepDefault = getDemoAnswers();
    const deepExplicit = getDemoAnswers('deep');
    const quickSubset = getDemoAnswers('quick');

    expect(deepDefault).toEqual(DEMO_ANSWERS);
    expect(deepExplicit).toEqual(DEMO_ANSWERS);
    expect(deepDefault).not.toBe(DEMO_ANSWERS);
    expect(deepExplicit).not.toBe(DEMO_ANSWERS);

    const originalQ01 = DEMO_ANSWERS.q01;
    deepDefault.q01 = originalQ01 === 5 ? 1 : 5;
    expect(DEMO_ANSWERS.q01).toBe(originalQ01);

    const quickIds = getQuestionsForMode('quick').map((q) => q.id);
    expect(Object.keys(quickSubset)).toHaveLength(32);
    expect(Object.keys(quickSubset).sort()).toEqual([...quickIds].sort());
    for (const id of quickIds) {
      expect(quickSubset[id]).toBe(DEMO_ANSWERS[id]);
    }
  });
});
