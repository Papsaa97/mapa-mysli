import {
  AXIS_IDS,
  type AxisId,
  type AxisProfileVector,
  type ExplorationResult,
} from '../types/mindMap';
import {
  countDriveWins,
  countScenarios,
  measureLetter,
  measureScale,
  summarizePictures,
} from './exploration';
import type { DriveId } from '../data/exploration';

/**
 * Osobní portrét převádí osm změřených os do známých typologií.
 * Nic nového se neměří, jde o jiný pohled na stejná čísla. Váhy jsou odborný
 * odhad podle toho, co jednotlivé typologie popisují, ne ověřená norma.
 */

export type TemperamentId = 'sangvinik' | 'cholerik' | 'flegmatik' | 'melancholik';

export interface RankedType<Id extends string = string> {
  id: Id;
  name: string;
  percent: number;
  text: string;
}

export interface TemperamentResult {
  /** Navenek (100) proti dovnitř (0). */
  outward: number;
  /** Rychle vzplane (100) proti drží klid (0). */
  reactive: number;
  ranked: RankedType<TemperamentId>[];
  headline: string;
  text: string;
  isMeasured: boolean;
}

export interface LetterChoice {
  letter: string;
  name: string;
  opposite: string;
  oppositeName: string;
  /** Síla převažující strany, 50–100. */
  percent: number;
  isBorderline: boolean;
}

export interface FourLetterType {
  code: string;
  letters: LetterChoice[];
  text: string;
}

export interface PortraitChapter {
  id: string;
  title: string;
  text: string;
}

export interface BondResult {
  /** Jak moc člověk potřebuje ujištění, 0–100. */
  reassurance: number;
  /** Jak velký odstup si drží, 0–100. */
  distance: number;
  title: string;
  text: string;
}

export interface PictureFinding {
  id: 'celek' | 'slozitost';
  title: string;
  text: string;
}

export interface PersonalPortrait {
  /** True, když typy vycházejí z přímých otázek Velkého průzkumu. */
  isMeasured: boolean;
  temperament: TemperamentResult;
  thinking: RankedType[];
  drives: RankedType[];
  conflict: RankedType[];
  /** Věty o tom, kde se skutečné volby rozešly s odhadem z povahy. */
  surprises: Partial<Record<'thinking' | 'drives' | 'conflict', string>>;
  driveDetail: string | null;
  stress: RankedType[] | null;
  bonds: BondResult | null;
  pictures: PictureFinding[];
  fourLetter: FourLetterType;
  chapters: PortraitChapter[];
}

type Weights = Partial<Record<AxisId, number>>;

const TEMPERAMENTS: Readonly<
  Record<TemperamentId, { name: string; adjective: string; text: string; withText: string }>
> = {
  sangvinik: {
    name: 'Sangvinik',
    adjective: 'sangvinickou',
    text: 'Žijete navenek a jen tak vás něco nerozhodí. Rychle se seznámíte, umíte odlehčit situaci a po nezdaru se brzy oklepete. Hůř se vám dotahují věci, které přestaly být zábavné.',
    withText: 'lehkost a chuť být mezi lidmi',
  },
  cholerik: {
    name: 'Cholerik',
    adjective: 'cholerickou',
    text: 'Máte energii, tah a silné reakce. Umíte lidi strhnout a věci rozhýbat, jenže stejně rychle dokážete vzplanout. Než odpovíte na něco, co vás naštvalo, vyplatí se chvíli počkat.',
    withText: 'výbušnost a tah na branku',
  },
  flegmatik: {
    name: 'Flegmatik',
    adjective: 'flegmatickou',
    text: 'Držíte klid, i když ostatní panikaří. Máte trpělivost a je na vás spolehnutí. Okolí ale nemusí poznat, že vám na něčem opravdu záleží, dokud to neřeknete nahlas.',
    withText: 'klid a stálost',
  },
  melancholik: {
    name: 'Melancholik',
    adjective: 'melancholickou',
    text: 'Prožíváte věci do hloubky a hodně z toho si necháváte pro sebe. Všimnete si detailu i nálady, které jiní přejdou. Pozor na přemítání dlouho poté, co už se nic změnit nedá.',
    withText: 'hloubka a citlivost',
  },
};

