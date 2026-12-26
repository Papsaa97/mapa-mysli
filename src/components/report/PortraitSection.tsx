import { useMemo } from 'react';
import {
  PORTRAIT_DISCLAIMER,
  buildPortrait,
  describeLeader,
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
  basis,
  surprise,
  detail,
}: {
  title: string;
  items: readonly RankedType[];
  testId: string;
  basis: string;
  surprise?: string;
  detail?: string | null;
}) {
  const [first, second, ...rest] = items;
  const leader = describeLeader(items);
  const showSecond = !leader.isMixed && first.percent - second.percent <= 12;
  return (
    <section data-testid={testId} className="print-avoid-break min-w-0">
      <h3 className="text-base font-bold text-[var(--ink-secondary)]">{title}</h3>
      <p className="mt-0.5 font-display text-2xl leading-tight text-[var(--ink-primary)]">
        {leader.name}
      </p>
      <p className="mt-1.5 leading-relaxed text-[var(--ink-secondary)]">{leader.text}</p>
      {detail ? (
        <p className="mt-2 leading-relaxed text-[var(--ink-secondary)]">{detail}</p>
      ) : null}
      {surprise ? (
        <p className="mt-2 border-l-4 border-[var(--trail-yellow)] pl-3 leading-relaxed text-[var(--ink-primary)]">
          {surprise}
        </p>
      ) : null}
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
                className={`block h-full ${item.id === first.id && !leader.isMixed ? 'bg-[var(--accent-primary)]' : 'bg-[var(--ink-secondary)]/50'}`}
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
      <Basis text={basis} />
    </section>
  );
}

/** U každé části je vidět, jestli je změřená, nebo jen odhadnutá. */
function Basis({ text }: { text: string }) {
  return (
    <p data-testid="portrait-basis" className="mt-2 text-sm text-[var(--ink-secondary)]">
      {text}
    </p>
  );
}

function BondScale({ label, low, high, value }: { label: string; low: string; high: string; value: number }) {
  return (
    <div role="img" aria-label={`${label}: ${value} ze 100`}>
      <p className="text-sm font-bold text-[var(--ink-primary)]">{label}</p>
      <div className="relative mx-2 h-6">
        <span className="absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2 bg-[var(--ink-secondary)]/45" />
        <span className="pair-dot" style={{ left: `${value}%` }} />
      </div>
      <p className="flex justify-between gap-4 text-sm text-[var(--ink-secondary)]">
        <span>{low}</span>
        <span className="text-right">{high}</span>
      </p>
    </div>
  );
}

export function PortraitSection({ report }: PortraitSectionProps) {
  const portrait = useMemo(
    () => buildPortrait(report.scoring.profileVector, report.exploration),
    [report.exploration, report.scoring.profileVector],
  );
  const { temperament, fourLetter } = portrait;
  const { isMeasured, bonds, stress, pictures, surprises } = portrait;
  const measuredBy = (text: string) =>
    isMeasured ? `Změřeno: ${text}` : 'Odhad z osmi os. Přímo se na to ptá až druhá část.';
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
          <Basis text={measuredBy('10 otázek na společnost a 8 na náladu a vztek')} />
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
        <RankedBlock testId="portrait-thinking" title="Styl myšlení" items={portrait.thinking} basis={measuredBy('6 situací')} surprise={surprises.thinking} />
        <RankedBlock testId="portrait-drives" title="Co vás žene" items={portrait.drives} basis={measuredBy('15 voleb ze dvou možností')} surprise={surprises.drives} detail={portrait.driveDetail} />
        <RankedBlock testId="portrait-conflict" title="V konfliktu" items={portrait.conflict} basis={measuredBy('6 situací')} surprise={surprises.conflict} />
        {stress ? (
          <RankedBlock testId="portrait-stress" title="Pod tlakem" items={stress} basis={measuredBy('5 situací')} />
        ) : null}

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
          <Basis text={measuredBy('osy a 10 voleb ze dvou možností')} />
        </section>

        {bonds ? (
          <section data-testid="portrait-bonds" className="print-avoid-break min-w-0">
            <h3 className="text-base font-bold text-[var(--ink-secondary)]">V blízkých vztazích</h3>
            <p className="mt-0.5 font-display text-2xl leading-tight text-[var(--ink-primary)]">
              {bonds.title}
            </p>
            <p className="mt-1.5 leading-relaxed text-[var(--ink-secondary)]">{bonds.text}</p>
            <div className="mt-4 space-y-4">
              <BondScale
                label="Potřeba ujištění"
                low="vím, že drží"
                high="potřebuju to slyšet"
                value={bonds.reassurance}
              />
              <BondScale
                label="Odstup"
                low="pustím blízko"
                high="chci prostor"
                value={bonds.distance}
              />
            </div>
            <Basis text={measuredBy('8 otázek')} />
          </section>
        ) : null}
      </div>

      {pictures.length > 0 ? (
        <section data-testid="portrait-pictures" className="space-y-4">
          <h3 className="font-display text-2xl text-[var(--ink-primary)]">
            Co prozradily obrázky
          </h3>
          <div className="grid gap-6 md:grid-cols-2 md:gap-x-12">
            {pictures.map((finding) => (
              <div key={finding.id} className="print-avoid-break">
                <h4 className="font-bold text-[var(--ink-primary)]">{finding.title}</h4>
                <p className="mt-1 leading-relaxed text-[var(--ink-secondary)]">{finding.text}</p>
              </div>
            ))}
          </div>
          <p className="max-w-[65ch] text-sm leading-relaxed text-[var(--ink-secondary)]">
            Obrázky jen slabě souvisejí s povahou, proto mají ve výsledku malou
            váhu. Berte je jako drobnou nápovědu, ne jako důkaz.
          </p>
        </section>
      ) : null}

      <details className="max-w-[65ch] border-t border-[var(--border-subtle)] pt-3 text-sm leading-relaxed text-[var(--ink-secondary)]">
        <summary className="min-h-11 cursor-pointer py-2.5 font-bold text-[var(--ink-primary)]">
          Z čeho portrét vychází
        </summary>
        <div className="space-y-2 pb-2">
          <p>
            {isMeasured
              ? 'Spojuje osm os s přímými otázkami, situacemi, volbami ze dvou a obrázky z druhé části.'
              : 'Vše je dopočítané z osmi os, na typy se první část přímo neptá.'}{' '}
            Temperament vzniká z extraverze a z toho, jak rychle a silně
            reagujete, podobně jak ho popsal psycholog Hans Eysenck.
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
