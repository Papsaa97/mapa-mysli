import { Compass, Lightbulb, Scale, Sparkles } from 'lucide-react';
import { AXIS_MAP } from '../../data/questions';
import type { ContrastInsight, ContrastKind } from '../../types/mindMap';

export interface ContrastsSectionProps {
  contrasts: readonly ContrastInsight[];
}

function contrastBadgeStyle(kind: ContrastKind): string {
  if (kind === 'tension') {
    return 'bg-[var(--accent-warm-soft)] text-[var(--accent-warm)]';
  }
  if (kind === 'synergy') {
    return 'bg-[var(--accent-soft)] text-[var(--accent-primary)]';
  }
  return 'border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--ink-primary)]';
}

function contrastBorderAccent(kind: ContrastKind): string {
  if (kind === 'tension') {
    return 'border-[var(--accent-warm)]';
  }
  if (kind === 'synergy') {
    return 'border-[var(--accent-primary)]';
  }
  return 'border-[var(--border-subtle)]';
}

export function ContrastsSection({ contrasts }: ContrastsSectionProps) {
  return (
    <section
      id="sekce-kontrasty"
      data-testid="contrasts-section"
      aria-labelledby="contrasts-section-heading"
      className="scroll-mt-24 space-y-6 sm:scroll-mt-36"
    >
      <div className="max-w-3xl space-y-1.5">
        <h2
          id="contrasts-section-heading"
          className="font-display text-3xl text-[var(--ink-primary)] sm:text-4xl"
        >
          Kde se vaše rysy podporují a kde perou
        </h2>
        <p className="text-sm leading-relaxed text-[var(--ink-secondary)] sm:text-base">
          Zajímavější než jednotlivá čísla je, co dělají dohromady.
        </p>
      </div>

      <div className="space-y-4">
        {contrasts.map((contrast) => (
          <article
            key={contrast.id}
            data-testid="contrast-card"
            className={`print-avoid-break min-w-0 border-l-4 bg-[var(--bg-surface)] p-5 sm:p-7 ${contrastBorderAccent(contrast.kind)}`}
          >
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-bold ${contrastBadgeStyle(contrast.kind)}`}
              >
                {contrast.kind === 'synergy' ? (
                  <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                ) : (
                  <Scale className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                )}
                <span>{contrast.kindLabel}</span>
              </span>

              {contrast.axes.map((axisId) => {
                const axis = AXIS_MAP[axisId];
                if (!axis) {
                  return null;
                }
                return (
                  <span
                    key={`${contrast.id}-${axisId}`}
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-0.5 text-xs font-bold text-[var(--ink-secondary)]"
                  >
                    <Compass
                      className="h-3 w-3 shrink-0 text-[var(--accent-primary)]"
                      aria-hidden="true"
                    />
                    <span>{axis.name}</span>
                  </span>
                );
              })}
            </div>

            <h3 className="mt-3 font-display text-xl text-[var(--ink-primary)] break-words sm:text-2xl">
              {contrast.title}
            </h3>

            <p className="mt-2.5 text-sm leading-relaxed text-[var(--ink-secondary)] break-words sm:text-base">
              {contrast.explanation}
            </p>

            <div className="mt-4 border-t border-[var(--border-subtle)] pt-4">
              <p className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--accent-primary)]">
                <Lightbulb className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Zkuste to takhle</span>
              </p>
              <p className="mt-1.5 text-sm leading-relaxed text-[var(--ink-primary)] break-words">
                {contrast.practicalTip}
              </p>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
