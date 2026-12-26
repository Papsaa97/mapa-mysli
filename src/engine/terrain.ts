import { AXIS_MAP } from '../data/questions';
import {
  AXIS_IDS,
  type AxisId,
  type AxisProfileVector,
  type PoleSide,
} from '../types/mindMap';
import { createRandom } from './random';

/**
 * Krajina je pro všechny stejně rozvržená: každý z 16 pólů má na mapě pevné
 * místo a protipóly leží přesně naproti sobě. Lidé se liší tím, kde se jim
 * zvedají hory a kde leží voda, takže dvě mapy jdou porovnat pouhým okem.
 */
export const MAP_WIDTH = 100;
export const MAP_HEIGHT = 125;
export const GRID_COLS = 121;
export const GRID_ROWS = 151;
export const WATER_LEVEL = 0.17;
export const CONTOUR_STEP = 0.052;

export interface PolePlace {
  key: string;
  axisId: AxisId;
  side: PoleSide;
  name: string;
  x: number;
  y: number;
}

const PLACE_NAMES: Readonly<Record<AxisId, Record<PoleSide, string>>> = {
  honesty: { left: 'Férovost', right: 'Ambice' },
  emotionality: { left: 'Klid', right: 'Citlivost' },
  extraversion: { left: 'Samota', right: 'Společnost' },
  agreeableness: { left: 'Přímost', right: 'Smířlivost' },
  conscientiousness: { left: 'Volnost', right: 'Řád' },
  openness: { left: 'Praxe', right: 'Zvídavost' },
  cognitiveStyle: { left: 'Rozbor', right: 'Intuice' },
  riskAppetite: { left: 'Opatrnost', right: 'Odvaha' },
};

/**
 * Poloha levého pólu vůči středu mapy; pravý pól leží zrcadlově naproti.
 * Rozestupy hlídají, aby se žádné dva popisky nikdy nepřekryly.
 */
const PLACE_OFFSETS: Readonly<Record<AxisId, readonly [number, number]>> = {
  honesty: [-36, -23],
  emotionality: [19, -2],
  extraversion: [-35, -47],
  agreeableness: [36, -27],
  conscientiousness: [12, -45],
  openness: [1, 19],
  cognitiveStyle: [-11, -51],
  riskAppetite: [-37, 51],
};

export const POLE_PLACES: readonly PolePlace[] = AXIS_IDS.flatMap((axisId) => {
  const [dx, dy] = PLACE_OFFSETS[axisId];
  return (['left', 'right'] as const).map((side) => {
    const sign = side === 'left' ? 1 : -1;
    return {
      key: `${axisId}-${side}`,
      axisId,
      side,
      name: PLACE_NAMES[axisId][side],
      x: MAP_WIDTH / 2 + dx * sign,
      y: MAP_HEIGHT / 2 + dy * sign,
    };
  });
});

export interface TerrainPeak extends PolePlace {
  /** Podíl převažujícího pólu, 50–100. */
  percent: number;
}

export interface Terrain {
  heights: Float32Array;
  peaks: TerrainPeak[];
}

export function polePercent(
  vector: AxisProfileVector,
  axisId: AxisId,
  side: PoleSide,
): number {
  const score = Math.min(100, Math.max(0, vector[axisId]));
  return AXIS_MAP[axisId].highScorePole === side ? score : 100 - score;
}

export function findPeaks(vector: AxisProfileVector, minPercent = 56): TerrainPeak[] {
  return POLE_PLACES.map((place) => ({
    ...place,
    percent: Math.round(polePercent(vector, place.axisId, place.side)),
  }))
    .filter((peak) => peak.percent >= minPercent)
    .sort((a, b) => b.percent - a.percent);
}

function smooth(t: number): number {
  return t * t * t * (t * (t * 6 - 15) + 10);
}

function createNoise(seed: number): (x: number, y: number) => number {
  const random = createRandom(seed);
  const size = 64;
  const lattice = Float32Array.from({ length: size * size }, () => random());
  const at = (x: number, y: number) =>
    lattice[(((y % size) + size) % size) * size + (((x % size) + size) % size)];
  return (u, v) => {
    // Pootočení mřížky šumu, aby v krajině nevznikaly vodorovné a svislé hrany.
    const x = u * 0.83 - v * 0.56;
    const y = u * 0.56 + v * 0.83;
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const tx = smooth(x - x0);
    const ty = smooth(y - y0);
    const top = at(x0, y0) * (1 - tx) + at(x0 + 1, y0) * tx;
    const bottom = at(x0, y0 + 1) * (1 - tx) + at(x0 + 1, y0 + 1) * tx;
    return top * (1 - ty) + bottom * ty;
  };
}

interface StaticFields {
  base: Float32Array;
  rough: Float32Array;
  forest: Float32Array;
  bumps: { place: PolePlace; hill: Float32Array; basin: Float32Array }[];
}

