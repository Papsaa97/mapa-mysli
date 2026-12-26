import {
  ArrowRight,
  Clock,
  Eye,
  Layers,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { AXES } from '../../data/questions';
import type {
  QuizDraft,
  SavedReportRecord,
  TestMode,
} from '../../types/mindMap';
import { HistoryComparePanel } from './HistoryComparePanel';
import { ResumeDraftBanner } from './ResumeDraftBanner';

export interface LandingViewProps {
  draft: QuizDraft | null;
  history: SavedReportRecord[];
  selectedHistoryIds: string[];
  canCompareHistory: boolean;
  importError: string | null;
  onStartQuiz: (mode: TestMode) => void;
  onShowDemo: () => void;
  onResumeDraft: () => void;
  onDiscardDraft: () => void;
  onOpenHistoryReport: (id: string) => void;
  onDeleteHistoryReport: (id: string) => void;
  onToggleSelectHistory: (id: string) => void;
  onCompareHistory: () => void;
  onImportJsonFile: (file: File) => void | Promise<unknown>;
  onClearHistory?: () => void;
}

export function LandingView({
  draft,
  history,
  selectedHistoryIds,
  canCompareHistory,
  importError,
  onStartQuiz,
  onShowDemo,
  onResumeDraft,
  onDiscardDraft,
  onOpenHistoryReport,
  onDeleteHistoryReport,
  onToggleSelectHistory,
  onCompareHistory,
  onImportJsonFile,
  onClearHistory,
}: LandingViewProps) {
  const hasResumableDraft =
    draft !== null && Object.keys(draft.answers).length > 0;

  return (
    <div className="mx-auto w-full max-w-5xl space-y-12 px-4 py-10 sm:space-y-14 sm:px-6 sm:py-14">
      <section className="space-y-6 border-b border-[var(--border-subtle)] pb-10 sm:pb-12">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-soft)] px-3 py-1 text-xs font-bold text-[var(--accent-primary)]">
            <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>HEXACO + kognitivní styl a vztah k riziku</span>
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1 text-xs font-bold text-[var(--ink-secondary)]">
            <ShieldCheck
              className="h-3.5 w-3.5 shrink-0 text-[var(--accent-primary)]"
              aria-hidden="true"
            />
            <span>Bez registrace, bez platební brány</span>
          </span>
        </div>

        <div className="max-w-3xl space-y-4">
          <h1 className="font-display text-4xl leading-[1.12] tracking-tight text-[var(--ink-primary)] sm:text-5xl">
            Hloubkový profil osobnosti a způsobu myšlení
          </h1>
          <p className="text-base leading-relaxed text-[var(--ink-secondary)] sm:text-lg">
            „Mapa Mysli“ propojuje psychometrickou přesnost šesti osobnostních
            os inspirovaných modelem HEXACO se dvěma osami rozhodování –
            kognitivním stylem a vztahem k riziku. Získáte jasný archetyp,
            detektor vnitřních kontrastů, audio předčítání i čistý tisk do PDF.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 pt-1">
          <button
            type="button"
            data-testid="show-demo-btn"
            onClick={onShowDemo}
            className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-[var(--accent-primary)] bg-[var(--bg-surface)] px-5 py-3 text-sm font-bold text-[var(--accent-primary)] transition-colors hover:bg-[var(--accent-soft)] sm:w-auto"
          >
            <Eye className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Zobrazit ukázkový výsledek</span>
          </button>
          <p className="text-sm text-[var(--ink-secondary)]">
            Prohlédněte si plný interaktivní report nanečisto bez nutnosti
            vyplňování.
          </p>
        </div>
      </section>

      {hasResumableDraft ? (
        <ResumeDraftBanner
          draft={draft}
          onResume={onResumeDraft}
          onDiscard={onDiscardDraft}
        />
      ) : null}

      <section aria-labelledby="mode-selection-heading" className="space-y-6">
        <div className="space-y-1.5">
          <p className="text-xs font-bold tracking-wider text-[var(--accent-primary)] uppercase">
            Začít nový profil
          </p>
          <h2
            id="mode-selection-heading"
            className="font-display text-2xl text-[var(--ink-primary)] sm:text-3xl"
          >
            Vyberte si hloubku dotazníku
          </h2>
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          <article className="flex min-w-0 flex-col justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 transition-colors hover:border-[var(--accent-primary)]/60">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--bg-subtle)] px-3 py-1 text-xs font-bold text-[var(--ink-primary)] tabular-nums">
                  <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>32{'\u00A0'}otázek · cca 4{'\u00A0'}minuty</span>
                </span>
              </div>

              <div className="space-y-2">
                <h3 className="font-display text-2xl text-[var(--ink-primary)]">
                  Rychlý profil
                </h3>
                <p className="text-sm leading-relaxed text-[var(--ink-secondary)]">
                  Čtyři pečlivě vyvážené výroky na každou z osmi os (přímé i
                  reverzní položky). Ideální volba pro svižný, přesto přesný
                  obraz vašeho myšlení a rozhodování.
                </p>
              </div>
            </div>

            <div className="mt-6">
              <button
                type="button"
                data-testid="start-quick-btn"
                onClick={() => onStartQuiz('quick')}
                className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent-primary)] px-5 py-3 text-sm font-bold text-[var(--accent-on-primary)] transition-colors hover:bg-[var(--accent-primary-hover)]"
              >
                <span>Spustit rychlý profil</span>
                <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </button>
            </div>
          </article>

          <article className="flex min-w-0 flex-col justify-between rounded-2xl border border-[var(--accent-primary)]/40 bg-[var(--bg-surface)] p-6 transition-colors hover:border-[var(--accent-primary)]">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-soft)] px-3 py-1 text-xs font-bold text-[var(--accent-primary)] tabular-nums">
                  <Layers className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>64{'\u00A0'}otázek · cca 10{'\u00A0'}minut</span>
                </span>
                <span className="rounded-full bg-[var(--accent-warm-soft)] px-2.5 py-0.5 text-xs font-bold text-[var(--accent-warm)]">
                  Vyšší přesnost
                </span>
              </div>

              <div className="space-y-2">
                <h3 className="font-display text-2xl text-[var(--ink-primary)]">
                  Hloubkový profil
                </h3>
                <p className="text-sm leading-relaxed text-[var(--ink-secondary)]">
                  Osm výroků na každou osu pro jemné rozlišení nuancí,
                  spolehlivější zachycení vnitřních kontrastů a bohatší základ
                  pro budoucí srovnání v čase.
                </p>
              </div>
            </div>

            <div className="mt-6">
              <button
                type="button"
                data-testid="start-deep-btn"
                onClick={() => onStartQuiz('deep')}
                className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent-primary)] px-5 py-3 text-sm font-bold text-[var(--accent-on-primary)] transition-colors hover:bg-[var(--accent-primary-hover)]"
              >
                <span>Spustit hloubkový profil</span>
                <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </button>
            </div>
          </article>
        </div>
      </section>

      <HistoryComparePanel
        history={history}
        selectedIds={selectedHistoryIds}
        canCompare={canCompareHistory}
        importError={importError}
        onOpenReport={onOpenHistoryReport}
        onDeleteReport={onDeleteHistoryReport}
        onToggleSelect={onToggleSelectHistory}
        onCompare={onCompareHistory}
        onImportFile={onImportJsonFile}
        onClearHistory={onClearHistory}
      />

      <section aria-labelledby="axes-overview-heading" className="space-y-6">
        <div className="max-w-3xl space-y-2">
          <p className="text-xs font-bold tracking-wider text-[var(--accent-primary)] uppercase">
            Psychometrický rámec
          </p>
          <h2
            id="axes-overview-heading"
            className="font-display text-2xl text-[var(--ink-primary)] sm:text-3xl"
          >
            Osm měřených bipolárních os
          </h2>
          <p className="text-sm leading-relaxed text-[var(--ink-secondary)] sm:text-base">
            Každá osa popisuje přirozené spektrum mezi dvěma rovnocennými póly.
            Žádná strana není „správná“ ani „špatná“ – ukazuje, kde čerpáte
            energii a jak přirozeně přistupujete ke světu.
          </p>
        </div>

        <ol className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {AXES.map((axis, index) => (
            <li
              key={axis.id}
              className="min-w-0 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
            >
              <p className="text-xs font-bold tracking-wider text-[var(--ink-secondary)] uppercase tabular-nums">
                Osa {index + 1}
              </p>
              <h3 className="mt-1 font-display text-xl text-[var(--ink-primary)] break-words">
                {axis.name}
              </h3>
              <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-bold text-[var(--accent-primary)] min-w-0 break-words">
                <span className="min-w-0 break-words">
                  {axis.leftPole.label}
                </span>
                <span
                  aria-hidden="true"
                  className="text-[var(--ink-secondary)]"
                >
                  ↔
                </span>
                <span className="min-w-0 break-words">
                  {axis.rightPole.label}
                </span>
              </p>
              <p className="mt-2.5 text-sm leading-relaxed text-[var(--ink-secondary)] break-words">
                {axis.summary}
              </p>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
