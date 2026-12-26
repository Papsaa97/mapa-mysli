import type { AxisId, LikertValue } from '../types/mindMap';

/**
 * Velký průzkum: druhá část testu. Ptá se přímo na to, co první část jen
 * odhaduje, a místo souhlasu často nechává vybírat mezi rovnocennými
 * možnostmi, kde se hůř odpovídá „jak se sluší“.
 */

export type LikertScale =
  | { kind: 'axis'; axis: AxisId }
  | { kind: 'reactivity' }
  | { kind: 'reassurance' }
  | { kind: 'distance' }
  | { kind: 'candour' };

export interface LikertItem {
  type: 'likert';
  id: string;
  text: string;
  scale: LikertScale;
  reverse: boolean;
}

export type DriveId =
  | 'jistota'
  | 'uspech'
  | 'vztahy'
  | 'svoboda'
  | 'poznani'
  | 'smysl';
export type LetterScale = 'intuition' | 'feeling';

export interface PairItem {
  type: 'pair';
  id: string;
  text: string;
  options: readonly [string, string];
  /** Co která možnost znamená: motivace, nebo strana čtyřpísmenného typu. */
  meaning:
    | { kind: 'drive'; ids: readonly [DriveId, DriveId] }
    | { kind: 'letter'; scale: LetterScale; high: 0 | 1 };
}

export type ScenarioScale = 'conflict' | 'thinking' | 'stress';

export interface ScenarioItem {
  type: 'scenario';
  id: string;
  text: string;
  scale: ScenarioScale;
  /** Pořadí možností odpovídá SCENARIO_STYLES[scale]. */
  options: readonly [string, string, string, string, string];
}

export type SceneId =
  | 'valley'
  | 'ridge'
  | 'campfire'
  | 'tent'
  | 'garden'
  | 'meadow'
  | 'cottage'
  | 'horizon';

export type PictureContent =
  | { kind: 'triad'; whole: ShapeId; part: ShapeId; otherWhole: ShapeId; otherPart: ShapeId }
  | { kind: 'figure'; seed: number }
  | { kind: 'scene'; scenes: readonly [SceneId, SceneId]; axis: AxisId };

export type ShapeId = 'square' | 'triangle' | 'circle' | 'diamond';

export interface PictureItem {
  type: 'picture';
  id: string;
  text: string;
  content: PictureContent;
  /** Popis možností pro čtečky obrazovky. Volba 1 znamená vyšší skóre. */
  options: readonly [string, string];
}

export type ExplorationItem = LikertItem | PairItem | ScenarioItem | PictureItem;

export interface ExplorationStage {
  id: string;
  title: string;
  intro: string;
  items: readonly ExplorationItem[];
}

export const SCENARIO_STYLES = {
  conflict: ['souteziva', 'spoluprace', 'kompromis', 'prizpusobeni', 'vyhybani'],
  thinking: ['pragmatik', 'analytik', 'realista', 'idealista', 'syntetik'],
  stress: ['utok', 'kontrola', 'stazeni', 'opora', 'unik'],
} as const satisfies Record<ScenarioScale, readonly string[]>;

function axisItem(id: string, axis: AxisId, reverse: boolean, text: string): LikertItem {
  return { type: 'likert', id, text, reverse, scale: { kind: 'axis', axis } };
}

function scaleItem(
  id: string,
  kind: 'reactivity' | 'reassurance' | 'distance' | 'candour',
  reverse: boolean,
  text: string,
): LikertItem {
  return { type: 'likert', id, text, reverse, scale: { kind } };
}

