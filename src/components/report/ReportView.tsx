import { ArrowUp } from 'lucide-react';
import type { MindMapReport } from '../../types/mindMap';
import { ArchetypeHero } from './ArchetypeHero';
import { AudioReportPlayer } from './AudioReportPlayer';
import { AxisDeepDiveList } from './AxisDeepDiveList';
import { ContrastsSection } from './ContrastsSection';
import { ExportToolbar } from './ExportToolbar';
import { PrioritiesChallenges } from './PrioritiesChallenges';
import { VisualDashboard } from './VisualDashboard';

export interface ReportViewProps {
  report: MindMapReport;
  onNewTest: () => void;
}

const REPORT_NAV_ITEMS = [
  { href: '#sekce-archetyp', label: 'Archetyp' },
  { href: '#sekce-prehled', label: 'Přehled os' },
  { href: '#sekce-audio', label: 'Audio report' },
  { href: '#sekce-kontrasty', label: 'Kontrasty' },
  { href: '#sekce-priority', label: 'Priority a výzvy' },
  { href: '#sekce-rozbor', label: 'Rozbor os' },
  { href: '#sekce-export', label: 'Export' },
] as const;

export function ReportView({ report, onNewTest }: ReportViewProps) {
  const handleBackToTop = () => {
    if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
      try {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } catch {
        try {
          window.scrollTo(0, 0);
        } catch {
          // Ignore unsupported scrollTo calls in restricted environments.
        }
      }
    }
  };

  return (
    <article
      data-testid="report-view"
      aria-label="Výsledný profil osobnosti"
      className="mx-auto w-full max-w-5xl space-y-10 px-4 py-8 sm:space-y-12 sm:px-6 sm:py-12"
    >
      <nav
        aria-label="Navigace v reportu"
        className="no-print z-20 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/95 p-2.5 backdrop-blur-sm md:sticky md:top-[69px]"
      >
        <ul className="flex flex-wrap items-center gap-1.5">
          {REPORT_NAV_ITEMS.map((item) => (
            <li key={item.href}>
              <a
                href={item.href}
                className="inline-flex min-h-9 items-center rounded-lg px-3 py-1.5 text-xs font-bold text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)] sm:text-sm"
              >
                {item.label}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <ExportToolbar report={report} onNewTest={onNewTest} />

      <ArchetypeHero report={report} />

      <VisualDashboard report={report} />

      <AudioReportPlayer report={report} />

      <ContrastsSection contrasts={report.synthesis.contrasts} />

      <PrioritiesChallenges
        strengths={report.synthesis.strengths}
        challenges={report.synthesis.challenges}
      />

      <AxisDeepDiveList report={report} />

      <div className="no-print flex justify-end pt-2">
        <button
          type="button"
          onClick={handleBackToTop}
          className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2 text-sm font-bold text-[var(--ink-primary)] transition-colors hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)]"
        >
          <ArrowUp className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Zpět nahoru</span>
        </button>
      </div>
    </article>
  );
}
