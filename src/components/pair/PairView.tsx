import { useMemo, type CSSProperties } from 'react';
import { ArrowLeft } from 'lucide-react';
import { AXIS_MAP } from '../../data/questions';
import { buildPortrait } from '../../engine/portrait';
import { matchArchetype } from '../../engine/archetypes';
import {
  comparePair,
  summarizePair,
  type AxisPairInsight,
} from '../../engine/pair';
import type { AxisProfileVector, TestMode } from '../../types/mindMap';
import type { SharedProfile } from '../../utils/share';
import { TerrainMap } from '../map/TerrainMap';
import { SharePanel } from './SharePanel';

export interface PairViewProps {
  friend: SharedProfile;
  own: { vector: AxisProfileVector; mode: TestMode } | null;
  onBack: () => void;
  onStartQuiz: (mode: TestMode) => void;
}

function PairScale({
  insight,
  friendName,
}: {
  insight: AxisPairInsight;
  friendName: string;
}) {
  const axis = AXIS_MAP[insight.axisId];
  const first = Math.round(insight.first);
  const second = Math.round(insight.second);
  return (
    <div
      role="img"
      aria-label={`${axis.name}: mezi pólem ${axis.leftPole.label} a pólem ${axis.rightPole.label} jste vy na ${first} a ${friendName} na ${second} ze 100`}
      className="mt-4"
    >
      <div className="relative mx-2 h-6">
        <span className="absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2 bg-[var(--ink-secondary)]/45" />
        <span className="absolute top-1/2 left-1/2 h-3 w-px -translate-y-1/2 bg-[var(--ink-secondary)]/60" />
        <span
          className="absolute top-1/2 h-1.5 -translate-y-1/2 bg-[var(--ink-secondary)]/35"
          style={{
            left: `${Math.min(first, second)}%`,
            width: `${Math.abs(first - second)}%`,
          }}
        />
        <span className="pair-dot pair-dot-friend" style={{ left: `${second}%` }} />
        <span className="pair-dot" style={{ left: `${first}%` }} />
      </div>
      <div className="mt-1 flex justify-between gap-4 text-sm leading-tight text-[var(--ink-secondary)]">
        <span>{axis.leftPole.label}</span>
        <span className="text-right">{axis.rightPole.label}</span>
      </div>
    </div>
  );
}

