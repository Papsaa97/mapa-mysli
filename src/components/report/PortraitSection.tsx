import { useMemo } from 'react';
import {
  PORTRAIT_DISCLAIMER,
  buildPortrait,
  type RankedType,
  type TemperamentResult,
} from '../../engine/portrait';
import type { MindMapReport } from '../../types/mindMap';

export interface PortraitSectionProps {
  report: MindMapReport;
}

const QUADRANTS = [
  { id: 'melancholik', x: 25, y: 25 },
  { id: 'cholerik', x: 75, y: 25 },
  { id: 'flegmatik', x: 25, y: 75 },
  { id: 'sangvinik', x: 75, y: 75 },
] as const;

function TemperamentField({ temperament }: { temperament: TemperamentResult }) {
  const top = temperament.ranked[0];
  const description = temperament.ranked
    .map((item) => `${item.name} ${item.percent}\u00A0%`)
    .join(', ');
  return (
    <div
      role="img"
      aria-label={`Rozložení temperamentu: ${description}`}
      data-testid="temperament-field"
      className="mx-auto w-full max-w-md text-[var(--ink-secondary)]"
    >
      <p className="mb-1.5 text-center text-sm">rychle vzplane</p>
      <div className="relative aspect-[5/4] border border-[var(--ink-secondary)]/50">
        {QUADRANTS.map((quadrant) => {
          const item = temperament.ranked.find(({ id }) => id === quadrant.id);
          const isTop = item?.id === top.id;
          return (
            <div
              key={quadrant.id}
              className={`absolute flex h-1/2 w-1/2 flex-col items-center p-3 ${
                quadrant.y < 50 ? 'justify-start' : 'justify-end'
              } ${isTop ? 'bg-[var(--accent-soft)] text-[var(--ink-primary)]' : ''}`}
              style={{
                left: `${quadrant.x - 25}%`,
                top: `${quadrant.y - 25}%`,
              }}
            >
              <span className="font-display text-lg leading-none sm:text-xl">{item?.name}</span>
              <span className="mt-1 font-display leading-none tabular-nums">
                {item?.percent}
                {'\u00A0'}%
              </span>
            </div>
          );
        })}
        <span className="absolute inset-y-0 left-1/2 w-px bg-[var(--ink-secondary)]/50" />
        <span className="absolute inset-x-0 top-1/2 h-px bg-[var(--ink-secondary)]/50" />
        <span className="absolute bottom-1/2 left-1.5 pb-0.5 text-sm leading-none">dovnitř</span>
        <span className="absolute right-1.5 bottom-1/2 pb-0.5 text-sm leading-none">navenek</span>
        <span
          className="pair-dot"
          style={{
            left: `${Math.min(96, Math.max(4, temperament.outward))}%`,
            top: `${Math.min(95, Math.max(5, 100 - temperament.reactive))}%`,
          }}
        />
      </div>
      <p className="mt-1.5 text-center text-sm">drží klid</p>
    </div>
  );
}

