import { useCallback, useEffect, useRef, useState } from 'react';
import {
  EXPLORATION_ITEMS,
  isValidExplorationValue,
  type ExplorationItem,
} from '../data/exploration';
import { isExplorationComplete, sanitizeExplorationAnswers } from '../engine/exploration';
import type { ExplorationResult } from '../types/mindMap';

const DRAFT_KEY = 'mapa-mysli:v1:exploration';
const WANTED_KEY = 'mapa-mysli:v1:exploration-wanted';
const ADVANCE_DELAY_MS = 170;
/** Rychlejší odpověď na psanou otázku už znamená klepnutí bez čtení. */
const RUSHED_MS = 750;

export interface ExplorationDraft {
  reportId: string;
  answers: Record<string, number>;
  index: number;
  rushedCount: number;
}

export function loadExplorationDraft(): ExplorationDraft | null {
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(DRAFT_KEY) ?? 'null');
    if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return null;
    }
    const record = parsed as Record<string, unknown>;
    if (typeof record.reportId !== 'string' || record.reportId.length === 0) {
      return null;
    }
    const answers = sanitizeExplorationAnswers(record.answers);
    // Pokračuje se vždy na první nezodpovězené otázce.
    const firstOpen = EXPLORATION_ITEMS.findIndex((item) => answers[item.id] === undefined);
    return {
      reportId: record.reportId,
      answers,
      index: firstOpen === -1 ? EXPLORATION_ITEMS.length - 1 : firstOpen,
      rushedCount:
        typeof record.rushedCount === 'number' && Number.isInteger(record.rushedCount)
          ? Math.min(EXPLORATION_ITEMS.length, Math.max(0, record.rushedCount))
          : 0,
    };
  } catch {
    return null;
  }
}

function writeDraft(draft: ExplorationDraft | null): void {
  try {
    if (draft === null) {
      window.localStorage.removeItem(DRAFT_KEY);
    } else {
      window.localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    }
  } catch {
    // Bez úložiště průzkum funguje dál, jen nepřežije zavření stránky.
  }
}

/** Pamatuje si, že po první části má hned navázat druhá, i po obnovení stránky. */
export function setExplorationWanted(wanted: boolean): void {
  try {
    if (wanted) {
      window.localStorage.setItem(WANTED_KEY, '1');
    } else {
      window.localStorage.removeItem(WANTED_KEY);
    }
  } catch {
    // Navázání druhé části se pak nabídne tlačítkem ve výsledku.
  }
}

export function isExplorationWanted(): boolean {
  try {
    return window.localStorage.getItem(WANTED_KEY) === '1';
  } catch {
    return false;
  }
}

export interface UseExplorationReturn {
  draft: ExplorationDraft | null;
  item: ExplorationItem | null;
  index: number;
  direction: 'forward' | 'backward';
  selected: number | undefined;
  canGoNext: boolean;
  start: (reportId: string) => void;
  pause: () => void;
  discard: () => void;
  answer: (value: number) => void;
  goBack: () => void;
  goNext: () => void;
}

export function useExploration(
  onComplete: (reportId: string, result: ExplorationResult) => void,
): UseExplorationReturn {
  const [draft, setDraft] = useState<ExplorationDraft | null>(loadExplorationDraft);
  const [isActive, setIsActive] = useState(false);
  const [direction, setDirection] = useState<'forward' | 'backward'>('forward');
  const draftRef = useRef(draft);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const shownAtRef = useRef(0);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const update = useCallback((next: ExplorationDraft | null) => {
    draftRef.current = next;
    setDraft(next);
    writeDraft(next);
  }, []);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => clearTimer, [clearTimer]);

  const index = draft?.index ?? 0;
  useEffect(() => {
    shownAtRef.current = performance.now();
  }, [index, isActive]);

  const start = useCallback(
    (reportId: string) => {
      clearTimer();
      if (draftRef.current?.reportId !== reportId) {
        update({ reportId, answers: {}, index: 0, rushedCount: 0 });
      }
      setDirection('forward');
      setIsActive(true);
    },
    [clearTimer, update],
  );

  const pause = useCallback(() => {
    clearTimer();
    setIsActive(false);
  }, [clearTimer]);

  const discard = useCallback(() => {
    clearTimer();
    setIsActive(false);
    update(null);
  }, [clearTimer, update]);

  const goNext = useCallback(() => {
    clearTimer();
    const current = draftRef.current;
    if (!current || current.answers[EXPLORATION_ITEMS[current.index].id] === undefined) {
      return;
    }
    if (current.index < EXPLORATION_ITEMS.length - 1) {
      setDirection('forward');
      update({ ...current, index: current.index + 1 });
      return;
    }
    if (isExplorationComplete(current.answers)) {
      setIsActive(false);
      update(null);
      onCompleteRef.current(current.reportId, {
        answers: current.answers,
        rushedCount: current.rushedCount,
      });
      return;
    }
    const firstOpen = EXPLORATION_ITEMS.findIndex(
      (item) => current.answers[item.id] === undefined,
    );
    update({ ...current, index: firstOpen });
  }, [clearTimer, update]);

  const answer = useCallback(
    (value: number) => {
      const current = draftRef.current;
      if (!current || timerRef.current !== null) {
        return;
      }
      const item = EXPLORATION_ITEMS[current.index];
      if (!isValidExplorationValue(item, value)) {
        return;
      }
      const isFirstAnswer = current.answers[item.id] === undefined;
      const wasRushed =
        isFirstAnswer &&
        item.type !== 'picture' &&
        performance.now() - shownAtRef.current < RUSHED_MS;
      update({
        ...current,
        answers: { ...current.answers, [item.id]: value },
        rushedCount: current.rushedCount + (wasRushed ? 1 : 0),
      });
      // Poslední otázku potvrdí člověk sám, aby výsledek nevyskočil omylem.
      if (current.index < EXPLORATION_ITEMS.length - 1) {
        timerRef.current = setTimeout(() => {
          timerRef.current = null;
          goNext();
        }, ADVANCE_DELAY_MS);
      }
    },
    [goNext, update],
  );

  const goBack = useCallback(() => {
    clearTimer();
    const current = draftRef.current;
    if (current && current.index > 0) {
      setDirection('backward');
      update({ ...current, index: current.index - 1 });
    }
  }, [clearTimer, update]);

  const item = isActive && draft ? EXPLORATION_ITEMS[draft.index] : null;
  const selected = item && draft ? draft.answers[item.id] : undefined;

  return {
    draft,
    item,
    index,
    direction,
    selected,
    canGoNext: selected !== undefined,
    start,
    pause,
    discard,
    answer,
    goBack,
    goNext,
  };
}
