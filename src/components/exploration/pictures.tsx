import type { ReactNode } from 'react';
import {
  describeCompound,
  type PictureItem,
  type SceneId,
  type ShapeId,
} from '../../data/exploration';
import { createRandom } from '../../engine/random';

function outline(shape: ShapeId, center: number, radius: number): [number, number][] {
  if (shape === 'circle') {
    return Array.from({ length: 48 }, (_, i) => {
      const angle = (i / 48) * Math.PI * 2 - Math.PI / 2;
      return [center + Math.cos(angle) * radius, center + Math.sin(angle) * radius];
    });
  }
  if (shape === 'square') {
    const r = radius * 0.86;
    return [
      [center - r, center - r],
      [center + r, center - r],
      [center + r, center + r],
      [center - r, center + r],
    ];
  }
  if (shape === 'diamond') {
    return [
      [center, center - radius],
      [center + radius, center],
      [center, center + radius],
      [center - radius, center],
    ];
  }
  return [
    [center, center - radius * 0.95],
    [center + radius, center + radius * 0.8],
    [center - radius, center + radius * 0.8],
  ];
}

function walk(points: readonly [number, number][], count: number): [number, number][] {
  const closed = [...points, points[0]];
  const lengths = closed
    .slice(1)
    .map((point, i) => Math.hypot(point[0] - closed[i][0], point[1] - closed[i][1]));
  const total = lengths.reduce((sum, length) => sum + length, 0);
  return Array.from({ length: count }, (_, k) => {
    let rest = (k / count) * total;
    for (let i = 0; i < lengths.length; i += 1) {
      if (rest <= lengths[i]) {
        const t = rest / lengths[i];
        return [
          closed[i][0] + (closed[i + 1][0] - closed[i][0]) * t,
          closed[i][1] + (closed[i + 1][1] - closed[i][1]) * t,
        ];
      }
      rest -= lengths[i];
    }
    return points[0];
  });
}

const PART_COUNT: Readonly<Record<ShapeId, number>> = {
  square: 12,
  triangle: 12,
  circle: 12,
  diamond: 12,
};

export function CompoundFigure({ whole, part }: { whole: ShapeId; part: ShapeId }) {
  return (
    <svg viewBox="0 0 120 120" aria-hidden="true" className="h-full w-full">
      {walk(outline(whole, 60, 47), PART_COUNT[whole]).map(([x, y]) => (
        <polygon
          key={`${x.toFixed(2)}-${y.toFixed(2)}`}
          points={outline(part, 0, 7.6)
            .map(([px, py]) => `${(px + x).toFixed(2)},${(py + y).toFixed(2)}`)
            .join(' ')}
          fill="currentColor"
        />
      ))}
    </svg>
  );
}

function regularFigure(seed: number): ReactNode {
  const kind = seed % 6;
  const polygon = (sides: number, radius: number, turn = 0) =>
    Array.from({ length: sides }, (_, i) => {
      const angle = (i / sides) * Math.PI * 2 - Math.PI / 2 + turn;
      return `${(60 + Math.cos(angle) * radius).toFixed(2)},${(60 + Math.sin(angle) * radius).toFixed(2)}`;
    }).join(' ');
  if (kind === 0) return [44, 30, 16].map((r) => <circle key={r} cx="60" cy="60" r={r} />);
  if (kind === 1) return [46, 28].map((r) => <polygon key={r} points={polygon(6, r)} />);
  if (kind === 2)
    return [22, 41, 60, 79, 98].map((y) => <path key={y} d={`M18 ${y}H102`} />);
  if (kind === 3)
    return (
      <>
        <rect x="18" y="18" width="84" height="84" />
        <path d="M18 60H102M60 18V102" />
      </>
    );
  if (kind === 4) return [48, 24].map((r) => <polygon key={r} points={polygon(3, r)} />);
  return (
    <>
      <circle cx="60" cy="60" r="44" />
      <polygon points={polygon(4, 44)} />
    </>
  );
}

