import { useMemo } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  GitCompareArrows,
  Minus,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { AXIS_MAP } from '../../data/questions';
import type { AxisDefinition, MindMapReport } from '../../types/mindMap';
import { compareReports } from '../../utils/export';
import { RadarChart } from '../report/RadarChart';

export interface CompareViewProps {
  current: MindMapReport;
  baseline: MindMapReport;
  onBack: () => void;
  onOpenReport?: (report: MindMapReport) => void;
}

function formatCzechDate(iso: string): string {
  if (!iso) {
    return 'neuvedeno';
  }
  const parsed = new Date(iso);
  if (!Number.isFinite(parsed.getTime())) {
    return 'neuvedeno';
  }
  try {
    return new Intl.DateTimeFormat('cs-CZ', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(parsed);
  } catch {
    return 'neuvedeno';
  }
}

function formatShortCzechDate(iso: string): string {
  if (!iso) {
    return 'neuvedeno';
  }
  const parsed = new Date(iso);
  if (!Number.isFinite(parsed.getTime())) {
    return 'neuvedeno';
  }
  try {
    return new Intl.DateTimeFormat('cs-CZ', {
      dateStyle: 'short',
    }).format(parsed);
  } catch {
    return 'neuvedeno';
  }
}

function formatSignedDelta(delta: number): string {
  if (delta > 0) {
    return `+${delta}\u00A0%`;
  }
  if (delta < 0) {
    return `-${Math.abs(delta)}\u00A0%`;
  }
  return `0\u00A0%`;
}

function getDirectionalShiftHint(axis: AxisDefinition, delta: number): string {
  if (delta === 0) {
    return 'Beze změny';
  }
  const shiftedPole =
    delta > 0
      ? axis.highScorePole === 'left'
        ? axis.leftPole.label
        : axis.rightPole.label
      : axis.highScorePole === 'left'
        ? axis.rightPole.label
        : axis.leftPole.label;
  return `Posun k pólu „${shiftedPole}“`;
}

function modeLabel(mode: MindMapReport['mode']): string {
  return mode === 'quick'
    ? 'Rychlý profil (32\u00A0otázek)'
    : 'Hloubkový profil (64\u00A0otázek)';
}

export function CompareView({
  current,
  baseline,
  onBack,
  onOpenReport,
}: CompareViewProps) {
  const comparison = useMemo(
    () => compareReports(current, baseline),
    [current, baseline],
  );

  const currentDateFull = formatCzechDate(comparison.currentDateIso);
  const baselineDateFull = formatCzechDate(comparison.baselineDateIso);
  const currentDateShort = formatShortCzechDate(comparison.currentDateIso);
  const baselineDateShort = formatShortCzechDate(comparison.baselineDateIso);

  return (
    <section
      data-testid="compare-view"
      aria-labelledby="compare-view-heading"
      className="mx-auto w-full max-w-5xl space-y-8 px-4 py-8 sm:space-y-10 sm:px-6 sm:py-12"
    >
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          data-testid="compare-back-btn"
          onClick={onBack}
          className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2 text-sm font-bold text-[var(--ink-primary)] transition-colors hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)]"
        >
          <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Zpět na úvod</span>
        </button>
      </div>

      {/* Archetype shift summary card */}
      <div className="print-avoid-break rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-8">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-soft)] px-3 py-1 text-xs font-bold text-[var(--accent-primary)]">
            <GitCompareArrows
              className="h-3.5 w-3.5 shrink-0"
              aria-hidden="true"
            />
            <span>Srovnání v čase</span>
          </span>

          <span
            className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-bold ${
              comparison.archetypeChanged
                ? 'bg-[var(--accent-warm-soft)] text-[var(--accent-warm)]'
                : 'border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--ink-primary)]'
            }`}
          >
            {comparison.archetypeChanged
              ? 'Posun archetypu'
              : 'Stabilní archetyp'}
          </span>
        </div>

        <h1
          id="compare-view-heading"
          className="mt-4 font-display text-3xl leading-[1.15] text-[var(--ink-primary)] sm:text-4xl"
        >
          Porovnání dvou výsledků
        </h1>

        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="min-w-0 rounded-xl border border-[var(--accent-warm)]/40 bg-[var(--bg-canvas)]/75 p-4">
            <p className="text-xs font-bold tracking-wider text-[var(--accent-warm)] uppercase">
              Výchozí výsledek
            </p>
            <h2 className="mt-1 font-display text-xl text-[var(--ink-primary)] break-words">
              {comparison.baselineArchetypeName}
            </h2>
            <p className="mt-1 text-xs text-[var(--ink-secondary)] tabular-nums">
              {baselineDateFull} · {modeLabel(baseline.mode)}
            </p>
            {onOpenReport ? (
              <button
                type="button"
                onClick={() => onOpenReport(baseline)}
                className="no-print mt-3 inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-bold text-[var(--ink-primary)] transition-colors hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)]"
              >
                <span>Otevřít celý report</span>
                <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              </button>
            ) : null}
          </div>

          <div className="min-w-0 rounded-xl border border-[var(--accent-primary)]/45 bg-[var(--bg-canvas)]/75 p-4">
            <p className="text-xs font-bold tracking-wider text-[var(--accent-primary)] uppercase">
              Aktuální výsledek
            </p>
            <h2 className="mt-1 font-display text-xl text-[var(--ink-primary)] break-words">
              {comparison.currentArchetypeName}
            </h2>
            <p className="mt-1 text-xs text-[var(--ink-secondary)] tabular-nums">
              {currentDateFull} · {modeLabel(current.mode)}
            </p>
            {onOpenReport ? (
              <button
                type="button"
                onClick={() => onOpenReport(current)}
                className="no-print mt-3 inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-bold text-[var(--ink-primary)] transition-colors hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)]"
              >
                <span>Otevřít celý report</span>
                <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              </button>
            ) : null}
          </div>
        </div>

        {/* Largest shifts summary */}
        <div className="mt-5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/65 p-4">
          <p className="text-xs font-bold tracking-wider text-[var(--ink-secondary)] uppercase">
            Nejvýraznější posuny mezi měřeními
          </p>

          {comparison.largestShifts.length === 0 ? (
            <p className="mt-2 text-sm text-[var(--ink-primary)]">
              Oba výsledky mají shodné skóre na všech osách.
            </p>
          ) : (
            <ul className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {comparison.largestShifts.map((shift) => {
                const axis = AXIS_MAP[shift.axisId];
                return (
                  <li
                    key={shift.axisId}
                    className="min-w-0 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="min-w-0 text-xs font-bold text-[var(--ink-primary)] break-words">
                        {axis.name}
                      </span>
                      <span
                        className={`shrink-0 text-xs font-bold tabular-nums ${
                          shift.delta > 0
                            ? 'text-[var(--accent-primary)]'
                            : 'text-[var(--accent-warm)]'
                        }`}
                      >
                        {formatSignedDelta(shift.delta)}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[var(--ink-secondary)] break-words">
                      {getDirectionalShiftHint(axis, shift.delta)}
                    </p>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      {/* Dual-overlay SVG radar chart */}
      <RadarChart
        profileVector={current.scoring.profileVector}
        axesResults={current.scoring.axes}
        baselineVector={baseline.scoring.profileVector}
        primaryLabel={`Aktuální (${currentDateShort})`}
        baselineLabel={`Výchozí (${baselineDateShort})`}
        testId="compare-radar-chart"
      />

      {/* Responsive 8-axis delta list (390px-safe, no wide HTML table) */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-7">
        <div className="space-y-1">
          <p className="text-xs font-bold tracking-wider text-[var(--accent-primary)] uppercase">
            Přehled změn po osách
          </p>
          <h2 className="font-display text-2xl text-[var(--ink-primary)]">
            Rozdíly na všech osmi osách
          </h2>
          <p className="text-xs text-[var(--ink-secondary)] sm:text-sm">
            Kladný posun (+) znamená vyšší skóre na měřeném konstruktu v
            aktuálním profilu oproti výchozímu měření.
          </p>
        </div>

        {/* Column headers visible on sm+ */}
        <div
          aria-hidden="true"
          className="mt-5 hidden border-b border-[var(--border-subtle)] pb-2.5 text-xs font-bold tracking-wider text-[var(--ink-secondary)] uppercase sm:grid sm:grid-cols-[minmax(0,1.7fr)_repeat(3,minmax(0,0.75fr))] sm:gap-3"
        >
          <span>Osa</span>
          <span className="text-right">Výchozí</span>
          <span className="text-right">Aktuální</span>
          <span className="text-right">Posun</span>
        </div>

        <ul className="mt-3 space-y-2.5">
          {comparison.axisDeltas.map((deltaItem) => {
            const axis = AXIS_MAP[deltaItem.axisId];
            const shiftHint = getDirectionalShiftHint(axis, deltaItem.delta);
            const isPositive = deltaItem.delta > 0;
            const isNegative = deltaItem.delta < 0;

            return (
              <li
                key={deltaItem.axisId}
                data-testid={`compare-delta-row-${deltaItem.axisId}`}
                className="print-avoid-break min-w-0 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 p-3.5 sm:grid sm:grid-cols-[minmax(0,1.7fr)_repeat(3,minmax(0,0.75fr))] sm:items-center sm:gap-3 sm:px-4 sm:py-3"
              >
                <div className="flex items-start justify-between gap-2 sm:block">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[var(--ink-primary)] break-words">
                      {axis.name}
                    </p>
                    <p className="mt-0.5 text-xs text-[var(--ink-secondary)] break-words">
                      {shiftHint}
                    </p>
                  </div>

                  {/* Mobile inline delta pill */}
                  <span
                    className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold whitespace-nowrap tabular-nums sm:hidden ${
                      isPositive
                        ? 'bg-[var(--accent-soft)] text-[var(--accent-primary)]'
                        : isNegative
                          ? 'bg-[var(--accent-warm-soft)] text-[var(--accent-warm)]'
                          : 'border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--ink-secondary)]'
                    }`}
                  >
                    {isPositive ? (
                      <TrendingUp className="h-3 w-3 shrink-0" aria-hidden="true" />
                    ) : isNegative ? (
                      <TrendingDown className="h-3 w-3 shrink-0" aria-hidden="true" />
                    ) : (
                      <Minus className="h-3 w-3 shrink-0" aria-hidden="true" />
                    )}
                    <span>{formatSignedDelta(deltaItem.delta)}</span>
                  </span>
                </div>

                {/* Mobile secondary row: baseline -> current */}
                <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-[var(--border-subtle)] pt-2 text-xs text-[var(--ink-secondary)] tabular-nums sm:hidden">
                  <span>
                    Výchozí:{' '}
                    <strong className="text-[var(--ink-primary)]">
                      {deltaItem.baselineScore}
                      {'\u00A0'}%
                    </strong>
                  </span>
                  <span aria-hidden="true">→</span>
                  <span>
                    Aktuální:{' '}
                    <strong className="text-[var(--ink-primary)]">
                      {deltaItem.currentScore}
                      {'\u00A0'}%
                    </strong>
                  </span>
                </div>

                {/* Desktop numeric columns */}
                <span className="hidden text-right text-sm font-bold text-[var(--ink-secondary)] tabular-nums sm:block">
                  {deltaItem.baselineScore}
                  {'\u00A0'}%
                </span>

                <span className="hidden text-right text-sm font-bold text-[var(--ink-primary)] tabular-nums sm:block">
                  {deltaItem.currentScore}
                  {'\u00A0'}%
                </span>

                <div className="hidden justify-end sm:flex">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold whitespace-nowrap tabular-nums ${
                      isPositive
                        ? 'bg-[var(--accent-soft)] text-[var(--accent-primary)]'
                        : isNegative
                          ? 'bg-[var(--accent-warm-soft)] text-[var(--accent-warm)]'
                          : 'border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--ink-secondary)]'
                    }`}
                  >
                    {isPositive ? (
                      <TrendingUp className="h-3 w-3 shrink-0" aria-hidden="true" />
                    ) : isNegative ? (
                      <TrendingDown className="h-3 w-3 shrink-0" aria-hidden="true" />
                    ) : (
                      <Minus className="h-3 w-3 shrink-0" aria-hidden="true" />
                    )}
                    <span>{formatSignedDelta(deltaItem.delta)}</span>
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