const HONEST_ITEMS: readonly LikertItem[] = [
  axisItem('x-ext-1', 'extraversion', false, 'Na oslavě, kde skoro nikoho neznám, se do hodiny s někým bavím.'),
  axisItem('x-con-1', 'conscientiousness', true, 'Nepříjemné úkoly odkládám, dokud opravdu nemusím.'),
  axisItem('x-hon-1', 'honesty', false, 'Kdyby mi v obchodě vrátili víc peněz, vrátím je, i když si toho nikdo nevšiml.'),
  scaleItem('x-can-1', 'candour', false, 'Nikdy o nikom nemluvím hezky do očí a ošklivě za zády.'),
  axisItem('x-ope-1', 'openness', true, 'U jídla, výletů i práce se nejradši držím toho, co znám.'),
  axisItem('x-emo-1', 'emotionality', false, 'Když je blízkému člověku zle, těžko myslím na něco jiného.'),
  axisItem('x-ris-1', 'riskAppetite', true, 'Do neznámé věci nejdu, dokud nevím, co můžu ztratit.'),
  axisItem('x-agr-1', 'agreeableness', false, 'Když mi někdo ublíží a omluví se, vracet se k tomu nepotřebuju.'),
  axisItem('x-cog-1', 'cognitiveStyle', false, 'Často vím, jak se rozhodnout, dřív než umím říct proč.'),
  scaleItem('x-can-2', 'candour', false, 'Svoje chyby přiznám vždycky a hned.'),
  axisItem('x-ext-2', 'extraversion', true, 'Když mi odpadne večerní program s lidmi, většinou se mi uleví.'),
  axisItem('x-hon-2', 'honesty', true, 'Když mi to pomůže, umím lidem zalichotit, i když si to nemyslím.'),
  axisItem('x-con-2', 'conscientiousness', false, 'Věci, které slíbím, si zapisuju nebo hlídám, aby na ně došlo.'),
  axisItem('x-emo-2', 'emotionality', true, 'Dojemné filmy a smutné příběhy mě většinou nechávají v klidu.'),
  scaleItem('x-can-3', 'candour', false, 'Nikdy nikomu nic nezávidím.'),
  axisItem('x-ope-2', 'openness', false, 'Baví mě číst nebo sledovat i věci, které nikdy prakticky nevyužiju.'),
  axisItem('x-agr-2', 'agreeableness', true, 'Když mě někdo kritizuje neprávem, vrátím mu to hned.'),
  axisItem('x-ris-2', 'riskAppetite', false, 'Radši zkusím něco, co nemusí vyjít, než si potom vyčítat, že to zůstalo ležet.'),
  axisItem('x-cog-2', 'cognitiveStyle', true, 'Než něco dražšího koupím, porovnám si parametry a recenze.'),
  scaleItem('x-can-4', 'candour', false, 'Pokaždé dodržím úplně všechno, co slíbím.'),
];

const CONFLICT_ITEMS: readonly ScenarioItem[] = [
  {
    type: 'scenario', id: 'k1', scale: 'conflict',
    text: 'Kolega před ostatními shodí vaši práci. Co nejspíš uděláte?',
    options: [
      'Hned se ohradím',
      'Vezmu ho stranou a chci slyšet, co mu vadí',
      'Uznám, v čem má pravdu, a chci totéž od něj',
      'Přijmu to, ať z toho není dusno',
      'Neřeknu nic a jdu od toho',
    ],
  },
  {
    type: 'scenario', id: 'k2', scale: 'conflict',
    text: 'Chcete na dovolenou k vodě, druhý na hory.',
    options: [
      'Přesvědčím ho, že voda je lepší',
      'Zjistíme, co od dovolené čekáme, a najdeme místo pro oba',
      'Půl týdne tam, půl týdne tam',
      'Pojedeme na hory, hlavně ať má radost',
      'Nechám to zatím plavat',
    ],
  },
  {
    type: 'scenario', id: 'k3', scale: 'conflict',
    text: 'Soused dělá už třetí večer hluk.',
    options: [
      'Jdu tam a chci, aby okamžitě přestal',
      'Zajdu za ním a domluvíme se, jak to dělat příště',
      'Navrhnu, že do devíti mi to nevadí a potom bude ticho',
      'Vydržím to, asi to potřebuje dokončit',
      'Pustím si nahlas televizi a neřeším to',
    ],
  },
  {
    type: 'scenario', id: 'k4', scale: 'conflict',
    text: 'Kamarád vám pořád nevrátil půjčené peníze.',
    options: [
      'Řeknu mu termín, do kdy je chci zpátky',
      'Zeptám se, co se děje, a vymyslíme to spolu',
      'Dohodnu se na splátkách nebo na části',
      'Odpustím mu to, kamarádství je víc',
      'Nezačínám o tom a čekám',
    ],
  },
  {
    type: 'scenario', id: 'k5', scale: 'conflict',
    text: 'Na poradě vítězí nápad, který podle vás nebude fungovat.',
    options: [
      'Řeknu rovnou, že je špatný, a stojím si za tím',
      'Ptám se na důvody a skládám z nápadů lepší',
      'Navrhnu vzít z každého nápadu kus',
      'Podpořím ho, když ho ostatní chtějí',
      'Nechám si to pro sebe',
    ],
  },
  {
    type: 'scenario', id: 'k6', scale: 'conflict',
    text: 'Blízký člověk vám vyčte, že na něj nemáte čas.',
    options: [
      'Bráním se, vždyť toho pro něj dělám dost',
      'Chci vědět, co mu chybí, a řeknu i svoje',
      'Slíbím jeden večer týdně, zbytek zůstane, jak je',
      'Omluvím se a svůj program zruším',
      'Navrhnu, že to probereme jindy',
    ],
  },
];

