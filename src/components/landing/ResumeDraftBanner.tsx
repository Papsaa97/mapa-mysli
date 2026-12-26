import { Play, RotateCcw } from 'lucide-react';
import { getQuestionsForMode } from '../../data/questions';
import type { QuizDraft } from '../../types/mindMap';

export interface ResumeDraftBannerProps {
  draft: QuizDraft;
  onResume: () => void;
  onDiscard: () => void;
}

export function ResumeDraftBanner({
  draft,
  onResume,
  onDiscard,
}: ResumeDraftBannerProps) {
  const modeLabel =
    draft.mode === 'quick' ? 'Rychlý profil' : 'Hloubkový profil';
  const totalQuestions = getQuestionsForMode(draft.mode).length;
  const answeredCount = Math.min(
    totalQuestions,
    Object.keys(draft.answers).length,
  );
  const progressPercent =
    totalQuestions > 0 ? Math.round((answeredCount / totalQuestions) * 100) : 0;

  return (
    <section
      data-testid="resume-draft-banner"
      aria-label="Rozpracovaný test"
      className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--accent-warm-soft)] p-5 sm:p-6"
    >
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold tracking-wider text-[var(--accent-warm)] uppercase">
              Rozpracovaný test
            </span>
            <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-0.5 text-xs font-bold text-[var(--ink-primary)]">
              {modeLabel}
            </span>
          </div>

          <p className="font-display text-xl text-[var(--ink-primary)]">
            Můžete plynule navázat tam, kde jste skončili
          </p>

          <p className="text-sm text-[var(--ink-secondary)] tabular-nums">
            Zodpovězeno {answeredCount} z {totalQuestions} ({progressPercent}
            {'\u00A0'}%)
          </p>

          <div
            aria-hidden="true"
            className="h-1.5 w-full max-w-sm overflow-hidden rounded-full bg-[var(--bg-surface)]"
          >
            <div
              className="h-full rounded-full bg-[var(--accent-warm)] transition-[width] duration-300"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 sm:shrink-0">
          <button
            type="button"
            data-testid="resume-draft-btn"
            onClick={onResume}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[var(--accent-primary)] px-4 py-2.5 text-sm font-bold text-[var(--accent-on-primary)] transition-colors hover:bg-[var(--accent-primary-hover)]"
          >
            <Play className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Pokračovat v testu</span>
          </button>

          <button
            type="button"
            data-testid="discard-draft-btn"
            onClick={onDiscard}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2.5 text-sm font-bold text-[var(--ink-secondary)] transition-colors hover:border-[var(--danger)] hover:text-[var(--danger)]"
          >
            <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Zahodit rozpracovaný test</span>
          </button>
        </div>
      </div>
    </section>
  );
}
