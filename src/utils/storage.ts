import { QUESTIONS } from '../data/questions';
import { buildMindMapReport, matchArchetype } from '../engine/archetypes';
import { sanitizeExploration } from '../engine/exploration';
import { isValidLikertValue } from '../engine/scoring';
import {
  AXIS_IDS,
  type AnswerMap,
  type AxisProfileVector,
  type MindMapReport,
  type QuizDraft,
  type SavedReportRecord,
  type TestMode,
  type ThemeMode,
} from '../types/mindMap';

export const STORAGE_KEYS = {
  draft: 'mapa-mysli:v1:draft',
  history: 'mapa-mysli:v1:history',
  theme: 'mapa-mysli:v1:theme',
} as const;

export const MAX_HISTORY_ITEMS = 20;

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

const ISO_DATE_REGEX =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,9}))?(?:Z|([+-])(\d{2}):(\d{2}))$/;

const CONTROL_CHAR_REGEX = /[\u0000-\u001F\u007F]/;
const CONTROL_CHAR_GLOBAL_REGEX = /[\u0000-\u001F\u007F]/g;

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

function getSafeStorage(): Storage | null {
  try {
    if (typeof window === 'undefined') {
      return null;
    }
    const storage = window.localStorage;
    if (
      !storage ||
      typeof storage.getItem !== 'function' ||
      typeof storage.setItem !== 'function' ||
      typeof storage.removeItem !== 'function'
    ) {
      return null;
    }
    return storage;
  } catch {
    return null;
  }
}

function safeGetItem(key: string): string | null {
  const storage = getSafeStorage();
  if (!storage) {
    return null;
  }
  try {
    return storage.getItem(key);
  } catch {
    return null;
  }
}

