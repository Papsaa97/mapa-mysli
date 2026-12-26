import { useMemo } from 'react';
import { ArrowUp } from 'lucide-react';
import { summarizeReliability } from '../../engine/reliability';
import type { MindMapReport } from '../../types/mindMap';
import type { SharedProfile } from '../../utils/share';
import { FriendBanner } from '../pair/FriendBanner';
import { SharePanel } from '../pair/SharePanel';
import { ArchetypeHero } from './ArchetypeHero';
import { AudioReportPlayer } from './AudioReportPlayer';
import { AxisDeepDiveList } from './AxisDeepDiveList';
import { ContrastsSection } from './ContrastsSection';
import { ExportToolbar } from './ExportToolbar';
import { PortraitSection } from './PortraitSection';
import { PrioritiesChallenges } from './PrioritiesChallenges';
import { ReliabilitySection } from './ReliabilitySection';
import { VisualDashboard } from './VisualDashboard';

export interface ReportViewProps {
  report: MindMapReport;
  onNewTest: () => void;
  friend?: SharedProfile | null;
  onOpenFriend?: () => void;
}

const REPORT_NAV_ITEMS = [
  { href: '#sekce-archetyp', label: 'Mapa' },
  { href: '#sekce-portret', label: 'Portrét' },
  { href: '#sekce-prehled', label: 'Osy' },
  { href: '#sekce-kontrasty', label: 'Kontrasty' },
  { href: '#sekce-priority', label: 'Silné stránky a výzvy' },
  { href: '#sekce-rozbor', label: 'Rozbor' },
  { href: '#sekce-audio', label: 'Poslech' },
  { href: '#sekce-spolehlivost', label: 'Spolehlivost' },
  { href: '#sekce-export', label: 'Uložení' },
] as const;

export function ReportView({
  report,
  onNewTest,
  friend = null,
  onOpenFriend,
}: ReportViewProps) {
  const reliability = useMemo(() => summarizeReliability(report), [report]);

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
      className="mx-auto w-full max-w-5xl space-y-12 px-4 py-6 sm:space-y-16 sm:px-6 sm:py-10"
    >
      {friend && onOpenFriend && !report.isDemo ? (
        <FriendBanner friend={friend} onOpen={onOpenFriend} canCompare />
      ) : null}

      <ArchetypeHero key={report.id} report={report} reliability={reliability} />

      <nav
        aria-label="Navigace v reportu"
        className="report-nav no-print sticky top-[61px] z-20 -mx-4 overflow-x-auto border-y border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 sm:top-[65px] sm:mx-0"
      >
        <ul className="flex w-max items-center">
          {REPORT_NAV_ITEMS.map((item) => (
            <li key={item.href}>
              <a
                href={item.href}
                className="inline-flex min-h-11 items-center px-2.5 text-sm font-bold whitespace-nowrap text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
              >
                {item.label}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <PortraitSection report={report} />

      {report.isDemo ? null : (
        <SharePanel
          vector={report.scoring.profileVector}
          mode={report.mode}
          report={report}
        />
      )}

      <VisualDashboard report={report} reliability={reliability} />

      <ContrastsSection contrasts={report.synthesis.contrasts} />

      <PrioritiesChallenges
        strengths={report.synthesis.strengths}
        challenges={report.synthesis.challenges}
      />

      <AxisDeepDiveList report={report} />

      <AudioReportPlayer report={report} />

      <ReliabilitySection reliability={reliability} mode={report.mode} />

      <ExportToolbar report={report} onNewTest={onNewTest} />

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
