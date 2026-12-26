export const AXIS_IDS = [
  'honesty',
  'emotionality',
  'extraversion',
  'agreeableness',
  'conscientiousness',
  'openness',
  'cognitiveStyle',
  'riskAppetite',
] as const;

export type AxisId = (typeof AXIS_IDS)[number];
export type TestMode = 'quick' | 'deep';
export type LikertValue = 1 | 2 | 3 | 4 | 5;
export type BandLevel = 'low' | 'balanced' | 'high';
export type BandLabel = 'Nízké' | 'Vyvážené' | 'Vysoké';
export type PoleSide = 'left' | 'right';
export type ThemeMode = 'light' | 'dark';

export interface LikertOption {
  value: LikertValue;
  keyHint: '1' | '2' | '3' | '4' | '5';
  label: string;
  shortLabel: string;
}

export interface AxisPoleDefinition {
  label: string;
  description: string;
}

export interface AxisBandDetail {
  level: BandLevel;
  label: BandLabel;
  rangeLabel: '0–39 %' | '40–60 %' | '61–100 %';
  title: string;
  description: string;
}

export interface AxisDefinition {
  id: AxisId;
  name: string;
  shortName: string;
  summary: string;
  leftPole: AxisPoleDefinition;
  rightPole: AxisPoleDefinition;
  highScorePole: PoleSide; // 'left' for honesty; 'right' for the other 7 axes
  bands: Record<BandLevel, AxisBandDetail>;
}

export interface Question {
  id: string;
  order: number;
  axis: AxisId;
  reverse: boolean;
  inQuickMode: boolean;
  text: string;
}

export type AnswerMap = Record<string, LikertValue>;
export type AxisProfileVector = Record<AxisId, number>;

/** Dokončená druhá část testu (Velký průzkum). */
export interface ExplorationResult {
  /** Škála 1–5, volba ze dvou 0–1, situace 0–4 podle druhu otázky. */
  answers: Record<string, number>;
  /** Kolik odpovědí přišlo rychleji, než jde otázku přečíst. */
  rushedCount: number;
}

export interface AxisScoreResult {
  axisId: AxisId;
  score: number;              // 0..100 integer matching AxisDefinition.highScorePole
  leftPercent: number;        // 0..100 integer; leftPercent + rightPercent === 100
  rightPercent: number;       // 0..100 integer; leftPercent + rightPercent === 100
  band: BandLevel;
  bandLabel: BandLabel;
  dominantPole: PoleSide | 'balanced';
  answeredCount: number;
  totalCount: number;
}

export interface ScoringSummary {
  mode: TestMode;
  axes: AxisScoreResult[];
  profileVector: AxisProfileVector;
  answeredQuestions: number;
  totalQuestions: number;
  isComplete: boolean;
}

export interface StrengthItem {
  id: string;
  title: string;
  description: string;
  relatedAxis?: AxisId;
}

export interface ChallengeItem {
  id: string;
  title: string;
  risk: string;
  solution: string;
  relatedAxis?: AxisId;
}

export interface ArchetypeDefinition {
  id: string;
  name: string;
  subtitle: string;
  summary: string;
  targetProfile: AxisProfileVector;
  signatureAxes: AxisId[];
  strengths: [StrengthItem, StrengthItem, StrengthItem];
  challenges: [ChallengeItem, ChallengeItem, ChallengeItem];
}

export interface ArchetypeMatchEntry {
  archetype: ArchetypeDefinition;
  matchPercent: number;
  distance: number;
}

export interface ArchetypeMatchResult {
  primary: ArchetypeDefinition;
  matchPercent: number;
  distance: number;
  secondary: ArchetypeMatchEntry;
  ranked: ArchetypeMatchEntry[];
}

export type ContrastKind = 'tension' | 'synergy' | 'balance';

export interface ContrastInsight {
  id: string;
  kind: ContrastKind;
  kindLabel: 'Vnitřní napětí' | 'Silná synergie' | 'Vyvážený most';
  title: string;
  axes: AxisId[];
  explanation: string;
  practicalTip: string;
  relevance: number;
}

export interface ProfileSynthesis {
  archetypeMatch: ArchetypeMatchResult;
  contrasts: ContrastInsight[]; // Guaranteed length 2..3
  strengths: [StrengthItem, StrengthItem, StrengthItem];
  challenges: [ChallengeItem, ChallengeItem, ChallengeItem];
}

export interface MindMapReport {
  id: string;
  mode: TestMode;
  isDemo: boolean;
  completedAtIso: string;
  answers: AnswerMap;
  exploration?: ExplorationResult;
  scoring: ScoringSummary;
  synthesis: ProfileSynthesis;
}

export interface TtsParagraph {
  id: string;
  section: 'intro' | 'archetype' | 'portrait' | 'axes' | 'contrasts' | 'strengths' | 'challenges' | 'outro';
  heading: string;
  text: string;
}

export interface TtsReportOutput {
  paragraphs: TtsParagraph[];
  fullText: string;
}

export interface QuizDraft {
  schemaVersion: 1;
  mode: TestMode;
  currentIndex: number;
  answers: AnswerMap;
  updatedAtIso: string;
}

export interface SavedReportRecord {
  id: string;
  schemaVersion: 1;
  app: 'mapa-mysli';
  mode: TestMode;
  isDemo: boolean;
  completedAtIso: string;
  label?: string;
  answers: AnswerMap;
  exploration?: ExplorationResult;
  archetypeId: string;
  archetypeName: string;
  profileVector: AxisProfileVector;
}

export interface AxisDelta {
  axisId: AxisId;
  currentScore: number;
  baselineScore: number;
  delta: number;
}

export interface ReportComparison {
  currentId: string;
  baselineId: string;
  currentDateIso: string;
  baselineDateIso: string;
  archetypeChanged: boolean;
  currentArchetypeName: string;
  baselineArchetypeName: string;
  axisDeltas: AxisDelta[];
  largestShifts: AxisDelta[];
}
