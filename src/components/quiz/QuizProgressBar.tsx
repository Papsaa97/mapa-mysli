import { Clock } from 'lucide-react';
import type { TestMode } from '../../types/mindMap';

export interface QuizProgressBarProps {
  currentIndex: number;
  answeredCount: number;
  totalQuestions: number;
  mode: TestMode;
}

export function formatRemainingCzechEta(
  remainingQuestions: number,
  mode: TestMode,
): string {
  const secondsPerQuestion = mode === 'quick' ? 7.5 : 9.4;
  const remainingSeconds = Math.max(0, remainingQuestions) * secondsPerQuestion;

  if (remainingSeconds < 50) {
    return 'Zbývá méně než minuta';
  }

  const minutes = Math.max(1, Math.round(remainingSeconds / 60));
  if (minutes === 1) {
    return 'Zbývá cca 1\u00A0minuta';
  }
  if (minutes >= 2 && minutes <= 4) {
    return `Zbývá cca ${minutes}\u00A0minuty`;
  }
  return `Zbývá cca ${minutes}\u00A0minut`;
}

export function QuizProgressBar({
  currentIndex,
  answeredCount,
  totalQuestions,
  mode,
}: QuizProgressBarProps) {
  const safeTotal = Math.max(1, totalQuestions);
  const displayNumber = Math.min(safeTotal, Math.max(1, currentIndex + 1));
  const clampedAnswered = Math.min(safeTotal, Math.max(0, answeredCount));
  const progressPercent = Math.round((clampedAnswered / safeTotal) * 100);
  const remainingQuestions = Math.max(0, safeTotal - clampedAnswered);
  const etaLabel = formatRemainingCzechEta(remainingQuestions, mode);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span
          data-testid="quiz-counter"
          className="font-bold text-[var(--ink-primary)] tabular-nums"
        >
          Otázka {displayNumber} z {safeTotal}
        </span>

        <span
          data-testid="quiz-eta"
          className="inline-flex items-center gap-1.5 text-[var(--ink-secondary)] tabular-nums"
        >
          <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{etaLabel}</span>
        </span>
      </div>

      <div
        data-testid="quiz-progress-bar"
        role="progressbar"
        aria-label="Průběh dotazníku"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={progressPercent}
        aria-valuetext={`Otázka ${displayNumber} z ${safeTotal}, ${progressPercent}\u00A0% dokončeno`}
        className="relative h-6 w-full"
      >
        <span className="absolute inset-x-0 top-1/2 -translate-y-1/2 border-t-[3px] border-dashed border-[var(--ink-secondary)]/40" />
        <span
          className="absolute top-1/2 left-0 h-1 -translate-y-1/2 bg-[var(--trail-red)] transition-[width] duration-300 ease-out"
          style={{ width: `${progressPercent}%` }}
        />
        <span
          aria-hidden="true"
          className="trail-mark absolute top-0 transition-[left] duration-300 ease-out"
          style={{ left: `calc((100% - 1.5rem) * ${progressPercent / 100})` }}
        />
      </div>
    </div>
  );
}
