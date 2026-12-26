import { AXIS_MAP } from '../../data/questions';
import { buildPortrait } from '../../engine/portrait';
import { MAP_HEIGHT, MAP_WIDTH, buildTerrain } from '../../engine/terrain';
import type { MindMapReport } from '../../types/mindMap';
import { drawTerrain } from './drawTerrain';

const POSTER_WIDTH = 1080;
const POSTER_HEIGHT = 1920;
const MARGIN = 54;

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    const candidate = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(candidate).width > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  }
  if (line) {
    lines.push(line);
  }
  return lines;
}

function drawTrailMark(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
): void {
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(x, y, size, size);
  ctx.fillStyle = '#D4141C';
  ctx.fillRect(x, y + size / 3, size, size / 3);
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.3)';
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, size, size);
}

/** Vykreslí mapu na výšku ve formátu příběhu na sociální sítě. */
export async function renderMapPoster(
  report: MindMapReport,
  name: string,
): Promise<Blob | null> {
  const canvas = document.createElement('canvas');
  canvas.width = POSTER_WIDTH;
  canvas.height = POSTER_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return null;
  }
  try {
    await Promise.all([
      document.fonts.load('600 80px "Barlow Condensed"', 'Řádž'),
      document.fonts.load('400 34px "Barlow"', 'Řádž'),
    ]);
  } catch {
    // Bez písma se plakát vykreslí náhradním, obsah zůstává stejný.
  }

  const display = '"Barlow Condensed", "Arial Narrow", sans-serif';
  const body = '"Barlow", sans-serif';
  const { primary } = report.synthesis.archetypeMatch;

  ctx.fillStyle = '#EFF4E8';
  ctx.fillRect(0, 0, POSTER_WIDTH, POSTER_HEIGHT);

  drawTrailMark(ctx, MARGIN, 58, 54);
  ctx.fillStyle = '#18261D';
  ctx.textBaseline = 'alphabetic';
  ctx.font = `600 50px ${display}`;
  ctx.fillText(name ? `Mapa Mysli: ${name}` : 'Mapa Mysli', MARGIN + 74, 101);

  const mapWidth = POSTER_WIDTH - MARGIN * 2;
  const mapHeight = (mapWidth * MAP_HEIGHT) / MAP_WIDTH;
  const mapTop = 150;
  const terrain = buildTerrain(report.scoring.profileVector);
  ctx.save();
  ctx.translate(MARGIN, mapTop);
  ctx.beginPath();
  ctx.rect(0, 0, mapWidth, mapHeight);
  ctx.clip();
  drawTerrain(ctx, terrain, mapWidth, mapHeight, { theme: 'light' });

  ctx.textAlign = 'center';
  ctx.lineJoin = 'round';
  for (const peak of terrain.peaks) {
    const x = (peak.x / MAP_WIDTH) * mapWidth;
    const y = (peak.y / MAP_HEIGHT) * mapHeight;
    ctx.beginPath();
    ctx.moveTo(x, y - 14);
    ctx.lineTo(x + 14, y + 10);
    ctx.lineTo(x - 14, y + 10);
    ctx.closePath();
    ctx.strokeStyle = '#FBFCF2';
    ctx.lineWidth = 7;
    ctx.stroke();
    ctx.fillStyle = '#17231B';
    ctx.fill();

    for (const [text, size, offset] of [
      [peak.name, 48, 54],
      [`${peak.percent}\u00A0%`, 38, 92],
    ] as const) {
      ctx.font = `600 ${size}px ${display}`;
      const half = ctx.measureText(text).width / 2 + 12;
      const tx = Math.min(mapWidth - half, Math.max(half, x));
      ctx.strokeStyle = '#FBFCF2';
      ctx.lineWidth = 9;
      ctx.strokeText(text, tx, y + offset);
      ctx.fillText(text, tx, y + offset);
    }
  }
  ctx.restore();
  ctx.strokeStyle = '#18261D';
  ctx.lineWidth = 3;
  ctx.strokeRect(MARGIN, mapTop, mapWidth, mapHeight);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#18261D';
  let y = mapTop + mapHeight + 104;
  ctx.font = `600 98px ${display}`;
  ctx.fillText(primary.name, MARGIN, y, mapWidth);
  ctx.font = `400 37px ${body}`;
  ctx.fillStyle = '#4A5A4E';
  y += 60;
  for (const line of wrapLines(ctx, primary.subtitle, mapWidth).slice(0, 3)) {
    ctx.fillText(line, MARGIN, y);
    y += 48;
  }

  const strongest = terrain.peaks[0];
  if (strongest) {
    ctx.font = `700 34px ${body}`;
    ctx.fillStyle = '#1D6038';
    ctx.fillText(
      `Nejvyšší vrchol: ${AXIS_MAP[strongest.axisId][strongest.side === 'left' ? 'leftPole' : 'rightPole'].label}`,
      MARGIN,
      y + 22,
      mapWidth,
    );
    y += 50;
  }
  ctx.font = `700 34px ${body}`;
  ctx.fillStyle = '#1D6038';
  ctx.fillText(
    `Temperament: ${buildPortrait(report.scoring.profileVector, report.exploration).temperament.headline.toLocaleLowerCase('cs')}`,
    MARGIN,
    y + 22,
    mapWidth,
  );
  ctx.font = `400 32px ${body}`;
  ctx.fillStyle = '#4A5A4E';
  ctx.fillText(`Nakreslete si svou: ${window.location.host}`, MARGIN, POSTER_HEIGHT - 58, mapWidth);

  return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
}
