import { describe, expect, it } from 'vitest';
import {
  AXES,
  AXIS_MAP,
  DEMO_ANSWERS,
  QUESTIONS,
  getDemoAnswers,
  getQuestionsForMode,
} from '../../src/data/questions';
import {
  BAND_LABELS,
  BAND_THRESHOLDS,
  calculateAxisScore,
  classifyBand,
  isValidLikertValue,
  reverseLikertValue,
  scoreAssessment,
} from '../../src/engine/scoring';
import {
  AXIS_IDS,
  type AnswerMap,
  type AxisId,
  type LikertValue,
  type Question,
} from '../../src/types/mindMap';

function buildSyntheticDirectQuestions(axis: AxisId, count: number): Question[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `syn_${axis}_${index + 1}`,
    order: index + 1,
    axis,
    reverse: false,
    inQuickMode: true,
    text: `Syntetická položka ${index + 1}.`,
  }));
}

function buildAnswersForExactScore(questions: readonly Question[], targetScore: number): AnswerMap {
  // With 25 direct items (max delta = 100), effectiveSum - 25 === targetScore.
  let remaining = targetScore;
  const answers: AnswerMap = {};
  for (const question of questions) {
    const add = Math.min(4, remaining);
    answers[question.id] = (1 + add) as LikertValue;
    remaining -= add;
  }
  return answers;
}

describe('Scoring constants', () => {
  it('exports exact BAND_THRESHOLDS and BAND_LABELS', () => {
    expect(BAND_THRESHOLDS).toEqual({
      lowMax: 39,
      balancedMin: 40,
      balancedMax: 60,
      highMin: 61,
    });
    expect(BAND_LABELS).toEqual({
      low: 'Nízké',
      balanced: 'Vyvážené',
      high: 'Vysoké',
    });
  });
});

describe('isValidLikertValue', () => {
  it('accepts integers 1 through 5', () => {
    for (const value of [1, 2, 3, 4, 5]) {
      expect(isValidLikertValue(value)).toBe(true);
    }
  });

  it('rejects out-of-range, non-integer, non-finite, and non-numeric values', () => {
    const invalidInputs: unknown[] = [
      0,
      -0,
      -1,
      6,
      2.5,
      4.0001,
      Number.NaN,
      Number.POSITIVE_INFINITY,
      Number.NEGATIVE_INFINITY,
      '5',
      '1',
      true,
      false,
      null,
      undefined,
      {},
      [],
    ];
    for (const invalid of invalidInputs) {
      expect(isValidLikertValue(invalid)).toBe(false);
    }
  });
});

describe('reverseLikertValue', () => {
  it('inverts 1..5 symmetrically and satisfies involution', () => {
    const expected: Record<LikertValue, LikertValue> = {
      1: 5,
      2: 4,
      3: 3,
      4: 2,
      5: 1,
    };

    for (const value of [1, 2, 3, 4, 5] as const) {
      const reversed = reverseLikertValue(value);
      expect(reversed).toBe(expected[value]);
      expect(reverseLikertValue(reversed)).toBe(value);
    }
  });

  it('throws RangeError for invalid runtime Likert values including null-prototype objects', () => {
    const invalidValues = [
      0,
      6,
      2.5,
      Number.NaN,
      Object.create(null),
    ] as unknown as LikertValue[];
    for (const invalid of invalidValues) {
      expect(() => reverseLikertValue(invalid)).toThrow(RangeError);
    }
  });
});

describe('classifyBand', () => {
  it('partitions every integer 0..100 cleanly across low, balanced, and high', () => {
    for (let score = 0; score <= 100; score += 1) {
      if (score <= 39) {
        expect(classifyBand(score)).toBe('low');
      } else if (score <= 60) {
        expect(classifyBand(score)).toBe('balanced');
      } else {
        expect(classifyBand(score)).toBe('high');
      }
    }
  });

  it('rounds floats before threshold comparison and handles clamping, -0, and non-finite inputs', () => {
    expect(classifyBand(39.4)).toBe('low');
    expect(classifyBand(39.5)).toBe('balanced');
    expect(classifyBand(39.6)).toBe('balanced');
    expect(classifyBand(60.4)).toBe('balanced');
    expect(classifyBand(60.5)).toBe('high');
    expect(classifyBand(60.6)).toBe('high');

    expect(classifyBand(-100)).toBe('low');
    expect(classifyBand(-1)).toBe('low');
    expect(classifyBand(-0)).toBe('low');
    expect(classifyBand(100.1)).toBe('high');
    expect(classifyBand(500)).toBe('high');

    expect(classifyBand(Number.NaN)).toBe('balanced');
    expect(classifyBand(Number.POSITIVE_INFINITY)).toBe('balanced');
    expect(classifyBand(Number.NEGATIVE_INFINITY)).toBe('balanced');
    expect(classifyBand('75' as unknown as number)).toBe('balanced');
  });
});

