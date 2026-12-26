import { AXIS_MAP, QUESTIONS, getQuestionsForMode } from '../data/questions';
import { sanitizeExploration } from '../engine/exploration';
import { PORTRAIT_DISCLAIMER, buildPortrait } from '../engine/portrait';
import { buildMindMapReport } from '../engine/archetypes';
import { isValidLikertValue } from '../engine/scoring';
import {
  AXIS_IDS,
  type AnswerMap,
  type AxisDelta,
  type AxisId,
  type AxisProfileVector,
  type AxisScoreResult,
  type BandLevel,
  type MindMapReport,
  type ReportComparison,
  type SavedReportRecord,
  type TestMode,
} from '../types/mindMap';

const MAX_IMPORT_JSON_CHARS = 512_000;
const MAX_LABEL_LENGTH = 120;
const MAX_ID_LENGTH = 128;

const FORBIDDEN_KEYS: ReadonlySet<string> = new Set([
  '__proto__',
  'constructor',
  'prototype',
]);

const ALL_QUESTION_IDS: ReadonlySet<string> = new Set(
  QUESTIONS.map((question) => question.id),
);

const QUICK_QUESTION_IDS: ReadonlySet<string> = new Set(
  QUESTIONS.filter((question) => question.inQuickMode).map(
    (question) => question.id,
  ),
);

const AXIS_INDEX_MAP: ReadonlyMap<AxisId, number> = new Map(
  AXIS_IDS.map((axisId, index) => [axisId, index]),
);

const ISO_DATE_REGEX =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,9}))?(?:Z|([+-])(\d{2}):(\d{2}))$/;

const CONTROL_CHAR_REGEX = /[\u0000-\u001F\u007F]/;
const CONTROL_CHAR_GLOBAL_REGEX = /[\u0000-\u001F\u007F]/g;

export interface ExportedReportEnvelope extends SavedReportRecord {
  exportedAtIso: string;
  summary: {
    archetypeId: string;
    archetypeName: string;
    profileVector: AxisProfileVector;
  };
}

export type JsonImportResult =
  | { ok: true; report: MindMapReport; record: SavedReportRecord }
  | { ok: false; error: string };

let fallbackIdCounter = 0;

function generateFallbackId(prefix: string): string {
  try {
    if (
      typeof globalThis.crypto !== 'undefined' &&
      typeof globalThis.crypto.randomUUID === 'function'
    ) {
      return `${prefix}-${globalThis.crypto.randomUUID()}`;
    }
  } catch {
    // Fall back to timestamp + monotonic counter if crypto.randomUUID is restricted
  }
  fallbackIdCounter += 1;
  return `${prefix}-${Date.now()}-${fallbackIdCounter}`;
}

