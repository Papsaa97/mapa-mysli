import { QUESTIONS } from '../data/questions';
import {
  AXIS_IDS,
  type AnswerMap,
  type AxisId,
  type AxisProfileVector,
  type ExplorationResult,
  type MindMapReport,
} from '../types/mindMap';
import { matchArchetype } from './archetypes';
import { explorationAxisValues, measureScale } from './exploration';
import { createRandom, hashString } from './random';
import { isValidLikertValue } from './scoring';

/** Předpokládaný rozptyl odpovědí na jedné ose, než ho upřesní data člověka. */
const PRIOR_VARIANCE = 1;
const PRIOR_WEIGHT = 4;
const POINTS_PER_LIKERT_STEP = 25;
/** Šířka pásma pokrývající zhruba čtyři pětiny opakovaných měření. */
const RANGE_Z = 1.28;
const RESAMPLE_COUNT = 400;

export interface AxisPrecision {
  axisId: AxisId;
  standardError: number;
  /** Půlka šířky pásma v procentních bodech. */
  margin: number;
}

export type ArchetypeCertainty = 'clear' | 'leaning' | 'border';

export interface ArchetypeStability {
  /** V kolika procentech přepočtů vyšel stejný archetyp. */
  sharePercent: number;
  certainty: ArchetypeCertainty;
  runnerUpName: string | null;
}

export interface AnswerNote {
  id:
    | 'streak'
    | 'neutral'
    | 'contradiction'
    | 'agreement'
    | 'candour'
    | 'rushed';
  text: string;
}

export interface ReliabilitySummary {
  axes: Record<AxisId, AxisPrecision>;
  averageMargin: number;
  stability: ArchetypeStability;
  notes: AnswerNote[];
}

function effectiveValues(
  answers: AnswerMap,
  axisId: AxisId,
  exploration?: ExplorationResult,
) {
  const extra = exploration
    ? explorationAxisValues(exploration, axisId)
    : { direct: [], reversed: [] };
  const direct: number[] = [...extra.direct];
  const reversed: number[] = [...extra.reversed];
  for (const question of QUESTIONS) {
    if (question.axis !== axisId) {
      continue;
    }
    const value = answers[question.id];
    if (!isValidLikertValue(value)) {
      continue;
    }
    if (question.reverse) {
      reversed.push(6 - value);
    } else {
      direct.push(value);
    }
  }
  return { direct, reversed };
}

function mean(values: readonly number[]): number {
  return values.length === 0
    ? 0
    : values.reduce((sum, value) => sum + value, 0) / values.length;
}

export function estimateAxisPrecision(
  answers: AnswerMap,
  axisId: AxisId,
  exploration?: ExplorationResult,
): AxisPrecision {
  const { direct, reversed } = effectiveValues(answers, axisId, exploration);
  const values = [...direct, ...reversed];
  if (values.length === 0) {
    return { axisId, standardError: 25, margin: 32 };
  }
  const average = mean(values);
  const squares = values.reduce((sum, value) => sum + (value - average) ** 2, 0);
  const variance =
    (PRIOR_VARIANCE * PRIOR_WEIGHT + squares) /
    (PRIOR_WEIGHT + values.length - 1);
  const standardError =
    Math.sqrt(variance / values.length) * POINTS_PER_LIKERT_STEP;
  return {
    axisId,
    standardError,
    margin: Math.round(standardError * RANGE_Z),
  };
}

export function estimateStability(
  vector: AxisProfileVector,
  axes: Record<AxisId, AxisPrecision>,
  seed: string,
): ArchetypeStability {
  const primaryId = matchArchetype(vector).primary.id;
  const random = createRandom(hashString(seed));
  const gaussian = () =>
    Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
  const counts = new Map<string, { name: string; count: number }>();

  for (let run = 0; run < RESAMPLE_COUNT; run += 1) {
    const sample = {} as AxisProfileVector;
    for (const axisId of AXIS_IDS) {
      const moved = vector[axisId] + gaussian() * axes[axisId].standardError;
      sample[axisId] = Math.min(100, Math.max(0, moved));
    }
    const { primary } = matchArchetype(sample);
    const entry = counts.get(primary.id) ?? { name: primary.name, count: 0 };
    entry.count += 1;
    counts.set(primary.id, entry);
  }

  const sharePercent = Math.round(
    ((counts.get(primaryId)?.count ?? 0) / RESAMPLE_COUNT) * 100,
  );
  const runnerUp = [...counts.entries()]
    .filter(([id]) => id !== primaryId)
    .sort((a, b) => b[1].count - a[1].count)[0];

  return {
    sharePercent,
    certainty:
      sharePercent >= 65 ? 'clear' : sharePercent >= 40 ? 'leaning' : 'border',
    runnerUpName: runnerUp ? runnerUp[1].name : null,
  };
}