describe('Axis polarity (honesty highScorePole=left vs axes 2..8 highScorePole=right)', () => {
  it('maps exact boundary scores 0, 39, 40, 50, 60, 61, 100 accurately for honesty (left) and openness (right)', () => {
    const honestyQuestions = buildSyntheticDirectQuestions('honesty', 25);
    const opennessQuestions = buildSyntheticDirectQuestions('openness', 25);

    const cases: ReadonlyArray<{
      score: number;
      band: 'low' | 'balanced' | 'high';
      bandLabel: 'Nízké' | 'Vyvážené' | 'Vysoké';
      honestyDominant: 'left' | 'right' | 'balanced';
      opennessDominant: 'left' | 'right' | 'balanced';
    }> = [
      { score: 0, band: 'low', bandLabel: 'Nízké', honestyDominant: 'right', opennessDominant: 'left' },
      { score: 39, band: 'low', bandLabel: 'Nízké', honestyDominant: 'right', opennessDominant: 'left' },
      { score: 40, band: 'balanced', bandLabel: 'Vyvážené', honestyDominant: 'balanced', opennessDominant: 'balanced' },
      { score: 50, band: 'balanced', bandLabel: 'Vyvážené', honestyDominant: 'balanced', opennessDominant: 'balanced' },
      { score: 60, band: 'balanced', bandLabel: 'Vyvážené', honestyDominant: 'balanced', opennessDominant: 'balanced' },
      { score: 61, band: 'high', bandLabel: 'Vysoké', honestyDominant: 'left', opennessDominant: 'right' },
      { score: 100, band: 'high', bandLabel: 'Vysoké', honestyDominant: 'left', opennessDominant: 'right' },
    ];

    for (const c of cases) {
      const honestyResult = calculateAxisScore(
        AXIS_MAP.honesty,
        honestyQuestions,
        buildAnswersForExactScore(honestyQuestions, c.score),
      );
      expect(honestyResult.score).toBe(c.score);
      expect(honestyResult.leftPercent).toBe(c.score);
      expect(honestyResult.rightPercent).toBe(100 - c.score);
      expect(honestyResult.leftPercent + honestyResult.rightPercent).toBe(100);
      expect(honestyResult.band).toBe(c.band);
      expect(honestyResult.bandLabel).toBe(c.bandLabel);
      expect(honestyResult.dominantPole).toBe(c.honestyDominant);
      expect(Object.is(honestyResult.score, -0)).toBe(false);
      expect(Object.is(honestyResult.leftPercent, -0)).toBe(false);
      expect(Object.is(honestyResult.rightPercent, -0)).toBe(false);

      const opennessResult = calculateAxisScore(
        AXIS_MAP.openness,
        opennessQuestions,
        buildAnswersForExactScore(opennessQuestions, c.score),
      );
      expect(opennessResult.score).toBe(c.score);
      expect(opennessResult.leftPercent).toBe(100 - c.score);
      expect(opennessResult.rightPercent).toBe(c.score);
      expect(opennessResult.leftPercent + opennessResult.rightPercent).toBe(100);
      expect(opennessResult.band).toBe(c.band);
      expect(opennessResult.bandLabel).toBe(c.bandLabel);
      expect(opennessResult.dominantPole).toBe(c.opennessDominant);
      expect(Object.is(opennessResult.score, -0)).toBe(false);
      expect(Object.is(opennessResult.leftPercent, -0)).toBe(false);
      expect(Object.is(opennessResult.rightPercent, -0)).toBe(false);
    }
  });

  it('scores directional extremes (0% and 100%) on the real question bank in both quick and deep modes', () => {
    for (const mode of ['quick', 'deep'] as const) {
      const modeQuestions = getQuestionsForMode(mode);

      const allHighAnswers: AnswerMap = {};
      const allLowAnswers: AnswerMap = {};
      for (const q of modeQuestions) {
        allHighAnswers[q.id] = q.reverse ? 1 : 5;
        allLowAnswers[q.id] = q.reverse ? 5 : 1;
      }

      const highSummary = scoreAssessment(allHighAnswers, mode);
      expect(highSummary.isComplete).toBe(true);
      expect(highSummary.answeredQuestions).toBe(modeQuestions.length);
      expect(highSummary.totalQuestions).toBe(modeQuestions.length);

      for (const result of highSummary.axes) {
        expect(result.score).toBe(100);
        expect(result.band).toBe('high');
        expect(result.bandLabel).toBe('Vysoké');
        expect(result.leftPercent + result.rightPercent).toBe(100);
        if (result.axisId === 'honesty') {
          expect(result.leftPercent).toBe(100);
          expect(result.rightPercent).toBe(0);
          expect(result.dominantPole).toBe('left');
        } else {
          expect(result.leftPercent).toBe(0);
          expect(result.rightPercent).toBe(100);
          expect(result.dominantPole).toBe('right');
        }
      }

      const lowSummary = scoreAssessment(allLowAnswers, mode);
      expect(lowSummary.isComplete).toBe(true);
      for (const result of lowSummary.axes) {
        expect(result.score).toBe(0);
        expect(result.band).toBe('low');
        expect(result.bandLabel).toBe('Nízké');
        expect(result.leftPercent + result.rightPercent).toBe(100);
        if (result.axisId === 'honesty') {
          expect(result.leftPercent).toBe(0);
          expect(result.rightPercent).toBe(100);
          expect(result.dominantPole).toBe('right');
        } else {
          expect(result.leftPercent).toBe(100);
          expect(result.rightPercent).toBe(0);
          expect(result.dominantPole).toBe('left');
        }
      }
    }
  });
});

