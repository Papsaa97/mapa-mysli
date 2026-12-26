import { beforeEach, describe, expect, it } from 'vitest';
import { INTIMACY_ITEMS, INTIMACY_PERSONAS, type IntimacyScale } from '../../src/data/intimacy';
import {
  buildIntimacyReport,
  deleteIntimacy,
  firstOpenIndex,
  loadIntimacy,
  measureIntimacy,
  saveIntimacy,
  type IntimacyAnswers,
} from '../../src/engine/intimacy';

function answerBy(levels: Partial<Record<IntimacyScale, number>>, fallback = 3): IntimacyAnswers {
  return Object.fromEntries(
    INTIMACY_ITEMS.map((item) => {
      if (item.type === 'pair') return [item.id, 1];
      const level = levels[item.scale] ?? fallback;
      return [item.id, level === 0 ? 0 : item.reverse ? 6 - level : level];
    }),
  );
}

describe('Blízkost a intimita', () => {
  beforeEach(() => window.localStorage.clear());

  it('má 62 položek s jedinečným id a dvojice nabídnou každý projev lásky čtyřikrát', () => {
    expect(INTIMACY_ITEMS).toHaveLength(62);
    expect(new Set(INTIMACY_ITEMS.map((item) => item.id)).size).toBe(62);
    const shown: Record<string, number> = {};
    for (const item of INTIMACY_ITEMS) {
      if (item.type === 'pair') {
        expect(item.options.every(Boolean)).toBe(true);
        for (const sign of item.signs) shown[sign] = (shown[sign] ?? 0) + 1;
      }
    }
    expect(Object.values(shown)).toEqual([4, 4, 4, 4, 4]);
  });

  it('měří oba póly zvlášť, takže mohou být vysoko zároveň', () => {
    const report = buildIntimacyReport(
      answerBy({ lead: 5, yield: 5, masculine: 5, feminine: 5 }),
    );
    expect(report.topics.find(({ id }) => id === 'vedeni')?.poles.map(({ score }) => score)).toEqual([100, 100]);
    expect(report.topics.find(({ id }) => id === 'pritazlivost')?.text).toContain('mužská i ženská');
  });

  it('obrácené otázky počítá obráceně', () => {
    expect(measureIntimacy(answerBy({ voice: 5, body: 1 }), 'voice')).toBe(100);
    expect(measureIntimacy(answerBy({ voice: 5, body: 1 }), 'body')).toBe(0);
  });

  it('každá persona vyjde člověku, který odpovídá přesně podle ní', () => {
    for (const persona of INTIMACY_PERSONAS) {
      const pole = (value: number) => 1 + (value / 100) * 4;
      const level = (value: number) => Math.round(pole(value));
      const { drive, dominance, exploration, affection } = persona.target;
      const report = buildIntimacyReport(
        answerBy({
          drive: level(drive), calm: level(100 - drive),
          lead: level(dominance), yield: level(100 - dominance),
          explore: level(exploration), anchor: level(100 - exploration),
          bond: level(affection), senses: level(100 - affection),
        }),
      );
      expect(report.persona.id).toBe(persona.id);
    }
  });

  it('přeskočené otázky neodhaduje a bez dat personu neukáže', () => {
    const skipped = buildIntimacyReport(answerBy({ masculine: 0, feminine: 0 }));
    expect(skipped.topics.some(({ id }) => id === 'pritazlivost')).toBe(false);
    expect(skipped.isEnough).toBe(true);
    const empty = buildIntimacyReport({});
    expect(empty).toMatchObject({ isEnough: false, topics: [], levels: [], signs: [] });
  });

  it('uloží rozpracované odpovědi, zahodí neplatné a umí je smazat', () => {
    const [first, second] = INTIMACY_ITEMS;
    saveIntimacy({ [first.id]: 4, [second.id]: 0 });
    const loaded = loadIntimacy();
    expect(loaded).toEqual({ [first.id]: 4, [second.id]: 0 });
    expect(firstOpenIndex(loaded ?? {})).toBe(2);
    window.localStorage.setItem('mapa-mysli:v1:intimita', JSON.stringify({ [first.id]: 99, cizi: 1 }));
    expect(loadIntimacy()).toBeNull();
    window.localStorage.setItem('mapa-mysli:v1:intimita', '{rozbité');
    expect(loadIntimacy()).toBeNull();
    saveIntimacy({ [first.id]: 4 });
    deleteIntimacy();
    expect(window.localStorage.length).toBe(0);
  });

  it('náhodným odpovědím nevychází pořád stejná persona', () => {
    let seed = 7;
    const random = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    const counts: Record<string, number> = {};
    for (let run = 0; run < 2000; run += 1) {
      const lean: Partial<Record<IntimacyScale, number>> = {};
      for (const scale of ['drive', 'calm', 'lead', 'yield', 'explore', 'anchor', 'bond', 'senses'] as const) {
        lean[scale] = 1 + Math.floor(random() * 5);
      }
      const { persona } = buildIntimacyReport(answerBy(lean));
      counts[persona.id] = (counts[persona.id] ?? 0) + 1;
    }
    console.info(counts);
    expect(Object.keys(counts)).toHaveLength(INTIMACY_PERSONAS.length);
    expect(Math.max(...Object.values(counts)) / 2000).toBeLessThan(0.25);
  });
});
