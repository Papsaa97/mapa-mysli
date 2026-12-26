import { buildPortrait, describeLeader } from './portrait';
import { AXIS_MAP } from '../data/questions';
import {
  AXIS_IDS,
  type AxisScoreResult,
  type BandLevel,
  type MindMapReport,
  type TtsParagraph,
  type TtsReportOutput,
} from '../types/mindMap';

const BAND_SPOKEN_PHRASES: Readonly<Record<BandLevel, string>> = {
  low: 'nízké pásmo',
  balanced: 'vyvážené pásmo',
  high: 'vysoké pásmo',
};

const ANGLICISM_REPLACEMENTS: ReadonlyArray<readonly [RegExp, string]> = [
  [/(?<!\p{L})dashboard(?!\p{L})/giu, 'přehled'],
  [/(?<!\p{L})report(?!\p{L})/giu, 'výsledek'],
  [/(?<!\p{L})score(?!\p{L})/giu, 'hodnota'],
  [/(?<!\p{L})feedback(?!\p{L})/giu, 'zpětná vazba'],
  [/(?<!\p{L})blindspot(?!\p{L})/giu, 'slepé místo'],
  [/(?<!\p{L})mindset(?!\p{L})/giu, 'nastavení mysli'],
  [/(?<!\p{L})quick(?!\p{L})/giu, 'rychlý'],
  [/(?<!\p{L})deep(?!\p{L})/giu, 'hloubkový'],
  [/(?<!\p{L})tts(?!\p{L})/giu, 'hlasové čtení'],
  [/(?<!\p{L})demo(?!\p{L})/giu, 'ukázkový'],
];

const STRENGTH_ORDINALS = [
  'První silnou stránkou je',
  'Druhou silnou stránkou je',
  'Třetí silnou stránkou je',
] as const;

const CHALLENGE_ORDINALS = [
  'První výzvou je',
  'Druhou výzvou je',
  'Třetí výzvou je',
] as const;

function normalizePercentNumber(value: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return 0;
  }
  const clamped = Math.min(100, Math.max(0, Math.round(value)));
  return clamped === 0 ? 0 : clamped;
}

function applyTitleCaseIfNeeded(matched: string, replacement: string): string {
  const isTitleCase =
    matched.length > 1 &&
    matched[0] === matched[0].toUpperCase() &&
    matched.slice(1) === matched.slice(1).toLowerCase();
  if (isTitleCase && replacement.length > 0) {
    return replacement[0].toUpperCase() + replacement.slice(1);
  }
  return replacement;
}

function ensureSentenceEnd(text: string): string {
  const trimmed = text.trim();
  if (trimmed.length === 0) {
    return '';
  }
  if (/[.!?]$/.test(trimmed)) {
    return trimmed;
  }
  return `${trimmed}.`;
}

function formatCzechQuestionCountGenitive(count: number): string {
  const n = Math.max(0, Math.round(Number.isFinite(count) ? count : 0));
  if (n === 1) {
    return '1 otázky';
  }
  return `${n} otázek`;
}

function formatCzechPercentUnit(absInt: number): string {
  if (absInt === 1) {
    return 'procento';
  }
  if (absInt >= 2 && absInt <= 4) {
    return 'procenta';
  }
  return 'procent';
}

function formatSpokenTextPercent(value: number): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return '0 procent';
  }
  const rounded = Math.round(value);
  const normalized = rounded === 0 ? 0 : rounded;
  const absInt = Math.abs(normalized);
  const unit = formatCzechPercentUnit(absInt);
  if (normalized < 0) {
    return `mínus ${absInt} ${unit}`;
  }
  return `${absInt} ${unit}`;
}

function formatSpokenRangeStart(value: number): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return '0';
  }
  const rounded = Math.round(value);
  const normalized = rounded === 0 ? 0 : rounded;
  if (normalized < 0) {
    return `mínus ${Math.abs(normalized)}`;
  }
  return `${normalized}`;
}

export function formatCzechPercent(value: number): string {
  const n = normalizePercentNumber(value);
  return `${n} ${formatCzechPercentUnit(n)}`;
}