describe('Acquiescence neutrality and discrete midpoint rounding', () => {
  it('yields exact 50/50 Vyvážené for every uniform Likert answer (1..5) in both quick and deep modes', () => {
    for (const mode of ['quick', 'deep'] as const) {
      const modeQuestions = getQuestionsForMode(mode);
      const expectedTotal = mode === 'quick' ? 32 : 64;

      for (const uniformValue of [1, 2, 3, 4, 5] as const) {
        const answers: AnswerMap = {};
        for (const q of modeQuestions) {
          answers[q.id] = uniformValue;
        }

        const summary = scoreAssessment(answers, mode);
        expect(summary.mode).toBe(mode);
        expect(summary.isComplete).toBe(true);
        expect(summary.answeredQuestions).toBe(expectedTotal);
        expect(summary.totalQuestions).toBe(expectedTotal);

        for (const axisResult of summary.axes) {
          expect(axisResult.score).toBe(50);
          expect(axisResult.leftPercent).toBe(50);
          expect(axisResult.rightPercent).toBe(50);
          expect(axisResult.band).toBe('balanced');
          expect(axisResult.bandLabel).toBe('Vyvážené');
          expect(axisResult.dominantPole).toBe('balanced');
          expect(summary.profileVector[axisResult.axisId]).toBe(50);
        }
      }
    }
  });

  it('maintains leftPercent + rightPercent === 100 and exact .5 midpoint rounding across all sums for N=4 and N=8', () => {
    for (const itemCount of [4, 8] as const) {
      const synthQuestions = buildSyntheticDirectQuestions('openness', itemCount);
      const maxDelta = 4 * itemCount;

      for (let delta = 0; delta <= maxDelta; delta += 1) {
        let remaining = delta;
        const answers: AnswerMap = {};
        for (const q of synthQuestions) {
          const add = Math.min(4, remaining);
          answers[q.id] = (1 + add) as LikertValue;
          remaining -= add;
        }

        const result = calculateAxisScore(AXIS_MAP.openness, synthQuestions, answers);
        const expectedScore = Math.round((delta / maxDelta) * 100);

        expect(result.score).toBe(expectedScore);
        expect(result.leftPercent + result.rightPercent).toBe(100);
        expect(Number.isInteger(result.score)).toBe(true);
        expect(Object.is(result.score, -0)).toBe(false);
        expect(Object.is(result.leftPercent, -0)).toBe(false);
        expect(Object.is(result.rightPercent, -0)).toBe(false);

        // Verify exact .5 midpoints (12.5->13, 37.5->38, 62.5->63, 87.5->88)
        if ((delta / maxDelta) * 100 === 12.5) {
          expect(result.rightPercent).toBe(13);
          expect(result.leftPercent).toBe(87);
        } else if ((delta / maxDelta) * 100 === 37.5) {
          expect(result.rightPercent).toBe(38);
          expect(result.leftPercent).toBe(62);
        } else if ((delta / maxDelta) * 100 === 62.5) {
          expect(result.rightPercent).toBe(63);
          expect(result.leftPercent).toBe(37);
        } else if ((delta / maxDelta) * 100 === 87.5) {
          expect(result.rightPercent).toBe(88);
          expect(result.leftPercent).toBe(12);
        }
      }
    }
  });

  it('rounds exact IEEE-754 .5 midpoints without precision drift on custom question banks (e.g. n=10, k=23 -> 58)', () => {
    const midpointCases: ReadonlyArray<{ n: number; k: number; expected: number }> = [
      { n: 10, k: 23, expected: 58 }, // exact 57.5 -> 58
      { n: 20, k: 46, expected: 58 }, // exact 57.5 -> 58
      { n: 50, k: 29, expected: 15 }, // exact 14.5 -> 15
    ];

    for (const { n, k, expected } of midpointCases) {
      const synthQuestions = buildSyntheticDirectQuestions('openness', n);
      let remaining = k;
      const answers: AnswerMap = {};
      for (const question of synthQuestions) {
        const add = Math.min(4, remaining);
        answers[question.id] = (1 + add) as LikertValue;
        remaining -= add;
      }

      const result = calculateAxisScore(AXIS_MAP.openness, synthQuestions, answers);
      expect(result.answeredCount).toBe(n);
      expect(result.score).toBe(expected);
      expect(result.leftPercent + result.rightPercent).toBe(100);
    }
  });
});

