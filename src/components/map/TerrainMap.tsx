import { useEffect, useMemo, useRef, useState } from 'react';
import { AXIS_MAP } from '../../data/questions';
import {
  MAP_HEIGHT,
  MAP_WIDTH,
  buildTerrain,
  findPeaks,
} from '../../engine/terrain';
import { AXIS_IDS, type AxisId, type AxisProfileVector } from '../../types/mindMap';
import { drawTerrain } from './drawTerrain';

export interface TerrainMapProps {
  vector: AxisProfileVector;
  label: string;
  selectedAxis?: AxisId | null;
  onSelectAxis?: (axisId: AxisId) => void;
  showTrail?: boolean;
  /** Při prvním zobrazení nechá krajinu vyrůst z roviny. */
  riseOnMount?: boolean;
  compact?: boolean;
  className?: string;
}

const ANIMATION_MS = 1300;
/** Na malé mapě se popíší jen nejvyšší vrcholy, víc by se překrývalo. */
const COMPACT_LABELS = 4;

const FLAT_VECTOR = Object.fromEntries(
  AXIS_IDS.map((axisId) => [axisId, 50]),
) as AxisProfileVector;

function prefersReducedMotion(): boolean {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return true;
  }
}

function currentTheme(): 'light' | 'dark' {
  return document.documentElement.classList.contains('dark') ? 'dark' : 'light';
}

function mixVectors(
  from: AxisProfileVector,
  to: AxisProfileVector,
  t: number,
): AxisProfileVector {
  const mixed = {} as AxisProfileVector;
  for (const axisId of AXIS_IDS) {
    mixed[axisId] = from[axisId] + (to[axisId] - from[axisId]) * t;
  }
  return mixed;
}

function horizontalShift(x: number): string {
  if (x < 17) return '-28%';
  if (x > 83) return '-72%';
  return '-50%';
}

export function TerrainMap({
  vector,
  label,
  selectedAxis = null,
  onSelectAxis,
  showTrail = true,
  riseOnMount = false,
  compact = false,
  className = '',
}: TerrainMapProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const shownRef = useRef<AxisProfileVector>(riseOnMount ? FLAT_VECTOR : vector);
  const [isMoving, setIsMoving] = useState(false);
  const peaks = useMemo(() => findPeaks(vector), [vector]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext?.('2d') ?? null;
    if (!canvas || !ctx) {
      return undefined;
    }

    let frame = 0;
    let printing = false;

    const paint = (shown: AxisProfileVector, fast: boolean) => {
      const cssWidth = canvas.clientWidth || 360;
      const ratio = Math.min(2.5, window.devicePixelRatio || 1);
      const width = Math.round(cssWidth * ratio);
      const height = Math.round((width * MAP_HEIGHT) / MAP_WIDTH);
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      shownRef.current = shown;
      drawTerrain(ctx, buildTerrain(shown), width, height, {
        theme: printing ? 'light' : currentTheme(),
        fast,
        showTrail: showTrail && !fast,
      });
    };

    const from = shownRef.current;
    const changed = AXIS_IDS.some((axisId) => from[axisId] !== vector[axisId]);
    if (changed && !prefersReducedMotion()) {
      const startedAt = performance.now();
      setIsMoving(true);
      const tick = (now: number) => {
        const t = Math.min(1, Math.max(0, (now - startedAt) / ANIMATION_MS));
        const eased = 1 - (1 - t) ** 3;
        if (t < 1) {
          paint(mixVectors(from, vector, eased), true);
          frame = requestAnimationFrame(tick);
        } else {
          paint(vector, false);
          setIsMoving(false);
        }
      };
      frame = requestAnimationFrame(tick);
    } else {
      paint(vector, false);
      setIsMoving(false);
    }

    const repaint = () => {
      cancelAnimationFrame(frame);
      paint(vector, false);
      setIsMoving(false);
    };
    const themeObserver = new MutationObserver(repaint);
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    });
    let lastWidth = canvas.clientWidth;
    const sizeObserver =
      typeof ResizeObserver === 'function'
        ? new ResizeObserver(() => {
            if (!printing && canvas.clientWidth !== lastWidth) {
              lastWidth = canvas.clientWidth;
              repaint();
            }
          })
        : null;
    sizeObserver?.observe(canvas);
    const beforePrint = () => {
      printing = true;
      repaint();
    };
    const afterPrint = () => {
      printing = false;
      repaint();
    };
    window.addEventListener('beforeprint', beforePrint);
    window.addEventListener('afterprint', afterPrint);

    return () => {
      cancelAnimationFrame(frame);
      themeObserver.disconnect();
      sizeObserver?.disconnect();
      window.removeEventListener('beforeprint', beforePrint);
      window.removeEventListener('afterprint', afterPrint);
    };
  }, [showTrail, vector]);

  return (
    <div
      data-testid="terrain-map"
      role="group"
      aria-label={label}
      className={`map-sheet relative overflow-hidden ${className}`}
      style={{ aspectRatio: `${MAP_WIDTH} / ${MAP_HEIGHT}` }}
    >
      <canvas ref={canvasRef} aria-hidden="true" className="block h-full w-full" />
      <div
        className={`absolute inset-0 transition-opacity duration-300 ${isMoving ? 'opacity-0' : 'opacity-100'}`}
      >
        {peaks.map((peak, index) => {
          const isSelected = peak.axisId === selectedAxis;
          const showText = !compact || index < COMPACT_LABELS;
          const content = (
            <>
              <span aria-hidden="true" className="map-peak-mark" />
              {showText ? (
                <>
                  <span className="map-peak-name">{peak.name}</span>
                  <span className="map-peak-height tabular-nums">{peak.percent}</span>
                </>
              ) : null}
            </>
          );
          const style = {
            left: `${(peak.x / MAP_WIDTH) * 100}%`,
            top: `${(peak.y / MAP_HEIGHT) * 100}%`,
            transform: `translate(${horizontalShift(peak.x)}, -9px)`,
          };
          const classes = `map-peak ${compact ? 'map-peak-compact' : ''} ${horizontalShift(peak.x) === '-28%' ? 'map-peak-left' : horizontalShift(peak.x) === '-72%' ? 'map-peak-right' : ''}`;
          return onSelectAxis ? (
            <button
              key={peak.key}
              type="button"
              data-testid={`terrain-peak-${peak.axisId}`}
              aria-pressed={isSelected}
              aria-label={`${peak.name}, ${peak.percent}\u00A0%. Osa ${AXIS_MAP[peak.axisId].name}`}
              onClick={() => onSelectAxis(peak.axisId)}
              className={classes}
              style={style}
            >
              {content}
            </button>
          ) : (
            <span key={peak.key} className={classes} style={style}>
              {content}
            </span>
          );
        })}
      </div>
    </div>
  );
}
