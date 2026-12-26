import { Lightbulb, ShieldAlert } from 'lucide-react';
import { AXIS_MAP } from '../../data/questions';
import type { ChallengeItem, StrengthItem } from '../../types/mindMap';

export interface PrioritiesChallengesProps {
  strengths: readonly [StrengthItem, StrengthItem, StrengthItem];
  challenges: readonly [ChallengeItem, ChallengeItem, ChallengeItem];
}

export function PrioritiesChallenges({
  strengths,
  challenges,
}: PrioritiesChallengesProps) {
  return (
    <div id="sekce-priority" className="scroll-mt-24 space-y-10 sm:scroll-mt-36">
      <section
        data-testid="strengths-section"
        aria-labelledby="strengths-heading"
        className="space-y-5"
      >
        <div className="max-w-3xl space-y-1.5">
          <h2
            id="strengths-heading"
            className="font-display text-3xl text-[var(--ink-primary)] sm:text-4xl"
          >
            O co se můžete opřít
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {strengths.map((item) => {
            const relatedAxis = item.relatedAxis
              ? AXIS_MAP[item.relatedAxis]
              : undefined;

            return (
              <article
                key={item.id}
                data-testid="strength-card"
                className="print-avoid-break flex min-w-0 flex-col border-t-4 border-[var(--accent-primary)] pt-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  {relatedAxis ? (
                    <span className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--ink-secondary)]">
                      {relatedAxis.shortName}
                    </span>
                  ) : null}
                </div>

                <h3 className="mt-3 font-display text-xl text-[var(--ink-primary)] break-words">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[var(--ink-secondary)] break-words">
                  {item.description}
                </p>
              </article>
            );
          })}
        </div>
      </section>

      <section
        data-testid="challenges-section"
        aria-labelledby="challenges-heading"
        className="space-y-5"
      >
        <div className="max-w-3xl space-y-1.5">
          <h2
            id="challenges-heading"
            className="font-display text-3xl text-[var(--ink-primary)] sm:text-4xl"
          >
            Na co si dát pozor
          </h2>
          <p className="text-sm leading-relaxed text-[var(--ink-secondary)] sm:text-base">
            Každý výrazný rys má druhou stranu. Ke každé je tu jeden konkrétní
            návyk.
          </p>
        </div>

        <div className="space-y-4">
          {challenges.map((item) => {
            const relatedAxis = item.relatedAxis
              ? AXIS_MAP[item.relatedAxis]
              : undefined;

            return (
              <article
                key={item.id}
                data-testid="challenge-card"
                className="print-avoid-break min-w-0 border-t border-[var(--border-subtle)] pt-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  {relatedAxis ? (
                    <span className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--ink-secondary)]">
                      {relatedAxis.shortName}
                    </span>
                  ) : null}
                </div>

                <h3 className="mt-3 font-display text-xl text-[var(--ink-primary)] break-words">
                  {item.title}
                </h3>

                <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div className="min-w-0">
                    <p className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--accent-warm)]">
                      <ShieldAlert
                        className="h-3.5 w-3.5 shrink-0"
                        aria-hidden="true"
                      />
                      <span>Riziko</span>
                    </p>
                    <p className="mt-1.5 text-sm leading-relaxed text-[var(--ink-secondary)] break-words">
                      {item.risk}
                    </p>
                  </div>

                  <div
                    data-testid="challenge-solution"
                    className="min-w-0 border-l-4 border-[var(--accent-primary)] bg-[var(--accent-soft)] p-4"
                  >
                    <p className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--accent-primary)]">
                      <Lightbulb
                        className="h-3.5 w-3.5 shrink-0"
                        aria-hidden="true"
                      />
                      <span>Praktické řešení</span>
                    </p>
                    <p className="mt-1.5 flex items-start gap-2 text-sm leading-relaxed text-[var(--ink-primary)] break-words">
                      <span className="min-w-0 break-words">
                        {item.solution}
                      </span>
                    </p>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