const DRIVE_STATEMENTS: Readonly<Record<DriveId, readonly string[]>> = {
  jistota: [
    'Mít peníze stranou na rok dopředu',
    'Vědět, co mě příští měsíc čeká',
    'Stálá práce, o kterou nepřijdu',
    'Bydlet tam, kde to znám',
    'Mít na všechno záložní plán',
  ],
  uspech: [
    'Dostat se na místo, kde rozhoduju',
    'Vyhrát v něčem, na čem mi záleží',
    'Aby se vědělo, co umím',
    'Vydělávat víc než většina kolem',
    'Vést tým, který je vidět',
  ],
  vztahy: [
    'Večer s nejbližšími',
    'Vědět, že se na mě doma těší',
    'Parta, která drží při sobě',
    'Být u toho, když mě blízcí potřebují',
    'Usmířit dva lidi, na kterých mi záleží',
  ],
  svoboda: [
    'Nemuset se nikomu zpovídat z času',
    'Sbalit se a zítra odjet',
    'Dělat si práci po svém',
    'Nemít závazky, které mě svazují',
    'Moct kdykoli změnit směr',
  ],
  poznani: [
    'Přijít na to, jak věc funguje uvnitř',
    'Naučit se něco úplně nového',
    'Objevit místo, kde skoro nikdo nebyl',
    'Rozlousknout problém, který jiní vzdali',
    'Dlouhý rozhovor o něčem, co mi vrtá hlavou',
  ],
  smysl: [
    'Moct se ráno podívat do zrcadla',
    'Zastat se někoho, kdo se bránit nemůže',
    'Odvést poctivou práci, i když ji nikdo neocení',
    'Nemuset lhát kvůli penězům',
    'Nechat po sobě něco, co pomůže druhým',
  ],
};

/** Každá motivace se potká s každou právě jednou, žádná nejde dvakrát po sobě. */
const DRIVE_PAIRS: readonly (readonly [DriveId, DriveId])[] = [
  ['jistota', 'svoboda'],
  ['poznani', 'vztahy'],
  ['smysl', 'uspech'],
  ['vztahy', 'jistota'],
  ['uspech', 'svoboda'],
  ['smysl', 'poznani'],
  ['svoboda', 'vztahy'],
  ['jistota', 'smysl'],
  ['uspech', 'poznani'],
  ['svoboda', 'smysl'],
  ['vztahy', 'uspech'],
  ['poznani', 'jistota'],
  ['smysl', 'vztahy'],
  ['svoboda', 'poznani'],
  ['uspech', 'jistota'],
];

const DRIVE_ITEMS: readonly PairItem[] = (() => {
  const used: Record<DriveId, number> = {
    jistota: 0, uspech: 0, vztahy: 0, svoboda: 0, poznani: 0, smysl: 0,
  };
  return DRIVE_PAIRS.map((ids, index) => {
    const options = ids.map((id) => {
      const text = DRIVE_STATEMENTS[id][used[id]];
      used[id] += 1;
      return text;
    });
    return {
      type: 'pair',
      id: `m${index + 1}`,
      text: 'Co by pro vás mělo větší cenu?',
      options: [options[0], options[1]],
      meaning: { kind: 'drive', ids },
    };
  });
})();

