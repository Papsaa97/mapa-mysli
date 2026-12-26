import {
  INTIMACY_ITEMS,
  INTIMACY_PERSONAS,
  type IntimacyItem,
  type IntimacyPersona,
  type IntimacyScale,
  type LoveSign,
} from '../data/intimacy';

/** 0 znamená přeskočeno. Výrok má 1–5, dvojice 1–2. */
export type IntimacyAnswers = Record<string, number>;

export function isValidIntimacyValue(item: IntimacyItem, value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= 0 &&
    value <= (item.type === 'pair' ? 2 : 5)
  );
}

/** Skóre 0–100, nebo null, když člověk většinu otázek přeskočil. */
export function measureIntimacy(answers: IntimacyAnswers, scale: IntimacyScale): number | null {
  const items = INTIMACY_ITEMS.filter(
    (item) => item.type === 'statement' && item.scale === scale,
  );
  const values = items.flatMap((item) => {
    const value = answers[item.id];
    if (item.type !== 'statement' || !isValidIntimacyValue(item, value) || value === 0) {
      return [];
    }
    return [item.reverse ? 6 - value : value];
  });
  if (values.length < items.length / 2) {
    return null;
  }
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
  return Math.round(((mean - 1) / 4) * 100);
}

export interface PoleReading {
  name: string;
  score: number;
}

export interface IntimacyTopic {
  id: string;
  title: string;
  poles: [PoleReading, PoleReading];
  text: string;
}

interface TopicRule {
  id: string;
  title: string;
  scales: readonly [IntimacyScale, IntimacyScale];
  names: readonly [string, string];
  /** Pořadí: nízká+nízká, nízká+vysoká, vysoká+nízká, vysoká+vysoká. */
  texts: readonly [string, string, string, string];
}

const TOPICS: readonly TopicRule[] = [
  {
    id: 'touha',
    title: 'Plyn a brzda',
    scales: ['drive', 'brakes'],
    names: ['Touha se rozjede sama', 'Starosti ji umí zastavit'],
    texts: [
      'Touha u vás nepřichází často sama od sebe, ale ani ji nic zvlášť nebrzdí. Bývá to spíš odpověď na blízkost než její začátek. To je běžné a stačí o tom vědět.',
      'Touha potřebuje klid a čas a starosti ji snadno vypnou. Nehledejte chybu v sobě ani v druhém. Víc než snaha pomůže ubrat stres a mít chvíli, kdy vás nic neruší.',
      'Rozjedete se rychle a hned tak vás něco nezastaví. Pamatujte, že druhý to může mít jinak a že jeho pomalejší tempo není odmítnutí.',
      'Máte silný plyn i citlivou brzdu. Někdy chcete hodně, jindy vůbec, a rozhoduje o tom hlavně hlava. Pomáhá říct nahlas, že je za tím stres, ne nezájem.',
    ],
  },
  {
    id: 'vedeni',
    title: 'Vést, nebo se nechat vést',
    scales: ['lead', 'yield'],
    names: ['Vedu s chutí', 'S chutí se odevzdám'],
    texts: [
      'Pevné role vás nelákají. Je vám dobře, když vše plyne společně a nikdo nic neřídí.',
      'Nejlíp se uvolníte, když se vedení ujme někdo, komu věříte. I tak si dopředu řekněte, co ano a co ne. Kdo se nechává vést, rozhoduje o hranicích stejně jako ten druhý.',
      'Přirozeně se ujímáte vedení a baví vás udávat tempo. Čím jistěji vedete, tím častěji se ptejte, jestli je to druhému příjemné.',
      'Baví vás obojí a umíte se střídat. Druhý ale nemusí poznat, na co máte zrovna chuť, tak mu to napovězte.',
    ],
  },
  {
    id: 'objevovani',
    title: 'Nové, nebo osvědčené',
    scales: ['explore', 'anchor'],
    names: ['Láká mě nové', 'Těší mě osvědčené'],
    texts: [
      'Ani novinky, ani zaběhnuté zvyky pro vás nejsou to hlavní. Záleží spíš na člověku a na chvíli.',
      'Jistota vám dává klid a v klidu si blízkost užíváte víc. Když druhý přijde s něčím novým, máte plné právo si to rozmyslet nebo říct ne.',
      'Zvědavost vás táhne dál a opakování vás brzy přestane bavit. Nové věci si domluvte předem a vždy si nechte jednoduchý signál, kterým to kdokoli z vás zastaví.',
      'Potřebujete pevnou půdu pod nohama a z ní občas vyrazíte jinam. S touhle kombinací se dá dobře sladit skoro s každým.',
    ],
  },
  {
    id: 'cit',
    title: 'Cit a smysly',
    scales: ['bond', 'senses'],
    names: ['Potřebuju citové pouto', 'Stačí mi jiskra'],
    texts: [
      'Do blízkosti jdete opatrně a chvíli trvá, než se otevřete. Nikam nespěchejte, ani když druhý už by chtěl.',
      'Tělesnou blízkost si umíte užít i bez velkých slov. Řekněte to otevřeně hned na začátku, ať si druhý nemyslí něco jiného.',
      'Důvěra a cit pro vás znamenají víc než samotná jiskra. Říkejte to včas, předejdete tím zklamání na obou stranách.',
      'Cit i smysly jsou pro vás stejně důležité. Nejlíp je vám tam, kde se potkají, a jedno bez druhého vám časem začne chybět.',
    ],
  },
  {
    id: 'pritazlivost',
    title: 'Kdo vás přitahuje',
    scales: ['masculine', 'feminine'],
    names: ['Mužská energie', 'Ženská energie'],
    texts: [
      'Vyzařování spojené s mužstvím nebo ženstvím vás samo o sobě moc neoslovuje. Může pro vás být důležitější povaha, blízkost nebo něco úplně jiného.',
      'Oslovuje vás hlavně ženská energie. Číslo popisuje, co vás přitahuje, ne kým jste.',
      'Oslovuje vás hlavně mužská energie. Číslo popisuje, co vás přitahuje, ne kým jste.',
      'Oslovuje vás mužská i ženská energie. Jedno druhému nic neubírá, proto se tu měří zvlášť.',
    ],
  },
];