/** Nepravidelná kresba: dvě propletené smyčky, větve a tečky různé velikosti. */
function tangledFigure(seed: number): ReactNode {
  const random = createRandom(seed * 7919);
  const loop = (count: number, inner: number, outer: number, step: number) => {
    const turn = random() * Math.PI * 2;
    const points = Array.from({ length: count }, (_, i) => {
      const angle = turn + i * step + (random() - 0.5) * 0.8;
      const radius = i % 2 === 0 ? outer - random() * 8 : inner + random() * 16;
      return [60 + Math.cos(angle) * radius, 60 + Math.sin(angle) * radius] as const;
    });
    const mid = (i: number) => {
      const a = points[i % count];
      const b = points[(i + 1) % count];
      return `${((a[0] + b[0]) / 2).toFixed(1)} ${((a[1] + b[1]) / 2).toFixed(1)}`;
    };
    const curve = points
      .map((_, i) => {
        const control = points[(i + 1) % count];
        return `Q${control[0].toFixed(1)} ${control[1].toFixed(1)} ${mid(i + 1)}`;
      })
      .join('');
    return `M${mid(0)}${curve}Z`;
  };
  const branches = Array.from({ length: 6 }, (_, i) => {
    const angle = (i / 6) * Math.PI * 2 + random();
    const from = 16 + random() * 16;
    const to = 40 + random() * 12;
    const bend = angle + (random() - 0.5) * 0.9;
    return {
      id: i,
      x1: 60 + Math.cos(angle) * from,
      y1: 60 + Math.sin(angle) * from,
      x2: 60 + Math.cos(bend) * to,
      y2: 60 + Math.sin(bend) * to,
      r: 2 + random() * 4.5,
      filled: random() > 0.4,
    };
  });
  return (
    <>
      <path d={loop(9, 14, 58, 1.7)} strokeWidth="2.4" />
      <path d={loop(7, 8, 44, 2.6)} strokeWidth="1.8" />
      {branches.map((branch) => (
        <g key={branch.id}>
          <path
            d={`M${branch.x1.toFixed(1)} ${branch.y1.toFixed(1)}L${branch.x2.toFixed(1)} ${branch.y2.toFixed(1)}`}
            strokeWidth="1.8"
          />
          <circle
            cx={branch.x2}
            cy={branch.y2}
            r={branch.r}
            strokeWidth="1.8"
            fill={branch.filled ? 'currentColor' : 'none'}
          />
        </g>
      ))}
    </>
  );
}

function LineFigure({ seed, tangled }: { seed: number; tangled: boolean }) {
  return (
    <svg
      viewBox="0 0 120 120"
      aria-hidden="true"
      className="h-full w-full"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      {tangled ? tangledFigure(seed) : regularFigure(seed)}
    </svg>
  );
}

const SKY = '#D9ECF5';
const DUSK = '#38506B';
const HILL = '#A9CF90';
const HILL_DARK = '#7FB069';
const PINE = '#2F6B45';
const PATH = '#EFD9A7';
const ROCK = '#9A9A92';
const INK = '#26332B';
const WATER = '#8CC3E4';

function Pine({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <path
      d={`M${x} ${y - 30 * s}l${9 * s} ${16 * s}h${-5 * s}l${8 * s} ${14 * s}h${-24 * s}l${8 * s} ${-14 * s}h${-5 * s}z`}
      fill={PINE}
    />
  );
}

function Person({ x, y, color, s = 1 }: { x: number; y: number; color: string; s?: number }) {
  return (
    <g>
      <circle cx={x} cy={y - 19 * s} r={4.5 * s} fill="#E9BE98" />
      <path
        d={`M${x - 6 * s} ${y}v${-9 * s}a${6 * s} ${6 * s} 0 0 1 ${12 * s} 0v${9 * s}z`}
        fill={color}
      />
    </g>
  );
}