const REACTIVITY_ITEMS: readonly LikertItem[] = [
  scaleItem('r1', 'reactivity', false, 'Když mám špatný den, vytočí mě i maličkost.'),
  scaleItem('r2', 'reactivity', true, 'Když mi někdo něco vyčte, v klidu ho vyslechnu do konce.'),
  scaleItem('r3', 'reactivity', false, 'Nálada se mi během dne několikrát změní.'),
  scaleItem('r4', 'reactivity', true, 'Vztek ze mě vyprchá během pár minut.'),
  scaleItem('r5', 'reactivity', false, 'Když mě něco naštve, je to na mně hned vidět nebo slyšet.'),
  scaleItem('r6', 'reactivity', true, 'Zkažené ráno mi málokdy pokazí celý den.'),
  scaleItem('r7', 'reactivity', false, 'Po hádce to ve mně pracuje ještě několik hodin.'),
  scaleItem('r8', 'reactivity', true, 'Věci, které nemůžu ovlivnit, dokážu pustit z hlavy.'),
];

const STRESS_ITEMS: readonly ScenarioItem[] = [
  {
    type: 'scenario', id: 's1', scale: 'stress',
    text: 'V pátek odpoledne přijde úkol, který musí být hotový do večera. Co udělá vaše první minuta?',
    options: [
      'Naštve mě to a řeknu to nahlas',
      'Sepíšu si pořadí a jedu',
      'Zavřu se a nechci s nikým mluvit',
      'Zavolám někomu, kdo mi pomůže',
      'Dám si nejdřív kafe a na chvíli vypnu',
    ],
  },
  {
    type: 'scenario', id: 's2', scale: 'stress',
    text: 'Čekáte na výsledek, na kterém hodně záleží.',
    options: [
      'Utrhnu se i na lidi, kteří za to nemůžou',
      'Chystám si plán pro každou možnost',
      'Mlčím a nikomu nic neříkám',
      'Potřebuju o tom s někým mluvit',
      'Zaberu se do filmu, hry nebo práce',
    ],
  },
  {
    type: 'scenario', id: 's3', scale: 'stress',
    text: 'Pokazí se věc, za kterou odpovídáte.',
    options: [
      'Hledám, kdo to zavinil',
      'Hned to napravuju bod po bodu',
      'Beru to na sebe a potichu se tím užírám',
      'Jdu za někým zkušenějším',
      'Potřebuju od toho na chvíli pryč',
    ],
  },
  {
    type: 'scenario', id: 's4', scale: 'stress',
    text: 'Máte za sebou týden, kdy toho bylo moc.',
    options: [
      'Vybuchnu kvůli hlouposti',
      'Uklidím a srovnám si věci na další týden',
      'Chci být o samotě',
      'Chci být s blízkými',
      'Jdu ven, sportovat nebo se bavit',
    ],
  },
  {
    type: 'scenario', id: 's5', scale: 'stress',
    text: 'Někdo na vás zvýší hlas.',
    options: [
      'Zvýším ho taky',
      'Držím se věci, která se má vyřešit',
      'Zmlknu a stáhnu se',
      'Později to s někým proberu',
      'Odlehčím to vtipem',
    ],
  },
];

