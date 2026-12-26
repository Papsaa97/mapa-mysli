import type { ReliabilitySummary } from '../../engine/reliability';
import type { TestMode } from '../../types/mindMap';

export interface ReliabilitySectionProps {
  reliability: ReliabilitySummary;
  mode: TestMode;
  isExplored?: boolean;
}

export function ReliabilitySection({
  reliability,
  mode,
  isExplored = false,
}: ReliabilitySectionProps) {
  return (
    <section
      id="sekce-spolehlivost"
      data-testid="reliability-section"
      aria-labelledby="reliability-heading"
      className="print-avoid-break scroll-mt-24 space-y-3 sm:scroll-mt-36"
    >
      <h2
        id="reliability-heading"
        className="font-display text-3xl text-[var(--ink-primary)] sm:text-4xl"
      >
        Jak moc výsledku věřit
      </h2>
      <div className="max-w-[65ch] space-y-3 leading-relaxed text-[var(--ink-secondary)]">
        <p>
          Každé číslo berte s rezervou zhruba {reliability.averageMargin}
          {'\u00A0'}bodů na obě strany. Vychází z počtu otázek a z toho, jak
          jednotně jste na nich odpovídali.
          {isExplored
            ? ' Druhá část rozpětí zúžila a přidala kontrolu pravdivosti.'
            : ''}
          {mode === 'quick' && !isExplored
            ? ' Hloubkový profil má otázek dvakrát tolik, proto je přesnější.'
            : ''}
        </p>
        {reliability.notes.map((note) => (
          <p
            key={note.id}
            data-testid={`answer-note-${note.id}`}
            className="border-l-4 border-[var(--trail-yellow)] pl-4 text-[var(--ink-primary)]"
          >
            {note.text}
          </p>
        ))}
        <p>
          Procenta ukazují polohu mezi dvěma póly, ne srovnání s ostatními
          lidmi. Test se modelem HEXACO inspiruje, ale není to jeho oficiální
          ani odborně ověřená verze.
        </p>
      </div>
    </section>
  );
}