function normalizeZero(value: number): number {
  return value === 0 ? 0 : value;
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function hasForbiddenKeyDeep(root: unknown): boolean {
  const stack: unknown[] = [root];
  const visited = new Set<object>();

  while (stack.length > 0) {
    const current = stack.pop();
    if (current === null || typeof current !== 'object') {
      continue;
    }
    if (visited.has(current)) {
      continue;
    }
    visited.add(current);

    if (Array.isArray(current)) {
      for (let i = 0; i < current.length; i += 1) {
        stack.push(current[i]);
      }
      continue;
    }

    const record = current as Record<string, unknown>;
    for (const key of Object.getOwnPropertyNames(record)) {
      if (FORBIDDEN_KEYS.has(key)) {
        return true;
      }
      stack.push(record[key]);
    }
  }

  return false;
}

function isValidIsoDateString(value: unknown): value is string {
  if (typeof value !== 'string') {
    return false;
  }
  const match = ISO_DATE_REGEX.exec(value);
  if (!match) {
    return false;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = Number(match[6]);

  if (
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31 ||
    hour < 0 ||
    hour > 23 ||
    minute < 0 ||
    minute > 59 ||
    second < 0 ||
    second > 59
  ) {
    return false;
  }

  if (match[9] !== undefined && match[10] !== undefined) {
    const offsetHour = Number(match[9]);
    const offsetMinute = Number(match[10]);
    if (offsetHour < 0 || offsetHour > 23 || offsetMinute < 0 || offsetMinute > 59) {
      return false;
    }
  }

  const utcCheck = new Date(Date.UTC(year, month - 1, day));
  if (
    utcCheck.getUTCFullYear() !== year ||
    utcCheck.getUTCMonth() !== month - 1 ||
    utcCheck.getUTCDate() !== day
  ) {
    return false;
  }

  return Number.isFinite(Date.parse(value));
}

function sanitizeAxisScore(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return 50;
  }
  return normalizeZero(Math.round(Math.min(100, Math.max(0, value))));
}

function cloneProfileVector(vector: AxisProfileVector): AxisProfileVector {
  const cloned = {} as AxisProfileVector;
  for (const axisId of AXIS_IDS) {
    cloned[axisId] = sanitizeAxisScore(
      isPlainRecord(vector) && Object.prototype.hasOwnProperty.call(vector, axisId)
        ? vector[axisId]
        : 50,
    );
  }
  return cloned;
}

function escapeMarkdownTableCell(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r\n|\r|\n/g, ' ')
    .replace(/\|/g, '\\|')
    .trim();
}

function escapeMarkdownInline(value: string): string {
  return value.replace(/\r\n|\r|\n/g, ' ').trim();
}

function formatCzechDateTime(isoString: string): string {
  if (!isValidIsoDateString(isoString)) {
    return 'neuvedeno';
  }
  try {
    return new Intl.DateTimeFormat('cs-CZ', {
      dateStyle: 'long',
      timeStyle: 'short',
    }).format(new Date(isoString));
  } catch {
    return 'neuvedeno';
  }
}

function slugifyCzech(text: string): string {
  const slug = text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64)
    .replace(/-+$/g, '');
  return slug.length > 0 ? slug : 'profil';
}

