import { describe, expect, it } from 'vitest';
import { QUESTIONS, getDemoAnswers } from '../../src/data/questions';
import { ARCHETYPES, buildMindMapReport, matchArchetype } from '../../src/engine/archetypes';
import { comparePair, summarizePair } from '../../src/engine/pair';
import { buildPortrait } from '../../src/engine/portrait';
import { createRandom } from '../../src/engine/random';
import { reviewAnswers, summarizeReliability } from '../../src/engine/reliability';
import { scoreAssessment } from '../../src/engine/scoring';
import {
  GRID_COLS,
  POLE_PLACES,
  WATER_LEVEL,
  buildTerrain,
  buildTrail,
  findPeaks,
  sampleGrid,
} from '../../src/engine/terrain';
import {
  AXIS_IDS,
  type AnswerMap,
  type AxisProfileVector,
  type LikertValue,
} from '../../src/types/mindMap';
import { exportReportToMarkdown } from '../../src/utils/export';
import {
  buildShareUrl,
  cleanShareName,
  decodeSharedProfile,
  encodeSharedProfile,
  readSharedHash,
} from '../../src/utils/share';

function vectorOf(value: number, overrides: Partial<AxisProfileVector> = {}) {
  return {
    ...Object.fromEntries(AXIS_IDS.map((axisId) => [axisId, value])),
    ...overrides,
  } as AxisProfileVector;
}

/** Simulovaní lidé: skrytá povaha, sklon k souhlasu a náhodný šum. */
function simulatePeople(count: number, seed = 7): AxisProfileVector[] {
  const random = createRandom(seed);
  const gaussian = () =>
    Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
  return Array.from({ length: count }, () => {
    const traits = Object.fromEntries(AXIS_IDS.map((id) => [id, gaussian() * 0.6]));
    const answers: AnswerMap = {};
    for (const question of QUESTIONS) {
      const direction = question.reverse ? -1 : 1;
      const raw = Math.round(3.2 + direction * traits[question.axis] + gaussian() * 0.95);
      answers[question.id] = Math.min(5, Math.max(1, raw)) as LikertValue;
    }
    return scoreAssessment(answers, 'deep').profileVector;
  });
}

function share(values: readonly string[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const value of values) {
    counts[value] = (counts[value] ?? 0) + 100 / values.length;
  }
  return counts;
}

describe('rozložení výsledků mezi lidmi', () => {
  const people = simulatePeople(1500);

  it('nedává většině lidí stejný archetyp a každý archetyp je dosažitelný', () => {
    const shares = share(people.map((vector) => matchArchetype(vector).primary.id));
    expect(Object.keys(shares)).toHaveLength(ARCHETYPES.length);
    expect(Math.max(...Object.values(shares))).toBeLessThan(22);
  });

  it('rozdělí temperamenty, styly myšlení, motivace i chování v konfliktu', () => {
    const portraits = people.map((vector) => buildPortrait(vector));
    const groups: [string[], number, number][] = [
      [portraits.map((p) => p.temperament.ranked[0].id), 4, 40],
      [portraits.map((p) => p.thinking[0].id), 5, 35],
      [portraits.map((p) => p.drives[0].id), 6, 30],
      [portraits.map((p) => p.conflict[0].id), 5, 35],
    ];
    for (const [ids, kinds, limit] of groups) {
      const shares = share(ids);
      expect(Object.keys(shares)).toHaveLength(kinds);
      expect(Math.max(...Object.values(shares))).toBeLessThan(limit);
    }
  });
});