export interface IntimacyLevel {
  id: 'voice' | 'body';
  title: string;
  score: number;
  text: string;
}

const LEVELS: readonly {
  id: 'voice' | 'body';
  title: string;
  texts: readonly [string, string, string];
}[] = [
  {
    id: 'voice',
    title: 'Říct si o svoje',
    texts: [
      'O přáních i o tom, co vám vadí, mluvíte těžko. Začněte mimo ložnici a jednou větou: líbilo se mi, když. Souhlas ani hranice si druhý domyslet nemůže a nemá.',
      'Něco řeknete, něco si necháte. Vyberte jednu věc, kterou druhý ještě neví, a řekněte mu ji v klidné chvíli.',
      'Umíte říct, co chcete i co ne. To je pro dobrou blízkost skoro to nejcennější. Stejně často se ptejte i vy.',
    ],
  },
  {
    id: 'body',
    title: 'Jak vám je ve vlastním těle',
    texts: [
      'V blízkosti hodně řešíte, jak vypadáte, a bere vám to pozornost. Druhý se většinou dívá mnohem laskavěji než vy. Pomáhá vnímat dotek a dech místo obrazu v hlavě.',
      'Někdy se cítíte dobře, jindy se schováváte. Všimněte si, u koho a kdy je to snadné, a dopřejte si toho víc.',
      'Ve svém těle jste doma. Druhému to dává jistotu a vám prostor být opravdu u toho.',
    ],
  },
];

const SIGN_NAMES: Readonly<Record<LoveSign, { name: string; text: string }>> = {
  dotek: { name: 'Dotek', text: 'Objetí nebo ruka na rameni vám řeknou víc než dlouhá řeč.' },
  slova: { name: 'Hezká slova', text: 'Potřebujete to slyšet. Uznání si pamatujete dlouho, výčitku bohužel taky.' },
  cas: { name: 'Společný čas', text: 'Nejvíc pro vás znamená, když je druhý opravdu s vámi, bez telefonu a spěchu.' },
  pomoc: { name: 'Pomoc', text: 'Lásku poznáte podle toho, co pro vás druhý udělá, když toho máte moc.' },
  pozornost: { name: 'Drobná pozornost', text: 'Těší vás, že na vás druhý myslel, i když u toho nejste. Na ceně nezáleží.' },
};

export interface RankedSign {
  id: LoveSign;
  name: string;
  text: string;
  wins: number;
}

/** Samé neutrální odpovědi dají 50 a to ještě není „hodně“. */
const HIGH_FROM = 55;
const FLAT_RMS = 7;
const PERSONA_AXES = ['drive', 'dominance', 'exploration', 'affection'] as const;

/** Rozdíl pólů převede zpět na osu 0–100, se kterou pracují persony. */
function net(first: number | null, second: number | null): number {
  return 50 + ((first ?? 50) - (second ?? 50)) / 2;
}

function matchPersona(answers: IntimacyAnswers): { persona: IntimacyPersona; next: IntimacyPersona } {
  const measure = (scale: IntimacyScale) => measureIntimacy(answers, scale);
  const profile = {
    drive: net(measure('drive'), measure('calm')),
    dominance: net(measure('lead'), measure('yield')),
    exploration: net(measure('explore'), measure('anchor')),
    affection: net(measure('bond'), measure('senses')),
  };
  const offsets = PERSONA_AXES.map((axis) => profile[axis] - 50);
  const length = Math.hypot(...offsets);
  const isFlat = length / Math.sqrt(PERSONA_AXES.length) < FLAT_RMS;
  // Rozhoduje tvar, ne vzdálenost. Vyrovnaná persona by jinak vyšla skoro všem.
  const ranked = INTIMACY_PERSONAS.map((persona) => {
    const target = PERSONA_AXES.map((axis) => persona.target[axis] - 50);
    const targetLength = Math.hypot(...target);
    if (targetLength === 0) {
      return { persona, fit: isFlat ? 2 : -1 };
    }
    const dot = target.reduce((sum, value, index) => sum + value * offsets[index], 0);
    return { persona, fit: length === 0 ? 0 : dot / (length * targetLength) };
  }).sort((a, b) => b.fit - a.fit);
  return { persona: ranked[0].persona, next: ranked[1].persona };
}