export function exportReportToMarkdown(report: MindMapReport): string {
  const lines: string[] = [];

  lines.push('# Mapa Mysli – Profil osobnosti a způsobu myšlení');
  lines.push('');
  lines.push(
    `- **Datum vyhodnocení:** ${formatCzechDateTime(report.completedAtIso)}`,
  );
  lines.push(
    `- **Režim testu:** ${report.mode === 'quick' ? 'Rychlý profil' : 'Hloubkový profil'} (${report.scoring.answeredQuestions} z ${report.scoring.totalQuestions} otázek)`,
  );
  if (!report.scoring.isComplete) {
    lines.push(
      '- **Stav vyplnění:** Neúplný profil (chybějící odpovědi se vyvažují neutrálním středem 50 %)',
    );
  }
  if (report.isDemo) {
    lines.push(
      '- **Typ výsledku:** Ukázkový profil (vypočteno reálným hodnoticím jádrem z předvyplněných odpovědí)',
    );
  }
  lines.push(
    `- **Identifikátor profilu:** ${escapeMarkdownInline(report.id)}`,
  );
  lines.push('');

  // Section 1: Archetype
  const { primary, matchPercent, secondary } = report.synthesis.archetypeMatch;
  lines.push('## 1. Syntetizovaný archetyp');
  lines.push('');
  lines.push(`### ${escapeMarkdownInline(primary.name)}`);
  lines.push('');
  lines.push(`*${escapeMarkdownInline(primary.subtitle)}*`);
  lines.push('');
  lines.push(`- **Shoda s profilem:** ${matchPercent} %`);
  lines.push(
    `- **Druhý nejbližší archetyp:** ${escapeMarkdownInline(secondary.archetype.name)} (${secondary.matchPercent} %)`,
  );
  lines.push('');
  lines.push(escapeMarkdownInline(primary.summary));
  lines.push('');

  // Section 2: Overview Table of 8 Bipolar Axes
  const axisScoreMap = new Map<AxisId, AxisScoreResult>(
    report.scoring.axes.map((item) => [item.axisId, item]),
  );

  lines.push('## 2. Přehled 8 bipolárních os');
  lines.push('');
  lines.push('| Osa | Levý pól | Pravý pól | Skóre osy | Pásmo |');
  lines.push('| --- | --- | --- | ---: | --- |');

  for (const axisId of AXIS_IDS) {
    const axisDef = AXIS_MAP[axisId];
    const axisScore: AxisScoreResult = axisScoreMap.get(axisId) ?? {
      axisId,
      score: 50,
      leftPercent: 50,
      rightPercent: 50,
      band: 'balanced',
      bandLabel: 'Vyvážené',
      dominantPole: 'balanced',
      answeredCount: 0,
      totalCount: 0,
    };

    const nameCell = escapeMarkdownTableCell(axisDef.name);
    const leftCell = `${escapeMarkdownTableCell(axisDef.leftPole.label)} (${axisScore.leftPercent} %)`;
    const rightCell = `${escapeMarkdownTableCell(axisDef.rightPole.label)} (${axisScore.rightPercent} %)`;
    const scoreCell = `${axisScore.score} %`;
    const bandCell = escapeMarkdownTableCell(axisScore.bandLabel);

    lines.push(
      `| ${nameCell} | ${leftCell} | ${rightCell} | ${scoreCell} | ${bandCell} |`,
    );
  }
  lines.push('');

  // Section 3: Deep-dive for all 8 axes with all 3 bands visible
  lines.push('## 3. Hloubkový rozbor všech 8 os');
  lines.push('');

  const bandOrder: readonly BandLevel[] = ['low', 'balanced', 'high'];

  AXIS_IDS.forEach((axisId, index) => {
    const axisDef = AXIS_MAP[axisId];
    const axisScore: AxisScoreResult = axisScoreMap.get(axisId) ?? {
      axisId,
      score: 50,
      leftPercent: 50,
      rightPercent: 50,
      band: 'balanced',
      bandLabel: 'Vyvážené',
      dominantPole: 'balanced',
      answeredCount: 0,
      totalCount: 0,
    };

    lines.push(
      `### ${index + 1}. ${escapeMarkdownInline(axisDef.name)} – ${axisScore.score} % (${escapeMarkdownInline(axisScore.bandLabel)})`,
    );
    lines.push('');
    lines.push(
      `**${escapeMarkdownInline(axisDef.leftPole.label)}:** ${axisScore.leftPercent} % ↔ **${escapeMarkdownInline(axisDef.rightPole.label)}:** ${axisScore.rightPercent} %`,
    );
    lines.push('');
    lines.push(escapeMarkdownInline(axisDef.summary));
    lines.push('');

    for (const level of bandOrder) {
      const bandDetail = axisDef.bands[level];
      const title = escapeMarkdownInline(bandDetail.title);
      const description = escapeMarkdownInline(bandDetail.description);
      if (level === axisScore.band) {
        lines.push(
          `- **► Vaše pásmo – ${bandDetail.label} (${bandDetail.rangeLabel}): ${title}** – ${description}`,
        );
      } else {
        lines.push(
          `- **${bandDetail.label} (${bandDetail.rangeLabel}): ${title}** – ${description}`,
        );
      }
    }
    lines.push('');
  });

  // Section 4: Internal Contrasts & Synergies
  lines.push('## 4. Vnitřní kontrasty a synergie');
  lines.push('');
  for (const contrast of report.synthesis.contrasts) {
    lines.push(
      `### ${escapeMarkdownInline(contrast.title)} (${escapeMarkdownInline(contrast.kindLabel)})`,
    );
    lines.push('');
    const involvedNames = contrast.axes
      .map((axisId) => AXIS_MAP[axisId]?.name ?? axisId)
      .join(', ');
    lines.push(`*Zapojené osy:* ${escapeMarkdownInline(involvedNames)}`);
    lines.push('');
    lines.push(escapeMarkdownInline(contrast.explanation));
    lines.push('');
    lines.push(
      `**Praktické doporučení:** ${escapeMarkdownInline(contrast.practicalTip)}`,
    );
    lines.push('');
  }

  // Section 5: Strengths
  lines.push('## 5. Klíčové silné stránky a priority myšlení');
  lines.push('');
  report.synthesis.strengths.forEach((item, index) => {
    lines.push(`### ${index + 1}. ${escapeMarkdownInline(item.title)}`);
    lines.push('');
    if (item.relatedAxis && AXIS_MAP[item.relatedAxis]) {
      lines.push(
        `*(Související osa: ${escapeMarkdownInline(AXIS_MAP[item.relatedAxis].name)})*`,
      );
      lines.push('');
    }
    lines.push(escapeMarkdownInline(item.description));
    lines.push('');
  });

  // Section 6: Challenges & Practical Solutions
  lines.push('## 6. Potenciální výzvy a praktická řešení');
  lines.push('');
  report.synthesis.challenges.forEach((item, index) => {
    lines.push(`### ${index + 1}. ${escapeMarkdownInline(item.title)}`);
    lines.push('');
    if (item.relatedAxis && AXIS_MAP[item.relatedAxis]) {
      lines.push(
        `*(Související osa: ${escapeMarkdownInline(AXIS_MAP[item.relatedAxis].name)})*`,
      );
      lines.push('');
    }
    lines.push(`**Riziko profilu:** ${escapeMarkdownInline(item.risk)}`);
    lines.push('');
    lines.push(
      `**Praktické řešení:** ${escapeMarkdownInline(item.solution)}`,
    );
    lines.push('');
  });

  // Section 7: Personal portrait
  const portrait = buildPortrait(report.scoring.profileVector, report.exploration);
  const listRanked = (items: readonly { name: string; percent: number }[]) =>
    items.map((item) => `${escapeMarkdownInline(item.name)} ${item.percent} %`).join(', ');
  lines.push('## 7. Osobní portrét');
  lines.push('');
  lines.push(`*${escapeMarkdownInline(PORTRAIT_DISCLAIMER)}*`);
  lines.push('');
  lines.push(`**Temperament: ${escapeMarkdownInline(portrait.temperament.headline)}**`);
  lines.push('');
  lines.push(escapeMarkdownInline(portrait.temperament.text));
  lines.push('');
  lines.push(`- **Temperamenty:** ${listRanked(portrait.temperament.ranked)}`);
  lines.push(`- **Styl myšlení:** ${listRanked(portrait.thinking)}`);
  lines.push(`- **Co vás žene:** ${listRanked(portrait.drives)}`);
  lines.push(`- **V konfliktu:** ${listRanked(portrait.conflict)}`);
  if (portrait.stress) {
    lines.push(`- **Pod tlakem:** ${listRanked(portrait.stress)}`);
  }
  if (portrait.bonds) {
    lines.push(
      `- **V blízkých vztazích:** ${escapeMarkdownInline(portrait.bonds.title)}. ${escapeMarkdownInline(portrait.bonds.text)}`,
    );
  }
  for (const finding of portrait.pictures) {
    lines.push(
      `- **Obrázky:** ${escapeMarkdownInline(finding.title)}. ${escapeMarkdownInline(finding.text)}`,
    );
  }
  lines.push(
    `- **Základ:** ${portrait.isMeasured ? 'změřeno přímými otázkami Velkého průzkumu' : 'odhad z osmi os'}`,
  );
  lines.push(`- **Čtyřpísmenný typ:** ${portrait.fourLetter.code}`);
  lines.push('');
  for (const chapter of portrait.chapters) {
    lines.push(`### ${escapeMarkdownInline(chapter.title)}`);
    lines.push('');
    lines.push(escapeMarkdownInline(chapter.text));
    lines.push('');
  }

  // Section 8: Non-clinical Disclaimer
  lines.push('---');
  lines.push('');
  lines.push('## Poznámka k interpretaci');
  lines.push('');
  lines.push(
    'Mapa Mysli je nástroj pro osobní sebereflexi inspirovaný modelem HEXACO a výzkumem kognitivních stylů. Výsledek nepředstavuje klinickou, lékařskou ani psychologickou diagnózu. Žádný pól žádné osy není „správný“ ani „špatný“ – každá kombinace přináší své silné stránky i situace, na které se vyplatí dát pozor.',
  );
  lines.push('');

  return lines.join('\n');
}