describe('Incomplete, malformed, duplicate, prototype-polluted, and mode-filtered inputs', () => {
  it('handles empty answers cleanly in quick and deep modes without NaN', () => {
    for (const mode of ['quick', 'deep'] as const) {
      const summary = scoreAssessment({}, mode);
      expect(summary.isComplete).toBe(false);
      expect(summary.answeredQuestions).toBe(0);
      expect(summary.totalQuestions).toBe(mode === 'quick' ? 32 : 64);

      for (const axis of summary.axes) {
        expect(axis.score).toBe(50);
        expect(axis.leftPercent).toBe(50);
        expect(axis.rightPercent).toBe(50);
        expect(axis.answeredCount).toBe(0);
        expect(axis.totalCount).toBe(mode === 'quick' ? 4 : 8);
        expect(axis.band).toBe('balanced');
        expect(Number.isNaN(axis.score)).toBe(false);
      }
    }
  });

  it('scores partial answers strictly over answeredCount rather than totalCount', () => {
    const opennessQuestions = QUESTIONS.filter((q) => q.axis === 'openness');
    const directQ = opennessQuestions.find((q) => !q.reverse)!;
    const reverseQ = opennessQuestions.find((q) => q.reverse)!;

    const singleDirect = calculateAxisScore(AXIS_MAP.openness, QUESTIONS, {
      [directQ.id]: 5,
    });
    expect(singleDirect.score).toBe(100);
    expect(singleDirect.answeredCount).toBe(1);
    expect(singleDirect.totalCount).toBe(8);

    const singleReverse = calculateAxisScore(AXIS_MAP.openness, QUESTIONS, {
      [reverseQ.id]: 1,
    });
    expect(singleReverse.score).toBe(100);
    expect(singleReverse.answeredCount).toBe(1);

    const pairSameValue = calculateAxisScore(AXIS_MAP.openness, QUESTIONS, {
      [directQ.id]: 4,
      [reverseQ.id]: 4,
    });
    expect(pairSameValue.score).toBe(50);
    expect(pairSameValue.answeredCount).toBe(2);
    expect(pairSameValue.totalCount).toBe(8);
  });

  it('preserves totalCount and totalQuestions when answers is null or undefined', () => {
    const nullAxis = calculateAxisScore(
      AXIS_MAP.honesty,
      QUESTIONS,
      null as unknown as AnswerMap,
    );
    expect(nullAxis.totalCount).toBe(8);
    expect(nullAxis.answeredCount).toBe(0);
    expect(nullAxis.score).toBe(50);

    const undefinedSummary = scoreAssessment(undefined as unknown as AnswerMap, 'quick');
    expect(undefinedSummary.totalQuestions).toBe(32);
    expect(undefinedSummary.answeredQuestions).toBe(0);
    expect(undefinedSummary.isComplete).toBe(false);
  });

  it('never marks empty questions or empty axes as complete and keeps full 8D profileVector', () => {
    const emptyQSummary = scoreAssessment(DEMO_ANSWERS, 'deep', []);
    expect(emptyQSummary.totalQuestions).toBe(0);
    expect(emptyQSummary.answeredQuestions).toBe(0);
    expect(emptyQSummary.isComplete).toBe(false);
    expect(Object.keys(emptyQSummary.profileVector)).toEqual([...AXIS_IDS]);
    for (const id of AXIS_IDS) {
      expect(emptyQSummary.profileVector[id]).toBe(50);
    }

    const nullQSummary = scoreAssessment(
      DEMO_ANSWERS,
      'deep',
      null as unknown as Question[],
    );
    expect(nullQSummary.totalQuestions).toBe(0);
    expect(nullQSummary.isComplete).toBe(false);

    const emptyAxesSummary = scoreAssessment(DEMO_ANSWERS, 'deep', QUESTIONS, []);
    expect(emptyAxesSummary.axes).toHaveLength(0);
    expect(emptyAxesSummary.totalQuestions).toBe(0);
    expect(emptyAxesSummary.isComplete).toBe(false);
    for (const id of AXIS_IDS) {
      expect(emptyAxesSummary.profileVector[id]).toBe(50);
    }

    const singleAxisSummary = scoreAssessment(
      DEMO_ANSWERS,
      'deep',
      QUESTIONS,
      [AXIS_MAP.conscientiousness],
    );
    expect(singleAxisSummary.axes).toHaveLength(1);
    expect(singleAxisSummary.totalQuestions).toBe(8);
    expect(singleAxisSummary.isComplete).toBe(true);
    expect(singleAxisSummary.profileVector.conscientiousness).toBe(78);
    expect(singleAxisSummary.profileVector.honesty).toBe(50);
  });

  it('ignores invalid answer values in corrupted and mixed answer maps', () => {
    const honestyQuestions = QUESTIONS.filter((q) => q.axis === 'honesty');
    const directQ = honestyQuestions.find((q) => !q.reverse)!;
    const corruptedAnswers = {
      [honestyQuestions[0].id]: 0,
      [honestyQuestions[1].id]: 6,
      [honestyQuestions[2].id]: -1,
      [honestyQuestions[3].id]: 2.5,
      [honestyQuestions[4].id]: Number.NaN,
      [honestyQuestions[5].id]: Number.POSITIVE_INFINITY,
      [honestyQuestions[6].id]: '5',
      [honestyQuestions[7].id]: true,
    } as unknown as AnswerMap;

    const allCorrupted = calculateAxisScore(AXIS_MAP.honesty, QUESTIONS, corruptedAnswers);
    expect(allCorrupted.answeredCount).toBe(0);
    expect(allCorrupted.score).toBe(50);

    const mixedAnswers = {
      ...corruptedAnswers,
      [directQ.id]: 5,
    } as AnswerMap;
    const mixedResult = calculateAxisScore(AXIS_MAP.honesty, QUESTIONS, mixedAnswers);
    expect(mixedResult.answeredCount).toBe(1);
    expect(mixedResult.score).toBe(100);
  });

  it('ignores prototype-chain properties and Object.prototype keys', () => {
    const inheritedAnswers = Object.create({ q01: 5, q02: 1 }) as AnswerMap;
    const inheritedResult = calculateAxisScore(AXIS_MAP.honesty, QUESTIONS, inheritedAnswers);
    expect(inheritedResult.answeredCount).toBe(0);
    expect(inheritedResult.score).toBe(50);

    const protoQuestions: Question[] = [
      { id: 'toString', order: 1, axis: 'honesty', reverse: false, inQuickMode: true, text: 'A.' },
      { id: 'constructor', order: 2, axis: 'honesty', reverse: false, inQuickMode: true, text: 'B.' },
      { id: '__proto__', order: 3, axis: 'honesty', reverse: false, inQuickMode: true, text: 'C.' },
    ];
    const protoResult = calculateAxisScore(AXIS_MAP.honesty, protoQuestions, {});
    expect(protoResult.totalCount).toBe(3);
    expect(protoResult.answeredCount).toBe(0);
    expect(protoResult.score).toBe(50);
  });

  it('deduplicates repeated question IDs within an axis and across colliding axes', () => {
    const qDirect: Question = {
      id: 'dup_1',
      order: 1,
      axis: 'openness',
      reverse: false,
      inQuickMode: true,
      text: 'Přímá.',
    };
    const qReverse: Question = {
      id: 'dup_2',
      order: 2,
      axis: 'openness',
      reverse: true,
      inQuickMode: true,
      text: 'Reverzní.',
    };

    const withinAxis = calculateAxisScore(AXIS_MAP.openness, [qDirect, qDirect, qReverse], {
      dup_1: 5,
      dup_2: 5,
    });
    expect(withinAxis.totalCount).toBe(2);
    expect(withinAxis.answeredCount).toBe(2);
    expect(withinAxis.score).toBe(50);

    const collidingAcrossAxes: Question[] = [
      { id: 'shared_id', order: 1, axis: 'honesty', reverse: false, inQuickMode: true, text: 'A.' },
      { id: 'shared_id', order: 2, axis: 'openness', reverse: false, inQuickMode: true, text: 'B.' },
    ];
    const summary = scoreAssessment(
      { shared_id: 5 },
      'deep',
      collidingAcrossAxes,
      [AXIS_MAP.honesty, AXIS_MAP.openness],
    );
    expect(summary.totalQuestions).toBe(1);
    expect(summary.answeredQuestions).toBe(1);
    expect(summary.axes[0].totalCount).toBe(1);
    expect(summary.axes[0].score).toBe(100);
    expect(summary.axes[1].totalCount).toBe(0);
    expect(summary.axes[1].score).toBe(50);
  });

  it('filters custom questions by inQuickMode when scoreAssessment runs in quick mode', () => {
    const deepOnlyAnswers: AnswerMap = {};
    for (const q of QUESTIONS) {
      deepOnlyAnswers[q.id] = q.inQuickMode ? 3 : q.reverse ? 1 : 5;
    }

    const quickSummary = scoreAssessment(deepOnlyAnswers, 'quick', QUESTIONS, AXES);
    expect(quickSummary.totalQuestions).toBe(32);
    expect(quickSummary.answeredQuestions).toBe(32);
    expect(quickSummary.isComplete).toBe(true);
    for (const axis of quickSummary.axes) {
      expect(axis.totalCount).toBe(4);
      expect(axis.score).toBe(50);
    }
  });

  it('rejects Array containers passed as answers even when question IDs are numeric strings', () => {
    const numericIdQuestions: Question[] = [
      { id: '0', order: 1, axis: 'honesty', reverse: false, inQuickMode: true, text: 'Nula.' },
      { id: '1', order: 2, axis: 'honesty', reverse: false, inQuickMode: true, text: 'Jedna.' },
    ];
    const arrayAnswers = [5, 5] as unknown as AnswerMap;

    const axisResult = calculateAxisScore(AXIS_MAP.honesty, numericIdQuestions, arrayAnswers);
    expect(axisResult.totalCount).toBe(2);
    expect(axisResult.answeredCount).toBe(0);
    expect(axisResult.score).toBe(50);

    const summary = scoreAssessment(arrayAnswers, 'deep', numericIdQuestions, [AXIS_MAP.honesty]);
    expect(summary.totalQuestions).toBe(2);
    expect(summary.answeredQuestions).toBe(0);
    expect(summary.isComplete).toBe(false);
    expect(summary.profileVector.honesty).toBe(50);
  });

  it('skips null/undefined/malformed entries and deduplicates repeated axes in scoreAssessment', () => {
    const dirtyAndDuplicateAxes = [
      null,
      undefined,
      42,
      { id: '' },
      AXIS_MAP.honesty,
      AXIS_MAP.honesty,
    ] as unknown as typeof AXES;

    const summary = scoreAssessment(DEMO_ANSWERS, 'deep', QUESTIONS, dirtyAndDuplicateAxes);
    expect(summary.axes).toHaveLength(1);
    expect(summary.axes[0].axisId).toBe('honesty');
    expect(summary.totalQuestions).toBe(8);
    expect(summary.answeredQuestions).toBe(8);
    expect(summary.isComplete).toBe(true);
    expect(summary.profileVector.honesty).toBe(72);
    expect(summary.profileVector.openness).toBe(50);

    const nonArrayAxesSummary = scoreAssessment(
      DEMO_ANSWERS,
      'deep',
      QUESTIONS,
      null as unknown as typeof AXES,
    );
    expect(nonArrayAxesSummary.axes).toHaveLength(0);
    expect(nonArrayAxesSummary.totalQuestions).toBe(0);
    expect(nonArrayAxesSummary.isComplete).toBe(false);
  });
});

