import { useMemo } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { AXES } from '../../data/questions';
import type {
  AxisId,
  AxisScoreResult,
  BandLevel,
  MindMapReport,
} from '../../types/mindMap';

export interface AxisDeepDiveListProps {
  report: MindMapReport;
}

const BAND_ORDER: readonly BandLevel[] = ['low', 'balanced', 'high'];

function bandBadgeClass(band: BandLevel): string {
  if (band === 'high') {
    return 'bg-[var(--accent-soft)] text-[var(--accent-primary)]';
  }
  if (band === 'low') {
    return 'bg-[var(--accent-warm-soft)] text-[var(--accent-warm)]';
  }
  return 'border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--ink-primary)]';
}

export function AxisDeepDiveList({ report }: AxisDeepDiveListProps) {
  const resultsById = useMemo(() => {
    const map = new Map<AxisId, AxisScoreResult>();
    for (const axisResult of report.scoring.axes) {
      map.set(axisResult.axisId, axisResult);
    }
    return map;
  }, [report.scoring.axes]);

  return (
    <section
      id="sekce-rozbor"
      aria-labelledby="axis-deep-dive-heading"
      className="scroll-mt-24 space-y-6 sm:scroll-mt-36"
    >
      <div className="max-w-3xl space-y-1.5">
        <p className="text-xs font-bold tracking-wider text-[var(--accent-primary)] uppercase">
          Hloubkový rozbor
        </p>
        <h2
          id="axis-deep-dive-heading"
          className="font-display text-2xl text-[var(--ink-primary)] sm:text-3xl"
        >
          Detailní výklad všech osmi os
        </h2>
        <p className="text-sm leading-relaxed text-[var(--ink-secondary)] sm:text-base">
          U každé osy vidíte kompletní spektrum všech tří pásem najednou – vaše
          aktuální pásmo je barevně zvýrazněno, abyste snadno porozuměli nejen
          svému výsledku, ale i širšímu kontextu celé škály.
        </p>
      </div>

      <div className="space-y-5">
        {AXES.map((axis, index) => {
          const result = resultsById.get(axis.id);
          if (!result) {
            return null;
          }

          return (
            <article
              key={axis.id}
              data-testid={`axis-deep-dive-${axis.id}`}
              className="print-avoid-break min-w-0 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-7"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <p className="text-xs font-bold tracking-wider text-[var(--ink-secondary)] uppercase tabular-nums">
                    Osa {index + 1} z {AXES.length}
                  </p>
                  <h3 className="font-display text-2xl text-[var(--ink-primary)] break-words">
                    {axis.name}
                  </h3>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-bold ${bandBadgeClass(result.band)}`}
                  >
                    Pásmo: {result.bandLabel}
                  </span>
                  <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1 text-xs font-bold text-[var(--ink-primary)] tabular-nums">
                    Skóre: {result.score}
                    {'\u00A0'}%
                  </span>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-bold text-[var(--accent-primary)] tabular-nums">
                <span className="min-w-0 break-words">
                  {axis.leftPole.label} ({result.leftPercent}
                  {'\u00A0'}%)
                </span>
                <span
                  aria-hidden="true"
                  className="text-[var(--ink-secondary)]"
                >
                  ↔
                </span>
                <span className="min-w-0 break-words">
                  {axis.rightPole.label} ({result.rightPercent}
                  {'\u00A0'}%)
                </span>
              </div>

              <p className="mt-3 text-sm leading-relaxed text-[var(--ink-secondary)] break-words">
                {axis.summary}
              </p>

              {/* All 3 bands rendered visibly simultaneously (no tabs, no carousels, no hidden text) */}
              <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-3">
                {BAND_ORDER.map((level) => {
                  const detail = axis.bands[level];
                  const isActive = result.band === level;

                  return (
                    <div
                      key={level}
                      data-testid={`axis-band-${axis.id}-${level}`}
                      data-active={isActive ? 'true' : 'false'}
                      aria-current={isActive ? 'true' : undefined}
                      className={`min-w-0 rounded-xl border p-4 transition-colors ${
                        isActive
                          ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[var(--ink-primary)] tabular-nums">
                          {detail.label} (
                          {detail.rangeLabel.replace(' %', '\u00A0%')})
                        </span>
                        {isActive ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-primary)] px-2 py-0.5 text-[11px] font-bold text-[var(--accent-on-primary)]">
                            <CheckCircle2
                              className="h-3 w-3 shrink-0"
                              aria-hidden="true"
                            />
                            <span>Vaše pásmo</span>
                          </span>
                        ) : null}
                      </div>

                      <h4 className="mt-2 text-sm font-bold leading-snug text-[var(--ink-primary)] break-words">
                        {detail.title}
                      </h4>
                      <p className="mt-1.5 text-xs leading-relaxed text-[var(--ink-secondary)] break-words sm:text-sm">
                        {detail.description}
                      </p>
                    </div>
                  );
                })}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