const THINKING_STYLES: readonly {
  id: string;
  name: string;
  weights: Weights;
  text: string;
}[] = [
  {
    id: 'pragmatik',
    name: 'Pragmatik',
    weights: { openness: -0.7, riskAppetite: 0.8, honesty: -0.4, conscientiousness: -0.3 },
    text: 'Ptáte se, co půjde udělat hned a s tím, co je po ruce. Nečekáte na dokonalý plán.',
  },
  {
    id: 'analytik',
    name: 'Analytik',
    weights: { cognitiveStyle: -1, conscientiousness: 0.6, riskAppetite: -0.4 },
    text: 'Chcete data, postup a důkaz. Závěr bez podkladů pro vás není závěr.',
  },
  {
    id: 'realista',
    name: 'Realista',
    weights: { openness: -0.7, emotionality: -0.6, agreeableness: -0.5, cognitiveStyle: -0.3 },
    text: 'Díváte se na věci tak, jak jsou, a říkáte to bez obalu. Zajímají vás fakta a náprava.',
  },
  {
    id: 'idealista',
    name: 'Idealista',
    weights: { honesty: 0.7, agreeableness: 0.8, openness: 0.4, emotionality: 0.3 },
    text: 'Hledáte řešení, které bude dobré pro všechny a za které se nebudete stydět.',
  },
  {
    id: 'syntetik',
    name: 'Syntetik',
    weights: { openness: 0.9, cognitiveStyle: 0.6, agreeableness: -0.4 },
    text: 'Baví vás protiklady. Spojujete věci, které spolu zdánlivě nesouvisí, a s chutí oponujete.',
  },
];

const DRIVES: readonly { id: string; name: string; weights: Weights; text: string }[] = [
  {
    id: 'jistota',
    name: 'Jistota',
    weights: { riskAppetite: -1, conscientiousness: 0.5, openness: -0.3 },
    text: 'Potřebujete vědět, na čem stojíte. Pevné zázemí vám dává sílu na všechno ostatní.',
  },
  {
    id: 'uspech',
    name: 'Úspěch a vliv',
    weights: { honesty: -1, extraversion: 0.4, conscientiousness: 0.4 },
    text: 'Chcete, aby za vámi byl vidět výsledek a aby se o něm vědělo.',
  },
  {
    id: 'vztahy',
    name: 'Blízcí lidé',
    weights: { agreeableness: 0.8, emotionality: 0.7, extraversion: 0.3 },
    text: 'Nejvíc vám záleží na tom, aby bylo dobře lidem kolem vás a mezi vámi.',
  },
  {
    id: 'svoboda',
    name: 'Svoboda',
    weights: { conscientiousness: -0.8, riskAppetite: 0.7, agreeableness: -0.3 },
    text: 'Potřebujete volnost rozhodnout se podle sebe a změnit směr, když vás to táhne jinam.',
  },
  {
    id: 'poznani',
    name: 'Poznání',
    weights: { openness: 1, extraversion: -0.3, cognitiveStyle: -0.2 },
    text: 'Žene vás zvědavost. Chcete přijít na to, jak věci fungují a co se skrývá za nimi.',
  },
  {
    id: 'smysl',
    name: 'Čisté svědomí',
    weights: { honesty: 1, emotionality: 0.2, conscientiousness: 0.3 },
    text: 'Potřebujete dělat věci správně, i když se nikdo nedívá a i když to stojí víc.',
  },
];