const THINKING_ITEMS: readonly ScenarioItem[] = [
  {
    type: 'scenario', id: 't1', scale: 'thinking',
    text: 'Kupujete ojeté auto. Co nakonec rozhodne?',
    options: [
      'Je k mání hned, jezdí a cena sedí',
      'Srovnání nájezdu, cen a známých závad',
      'Stav, který vidím na vlastní oči, ne řeči prodejce',
      'Že poslouží celé rodině a prodejce jedná férově',
      'Nečekaná možnost, třeba úplně jiný typ auta',
    ],
  },
  {
    type: 'scenario', id: 't2', scale: 'thinking',
    text: 'V práci něco nefunguje. Čím začnete?',
    options: [
      'Zkusím první opravu, která jde udělat hned',
      'Projdu postup krok za krokem a hledám příčinu',
      'Pojmenuju nahlas, co a kdo to kazí',
      'Dám lidi dohromady, ať to vyhovuje všem',
      'Zpochybním, jestli to vůbec děláme správně',
    ],
  },
  {
    type: 'scenario', id: 't3', scale: 'thinking',
    text: 'Známý vám nadšeně vypráví svůj plán. Na co se zeptáte nebo co řeknete?',
    options: [
      '„A čím můžeš začít zítra?“',
      '„Máš to spočítané?“',
      '„Tohle a tohle ti nevyjde.“',
      '„Komu to pomůže?“',
      '„A co kdybys to celé otočil?“',
    ],
  },
  {
    type: 'scenario', id: 't4', scale: 'thinking',
    text: 'Nečekaně dostanete 50\u00A0000\u00A0korun.',
    options: [
      'Použiju je na to, co je zrovna potřeba',
      'Porovnám možnosti a spočítám, co se vyplatí',
      'Nechám je stranou, vždycky se něco pokazí',
      'Udělám radost blízkým nebo někomu pomůžu',
      'Vyzkouším nápad, který mi dlouho leží v hlavě',
    ],
  },
  {
    type: 'scenario', id: 't5', scale: 'thinking',
    text: 'Přečtete si zprávu, která vás překvapí.',
    options: [
      'Zajímá mě, co to pro mě prakticky znamená',
      'Hledám zdroj a čísla',
      'Nevěřím tomu, dokud to neuvidím',
      'Myslím na lidi, kterých se to dotkne',
      'Napadají mě souvislosti, o kterých se tam nepíše',
    ],
  },
  {
    type: 'scenario', id: 't6', scale: 'thinking',
    text: 'Skupina se nemůže na něčem shodnout.',
    options: [
      'Navrhnu něco, co jde hned vyzkoušet',
      'Sepíšu pro a proti',
      'Připomenu, na co reálně máme',
      'Hledám, na čem záleží všem',
      'Zastanu opačný názor, ať se to pohne',
    ],
  },
];

function letterItem(
  id: string,
  scale: LetterScale,
  high: 0 | 1,
  options: readonly [string, string],
): PairItem {
  return {
    type: 'pair',
    id,
    text: 'Co na vás sedí víc?',
    options,
    meaning: { kind: 'letter', scale, high },
  };
}

const LETTER_ITEMS: readonly PairItem[] = [
  letterItem('l1', 'intuition', 1, ['Všímám si, co přesně zaznělo', 'Všímám si, co se tím myslelo']),
  letterItem('l2', 'feeling', 0, ['Kamarádovi s problémem dělám oporu', 'Kamarádovi s problémem hledám řešení']),
  letterItem('l3', 'intuition', 0, ['Při vyprávění odskakuju k souvislostem', 'Při vyprávění jdu popořadě']),
  letterItem('l4', 'feeling', 1, ['Spravedlivé je měřit všem stejně', 'Spravedlivé je brát ohled na to, čím kdo prochází']),
  letterItem('l5', 'intuition', 1, ['Nový přístroj zapojuju podle návodu', 'Nový přístroj zkouším podle citu']),
  letterItem('l6', 'feeling', 0, ['Pravdu radši slyším řečenou citlivě', 'Pravdu radši slyším rovnou, i když bolí']),
  letterItem('l7', 'intuition', 0, ['Zajímá mě, co by mohlo být', 'Zajímá mě, co je teď']),
  letterItem('l8', 'feeling', 1, ['U rozhodnutí se ptám, co dává smysl', 'U rozhodnutí se ptám, komu to ublíží']),
  letterItem('l9', 'intuition', 1, ['Víc věřím zkušenosti', 'Víc věřím tušení']),
  letterItem('l10', 'feeling', 0, ['Víc mě potěší upřímné poděkování', 'Víc mě potěší uznání za výkon']),
];

const BOND_ITEMS: readonly LikertItem[] = [
  scaleItem('b1', 'reassurance', false, 'Když mi blízký člověk dlouho neodepíše, začnu přemýšlet, co se mezi námi stalo.'),
  scaleItem('b2', 'distance', true, 'S blízkými sdílím i věci, za které se stydím.'),
  scaleItem('b3', 'reassurance', true, 'I po hádce mám jistotu, že náš vztah vydrží.'),
  scaleItem('b4', 'distance', false, 'O tom, co mě trápí, mluvím až ve chvíli, kdy je to vyřešené.'),
  scaleItem('b5', 'reassurance', false, 'Potřebuju občas slyšet, že na mně druhému záleží.'),
  scaleItem('b6', 'distance', true, 'Když je mi zle, hledám blízkost druhých.'),
  scaleItem('b7', 'reassurance', true, 'Nevadí mi, když má partner nebo kamarád program beze mě.'),
  scaleItem('b8', 'distance', false, 'Když je na mě někdo moc upnutý, potřebuju odstup.'),
];

