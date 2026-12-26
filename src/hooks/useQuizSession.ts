import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getQuestionsForMode } from '../data/questions';
import { buildMindMapReport } from '../engine/archetypes';
import { isValidLikertValue } from '../engine/scoring';
import type {
  AnswerMap,
  LikertValue,
  MindMapReport,
  Question,
  QuizDraft,
  TestMode,
} from '../types/mindMap';
import { clearDraft, loadDraft, saveDraft } from '../utils/storage';

export type QuizTransitionDirection = 'forward' | 'backward';

export interface UseQuizSessionOptions {
  onComplete?: (report: MindMapReport) => void;
  autoAdvanceDelayMs?: number;
  keyboardEnabled?: boolean;
}

export interface UseQuizSessionReturn {
  isActive: boolean;
  mode: TestMode;
  questions: Question[];
  currentIndex: number;
  currentQuestion: Question | null;
  answers: AnswerMap;
  answeredCount: number;
  totalQuestions: number;
  currentAnswer: LikertValue | undefined;
  direction: QuizTransitionDirection;
  draft: QuizDraft | null;
  hasDraft: boolean;
  canGoBack: boolean;
  canGoNext: boolean;
  isLastQuestion: boolean;
  isSubmitting: boolean;
  startQuiz: (mode: TestMode) => void;
  resumeDraft: () => boolean;
  discardDraft: () => void;
  exitQuiz: () => void;
  selectAnswer: (value: LikertValue) => void;
  goBack: () => void;
  goNext: () => void;
  finishQuiz: () => MindMapReport | null;
}

const DEFAULT_AUTO_ADVANCE_DELAY_MS = 160;

function loadResumableDraft(): QuizDraft | null {
  const loaded = loadDraft();
  if (!loaded || Object.keys(loaded.answers).length === 0) {
    return null;
  }
  return loaded;
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  const tagName = target.tagName.toLowerCase();
  if (tagName === 'input' || tagName === 'textarea' || tagName === 'select') {
    return true;
  }
  if (target.isContentEditable) {
    return true;
  }
  const contentEditableAttr = target.getAttribute('contenteditable');
  if (contentEditableAttr === '' || contentEditableAttr === 'true') {
    return true;
  }
  return target.closest('[contenteditable="true"], [contenteditable=""]') !== null;
}

function sanitizeAnswersForQuestions(
  rawAnswers: AnswerMap,
  questions: readonly Question[],
): AnswerMap {
  const clean: AnswerMap = {};
  for (const question of questions) {
    const value = rawAnswers[question.id];
    if (isValidLikertValue(value)) {
      clean[question.id] = value;
    }
  }
  return clean;
}