describe('DEMO_ANSWERS real-engine scoring (Quick and Deep)', () => {
  it('produces exact varied showcase profile hitting all 3 bands in deep mode without mutating DEMO_ANSWERS', () => {
    const snapshot = { ...DEMO_ANSWERS };
    const first = scoreAssessment(DEMO_ANSWERS, 'deep');
    const second = scoreAssessment(DEMO_ANSWERS, 'deep');

    expect(first).toEqual(second);
    expect(DEMO_ANSWERS).toEqual(snapshot);
    expect(first.isComplete).toBe(true);
    expect(first.answeredQuestions).toBe(64);
    expect(first.totalQuestions).toBe(64);

    expect(first.profileVector).toEqual({
      honesty: 72,
      emotionality: 69,
      extraversion: 47,
      agreeableness: 56,
      conscientiousness: 78,
      openness: 84,
      cognitiveStyle: 22,
      riskAppetite: 66,
    });

    const bands = new Set(first.axes.map((a) => a.band));
    expect(bands).toEqual(new Set(['low', 'balanced', 'high']));

    const honesty = first.axes.find((a) => a.axisId === 'honesty')!;
    expect(honesty.leftPercent).toBe(72);
    expect(honesty.rightPercent).toBe(28);
    expect(honesty.dominantPole).toBe('left');

    const openness = first.axes.find((a) => a.axisId === 'openness')!;
    expect(openness.leftPercent).toBe(16);
    expect(openness.rightPercent).toBe(84);
    expect(openness.dominantPole).toBe('right');

    for (const axis of first.axes) {
      expect(axis.leftPercent + axis.rightPercent).toBe(100);
    }
  });

  it('produces exact varied showcase profile hitting all 3 bands in quick mode', () => {
    const quickSummary = scoreAssessment(getDemoAnswers('quick'), 'quick');

    expect(quickSummary.isComplete).toBe(true);
    expect(quickSummary.answeredQuestions).toBe(32);
    expect(quickSummary.totalQuestions).toBe(32);

    expect(quickSummary.profileVector).toEqual({
      honesty: 69,
      emotionality: 69,
      extraversion: 44,
      agreeableness: 56,
      conscientiousness: 81,
      openness: 88,
      cognitiveStyle: 19,
      riskAppetite: 69,
    });

    const bands = new Set(quickSummary.axes.map((a) => a.band));
    expect(bands).toEqual(new Set(['low', 'balanced', 'high']));

    for (const axis of quickSummary.axes) {
      expect(axis.leftPercent + axis.rightPercent).toBe(100);
    }
  });
});
