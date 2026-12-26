import { describe, expect, it } from 'vitest';
import { DEMO_ANSWERS, getDemoAnswers, getQuestionsForMode } from '../../src/data/questions';
import {
  ARCHETYPES,
  buildMindMapReport,
  detectContrasts,
  matchArchetype,
  selectStrengthsAndChallenges,
  synthesizeProfile,
} from '../../src/engine/archetypes';
import {
  AXIS_IDS,
  type AnswerMap,
  type ArchetypeDefinition,
  type AxisProfileVector,
} from '../../src/types/mindMap';

function makeUniformVector(value: number): AxisProfileVector {
  return {
    honesty: value,
    emotionality: value,
    extraversion: value,
    agreeableness: value,
    conscientiousness: value,
    openness: value,
    cognitiveStyle: value,
    riskAppetite: value,
  };
}

function createMulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const FORBIDDEN_TTS_CHARS = /[#*%()[\]{}_`•↔→|]/;
const BANNED_ANGLICISMS =
  /(?<!\p{L})(report|dashboard|score|feedback|blindspot|mindset|quick|deep|tts|demo)(?!\p{L})/iu;
const PLURALIZED_VYKANI =
  /(?<!\p{L})(aniž byste|byste byli|jste byli|jste otevření|zůstáváte soustředění|abyste\s+\p{L}+li|(?:ne)?rádi\s+(?:se\s+)?(?:\p{L}+\s+)?\p{L}+te)(?!\p{L})/iu;
const GENDERED_SINGULAR_VYKANI =
  /(?<!\p{L})(sebe sama|sebe samé|rád\/ráda|sám\/sama|byl\/a|měl\/a)(?!\p{L})/iu;
const WIP_MARKERS = /\b(todo|tbd|fixme|wip|xxx|lorem ipsum)\b/i;

describe('ARCHETYPES catalog integrity and Czech linguistic hygiene', () => {
  it('defines at least 12 (exact 14) deep-frozen, unique Czech archetypes including required names', () => {
    expect(ARCHETYPES.length).toBeGreaterThanOrEqual(12);
    expect(ARCHETYPES.length).toBe(14);
    expect(Object.isFrozen(ARCHETYPES)).toBe(true);

    const ids = new Set<string>();
    const names = new Set<string>();

    for (const archetype of ARCHETYPES) {
      expect(Object.isFrozen(archetype)).toBe(true);
      expect(Object.isFrozen(archetype.targetProfile)).toBe(true);
      expect(Object.isFrozen(archetype.signatureAxes)).toBe(true);
      expect(Object.isFrozen(archetype.strengths)).toBe(true);
      expect(Object.isFrozen(archetype.challenges)).toBe(true);

      expect(ids.has(archetype.id)).toBe(false);
      expect(names.has(archetype.name)).toBe(false);
      ids.add(archetype.id);
      names.add(archetype.name);

      expect(archetype.strengths).toHaveLength(3);
      expect(archetype.challenges).toHaveLength(3);
      expect(archetype.signatureAxes.length).toBeGreaterThanOrEqual(2);

      for (const axisId of AXIS_IDS) {
        const targetVal = archetype.targetProfile[axisId];
        expect(Number.isFinite(targetVal)).toBe(true);
        expect(targetVal).toBeGreaterThanOrEqual(0);
        expect(targetVal).toBeLessThanOrEqual(100);
      }
    }

    expect(names.has('Strategický průzkumník')).toBe(true);
    expect(names.has('Klidný architekt')).toBe(true);
    expect(names.has('Intuitivní katalyzátor')).toBe(true);
    expect(names.has('Vyvážený integrátor')).toBe(true);
  });

  it('maintains natural Czech diacritics, singular vykání, zero anglicisms, and zero forbidden symbols across all archetype texts', () => {
    for (const archetype of ARCHETYPES) {
      const texts: string[] = [
        archetype.name,
        archetype.subtitle,
        archetype.summary,
        ...archetype.strengths.flatMap((s) => [s.title, s.description]),
        ...archetype.challenges.flatMap((c) => [c.title, c.risk, c.solution]),
      ];

      // Every archetype's prose uses natural Czech diacritics
      expect(archetype.summary).toMatch(/[áčďéěíňóřšťúůýž]/i);
      expect(archetype.subtitle).toMatch(/[áčďéěíňóřšťúůýž]/i);
      for (const s of archetype.strengths) {
        expect(s.description).toMatch(/[áčďéěíňóřšťúůýž]/i);
      }
      for (const c of archetype.challenges) {
        expect(c.risk).toMatch(/[áčďéěíňóřšťúůýž]/i);
        expect(c.solution).toMatch(/[áčďéěíňóřšťúůýž]/i);
      }

      for (const text of texts) {
        expect(text.trim().length).toBeGreaterThan(0);
        expect(text).not.toMatch(WIP_MARKERS);
        expect(text).not.toMatch(FORBIDDEN_TTS_CHARS);
        expect(text).not.toMatch(/\s{2,}/);
        expect(text).not.toMatch(BANNED_ANGLICISMS);
        expect(text).not.toMatch(PLURALIZED_VYKANI);
        expect(text).not.toMatch(GENDERED_SINGULAR_VYKANI);
      }
    }
  });

  it('enforces singular vykání, gender neutrality, and Czech hygiene across ALL contrast rules, balance fallbacks, and extreme-axis overrides', () => {
    const collectedContrasts = new Map<
      string,
      { title: string; explanation: string; practicalTip: string }
    >();

    // Exercise every axis pair across all 4 low/high corners to hit 100% of contrast rules
    for (let i = 0; i < AXIS_IDS.length; i += 1) {
      for (let j = i + 1; j < AXIS_IDS.length; j += 1) {
        const axisA = AXIS_IDS[i];
        const axisB = AXIS_IDS[j];
        for (const valA of [10, 90]) {
          for (const valB of [10, 90]) {
            const vec: AxisProfileVector = {
              ...makeUniformVector(50),
              [axisA]: valA,
              [axisB]: valB,
            };
            for (const c of detectContrasts(vec)) {
              collectedContrasts.set(c.id, {
                title: c.title,
                explanation: c.explanation,
                practicalTip: c.practicalTip,
              });
            }
          }
        }
      }
    }

    // Exercise all 4 balance fallbacks by nudging alternate pairs away from 50
    const balanceProbeVectors: AxisProfileVector[] = [
      makeUniformVector(50),
      {
        ...makeUniformVector(50),
        cognitiveStyle: 58,
        conscientiousness: 58,
        extraversion: 58,
        agreeableness: 58,
      },
      {
        ...makeUniformVector(50),
        openness: 58,
        riskAppetite: 58,
        honesty: 58,
        emotionality: 58,
      },
    ];
    for (const vec of balanceProbeVectors) {
      for (const c of detectContrasts(vec)) {
        collectedContrasts.set(c.id, {
          title: c.title,
          explanation: c.explanation,
          practicalTip: c.practicalTip,
        });
      }
    }

    // All 26 contrast rules + all 4 balance fallbacks = 30 distinct entries
    expect(collectedContrasts.size).toBe(30);

    // Explicitly verify the 3 corrected contrast rules
    expect(
      collectedContrasts.get('openness-low-risk-high')?.explanation,
    ).not.toMatch(/\bRádi\b/i);
    expect(
      collectedContrasts.get('conscientiousness-low-risk-low')?.explanation,
    ).not.toMatch(/\bNeradi\b/i);
    expect(
      collectedContrasts.get('cognitive-intuitive-risk-low')?.explanation,
    ).not.toMatch(/\bsebe sama\b/i);

    for (const item of collectedContrasts.values()) {
      for (const text of [item.title, item.explanation, item.practicalTip]) {
        expect(text.trim().length).toBeGreaterThan(0);
        expect(text).toMatch(/[áčďéěíňóřšťúůýž]/i);
        expect(text).not.toMatch(WIP_MARKERS);
        expect(text).not.toMatch(FORBIDDEN_TTS_CHARS);
        expect(text).not.toMatch(/\s{2,}/);
        expect(text).not.toMatch(BANNED_ANGLICISMS);
        expect(text).not.toMatch(PLURALIZED_VYKANI);
        expect(text).not.toMatch(GENDERED_SINGULAR_VYKANI);
      }
    }

    // Exercise all 16 extreme-axis overrides (8 axes × low/high)
    const emptyCustomArchetype = {
      ...ARCHETYPES[0],
      signatureAxes: [],
      strengths: [],
      challenges: [],
    } as unknown as ArchetypeDefinition;
    const seenOverrideStrengths = new Set<string>();
    const seenOverrideChallenges = new Set<string>();

    for (const axisId of AXIS_IDS) {
      for (const extremeValue of [10, 90]) {
        const vec: AxisProfileVector = {
          ...makeUniformVector(50),
          [axisId]: extremeValue,
        };
        const { strengths, challenges } = selectStrengthsAndChallenges(
          vec,
          emptyCustomArchetype,
        );
        const topStr = strengths[0];
        const topChl = challenges[0];
        seenOverrideStrengths.add(topStr.id);
        seenOverrideChallenges.add(topChl.id);

        for (const text of [
          topStr.title,
          topStr.description,
          topChl.title,
          topChl.risk,
          topChl.solution,
        ]) {
          expect(text.trim().length).toBeGreaterThan(0);
          expect(text).toMatch(/[áčďéěíňóřšťúůýž]/i);
          expect(text).not.toMatch(WIP_MARKERS);
          expect(text).not.toMatch(FORBIDDEN_TTS_CHARS);
          expect(text).not.toMatch(/\s{2,}/);
          expect(text).not.toMatch(BANNED_ANGLICISMS);
          expect(text).not.toMatch(PLURALIZED_VYKANI);
          expect(text).not.toMatch(GENDERED_SINGULAR_VYKANI);
        }
      }
    }

    expect(seenOverrideStrengths.size).toBe(16);
    expect(seenOverrideChallenges.size).toBe(16);
  });
});

describe('matchArchetype deterministic 8D Euclidean matching', () => {
  it('self-matches every archetype targetProfile with distance 0 and matchPercent 100', () => {
    for (const archetype of ARCHETYPES) {
      const result = matchArchetype({ ...archetype.targetProfile });
      expect(result.primary.id).toBe(archetype.id);
      expect(result.distance).toBe(0);
      expect(Object.is(result.distance, 0)).toBe(true);
      expect(result.matchPercent).toBe(100);
      expect(result.ranked).toHaveLength(ARCHETYPES.length);
      expect(result.ranked[0].archetype.id).toBe(archetype.id);
      expect(result.secondary.archetype.id).not.toBe(archetype.id);
    }
  });

  it('matches all-50 profile to Vyvážený integrátor with 100% match', () => {
    const result = matchArchetype(makeUniformVector(50));
    expect(result.primary.id).toBe('vyvazeny-integrator');
    expect(result.primary.name).toBe('Vyvážený integrátor');
    expect(result.distance).toBe(0);
    expect(result.matchPercent).toBe(100);
  });

  it('throws RangeError when custom catalog is empty, non-array, or contains null/malformed entries', () => {
    const profile = makeUniformVector(50);
    expect(() => matchArchetype(profile, [])).toThrow(RangeError);
    expect(() =>
      matchArchetype(profile, null as unknown as ArchetypeDefinition[]),
    ).toThrow(RangeError);
    expect(() =>
      matchArchetype(profile, [null] as unknown as ArchetypeDefinition[]),
    ).toThrow(RangeError);
    expect(() =>
      matchArchetype(profile, [
        ARCHETYPES[0],
        { ...ARCHETYPES[1], targetProfile: null },
      ] as unknown as ArchetypeDefinition[]),
    ).toThrow(RangeError);
    expect(() =>
      matchArchetype(profile, new Array(1) as unknown as ArchetypeDefinition[]),
    ).toThrow(RangeError);
  });

  it('handles single-item catalog and clones secondary so mutating ranked never mutates secondary', () => {
    const single = [ARCHETYPES[0]];
    const singleRes = matchArchetype(makeUniformVector(50), single);
    expect(singleRes.primary.id).toBe(ARCHETYPES[0].id);
    expect(singleRes.ranked).toHaveLength(1);
    expect(singleRes.secondary).toEqual(singleRes.ranked[0]);
    expect(singleRes.secondary).not.toBe(singleRes.ranked[0]);
    singleRes.ranked[0].matchPercent = -999;
    expect(singleRes.secondary.matchPercent).not.toBe(-999);

    const fullRes = matchArchetype(makeUniformVector(50));
    expect(fullRes.secondary).toEqual(fullRes.ranked[1]);
    expect(fullRes.secondary).not.toBe(fullRes.ranked[1]);
    const originalSecondaryMatch = fullRes.secondary.matchPercent;
    fullRes.ranked[1].matchPercent = -123;
    expect(fullRes.secondary.matchPercent).toBe(originalSecondaryMatch);
  });

  it('breaks equidistant ties deterministically via L1 distance and then catalog order', () => {
    const template = ARCHETYPES[0];
    // Target A: offset (60, 0, ...) -> L2 = 60, L1 = 60
    // Target B: offset (30, 30, 30, 30, 0, ...) -> L2 = sqrt(3600) = 60, L1 = 120
    const targetB: ArchetypeDefinition = {
      ...template,
      id: 'tie-l1-larger',
      name: 'Větší L1',
      targetProfile: {
        honesty: 80,
        emotionality: 80,
        extraversion: 80,
        agreeableness: 80,
        conscientiousness: 50,
        openness: 50,
        cognitiveStyle: 50,
        riskAppetite: 50,
      },
    };
    const targetA: ArchetypeDefinition = {
      ...template,
      id: 'tie-l1-smaller',
      name: 'Menší L1',
      targetProfile: {
        honesty: 50,
        emotionality: 50,
        extraversion: 50,
        agreeableness: 50,
        conscientiousness: 50,
        openness: 50,
        cognitiveStyle: 50,
        riskAppetite: 50,
      },
    };
    // Shift profile so honesty=100 vs targetA(honesty=40) -> d=60, l1=60
    const targetAExact: ArchetypeDefinition = {
      ...targetA,
      targetProfile: { ...makeUniformVector(50), honesty: 10 },
    };
    const targetBExact: ArchetypeDefinition = {
      ...targetB,
      targetProfile: {
        ...makeUniformVector(50),
        honesty: 70,
        emotionality: 70,
        extraversion: 70,
        agreeableness: 70,
      },
    };
    // Profile all-50:
    // dist(targetAExact) = 40, l1 = 40
    // dist(targetBExact) = sqrt(20^2 * 4) = 40, l1 = 80
    const resL1 = matchArchetype(makeUniformVector(50), [
      targetBExact,
      targetAExact,
    ]);
    expect(resL1.primary.id).toBe('tie-l1-smaller');

    // Exact same L2 AND L1 -> catalog order wins
    const targetFirst: ArchetypeDefinition = {
      ...template,
      id: 'tie-first',
      targetProfile: { ...makeUniformVector(50), honesty: 80 },
    };
    const targetSecond: ArchetypeDefinition = {
      ...template,
      id: 'tie-second',
      targetProfile: { ...makeUniformVector(50), openness: 80 },
    };
    const resOrder = matchArchetype(makeUniformVector(50), [
      targetFirst,
      targetSecond,
    ]);
    expect(resOrder.primary.id).toBe('tie-first');
  });

  it('sanitizes malformed, non-finite, out-of-range, -0, and prototype-inherited profile vectors without mutating input', () => {
    const proto = { honesty: 99, openness: 99 };
    const adversarial = Object.create(proto) as Record<string, unknown>;
    adversarial.emotionality = Number.NaN;
    adversarial.extraversion = Number.POSITIVE_INFINITY;
    adversarial.agreeableness = -0;
    adversarial.conscientiousness = 150;
    adversarial.cognitiveStyle = -40;
    adversarial.riskAppetite = 'bad';

    const result = matchArchetype(adversarial as unknown as AxisProfileVector);
    expect(Number.isFinite(result.distance)).toBe(true);
    expect(Number.isFinite(result.matchPercent)).toBe(true);
    expect(result.matchPercent).toBeGreaterThanOrEqual(0);
    expect(result.matchPercent).toBeLessThanOrEqual(100);
    // Input was untouched
    expect(Number.isNaN(adversarial.emotionality)).toBe(true);
    expect(adversarial.conscientiousness).toBe(150);
  });
});

describe('detectContrasts internal tensions, synergies, and balance fallbacks', () => {
  it('detects the two prompt showcase contrasts: high openness + high conscientiousness AND analytical cognitiveStyle + high emotionality', () => {
    const showcaseVector: AxisProfileVector = {
      honesty: 50,
      emotionality: 82,
      extraversion: 50,
      agreeableness: 50,
      conscientiousness: 84,
      openness: 88,
      cognitiveStyle: 18,
      riskAppetite: 50,
    };

    const contrasts = detectContrasts(showcaseVector);
    expect(contrasts.length).toBeGreaterThanOrEqual(2);
    expect(contrasts.length).toBeLessThanOrEqual(3);

    const ids = contrasts.map((c) => c.id);
    expect(ids).toContain('openness-high-conscientiousness-high');
    expect(ids).toContain('cognitive-analytical-emotionality-high');
  });

  it('guarantees 2..3 unique, valid Czech contrasts across extreme corners, single-axis spikes, all archetypes, and 250 fuzz profiles', () => {
    const vectors: AxisProfileVector[] = [
      makeUniformVector(0),
      makeUniformVector(50),
      makeUniformVector(100),
      ...ARCHETYPES.map((a) => ({ ...a.targetProfile })),
    ];

    // All 16 single-axis spikes (0 and 100)
    for (const axisId of AXIS_IDS) {
      vectors.push({ ...makeUniformVector(50), [axisId]: 0 });
      vectors.push({ ...makeUniformVector(50), [axisId]: 100 });
    }

    // 250 deterministic PRNG vectors
    const rng = createMulberry32(20260408);
    for (let i = 0; i < 250; i += 1) {
      const vec = {} as AxisProfileVector;
      for (const axisId of AXIS_IDS) {
        vec[axisId] = Math.floor(rng() * 101);
      }
      vectors.push(vec);
    }

    for (const vector of vectors) {
      const contrasts = detectContrasts(vector);
      expect(contrasts.length).toBeGreaterThanOrEqual(2);
      expect(contrasts.length).toBeLessThanOrEqual(3);

      const seenIds = new Set<string>();
      for (const item of contrasts) {
        expect(seenIds.has(item.id)).toBe(false);
        seenIds.add(item.id);
        expect(item.axes.length).toBeGreaterThanOrEqual(2);
        expect(item.relevance).toBeGreaterThan(0);
        expect(item.title.trim().length).toBeGreaterThan(0);
        expect(item.explanation.trim().length).toBeGreaterThan(0);
        expect(item.practicalTip.trim().length).toBeGreaterThan(0);
        expect(item.title).not.toMatch(FORBIDDEN_TTS_CHARS);
        expect(item.explanation).not.toMatch(FORBIDDEN_TTS_CHARS);
        expect(item.practicalTip).not.toMatch(FORBIDDEN_TTS_CHARS);
        expect(item.explanation).not.toMatch(BANNED_ANGLICISMS);
        expect(item.practicalTip).not.toMatch(BANNED_ANGLICISMS);
      }
    }
  });

  it('aligns fractional float band checks with classifyBand rounding (39.4 -> low, 60.5 -> high)', () => {
    const analyticalSensitiveFloat: AxisProfileVector = {
      ...makeUniformVector(50),
      cognitiveStyle: 39.4,
      emotionality: 60.5,
    };
    const res1 = detectContrasts(analyticalSensitiveFloat);
    const match1 = res1.find(
      (c) => c.id === 'cognitive-analytical-emotionality-high',
    );
    expect(match1).toBeDefined();
    expect(match1?.relevance).toBe(22);
    expect(Number.isInteger(match1?.relevance)).toBe(true);

    const openConscientiousFloat: AxisProfileVector = {
      ...makeUniformVector(50),
      openness: 60.5,
      conscientiousness: 60.5,
    };
    const res2 = detectContrasts(openConscientiousFloat);
    const match2 = res2.find(
      (c) => c.id === 'openness-high-conscientiousness-high',
    );
    expect(match2).toBeDefined();
    expect(match2?.relevance).toBe(22);

    // 60.4 rounds to 60 (balanced), so high-band rule must NOT trigger
    const balancedFloat: AxisProfileVector = {
      ...makeUniformVector(50),
      openness: 60.4,
      conscientiousness: 60.4,
    };
    const res3 = detectContrasts(balancedFloat);
    expect(
      res3.some((c) => c.id === 'openness-high-conscientiousness-high'),
    ).toBe(false);
  });

  it('returns fresh cloned objects so mutating results does not affect subsequent calls', () => {
    const first = detectContrasts(makeUniformVector(50));
    first[0].axes.push('honesty');
    first[0].title = 'mutated';

    const second = detectContrasts(makeUniformVector(50));
    expect(second[0].title).not.toBe('mutated');
    expect(second[0].axes).toHaveLength(2);
  });
});

describe('selectStrengthsAndChallenges blending and polarity accuracy', () => {
  it('always returns exact 3 unique strengths and exact 3 unique challenges with non-empty risk and solution', () => {
    const demoVector: AxisProfileVector = {
      honesty: 72,
      emotionality: 69,
      extraversion: 47,
      agreeableness: 56,
      conscientiousness: 78,
      openness: 84,
      cognitiveStyle: 22,
      riskAppetite: 66,
    };

    const synthesis = synthesizeProfile(demoVector);
    expect(synthesis.strengths).toHaveLength(3);
    expect(synthesis.challenges).toHaveLength(3);

    const strengthIds = new Set(synthesis.strengths.map((s) => s.id));
    const challengeIds = new Set(synthesis.challenges.map((c) => c.id));
    expect(strengthIds.size).toBe(3);
    expect(challengeIds.size).toBe(3);

    for (const challenge of synthesis.challenges) {
      expect(challenge.risk.trim().length).toBeGreaterThan(10);
      expect(challenge.solution.trim().length).toBeGreaterThan(10);
    }
  });

  it('personalizes slot 3 with pole-aware non-signature extreme axis override respecting Axis 1 honesty polarity', () => {
    // Strategický průzkumník has signatureAxes: ['openness', 'conscientiousness', 'cognitiveStyle', 'riskAppetite']
    // honesty is NOT a signature axis -> extreme high honesty (95 = Přímý a férový) vs extreme low honesty (5 = Strategický a ambiciózní)
    const explorer = ARCHETYPES.find((a) => a.id === 'strategicky-pruzkumnik')!;

    const highHonestyVec: AxisProfileVector = {
      ...explorer.targetProfile,
      honesty: 95,
    };
    const highResult = selectStrengthsAndChallenges(highHonestyVec, explorer);
    expect(highResult.strengths[2].id).toBe('ext-honesty-high-str');
    expect(highResult.challenges[2].id).toBe('ext-honesty-high-chl');

    const lowHonestyVec: AxisProfileVector = {
      ...explorer.targetProfile,
      honesty: 5,
    };
    const lowResult = selectStrengthsAndChallenges(lowHonestyVec, explorer);
    expect(lowResult.strengths[2].id).toBe('ext-honesty-low-str');
    expect(lowResult.challenges[2].id).toBe('ext-honesty-low-chl');

    // Verify immutability of ARCHETYPES
    highResult.strengths[0].title = 'změněno';
    expect(explorer.strengths[0].title).not.toBe('změněno');
  });

  it('guards against null primaryArchetype and rejects blank custom strengths/challenges by backfilling valid items', () => {
    const all50 = makeUniformVector(50);

    // Null / non-object primaryArchetype never throws TypeError
    const fromNull = selectStrengthsAndChallenges(
      all50,
      null as unknown as ArchetypeDefinition,
    );
    expect(fromNull.strengths).toHaveLength(3);
    expect(fromNull.challenges).toHaveLength(3);
    for (const s of fromNull.strengths) {
      expect(s.id.trim().length).toBeGreaterThan(0);
      expect(s.title.trim().length).toBeGreaterThan(0);
      expect(s.description.trim().length).toBeGreaterThan(0);
    }
    for (const c of fromNull.challenges) {
      expect(c.id.trim().length).toBeGreaterThan(0);
      expect(c.title.trim().length).toBeGreaterThan(0);
      expect(c.risk.trim().length).toBeGreaterThan(0);
      expect(c.solution.trim().length).toBeGreaterThan(0);
    }

    // Blank/malformed custom items are rejected and cleanly backfilled
    const malformedCustom = {
      ...ARCHETYPES[0],
      strengths: [
        null,
        undefined,
        { id: '', title: '', description: '' },
        { id: '   ', title: 'X', description: 'Y' },
      ],
      challenges: [
        null,
        undefined,
        { id: 'c-empty', title: 'X', risk: '', solution: '' },
        { id: 'c-no-sol', title: 'Y', risk: 'Riziko', solution: '   ' },
      ],
    } as unknown as ArchetypeDefinition;

    const recovered = selectStrengthsAndChallenges(all50, malformedCustom);
    expect(recovered.strengths).toHaveLength(3);
    expect(recovered.challenges).toHaveLength(3);
    for (const s of recovered.strengths) {
      expect(s.id.trim().length).toBeGreaterThan(0);
      expect(s.title.trim().length).toBeGreaterThan(0);
      expect(s.description.trim().length).toBeGreaterThan(0);
    }
    for (const c of recovered.challenges) {
      expect(c.id).not.toBe('c-empty');
      expect(c.id).not.toBe('c-no-sol');
      expect(c.title.trim().length).toBeGreaterThan(0);
      expect(c.risk.trim().length).toBeGreaterThan(0);
      expect(c.solution.trim().length).toBeGreaterThan(0);
    }
  });
});

describe('buildMindMapReport real engine pipeline and Demo integration', () => {
  it('routes DEMO_ANSWERS through the real scoring and archetype engine in both deep and quick modes', () => {
    const fixedDate = new Date('2026-06-15T10:30:00.000Z');
    const deepReport = buildMindMapReport(DEMO_ANSWERS, {
      mode: 'deep',
      isDemo: true,
      id: 'demo-deep-test',
      completedAt: fixedDate,
    });

    expect(deepReport.id).toBe('demo-deep-test');
    expect(deepReport.mode).toBe('deep');
    expect(deepReport.isDemo).toBe(true);
    expect(deepReport.completedAtIso).toBe('2026-06-15T10:30:00.000Z');
    expect(deepReport.scoring.answeredQuestions).toBe(64);
    expect(deepReport.scoring.isComplete).toBe(true);
    expect(deepReport.synthesis.archetypeMatch.primary.id).toBe(
      'strategicky-pruzkumnik',
    );
    expect(deepReport.synthesis.archetypeMatch.primary.name).toBe(
      'Strategický průzkumník',
    );

    const deepContrastIds = deepReport.synthesis.contrasts.map((c) => c.id);
    expect(deepContrastIds).toContain('openness-high-conscientiousness-high');
    expect(deepContrastIds).toContain('cognitive-analytical-emotionality-high');

    const quickReport = buildMindMapReport(getDemoAnswers('quick'), {
      mode: 'quick',
      isDemo: true,
    });
    expect(quickReport.mode).toBe('quick');
    expect(quickReport.scoring.answeredQuestions).toBe(32);
    expect(quickReport.scoring.isComplete).toBe(true);
    expect(quickReport.synthesis.archetypeMatch.primary.id).toBe(
      'strategicky-pruzkumnik',
    );
    expect(quickReport.id.length).toBeGreaterThan(0);

    // Changing answers changes the real computed output (proving zero hardcoded Demo shortcut)
    const allNeutralAnswers: AnswerMap = {};
    for (const q of getQuestionsForMode('deep')) {
      allNeutralAnswers[q.id] = 3;
    }
    const neutralDemoReport = buildMindMapReport(allNeutralAnswers, {
      mode: 'deep',
      isDemo: true,
    });
    expect(neutralDemoReport.synthesis.archetypeMatch.primary.id).toBe(
      'vyvazeny-integrator',
    );
  });

  it('sanitizes and clones caller answers and safely handles invalid Date or missing id', () => {
    const dirtyAnswers = {
      q01: 5,
      q02: 99, // invalid Likert -> stripped
      q33: 4, // deep-only -> stripped in quick mode
      unknownKey: 3, // unknown -> stripped
    } as unknown as AnswerMap;

    const report = buildMindMapReport(dirtyAnswers, {
      mode: 'quick',
      id: '   ',
      completedAt: new Date('invalid-date'),
    });

    expect(report.answers).toEqual({ q01: 5 });
    expect(Object.keys(report.answers)).toEqual(['q01']);
    expect(report.id.trim().length).toBeGreaterThan(0);
    expect(Number.isFinite(Date.parse(report.completedAtIso))).toBe(true);

    // Mutating caller object does not mutate report.answers
    dirtyAnswers.q01 = 1;
    expect(report.answers.q01).toBe(5);
  });
});