export function useQuizSession(
  options: UseQuizSessionOptions = {},
): UseQuizSessionReturn {
  const {
    onComplete,
    autoAdvanceDelayMs = DEFAULT_AUTO_ADVANCE_DELAY_MS,
    keyboardEnabled = true,
  } = options;

  const [isActive, setIsActive] = useState(false);
  const [mode, setMode] = useState<TestMode>('quick');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<AnswerMap>({});
  const [direction, setDirection] = useState<QuizTransitionDirection>('forward');
  const [draft, setDraft] = useState<QuizDraft | null>(loadResumableDraft);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const questions = useMemo(() => getQuestionsForMode(mode), [mode]);

  const isActiveRef = useRef(isActive);
  const modeRef = useRef(mode);
  const questionsRef = useRef(questions);
  const currentIndexRef = useRef(currentIndex);
  const answersRef = useRef(answers);
  const draftRef = useRef(draft);
  const onCompleteRef = useRef(onComplete);
  const autoAdvanceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hasSubmittedRef = useRef(false);

  isActiveRef.current = isActive;
  modeRef.current = mode;
  questionsRef.current = questions;
  currentIndexRef.current = currentIndex;
  answersRef.current = answers;
  draftRef.current = draft;
  onCompleteRef.current = onComplete;

  const cancelPendingAdvance = useCallback(() => {
    if (autoAdvanceTimerRef.current !== null) {
      clearTimeout(autoAdvanceTimerRef.current);
      autoAdvanceTimerRef.current = null;
    }
  }, []);

  const persistDraftState = useCallback(
    (nextMode: TestMode, nextIndex: number, nextAnswers: AnswerMap) => {
      const modeQuestions = getQuestionsForMode(nextMode);
      const sanitizedNextAnswers = sanitizeAnswersForQuestions(
        nextAnswers,
        modeQuestions,
      );
      if (Object.keys(sanitizedNextAnswers).length === 0) {
        return;
      }
      const rawClamped = Number.isFinite(nextIndex)
        ? Math.max(0, Math.min(Math.trunc(nextIndex), modeQuestions.length - 1))
        : 0;
      const clampedIndex = rawClamped === 0 ? 0 : rawClamped;
      saveDraft({
        mode: nextMode,
        currentIndex: clampedIndex,
        answers: sanitizedNextAnswers,
      });
      const syncedDraft: QuizDraft = {
        schemaVersion: 1,
        mode: nextMode,
        currentIndex: clampedIndex,
        answers: { ...sanitizedNextAnswers },
        updatedAtIso: new Date().toISOString(),
      };
      draftRef.current = syncedDraft;
      setDraft(syncedDraft);
    },
    [],
  );

  const finishWithAnswers = useCallback(
    (finalAnswers: AnswerMap, finalMode: TestMode): MindMapReport | null => {
      if (!isActiveRef.current || hasSubmittedRef.current) {
        return null;
      }
      hasSubmittedRef.current = true;
      cancelPendingAdvance();
      setIsSubmitting(true);

      const report = buildMindMapReport(finalAnswers, {
        mode: finalMode,
        isDemo: false,
      });

      clearDraft();
      draftRef.current = null;
      setDraft(null);
      answersRef.current = {};
      setAnswers({});
      isActiveRef.current = false;
      setIsActive(false);
      setIsSubmitting(false);

      onCompleteRef.current?.(report);
      return report;
    },
    [cancelPendingAdvance],
  );

  const finishQuiz = useCallback((): MindMapReport | null => {
    return finishWithAnswers(answersRef.current, modeRef.current);
  }, [finishWithAnswers]);

  const startQuiz = useCallback(
    (nextMode: TestMode) => {
      cancelPendingAdvance();
      hasSubmittedRef.current = false;
      setIsSubmitting(false);

      const nextQuestions = getQuestionsForMode(nextMode);
      modeRef.current = nextMode;
      questionsRef.current = nextQuestions;
      currentIndexRef.current = 0;
      answersRef.current = {};
      isActiveRef.current = true;

      setMode(nextMode);
      setCurrentIndex(0);
      setAnswers({});
      setDirection('forward');
      setIsActive(true);
    },
    [cancelPendingAdvance],
  );

  const resumeDraft = useCallback((): boolean => {
    cancelPendingAdvance();
    const candidate = draftRef.current;
    if (!candidate || Object.keys(candidate.answers).length === 0) {
      return false;
    }

    const targetQuestions = getQuestionsForMode(candidate.mode);
    const cleanAnswers = sanitizeAnswersForQuestions(
      candidate.answers,
      targetQuestions,
    );
    if (Object.keys(cleanAnswers).length === 0) {
      return false;
    }

    const clampedIndex = Math.max(
      0,
      Math.min(candidate.currentIndex, targetQuestions.length - 1),
    );

    hasSubmittedRef.current = false;
    setIsSubmitting(false);

    modeRef.current = candidate.mode;
    questionsRef.current = targetQuestions;
    currentIndexRef.current = clampedIndex;
    answersRef.current = cleanAnswers;
    isActiveRef.current = true;

    setMode(candidate.mode);
    setCurrentIndex(clampedIndex);
    setAnswers(cleanAnswers);
    setDirection('forward');
    setIsActive(true);
    return true;
  }, [cancelPendingAdvance]);

  const discardDraft = useCallback(() => {
    cancelPendingAdvance();
    clearDraft();
    draftRef.current = null;
    setDraft(null);
    if (!isActiveRef.current) {
      answersRef.current = {};
      setAnswers({});
    }
  }, [cancelPendingAdvance]);

  const exitQuiz = useCallback(() => {
    if (!isActiveRef.current) {
      return;
    }
    cancelPendingAdvance();
    if (Object.keys(answersRef.current).length > 0) {
      persistDraftState(
        modeRef.current,
        currentIndexRef.current,
        answersRef.current,
      );
    }
    isActiveRef.current = false;
    setIsActive(false);
    setIsSubmitting(false);
  }, [cancelPendingAdvance, persistDraftState]);

  const selectAnswer = useCallback(
    (value: LikertValue) => {
      if (!isActiveRef.current || hasSubmittedRef.current) {
        return;
      }
      if (!isValidLikertValue(value)) {
        return;
      }

      const activeQuestions = questionsRef.current;
      const idx = currentIndexRef.current;
      const question = activeQuestions[idx];
      if (!question) {
        return;
      }

      cancelPendingAdvance();

      const nextAnswers: AnswerMap = {
        ...answersRef.current,
        [question.id]: value,
      };
      answersRef.current = nextAnswers;
      setAnswers(nextAnswers);

      const activeMode = modeRef.current;
      persistDraftState(activeMode, idx, nextAnswers);

      const effectiveDelay =
        autoAdvanceDelayMs <= 0 || prefersReducedMotion()
          ? 0
          : autoAdvanceDelayMs;

      const isFinal = idx >= activeQuestions.length - 1;

      if (isFinal) {
        if (effectiveDelay === 0) {
          finishWithAnswers(nextAnswers, activeMode);
        } else {
          autoAdvanceTimerRef.current = setTimeout(() => {
            autoAdvanceTimerRef.current = null;
            finishWithAnswers(answersRef.current, modeRef.current);
          }, effectiveDelay);
        }
        return;
      }

      const nextIndex = idx + 1;
      if (effectiveDelay === 0) {
        currentIndexRef.current = nextIndex;
        setDirection('forward');
        setCurrentIndex(nextIndex);
        persistDraftState(activeMode, nextIndex, nextAnswers);
      } else {
        autoAdvanceTimerRef.current = setTimeout(() => {
          autoAdvanceTimerRef.current = null;
          if (!isActiveRef.current || hasSubmittedRef.current) {
            return;
          }
          const boundedNext = Math.min(
            questionsRef.current.length - 1,
            nextIndex,
          );
          currentIndexRef.current = boundedNext;
          setDirection('forward');
          setCurrentIndex(boundedNext);
          persistDraftState(modeRef.current, boundedNext, answersRef.current);
        }, effectiveDelay);
      }
    },
    [autoAdvanceDelayMs, cancelPendingAdvance, finishWithAnswers, persistDraftState],
  );

  const goBack = useCallback(() => {
    if (!isActiveRef.current || hasSubmittedRef.current) {
      return;
    }
    cancelPendingAdvance();
    const idx = currentIndexRef.current;
    if (idx <= 0) {
      return;
    }
    const prevIndex = idx - 1;
    currentIndexRef.current = prevIndex;
    setDirection('backward');
    setCurrentIndex(prevIndex);
    if (Object.keys(answersRef.current).length > 0) {
      persistDraftState(modeRef.current, prevIndex, answersRef.current);
    }
  }, [cancelPendingAdvance, persistDraftState]);

  const goNext = useCallback(() => {
    if (!isActiveRef.current || hasSubmittedRef.current) {
      return;
    }
    cancelPendingAdvance();
    const activeQuestions = questionsRef.current;
    const idx = currentIndexRef.current;
    const question = activeQuestions[idx];
    if (!question || !isValidLikertValue(answersRef.current[question.id])) {
      return;
    }

    if (idx >= activeQuestions.length - 1) {
      finishWithAnswers(answersRef.current, modeRef.current);
      return;
    }

    const nextIndex = idx + 1;
    currentIndexRef.current = nextIndex;
    setDirection('forward');
    setCurrentIndex(nextIndex);
    persistDraftState(modeRef.current, nextIndex, answersRef.current);
  }, [cancelPendingAdvance, finishWithAnswers, persistDraftState]);

  useEffect(() => {
    if (!isActive || !keyboardEnabled) {
      return undefined;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented) {
        return;
      }
      if (event.ctrlKey || event.metaKey || event.altKey) {
        return;
      }
      if (event.repeat || event.isComposing) {
        return;
      }
      if (isEditableElement(event.target)) {
        return;
      }

      if (
        event.key === '1' ||
        event.key === '2' ||
        event.key === '3' ||
        event.key === '4' ||
        event.key === '5'
      ) {
        event.preventDefault();
        selectAnswer(Number(event.key) as LikertValue);
        return;
      }

      if (event.key === 'Backspace' || event.key === 'ArrowLeft') {
        event.preventDefault();
        goBack();
        return;
      }

      if (event.key === 'ArrowRight') {
        const currentQuestion = questionsRef.current[currentIndexRef.current];
        if (
          currentQuestion &&
          isValidLikertValue(answersRef.current[currentQuestion.id])
        ) {
          event.preventDefault();
          goNext();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [goBack, goNext, isActive, keyboardEnabled, selectAnswer]);

  useEffect(() => {
    return () => {
      cancelPendingAdvance();
    };
  }, [cancelPendingAdvance]);

  const currentQuestion = questions[currentIndex] ?? null;
  const totalQuestions = questions.length;
  const answeredCount = useMemo(
    () =>
      questions.reduce(
        (count, q) => (isValidLikertValue(answers[q.id]) ? count + 1 : count),
        0,
      ),
    [answers, questions],
  );
  const currentAnswer = currentQuestion ? answers[currentQuestion.id] : undefined;
  const canGoBack = currentIndex > 0;
  const canGoNext = currentAnswer !== undefined;
  const isLastQuestion = totalQuestions > 0 && currentIndex >= totalQuestions - 1;
  const hasDraft = draft !== null && Object.keys(draft.answers).length > 0;

  return {
    isActive,
    mode,
    questions,
    currentIndex,
    currentQuestion,
    answers,
    answeredCount,
    totalQuestions,
    currentAnswer,
    direction,
    draft,
    hasDraft,
    canGoBack,
    canGoNext,
    isLastQuestion,
    isSubmitting,
    startQuiz,
    resumeDraft,
    discardDraft,
    exitQuiz,
    selectAnswer,
    goBack,
    goNext,
    finishQuiz,
  };
}
