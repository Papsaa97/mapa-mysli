import {
  CONTOUR_STEP,
  GRID_COLS,
  GRID_ROWS,
  MAP_WIDTH,
  WATER_LEVEL,
  buildTrail,
  getForestField,
  type Terrain,
} from '../../engine/terrain';

type Rgb = readonly [number, number, number];

interface MapInk {
  meadow: Rgb;
  forest: Rgb;
  summit: Rgb;
  water: Rgb;
  deepWater: Rgb;
  shade: Rgb;
  light: Rgb;
  contour: string;
  indexContour: string;
  shore: string;
  trail: string;
  trailCasing: string;
}

export const MAP_INKS: Readonly<Record<'light' | 'dark', MapInk>> = {
  light: {
    meadow: [250, 250, 236],
    forest: [196, 224, 170],
    summit: [240, 205, 150],
    water: [168, 212, 238],
    deepWater: [120, 180, 220],
    shade: [70, 74, 92],
    light: [255, 255, 250],
    contour: 'rgba(158, 98, 40, 0.42)',
    indexContour: 'rgba(146, 84, 28, 0.8)',
    shore: '#2F7DB5',
    trail: '#D4141C',
    trailCasing: 'rgba(255, 255, 255, 0.92)',
  },
  dark: {
    meadow: [44, 58, 47],
    forest: [28, 66, 45],
    summit: [122, 92, 52],
    water: [22, 58, 86],
    deepWater: [14, 40, 64],
    shade: [6, 10, 12],
    light: [150, 170, 140],
    contour: 'rgba(222, 170, 108, 0.32)',
    indexContour: 'rgba(232, 182, 120, 0.68)',
    shore: '#5FA8D8',
    trail: '#FF5148',
    trailCasing: 'rgba(12, 18, 14, 0.85)',
  },
};