let cachedFields: StaticFields | null = null;

function getStaticFields(): StaticFields {
  if (cachedFields) {
    return cachedFields;
  }
  const length = GRID_COLS * GRID_ROWS;
  const base = new Float32Array(length);
  const rough = new Float32Array(length);
  const forest = new Float32Array(length);
  const broad = createNoise(11);
  const fine = createNoise(29);
  const woods = createNoise(47);
  const warp = createNoise(83);

  const bumps = POLE_PLACES.map((place) => ({
    place,
    hill: new Float32Array(length),
    basin: new Float32Array(length),
  }));

  for (let row = 0; row < GRID_ROWS; row += 1) {
    for (let col = 0; col < GRID_COLS; col += 1) {
      const index = row * GRID_COLS + col;
      const x = (col / (GRID_COLS - 1)) * MAP_WIDTH;
      const y = (row / (GRID_ROWS - 1)) * MAP_HEIGHT;
      base[index] =
        0.25 +
        broad(x / 21, y / 21) * 0.12 +
        fine(x / 9, y / 9) * 0.045 +
        fine(x / 4.2 + 9, y / 4.2) * 0.014;
      const ridge = 1 - Math.abs(fine(x / 8.5 + 20, y / 8.5 + 7) * 2 - 1);
      rough[index] =
        (ridge - 0.5) * 0.4 + (fine(x / 3.6, y / 3.6 + 31) - 0.5) * 0.22;
      forest[index] =
        woods(x / 11, y / 11) * 0.62 +
        woods(x / 4.6 + 13, y / 4.6) * 0.28 +
        woods(x / 2 + 5, y / 2 + 3) * 0.1;

      // Zvlnění souřadnic: vrcholy pak nejsou kruhové kopečky.
      const wx = x + (warp(x / 13, y / 13) - 0.5) * 17;
      const wy = y + (warp(x / 13 + 30, y / 13 + 17) - 0.5) * 17;
      for (const bump of bumps) {
        const px = bump.place.x + (warp(bump.place.x / 13, bump.place.y / 13) - 0.5) * 17;
        const py =
          bump.place.y +
          (warp(bump.place.x / 13 + 30, bump.place.y / 13 + 17) - 0.5) * 17;
        const d2 = (wx - px) ** 2 + (wy - py) ** 2;
        bump.hill[index] =
          0.62 * Math.exp(-d2 / (2 * 11.5 ** 2)) + 0.38 * Math.exp(-d2 / (2 * 5 ** 2));
        bump.basin[index] = Math.exp(-d2 / (2 * 8.5 ** 2));
      }
    }
  }
  cachedFields = { base, rough, forest, bumps };
  return cachedFields;
}

export function getForestField(): Float32Array {
  return getStaticFields().forest;
}

/** `relief` 0–1 dovoluje krajinu plynule vyzvednout z roviny. */
export function buildTerrain(vector: AxisProfileVector, relief = 1): Terrain {
  const fields = getStaticFields();
  const heights = Float32Array.from(fields.base);
  for (const bump of fields.bumps) {
    const lean =
      ((polePercent(vector, bump.place.axisId, bump.place.side) - 50) / 50) * relief;
    if (Math.abs(lean) < 0.005) {
      continue;
    }
    if (lean > 0) {
      const gain = lean ** 0.9 * 0.74;
      for (let i = 0; i < heights.length; i += 1) {
        const hill = bump.hill[i];
        if (hill > 0.004) {
          heights[i] += gain * hill * (1 + fields.rough[i] * (1 - hill));
        }
      }
    } else {
      const depth = -lean * 0.42;
      for (let i = 0; i < heights.length; i += 1) {
        heights[i] -= depth * bump.basin[i];
      }
    }
  }
  return { heights, peaks: findPeaks(vector) };
}

export function sampleGrid(field: Float32Array, x: number, y: number): number {
  const gx = Math.min(GRID_COLS - 1.001, Math.max(0, (x / MAP_WIDTH) * (GRID_COLS - 1)));
  const gy = Math.min(GRID_ROWS - 1.001, Math.max(0, (y / MAP_HEIGHT) * (GRID_ROWS - 1)));
  const col = Math.floor(gx);
  const row = Math.floor(gy);
  const tx = gx - col;
  const ty = gy - row;
  const i = row * GRID_COLS + col;
  return (
    (field[i] * (1 - tx) + field[i + 1] * tx) * (1 - ty) +
    (field[i + GRID_COLS] * (1 - tx) + field[i + GRID_COLS + 1] * tx) * ty
  );
}

export interface MapPoint {
  x: number;
  y: number;
}

const TRAIL_STRIDE = 2;