const CONFLICT_STYLES: readonly { id: string; name: string; text: string }[] = [
  {
    id: 'souteziva',
    name: 'Prosadit se',
    text: 'Jdete do střetu přímo a chcete ho vyhrát. Skvělé, když hoří. Jindy tím druhému vezmete chuť mluvit.',
  },
  {
    id: 'spoluprace',
    name: 'Najít společné řešení',
    text: 'Řeknete svoje a zároveň chcete slyšet druhou stranu. Stojí to čas, ale výsledek vydrží.',
  },
  {
    id: 'kompromis',
    name: 'Potkat se na půli cesty',
    text: 'Každý trochu ustoupí a jede se dál. Praktické, jen hlídejte, aby se z toho nestal zvyk u věcí, na kterých vám opravdu záleží.',
  },
  {
    id: 'prizpusobeni',
    name: 'Ustoupit',
    text: 'Vztah je pro vás víc než výhra. Občas si ale řekněte i o svoje, jinak se to nasčítá.',
  },
  {
    id: 'vyhybani',
    name: 'Nechat to vychladnout',
    text: 'Raději poodstoupíte a počkáte. Často se tím předejde zbytečné hádce, někdy se tím jen odloží nutný rozhovor.',
  },
];

function clamp(value: number): number {
  return Math.min(100, Math.max(0, value));
}

/** Roztáhne střed škály, aby mírný sklon byl poznat a krajní nepřetekl. */
function sharpen(value: number): number {
  return 1 / (1 + Math.exp(-(value - 50) / 13));
}

/** Rozdělí 100 procent podle vah, aby součet vždy přesně seděl. */
function toPercents(values: readonly number[]): number[] {
  const total = values.reduce((sum, value) => sum + value, 0);
  const exact = values.map((value) => (value / total) * 100);
  const floors = exact.map(Math.floor);
  let missing = 100 - floors.reduce((sum, value) => sum + value, 0);
  const order = exact
    .map((value, index) => ({ index, rest: value - Math.floor(value) }))
    .sort((a, b) => b.rest - a.rest || a.index - b.index);
  for (const { index } of order) {
    if (missing <= 0) {
      break;
    }
    floors[index] += 1;
    missing -= 1;
  }
  return floors;
}

function rankByWeights(
  vector: AxisProfileVector,
  options: readonly { id: string; name: string; weights: Weights; text: string }[],
): RankedType[] {
  const strengths = options.map((option) => {
    let sum = 0;
    let norm = 0;
    for (const axisId of AXIS_IDS) {
      const weight = option.weights[axisId] ?? 0;
      sum += (weight * (vector[axisId] - 50)) / 50;
      norm += weight * weight;
    }
    return Math.exp((sum / Math.sqrt(norm)) * 2.6);
  });
  const percents = toPercents(strengths);
  return options
    .map((option, index) => ({
      id: option.id,
      name: option.name,
      text: option.text,
      percent: percents[index],
      strength: strengths[index],
    }))
    .sort((a, b) => b.strength - a.strength)
    .map(({ id, name, text, percent }) => ({ id, name, text, percent }));
}

function describeTemperament(
  vector: AxisProfileVector,
  exploration?: ExplorationResult,
): TemperamentResult {
  const outward = clamp(vector.extraversion);
  // Model HEXACO dává vznětlivost do osy přívětivosti, ne mezi emoce.
  const estimated = vector.emotionality * 0.6 + (100 - vector.agreeableness) * 0.4;
  const reactive = clamp(
    exploration
      ? measureScale(exploration, 'reactivity') * 0.75 + estimated * 0.25
      : estimated,
  );
  const e = sharpen(outward);
  const r = sharpen(reactive);
  const ids: TemperamentId[] = ['sangvinik', 'cholerik', 'flegmatik', 'melancholik'];
  const percents = toPercents([e * (1 - r), e * r, (1 - e) * (1 - r), (1 - e) * r]);
  const ranked = ids
    .map((id, index) => ({
      id,
      name: TEMPERAMENTS[id].name,
      text: TEMPERAMENTS[id].text,
      percent: percents[index],
    }))
    .sort((a, b) => b.percent - a.percent);
  const [first, second] = ranked;
  const isEven = first.percent < 34;
  const hasClearSecond = second.percent >= 22 && first.percent - second.percent < 25;

  return {
    isMeasured: exploration !== undefined,
    outward: Math.round(outward),
    reactive: Math.round(reactive),
    ranked,
    headline: isEven
      ? 'Vyrovnaná směs'
      : hasClearSecond
        ? `${first.name} s ${TEMPERAMENTS[second.id].adjective} příměsí`
        : first.name,
    text: isEven
      ? `Žádný ze čtyř temperamentů u vás zřetelně nevede. Nejblíž máte k typu ${first.name.toLocaleLowerCase('cs')}, ale podle situace se umíte chovat jako kterýkoli z nich.`
      : hasClearSecond
        ? `${first.text} Druhá výrazná složka přidává: ${TEMPERAMENTS[second.id].withText}.`
        : first.text,
  };
}

