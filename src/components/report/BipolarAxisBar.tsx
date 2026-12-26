import type { AxisDefinition, AxisScoreResult, BandLevel } from '../../types/mindMap';

export interface BipolarAxisBarProps {
  axis: AxisDefinition;
  result: AxisScoreResult;
  /** Půlka rozpětí přesnosti v bodech. */
  margin?: number;
}

const MIN_INNER_LABEL_PERCENT = 18;

function bandPillClass(band: BandLevel): string {
  if (band === 'high') {
    return 'bg-[var(--accent-soft)] text-[var(--accent-primary)]';
  }
  if (band === 'low') {
    return 'bg-[var(--band-low-soft)] text-[var(--band-low)]';
  }
  return 'border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--ink-primary)]';
}

export function BipolarAxisBar({ axis, result, margin }: BipolarAxisBarProps) {
  const { leftPercent, rightPercent, band, bandLabel, dominantPole } = result;
  const isLeftDominant = dominantPole === 'left';
  const isRightDominant = dominantPole === 'right';
  const isBalanced = dominantPole === 'balanced';

  const leftSegmentClass = isLeftDominant
    ? 'bg-[var(--accent-primary)] text-[var(--accent-on-primary)]'
    : isBalanced
      ? 'bg-[var(--accent-soft)] text-[var(--ink-primary)]'
      : 'bg-[var(--bg-subtle)] text-[var(--ink-primary)]';

  const rightSegmentClass = isRightDominant
    ? 'bg-[var(--accent-primary)] text-[var(--accent-on-primary)]'
    : isBalanced
      ? 'bg-[var(--bg-subtle)] text-[var(--ink-primary)]'
      : 'bg-[var(--bg-subtle)] text-[var(--ink-primary)]';

  return (
    <div
      data-testid={`bipolar-bar-${axis.id}`}
      data-left-percent={String(leftPercent)}
      data-right-percent={String(rightPercent)}
      role="group"
      aria-label={`${axis.name}: ${axis.leftPole.label} ${leftPercent}\u00A0%, ${axis.rightPole.label} ${rightPercent}\u00A0%, pásmo ${bandLabel}`}
      className="print-avoid-break min-w-0 py-4 first:pt-0"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="min-w-0 font-display text-xl text-[var(--ink-primary)] break-words">
          {axis.name}
        </h4>
        <span
          className={`shrink-0 rounded-lg px-2.5 py-0.5 text-xs font-bold ${bandPillClass(band)}`}
        >
          {bandLabel}
        </span>
      </div>

      {/* External pole labels + always-visible external percentage pills */}
      <div className="mt-2.5 grid grid-cols-2 items-end gap-3 text-xs sm:text-sm">
        <div className="flex min-w-0 items-baseline gap-x-1.5 text-left">
          <span
            className={`min-w-0 break-words leading-snug ${
              isLeftDominant
                ? 'font-bold text-[var(--ink-primary)]'
                : 'font-normal text-[var(--ink-secondary)]'
            }`}
          >
            {axis.leftPole.label}
          </span>
          <span className="inline-flex shrink-0 items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-0.5 text-[11px] font-bold text-[var(--ink-primary)] whitespace-nowrap tabular-nums">
            {leftPercent}
            {'\u00A0'}%
          </span>
        </div>

        <div className="flex min-w-0 items-baseline justify-end gap-x-1.5 text-right">
          <span className="inline-flex shrink-0 items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-0.5 text-[11px] font-bold text-[var(--ink-primary)] whitespace-nowrap tabular-nums">
            {rightPercent}
            {'\u00A0'}%
          </span>
          <span
            className={`min-w-0 break-words leading-snug ${
              isRightDominant
                ? 'font-bold text-[var(--ink-primary)]'
                : 'font-normal text-[var(--ink-secondary)]'
            }`}
          >
            {axis.rightPole.label}
          </span>
        </div>
      </div>

      {/* Bipolar percentage bar track */}
      <div
        aria-hidden="true"
        className="relative mt-2 flex h-7 w-full overflow-hidden border border-[var(--border-subtle)] bg-[var(--bg-subtle)]"
      >
        <div
          style={{ width: `${leftPercent}%` }}
          className={`flex h-full items-center justify-start overflow-hidden transition-[width] duration-300 ${leftSegmentClass}`}
        >
          {leftPercent >= MIN_INNER_LABEL_PERCENT ? (
            <span className="px-2.5 text-xs font-bold whitespace-nowrap tabular-nums">
              {leftPercent}
              {'\u00A0'}%
            </span>
          ) : null}
        </div>

        <div
          style={{ width: `${rightPercent}%` }}
          className={`flex h-full items-center justify-end overflow-hidden transition-[width] duration-300 ${rightSegmentClass}`}
        >
          {rightPercent >= MIN_INNER_LABEL_PERCENT ? (
            <span className="px-2.5 text-xs font-bold whitespace-nowrap tabular-nums">
              {rightPercent}
              {'\u00A0'}%
            </span>
          ) : null}
        </div>

        {/* Center 50 % reference hairline */}
        <span className="pointer-events-none absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-[var(--border-subtle)]" />
      </div>

      {margin !== undefined ? (
        <div aria-hidden="true" className="relative mt-1 h-2">
          <span
            data-testid={`axis-range-${axis.id}`}
            className="absolute top-0 h-1.5 border-x-2 border-b-2 border-[var(--ink-secondary)]"
            style={{
              left: `${Math.max(0, leftPercent - margin)}%`,
              right: `${Math.max(0, 100 - leftPercent - margin)}%`,
            }}
          />
        </div>
      ) : null}
    </div>
  );
}