function RankedBlock({
  title,
  items,
  testId,
}: {
  title: string;
  items: readonly RankedType[];
  testId: string;
}) {
  const [first, second, ...rest] = items;
  const showSecond = first.percent - second.percent <= 12;
  return (
    <section data-testid={testId} className="print-avoid-break min-w-0">
      <h3 className="text-base font-bold text-[var(--ink-secondary)]">{title}</h3>
      <p className="mt-0.5 font-display text-2xl leading-tight text-[var(--ink-primary)]">
        {first.name}
      </p>
      <p className="mt-1.5 leading-relaxed text-[var(--ink-secondary)]">{first.text}</p>
      {showSecond ? (
        <p className="mt-2 leading-relaxed text-[var(--ink-secondary)]">
          <strong className="text-[var(--ink-primary)]">
            Skoro stejně silně: {second.name.toLocaleLowerCase('cs')}.
          </strong>{' '}
          {second.text}
        </p>
      ) : null}
      <ul className="mt-3 space-y-1.5 text-sm text-[var(--ink-secondary)]">
        {[first, second, ...rest].map((item) => (
          <li
            key={item.id}
            className="grid grid-cols-[minmax(0,10.5rem)_1fr_2.75rem] items-center gap-2"
          >
            <span className="leading-tight">{item.name}</span>
            <span aria-hidden="true" className="h-1.5 bg-[var(--bg-subtle)]">
              <span
                className={`block h-full ${item.id === first.id ? 'bg-[var(--accent-primary)]' : 'bg-[var(--ink-secondary)]/50'}`}
                style={{ width: `${item.percent}%` }}
              />
            </span>
            <span className="text-right tabular-nums">
              {item.percent}
              {'\u00A0'}%
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function PortraitSection({ report }: PortraitSectionProps) {
  const portrait = useMemo(
    () => buildPortrait(report.scoring.profileVector),
    [report.scoring.profileVector],
  );
  const { temperament, fourLetter } = portrait;
  const borderline = fourLetter.letters.filter((letter) => letter.isBorderline);

  return (
    <section
      id="sekce-portret"
      data-testid="portrait-section"
      aria-labelledby="portrait-heading"
      className="scroll-mt-28 space-y-10 sm:scroll-mt-36"
    >
      <div className="max-w-[62ch] space-y-2">
        <h2
          id="portrait-heading"
          className="font-display text-3xl text-[var(--ink-primary)] sm:text-4xl"
        >
          Váš osobní portrét
        </h2>
        <p className="leading-relaxed text-[var(--ink-secondary)]">{PORTRAIT_DISCLAIMER}</p>
      </div>

      <section
        data-testid="portrait-temperament"
        className="print-avoid-break grid gap-6 md:grid-cols-2 md:items-center md:gap-12"
      >
        <div className="min-w-0">
          <h3 className="text-base font-bold text-[var(--ink-secondary)]">Temperament</h3>
          <p className="mt-0.5 font-display text-4xl leading-none text-[var(--ink-primary)]">
            {temperament.headline}
          </p>
          <p className="mt-3 max-w-[58ch] leading-relaxed text-[var(--ink-secondary)]">
            {temperament.text}
          </p>
        </div>
        <TemperamentField temperament={temperament} />
      </section>

      <div className="max-w-[65ch] space-y-6">
        {portrait.chapters.map((chapter) => (
          <section
            key={chapter.id}
            data-testid={`portrait-chapter-${chapter.id}`}
            className="print-avoid-break"
          >
            <h3 className="font-display text-xl text-[var(--ink-primary)]">{chapter.title}</h3>
            <p className="mt-1 leading-relaxed text-[var(--ink-secondary)]">{chapter.text}</p>
          </section>
        ))}
      </div>

      <div className="grid gap-10 md:grid-cols-2 md:gap-x-12">
        <RankedBlock testId="portrait-thinking" title="Styl myšlení" items={portrait.thinking} />
        <RankedBlock testId="portrait-drives" title="Co vás žene" items={portrait.drives} />
        <RankedBlock testId="portrait-conflict" title="V konfliktu" items={portrait.conflict} />

        <section data-testid="portrait-letters" className="print-avoid-break min-w-0">
          <h3 className="text-base font-bold text-[var(--ink-secondary)]">
            Čtyřpísmenný typ
          </h3>
          <p className="mt-0.5 font-display text-4xl leading-none text-[var(--ink-primary)]">
            {fourLetter.code}
          </p>
          <p className="mt-2 leading-relaxed text-[var(--ink-secondary)]">{fourLetter.text}</p>
          <ul className="mt-3 space-y-1.5 text-sm text-[var(--ink-secondary)]">
            {fourLetter.letters.map((item) => (
              <li key={item.letter} className="flex items-baseline justify-between gap-3">
                <span>
                  <strong className="text-[var(--ink-primary)]">{item.letter}</strong>{' '}
                  {item.name}
                </span>
                <span className="tabular-nums">
                  {item.percent}
                  {'\u00A0'}%
                </span>
              </li>
            ))}
          </ul>
          {borderline.length > 0 ? (
            <p className="mt-3 text-sm leading-relaxed text-[var(--ink-secondary)]">
              Na hraně:{' '}
              {borderline.map((item) => `${item.letter} nebo ${item.opposite}`).join(', ')}.
              Příště vám může vyjít druhé písmeno.
            </p>
          ) : null}
        </section>
      </div>

      <details className="max-w-[65ch] border-t border-[var(--border-subtle)] pt-3 text-sm leading-relaxed text-[var(--ink-secondary)]">
        <summary className="min-h-11 cursor-pointer py-2.5 font-bold text-[var(--ink-primary)]">
          Z čeho portrét vychází
        </summary>
        <div className="space-y-2 pb-2">
          <p>
            Vše je dopočítané z osmi os, další otázky se nekladou. Temperament
            vzniká z extraverze a z toho, jak rychle a silně reagujete, podobně
            jak ho popsal psycholog Hans Eysenck.
          </p>
          <p>
            Styly myšlení vycházejí z typologie Harrisona a Bramsona, chování v
            konfliktu z modelu Thomase a Kilmanna a čtyři písmena z typologie
            známé jako MBTI. Oficiální testy to nejsou a jejich výsledek se
            může lišit.
          </p>
          <p>
            Temperament a čtyřpísmenné typy dnešní psychologie bere spíš jako
            srozumitelnou zkratku. Nejpevnější základ má osm os v tomto
            výsledku.
          </p>
        </div>
      </details>
    </section>
  );
}