function describeConflict(vector: AxisProfileVector): RankedType[] {
  const assertive = sharpen(
    clamp(
      (100 - vector.agreeableness) * 0.3 +
        vector.extraversion * 0.4 +
        vector.riskAppetite * 0.3,
    ),
  );
  const cooperative = sharpen(
    clamp(vector.agreeableness * 0.55 + vector.honesty * 0.3 + vector.emotionality * 0.15),
  );
  const middle = (value: number) => 1 - Math.abs(value - 0.5) * 2;
  const strengths = [
    assertive * (1 - cooperative),
    assertive * cooperative,
    0.42 * middle(assertive) * middle(cooperative),
    (1 - assertive) * cooperative,
    (1 - assertive) * (1 - cooperative),
  ];
  const percents = toPercents(strengths);
  return CONFLICT_STYLES.map((style, index) => ({
    ...style,
    percent: percents[index],
    strength: strengths[index],
  }))
    .sort((a, b) => b.strength - a.strength)
    .map(({ id, name, text, percent }) => ({ id, name, text, percent }));
}

const LETTER_TEXTS: Readonly<Record<string, string>> = {
  E: 'Energii berete z lidí',
  I: 'Energii berete z klidu',
  N: 'všímáte si souvislostí a možností',
  S: 'držíte se faktů a zkušenosti',
  F: 'při rozhodování zvažujete dopad na lidi',
  T: 'při rozhodování dáváte na logiku',
  J: 'věci máte raději uzavřené a naplánované',
  P: 'necháváte si otevřená vrátka',
};

function describeFourLetter(
  vector: AxisProfileVector,
  exploration?: ExplorationResult,
): FourLetterType {
  const blend = (estimated: number, scale: 'intuition' | 'feeling') =>
    exploration ? measureLetter(exploration, scale) * 0.6 + estimated * 0.4 : estimated;
  const scales = [
    { score: vector.extraversion, high: ['E', 'navenek'], low: ['I', 'dovnitř'] },
    {
      score: blend(
        vector.openness * 0.6 + vector.cognitiveStyle * 0.4,
        'intuition',
      ),
      high: ['N', 'intuice'],
      low: ['S', 'smysly'],
    },
    {
      score: blend(
        vector.agreeableness * 0.4 +
          vector.emotionality * 0.4 +
          vector.cognitiveStyle * 0.2,
        'feeling',
      ),
      high: ['F', 'cítění'],
      low: ['T', 'myšlení'],
    },
    { score: vector.conscientiousness, high: ['J', 'řád'], low: ['P', 'volnost'] },
  ];
  const letters = scales.map(({ score, high, low }) => {
    const isHigh = score >= 50;
    const [letter, name] = isHigh ? high : low;
    const [opposite, oppositeName] = isHigh ? low : high;
    const percent = Math.round(isHigh ? score : 100 - score);
    return { letter, name, opposite, oppositeName, percent, isBorderline: percent <= 56 };
  });
  return {
    code: letters.map((item) => item.letter).join(''),
    letters,
    text: `${letters.map((item) => LETTER_TEXTS[item.letter]).join(', ')}.`,
  };
}