export function sanitizeForTts(rawText: string): string {
  if (typeof rawText !== 'string') {
    return '';
  }

  let text = rawText.replace(/\u00A0/g, ' ');

  // 1. Line-level Markdown stripping before collapsing line breaks
  text = text
    .replace(/^\s*[-_=*]{3,}\s*$/gm, ' ')
    .replace(/^\s*#{1,6}\s*/gm, '')
    .replace(/^\s*>\s*/gm, '')
    .replace(/^\s*[-–—•*+]\s+/gm, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[\r\n]+/g, ' ');

  // 2. Percentages: ranges FIRST, then single values, then stray %
  text = text
    .replace(
      /((?:(?<![\p{L}\d−-])[-−])?\d+(?:[.,]\d+)?)\s*[–—-]\s*([-−]?\d+(?:[.,]\d+)?)\s*%/gu,
      (_match, rawA: string, rawB: string) => {
        const numA = Number(rawA.replace(',', '.').replace('\u2212', '-'));
        const numB = Number(rawB.replace(',', '.').replace('\u2212', '-'));
        return `${formatSpokenRangeStart(numA)} až ${formatSpokenTextPercent(numB)}`;
      },
    )
    .replace(
      /((?:(?<![\p{L}\d−-])[-−])?\d+(?:[.,]\d+)?)\s*%/gu,
      (_match, rawNum: string) =>
        formatSpokenTextPercent(
          Number(rawNum.replace(',', '.').replace('\u2212', '-')),
        ),
    )
    .replace(/%/g, ' procent ');

  // 3. Arrows
  text = text
    .replace(/↔/g, ' oproti ')
    .replace(/→/g, ' vede k ')
    .replace(/←/g, ' vychází z ');

  // 4. Dashes and hyphens (preserving intra-word compound Czech hyphens like Analyticko-datový)
  text = text
    .replace(/(?<!\p{L})(\d+)\s*[–—]\s*(\d+)(?!\p{L})/gu, '$1 až $2')
    .replace(/[−-]{2,}/g, ' ')
    .replace(/\s+[–—−-]\s+/g, ', ')
    .replace(/[–—]/g, ', ')
    .replace(/(?<=^|\s)[−-](?=\s|$)/g, ' ');

  // 5. Brackets, quotes, inline formatting markers, structural symbols, full Unicode emoji sequences
  text = text
    .replace(/[()[\]{}]/g, ' ')
    .replace(/[*_`~„“”"«»]/g, '')
    .replace(/[#|•]/g, ' ')
    .replace(
      /[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\u{1F3FB}-\u{1F3FF}\u{E0020}-\u{E007F}\uFE0E\uFE0F\u200D\u20E3]/gu,
      '',
    );

  // 6. Whole-word English anglicism safety net
  for (const [pattern, replacement] of ANGLICISM_REPLACEMENTS) {
    text = text.replace(pattern, (matched) =>
      applyTitleCaseIfNeeded(matched, replacement),
    );
  }

  // 7. Whitespace and punctuation hygiene
  text = text
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.;:!?])/g, '$1')
    .replace(/,\s*,+/g, ',')
    .replace(/([.!?:;])\s*,/g, '$1')
    .replace(/,\s*([.!?:;])/g, '$1')
    .replace(/([,.;:!?])(?=\p{L})/gu, '$1 ')
    .replace(/^[,;\s]+/, '')
    .replace(/ {2,}/g, ' ')
    .trim();

  return text;
}

function buildSpokenAxisSentence(axisResult: AxisScoreResult): string {
  const axisDef = AXIS_MAP[axisResult.axisId];
  const bandPhrase = BAND_SPOKEN_PHRASES[axisResult.band];
  const bandDetail = axisDef.bands[axisResult.band];
  return [
    `Osa ${axisDef.name}: pól ${axisDef.leftPole.label} dosahuje ${formatCzechPercent(axisResult.leftPercent)}, zatímco pól ${axisDef.rightPole.label} dosahuje ${formatCzechPercent(axisResult.rightPercent)}.`,
    `Tento výsledek znamená ${bandPhrase} s charakteristikou ${ensureSentenceEnd(bandDetail.title)}`,
  ].join(' ');
}

export function formatReportForTts(report: MindMapReport): TtsReportOutput {
  const paragraphs: TtsParagraph[] = [];

  const pushParagraph = (
    id: string,
    section: TtsParagraph['section'],
    heading: string,
    rawText: string,
  ): void => {
    paragraphs.push({
      id,
      section,
      heading: sanitizeForTts(heading),
      text: sanitizeForTts(rawText),
    });
  };

  // 1. Intro
  const modeSpoken =
    report.mode === 'quick' ? 'rychlý profil' : 'hloubkový profil';
  const demoNote = report.isDemo
    ? 'Posloucháte ukázkový profil vytvořený reálným výpočetním jádrem z předvyplněných odpovědí.'
    : 'Posloucháte svůj osobní výsledek z nástroje Mapa Mysli.';
  const introText = [
    'Vítejte u hlasového shrnutí vašeho profilu Mapa Mysli.',
    demoNote,
    `Vyhodnocení vychází z režimu ${modeSpoken} na základě ${formatCzechQuestionCountGenitive(report.scoring.answeredQuestions)} z celkových ${report.scoring.totalQuestions}.`,
  ].join(' ');
  pushParagraph('tts-intro', 'intro', 'Úvod k výsledku', introText);

  // 2. Archetype
  const { primary, matchPercent, secondary } = report.synthesis.archetypeMatch;
  const secondaryClause =
    secondary.archetype.id !== primary.id
      ? `Druhým nejbližším archetypem vašeho profilu je ${secondary.archetype.name} se shodou ${formatCzechPercent(secondary.matchPercent)}.`
      : '';
  const archetypeText = [
    `Váš hlavní osobnostní archetyp je ${primary.name} se shodou ${formatCzechPercent(matchPercent)}.`,
    ensureSentenceEnd(primary.subtitle),
    ensureSentenceEnd(primary.summary),
    secondaryClause,
  ]
    .filter((part) => part.length > 0)
    .join(' ');
  pushParagraph(
    'tts-archetype',
    'archetype',
    'Váš osobnostní archetyp',
    archetypeText,
  );

  // 2b. Osobní portrét
  const portrait = buildPortrait(
    report.scoring.profileVector,
    report.exploration,
  );
  pushParagraph(
    'tts-portrait',
    'portrait',
    'Váš osobní portrét',
    [
      `Temperament: ${ensureSentenceEnd(portrait.temperament.headline)}`,
      portrait.temperament.text,
      `Styl myšlení: ${ensureSentenceEnd(describeLeader(portrait.thinking).name)}`,
      describeLeader(portrait.thinking).text,
      `Co vás žene: ${ensureSentenceEnd(describeLeader(portrait.drives).name)}`,
      describeLeader(portrait.drives).text,
      ...(portrait.stress
        ? [`Pod tlakem: ${ensureSentenceEnd(describeLeader(portrait.stress).name)}`, describeLeader(portrait.stress).text]
        : []),
      ...(portrait.bonds
        ? [
            `V blízkých vztazích: ${ensureSentenceEnd(portrait.bonds.title)}`,
            portrait.bonds.text,
          ]
        : []),
      ...portrait.chapters.flatMap((chapter) => [
        ensureSentenceEnd(chapter.title),
        chapter.text,
      ]),
    ].join(' '),
  );

  // 3. Axes (4 paragraphs of 2 axes each in canonical AXIS_IDS order)
  const axisResultMap = new Map<string, AxisScoreResult>(
    report.scoring.axes.map((item) => [item.axisId, item]),
  );
  const orderedAxisResults: AxisScoreResult[] = AXIS_IDS.map((axisId) => {
    const existing = axisResultMap.get(axisId);
    if (existing) {
      return existing;
    }
    return {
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
  });

  for (let pairIdx = 0; pairIdx < orderedAxisResults.length; pairIdx += 2) {
    const first = orderedAxisResults[pairIdx];
    const second = orderedAxisResults[pairIdx + 1];
    const groupNumber = Math.floor(pairIdx / 2) + 1;
    const firstAxisName = AXIS_MAP[first.axisId].name;
    const secondAxisName = second ? AXIS_MAP[second.axisId].name : '';
    const heading = second
      ? `Osy ${firstAxisName} a ${secondAxisName}`
      : `Osa ${firstAxisName}`;
    const bodyParts = [buildSpokenAxisSentence(first)];
    if (second) {
      bodyParts.push(buildSpokenAxisSentence(second));
    }
    pushParagraph(
      `tts-axes-${groupNumber}`,
      'axes',
      heading,
      bodyParts.join(' '),
    );
  }

  // 4. Contrasts (1 paragraph per contrast)
  report.synthesis.contrasts.forEach((contrast, index) => {
    const contrastText = [
      `${contrast.kindLabel}: ${ensureSentenceEnd(contrast.title)}`,
      ensureSentenceEnd(contrast.explanation),
      `Praktické doporučení: ${ensureSentenceEnd(contrast.practicalTip)}`,
    ].join(' ');
    pushParagraph(
      `tts-contrast-${index + 1}`,
      'contrasts',
      `${contrast.kindLabel}: ${contrast.title}`,
      contrastText,
    );
  });

  // 5. Strengths (1 cohesive paragraph with natural spoken Czech ordinals)
  const strengthsSentences = report.synthesis.strengths.map((item, index) => {
    const prefix = STRENGTH_ORDINALS[index] ?? 'Další silnou stránkou je';
    return `${prefix} ${ensureSentenceEnd(item.title)} ${ensureSentenceEnd(item.description)}`;
  });
  pushParagraph(
    'tts-strengths',
    'strengths',
    'Tři hlavní silné stránky',
    strengthsSentences.join(' '),
  );

  // 6. Challenges (1 paragraph per challenge with practical solution)
  report.synthesis.challenges.forEach((challenge, index) => {
    const prefix = CHALLENGE_ORDINALS[index] ?? 'Další výzvou je';
    const challengeText = [
      `${prefix} ${ensureSentenceEnd(challenge.title)}`,
      ensureSentenceEnd(challenge.risk),
      `Praktické řešení: ${ensureSentenceEnd(challenge.solution)}`,
    ].join(' ');
    pushParagraph(
      `tts-challenge-${index + 1}`,
      'challenges',
      `Výzva a řešení: ${challenge.title}`,
      challengeText,
    );
  });

  // 7. Outro
  const outroText =
    'Tím končí hlasové shrnutí vašeho profilu Mapa Mysli. Tento výsledek slouží pro osobní sebereflexi a rozvoj a nenahrazuje odbornou psychologickou diagnostiku. Svůj profil si můžete uložit do zálohy a po čase jej porovnat s novým vyplněním.';
  pushParagraph('tts-outro', 'outro', 'Závěrečné shrnutí', outroText);

  const fullText = paragraphs.map((paragraph) => paragraph.text).join('\n\n');

  return {
    paragraphs,
    fullText,
  };
}