export function exportReportToJson(
  report: MindMapReport,
  label?: string,
): string {
  const mode: TestMode = report.mode === 'quick' ? 'quick' : 'deep';
  const modeQuestions = getQuestionsForMode(mode);
  const cleanAnswers: AnswerMap = {};

  if (isPlainRecord(report.answers)) {
    for (const question of modeQuestions) {
      if (Object.prototype.hasOwnProperty.call(report.answers, question.id)) {
        const value: unknown = report.answers[question.id];
        if (isValidLikertValue(value)) {
          cleanAnswers[question.id] = value;
        }
      }
    }
  }

  let sanitizedLabel: string | undefined;
  if (typeof label === 'string') {
    const cleaned = label
      .replace(CONTROL_CHAR_GLOBAL_REGEX, '')
      .trim()
      .slice(0, MAX_LABEL_LENGTH);
    if (cleaned.length > 0) {
      sanitizedLabel = cleaned;
    }
  }

  const archetypeId = report.synthesis.archetypeMatch.primary.id;
  const archetypeName = report.synthesis.archetypeMatch.primary.name;

  const envelope: ExportedReportEnvelope = {
    schemaVersion: 1,
    app: 'mapa-mysli',
    exportedAtIso: new Date().toISOString(),
    id: report.id,
    mode,
    isDemo: Boolean(report.isDemo),
    completedAtIso: report.completedAtIso,
    ...(sanitizedLabel !== undefined ? { label: sanitizedLabel } : {}),
    answers: cleanAnswers,
    ...(report.exploration ? { exploration: report.exploration } : {}),
    archetypeId,
    archetypeName,
    profileVector: cloneProfileVector(report.scoring.profileVector),
    summary: {
      archetypeId,
      archetypeName,
      profileVector: cloneProfileVector(report.scoring.profileVector),
    },
  };

  return JSON.stringify(envelope, null, 2);
}

