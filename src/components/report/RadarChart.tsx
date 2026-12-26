import { useMemo, useRef, useState } from 'react';
import { AXES, AXIS_MAP } from '../../data/questions';
import { BAND_LABELS, classifyBand } from '../../engine/scoring';
import {
  AXIS_IDS,
  type AxisId,
  type AxisProfileVector,
  type AxisScoreResult,
  type BandLevel,
} from '../../types/mindMap';

export interface RadarChartProps {
  profileVector: AxisProfileVector;
  axesResults?: readonly AxisScoreResult[];
  baselineVector?: AxisProfileVector;
  primaryLabel?: string;
  baselineLabel?: string;
  testId?: string;
}

interface RadarLabelSpec {
  x: number;
  y: number;
  textAnchor: 'start' | 'middle' | 'end';
  lines: readonly [string, string];
}

const CX = 240;
const CY = 200;
const RADIUS = 122;
const GRID_LEVELS = [25, 50, 75, 100] as const;

const RADAR_LABEL_SPECS: Readonly<Record<AxisId, RadarLabelSpec>> = {
  honesty: {
    x: 240,
    y: 40,
    textAnchor: 'middle',
    lines: ['Poctivost', 'a pokora'],
  },
  emotionality: {
    x: 338,
    y: 102,
    textAnchor: 'start',
    lines: ['Emoční', 'reaktivita'],
  },
  extraversion: {
    x: 378,
    y: 196,
    textAnchor: 'start',
    lines: ['Extraverze', 'a energie'],
  },
  agreeableness: {
    x: 338,
    y: 294,
    textAnchor: 'start',
    lines: ['Přívětivost', 'v konfliktu'],
  },
  conscientiousness: {
    x: 240,
    y: 354,
    textAnchor: 'middle',
    lines: ['Svědomitost', 'a řád'],
  },
  openness: {
    x: 142,
    y: 294,
    textAnchor: 'end',
    lines: ['Otevřenost', 'a zvídavost'],
  },
  cognitiveStyle: {
    x: 102,
    y: 196,
    textAnchor: 'end',
    lines: ['Kognitivní', 'styl'],
  },
  riskAppetite: {
    x: 142,
    y: 102,
    textAnchor: 'end',
    lines: ['Tempo a vztah', 'k riziku'],
  },
};

function clampScore(value: number): number {
  if (!Number.isFinite(value)) {
    return 50;
  }
  return Math.max(0, Math.min(100, Math.round(value)));
}

function getPoint(index: number, valuePercent: number): { x: number; y: number } {
  const angle = -Math.PI / 2 + index * (Math.PI / 4);
  const r = (clampScore(valuePercent) / 100) * RADIUS;
  return {
    x: Number((CX + r * Math.cos(angle)).toFixed(2)),
    y: Number((CY + r * Math.sin(angle)).toFixed(2)),
  };
}

