import { useMemo } from 'react';
import { AXES } from '../../data/questions';
import type { ReliabilitySummary } from '../../engine/reliability';
import type { AxisId, AxisScoreResult, MindMapReport } from '../../types/mindMap';
import { BipolarAxisBar } from './BipolarAxisBar';
import { RadarChart } from './RadarChart';

export interface VisualDashboardProps {
  report: MindMapReport;
  reliability: ReliabilitySummary;
}

export function VisualDashboard({ report, reliability }: VisualDashboardProps) {
  const resultsById = useMemo(() => {
    const map = new Map<AxisId, AxisScoreResult>();
    for (const axisResult of report.scoring.axes) {
      map.set(axisResult.axisId, axisResult);
    }
    return map;
  }, [report.scoring.axes]);

  return (
    <section
      id="sekce-prehled"
      aria-labelledby="visual-dashboard-heading"
      className="scroll-mt-24 space-y-6 sm:scroll-mt-36"
    >
      <div className="max-w-3xl space-y-1.5">
        <h2
          id="visual-dashboard-heading"
          className="font-display text-3xl text-[var(--ink-primary)] sm:text-4xl"
        >
          Kde na osách stojíte
        </h2>
        <p className="text-sm leading-relaxed text-[var(--ink-secondary)] sm:text-base">
          Čím dál od středu, tím vyhraněnější máte povahu. Tenká úsečka pod pruhem
          ukazuje rozpětí, ve kterém vaše skutečná poloha nejspíš leží.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        <div className="min-w-0 lg:col-span-7">
          <h3 className="sr-only">Osm os s procenty</h3>
          <div className="divide-y divide-[var(--border-subtle)]">
            {AXES.map((axis) => {
              const result = resultsById.get(axis.id);
              if (!result) {
                return null;
              }
              return (
                <BipolarAxisBar
                  key={axis.id}
                  axis={axis}
                  result={result}
                  margin={reliability.axes[axis.id].margin}
                />
              );
            })}
          </div>
        </div>
        <div className="min-w-0 lg:col-span-5">
          <RadarChart
            profileVector={report.scoring.profileVector}
            axesResults={report.scoring.axes}
          />
        </div>
      </div>
    </section>
  );
}