function mix(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function step(from: number, to: number, value: number): number {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
}

let scratch: HTMLCanvasElement | null = null;

function paintGround(
  ctx: CanvasRenderingContext2D,
  terrain: Terrain,
  width: number,
  height: number,
  ink: MapInk,
  detail: number,
): void {
  const cols = (GRID_COLS - 1) * detail;
  const rows = (GRID_ROWS - 1) * detail;
  scratch ??= document.createElement('canvas');
  scratch.width = cols;
  scratch.height = rows;
  const sctx = scratch.getContext('2d');
  if (!sctx) {
    return;
  }
  const image = sctx.createImageData(cols, rows);
  const { heights } = terrain;
  const forest = getForestField();
  const data = image.data;

  // Osvětlení se počítá v uzlech mřížky a teprve pak prolíná, jinak by byly
  // na svazích vidět hrany jednotlivých buněk.
  const lightField = new Float32Array(heights.length);
  for (let row = 0; row < GRID_ROWS; row += 1) {
    const up = Math.max(0, row - 1) * GRID_COLS;
    const down = Math.min(GRID_ROWS - 1, row + 1) * GRID_COLS;
    for (let col = 0; col < GRID_COLS; col += 1) {
      const left = Math.max(0, col - 1);
      const right = Math.min(GRID_COLS - 1, col + 1);
      const own = row * GRID_COLS;
      const slopeX = (heights[own + right] - heights[own + left]) / 2;
      const slopeY = (heights[down + col] - heights[up + col]) / 2;
      lightField[own + col] = (slopeX + slopeY) * 11;
    }
  }

  for (let row = 0; row < rows; row += 1) {
    const gy = row / detail;
    const r0 = Math.floor(gy);
    const ty = gy - r0;
    for (let col = 0; col < cols; col += 1) {
      const gx = col / detail;
      const c0 = Math.floor(gx);
      const tx = gx - c0;
      const i = r0 * GRID_COLS + c0;
      const h00 = heights[i];
      const h10 = heights[i + 1];
      const h01 = heights[i + GRID_COLS];
      const h11 = heights[i + GRID_COLS + 1];
      const h = (h00 * (1 - tx) + h10 * tx) * (1 - ty) + (h01 * (1 - tx) + h11 * tx) * ty;
      const o = (row * cols + col) * 4;
      data[o + 3] = 255;

      if (h < WATER_LEVEL) {
        const depth = step(0, 0.11, WATER_LEVEL - h);
        data[o] = mix(ink.water[0], ink.deepWater[0], depth);
        data[o + 1] = mix(ink.water[1], ink.deepWater[1], depth);
        data[o + 2] = mix(ink.water[2], ink.deepWater[2], depth);
        continue;
      }

      // Světlo od severozápadu, jak je na mapách zvykem.
      const lit =
        (lightField[i] * (1 - tx) + lightField[i + 1] * tx) * (1 - ty) +
        (lightField[i + GRID_COLS] * (1 - tx) +
          lightField[i + GRID_COLS + 1] * tx) *
          ty;
      const f =
        (forest[i] * (1 - tx) + forest[i + 1] * tx) * (1 - ty) +
        (forest[i + GRID_COLS] * (1 - tx) + forest[i + GRID_COLS + 1] * tx) * ty;
      const wood = step(0.475, 0.505, f) * (1 - step(0.72, 0.9, h));
      const top = step(0.6, 1.08, h);
      for (let channel = 0; channel < 3; channel += 1) {
        let value = mix(ink.meadow[channel], ink.forest[channel], wood);
        value = mix(value, ink.summit[channel], top * 0.75);
        value =
          lit < 0
            ? mix(value, ink.shade[channel], Math.min(0.5, -lit * 0.75))
            : mix(value, ink.light[channel], Math.min(0.55, lit * 0.6));
        data[o + channel] = value;
      }
    }
  }
  sctx.putImageData(image, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(scratch, 0, 0, width, height);
}

function traceLevels(
  heights: Float32Array,
  width: number,
  height: number,
  onSegment: (level: number, x1: number, y1: number, x2: number, y2: number) => void,
  levelOf: (index: number) => number,
  indexBelow: (value: number) => number,
): void {
  const sx = width / (GRID_COLS - 1);
  const sy = height / (GRID_ROWS - 1);
  for (let row = 0; row < GRID_ROWS - 1; row += 1) {
    for (let col = 0; col < GRID_COLS - 1; col += 1) {
      const i = row * GRID_COLS + col;
      const a = heights[i];
      const b = heights[i + 1];
      const c = heights[i + GRID_COLS + 1];
      const d = heights[i + GRID_COLS];
      const low = Math.min(a, b, c, d);
      const high = Math.max(a, b, c, d);
      for (let n = indexBelow(low) + 1; n <= indexBelow(high); n += 1) {
        const level = levelOf(n);
        const points: number[] = [];
        if (a < level !== b < level) {
          points.push(col + (level - a) / (b - a), row);
        }
        if (b < level !== c < level) {
          points.push(col + 1, row + (level - b) / (c - b));
        }
        if (d < level !== c < level) {
          points.push(col + (level - d) / (c - d), row + 1);
        }
        if (a < level !== d < level) {
          points.push(col, row + (level - a) / (d - a));
        }
        for (let p = 0; p + 3 < points.length; p += 4) {
          onSegment(n, points[p] * sx, points[p + 1] * sy, points[p + 2] * sx, points[p + 3] * sy);
        }
      }
    }
  }
}

export interface DrawTerrainOptions {
  theme: 'light' | 'dark';
  /** Hrubší kresba pro plynulou animaci. */
  fast?: boolean;
  showTrail?: boolean;
}

export function drawTerrain(
  ctx: CanvasRenderingContext2D,
  terrain: Terrain,
  width: number,
  height: number,
  { theme, fast = false, showTrail = true }: DrawTerrainOptions,
): void {
  const ink = MAP_INKS[theme];
  const unit = width / MAP_WIDTH;
  paintGround(ctx, terrain, width, height, ink, fast ? 2 : 6);

  const thin = new Path2D();
  const thick = new Path2D();
  const shore = new Path2D();
  traceLevels(
    terrain.heights,
    width,
    height,
    (n, x1, y1, x2, y2) => {
      const path = n % 5 === 0 ? thick : thin;
      path.moveTo(x1, y1);
      path.lineTo(x2, y2);
    },
    (n) => WATER_LEVEL + n * CONTOUR_STEP,
    (value) => Math.max(0, Math.ceil((value - WATER_LEVEL) / CONTOUR_STEP) - 1),
  );
  traceLevels(
    terrain.heights,
    width,
    height,
    (_n, x1, y1, x2, y2) => {
      shore.moveTo(x1, y1);
      shore.lineTo(x2, y2);
    },
    () => WATER_LEVEL,
    (value) => (value < WATER_LEVEL ? 0 : 1),
  );

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = ink.contour;
  ctx.lineWidth = unit * 0.2;
  ctx.stroke(thin);
  ctx.strokeStyle = ink.indexContour;
  ctx.lineWidth = unit * 0.3;
  ctx.stroke(thick);
  ctx.strokeStyle = ink.shore;
  ctx.lineWidth = unit * 0.36;
  ctx.stroke(shore);

  if (showTrail) {
    const trail = buildTrail(terrain);
    if (trail.length > 2) {
      const path = new Path2D();
      path.moveTo(trail[0].x * unit, trail[0].y * unit);
      for (let i = 1; i < trail.length - 1; i += 1) {
        const mx = ((trail[i].x + trail[i + 1].x) / 2) * unit;
        const my = ((trail[i].y + trail[i + 1].y) / 2) * unit;
        path.quadraticCurveTo(trail[i].x * unit, trail[i].y * unit, mx, my);
      }
      const last = trail[trail.length - 1];
      path.lineTo(last.x * unit, last.y * unit);
      ctx.strokeStyle = ink.trailCasing;
      ctx.lineWidth = unit * 1.5;
      ctx.stroke(path);
      ctx.strokeStyle = ink.trail;
      ctx.lineWidth = unit * 0.75;
      ctx.stroke(path);
    }
  }
}