function safeSetItem(key: string, value: string): boolean {
  const storage = getSafeStorage();
  if (!storage) {
    return false;
  }
  try {
    storage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function safeRemoveItem(key: string): void {
  const storage = getSafeStorage();
  if (!storage) {
    return;
  }
  try {
    storage.removeItem(key);
  } catch {
    // Ignore storage removal failures in restricted environments
  }
}

function sanitizeAnswersForMode(raw: unknown, mode: TestMode): AnswerMap | null {
  if (!isPlainRecord(raw)) {
    return null;
  }
  const allowedIds = mode === 'quick' ? QUICK_QUESTION_IDS : ALL_QUESTION_IDS;
  const clean: AnswerMap = {};
  for (const key of Object.getOwnPropertyNames(raw)) {
    if (FORBIDDEN_KEYS.has(key) || !allowedIds.has(key)) {
      continue;
    }
    const value = raw[key];
    if (isValidLikertValue(value)) {
      clean[key] = value;
    }
  }
  return clean;
}

function clampDraftIndex(index: unknown, mode: TestMode): number | null {
  if (typeof index !== 'number' || !Number.isFinite(index)) {
    return null;
  }
  const maxIndex =
    (mode === 'quick' ? QUICK_QUESTION_IDS.size : ALL_QUESTION_IDS.size) - 1;
  return normalizeZero(Math.min(maxIndex, Math.max(0, Math.trunc(index))));
}

function sanitizeLabel(raw: unknown): string | undefined {
  if (typeof raw !== 'string') {
    return undefined;
  }
  const cleaned = raw
    .replace(CONTROL_CHAR_GLOBAL_REGEX, '')
    .trim()
    .slice(0, MAX_LABEL_LENGTH);
  return cleaned.length > 0 ? cleaned : undefined;
}

function sanitizeProfileVector(raw: unknown): AxisProfileVector | null {
  if (!isPlainRecord(raw)) {
    return null;
  }
  const clean = {} as AxisProfileVector;
  for (const axisId of AXIS_IDS) {
    if (!Object.prototype.hasOwnProperty.call(raw, axisId)) {
      return null;
    }
    const value = raw[axisId];
    if (
      typeof value !== 'number' ||
      !Number.isFinite(value) ||
      value < 0 ||
      value > 100
    ) {
      return null;
    }
    clean[axisId] = normalizeZero(Math.round(value));
  }
  return clean;
}

function sanitizeSavedRecord(raw: unknown): SavedReportRecord | null {
  if (!isPlainRecord(raw)) {
    return null;
  }
  if (hasForbiddenKeyDeep(raw)) {
    return null;
  }
  if (raw.schemaVersion !== 1 || raw.app !== 'mapa-mysli') {
    return null;
  }
  if (
    typeof raw.id !== 'string' ||
    CONTROL_CHAR_REGEX.test(raw.id) ||
    raw.id.trim().length === 0 ||
    raw.id.trim().length > MAX_ID_LENGTH
  ) {
    return null;
  }
  if (raw.mode !== 'quick' && raw.mode !== 'deep') {
    return null;
  }
  if (typeof raw.isDemo !== 'boolean') {
    return null;
  }
  if (!isValidIsoDateString(raw.completedAtIso)) {
    return null;
  }
  const sanitizedAnswers = sanitizeAnswersForMode(raw.answers, raw.mode);
  if (!sanitizedAnswers || Object.keys(sanitizedAnswers).length === 0) {
    return null;
  }
  if (
    typeof raw.archetypeId !== 'string' ||
    CONTROL_CHAR_REGEX.test(raw.archetypeId) ||
    raw.archetypeId.trim().length === 0
  ) {
    return null;
  }
  if (
    typeof raw.archetypeName !== 'string' ||
    CONTROL_CHAR_REGEX.test(raw.archetypeName) ||
    raw.archetypeName.trim().length === 0
  ) {
    return null;
  }
  const profileVector = sanitizeProfileVector(raw.profileVector);
  if (!profileVector) {
    return null;
  }

  const label = sanitizeLabel(raw.label);
  const exploration = sanitizeExploration(raw.exploration);

  return {
    id: raw.id.trim(),
    schemaVersion: 1,
    app: 'mapa-mysli',
    mode: raw.mode,
    isDemo: raw.isDemo,
    completedAtIso: raw.completedAtIso,
    ...(label !== undefined ? { label } : {}),
    answers: sanitizedAnswers,
    ...(exploration ? { exploration } : {}),
    archetypeId: raw.archetypeId.trim(),
    archetypeName: raw.archetypeName.trim(),
    profileVector,
  };
}

export function saveDraft(
  draft: Omit<QuizDraft, 'schemaVersion' | 'updatedAtIso'>,
): void {
  if (!isPlainRecord(draft)) {
    return;
  }
  if (draft.mode !== 'quick' && draft.mode !== 'deep') {
    return;
  }
  const answers = sanitizeAnswersForMode(draft.answers, draft.mode) ?? {};
  const currentIndex = clampDraftIndex(draft.currentIndex, draft.mode) ?? 0;

  const payload: QuizDraft = {
    schemaVersion: 1,
    mode: draft.mode,
    currentIndex,
    answers,
    updatedAtIso: new Date().toISOString(),
  };

  safeSetItem(STORAGE_KEYS.draft, JSON.stringify(payload));
}

export function loadDraft(): QuizDraft | null {
  const raw = safeGetItem(STORAGE_KEYS.draft);
  if (raw === null) {
    return null;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }

  if (!isPlainRecord(parsed)) {
    return null;
  }
  if (hasForbiddenKeyDeep(parsed)) {
    return null;
  }
  if (parsed.schemaVersion !== 1) {
    return null;
  }
  if (parsed.mode !== 'quick' && parsed.mode !== 'deep') {
    return null;
  }
  if (!isValidIsoDateString(parsed.updatedAtIso)) {
    return null;
  }
  const currentIndex = clampDraftIndex(parsed.currentIndex, parsed.mode);
  if (currentIndex === null) {
    return null;
  }
  const answers = sanitizeAnswersForMode(parsed.answers, parsed.mode);
  if (answers === null) {
    return null;
  }

  return {
    schemaVersion: 1,
    mode: parsed.mode,
    currentIndex,
    answers,
    updatedAtIso: parsed.updatedAtIso,
  };
}

export function clearDraft(): void {
  safeRemoveItem(STORAGE_KEYS.draft);
}

export function loadHistory(): SavedReportRecord[] {
  const raw = safeGetItem(STORAGE_KEYS.history);
  if (raw === null) {
    return [];
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }

  if (!Array.isArray(parsed)) {
    return [];
  }

  const valid: SavedReportRecord[] = [];
  for (const item of parsed) {
    const sanitized = sanitizeSavedRecord(item);
    if (sanitized !== null) {
      valid.push(sanitized);
    }
  }

  valid.sort(
    (a, b) => Date.parse(b.completedAtIso) - Date.parse(a.completedAtIso),
  );

  const deduped: SavedReportRecord[] = [];
  const seenIds = new Set<string>();
  for (const entry of valid) {
    if (seenIds.has(entry.id)) {
      continue;
    }
    seenIds.add(entry.id);
    // Uložený název mohl vzniknout starším výpočtem. Report se vždy počítá
    // znovu, proto se podle čísel srovná i název v seznamu.
    const { primary } = matchArchetype(entry.profileVector);
    deduped.push({
      ...entry,
      archetypeId: primary.id,
      archetypeName: primary.name,
    });
    if (deduped.length >= MAX_HISTORY_ITEMS) {
      break;
    }
  }

  return deduped;
}

export function saveReportToHistory(
  report: MindMapReport,
  label?: string,
): SavedReportRecord[] {
  const mode: TestMode = report.mode === 'quick' ? 'quick' : 'deep';
  const answers = sanitizeAnswersForMode(report.answers, mode) ?? {};
  if (Object.keys(answers).length === 0) {
    return loadHistory();
  }

  const completedAtIso = isValidIsoDateString(report.completedAtIso)
    ? report.completedAtIso
    : new Date().toISOString();
  const profileVector = {} as AxisProfileVector;
  for (const axisId of AXIS_IDS) {
    const rawScore = report.scoring.profileVector[axisId];
    profileVector[axisId] =
      typeof rawScore === 'number' && Number.isFinite(rawScore)
        ? normalizeZero(Math.round(Math.min(100, Math.max(0, rawScore))))
        : 50;
  }

  const sanitizedLabel = sanitizeLabel(label);
  const recordId =
    typeof report.id === 'string' &&
    !CONTROL_CHAR_REGEX.test(report.id) &&
    report.id.trim().length > 0
      ? report.id.trim().slice(0, MAX_ID_LENGTH)
      : generateFallbackId('saved');

  const record: SavedReportRecord = {
    id: recordId,
    schemaVersion: 1,
    app: 'mapa-mysli',
    mode,
    isDemo: Boolean(report.isDemo),
    completedAtIso,
    ...(sanitizedLabel !== undefined ? { label: sanitizedLabel } : {}),
    answers,
    ...(report.exploration ? { exploration: report.exploration } : {}),
    archetypeId: report.synthesis.archetypeMatch.primary.id,
    archetypeName: report.synthesis.archetypeMatch.primary.name,
    profileVector,
  };

  const existing = loadHistory().filter((item) => item.id !== record.id);
  const next = [record, ...existing]
    .sort((a, b) => Date.parse(b.completedAtIso) - Date.parse(a.completedAtIso))
    .slice(0, MAX_HISTORY_ITEMS);

  if (safeSetItem(STORAGE_KEYS.history, JSON.stringify(next))) {
    return next;
  }

  // Graceful QuotaExceededError fallback: trim oldest records until write succeeds
  for (let len = next.length - 1; len >= 1; len -= 1) {
    const trimmed = next.slice(0, len);
    if (safeSetItem(STORAGE_KEYS.history, JSON.stringify(trimmed))) {
      return trimmed;
    }
  }

  // Storage unavailable / read-only: return computed list without throwing
  return next;
}

export function deleteFromHistory(id: string): SavedReportRecord[] {
  const next = loadHistory().filter((item) => item.id !== id);
  safeSetItem(STORAGE_KEYS.history, JSON.stringify(next));
  return next;
}

export function clearHistory(): void {
  safeRemoveItem(STORAGE_KEYS.history);
}

export function reconstructReport(record: SavedReportRecord): MindMapReport {
  const mode: TestMode = record.mode === 'quick' ? 'quick' : 'deep';
  const sanitizedAnswers = sanitizeAnswersForMode(record.answers, mode) ?? {};
  const completedAt = isValidIsoDateString(record.completedAtIso)
    ? new Date(record.completedAtIso)
    : new Date();
  const id =
    typeof record.id === 'string' &&
    !CONTROL_CHAR_REGEX.test(record.id) &&
    record.id.trim().length > 0
      ? record.id.trim()
      : generateFallbackId('reconstructed');

  return buildMindMapReport(sanitizedAnswers, {
    mode,
    isDemo: Boolean(record.isDemo),
    id,
    completedAt,
    exploration: sanitizeExploration(record.exploration),
  });
}

export function loadTheme(): ThemeMode | null {
  const raw = safeGetItem(STORAGE_KEYS.theme);
  if (raw === 'light' || raw === 'dark') {
    return raw;
  }
  return null;
}

export function saveTheme(theme: ThemeMode): void {
  if (theme !== 'light' && theme !== 'dark') {
    return;
  }
  safeSetItem(STORAGE_KEYS.theme, theme);
}
