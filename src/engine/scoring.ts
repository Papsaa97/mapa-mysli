import { AXES, getQuestionsForMode } from '../data/questions';
import {
  AXIS_IDS,
  type AnswerMap,
  type AxisDefinition,
  type AxisProfileVector,
  type AxisScoreResult,
  type BandLabel,
  type BandLevel,
  type LikertValue,
  type PoleSide,
  type Question,
  type ScoringSummary,
  type TestMode,
} from '../types/mindMap';

export const BAND_THRESHOLDS = {
  lowMax: 39,
  balancedMin: 40,
  balancedMax: 60,
  highMin: 61,
} as const;

export const BAND_LABELS: Readonly<Record<BandLevel, BandLabel>> = {
  low: 'Nízké',
  balanced: 'Vyvážené',
  high: 'Vysoké',
};

function normalizeZero(value: number): number {
  return value === 0 ? 0 : value;
}

function clampScore(value: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return 50;
  }
  return normalizeZero(Math.min(100, Math.max(0, value)));
}

function deduplicateQuestions(questions: readonly Question[]): Question[] {
  if (!Array.isArray(questions)) {
    return [];
  }
  const source: readonly Question[] = questions;
  const seenIds = new Set<string>();
  const unique: Question[] = [];
  for (const question of source) {
    if (!question || typeof question.id !== 'string' || question.id.length === 0) {
      continue;
    }
    if (seenIds.has(question.id)) {
      continue;
    }
    seenIds.add(question.id);
    unique.push(question);
  }
  return unique;
}

function deduplicateAxes(axes: readonly AxisDefinition[]): AxisDefinition[] {
  if (!Array.isArray(axes)) {
    return [];
  }
  const seenIds = new Set<string>();
  const unique: AxisDefinition[] = [];
  for (const axis of axes) {
    if (
      !axis ||
      typeof axis !== 'object' ||
      typeof axis.id !== 'string' ||
      axis.id.length === 0
    ) {
      continue;
    }
    if (seenIds.has(axis.id)) {
      continue;
    }
    seenIds.add(axis.id);
    unique.push(axis);
  }
  return unique;
}

function formatInvalidValue(value: unknown): string {
  try {
    return String(value);
  } catch {
    return '[neplatný objekt]';
  }
}

export function isValidLikertValue(value: unknown): value is LikertValue {
  return (
    typeof value === 'number' &&
    Number.isFinite(value) &&
    Number.isInteger(value) &&
    value >= 1 &&
    value <= 5
  );
}

export function reverseLikertValue(value: LikertValue): LikertValue {
  if (!isValidLikertValue(value)) {
    throw new RangeError(
      `Neplatná hodnota Likertovy škály: ${formatInvalidValue(value)}`,
    );
  }
  return (6 - value) as LikertValue;
}

export function classifyBand(score: number): BandLevel {
  const rounded = normalizeZero(Math.round(clampScore(score)));
  if (rounded <= BAND_THRESHOLDS.lowMax) {
    return 'low';
  }
  if (rounded >= BAND_THRESHOLDS.highMin) {
    return 'high';
  }
  return 'balanced';
}

export function calculateAxisScore(
  axis: AxisDefinition,
  questions: readonly Question[],
  answers: AnswerMap,
): AxisScoreResult {
  const hasAnswersObject =
    answers !== null && typeof answers === 'object' && !Array.isArray(answers);
  const uniqueQuestions = deduplicateQuestions(questions);

  let totalCount = 0;
  let answeredCount = 0;
  let effectiveSum = 0;

  for (const question of uniqueQuestions) {
    if (question.axis !== axis.id) {
      continue;
    }
    totalCount += 1;

    if (
      hasAnswersObject &&
      Object.prototype.hasOwnProperty.call(answers, question.id)
    ) {
      const rawValue: unknown = answers[question.id];
      if (isValidLikertValue(rawValue)) {
        answeredCount += 1;
        effectiveSum += question.reverse ? reverseLikertValue(rawValue) : rawValue;
      }
    }
  }

  const rawScore =
    answeredCount === 0
      ? 50
      : ((effectiveSum - answeredCount) * 100) / (4 * answeredCount);
  const score = normalizeZero(Math.round(clampScore(rawScore)));

  const leftPercent =
    axis.highScorePole === 'left' ? score : normalizeZero(100 - score);
  const rightPercent =
    axis.highScorePole === 'left' ? normalizeZero(100 - score) : score;

  const band = classifyBand(score);
  const bandLabel = BAND_LABELS[band];
  const dominantPole: PoleSide | 'balanced' =
    band === 'balanced' ? 'balanced' : leftPercent > rightPercent ? 'left' : 'right';

  return {
    axisId: axis.id,
    score,
    leftPercent,
    rightPercent,
    band,
    bandLabel,
    dominantPole,
    answeredCount,
    totalCount,
  };
}

export function scoreAssessment(
  answers: AnswerMap,
  mode: TestMode = 'deep',
  questions?: readonly Question[],
  axes: readonly AxisDefinition[] = AXES,
): ScoringSummary {
  const dedupedQuestions =
    questions === undefined
      ? getQuestionsForMode(mode)
      : deduplicateQuestions(questions);

  const activeQuestions =
    questions !== undefined && mode === 'quick'
      ? dedupedQuestions.filter((question) => question.inQuickMode === true)
      : dedupedQuestions;

  const activeAxes: readonly AxisDefinition[] = deduplicateAxes(axes);

  const profileVector = {} as AxisProfileVector;
  for (const axisId of AXIS_IDS) {
    profileVector[axisId] = 50;
  }

  const axisResults: AxisScoreResult[] = activeAxes.map((axis) => {
    const result = calculateAxisScore(axis, activeQuestions, answers);
    if (Object.prototype.hasOwnProperty.call(profileVector, axis.id)) {
      profileVector[axis.id] = result.score;
    }
    return result;
  });

  const totalQuestions = axisResults.reduce((sum, item) => sum + item.totalCount, 0);
  const answeredQuestions = axisResults.reduce(
    (sum, item) => sum + item.answeredCount,
    0,
  );
  const isComplete = totalQuestions > 0 && answeredQuestions === totalQuestions;

  return {
    mode,
    axes: axisResults,
    profileVector,
    answeredQuestions,
    totalQuestions,
    isComplete,
  };
}
