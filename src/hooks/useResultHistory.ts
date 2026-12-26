import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getQuestionsForMode } from '../data/questions';
import { isValidLikertValue } from '../engine/scoring';
import {
  AXIS_IDS,
  type MindMapReport,
  type SavedReportRecord,
  type TestMode,
} from '../types/mindMap';
import {
  parseImportedReportJson,
  type JsonImportResult,
} from '../utils/export';
import {
  clearHistory,
  deleteFromHistory,
  loadHistory,
  MAX_HISTORY_ITEMS,
  reconstructReport,
  saveReportToHistory,
} from '../utils/storage';

const MAX_IMPORT_FILE_BYTES = 512_000;
const MAX_ID_LENGTH = 128;
const CONTROL_CHAR_PATTERN = /[\u0000-\u001F\u007F]/;

const QUICK_QUESTION_IDS: ReadonlySet<string> = new Set(
  getQuestionsForMode('quick').map((question) => question.id),
);
const DEEP_QUESTION_IDS: ReadonlySet<string> = new Set(
  getQuestionsForMode('deep').map((question) => question.id),
);

function hasValidAnswerForMode(answers: unknown, mode: TestMode): boolean {
  if (
    answers === null ||
    typeof answers !== 'object' ||
    Array.isArray(answers)
  ) {
    return false;
  }
  const allowedIds = mode === 'quick' ? QUICK_QUESTION_IDS : DEEP_QUESTION_IDS;
  const record = answers as Record<string, unknown>;
  for (const key of Object.getOwnPropertyNames(record)) {
    if (allowedIds.has(key) && isValidLikertValue(record[key])) {
      return true;
    }
  }
  return false;
}

export interface UseResultHistoryReturn {
  history: SavedReportRecord[];
  selectedIds: string[];
  canCompare: boolean;
  importError: string | null;
  maxItems: number;
  addReport: (report: MindMapReport, label?: string) => SavedReportRecord[];
  removeReport: (id: string) => void;
  clearAllHistory: () => void;
  openSavedReport: (id: string) => MindMapReport | null;
  importFromJsonText: (rawJson: string) => JsonImportResult;
  importFromFile: (file: File) => Promise<JsonImportResult>;
  clearImportError: () => void;
  toggleSelectForCompare: (id: string) => void;
  clearSelection: () => void;
  getComparisonReports: () => [MindMapReport, MindMapReport] | null;
}

function sortAndCapHistory(
  records: readonly SavedReportRecord[],
): SavedReportRecord[] {
  const byId = new Map<string, SavedReportRecord>();
  for (const record of records) {
    const existing = byId.get(record.id);
    if (
      !existing ||
      Date.parse(record.completedAtIso) > Date.parse(existing.completedAtIso)
    ) {
      byId.set(record.id, record);
    }
  }
  return Array.from(byId.values())
    .sort((a, b) => Date.parse(b.completedAtIso) - Date.parse(a.completedAtIso))
    .slice(0, MAX_HISTORY_ITEMS);
}

function recordsEqual(a: SavedReportRecord, b: SavedReportRecord): boolean {
  if (
    a.id !== b.id ||
    a.schemaVersion !== b.schemaVersion ||
    a.app !== b.app ||
    a.mode !== b.mode ||
    a.isDemo !== b.isDemo ||
    a.completedAtIso !== b.completedAtIso ||
    a.label !== b.label ||
    a.archetypeId !== b.archetypeId ||
    a.archetypeName !== b.archetypeName ||
    JSON.stringify(a.exploration) !== JSON.stringify(b.exploration)
  ) {
    return false;
  }

  for (const axisId of AXIS_IDS) {
    if (a.profileVector[axisId] !== b.profileVector[axisId]) {
      return false;
    }
  }

  const aAnswerKeys = Object.keys(a.answers);
  const bAnswerKeys = Object.keys(b.answers);
  if (aAnswerKeys.length !== bAnswerKeys.length) {
    return false;
  }
  for (const key of aAnswerKeys) {
    if (
      !Object.prototype.hasOwnProperty.call(b.answers, key) ||
      a.answers[key] !== b.answers[key]
    ) {
      return false;
    }
  }

  return true;
}

