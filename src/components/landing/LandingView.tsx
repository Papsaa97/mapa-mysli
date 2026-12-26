import type { CSSProperties } from 'react';
import { EXPLORATION_ITEM_COUNT } from '../../data/exploration';
import { AXES, QUESTIONS } from '../../data/questions';
import { INTIMACY_ITEMS, INTIMACY_MINUTES } from '../../data/intimacy';
import type { ExplorationDraft } from '../../hooks/useExploration';
import type {
  QuizDraft,
  SavedReportRecord,
  TestMode,
} from '../../types/mindMap';
import type { SharedProfile } from '../../utils/share';
import { FriendBanner } from '../pair/FriendBanner';
import { HeroMap } from './HeroMap';
import { HistoryComparePanel } from './HistoryComparePanel';
import { ResumeDraftBanner } from './ResumeDraftBanner';

export interface LandingViewProps {
  draft: QuizDraft | null;
  history: SavedReportRecord[];
  selectedHistoryIds: string[];
  canCompareHistory: boolean;
  importError: string | null;
  friend?: SharedProfile | null;
  brokenLink?: boolean;
  explorationDraft?: ExplorationDraft | null;
  onStartQuiz: (mode: TestMode, continuesWithExploration?: boolean) => void;
  onResumeExploration?: (reportId: string) => void;
  onDiscardExploration?: () => void;
  onShowDemo: () => void;
  onOpenIntimacy?: () => void;
  onResumeDraft: () => void;
  onDiscardDraft: () => void;
  onOpenHistoryReport: (id: string) => void;
  onDeleteHistoryReport: (id: string) => void;
  onToggleSelectHistory: (id: string) => void;
  onCompareHistory: () => void;
  onImportJsonFile: (file: File) => void | Promise<unknown>;
  onClearHistory?: () => void;
  onOpenFriend?: () => void;
  onDismissFriend?: () => void;
}

const LEGEND = [
  {
    key: 'peak',
    title: 'Vrchol',
    text: 'Tady je vaše povaha nejvýraznější. Číslo říká, jak silně k tomu tíhnete.',
  },
  {
    key: 'lake',
    title: 'Jezero',
    text: 'Leží naproti nejvyšším vrcholům. Sem se vám moc nechce a stojí vás to víc sil.',
  },
  {
    key: 'trail',
    title: 'Červená značka',
    text: 'Hřebenovka přes vaše nejvyšší vrcholy. Po ní se vám jde nejsnáz.',
  },
] as const;

const FINDINGS = [
  {
    title: 'Temperament',
    text: 'Sangvinik, cholerik, flegmatik, nebo melancholik. Uvidíte i to, co se ve vás míchá.',
  },
  {
    title: 'Styl myšlení',
    text: 'Pragmatik, analytik, realista, idealista, nebo syntetik.',
  },
  {
    title: 'Co vás žene a jak se hádáte',
    text: 'Jistota, svoboda, blízcí lidé? Co uděláte v konfliktu a kam utečete před stresem.',
  },
  {
    title: 'Osobní portrét',
    text: 'Slovní popis, jak se rozhodujete, pracujete, působíte na lidi a jaký je to s vámi zblízka.',
  },
] as const;

function LegendSymbol({ kind }: { kind: (typeof LEGEND)[number]['key'] }) {
  return (
    <svg viewBox="0 0 48 48" className="h-12 w-12 shrink-0" aria-hidden="true">
      {kind === 'peak' ? (
        <>
          <path d="M4 40C10 22 15 12 24 12s14 10 20 28" fill="none" stroke="#A8692F" strokeWidth="1.5" />
          <path d="M11 40c4-12 7-19 13-19s9 7 13 19" fill="none" stroke="#A8692F" strokeWidth="1.5" />
          <path d="M24 3l6 10H18z" fill="currentColor" />
        </>
      ) : null}
      {kind === 'lake' ? (
        <path
          d="M7 27c1-9 9-13 17-12s16 3 17 11-7 12-17 12S6 35 7 27z"
          fill="#A8D4EE"
          stroke="#2F7DB5"
          strokeWidth="2"
        />
      ) : null}
      {kind === 'trail' ? (
        <path
          d="M5 39c8-2 8-12 16-13s9-14 22-17"
          fill="none"
          stroke="var(--trail-red)"
          strokeWidth="4"
          strokeLinecap="round"
        />
      ) : null}
    </svg>
  );
}

function Signboard({
  testId,
  mark,
  title,
  detail,
  time,
  onClick,
}: {
  testId: string;
  mark: string;
  title: string;
  detail: string;
  time?: string;
  onClick: () => void;
}) {
  return (
    <button type="button" data-testid={testId} onClick={onClick} className="signboard">
      <span
        aria-hidden="true"
        className="trail-mark"
        style={{ '--mark': mark } as CSSProperties}
      />
      <span className="min-w-0 flex-1">
        <span className="block font-display text-[1.45rem] leading-none">{title}</span>
        <span className="mt-1 block text-sm leading-snug">{detail}</span>
      </span>
      {time ? (
        <span className="shrink-0 font-display text-xl leading-none tabular-nums">{time}</span>
      ) : null}
    </button>
  );
}