const SHAPE_NAMES: Readonly<Record<ShapeId, { whole: string; parts: string }>> = {
  square: { whole: 'Velký čtverec', parts: 'z malých čtverců' },
  triangle: { whole: 'Velký trojúhelník', parts: 'z malých trojúhelníků' },
  circle: { whole: 'Velký kruh', parts: 'z malých kruhů' },
  diamond: { whole: 'Velký kosočtverec', parts: 'z malých kosočtverců' },
};

export function describeCompound(whole: ShapeId, part: ShapeId): string {
  return `${SHAPE_NAMES[whole].whole} ${SHAPE_NAMES[part].parts}`;
}

function triadItem(
  id: string,
  whole: ShapeId,
  part: ShapeId,
  otherWhole: ShapeId,
  otherPart: ShapeId,
): PictureItem {
  return {
    type: 'picture',
    id,
    text: 'Který z dolních obrázků se vám zdá podobnější tomu hornímu?',
    content: { kind: 'triad', whole, part, otherWhole, otherPart },
    // Volba 0: stejné díly, jiný celek. Volba 1: stejný celek, jiné díly.
    options: [describeCompound(otherWhole, part), describeCompound(whole, otherPart)],
  };
}

function figureItem(id: string, seed: number): PictureItem {
  return {
    type: 'picture',
    id,
    text: 'Který obrazec se vám víc líbí?',
    content: { kind: 'figure', seed },
    options: ['Jednoduchý pravidelný obrazec', 'Složitý nepravidelný obrazec'],
  };
}

function sceneItem(
  id: string,
  axis: AxisId,
  scenes: readonly [SceneId, SceneId],
  options: readonly [string, string],
): PictureItem {
  return {
    type: 'picture',
    id,
    text: 'Kde by vám teď bylo líp?',
    content: { kind: 'scene', scenes, axis },
    options,
  };
}

const PICTURE_ITEMS: readonly PictureItem[] = [
  triadItem('p1', 'square', 'square', 'triangle', 'triangle'),
  figureItem('p2', 6),
  sceneItem('p3', 'extraversion', ['tent', 'campfire'], ['Stan o samotě u jezera', 'Oheň s partou lidí']),
  triadItem('p4', 'triangle', 'circle', 'square', 'square'),
  figureItem('p5', 13),
  triadItem('p6', 'circle', 'diamond', 'triangle', 'square'),
  sceneItem('p7', 'riskAppetite', ['valley', 'ridge'], ['Pohodlná cesta údolím', 'Úzká cesta po skalnatém hřebeni']),
  figureItem('p8', 20),
  triadItem('p9', 'diamond', 'triangle', 'circle', 'circle'),
  sceneItem('p10', 'conscientiousness', ['meadow', 'garden'], ['Divoká louka', 'Zahrada v rovných řádcích']),
  figureItem('p11', 27),
  triadItem('p12', 'square', 'circle', 'diamond', 'triangle'),
  sceneItem('p13', 'openness', ['cottage', 'horizon'], ['Známá chalupa se světlem v okně', 'Cesta, která mizí za obzorem']),
  figureItem('p14', 34),
  triadItem('p15', 'triangle', 'square', 'circle', 'diamond'),
  figureItem('p16', 41),
];

export const EXPLORATION_STAGES: readonly ExplorationStage[] = [
  {
    id: 'doopravdy',
    title: 'Jak to máte doopravdy',
    intro: 'Obyčejné věci, bez správných odpovědí. Vyberte, co platí, ne co by platit mělo.',
    items: HONEST_ITEMS,
  },
  {
    id: 'obrazky',
    title: 'Obrázky',
    intro: 'Nepřemýšlejte, dejte na první dojem.',
    items: PICTURE_ITEMS,
  },
  {
    id: 'konflikt',
    title: 'Když přijde konflikt',
    intro: 'Vyberte, co byste nejspíš udělali, i kdyby to nebylo nejlepší řešení.',
    items: CONFLICT_ITEMS,
  },
  {
    id: 'motivace',
    title: 'Co vás žene',
    intro: 'Vždy jen jedno ze dvou. Dobré je oboje, jde o to, co váží víc.',
    items: DRIVE_ITEMS,
  },
  {
    id: 'tlak',
    title: 'Nálada a tlak',
    intro: 'Vzpomeňte si na poslední měsíc a odpovídejte podle něj.',
    items: [...REACTIVITY_ITEMS, ...STRESS_ITEMS],
  },
  {
    id: 'mysleni',
    title: 'Jak přemýšlíte',
    intro: 'Co vás napadne jako první.',
    items: [...THINKING_ITEMS, ...LETTER_ITEMS],
  },
  {
    id: 'blizci',
    title: 'Blízcí lidé',
    intro: 'Myslete na partnera, rodinu nebo nejbližší kamarády.',
    items: BOND_ITEMS,
  },
];