const STRESS_STYLES: readonly { id: string; name: string; text: string }[] = [
  {
    id: 'utok',
    name: 'Jít do protiútoku',
    text: 'Napětí z vás jde ven, hlasitě a hned. Uleví se vám rychle, ostatním pomaleji. Než něco řeknete, zkuste vstát a projít se.',
  },
  {
    id: 'kontrola',
    name: 'Vzít to pevně do ruky',
    text: 'Pod tlakem děláte seznamy a jedete podle nich. Funguje to, dokud jde věc ovlivnit. Když nejde, hlídejte si, ať se neudřete k ničemu.',
  },
  {
    id: 'stazeni',
    name: 'Stáhnout se do sebe',
    text: 'Potřebujete klid a zavřené dveře. Blízcí to ale můžou brát jako odmítnutí. Stačí věta: teď potřebuju hodinu pro sebe.',
  },
  {
    id: 'opora',
    name: 'Hledat oporu',
    text: 'Když to nahlas řeknete, uleví se vám. Umět si říct o pomoc je silná stránka. Vybírejte si ale lidi, kteří vás uklidní, ne rozjitří.',
  },
  {
    id: 'unik',
    name: 'Přepnout jinam',
    text: 'Hlavu si vyčistíte sportem, zábavou nebo vtipem. Skvělé na krátkou vzdálenost, jen se k té nepříjemné věci pak opravdu vraťte.',
  },
];

/** Pořadí: malá potřeba ujištění a blízko, malá a odstup, velká a blízko, velká a odstup. */
const BOND_TEXTS: readonly { title: string; text: string }[] = [
  {
    title: 'Jistota v blízkosti',
    text: 'Pustíte lidi k sobě a nebojíte se, že o ně přijdete. Umíte říct, co potřebujete, a druhému necháte prostor. Ne každý to tak má, proto si občas ověřte, že ten druhý nečeká na slovo ujištění.',
  },
  {
    title: 'Vlastní pevnost',
    text: 'Spoléháte hlavně na sebe a samota vám nevadí. O starostech mluvíte, až když jsou pryč. Blízcí se pak dozví pozdě, že jste je potřebovali. Zkuste jim jednu věc říct dřív, než ji vyřešíte.',
  },
  {
    title: 'Blízkost jako kyslík',
    text: 'Dáváte do vztahů hodně a citlivě vnímáte každou změnu tónu. Když se druhý odmlčí, hlava si domýšlí. Pomáhá zeptat se rovnou, místo abyste hledali znamení.',
  },
  {
    title: 'Přitahuje i leká',
    text: 'Toužíte po ujištění, ale když přijde někdo moc blízko, couvnete. Pro druhé to může být matoucí. Pomůže říct nahlas obojí: chci tě u sebe a zároveň potřebuju čas.',
  },
];

function describeBonds(exploration: ExplorationResult): BondResult {
  const reassurance = Math.round(measureScale(exploration, 'reassurance'));
  const distance = Math.round(measureScale(exploration, 'distance'));
  const index = (reassurance >= 50 ? 2 : 0) + (distance >= 50 ? 1 : 0);
  const isMild = Math.abs(reassurance - 50) <= 8 && Math.abs(distance - 50) <= 8;
  const { title, text } = BOND_TEXTS[index];
  return {
    reassurance,
    distance,
    title,
    text: isMild ? `Držíte se blízko středu, takže jen náznakem: ${text}` : text,
  };
}

