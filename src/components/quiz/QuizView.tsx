import { ArrowLeft, ArrowRight, Check, Keyboard, LogOut } from 'lucide-react';
import { LIKERT_OPTIONS } from '../../data/questions';
import type { QuizTransitionDirection } from '../../hooks/useQuizSession';
import type { LikertValue, Question, TestMode } from '../../types/mindMap';
import { QuizProgressBar } from './QuizProgressBar';

export interface QuizViewProps {
  mode: TestMode;
  question: Question;
  currentIndex: number;
  answeredCount: number;
  totalQuestions: number;
  selectedValue: LikertValue | undefined;
  direction: QuizTransitionDirection;
  canGoBack: boolean;
  canGoNext: boolean;
  isLastQuestion: boolean;
  isSubmitting?: boolean;
  onSelectAnswer: (value: LikertValue) => void;
  onGoBack: () => void;
  onGoNext: () => void;
  onExit: () => void;
}

export function QuizView({
  mode,
  question,
  currentIndex,
  answeredCount,
  totalQuestions,
  selectedValue,
  direction,
  canGoBack,
  canGoNext,
  isLastQuestion,
  isSubmitting = false,
  onSelectAnswer,
  onGoBack,
  onGoNext,
  onExit,
}: QuizViewProps) {
  const modeLabel = mode === 'quick' ? 'Rychlý profil' : 'Hloubkový profil';
  const transitionClass =
    direction === 'backward' ? 'quiz-step-backward' : 'quiz-step-forward';

  return (
    <section
      data-testid="quiz-view"
      aria-label="Dotazník Mapa Mysli"
      className="mx-auto w-full max-w-2xl px-4 py-8 sm:px-6 sm:py-12"
    >
      <div className="mb-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center rounded-full bg-[var(--accent-soft)] px-3 py-1 text-xs font-bold text-[var(--accent-primary)]">
            {modeLabel}
          </span>
          <span className="text-xs text-[var(--ink-secondary)]">
            Odpovědi se ukládají automaticky
          </span>
        </div>

        <QuizProgressBar
          currentIndex={currentIndex}
          answeredCount={answeredCount}
          totalQuestions={totalQuestions}
          mode={mode}
        />
      </div>

      <article
        key={question.id}
        className={`${transitionClass} rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-8`}
      >
        <h1
          id="quiz-question-heading"
          data-testid="quiz-question-text"
          className="font-display text-2xl leading-snug text-[var(--ink-primary)] sm:text-[1.75rem] break-words"
        >
          {question.text}
        </h1>

        <div
          role="group"
          aria-labelledby="quiz-question-heading"
          className="mt-7 space-y-2.5"
        >
          {LIKERT_OPTIONS.map((option) => {
            const isSelected = selectedValue === option.value;
            return (
              <button
                key={option.value}
                type="button"
                data-testid={`likert-option-${option.value}`}
                aria-pressed={isSelected}
                disabled={isSubmitting}
                onClick={() => onSelectAnswer(option.value)}
                className={`group flex min-h-12 w-full items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
                  isSelected
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--ink-primary)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 text-[var(--ink-primary)] hover:border-[var(--accent-primary)]/70 hover:bg-[var(--bg-subtle)]/70'
                }`}
              >
                <span className="flex min-w-0 flex-1 items-center gap-3">
                  <kbd
                    aria-hidden="true"
                    className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border text-xs font-bold tabular-nums transition-colors ${
                      isSelected
                        ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-on-primary)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] group-hover:border-[var(--accent-primary)]/60 group-hover:text-[var(--ink-primary)]'
                    }`}
                  >
                    {option.keyHint}
                  </kbd>
                  <span className="min-w-0 flex-1 text-base leading-snug font-normal break-words">
                    {option.label}
                  </span>
                </span>

                {isSelected ? (
                  <Check
                    className="h-4 w-4 shrink-0 text-[var(--accent-primary)]"
                    aria-hidden="true"
                  />
                ) : null}
              </button>
            );
          })}
        </div>

        <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-5">
          <button
            type="button"
            data-testid="quiz-back-btn"
            disabled={!canGoBack || isSubmitting}
            onClick={onGoBack}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2.5 text-sm font-bold text-[var(--ink-primary)] transition-colors hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Zpět</span>
          </button>

          <button
            type="button"
            data-testid="quiz-next-btn"
            disabled={!canGoNext || isSubmitting}
            onClick={onGoNext}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[var(--accent-primary)] px-5 py-2.5 text-sm font-bold text-[var(--accent-on-primary)] transition-colors hover:bg-[var(--accent-primary-hover)] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <span>{isLastQuestion ? 'Zobrazit výsledek' : 'Další'}</span>
            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </button>
        </div>
      </article>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          data-testid="quiz-exit-btn"
          onClick={onExit}
          className="inline-flex min-h-10 items-center gap-2 rounded-xl px-3 py-2 text-sm font-bold text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
        >
          <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Odejít a pokračovat později</span>
        </button>

        <p className="inline-flex items-center gap-1.5 text-xs text-[var(--ink-secondary)]">
          <Keyboard className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Klávesy 1–5 pro odpověď · Backspace nebo ← pro návrat</span>
        </p>
      </div>
    </section>
  );
}