export const EXPLORATION_ITEMS: readonly ExplorationItem[] = EXPLORATION_STAGES.flatMap(
  (stage) => stage.items,
);

export const EXPLORATION_ITEM_COUNT = EXPLORATION_ITEMS.length;
export const EXPLORATION_MINUTES = 15;

const ITEMS_BY_ID = new Map(EXPLORATION_ITEMS.map((item) => [item.id, item]));

export function getExplorationItem(id: string): ExplorationItem | undefined {
  return ITEMS_BY_ID.get(id);
}

export function isValidExplorationValue(item: ExplorationItem, value: unknown): value is number {
  if (typeof value !== 'number' || !Number.isInteger(value)) {
    return false;
  }
  switch (item.type) {
    case 'likert':
      return value >= 1 && value <= 5;
    case 'scenario':
      return value >= 0 && value <= 4;
    default:
      return value === 0 || value === 1;
  }
}

/** Posun pořadí možností, aby stejný styl nebyl vždy na stejném místě. */
export function optionOrder(item: ExplorationItem): number[] {
  if (item.type === 'scenario') {
    const shift = [...item.id].reduce((sum, char) => sum + char.charCodeAt(0), 0) % 5;
    return [0, 1, 2, 3, 4].map((index) => (index + shift) % 5);
  }
  if (item.type === 'picture') {
    const number = Number.parseInt(item.id.slice(1), 10);
    return number % 4 < 2 ? [0, 1] : [1, 0];
  }
  return [0, 1];
}

const DEMO_SCENARIOS: Readonly<Record<string, number>> = {
  k1: 1, k2: 1, k3: 2, k4: 1, k5: 1, k6: 3,
  t1: 1, t2: 1, t3: 1, t4: 4, t5: 1, t6: 3,
  s1: 1, s2: 2, s3: 1, s4: 2, s5: 1,
};
const DEMO_DRIVES: readonly DriveId[] = [
  'poznani', 'smysl', 'vztahy', 'jistota', 'svoboda', 'uspech',
];
const DEMO_LEANINGS: Readonly<Record<string, number>> = {
  honesty: 4, emotionality: 4, extraversion: 3, agreeableness: 3,
  conscientiousness: 4, openness: 5, cognitiveStyle: 2, riskAppetite: 4,
  reactivity: 3, reassurance: 3, distance: 4, candour: 3,
};

export function getDemoExplorationAnswers(): Record<string, number> {
  return Object.fromEntries(
    EXPLORATION_ITEMS.map((item, index) => {
      if (item.type === 'likert') {
        const key = item.scale.kind === 'axis' ? item.scale.axis : item.scale.kind;
        const leaning = DEMO_LEANINGS[key];
        return [item.id, (item.reverse ? 6 - leaning : leaning) as LikertValue];
      }
      if (item.type === 'scenario') {
        return [item.id, DEMO_SCENARIOS[item.id]];
      }
      if (item.type === 'picture') {
        if (item.content.kind === 'triad') return [item.id, index % 3 === 0 ? 1 : 0];
        if (item.content.kind === 'figure') return [item.id, index % 4 === 0 ? 0 : 1];
        return [item.id, item.content.axis === 'extraversion' ? 0 : 1];
      }
      if (item.meaning.kind === 'drive') {
        const [first, second] = item.meaning.ids;
        return [
          item.id,
          DEMO_DRIVES.indexOf(first) < DEMO_DRIVES.indexOf(second) ? 0 : 1,
        ];
      }
      const wantsHigh = index % 2 === 0;
      return [item.id, wantsHigh ? item.meaning.high : 1 - item.meaning.high];
    }),
  );
}