function describePictures(exploration: ExplorationResult): PictureFinding[] {
  const { wholeCount, triadCount, complexCount, figureCount } =
    summarizePictures(exploration);
  const third = (count: number, total: number) =>
    count / total >= 2 / 3 ? 'high' : count / total <= 1 / 3 ? 'low' : 'middle';
  const whole = third(wholeCount, triadCount);
  const complex = third(complexCount, figureCount);
  return [
    {
      id: 'celek',
      title:
        whole === 'high'
          ? 'Nejdřív vidíte celek'
          : whole === 'low'
            ? 'Nejdřív vidíte detail'
            : 'Přepínáte mezi celkem a detailem',
      text: `Podle celkového tvaru jste vybírali ${wholeCount}krát z ${triadCount}. ${
        whole === 'high'
          ? 'Les vnímáte dřív než stromy.'
          : whole === 'low'
            ? 'Všimnete si, z čeho je věc složená, dřív než jejího obrysu.'
            : 'Podle situace si všimnete obojího.'
      }`,
    },
    {
      id: 'slozitost',
      title:
        complex === 'high'
          ? 'Láká vás složité a nepravidelné'
          : complex === 'low'
            ? 'Líbí se vám čisté a jednoduché'
            : 'Vkus máte mezi řádem a chaosem',
      text: `Složitější obrazec jste zvolili ${complexCount}krát z ${figureCount}. ${
        complex === 'high'
          ? 'Podobnou volbu častěji dělají lidé otevření novým věcem.'
          : complex === 'low'
            ? 'Podobnou volbu častěji dělají lidé, kteří mají rádi jasno a přehled.'
            : 'Vyhraněný směr z toho nevyplývá.'
      }`,
    },
  ];
}

/**
 * Spojí skutečné volby s odhadem z povahy. Odhad má váhu `priorWeight` voleb,
 * takže rozhoduje hlavně o pořadí tam, kde volby vyšly nastejno.
 */
function mergeCounts(
  estimated: readonly RankedType[],
  counts: Readonly<Record<string, number>>,
  priorWeight: number,
): RankedType[] {
  const strengths = estimated.map(
    (item) => (counts[item.id] ?? 0) + (item.percent / 100) * priorWeight,
  );
  const percents = toPercents(strengths);
  return estimated
    .map((item, index) => ({ ...item, percent: percents[index], strength: strengths[index] }))
    .sort((a, b) => b.strength - a.strength)
    .map(({ id, name, text, percent }) => ({ id, name, text, percent }));
}

function describeSurprise(
  estimated: readonly RankedType[],
  measured: readonly RankedType[],
): string | undefined {
  if (estimated[0].id === measured[0].id || measured[0].percent - measured[1].percent <= 12) {
    return undefined;
  }
  return `Podle povahy by se u vás čekalo spíš „${estimated[0].name.toLocaleLowerCase('cs')}“. V konkrétních volbách ale vyhrává něco jiného.`;
}

interface ChapterRule {
  id: string;
  title: string;
  axes: readonly [AxisId, AxisId];
  /** Pořadí: nízká+nízká, nízká+vysoká, vysoká+nízká, vysoká+vysoká. */
  texts: readonly [string, string, string, string];
}