export function parseImportedReportJson(rawJson: string): JsonImportResult {
  if (typeof rawJson !== 'string' || rawJson.trim().length === 0) {
    return {
      ok: false,
      error: 'Soubor neobsahuje žádná data ve formátu JSON.',
    };
  }

  if (rawJson.length > MAX_IMPORT_JSON_CHARS) {
    return {
      ok: false,
      error: 'Importovaný soubor je příliš velký.',
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return {
      ok: false,
      error: 'Soubor nemá platný formát JSON.',
    };
  }

  if (!isPlainRecord(parsed)) {
    return {
      ok: false,
      error: 'Importovaný soubor musí obsahovat objekt výsledku.',
    };
  }

  if (hasForbiddenKeyDeep(parsed)) {
    return {
      ok: false,
      error: 'Soubor obsahuje nepovolené klíče a nebyl načten.',
    };
  }

  if (parsed.app !== 'mapa-mysli') {
    return {
      ok: false,
      error: 'Tento soubor nepatří k aplikaci Mapa Mysli.',
    };
  }

  if (parsed.schemaVersion !== 1) {
    return {
      ok: false,
      error: 'Nepodporovaná verze formátu zálohy. Očekávána je verze 1.',
    };
  }

  if (parsed.mode !== 'quick' && parsed.mode !== 'deep') {
    return {
      ok: false,
      error: 'Soubor obsahuje neplatný režim testu.',
    };
  }
  const mode: TestMode = parsed.mode;

  if (!isValidIsoDateString(parsed.completedAtIso)) {
    return {
      ok: false,
      error: 'Soubor obsahuje neplatné datum dokončení testu.',
    };
  }

  if (
    parsed.exportedAtIso !== undefined &&
    !isValidIsoDateString(parsed.exportedAtIso)
  ) {
    return {
      ok: false,
      error: 'Soubor obsahuje neplatné datum exportu.',
    };
  }

  let validatedId: string;
  if (parsed.id === undefined) {
    validatedId = generateFallbackId('imported');
  } else if (
    typeof parsed.id === 'string' &&
    !CONTROL_CHAR_REGEX.test(parsed.id) &&
    parsed.id.trim().length > 0 &&
    parsed.id.trim().length <= MAX_ID_LENGTH
  ) {
    validatedId = parsed.id.trim();
  } else {
    return {
      ok: false,
      error: 'Soubor obsahuje neplatný identifikátor profilu.',
    };
  }

  let isDemo = false;
  if (parsed.isDemo !== undefined) {
    if (typeof parsed.isDemo !== 'boolean') {
      return {
        ok: false,
        error: 'Soubor obsahuje neplatný příznak ukázkového profilu.',
      };
    }
    isDemo = parsed.isDemo;
  }

  let sanitizedLabel: string | undefined;
  if (parsed.label !== undefined) {
    if (
      typeof parsed.label !== 'string' ||
      CONTROL_CHAR_REGEX.test(parsed.label)
    ) {
      return {
        ok: false,
        error:
          'Popisek profilu je neplatný nebo přesahuje povolenou délku 120 znaků.',
      };
    }
    const trimmedLabel = parsed.label.trim();
    if (trimmedLabel.length > MAX_LABEL_LENGTH) {
      return {
        ok: false,
        error:
          'Popisek profilu je neplatný nebo přesahuje povolenou délku 120 znaků.',
      };
    }
    if (trimmedLabel.length > 0) {
      sanitizedLabel = trimmedLabel;
    }
  }

  if (!isPlainRecord(parsed.answers)) {
    return {
      ok: false,
      error: 'Soubor neobsahuje platný objekt s odpověďmi.',
    };
  }

  const answerKeys = Object.getOwnPropertyNames(parsed.answers);
  if (answerKeys.length === 0) {
    return {
      ok: false,
      error: 'Soubor neobsahuje žádné odpovědi.',
    };
  }

  const activeModeIds = mode === 'quick' ? QUICK_QUESTION_IDS : ALL_QUESTION_IDS;
  const cleanAnswers: AnswerMap = {};
  let activeModeAnsweredCount = 0;

  for (const key of answerKeys) {
    if (!ALL_QUESTION_IDS.has(key)) {
      return {
        ok: false,
        error: 'Soubor obsahuje neznámý identifikátor otázky.',
      };
    }
    const rawValue = parsed.answers[key];
    if (!isValidLikertValue(rawValue)) {
      return {
        ok: false,
        error:
          'Soubor obsahuje neplatnou hodnotu odpovědi. Povoleny jsou pouze celočíselné hodnoty 1 až 5.',
      };
    }
    if (activeModeIds.has(key)) {
      cleanAnswers[key] = rawValue;
      activeModeAnsweredCount += 1;
    }
  }

  if (activeModeAnsweredCount === 0) {
    return {
      ok: false,
      error:
        'Soubor neobsahuje žádné odpovědi odpovídající zvolenému režimu testu.',
    };
  }

  const exploration = sanitizeExploration(parsed.exploration);
  if (parsed.exploration !== undefined && !exploration) {
    return {
      ok: false,
      error: 'Soubor obsahuje neúplné nebo neplatné odpovědi Velkého průzkumu.',
    };
  }

  // Always recompute via real scoring + archetype engine (tampered top-level and summary fields are completely ignored)
  const completedAt = new Date(parsed.completedAtIso);
  const report = buildMindMapReport(cleanAnswers, {
    mode,
    isDemo,
    id: validatedId,
    completedAt,
    exploration,
  });

  const record: SavedReportRecord = {
    id: report.id,
    schemaVersion: 1,
    app: 'mapa-mysli',
    mode: report.mode,
    isDemo: report.isDemo,
    completedAtIso: report.completedAtIso,
    ...(sanitizedLabel !== undefined ? { label: sanitizedLabel } : {}),
    answers: { ...report.answers },
    ...(report.exploration ? { exploration: report.exploration } : {}),
    archetypeId: report.synthesis.archetypeMatch.primary.id,
    archetypeName: report.synthesis.archetypeMatch.primary.name,
    profileVector: cloneProfileVector(report.scoring.profileVector),
  };

  return { ok: true, report, record };
}

export function compareReports(
  current: MindMapReport,
  baseline: MindMapReport,
): ReportComparison {
  const axisDeltas: AxisDelta[] = AXIS_IDS.map((axisId) => {
    const currentScore = sanitizeAxisScore(current.scoring.profileVector[axisId]);
    const baselineScore = sanitizeAxisScore(
      baseline.scoring.profileVector[axisId],
    );
    const delta = normalizeZero(currentScore - baselineScore);
    return {
      axisId,
      currentScore,
      baselineScore,
      delta,
    };
  });

  const largestShifts = axisDeltas
    .filter((item) => item.delta !== 0)
    .sort((a, b) => {
      const absDiff = Math.abs(b.delta) - Math.abs(a.delta);
      if (absDiff !== 0) {
        return absDiff;
      }
      return (
        (AXIS_INDEX_MAP.get(a.axisId) ?? 0) - (AXIS_INDEX_MAP.get(b.axisId) ?? 0)
      );
    })
    .slice(0, 3)
    .map((item) => ({ ...item }));

  const currentPrimary = current.synthesis.archetypeMatch.primary;
  const baselinePrimary = baseline.synthesis.archetypeMatch.primary;

  return {
    currentId: current.id,
    baselineId: baseline.id,
    currentDateIso: current.completedAtIso,
    baselineDateIso: baseline.completedAtIso,
    archetypeChanged: currentPrimary.id !== baselinePrimary.id,
    currentArchetypeName: currentPrimary.name,
    baselineArchetypeName: baselinePrimary.name,
    axisDeltas,
    largestShifts,
  };
}

export function buildExportFilename(
  report: MindMapReport,
  ext: 'md' | 'json',
): string {
  const slug = slugifyCzech(report.synthesis.archetypeMatch.primary.name);
  const datePart = isValidIsoDateString(report.completedAtIso)
    ? new Date(report.completedAtIso).toISOString().slice(0, 10)
    : new Date().toISOString().slice(0, 10);
  return `mapa-mysli-${slug}-${datePart}.${ext}`;
}

export function triggerFileDownload(
  filename: string,
  content: string,
  mimeType: string,
): void {
  if (
    typeof document === 'undefined' ||
    typeof Blob === 'undefined' ||
    typeof URL === 'undefined' ||
    typeof URL.createObjectURL !== 'function'
  ) {
    return;
  }

  let objectUrl: string | null = null;
  let link: HTMLAnchorElement | null = null;
  try {
    const blob = new Blob([content], { type: mimeType });
    objectUrl = URL.createObjectURL(blob);
    link = document.createElement('a');
    link.href = objectUrl;
    link.download = filename;
    link.rel = 'noopener';
    link.style.display = 'none';
    document.body?.appendChild(link);
    link.click();
  } finally {
    if (link && link.parentNode) {
      link.parentNode.removeChild(link);
    }
    if (objectUrl !== null && typeof URL.revokeObjectURL === 'function') {
      URL.revokeObjectURL(objectUrl);
    }
  }
}
