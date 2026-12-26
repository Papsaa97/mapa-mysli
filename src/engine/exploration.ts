import { AXIS_MAP } from '../data/questions';
import {
  EXPLORATION_ITEMS,
  SCENARIO_STYLES,
  isValidExplorationValue,
  type DriveId,
  type LetterScale,
  type LikertItem,
  type ScenarioScale,
} from '../data/exploration';
import type {
  AxisId,
  ExplorationResult,
  PoleSide,
  ScoringSummary,
} from '../types/mindMap';
import { BAND_LABELS, classifyBand } from './scoring';

/** Kolik otázek z první části váží jedna sada obrázků nebo jedna dvojice krajin. */
const PICTURE_SET_WEIGHT = 1;
const SCENE_WEIGHT = 0.5;

export function isExplorationComplete(answers: Record<string, number>): boolean {
  return EXPLORATION_ITEMS.every((item) =>
    isValidExplorationValue(item, answers[item.id]),
  );
}

export function sanitizeExplorationAnswers(raw: unknown): Record<string, number> {
  const clean: Record<string, number> = {};
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) {
    return clean;
  }
  const record = raw as Record<string, unknown>;
  for (const item of EXPLORATION_ITEMS) {
    if (Object.prototype.hasOwnProperty.call(record, item.id)) {
      const value = record[item.id];
      if (isValidExplorationValue(item, value)) {
        clean[item.id] = value;
      }
    }
  }
  return clean;
}

/** Přijme jen úplnou a platnou druhou část, jinak ji bere, jako by nebyla. */
export function sanitizeExploration(raw: unknown): ExplorationResult | undefined {
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) {
    return undefined;
  }
  const record = raw as Record<string, unknown>;
  const answers = sanitizeExplorationAnswers(record.answers);
  if (!isExplorationComplete(answers)) {
    return undefined;
  }
  const rushed = record.rushedCount;
  return {
    answers,
    rushedCount:
      typeof rushed === 'number' && Number.isInteger(rushed) && rushed >= 0
        ? Math.min(rushed, EXPLORATION_ITEMS.length)
        : 0,
  };
}

function likertItems(match: (item: LikertItem) => boolean): LikertItem[] {
  return EXPLORATION_ITEMS.filter(
    (item): item is LikertItem => item.type === 'likert' && match(item),
  );
}

/** Odpovědi na škále 1–5 otočené tak, aby vyšší číslo vždy znamenalo víc. */
export function explorationAxisValues(
  exploration: ExplorationResult,
  axisId: AxisId,
): { direct: number[]; reversed: number[] } {
  const direct: number[] = [];
  const reversed: number[] = [];
  for (const item of likertItems(
    ({ scale }) => scale.kind === 'axis' && scale.axis === axisId,
  )) {
    const value = exploration.answers[item.id];
    if (item.reverse) {
      reversed.push(6 - value);
    } else {
      direct.push(value);
    }
  }
  return { direct, reversed };
}

export function measureScale(
  exploration: ExplorationResult,
  kind: 'reactivity' | 'reassurance' | 'distance' | 'candour',
): number {
  const values = likertItems(({ scale }) => scale.kind === kind).map((item) => {
    const value = exploration.answers[item.id];
    return item.reverse ? 6 - value : value;
  });
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
  return ((mean - 1) / 4) * 100;
}

export function countScenarios(
  exploration: ExplorationResult,
  scale: ScenarioScale,
): Record<string, number> {
  const styles: readonly string[] = SCENARIO_STYLES[scale];
  const counts = Object.fromEntries(styles.map((style) => [style, 0]));
  for (const item of EXPLORATION_ITEMS) {
    if (item.type === 'scenario' && item.scale === scale) {
      counts[styles[exploration.answers[item.id]]] += 1;
    }
  }
  return counts;
}

