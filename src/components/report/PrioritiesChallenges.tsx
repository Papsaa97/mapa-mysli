import { CheckCircle2, Lightbulb, ShieldAlert, Target } from 'lucide-react';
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
          <p className="text-xs font-bold tracking-wider text-[var(--accent-primary)] uppercase">
            Hlavní opory myšlení
          </p>
          <h2
            id="strengths-heading"
            className="font-display text-2xl text-[var(--ink-primary)] sm:text-3xl"
          >
            Tři klíčové silné stránky
          </h2>
          <p className="text-sm leading-relaxed text-[var(--ink-secondary)] sm:text-base">
            Oblasti, o které se můžete přirozeně opřít při rozhodování,
            spolupráci i řešení náročných situací.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {strengths.map((item, index) => {
            const relatedAxis = item.relatedAxis
              ? AXIS_MAP[item.relatedAxis]
              : undefined;

            return (
              <article
                key={item.id}
                data-testid="strength-card"
                className="print-avoid-break flex min-w-0 flex-col rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-xs font-bold text-[var(--accent-primary)] tabular-nums">
                    <Target className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>0{index + 1}</span>
                  </span>
                  {relatedAxis ? (
                    <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--ink-secondary)]">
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
          <p className="text-xs font-bold tracking-wider text-[var(--accent-warm)] uppercase">
            Slepá místa a doporučení
          </p>
          <h2
            id="challenges-heading"
            className="font-display text-2xl text-[var(--ink-primary)] sm:text-3xl"
          >
            Tři potenciální výzvy a praktická řešení
          </h2>
          <p className="text-sm leading-relaxed text-[var(--ink-secondary)] sm:text-base">
            Každý výrazný rys má i svou druhou stranu. Ke každému riziku zde
            najdete konkrétní návyk, který pomáhá udržet rovnováhu.
          </p>
        </div>

        <div className="space-y-4">
          {challenges.map((item, index) => {
            const relatedAxis = item.relatedAxis
              ? AXIS_MAP[item.relatedAxis]
              : undefined;

            return (
              <article
                key={item.id}
                data-testid="challenge-card"
                className="print-avoid-break min-w-0 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-warm-soft)] px-2.5 py-0.5 text-xs font-bold text-[var(--accent-warm)] tabular-nums">
                    <ShieldAlert
                      className="h-3.5 w-3.5 shrink-0"
                      aria-hidden="true"
                    />
                    <span>Výzva 0{index + 1}</span>
                  </span>
                  {relatedAxis ? (
                    <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--ink-secondary)]">
                      {relatedAxis.shortName}
                    </span>
                  ) : null}
                </div>

                <h3 className="mt-3 font-display text-xl text-[var(--ink-primary)] break-words">
                  {item.title}
                </h3>

                <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div className="min-w-0 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/75 p-4">
                    <p className="inline-flex items-center gap-1.5 text-xs font-bold tracking-wider text-[var(--accent-warm)] uppercase">
                      <ShieldAlert
                        className="h-3.5 w-3.5 shrink-0"
                        aria-hidden="true"
                      />
                      <span>Na co si dát pozor</span>
                    </p>
                    <p className="mt-1.5 text-sm leading-relaxed text-[var(--ink-secondary)] break-words">
                      {item.risk}
                    </p>
                  </div>

                  <div
                    data-testid="challenge-solution"
                    className="min-w-0 rounded-xl border border-[var(--accent-primary)]/40 bg-[var(--accent-soft)] p-4"
                  >
                    <p className="inline-flex items-center gap-1.5 text-xs font-bold tracking-wider text-[var(--accent-primary)] uppercase">
                      <Lightbulb
                        className="h-3.5 w-3.5 shrink-0"
                        aria-hidden="true"
                      />
                      <span>Praktické řešení</span>
                    </p>
                    <p className="mt-1.5 flex items-start gap-2 text-sm leading-relaxed text-[var(--ink-primary)] break-words">
                      <CheckCircle2
                        className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-primary)]"
                        aria-hidden="true"
                      />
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