describe('osobní portrét', () => {
  it('určí čtyři temperamenty podle extraverze a reaktivity', () => {
    const cases = [
      ['sangvinik', { extraversion: 90, emotionality: 15, agreeableness: 70 }],
      ['cholerik', { extraversion: 90, emotionality: 80, agreeableness: 15 }],
      ['flegmatik', { extraversion: 10, emotionality: 15, agreeableness: 80 }],
      ['melancholik', { extraversion: 10, emotionality: 90, agreeableness: 40 }],
    ] as const;
    for (const [id, overrides] of cases) {
      expect(buildPortrait(vectorOf(50, overrides)).temperament.ranked[0].id).toBe(id);
    }
  });

  it('pozná pragmatika i analytika', () => {
    expect(
      buildPortrait(vectorOf(50, { openness: 15, riskAppetite: 85, honesty: 35 })).thinking[0].id,
    ).toBe('pragmatik');
    expect(
      buildPortrait(vectorOf(50, { cognitiveStyle: 8, conscientiousness: 80 })).thinking[0].id,
    ).toBe('analytik');
  });

  it('dává procenta se součtem 100 i pro krajní a neplatné hodnoty', () => {
    for (const vector of [vectorOf(0), vectorOf(50), vectorOf(100), vectorOf(Number.NaN)]) {
      const portrait = buildPortrait(vector);
      for (const list of [
        portrait.temperament.ranked,
        portrait.thinking,
        portrait.drives,
        portrait.conflict,
      ]) {
        expect(list.reduce((sum, item) => sum + item.percent, 0)).toBe(100);
      }
      expect(portrait.fourLetter.code).toMatch(/^[EI][NS][FT][JP]$/);
      expect(portrait.chapters).toHaveLength(5);
    }
  });

  it('u vyrovnaného profilu netvrdí vyhraněný temperament', () => {
    expect(buildPortrait(vectorOf(50)).temperament.headline).toBe('Vyrovnaná směs');
  });

  it('je součástí exportu i s poznámkou, že nejde o posudek', () => {
    const report = buildMindMapReport(getDemoAnswers('deep'), { mode: 'deep' });
    const markdown = exportReportToMarkdown(report);
    expect(markdown).toContain('## 7. Osobní portrét');
    expect(markdown).toContain('Není to psychologický posudek');
  });
});

describe('krajina', () => {
  it('klade protipóly zrcadlově a nechává popiskům místo', () => {
    expect(POLE_PLACES).toHaveLength(16);
    for (const axisId of AXIS_IDS) {
      const [left, right] = POLE_PLACES.filter((place) => place.axisId === axisId);
      expect(left.x + right.x).toBeCloseTo(100);
      expect(left.y + right.y).toBeCloseTo(125);
    }
    for (const a of POLE_PLACES) {
      for (const b of POLE_PLACES) {
        if (a.key < b.key) {
          const separated = Math.abs(a.x - b.x) >= 20 || Math.abs(a.y - b.y) >= 14;
          expect(separated, `${a.name} a ${b.name} se překrývají`).toBe(true);
        }
      }
    }
  });

  it('zvedá vrchol u převažujícího pólu a proti němu vodu', () => {
    const vector = vectorOf(50, { openness: 95 });
    const { heights } = buildTerrain(vector);
    const curiosity = POLE_PLACES.find((place) => place.name === 'Zvídavost')!;
    const practice = POLE_PLACES.find((place) => place.name === 'Praxe')!;
    expect(sampleGrid(heights, curiosity.x, curiosity.y)).toBeGreaterThan(0.7);
    expect(sampleGrid(heights, practice.x, practice.y)).toBeLessThan(WATER_LEVEL);
  });

  it('respektuje obrácenou polaritu poctivosti', () => {
    expect(findPeaks(vectorOf(50, { honesty: 90 }))[0].name).toBe('Férovost');
    expect(findPeaks(vectorOf(50, { honesty: 10 }))[0].name).toBe('Ambice');
  });

  it('vede trasu souvisle mezi vrcholy a u plochého profilu žádnou', () => {
    const trail = buildTrail(buildTerrain(ARCHETYPES[0].targetProfile));
    expect(trail.length).toBeGreaterThan(20);
    for (let i = 1; i < trail.length; i += 1) {
      expect(Math.hypot(trail[i].x - trail[i - 1].x, trail[i].y - trail[i - 1].y)).toBeLessThan(6);
    }
    expect(buildTrail(buildTerrain(vectorOf(50)))).toEqual([]);
    expect(GRID_COLS % 2).toBe(1);
  });
});