/** Nejschůdnější cesta mezi dvěma body: vyhýbá se vodě a prudkým svahům. */
function findPath(heights: Float32Array, from: MapPoint, to: MapPoint): MapPoint[] {
  const cols = Math.floor((GRID_COLS - 1) / TRAIL_STRIDE) + 1;
  const rows = Math.floor((GRID_ROWS - 1) / TRAIL_STRIDE) + 1;
  const toNode = (point: MapPoint) =>
    Math.round((point.y / MAP_HEIGHT) * (rows - 1)) * cols +
    Math.round((point.x / MAP_WIDTH) * (cols - 1));
  const heightAt = (node: number) =>
    heights[
      Math.floor(node / cols) * TRAIL_STRIDE * GRID_COLS + (node % cols) * TRAIL_STRIDE
    ];
  const start = toNode(from);
  const goal = toNode(to);
  const cost = new Float64Array(cols * rows).fill(Infinity);
  const previous = new Int32Array(cols * rows).fill(-1);
  const heap: [number, number][] = [[0, start]];
  cost[start] = 0;

  const wander = getStaticFields().rough;

  const push = (item: [number, number]) => {
    heap.push(item);
    let i = heap.length - 1;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (heap[parent][0] <= heap[i][0]) break;
      [heap[parent], heap[i]] = [heap[i], heap[parent]];
      i = parent;
    }
  };
  const pop = (): [number, number] => {
    const top = heap[0];
    const last = heap.pop()!;
    if (heap.length > 0) {
      heap[0] = last;
      let i = 0;
      for (;;) {
        const l = i * 2 + 1;
        const r = l + 1;
        let m = i;
        if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
        if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
        if (m === i) break;
        [heap[m], heap[i]] = [heap[i], heap[m]];
        i = m;
      }
    }
    return top;
  };

  while (heap.length > 0) {
    const [distance, node] = pop();
    if (node === goal) break;
    if (distance > cost[node]) continue;
    const col = node % cols;
    const row = Math.floor(node / cols);
    for (let dr = -1; dr <= 1; dr += 1) {
      for (let dc = -1; dc <= 1; dc += 1) {
        if ((dr === 0 && dc === 0) || col + dc < 1 || col + dc >= cols - 1) continue;
        if (row + dr < 1 || row + dr >= rows - 1) continue;
        const next = (row + dr) * cols + col + dc;
        const height = heightAt(next);
        const climb = Math.abs(height - heightAt(node));
        const water = height < WATER_LEVEL + 0.015 ? 14 : 0;
        const detour =
          1 +
          Math.abs(
            wander[
              (row + dr) * TRAIL_STRIDE * GRID_COLS + (col + dc) * TRAIL_STRIDE
            ],
          ) *
            5;
        const total =
          distance + Math.hypot(dc, dr) * detour + climb * 40 + water;
        if (total < cost[next]) {
          cost[next] = total;
          previous[next] = node;
          push([total, next]);
        }
      }
    }
  }

  const path: MapPoint[] = [];
  for (let node = goal; node !== -1; node = previous[node]) {
    path.push({
      x: ((node % cols) / (cols - 1)) * MAP_WIDTH,
      y: (Math.floor(node / cols) / (rows - 1)) * MAP_HEIGHT,
    });
    if (node === start) break;
  }
  path.reverse();
  if (path.length === 0) {
    return path;
  }
  path[0] = { x: from.x, y: from.y };
  path[path.length - 1] = { x: to.x, y: to.y };
  return smoothPath(path);
}

/** Klouzavý průměr zahladí schodky mřížky, konce cesty nechá na vrcholech. */
function smoothPath(path: MapPoint[]): MapPoint[] {
  let points = path;
  for (let pass = 0; pass < 3; pass += 1) {
    points = points.map((point, i) => {
      if (i === 0 || i === points.length - 1) {
        return point;
      }
      const before = points[i - 1];
      const after = points[i + 1];
      return {
        x: (before.x + point.x * 2 + after.x) / 4,
        y: (before.y + point.y * 2 + after.y) / 4,
      };
    });
  }
  return points;
}

/** Hřebenovka: červená trasa přes nejvyšší vrcholy od nejvyššího dál. */
export function buildTrail(terrain: Terrain, maxPeaks = 4): MapPoint[] {
  const remaining = terrain.peaks.slice(0, maxPeaks);
  if (remaining.length < 2) {
    return [];
  }
  let current = remaining.shift()!;
  const trail: MapPoint[] = [];
  while (remaining.length > 0) {
    const origin = current;
    remaining.sort(
      (a, b) =>
        Math.hypot(a.x - origin.x, a.y - origin.y) -
        Math.hypot(b.x - origin.x, b.y - origin.y),
    );
    const next = remaining.shift()!;
    const leg = findPath(terrain.heights, current, next);
    trail.push(...(trail.length > 0 ? leg.slice(1) : leg));
    current = next;
  }
  return trail;
}
