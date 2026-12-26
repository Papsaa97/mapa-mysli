import { useMemo } from 'react';
import { AXES } from '../../data/questions';
import type { AxisId, AxisScoreResult, MindMapReport } from '../../types/mindMap';
import { BipolarAxisBar } from './BipolarAxisBar';
import { RadarChart } from './RadarChart';

export interface VisualDashboardProps {
  report: MindMapReport;
}

export function VisualDashboard({ report }: VisualDashboardProps) {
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
        <p className="text-xs font-bold tracking-wider text-[var(--accent-primary)] uppercase">
          Vizuální přehled
        </p>
        <h2
          id="visual-dashboard-heading"
          className="font-display text-2xl text-[var(--ink-primary)] sm:text-3xl"
        >
          Rozložení všech osmi bipolárních os
        </h2>
        <p className="text-sm leading-relaxed text-[var(--ink-secondary)] sm:text-base">
          Radarový graf zachycuje celkový tvar vašeho profilu, zatímco bipolární
          lišty ukazují přesný poměr mezi oběma rovnocennými póly každé osy.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        <div className="min-w-0 lg:col-span-6">
          <RadarChart
            profileVector={report.scoring.profileVector}
            axesResults={report.scoring.axes}
          />
        </div>

        <div className="min-w-0 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-6 lg:col-span-6">
          <div className="mb-4">
            <h3 className="font-display text-xl text-[var(--ink-primary)]">
              Bipolární škály s přesnými procenty
            </h3>
            <p className="text-xs text-[var(--ink-secondary)]">
              Součet obou pólů na každé ose vždy odpovídá 100{'\u00A0'}%.
            </p>
          </div>

          <div className="space-y-3">
            {AXES.map((axis) => {
              const result = resultsById.get(axis.id);
              if (!result) {
                return null;
              }
              return (
                <BipolarAxisBar key={axis.id} axis={axis} result={result} />
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