function InsightList({
  title,
  empty,
  insights,
  friendName,
  testId,
}: {
  title: string;
  empty: string;
  insights: readonly AxisPairInsight[];
  friendName: string;
  testId: string;
}) {
  return (
    <section data-testid={testId} className="space-y-1">
      <h2 className="font-display text-3xl text-[var(--ink-primary)]">{title}</h2>
      {insights.length === 0 ? (
        <p className="py-3 text-[var(--ink-secondary)]">{empty}</p>
      ) : (
        <ul className="divide-y divide-[var(--border-subtle)]">
          {insights.map((insight) => (
            <li key={insight.axisId} className="print-avoid-break py-5">
              <h3 className="font-display text-xl text-[var(--ink-primary)]">{insight.title}</h3>
              <p className="mt-1 leading-relaxed text-[var(--ink-secondary)]">{insight.text}</p>
              <PairScale insight={insight} friendName={friendName} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function PairView({ friend, own, onBack, onStartQuiz }: PairViewProps) {
  const friendName = friend.name || 'Host';
  const friendArchetype = useMemo(
    () => matchArchetype(friend.vector).primary,
    [friend.vector],
  );
  const ownArchetype = useMemo(
    () => (own ? matchArchetype(own.vector).primary : null),
    [own],
  );
  const summary = useMemo(
    () => (own ? summarizePair(comparePair(own.vector, friend.vector)) : null),
    [friend.vector, own],
  );

  return (
    <article
      data-testid="pair-view"
      className="mx-auto w-full max-w-5xl space-y-10 px-4 py-6 sm:px-6 sm:py-10"
    >
      <button
        type="button"
        data-testid="pair-back-btn"
        onClick={onBack}
        className="no-print -ml-2 inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm font-bold text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Zpět na úvod
      </button>

      {own && ownArchetype && summary ? (
        <>
          <header className="space-y-5">
            <h1 className="font-display text-[2.6rem] leading-none text-[var(--ink-primary)] [overflow-wrap:anywhere] sm:text-6xl">
              Vy a {friendName}
            </h1>
            <div className="grid grid-cols-2 gap-3 sm:gap-6">
              {[
                { key: 'own', name: 'Vy', archetype: ownArchetype, vector: own.vector, dot: '' },
                {
                  key: 'friend',
                  name: friendName,
                  archetype: friendArchetype,
                  vector: friend.vector,
                  dot: 'pair-dot-friend',
                },
              ].map((side) => (
                <figure key={side.key} className="min-w-0">
                  <TerrainMap
                    vector={side.vector}
                    label={`Mapa: ${side.name}`}
                    compact
                    riseOnMount
                  />
                  <figcaption className="mt-2 leading-tight">
                    <span className="flex items-center gap-2 font-bold text-[var(--ink-primary)]">
                      <span className={`pair-dot pair-dot-inline ${side.dot}`} aria-hidden="true" />
                      <span className="min-w-0 [overflow-wrap:anywhere]">{side.name}</span>
                    </span>
                    <span className="text-sm text-[var(--ink-secondary)]">
                      {side.archetype.name},{' '}
                      {buildPortrait(
                        side.vector,
                      ).temperament.ranked[0].name.toLocaleLowerCase('cs')}
                    </span>
                  </figcaption>
                </figure>
              ))}
            </div>
          </header>

          <div className="grid gap-10 md:grid-cols-2 md:gap-14">
            <InsightList
              testId="pair-shared"
              title="Kde si rozumíte"
              empty="Na žádné ose nemíříte výrazně stejným směrem. O to víc si můžete navzájem ukázat."
              insights={summary.shared}
              friendName={friendName}
            />
            <InsightList
              testId="pair-different"
              title="Kde se lišíte"
              empty="Velký rozdíl mezi vámi není na žádné ose. Pohled zvenčí hledejte spíš u někoho dalšího."
              insights={summary.different}
              friendName={friendName}
            />
          </div>

          {summary.near.length > 0 ? (
            <p className="max-w-[62ch] leading-relaxed text-[var(--ink-secondary)]">
              Oba kolem středu:{' '}
              {summary.near
                .map((item) => AXIS_MAP[item.axisId].name.toLocaleLowerCase('cs'))
                .join(', ')}
              .
            </p>
          ) : null}

          <p className="max-w-[62ch] border-l-4 border-[var(--border-subtle)] pl-4 leading-relaxed text-[var(--ink-secondary)]">
            Procento shody tu schválně není. Podobnost ani rozdílnost sama o
            sobě neříká, jak dobře vám spolu bude.
          </p>

          <SharePanel
            vector={own.vector}
            mode={own.mode}
            title="Pošlete zpátky svou mapu"
          />
        </>
      ) : (
        <div className="grid gap-8 lg:grid-cols-2 lg:gap-14">
          <div className="space-y-6 lg:order-2">
            <h1 className="font-display text-[2.6rem] leading-none text-[var(--ink-primary)] [overflow-wrap:anywhere] sm:text-6xl">
              {friend.name ? `${friend.name} vám posílá svou mapu` : 'Někdo vám posílá svou mapu'}
            </h1>
            <p className="max-w-[46ch] text-lg leading-snug text-[var(--ink-secondary)]">
              Nakreslete si vlastní a hned uvidíte, v čem si rozumíte a kde se
              lišíte. Vaše odpovědi se nikam neposílají.
            </p>
            <div className="space-y-2.5">
              <button
                type="button"
                data-testid="pair-start-quick"
                onClick={() => onStartQuiz('quick')}
                className="signboard"
              >
                <span
                  aria-hidden="true"
                  className="trail-mark"
                  style={{ '--mark': 'var(--trail-yellow)' } as CSSProperties}
                />
                <span className="min-w-0 flex-1">
                  <span className="block font-display text-[1.45rem] leading-none">Rychlý profil</span>
                  <span className="mt-1 block text-sm">32{'\u00A0'}otázek</span>
                </span>
                <span className="shrink-0 font-display text-xl">4{'\u00A0'}min</span>
              </button>
              <button
                type="button"
                data-testid="pair-start-deep"
                onClick={() => onStartQuiz('deep')}
                className="signboard"
              >
                <span aria-hidden="true" className="trail-mark" />
                <span className="min-w-0 flex-1">
                  <span className="block font-display text-[1.45rem] leading-none">Hloubkový profil</span>
                  <span className="mt-1 block text-sm">64{'\u00A0'}otázek</span>
                </span>
                <span className="shrink-0 font-display text-xl">10{'\u00A0'}min</span>
              </button>
            </div>
          </div>
          <figure className="min-w-0">
            <TerrainMap
              vector={friend.vector}
              label={`Mapa: ${friendName}`}
              riseOnMount
            />
            <figcaption className="mt-3">
              <span className="font-display text-2xl text-[var(--ink-primary)]">
                {friendArchetype.name}
              </span>
              <span className="mt-1 block leading-snug text-[var(--ink-secondary)]">
                {friendArchetype.subtitle}
              </span>
            </figcaption>
          </figure>
        </div>
      )}
    </article>
  );
}