export interface IntimacyReport {
  persona: IntimacyPersona;
  next: IntimacyPersona;
  topics: IntimacyTopic[];
  levels: IntimacyLevel[];
  signs: RankedSign[];
  talk: string[];
  isEnough: boolean;
}

export function buildIntimacyReport(answers: IntimacyAnswers): IntimacyReport {
  const topics = TOPICS.flatMap((rule): IntimacyTopic[] => {
    const scores = rule.scales.map((scale) => measureIntimacy(answers, scale));
    const [first, second] = scores;
    if (first === null || second === null) {
      return [];
    }
    return [
      {
        id: rule.id,
        title: rule.title,
        poles: [
          { name: rule.names[0], score: first },
          { name: rule.names[1], score: second },
        ],
        text: rule.texts[(first >= HIGH_FROM ? 2 : 0) + (second >= HIGH_FROM ? 1 : 0)],
      },
    ];
  });

  const levels = LEVELS.flatMap((level): IntimacyLevel[] => {
    const score = measureIntimacy(answers, level.id);
    return score === null
      ? []
      : [
          {
            id: level.id,
            title: level.title,
            score,
            text: level.texts[score < 40 ? 0 : score <= 60 ? 1 : 2],
          },
        ];
  });

  const wins: Record<LoveSign, number> = { dotek: 0, slova: 0, cas: 0, pomoc: 0, pozornost: 0 };
  let answeredPairs = 0;
  for (const item of INTIMACY_ITEMS) {
    const value = answers[item.id];
    if (item.type === 'pair' && isValidIntimacyValue(item, value) && value > 0) {
      answeredPairs += 1;
      wins[item.signs[value - 1]] += 1;
    }
  }
  const signs =
    answeredPairs >= 5
      ? (Object.keys(wins) as LoveSign[])
          .map((id) => ({ id, ...SIGN_NAMES[id], wins: wins[id] }))
          .sort((a, b) => b.wins - a.wins)
      : [];

  const score = (scale: IntimacyScale) => measureIntimacy(answers, scale) ?? 50;
  const talk: [number, string][] = [
    [Math.abs(score('drive') - 50), 'Jak poznám, že máš chuť na blízkost, a jak to mám dát najevo já, aby v tom nebyl tlak?'],
    [score('brakes') - 45, 'Co ti chuť na blízkost spolehlivě vezme a s čím z toho můžu pomoct?'],
    [Math.abs(score('lead') - score('yield')) / 1.5, 'Kdy je ti příjemné, když vedu já, a kdy když vedeš ty?'],
    [Math.abs(score('explore') - score('anchor')) / 1.5, 'Je něco, co tě láká zkusit, a něco, co určitě nechceš?'],
    [60 - score('voice'), 'Je něco, co mi už dlouho chceš říct a nevíš jak?'],
    [55 - score('body'), 'Co se ti na mně líbí, a kdy se cítíš dobře ty?'],
    [score('bond') - 55, 'Kdy se mnou cítíš největší klid a důvěru?'],
    [signs.length > 0 ? signs[0].wins * 6 : 0, 'Z čeho nejvíc poznáš, že mi na tobě záleží, a čeho by mohlo být víc?'],
  ];

  return {
    ...matchPersona(answers),
    topics,
    levels,
    signs,
    talk: talk.sort((a, b) => b[0] - a[0]).slice(0, 4).map(([, text]) => text),
    isEnough: topics.filter((topic) => topic.id !== 'pritazlivost').length >= 3,
  };
}

const STORAGE_KEY = 'mapa-mysli:v1:intimita';

/** Uložené odpovědi, i rozpracované. Hotovo je, když má hodnotu každá otázka. */
export function loadIntimacy(): IntimacyAnswers | null {
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? 'null');
    if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return null;
    }
    const record = parsed as Record<string, unknown>;
    const answers: IntimacyAnswers = {};
    for (const item of INTIMACY_ITEMS) {
      const value = Object.prototype.hasOwnProperty.call(record, item.id) ? record[item.id] : null;
      if (isValidIntimacyValue(item, value)) {
        answers[item.id] = value;
      }
    }
    return Object.keys(answers).length > 0 ? answers : null;
  } catch {
    return null;
  }
}

export function saveIntimacy(answers: IntimacyAnswers): boolean {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(answers));
    return true;
  } catch {
    return false;
  }
}

export function deleteIntimacy(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Bez přístupu k úložišti v něm nic uložené není.
  }
}

export function firstOpenIndex(answers: IntimacyAnswers): number {
  const index = INTIMACY_ITEMS.findIndex((item) => answers[item.id] === undefined);
  return index === -1 ? INTIMACY_ITEMS.length : index;
}