const SCENES: Readonly<Record<SceneId, ReactNode>> = {
  valley: (
    <>
      <rect width="200" height="150" fill={SKY} />
      <path d="M0 70Q50 40 100 66T200 60V150H0z" fill={HILL} />
      <path d="M0 96Q70 78 200 92V150H0z" fill={HILL_DARK} />
      <path d="M78 150Q88 118 104 106T112 86L118 86Q124 104 118 114T132 150z" fill={PATH} />
      <Pine x={32} y={104} />
      <Pine x={52} y={112} s={1.2} />
      <Pine x={166} y={108} s={1.1} />
      <path d="M150 130h22M150 137h22M154 126v16M168 126v16" stroke={INK} strokeWidth="2.5" />
    </>
  ),
  ridge: (
    <>
      <rect width="200" height="150" fill={SKY} />
      <path d="M0 150L0 118 44 84 66 96 104 34 128 66 150 48 200 104V150z" fill={ROCK} />
      <path d="M104 34L128 66 150 48 200 104V150H112z" fill="#7C7C76" />
      <path d="M92 53L104 34 116 50 108 48 103 56z" fill="#fff" />
      <path
        d="M10 126L44 94 66 104 100 48 128 74 150 58 192 106"
        fill="none"
        stroke="#D4141C"
        strokeWidth="3"
        strokeDasharray="7 5"
      />
      <Person x={104} y={36} color="#1F63B5" s={0.8} />
    </>
  ),
  campfire: (
    <>
      <rect width="200" height="150" fill={DUSK} />
      <circle cx="166" cy="26" r="9" fill="#F5EBC0" />
      <path d="M0 102Q100 84 200 102V150H0z" fill="#29483A" />
      <circle cx="100" cy="112" r="36" fill="#F2A33A" opacity=".22" />
      <path d="M100 92q14 14 8 26h-16q-6-12 8-26z" fill="#F28C28" />
      <path d="M100 103q7 8 4 15h-8q-3-7 4-15z" fill="#FFE08A" />
      <path d="M84 124l32-5M84 119l32 5" stroke="#6B4A2B" strokeWidth="4" strokeLinecap="round" />
      <Person x={48} y={126} color="#D4141C" s={1.25} />
      <Person x={66} y={112} color="#F4C300" />
      <Person x={134} y={112} color="#5C9DEB" />
      <Person x={152} y={126} color="#84CF9A" s={1.25} />
      <Person x={100} y={90} color="#E39468" s={0.85} />
    </>
  ),
  tent: (
    <>
      <rect width="200" height="150" fill={DUSK} />
      <circle cx="40" cy="28" r="10" fill="#F5EBC0" />
      <path d="M0 82Q60 60 120 78T200 70V110H0z" fill="#29483A" />
      <path d="M0 106H200V150H0z" fill="#4E7E9E" />
      <path d="M0 118Q60 100 128 112T200 104V96H0z" fill="#33584A" />
      <path d="M118 104l24-34 24 34z" fill="#E8A33A" />
      <path d="M142 70l8 34h-16z" fill="#7A4A1E" />
      <Pine x={182} y={100} s={1.3} />
      <Pine x={98} y={96} s={0.9} />
      <path d="M32 128h18M58 136h26M24 141h14" stroke="#F5EBC0" strokeWidth="2" opacity=".6" />
    </>
  ),
  garden: (
    <>
      <rect width="200" height="150" fill={SKY} />
      <path d="M0 56H200V150H0z" fill={HILL} />
      <path d="M12 60h176M12 50h176" stroke="#fff" strokeWidth="4" />
      <path
        d="M20 44v20M44 44v20M68 44v20M92 44v20M116 44v20M140 44v20M164 44v20M186 44v20"
        stroke="#fff"
        strokeWidth="4"
      />
      {[78, 100, 122, 144].map((y) => (
        <g key={y}>
          <path d={`M14 ${y}H186`} stroke="#8A6239" strokeWidth="9" />
          {[24, 48, 72, 96, 120, 144, 168].map((x) => (
            <circle key={x} cx={x + 4} cy={y - 5} r="6" fill={PINE} />
          ))}
        </g>
      ))}
    </>
  ),
  meadow: (
    <>
      <rect width="200" height="150" fill={SKY} />
      <path d="M0 62Q60 44 120 58T200 50V150H0z" fill={HILL} />
      {Array.from({ length: 58 }, (_, i) => {
        const x = (i * 37) % 200;
        const y = 74 + ((i * 53) % 72);
        const lean = ((i * 17) % 11) - 5;
        return (
          <g key={i}>
            <path
              d={`M${x} ${y}q${lean / 2} -8 ${lean} -15`}
              stroke={i % 2 ? PINE : HILL_DARK}
              strokeWidth="2"
              fill="none"
            />
            {i % 3 === 0 ? (
              <circle
                cx={x + lean}
                cy={y - 16}
                r="3.6"
                fill={['#D4141C', '#F4C300', '#fff', '#8E6BBF'][i % 4]}
              />
            ) : null}
          </g>
        );
      })}
    </>
  ),
  cottage: (
    <>
      <rect width="200" height="150" fill="#51677F" />
      <path d="M0 84Q80 62 200 82V150H0z" fill="#3B6349" />
      <path d="M62 78h76v44H62z" fill="#8A6239" />
      <path d="M52 80l48-34 48 34z" fill="#5A3A24" />
      <path d="M124 50v-16h10v24z" fill="#7C7C76" />
      <path d="M129 30q8-7 2-14t4-12" fill="none" stroke="#D8DDE2" strokeWidth="3" />
      <path d="M72 90h16v14H72zM112 90h16v14h-16z" fill="#FFD766" />
      <path d="M94 96h12v26H94z" fill="#3E2716" />
      <path d="M94 122Q90 136 76 150H122Q112 136 106 122z" fill={PATH} opacity=".8" />
      <Pine x={28} y={114} s={1.5} />
      <Pine x={174} y={114} s={1.4} />
    </>
  ),
  horizon: (
    <>
      <rect width="200" height="150" fill="#FBE3B5" />
      <circle cx="122" cy="62" r="18" fill="#F2A33A" />
      <path d="M0 66Q40 52 90 64T200 58V150H0z" fill="#B9C98A" />
      <path d="M0 84Q80 70 200 82V150H0z" fill={HILL_DARK} />
      <path
        d="M70 150Q96 122 84 106T112 86Q124 80 119 72L122 72Q132 82 120 90T106 108Q122 124 124 150z"
        fill={PATH}
      />
      <path d="M150 112Q172 104 200 110V126Q170 118 150 112z" fill={WATER} />
    </>
  ),
};