export function reviewAnswers(answers: AnswerMap): AnswerNote[] {
  const ordered: number[] = [];
  for (const question of QUESTIONS) {
    const value = answers[question.id];
    if (isValidLikertValue(value)) {
      ordered.push(value);
    }
  }
  if (ordered.length < 16) {
    return [];
  }

  const notes: AnswerNote[] = [];

  let longest = 1;
  let current = 1;
  for (let i = 1; i < ordered.length; i += 1) {
    current = ordered[i] === ordered[i - 1] ? current + 1 : 1;
    longest = Math.max(longest, current);
  }
  if (longest >= 9) {
    notes.push({
      id: 'streak',
      text: `Na ${longest} otázek za sebou jste odpověděli stejně. Pokud to bylo ze setrvačnosti, zkuste test znovu v klidu.`,
    });
  }

  const neutralPercent = Math.round(
    (ordered.filter((value) => value === 3).length / ordered.length) * 100,
  );
  if (neutralPercent >= 45) {
    notes.push({
      id: 'neutral',
      text: `Neutrálně jste odpověděli na ${neutralPercent}\u00A0% otázek. Krajina proto vychází plošší, než možná ve skutečnosti je.`,
    });
  }

  const contradictory = AXIS_IDS.filter((axisId) => {
    const { direct, reversed } = effectiveValues(answers, axisId);
    return (
      direct.length > 0 &&
      reversed.length > 0 &&
      Math.abs(mean(direct) - mean(reversed)) >= 2
    );
  });
  if (contradictory.length >= 3) {
    notes.push({
      id: 'contradiction',
      text: `Na ${contradictory.length} osách jste souhlasili s oběma protipóly zároveň. Může to být skutečná proměnlivost podle situace, nebo spěch při vyplňování.`,
    });
  }

  const average = mean(ordered);
  if (average >= 4.1) {
    notes.push({
      id: 'agreement',
      text: 'Souhlasili jste skoro se vším. Protože polovina výroků míří opačným směrem, výsledky se tím přiblížily ke středu.',
    });
  }

  return notes;
}

/** Kontrola druhé části: přikrášlování a proklikávání bez čtení. */
export function reviewExploration(exploration: ExplorationResult): AnswerNote[] {
  const notes: AnswerNote[] = [];
  if (measureScale(exploration, 'candour') >= 80) {
    notes.push({
      id: 'candour',
      text: 'Podle čtyř kontrolních otázek se možná vidíte v lepším světle, než je běžné. Skoro nikdo totiž nikdy nezávidí a pokaždé dodrží úplně všechno. Lichotivé části výsledku proto berte s rezervou.',
    });
  }
  if (exploration.rushedCount >= 12) {
    notes.push({
      id: 'rushed',
      text: `Na ${exploration.rushedCount} otázek jste odpověděli rychleji, než je jde přečíst. Výsledek tím ztrácí přesnost.`,
    });
  }
  return notes;
}

export function summarizeReliability(report: MindMapReport): ReliabilitySummary {
  const axes = {} as Record<AxisId, AxisPrecision>;
  for (const axisId of AXIS_IDS) {
    axes[axisId] = estimateAxisPrecision(
      report.answers,
      axisId,
      report.exploration,
    );
  }
  const averageMargin = Math.round(
    mean(AXIS_IDS.map((axisId) => axes[axisId].margin)),
  );
  return {
    axes,
    averageMargin,
    stability: estimateStability(
      report.scoring.profileVector,
      axes,
      JSON.stringify(report.scoring.profileVector),
    ),
    notes: [
      ...reviewAnswers(report.answers),
      ...(report.exploration ? reviewExploration(report.exploration) : []),
    ],
  };
}
