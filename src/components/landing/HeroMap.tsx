import { useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { ARCHETYPES } from '../../engine/archetypes';
import { TerrainMap } from '../map/TerrainMap';

const HERO_IDS = [
  'klidny-architekt',
  'vizionarsky-rebel',
  'empaticky-navigator',
  'ambiciozni-taktik',
  'hloubavy-tvurce',
  'odvazny-pragmatik',
  'spolecensky-hybatel',
];

const HERO_ARCHETYPES = HERO_IDS.flatMap((id) => {
  const found = ARCHETYPES.find((archetype) => archetype.id === id);
  return found ? [found] : [];
});

export function HeroMap() {
  const [index, setIndex] = useState(0);
  const archetype = HERO_ARCHETYPES[index % HERO_ARCHETYPES.length];

  return (
    <figure className="min-w-0">
      <TerrainMap
        vector={archetype.targetProfile}
        label={`Příklad krajiny: ${archetype.name}`}
        riseOnMount
      />
      <figcaption className="mt-3 flex items-center justify-between gap-3">
        <span aria-live="polite" className="min-w-0 text-sm text-[var(--ink-secondary)]">
          Takhle vypadá{' '}
          <strong className="text-[var(--ink-primary)]">{archetype.name}</strong>
        </span>
        <button
          type="button"
          data-testid="hero-next-map"
          onClick={() => setIndex((current) => (current + 1) % HERO_ARCHETYPES.length)}
          className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg px-3 text-sm font-bold text-[var(--accent-primary)] hover:bg-[var(--bg-subtle)]"
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          Jiná krajina
        </button>
      </figcaption>
    </figure>
  );
}