function SceneFigure({ scene }: { scene: SceneId }) {
  return (
    <svg viewBox="0 0 200 150" aria-hidden="true" className="block h-auto w-full">
      {SCENES[scene]}
    </svg>
  );
}

export function PictureSample({ item }: { item: PictureItem }) {
  if (item.content.kind !== 'triad') {
    return null;
  }
  return (
    <div
      role="img"
      aria-label={`Vzor: ${describeCompound(item.content.whole, item.content.part)}`}
      data-testid="exploration-sample"
      className="mx-auto h-32 w-32 text-[var(--ink-primary)] sm:h-40 sm:w-40">
      <CompoundFigure whole={item.content.whole} part={item.content.part} />
    </div>
  );
}

export function PictureOption({ item, option }: { item: PictureItem; option: number }) {
  const { content } = item;
  if (content.kind === 'scene') {
    return <SceneFigure scene={content.scenes[option]} />;
  }
  return (
    <span className="mx-auto block aspect-square w-full max-w-44 p-3">
      {content.kind === 'figure' ? (
        <LineFigure seed={content.seed} tangled={option === 1} />
      ) : option === 0 ? (
        <CompoundFigure whole={content.otherWhole} part={content.part} />
      ) : (
        <CompoundFigure whole={content.whole} part={content.otherPart} />
      )}
    </span>
  );
}