const CHAPTERS: readonly ChapterRule[] = [
  {
    id: 'rozhodovani',
    title: 'Jak se rozhodujete',
    axes: ['cognitiveStyle', 'riskAppetite'],
    texts: [
      'Nejdřív si to spočítáte a pak ještě jednou ověříte. Velký krok uděláte až ve chvíli, kdy máte záložní plán. Chyb tím děláte málo, jen vám občas uteče příležitost, která nečekala.',
      'Risk vám nevadí, pokud mu rozumíte. Zjistíte si čísla, odhadnete šance a jdete do toho. Slabé místo je chvíle, kdy data vypadají přesvědčivě, a přitom chybí to podstatné.',
      'Hned cítíte, co je správně, a přesto si dáte na čas. Když se vám něco nezdá, většinou couvnete a často máte pravdu. Pomáhá pojmenovat, co přesně vás varovalo.',
      'Rozhodujete se rychle a podle citu. Než ostatní dočtou zadání, vy už to zkoušíte. U věcí, které nejdou vzít zpět, si najděte někoho, kdo vám položí tři nepříjemné otázky.',
    ],
  },
  {
    id: 'prace',
    title: 'Jak pracujete',
    axes: ['conscientiousness', 'openness'],
    texts: [
      'Děláte to, co je potřeba, a po svém. Dlouhé plány ani teorie vás nebaví, zato v terénu a za pochodu jste ve své síle. Sedí vám práce, kde je hned vidět výsledek.',
      'Máte víc nápadů než času. Začátky vás nabíjejí, konce už méně. Nejlíp vám je vedle člověka, který má rád pořádek a termíny.',
      'Na vás se dá spolehnout. Máte svůj postup, dodržíte ho a po vás už to nikdo kontrolovat nemusí. Změna zaběhnutých věcí vás stojí víc sil než ostatní, takže si řekněte o čas navíc.',
      'Umíte vymyslet novou věc a taky ji dotáhnout, což je vzácné. Nároky na sebe máte vysoko, proto si předem určete, kdy je hotovo dost dobře.',
    ],
  },
  {
    id: 'lide',
    title: 'Jak působíte na lidi',
    axes: ['extraversion', 'honesty'],
    texts: [
      'Nejdřív pozorujete, potom táhnete. Málokdo ví, co máte v hlavě, a vám to vyhovuje. Když o svém záměru občas něco prozradíte, lidé vám budou víc věřit.',
      'Neděláte kolem sebe hluk, ale vaše slovo platí. Důvěru si získáváte pomalu a držíte ji dlouho. Svoje zásluhy spíš zamlčíte, takže se o nich nadřízení nemusí dozvědět.',
      'Umíte zaujmout, vyjednat si svoje a dostat lidi na svou stranu. Lidé vás berou jako přirozeného lídra. Dejte si záležet, aby zásluhy byly vidět i u ostatních.',
      'Mluvíte otevřeně a srozumitelně, takže je s vámi snadná řeč. Lidé u vás vědí, na čem jsou. Ne každému ale musíte říct všechno hned při prvním setkání.',
    ],
  },
  {
    id: 'vztahy',
    title: 'Jaký je to s vámi zblízka',
    axes: ['agreeableness', 'emotionality'],
    texts: [
      'Říkáte věci na rovinu a emoce s vámi nelomcují. Blízcí u vás mají oporu, jen občas čekají na slovo útěchy, a ne na návod.',
      'Cítíte silně a nenecháte si to pro sebe. Když vás něco zraní, je to slyšet, a když máte radost, taky. Po hádce pomáhá vrátit se k ní o den později v klidu.',
      'Povahu máte pohodovou a snášenlivou, spor vyvoláte málokdy. O tom, co vás trápí, se ale druhý často dozví poslední. Zkuste to říct dřív, než to přestane být maličkost.',
      'Vnímáte náladu druhých a chcete, aby bylo dobře všem. Umíte naslouchat a odpustit. Hlídejte si, kde končí jejich starost a začíná vaše.',
    ],
  },
  {
    id: 'tlak',
    title: 'Co s vámi dělá tlak',
    axes: ['emotionality', 'conscientiousness'],
    texts: [
      'Stres po vás steče a začnete improvizovat. Ostatní to může děsit, vás to spíš baví. Problém nastane, když se nedodělků nahromadí příliš najednou.',
      'Pod tlakem zpřesníte. Uděláte si pořadí a jdete bod po bodu. Únavu si ale přiznáte pozdě, takže si odpočinek plánujte stejně jako práci.',
      'Tlak vás rozhodí a plán jde stranou. Pomáhá zmenšit úkol na jednu věc, kterou zvládnete za deset minut, a teprve potom řešit zbytek.',
      'Držíte všechno pohromadě a uvnitř to přitom vře. Navenek to nebývá poznat. Řekněte někomu blízkému, že toho máte moc, dřív než budete na dně.',
    ],
  },
];

function buildChapters(vector: AxisProfileVector): PortraitChapter[] {
  let mildCount = 0;
  return CHAPTERS.map((chapter) => {
    const [first, second] = chapter.axes;
    const index = (vector[first] >= 50 ? 2 : 0) + (vector[second] >= 50 ? 1 : 0);
    const isMild =
      Math.abs(vector[first] - 50) <= 7 && Math.abs(vector[second] - 50) <= 7;
    const caution =
      mildCount === 0
        ? 'Tady u vás nic výrazně nepřevládá, berte proto další řádky jen jako mírný sklon.'
        : 'I tady jen mírný sklon.';
    mildCount += isMild ? 1 : 0;
    return {
      id: chapter.id,
      title: chapter.title,
      text: isMild ? `${caution} ${chapter.texts[index]}` : chapter.texts[index],
    };
  });
}