export function useResultHistory(): UseResultHistoryReturn {
  const [history, setHistory] = useState<SavedReportRecord[]>(() =>
    loadHistory(),
  );
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [importError, setImportError] = useState<string | null>(null);

  const historyRef = useRef(history);
  const selectedIdsRef = useRef(selectedIds);
  const importRequestIdRef = useRef<number>(0);
  historyRef.current = history;
  selectedIdsRef.current = selectedIds;

  useEffect(() => {
    return () => {
      importRequestIdRef.current += 1;
    };
  }, []);

  const addReport = useCallback(
    (report: MindMapReport, label?: string): SavedReportRecord[] => {
      const mode: TestMode = report.mode === 'quick' ? 'quick' : 'deep';
      if (!hasValidAnswerForMode(report.answers, mode)) {
        return historyRef.current;
      }

      const storageBefore = loadHistory();
      const storageBeforeIds = new Set(storageBefore.map((item) => item.id));
      const wasInSyncBefore =
        storageBefore.length === historyRef.current.length &&
        storageBefore.every((item, idx) =>
          recordsEqual(item, historyRef.current[idx]),
        );

      const persisted = saveReportToHistory(report, label);
      const verifiedFromStorage = loadHistory();

      const rawId = typeof report.id === 'string' ? report.id : '';
      const trimmedId = rawId.trim();
      const normalizedReportId =
        trimmedId.length > 0 && !CONTROL_CHAR_PATTERN.test(rawId)
          ? trimmedId.slice(0, MAX_ID_LENGTH)
          : '';

      const incomingRecord =
        normalizedReportId.length > 0
          ? persisted.find((item) => item.id === normalizedReportId)
          : persisted.find((item) => !storageBeforeIds.has(item.id));

      if (!incomingRecord) {
        return historyRef.current;
      }

      const inMemoryMerged = sortAndCapHistory([
        incomingRecord,
        ...historyRef.current.filter((item) => item.id !== incomingRecord.id),
      ]);

      const storageConsistent =
        wasInSyncBefore &&
        verifiedFromStorage.length > 0 &&
        verifiedFromStorage.length <= inMemoryMerged.length &&
        verifiedFromStorage.some((item) =>
          recordsEqual(item, incomingRecord),
        ) &&
        verifiedFromStorage.every((item, idx) =>
          recordsEqual(item, inMemoryMerged[idx]),
        );

      const nextHistory = storageConsistent
        ? verifiedFromStorage
        : inMemoryMerged;

      historyRef.current = nextHistory;
      setHistory(nextHistory);

      const validIds = new Set(nextHistory.map((item) => item.id));
      const prunedSelection = selectedIdsRef.current.filter((id) =>
        validIds.has(id),
      );
      if (prunedSelection.length !== selectedIdsRef.current.length) {
        selectedIdsRef.current = prunedSelection;
        setSelectedIds(prunedSelection);
      }

      return nextHistory;
    },
    [],
  );

  const removeReport = useCallback((id: string) => {
    deleteFromHistory(id);
    const nextHistory = historyRef.current.filter((item) => item.id !== id);
    historyRef.current = nextHistory;
    setHistory(nextHistory);

    const nextSelection = selectedIdsRef.current.filter(
      (selectedId) => selectedId !== id,
    );
    selectedIdsRef.current = nextSelection;
    setSelectedIds(nextSelection);
  }, []);

  const clearAllHistory = useCallback(() => {
    importRequestIdRef.current += 1;
    clearHistory();
    historyRef.current = [];
    selectedIdsRef.current = [];
    setHistory([]);
    setSelectedIds([]);
    setImportError(null);
  }, []);

  const openSavedReport = useCallback((id: string): MindMapReport | null => {
    const record = historyRef.current.find((item) => item.id === id);
    if (!record) {
      return null;
    }
    return reconstructReport(record);
  }, []);

  const importFromJsonText = useCallback(
    (rawJson: string): JsonImportResult => {
      importRequestIdRef.current += 1;
      const result = parseImportedReportJson(rawJson);
      if (!result.ok) {
        setImportError(result.error);
        return result;
      }
      setImportError(null);
      addReport(result.report, result.record.label);
      return result;
    },
    [addReport],
  );

  const importFromFile = useCallback(
    async (file: File): Promise<JsonImportResult> => {
      const requestId = ++importRequestIdRef.current;

      if (file.size > MAX_IMPORT_FILE_BYTES) {
        const error = 'Importovaný soubor je příliš velký.';
        setImportError(error);
        return { ok: false, error };
      }

      try {
        const rawText = await file.text();
        if (importRequestIdRef.current !== requestId) {
          return { ok: false, error: '' };
        }
        return importFromJsonText(rawText);
      } catch {
        if (importRequestIdRef.current !== requestId) {
          return { ok: false, error: '' };
        }
        const error = 'Nepodařilo se přečíst vybraný soubor.';
        setImportError(error);
        return { ok: false, error };
      }
    },
    [importFromJsonText],
  );

  const clearImportError = useCallback(() => {
    importRequestIdRef.current += 1;
    setImportError(null);
  }, []);

  const toggleSelectForCompare = useCallback((id: string) => {
    if (!historyRef.current.some((item) => item.id === id)) {
      return;
    }

    const prev = selectedIdsRef.current;
    let next: string[];
    if (prev.includes(id)) {
      next = prev.filter((item) => item !== id);
    } else if (prev.length >= 2) {
      next = [prev[1], id];
    } else {
      next = [...prev, id];
    }
    selectedIdsRef.current = next;
    setSelectedIds(next);
  }, []);

  const clearSelection = useCallback(() => {
    selectedIdsRef.current = [];
    setSelectedIds([]);
  }, []);

  const canCompare = useMemo(() => {
    if (selectedIds.length !== 2) {
      return false;
    }
    const existingIds = new Set(history.map((item) => item.id));
    return selectedIds.every((id) => existingIds.has(id));
  }, [history, selectedIds]);

  const getComparisonReports = useCallback(():
    | [MindMapReport, MindMapReport]
    | null => {
    const currentSelection = selectedIdsRef.current;
    if (currentSelection.length !== 2) {
      return null;
    }

    const matched = currentSelection
      .map((id) => historyRef.current.find((item) => item.id === id))
      .filter((item): item is SavedReportRecord => item !== undefined);

    if (matched.length !== 2) {
      return null;
    }

    const sorted = [...matched].sort(
      (a, b) => Date.parse(b.completedAtIso) - Date.parse(a.completedAtIso),
    );

    return [reconstructReport(sorted[0]), reconstructReport(sorted[1])];
  }, []);

  return {
    history,
    selectedIds,
    canCompare,
    importError,
    maxItems: MAX_HISTORY_ITEMS,
    addReport,
    removeReport,
    clearAllHistory,
    openSavedReport,
    importFromJsonText,
    importFromFile,
    clearImportError,
    toggleSelectForCompare,
    clearSelection,
    getComparisonReports,
  };
}
