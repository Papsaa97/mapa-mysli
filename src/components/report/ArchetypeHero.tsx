import { Calendar, Compass, Eye, Layers, Sparkles } from 'lucide-react';
import { AXIS_MAP } from '../../data/questions';
import type { MindMapReport } from '../../types/mindMap';

export interface ArchetypeHeroProps {
  report: MindMapReport;
}

function formatCzechDateTime(iso: string): string {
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

export function ArchetypeHero({ report }: ArchetypeHeroProps) {
  const { primary, matchPercent, secondary } = report.synthesis.archetypeMatch;
  const hasDistinctSecondary = secondary.archetype.id !== primary.id;
  const modeLabel =
    report.mode === 'quick'
      ? 'Rychlý profil (32\u00A0otázek)'
      : 'Hloubkový profil (64\u00A0otázek)';
  const formattedDate = formatCzechDateTime(report.completedAtIso);

  return (
    <section
      id="sekce-archetyp"
      data-testid="archetype-hero"
      aria-labelledby="archetype-hero-heading"
      className="print-avoid-break scroll-mt-24 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:scroll-mt-36 sm:p-8"
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-soft)] px-3 py-1 text-xs font-bold text-[var(--accent-primary)]">
          <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Syntetizovaný osobnostní archetyp</span>
        </span>

        {report.isDemo ? (
          <span
            data-testid="demo-badge"
            className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-warm-soft)] px-3 py-1 text-xs font-bold text-[var(--accent-warm)]"
          >
            <Eye className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Ukázkový profil</span>
          </span>
        ) : null}

        <span className="inline-flex items-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1 text-xs font-bold text-[var(--ink-primary)] tabular-nums">
          Shoda s archetypem: {matchPercent}
          {'\u00A0'}%
        </span>
      </div>

      <div className="mt-5 max-w-3xl space-y-3">
        <h1
          id="archetype-hero-heading"
          data-testid="archetype-name"
          className="font-display text-3xl leading-[1.12] tracking-tight text-[var(--ink-primary)] break-words sm:text-5xl"
        >
          {primary.name}
        </h1>
        <p className="text-base font-bold leading-snug text-[var(--accent-primary)] break-words sm:text-xl">
          {primary.subtitle}
        </p>
        <p className="text-sm leading-relaxed text-[var(--ink-secondary)] break-words sm:text-base">
          {primary.summary}
        </p>
      </div>

      {/* Signature axes & secondary affinity */}
      <div className="mt-6 flex flex-wrap items-center gap-2">
        {primary.signatureAxes.map((axisId) => {
          const axis = AXIS_MAP[axisId];
          if (!axis) {
            return null;
          }
          return (
            <span
              key={axisId}
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-1 text-xs font-bold text-[var(--ink-primary)]"
            >
              <Compass
                className="h-3.5 w-3.5 shrink-0 text-[var(--accent-primary)]"
                aria-hidden="true"
              />
              <span>{axis.name}</span>
            </span>
          );
        })}

        {hasDistinctSecondary ? (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1 text-xs font-bold text-[var(--ink-secondary)] tabular-nums">
            <span>Blízký přesah:</span>
            <strong className="text-[var(--ink-primary)]">
              {secondary.archetype.name} ({secondary.matchPercent}
              {'\u00A0'}%)
            </strong>
          </span>
        ) : null}
      </div>

      {/* Metadata footer row */}
      <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-[var(--border-subtle)] pt-4 text-xs text-[var(--ink-secondary)]">
        <span className="inline-flex items-center gap-1.5 tabular-nums">
          <Layers className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{modeLabel}</span>
        </span>
        <span className="inline-flex items-center gap-1.5 tabular-nums">
          <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Dokončeno: {formattedDate}</span>
        </span>
        {!report.scoring.isComplete ? (
          <span className="inline-flex items-center rounded-full bg-[var(--accent-warm-soft)] px-2.5 py-0.5 font-bold text-[var(--accent-warm)] tabular-nums">
            Zodpovězeno {report.scoring.answeredQuestions} z{' '}
            {report.scoring.totalQuestions}
            {'\u00A0'}otázek
          </span>
        ) : null}
      </div>
    </section>
  );
}