function buildPolygonPoints(values: readonly number[]): string {
  return values
    .map((value, index) => {
      const point = getPoint(index, value);
      return `${point.x},${point.y}`;
    })
    .join(' ');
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

function bandBadgeClass(band: BandLevel): string {
  if (band === 'high') {
    return 'bg-[var(--accent-soft)] text-[var(--accent-primary)]';
  }
  if (band === 'low') {
    return 'bg-[var(--accent-warm-soft)] text-[var(--accent-warm)]';
  }
  return 'border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--ink-primary)]';
}

export function RadarChart({
  profileVector,
  axesResults,
  baselineVector,
  primaryLabel = 'Aktuální výsledek',
  baselineLabel = 'Výchozí výsledek',
  testId = 'radar-chart',
}: RadarChartProps) {
  const [activeAxisId, setActiveAxisId] = useState<AxisId>('honesty');
  const [focusedAxisId, setFocusedAxisId] = useState<AxisId | null>(null);
  const vertexRefs = useRef<Partial<Record<AxisId, SVGGElement | null>>>({});
  const pointerFocusAxisRef = useRef<AxisId | null>(null);

  const resultsById = useMemo(() => {
    const map = new Map<AxisId, AxisScoreResult>();
    if (axesResults) {
      for (const item of axesResults) {
        map.set(item.axisId, item);
      }
    }
    return map;
  }, [axesResults]);

  const primaryScores = useMemo(
    () => AXIS_IDS.map((axisId) => clampScore(profileVector[axisId])),
    [profileVector],
  );

  const baselineScores = useMemo(
    () =>
      baselineVector
        ? AXIS_IDS.map((axisId) => clampScore(baselineVector[axisId]))
        : null,
    [baselineVector],
  );

  const primaryPolygon = useMemo(
    () => buildPolygonPoints(primaryScores),
    [primaryScores],
  );

  const baselinePolygon = useMemo(
    () => (baselineScores ? buildPolygonPoints(baselineScores) : null),
    [baselineScores],
  );

  const activeAxis = AXIS_MAP[activeAxisId];
  const activeResult = resultsById.get(activeAxisId);
  const activeScore = activeResult
    ? clampScore(activeResult.score)
    : clampScore(profileVector[activeAxisId]);
  const activeBand: BandLevel = activeResult
    ? activeResult.band
    : classifyBand(activeScore);
  const activeBandLabel = activeResult
    ? activeResult.bandLabel
    : BAND_LABELS[activeBand];
  const activeLeftPercent = activeResult
    ? activeResult.leftPercent
    : activeAxis.highScorePole === 'left'
      ? activeScore
      : 100 - activeScore;
  const activeRightPercent = activeResult
    ? activeResult.rightPercent
    : 100 - activeLeftPercent;

  const activeTendency =
    activeBand === 'balanced'
      ? 'Vyvážený střed mezi oběma póly'
      : activeLeftPercent > activeRightPercent
        ? `${activeAxis.leftPole.label} (${activeLeftPercent}\u00A0%)`
        : `${activeAxis.rightPole.label} (${activeRightPercent}\u00A0%)`;

  const activeBaselineScore = baselineVector
    ? clampScore(baselineVector[activeAxisId])
    : null;
  const activeDelta =
    activeBaselineScore !== null ? activeScore - activeBaselineScore : null;

  const focusAxisByOffset = (currentIndex: number, offset: number) => {
    const nextIndex = (currentIndex + offset + AXIS_IDS.length) % AXIS_IDS.length;
    const nextAxisId = AXIS_IDS[nextIndex];
    if (nextAxisId) {
      pointerFocusAxisRef.current = null;
      setActiveAxisId(nextAxisId);
      vertexRefs.current[nextAxisId]?.focus();
    }
  };

  return (
    <div
      data-testid={testId}
      role="group"
      aria-label="Radarový graf osmi osobnostních os"
      className="print-avoid-break flex min-w-0 flex-col gap-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h3 className="font-display text-xl text-[var(--ink-primary)]">
            Radarový přehled osmi os
          </h3>
          <p className="text-xs text-[var(--ink-secondary)]">
            Najetím, klepnutím nebo klávesnicí zobrazíte detail vybrané osy.
          </p>
        </div>
      </div>

      <div className="w-full overflow-hidden">
        <svg
          viewBox="0 0 480 400"
          overflow="hidden"
          aria-label="Radarový graf osmi osobnostních os"
          className="mx-auto block h-auto w-full max-w-[520px] select-none"
        >
          {/* Concentric octagonal reference grid */}
          {GRID_LEVELS.map((level) => {
            const ringPoints = buildPolygonPoints(AXIS_IDS.map(() => level));
            return (
              <polygon
                key={level}
                points={ringPoints}
                fill="none"
                stroke="var(--border-subtle)"
                strokeWidth={level === 50 ? 1.4 : 1}
                strokeDasharray={level === 50 ? '4 3' : undefined}
              />
            );
          })}

          {/* Radial spokes */}
          {AXIS_IDS.map((axisId, index) => {
            const outer = getPoint(index, 100);
            const isSelected = axisId === activeAxisId;
            return (
              <line
                key={axisId}
                x1={CX}
                y1={CY}
                x2={outer.x}
                y2={outer.y}
                stroke={
                  isSelected ? 'var(--accent-primary)' : 'var(--border-subtle)'
                }
                strokeWidth={isSelected ? 1.5 : 1}
                strokeOpacity={isSelected ? 0.55 : 1}
              />
            );
          })}

          {/* Subtle numeric scale ticks along vertical spoke */}
          {GRID_LEVELS.map((level) => {
            const tickY = Number((CY - (level / 100) * RADIUS + 3).toFixed(2));
            return (
              <text
                key={`tick-${level}`}
                x={CX + 6}
                y={tickY}
                fill="var(--ink-secondary)"
                fontSize={9.5}
                fontWeight={700}
                textAnchor="start"
                aria-hidden="true"
              >
                {level}
              </text>
            );
          })}

          {/* Optional baseline comparison polygon (underneath primary) */}
          {baselinePolygon && baselineScores ? (
            <g aria-hidden="true">
              <polygon
                points={baselinePolygon}
                fill="var(--accent-warm)"
                fillOpacity={0.14}
                stroke="var(--accent-warm)"
                strokeWidth={2}
                strokeDasharray="6 4"
                strokeLinejoin="round"
              />
              {baselineScores.map((score, index) => {
                const pt = getPoint(index, score);
                return (
                  <circle
                    key={`baseline-dot-${AXIS_IDS[index]}`}
                    cx={pt.x}
                    cy={pt.y}
                    r={4}
                    fill="var(--bg-surface)"
                    stroke="var(--accent-warm)"
                    strokeWidth={2}
                  />
                );
              })}
            </g>
          ) : null}

          {/* Primary profile polygon */}
          <polygon
            points={primaryPolygon}
            fill="var(--accent-primary)"
            fillOpacity={0.2}
            stroke="var(--accent-primary)"
            strokeWidth={2.5}
            strokeLinejoin="round"
          />

          {/* 8 axis labels with manual 2-line Czech tspan wrapping */}
          {AXES.map((axis) => {
            const spec = RADAR_LABEL_SPECS[axis.id];
            const isSelected = axis.id === activeAxisId;
            return (
              <text
                key={`label-${axis.id}`}
                x={spec.x}
                y={spec.y}
                textAnchor={spec.textAnchor}
                fill={
                  isSelected ? 'var(--accent-primary)' : 'var(--ink-primary)'
                }
                fontSize={12.5}
                fontWeight={isSelected ? 700 : 600}
                onMouseEnter={() => setActiveAxisId(axis.id)}
                onClick={() => setActiveAxisId(axis.id)}
                className="cursor-pointer"
                aria-hidden="true"
              >
                <tspan x={spec.x} dy="0">
                  {spec.lines[0]}
                </tspan>
                <tspan x={spec.x} dy="15">
                  {spec.lines[1]}
                </tspan>
              </text>
            );
          })}

          {/* Interactive focusable vertices */}
          {AXES.map((axis, index) => {
            const score = primaryScores[index] ?? 50;
            const pt = getPoint(index, score);
            const isActive = axis.id === activeAxisId;
            const axisBand = BAND_LABELS[classifyBand(score)];
            const vertexAriaLabel = `${axis.name}: ${score}\u00A0%, pásmo ${axisBand}`;

            return (
              <g
                key={`vertex-${axis.id}`}
                ref={(el) => {
                  vertexRefs.current[axis.id] = el;
                }}
                data-testid={`radar-vertex-${axis.id}`}
                role="button"
                tabIndex={0}
                aria-pressed={isActive}
                aria-label={vertexAriaLabel}
                transform={`translate(${pt.x}, ${pt.y})`}
                onMouseEnter={() => setActiveAxisId(axis.id)}
                onPointerDown={() => {
                  pointerFocusAxisRef.current = axis.id;
                  setFocusedAxisId(null);
                }}
                onFocus={() => {
                  setActiveAxisId(axis.id);
                  const isPointerFocus =
                    pointerFocusAxisRef.current === axis.id;
                  pointerFocusAxisRef.current = null;
                  setFocusedAxisId(isPointerFocus ? null : axis.id);
                }}
                onBlur={() => {
                  if (pointerFocusAxisRef.current === axis.id) {
                    pointerFocusAxisRef.current = null;
                  }
                  setFocusedAxisId((prev) => (prev === axis.id ? null : prev));
                }}
                onClick={() => {
                  if (pointerFocusAxisRef.current === axis.id) {
                    pointerFocusAxisRef.current = null;
                  }
                  setActiveAxisId(axis.id);
                }}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    setActiveAxisId(axis.id);
                  } else if (
                    event.key === 'ArrowRight' ||
                    event.key === 'ArrowDown'
                  ) {
                    event.preventDefault();
                    focusAxisByOffset(index, 1);
                  } else if (
                    event.key === 'ArrowLeft' ||
                    event.key === 'ArrowUp'
                  ) {
                    event.preventDefault();
                    focusAxisByOffset(index, -1);
                  }
                }}
                className="cursor-pointer focus:outline-none"
              >
                {/* Generous hit target for touch and pointer interaction */}
                <circle r={18} fill="transparent" />
                {isActive ? (
                  <circle
                    r={11}
                    fill="var(--accent-primary)"
                    fillOpacity={0.22}
                    stroke="var(--accent-primary)"
                    strokeWidth={1.5}
                  />
                ) : null}
                <circle
                  r={isActive ? 7 : 5}
                  fill="var(--accent-primary)"
                  stroke="var(--bg-surface)"
                  strokeWidth={2}
                />
              </g>
            );
          })}

          {/* Explicit high-contrast SVG keyboard focus ring */}
          {focusedAxisId !== null
            ? (() => {
                const focusedIndex = AXIS_IDS.indexOf(focusedAxisId);
                if (focusedIndex < 0) {
                  return null;
                }
                const pt = getPoint(
                  focusedIndex,
                  primaryScores[focusedIndex] ?? 50,
                );
                return (
                  <circle
                    data-focus-ring="true"
                    cx={pt.x}
                    cy={pt.y}
                    r={14}
                    fill="none"
                    stroke="var(--ink-primary)"
                    strokeWidth={2}
                    strokeDasharray="3 2"
                    pointerEvents="none"
                  />
                );
              })()
            : null}
        </svg>
      </div>

      {/* Dual-profile legend when comparing two results */}
      {baselineVector ? (
        <div
          aria-label="Legenda porovnání profilů"
          className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 border-t border-[var(--border-subtle)] pt-3 text-xs font-bold text-[var(--ink-secondary)]"
        >
          <span className="inline-flex items-center gap-2 text-[var(--ink-primary)]">
            <span
              aria-hidden="true"
              className="inline-block h-0.5 w-6 rounded-full bg-[var(--accent-primary)]"
            />
            <span>{primaryLabel}</span>
          </span>
          <span className="inline-flex items-center gap-2 text-[var(--ink-primary)]">
            <span
              aria-hidden="true"
              className="inline-block h-0 w-6 border-t-2 border-dashed border-[var(--accent-warm)]"
            />
            <span>{baselineLabel}</span>
          </span>
        </div>
      ) : null}

      {/* Accessible live readout for currently selected axis */}
      <div
        data-testid="radar-readout"
        aria-live="polite"
        className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/80 p-3.5 sm:p-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs font-bold tracking-wider text-[var(--ink-secondary)] uppercase">
              Vybraná osa
            </p>
            <p className="font-display text-lg text-[var(--ink-primary)] break-words">
              {activeAxis.name}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${bandBadgeClass(activeBand)}`}
            >
              {activeBandLabel}
            </span>
            <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-0.5 text-sm font-bold text-[var(--ink-primary)] tabular-nums">
              {activeScore}
              {'\u00A0'}%
            </span>
          </div>
        </div>

        <p className="mt-2 text-xs leading-relaxed text-[var(--ink-secondary)] sm:text-sm">
          <span className="font-bold text-[var(--ink-primary)]">
            Převládající směr:{' '}
          </span>
          <span>{activeTendency}</span>
        </p>

        <p className="mt-1 text-xs text-[var(--ink-secondary)] tabular-nums">
          {activeAxis.leftPole.label} ({activeLeftPercent}
          {'\u00A0'}%) ↔ {activeAxis.rightPole.label} ({activeRightPercent}
          {'\u00A0'}%)
        </p>

        {activeBaselineScore !== null && activeDelta !== null ? (
          <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-[var(--border-subtle)] pt-2.5 text-xs tabular-nums">
            <span className="text-[var(--ink-secondary)]">
              Výchozí:{' '}
              <strong className="text-[var(--ink-primary)]">
                {activeBaselineScore}
                {'\u00A0'}%
              </strong>
            </span>
            <span className="text-[var(--ink-secondary)]">
              Aktuální:{' '}
              <strong className="text-[var(--ink-primary)]">
                {activeScore}
                {'\u00A0'}%
              </strong>
            </span>
            <span className="text-[var(--ink-secondary)]">
              Posun:{' '}
              <strong
                className={
                  activeDelta > 0
                    ? 'text-[var(--accent-primary)]'
                    : activeDelta < 0
                      ? 'text-[var(--accent-warm)]'
                      : 'text-[var(--ink-primary)]'
                }
              >
                {formatSignedDelta(activeDelta)}
              </strong>
            </span>
          </div>
        ) : null}
      </div>
    </div>
  );
}