export function LandingView({
  draft,
  history,
  selectedHistoryIds,
  canCompareHistory,
  importError,
  friend = null,
  brokenLink = false,
  explorationDraft = null,
  onStartQuiz,
  onResumeExploration,
  onDiscardExploration,
  onShowDemo,
  onOpenIntimacy,
  onResumeDraft,
  onDiscardDraft,
  onOpenHistoryReport,
  onDeleteHistoryReport,
  onToggleSelectHistory,
  onCompareHistory,
  onImportJsonFile,
  onClearHistory,
  onOpenFriend,
  onDismissFriend,
}: LandingViewProps) {
  const hasResumableDraft =
    draft !== null && Object.keys(draft.answers).length > 0;
  const explorationAnswered = explorationDraft
    ? Object.keys(explorationDraft.answers).length
    : 0;
  const canResumeExploration =
    explorationDraft !== null &&
    explorationAnswered > 0 &&
    history.some((record) => record.id === explorationDraft.reportId);

  return (
    <div className="mx-auto w-full max-w-5xl space-y-14 px-4 py-7 sm:space-y-20 sm:px-6 sm:py-12">
      <section className="grid gap-9 lg:grid-cols-[1.05fr_1fr] lg:items-start lg:gap-14">
        <div className="space-y-6 lg:pt-4">
          {brokenLink ? (
            <p
              role="alert"
              className="border-l-4 border-[var(--danger)] bg-[var(--danger-soft)] px-4 py-3 text-sm text-[var(--ink-primary)]"
            >
              Odkaz na mapu není celý. Požádejte o poslání znovu, ideálně přes
              tlačítko Poslat odkaz.
            </p>
          ) : null}
          {friend && onOpenFriend ? (
            <FriendBanner friend={friend} onOpen={onOpenFriend} onDismiss={onDismissFriend} />
          ) : null}

          <div className="space-y-3">
            <h1 className="max-w-[13ch] font-display text-[2.9rem] leading-[0.98] text-[var(--ink-primary)] sm:text-[4.2rem]">
              Nakreslete si mapu své mysli
            </h1>
            <p className="max-w-[46ch] text-lg leading-snug text-[var(--ink-secondary)]">
              Z vašich odpovědí vznikne krajina i osobní portrét. Kde máte
              vyhraněnou povahu, tam se zvednou hory. Co vám není vlastní,
              zalije voda.
            </p>
          </div>

          {hasResumableDraft ? (
            <ResumeDraftBanner
              draft={draft}
              onResume={onResumeDraft}
              onDiscard={onDiscardDraft}
            />
          ) : null}

          {canResumeExploration && explorationDraft && onResumeExploration ? (
            <section
              data-testid="exploration-resume"
              aria-label="Rozpracovaný Velký průzkum"
              className="border-l-8 border-[var(--trail-red)] bg-[var(--bg-surface)] p-4"
            >
              <p className="font-display text-xl text-[var(--ink-primary)]">
                Máte rozdělaný Velký průzkum
              </p>
              <p className="mt-0.5 text-sm text-[var(--ink-secondary)] tabular-nums">
                Z druhé části hotovo {explorationAnswered} z {EXPLORATION_ITEM_COUNT}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  data-testid="exploration-resume-btn"
                  onClick={() => onResumeExploration(explorationDraft.reportId)}
                  className="inline-flex min-h-11 items-center rounded-lg bg-[var(--accent-primary)] px-4 text-sm font-bold text-[var(--accent-on-primary)] hover:bg-[var(--accent-primary-hover)]"
                >
                  Pokračovat
                </button>
                <button
                  type="button"
                  onClick={onDiscardExploration}
                  className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-bold text-[var(--ink-secondary)] hover:text-[var(--danger)]"
                >
                  Zahodit
                </button>
              </div>
            </section>
          ) : null}

          <div role="group" aria-label="Kudy se vydat" className="signpost space-y-2.5">
            <Signboard
              testId="start-quick-btn"
              mark="var(--trail-yellow)"
              title="Rychlý profil"
              detail={'32\u00A0otázek, hlavní rysy'}
              time={'4\u00A0min'}
              onClick={() => onStartQuiz('quick')}
            />
            <Signboard
              testId="start-deep-btn"
              mark="var(--trail-blue)"
              title="Hloubkový profil"
              detail={'64\u00A0otázek, přesnější mapa'}
              time={'10\u00A0min'}
              onClick={() => onStartQuiz('deep')}
            />
            <Signboard
              testId="start-full-btn"
              mark="var(--trail-red)"
              title="Velký průzkum"
              detail={`${QUESTIONS.length + EXPLORATION_ITEM_COUNT}\u00A0otázek a obrázků, nejpřesnější portrét`}
              time={'25\u00A0min'}
              onClick={() => onStartQuiz('deep', true)}
            />
            <Signboard
              testId="show-demo-btn"
              mark="var(--trail-green)"
              title="Zobrazit ukázkový výsledek"
              detail="Celý výsledek bez vyplňování"
              onClick={onShowDemo}
            />
          </div>
          <p className="text-sm text-[var(--ink-secondary)]">
            Zdarma a bez registrace. Odpovědi zůstávají ve vašem telefonu nebo
            počítači.
          </p>
        </div>

        <HeroMap />
      </section>

      <section
        aria-labelledby="findings-heading"
        data-testid="landing-findings"
        className="space-y-5"
      >
        <h2
          id="findings-heading"
          className="font-display text-3xl text-[var(--ink-primary)] sm:text-4xl"
        >
          Co se o sobě dozvíte
        </h2>
        <ul className="grid gap-5 sm:grid-cols-2 sm:gap-x-12">
          {FINDINGS.map((item) => (
            <li key={item.title} className="border-t-4 border-[var(--accent-primary)] pt-3">
              <h3 className="font-display text-xl text-[var(--ink-primary)]">{item.title}</h3>
              <p className="mt-0.5 leading-snug text-[var(--ink-secondary)]">{item.text}</p>
            </li>
          ))}
        </ul>
      </section>

      {onOpenIntimacy ? (
        <section
          aria-labelledby="intimacy-heading"
          data-testid="landing-intimacy"
          className="grid gap-5 md:grid-cols-2 md:items-center md:gap-12"
        >
          <div className="space-y-2">
            <h2
              id="intimacy-heading"
              className="font-display text-3xl text-[var(--ink-primary)] sm:text-4xl"
            >
              Zvlášť a jen pro dospělé
            </h2>
            <p className="max-w-[54ch] leading-relaxed text-[var(--ink-secondary)]">
              Co ve vás budí touhu a co ji brzdí, kdo vás přitahuje a podle čeho poznáte lásku.
              S mapou se to nemíchá a do odkazu pro kamaráda se z toho nic nedostane.
            </p>
          </div>
          <Signboard
            testId="open-intimacy-btn"
            mark="#17211B"
            title="Blízkost a intimita"
            detail={`Od 18\u00A0let, ${INTIMACY_ITEMS.length}\u00A0otázek, každá se dá přeskočit`}
            time={`${INTIMACY_MINUTES}\u00A0min`}
            onClick={onOpenIntimacy}
          />
        </section>
      ) : null}

      <section aria-labelledby="legend-heading" className="space-y-5">
        <h2 id="legend-heading" className="font-display text-3xl text-[var(--ink-primary)] sm:text-4xl">
          Jak mapu číst
        </h2>
        <ul className="grid gap-5 sm:grid-cols-3 sm:gap-8">
          {LEGEND.map((item) => (
            <li key={item.key} className="flex gap-4 text-[var(--ink-primary)] sm:flex-col sm:gap-2">
              <LegendSymbol kind={item.key} />
              <div className="min-w-0">
                <h3 className="font-display text-xl">{item.title}</h3>
                <p className="leading-snug text-[var(--ink-secondary)]">{item.text}</p>
              </div>
            </li>
          ))}
        </ul>
        <p className="max-w-[62ch] leading-relaxed text-[var(--ink-secondary)]">
          Místa na mapě mají všichni stejně rozložená. Když si svou krajinu
          položíte vedle krajiny někoho jiného, uvidíte rozdíly na první pohled.
        </p>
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
        <div className="max-w-[62ch] space-y-2">
          <h2
            id="axes-overview-heading"
            className="font-display text-3xl text-[var(--ink-primary)] sm:text-4xl"
          >
            Co se měří
          </h2>
          <p className="leading-relaxed text-[var(--ink-secondary)]">
            Osm os, každá mezi dvěma rovnocennými póly. Žádná strana není
            správná ani špatná.
          </p>
        </div>

        <ul className="grid border-t border-[var(--border-subtle)] md:grid-cols-2 md:gap-x-12">
          {AXES.map((axis) => (
            <li
              key={axis.id}
              className="min-w-0 border-b border-[var(--border-subtle)] py-4"
            >
              <h3 className="font-display text-xl text-[var(--ink-primary)] break-words">
                {axis.name}
              </h3>
              <p className="mt-1 flex items-baseline justify-between gap-4 text-sm font-bold text-[var(--accent-primary)]">
                <span className="min-w-0 break-words">{axis.leftPole.label}</span>
                <span className="min-w-0 text-right break-words">{axis.rightPole.label}</span>
              </p>
              <p className="mt-1.5 text-sm leading-relaxed text-[var(--ink-secondary)] break-words">
                {axis.summary}
              </p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