/** Kolikrát z pěti soubojů motivace vyhrála. */
export function countDriveWins(exploration: ExplorationResult): Record<DriveId, number> {
  const wins: Record<DriveId, number> = {
    jistota: 0, uspech: 0, vztahy: 0, svoboda: 0, poznani: 0, smysl: 0,
  };
  for (const item of EXPLORATION_ITEMS) {
    if (item.type === 'pair' && item.meaning.kind === 'drive') {
      wins[item.meaning.ids[exploration.answers[item.id]]] += 1;
    }
  }
  return wins;
}

export function measureLetter(exploration: ExplorationResult, scale: LetterScale): number {
  let high = 0;
  let total = 0;
  for (const item of EXPLORATION_ITEMS) {
    if (
      item.type === 'pair' &&
      item.meaning.kind === 'letter' &&
      item.meaning.scale === scale
    ) {
      total += 1;
      if (exploration.answers[item.id] === item.meaning.high) {
        high += 1;
      }
    }
  }
  return (high / total) * 100;
}

export interface PictureSummary {
  wholeCount: number;
  triadCount: number;
  complexCount: number;
  figureCount: number;
}

export function summarizePictures(exploration: ExplorationResult): PictureSummary {
  const summary: PictureSummary = {
    wholeCount: 0,
    triadCount: 0,
    complexCount: 0,
    figureCount: 0,
  };
  for (const item of EXPLORATION_ITEMS) {
    if (item.type !== 'picture') {
      continue;
    }
    const isHigh = exploration.answers[item.id] === 1;
    if (item.content.kind === 'triad') {
      summary.triadCount += 1;
      summary.wholeCount += isHigh ? 1 : 0;
    } else if (item.content.kind === 'figure') {
      summary.figureCount += 1;
      summary.complexCount += isHigh ? 1 : 0;
    }
  }
  return summary;
}

function pictureEvidence(
  exploration: ExplorationResult,
  axisId: AxisId,
): { score: number; weight: number }[] {
  const evidence: { score: number; weight: number }[] = [];
  const pictures = summarizePictures(exploration);
  if (axisId === 'cognitiveStyle') {
    evidence.push({
      score: (pictures.wholeCount / pictures.triadCount) * 100,
      weight: PICTURE_SET_WEIGHT,
    });
  }
  if (axisId === 'openness') {
    evidence.push({
      score: (pictures.complexCount / pictures.figureCount) * 100,
      weight: PICTURE_SET_WEIGHT,
    });
  }
  for (const item of EXPLORATION_ITEMS) {
    if (
      item.type === 'picture' &&
      item.content.kind === 'scene' &&
      item.content.axis === axisId
    ) {
      evidence.push({ score: exploration.answers[item.id] * 100, weight: SCENE_WEIGHT });
    }
  }
  return evidence;
}

/** Zpřesní osy o otázky a obrázky z druhé části. */
export function refineScoring(
  scoring: ScoringSummary,
  exploration: ExplorationResult,
): ScoringSummary {
  const profileVector = { ...scoring.profileVector };
  const axes = scoring.axes.map((axis) => {
    const { direct, reversed } = explorationAxisValues(exploration, axis.axisId);
    let sum = axis.score * axis.answeredCount;
    let weight = axis.answeredCount;
    for (const value of [...direct, ...reversed]) {
      sum += ((value - 1) / 4) * 100;
      weight += 1;
    }
    for (const item of pictureEvidence(exploration, axis.axisId)) {
      sum += item.score * item.weight;
      weight += item.weight;
    }
    const score = Math.round(Math.min(100, Math.max(0, sum / weight)));
    profileVector[axis.axisId] = score;
    const isHighLeft = AXIS_MAP[axis.axisId].highScorePole === 'left';
    const leftPercent = isHighLeft ? score : 100 - score;
    const rightPercent = 100 - leftPercent;
    const band = classifyBand(score);
    const dominantPole: PoleSide | 'balanced' =
      band === 'balanced' ? 'balanced' : leftPercent > rightPercent ? 'left' : 'right';
    return {
      ...axis,
      score,
      leftPercent,
      rightPercent,
      band,
      bandLabel: BAND_LABELS[band],
      dominantPole,
    };
  });
  return { ...scoring, axes, profileVector };
}