export function buildPortrait(
  vector: AxisProfileVector,
  exploration?: ExplorationResult,
): PersonalPortrait {
  const clean = {} as AxisProfileVector;
  for (const axisId of AXIS_IDS) {
    const value = vector[axisId];
    clean[axisId] = Number.isFinite(value) ? clamp(value) : 50;
  }
  const estimated = {
    thinking: rankByWeights(clean, THINKING_STYLES),
    drives: rankByWeights(clean, DRIVES),
    conflict: describeConflict(clean),
  };
  const shared = {
    temperament: describeTemperament(clean, exploration),
    fourLetter: describeFourLetter(clean, exploration),
    chapters: buildChapters(clean),
  };
  if (!exploration) {
    return {
      ...shared,
      ...estimated,
      isMeasured: false,
      surprises: {},
      driveDetail: null,
      stress: null,
      bonds: null,
      pictures: [],
    };
  }

  const wins = countDriveWins(exploration);
  const measured = {
    thinking: mergeCounts(
      estimated.thinking,
      countScenarios(exploration, 'thinking'),
      1.5,
    ),
    drives: mergeCounts(estimated.drives, wins, 2),
    conflict: mergeCounts(
      estimated.conflict,
      countScenarios(exploration, 'conflict'),
      1.5,
    ),
  };
  const stressCounts = countScenarios(exploration, 'stress');
  const stressPercents = toPercents(STRESS_STYLES.map((style) => stressCounts[style.id]));
  const byWins = [...DRIVES].sort((a, b) => wins[b.id as DriveId] - wins[a.id as DriveId]);
  const most = byWins[0];
  const least = byWins[byWins.length - 1];

  return {
    ...shared,
    // Chování pod tlakem je tu změřené, odhadnutá kapitola by si s ním mohla odporovat.
    chapters: shared.chapters.filter((chapter) => chapter.id !== 'tlak'),
    ...measured,
    isMeasured: true,
    surprises: {
      thinking: describeSurprise(estimated.thinking, measured.thinking),
      drives: describeSurprise(estimated.drives, measured.drives),
      conflict: describeSurprise(estimated.conflict, measured.conflict),
    },
    driveDetail: `Každá motivace se utkala s pěti ostatními. Nejčastěji vyhrálo „${most.name.toLocaleLowerCase('cs')}“ (${wins[most.id as DriveId]}krát), nejméně „${least.name.toLocaleLowerCase('cs')}“ (${wins[least.id as DriveId]}krát).`,
    stress: STRESS_STYLES.map((style, index) => ({ ...style, percent: stressPercents[index] }))
      .sort((a, b) => b.percent - a.percent),
    bonds: describeBonds(exploration),
    pictures: describePictures(exploration),
  };
}

export interface LeadingType {
  name: string;
  text: string;
  isMixed: boolean;
}

/** Vedoucí typ. Když se na špici dělí tři a víc, žádného vítěze netvrdí. */
export function describeLeader(items: readonly RankedType[]): LeadingType {
  const [first] = items;
  const tied = items.filter((item) => first.percent - item.percent <= 2);
  if (tied.length >= 3) {
    return {
      name: 'Podle situace',
      text: 'Žádná možnost u vás zřetelně nevede. Pokaždé sáhnete po jiné, podle toho, co se zrovna děje.',
      isMixed: true,
    };
  }
  return { name: first.name, text: first.text, isMixed: false };
}

export const PORTRAIT_DISCLAIMER =
  'Není to psychologický posudek. Ten smí napsat jen psycholog po osobním vyšetření, tady jde o odhad z vašich odpovědí.';
