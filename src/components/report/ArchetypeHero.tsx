import { useMemo, useState } from 'react';
import { AXIS_MAP } from '../../data/questions';
import { buildPortrait, describeLeader } from '../../engine/portrait';
import type { ReliabilitySummary } from '../../engine/reliability';
import { findPeaks } from '../../engine/terrain';
import type { AxisId, MindMapReport } from '../../types/mindMap';
import { TerrainMap } from '../map/TerrainMap';

export interface ArchetypeHeroProps {
  report: MindMapReport;
  reliability: ReliabilitySummary;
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

function describeCertainty(report: MindMapReport, reliability: ReliabilitySummary): string {
  const { secondary } = report.synthesis.archetypeMatch;
  const { certainty, sharePercent, runnerUpName } = reliability.stability;
  const neighbour = runnerUpName ?? secondary.archetype.name;
  const repeat =
    sharePercent >= 95
      ? 'Kdybyste test vyplnili znovu, stejný archetyp by podle odhadu vyšel skoro pokaždé.'
      : `Kdybyste test vyplnili znovu, stejný archetyp by podle odhadu vyšel v ${sharePercent}\u00A0% případů.`;
  if (certainty === 'clear') {
    return `${repeat} Je to jasný výsledek.`;
  }
  if (certainty === 'leaning') {
    return `${repeat} Nejblíž máte ještě k archetypu ${neighbour}.`;
  }
  return `${repeat} Stojíte na pomezí, přečtěte si i archetyp ${neighbour}.`;
}

export function ArchetypeHero({ report, reliability }: ArchetypeHeroProps) {
  const { primary, matchPercent } = report.synthesis.archetypeMatch;
  const peaks = useMemo(
    () => findPeaks(report.scoring.profileVector),
    [report.scoring.profileVector],
  );
  const portrait = useMemo(
    () => buildPortrait(report.scoring.profileVector, report.exploration),
    [report.exploration, report.scoring.profileVector],
  );
  const traits = [
    { label: 'Temperament', value: portrait.temperament.headline },
    { label: 'Styl myšlení', value: describeLeader(portrait.thinking).name },
    { label: 'Co vás žene', value: describeLeader(portrait.drives).name },
    { label: 'Čtyřpísmenný typ', value: portrait.fourLetter.code },
  ];
  const [selectedAxis, setSelectedAxis] = useState<AxisId | null>(
    peaks[0]?.axisId ?? null,
  );
  const selectedPeak = peaks.find((peak) => peak.axisId === selectedAxis) ?? peaks[0];
  const selectedDefinition = selectedPeak ? AXIS_MAP[selectedPeak.axisId] : null;
  const selectedResult = selectedPeak
    ? report.scoring.axes.find((axis) => axis.axisId === selectedPeak.axisId)
    : undefined;
  const modeLabel = report.exploration
    ? 'Velký průzkum'
    : report.mode === 'quick'
      ? 'Rychlý profil (32\u00A0otázek)'
      : 'Hloubkový profil (64\u00A0otázek)';

  return (
    <section
      id="sekce-archetyp"
      data-testid="archetype-hero"
      aria-labelledby="archetype-hero-heading"
      className="scroll-mt-24 sm:scroll-mt-36"
    >
      <div className="grid gap-6 lg:grid-cols-[1.1fr_1fr] lg:items-start lg:gap-12">
        <div className="print-map min-w-0">
          <TerrainMap
            vector={report.scoring.profileVector}
            label="Mapa vaší mysli. Klepnutím na vrchol zobrazíte, co znamená."
            selectedAxis={selectedPeak?.axisId ?? null}
            onSelectAxis={setSelectedAxis}
            riseOnMount
          />
          {selectedPeak && selectedDefinition && selectedResult ? (
            <div
              data-testid="peak-detail"
              aria-live="polite"
              className="border border-t-0 border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3.5"
            >
              <p className="flex items-baseline justify-between gap-3">
                <span className="font-display text-xl text-[var(--ink-primary)]">
                  {
                    selectedDefinition[
                      selectedPeak.side === 'left' ? 'leftPole' : 'rightPole'
                    ].label
                  }
                </span>
                <span className="shrink-0 font-display text-xl text-[var(--ink-primary)] tabular-nums">
                  {selectedPeak.percent}
                  {'\u00A0'}%
                </span>
              </p>
              <p className="mt-1 text-sm leading-relaxed text-[var(--ink-secondary)]">
                {selectedDefinition.bands[selectedResult.band].description}
              </p>
            </div>
          ) : (
            <p className="border border-t-0 border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3.5 text-sm leading-relaxed text-[var(--ink-secondary)]">
              Vaše krajina je mírně zvlněná a bez výrazných vrcholů. Na žádné
              ose nestojíte daleko od středu, přizpůsobíte se podle situace.
            </p>
          )}
        </div>

        <div className="min-w-0 space-y-4">
          {report.isDemo ? (
            <p
              data-testid="demo-badge"
              className="inline-block bg-[var(--trail-yellow)] px-2.5 py-1 text-sm font-bold text-[#1B1B16]"
            >
              Ukázkový profil
            </p>
          ) : null}
          <h1
            id="archetype-hero-heading"
            data-testid="archetype-name"
            className="font-display text-[2.9rem] leading-[0.95] text-[var(--ink-primary)] break-words sm:text-[4rem]"
          >
            {primary.name}
          </h1>
          <p className="text-xl leading-snug font-bold text-[var(--accent-primary)] break-words">
            {primary.subtitle}
          </p>
          <div
            data-testid="hero-traits"
            className="border-y-2 border-[var(--ink-primary)] py-3"
          >
            <dl className="space-y-1.5">
              {traits.map((trait) => (
                <div
                  key={trait.label}
                  className="flex items-baseline justify-between gap-4"
                >
                  <dt className="shrink-0 text-sm text-[var(--ink-secondary)]">
                    {trait.label}
                  </dt>
                  <dd className="text-right font-display text-xl leading-tight text-[var(--ink-primary)]">
                    {trait.value}
                  </dd>
                </div>
              ))}
            </dl>
            <a
              href="#sekce-portret"
              className="no-print mt-2 inline-flex min-h-11 items-center font-bold text-[var(--accent-primary)] underline underline-offset-4"
            >
              Přečíst celý portrét
            </a>
          </div>
          <p className="leading-relaxed text-[var(--ink-secondary)] break-words">
            {primary.summary}
          </p>
          <div
            data-testid="archetype-certainty"
            className="border-t border-[var(--border-subtle)] pt-4 text-sm leading-relaxed text-[var(--ink-secondary)]"
          >
            <p>
              <strong className="text-[var(--ink-primary)]">
                Podobnost s archetypem {matchPercent}
                {'\u00A0'}%.
              </strong>{' '}
              {describeCertainty(report, reliability)}
            </p>
            <p className="mt-2 tabular-nums">
              {modeLabel}, dokončeno {formatCzechDateTime(report.completedAtIso)}
            </p>
            {!report.scoring.isComplete ? (
              <p className="mt-2 font-bold text-[var(--accent-warm)] tabular-nums">
                Zodpovězeno {report.scoring.answeredQuestions} z{' '}
                {report.scoring.totalQuestions}
                {'\u00A0'}otázek
              </p>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}