describe('sdílení odkazem', () => {
  const profile = {
    name: 'Řehoř 🏔️ Žluťoučký',
    mode: 'deep' as const,
    vector: vectorOf(50, { honesty: 0, openness: 100, riskAppetite: 37 }),
  };

  it('přenese jméno, režim i všech osm čísel beze ztráty', () => {
    expect(decodeSharedProfile(encodeSharedProfile(profile))).toEqual(profile);
    expect(readSharedHash(new URL(buildShareUrl(profile)).hash)).toEqual(profile);
  });

  it('neposílá odpovědi a drží data za křížkem', () => {
    const url = new URL(buildShareUrl(profile));
    expect(url.search).toBe('');
    expect(url.pathname).not.toContain('mapa=');
  });

  it('odmítne poškozený nebo podvržený odkaz', () => {
    const good = encodeSharedProfile(profile);
    for (const bad of [
      '',
      'x',
      good.slice(0, 12),
      good.replace(/^1/, '2'),
      '1.h.ffffffffffffffff.',
      '1.h.3232323232323232.%%%',
      '1.h.3232323232323232._w',
      `1.h.3232323232323232.${'A'.repeat(400)}`,
    ]) {
      expect(decodeSharedProfile(bad), bad).toBeNull();
    }
    expect(readSharedHash('#sekce-audio')).toBeNull();
  });

  it('vyčistí jméno od značek a zkrátí ho', () => {
    expect(cleanShareName('  <b>Petr</b>\u202E\n Novák ')).toBe('bPetr/b Novák');
    expect(cleanShareName('a'.repeat(99))).toHaveLength(24);
  });
});

describe('porovnání dvou lidí', () => {
  it('rozliší shodu, rozdíl a střed bez ohledu na polaritu osy', () => {
    const first = vectorOf(50, { honesty: 85, openness: 80, extraversion: 15 });
    const second = vectorOf(50, { honesty: 80, openness: 75, extraversion: 90 });
    const insights = comparePair(first, second);
    const byAxis = Object.fromEntries(insights.map((item) => [item.axisId, item]));
    expect(byAxis.honesty.title).toBe('Oba hrajete s otevřenými kartami');
    expect(byAxis.openness.title).toBe('Oba vás táhne neznámo');
    expect(byAxis.extraversion.relation).toBe('different');
    expect(byAxis.riskAppetite.relation).toBe('near');
    const summary = summarizePair(insights);
    expect(
      summary.shared.length + summary.different.length + summary.near.length,
    ).toBe(AXIS_IDS.length);
  });

  it('u velkého rozdílu na stejné straně nepopisuje opačné povahy', () => {
    const [honesty] = comparePair(vectorOf(50, { honesty: 95 }), vectorOf(50, { honesty: 62 }));
    expect(honesty.relation).toBe('different');
    expect(honesty.title).toBe('Stejný směr, jiná síla');
    expect(honesty.text).toContain('Přímý a férový');
    const [opposite] = comparePair(vectorOf(50, { honesty: 90 }), vectorOf(50, { honesty: 20 }));
    expect(opposite.title).toBe('Přímost proti taktice');
  });

  it('je symetrické', () => {
    const [a, b] = simulatePeople(2);
    const forward = comparePair(a, b).map(({ axisId, relation, title }) => ({ axisId, relation, title }));
    const backward = comparePair(b, a).map(({ axisId, relation, title }) => ({ axisId, relation, title }));
    expect(forward).toEqual(backward);
  });
});

describe('spolehlivost', () => {
  it('hloubkový profil má užší rozpětí než rychlý a výpočet je opakovatelný', () => {
    const deep = buildMindMapReport(getDemoAnswers('deep'), { mode: 'deep' });
    const quick = buildMindMapReport(getDemoAnswers('quick'), { mode: 'quick' });
    expect(summarizeReliability(deep).averageMargin).toBeLessThan(
      summarizeReliability(quick).averageMargin,
    );
    expect(summarizeReliability(deep)).toEqual(summarizeReliability(deep));
  });

  it('upozorní na stejné odpovědi dokola a mlčí u běžného vyplnění', () => {
    const same = Object.fromEntries(
      QUESTIONS.map((question) => [question.id, 5]),
    ) as AnswerMap;
    const ids = reviewAnswers(same).map((note) => note.id);
    expect(ids).toEqual(expect.arrayContaining(['streak', 'contradiction', 'agreement']));
    expect(reviewAnswers(getDemoAnswers('deep'))).toEqual([]);
  });
});
