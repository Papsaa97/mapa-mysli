import type {
  AnswerMap,
  AxisDefinition,
  AxisId,
  LikertOption,
  Question,
  TestMode,
} from '../types/mindMap';

function deepFreeze<T>(value: T): T {
  if (value !== null && typeof value === 'object') {
    if (!Object.isFrozen(value)) {
      Object.freeze(value);
    }
    const record = value as unknown as Record<PropertyKey, unknown>;
    for (const key of Reflect.ownKeys(record)) {
      const nested = record[key];
      if (nested !== null && typeof nested === 'object' && !Object.isFrozen(nested)) {
        deepFreeze(nested);
      }
    }
  }
  return value;
}

export const LIKERT_OPTIONS: readonly LikertOption[] = deepFreeze([
  {
    value: 1,
    keyHint: '1',
    label: 'Rozhodně nesouhlasím',
    shortLabel: 'Rozhodně ne',
  },
  {
    value: 2,
    keyHint: '2',
    label: 'Spíše nesouhlasím',
    shortLabel: 'Spíše ne',
  },
  {
    value: 3,
    keyHint: '3',
    label: 'Neutrální',
    shortLabel: 'Neutrální',
  },
  {
    value: 4,
    keyHint: '4',
    label: 'Spíše souhlasím',
    shortLabel: 'Spíše ano',
  },
  {
    value: 5,
    keyHint: '5',
    label: 'Rozhodně souhlasím',
    shortLabel: 'Rozhodně ano',
  },
]);

const HONESTY_AXIS: AxisDefinition = {
  id: 'honesty',
  name: 'Poctivost a pokora',
  shortName: 'Poctivost',
  summary:
    'Tato osa ukazuje, jak vyvažujete přímou férovost a skromnost oproti strategickému budování vlivu, prestiže a osobních ambicí.',
  leftPole: {
    label: 'Přímý a férový',
    description:
      'Stavíte na transparentních pravidlech, rovnosti v jednání a vnitřní integritě bez potřeby zdůrazňovat vlastní status.',
  },
  rightPole: {
    label: 'Strategický a ambiciózní',
    description:
      'Přemýšlíte v tazích dopředu, vědomě rozvíjíte svůj vliv a motivuje vás viditelné uznání i vysoké cíle.',
  },
  highScorePole: 'left',
  bands: {
    low: {
      level: 'low',
      label: 'Nízké',
      rangeLabel: '0–39 %',
      title: 'Strategický tah na cíl, prestiž a vliv',
      description:
        'Při jednání přirozeně sledujete mocenskou dynamiku, vyjednávací pozici a dlouhodobý prospěch. Silné ambice vám pomáhají otevírat dveře k náročným příležitostem a prosazovat smělé plány.',
    },
    balanced: {
      level: 'balanced',
      label: 'Vyvážené',
      rangeLabel: '40–60 %',
      title: 'Spojení férovosti a zdravých ambicí',
      description:
        'Dokážete spojit otevřené a slušné jednání s jasným tahem na výsledek a zdravou ctižádostí. Umíte si říct o zasloužené uznání bez opouštění vlastních zásad.',
    },
    high: {
      level: 'high',
      label: 'Vysoké',
      rangeLabel: '61–100 %',
      title: 'Otevřenost, férová pravidla a skromnost',
      description:
        'Největší hodnotu má pro vás čistá a přímá cesta, rovnocenný respekt k lidem a důvěryhodnost. Ve skupině snadno budujete dlouhodobou důvěru, protože vaše slova i činy drží pohromadě.',
    },
  },
};

const EMOTIONALITY_AXIS: AxisDefinition = {
  id: 'emotionality',
  name: 'Emoční reaktivita',
  shortName: 'Emoce',
  summary:
    'Tato osa popisuje, jak intenzivně prožíváte napětí, změny a emoce druhých oproti udržování věcného odstupu a klidné stability.',
  leftPole: {
    label: 'Klidný a odolný',
    description:
      'Pod tlakem si udržujete soustředění, rychle se vracíte k věcnému řešení a oporu nacházíte především ve vlastní stabilitě.',
  },
  rightPole: {
    label: 'Citlivý a vnímavý',
    description:
      'Jemně zachytáváte nálady okolí, prožíváte události do hloubky a ceníte si blízkého emočního sdílení.',
  },
  highScorePole: 'right',
  bands: {
    low: {
      level: 'low',
      label: 'Nízké',
      rangeLabel: '0–39 %',
      title: 'Vnitřní stabilita a věcný odstup pod tlakem',
      description:
        'Náhlé změny ani vypjaté situace vás snadno nevyvedou z rovnováhy a dokážete jednat s chladnou hlavou. Pro své okolí býváte spolehlivou kotvou ve chvílích, kdy ostatní cítí nejistotu.',
    },
    balanced: {
      level: 'balanced',
      label: 'Vyvážené',
      rangeLabel: '40–60 %',
      title: 'Vyvážené prožívání s pevnou oporou',
      description:
        'Vnímáte důležité emoční signály u sebe i druhých, ale zároveň si dokážete udržet potřebný nadhled. Díky tomu spojujete lidskou empatii s klidným rozhodováním v náročných dnech.',
    },
    high: {
      level: 'high',
      label: 'Vysoké',
      rangeLabel: '61–100 %',
      title: 'Vysoká empatie a citlivý emoční radar',
      description:
        'Máte jemný cit pro atmosféru, mezilidské nuance i možné dopady rozhodnutí na blízké lidi. Hluboké prožívání obohacuje vaše vztahy a pomáhá včas zachytit skrytá rizika.',
    },
  },
};

const EXTRAVERSION_AXIS: AxisDefinition = {
  id: 'extraversion',
  name: 'Extraverze a energie',
  shortName: 'Extraverze',
  summary:
    'Tato osa mapuje, odkud čerpáte duševní energii a jak přirozeně vystupujete ve skupinové interakci oproti tichému soustředění.',
  leftPole: {
    label: 'Tichý pozorovatel',
    description:
      'Sílu dobíjíte v klidu, v hlubokém soustředění a v nerušených rozhovorech v úzkém kruhu.',
  },
  rightPole: {
    label: 'Společenský tahoun',
    description:
      'Živá diskuse, nová setkání a aktivní vedení skupiny vás přirozeně nabíjejí a rozvíjejí vaše nápady.',
  },
  highScorePole: 'right',
  bands: {
    low: {
      level: 'low',
      label: 'Nízké',
      rangeLabel: '0–39 %',
      title: 'Dobíjení energie v tichu a hluboké pozornosti',
      description:
        'Nejlépe fungujete v prostředí, kde máte prostor promyslet své myšlenky dříve, než je vyslovíte nahlas. Do debat přinášíte pozorné naslouchání, rozvahu a přesně mířené postřehy.',
    },
    balanced: {
      level: 'balanced',
      label: 'Vyvážené',
      rangeLabel: '40–60 %',
      title: 'Pružné střídání společnosti a klidu',
      description:
        'Přirozeně se zapojujete do společenského dění, ale po intenzivním dni dokážete stejně dobře ocenit ticho a vlastní prostor. Snadno se pohybujete mezi rolí řečníka a pozorného posluchače.',
    },
    high: {
      level: 'high',
      label: 'Vysoké',
      rangeLabel: '61–100 %',
      title: 'Aktivní energie ve skupině a živé debatě',
      description:
        'Kontakt s lidmi, sdílení podnětů a společné tempo vám dodávají elán a urychlují vaše uvažování. V týmech přirozeně propojujete ostatní a udržujete rozhovor v chodu.',
    },
  },
};

const AGREEABLENESS_AXIS: AxisDefinition = {
  id: 'agreeableness',
  name: 'Přívětivost v konfliktu',
  shortName: 'Přívětivost',
  summary:
    'Tato osa zachycuje váš styl při neshodách, tedy zda dáváte přednost přímé a ostré konfrontaci, nebo trpělivému hledání shody.',
  leftPole: {
    label: 'Konfrontační a přímý',
    description:
      'Slabá místa a porušené dohody pojmenováváte bez obalu a pevně bráníte svůj pohled i v ostré diskusi.',
  },
  rightPole: {
    label: 'Smířlivý a tolerantní',
    description:
      'V napjatých chvílích hledáte společnou půdu, tlumíte ostré hrany a pečujete o dlouhodobou pohodu ve vztazích.',
  },
  highScorePole: 'right',
  bands: {
    low: {
      level: 'low',
      label: 'Nízké',
      rangeLabel: '0–39 %',
      title: 'Přímé pojmenování rozporů a pevný postoj',
      description:
        'Při neshodě jdete rovnou k jádru věci a jasně vymezujete, co považujete za správné a funkční. Tato přímočarost pomáhá rychle odhalit skryté chyby a vyčistit vzduch.',
    },
    balanced: {
      level: 'balanced',
      label: 'Vyvážené',
      rangeLabel: '40–60 %',
      title: 'Věcné hranice s respektem ke shodě',
      description:
        'Umíte otevřeně nesouhlasit tam, kde jde o podstatnou věc, a přitom si hlídáte kultivovaný tón i vztahy. Hledáte konstruktivní kompromis a přitom si pevně držíte vlastní hranice.',
    },
    high: {
      level: 'high',
      label: 'Vysoké',
      rangeLabel: '61–100 %',
      title: 'Hledání souladu, trpělivost a smířlivost',
      description:
        'V náročných rozhovorech přirozeně přinášíte klid, ochotu porozumět druhé straně a prostor pro dohodu. Vaše trpělivost pomáhá udržet spolupráci i tam, kde ostatní ztrácejí nervy.',
    },
  },
};

const CONSCIENTIOUSNESS_AXIS: AxisDefinition = {
  id: 'conscientiousness',
  name: 'Svědomitost a řád',
  shortName: 'Svědomitost',
  summary:
    'Tato osa ukazuje, zda se vám lépe tvoří ve volném, pružném rytmu improvizace, nebo v přehledné struktuře a důsledném plánu.',
  leftPole: {
    label: 'Spontánní a flexibilní',
    description:
      'Pružně reagujete na aktuální vývoj, přeskakujete podle inspirace a těžíte ze svobody improvizace.',
  },
  rightPole: {
    label: 'Systematický a disciplinovaný',
    description:
      'Rozkládáte úkoly do jasných kroků, držíte stabilní tempo a dotahujete závazky pečlivě až do konce.',
  },
  highScorePole: 'right',
  bands: {
    low: {
      level: 'low',
      label: 'Nízké',
      rangeLabel: '0–39 %',
      title: 'Improvizace, pružnost a tah okamžitého nápadu',
      description:
        'Rychlé změny plánu berete přirozeně a v dynamickém prostředí se orientujete bez svazujících šablon. Vaše pružnost přináší živé nápady ve chvílích, kdy pevné scénáře přestávají platit.',
    },
    balanced: {
      level: 'balanced',
      label: 'Vyvážené',
      rangeLabel: '40–60 %',
      title: 'Zdravý řád s prostorem pro přizpůsobení',
      description:
        'Držíte hlavní směr a důležité termíny, ale zároveň si necháváte dost volnosti pro nové podněty. Dokážete plán upravit za pochodu, aniž by se rozpadl celkový výsledek.',
    },
    high: {
      level: 'high',
      label: 'Vysoké',
      rangeLabel: '61–100 %',
      title: 'Struktura, důslednost a stabilní disciplína',
      description:
        'Přehledný systém, pečlivá příprava a dotažení detailů vám dávají jistotu i vysokou spolehlivost. Zvládáte dlouhodobé cíle díky vytrvalému tempu i ve dnech slabší motivace.',
    },
  },
};

const OPENNESS_AXIS: AxisDefinition = {
  id: 'openness',
  name: 'Otevřenost a zvídavost',
  shortName: 'Otevřenost',
  summary:
    'Tato osa vyjadřuje poměr mezi zaměřením na ověřenou praxi a hmatatelný užitek oproti chuti zkoumat nové teorie, obory a neotřelé myšlenky.',
  leftPole: {
    label: 'Pragmatický realista',
    description:
      'Spoléháte na časem ověřené postupy, praktickou proveditelnost a jasný dopad v každodenní realitě.',
  },
  rightPole: {
    label: 'Hledač nových myšlenek',
    description:
      'Přitahují vás neotřelé koncepty, odlišné úhly pohledu, abstraktní souvislosti a tvořivé objevování.',
  },
  highScorePole: 'right',
  bands: {
    low: {
      level: 'low',
      label: 'Nízké',
      rangeLabel: '0–39 %',
      title: 'Osvědčená praxe a hmatatelné výsledky',
      description:
        'Při hodnocení nápadů se soustředíte na to, co spolehlivě funguje v reálném provozu a přináší konkrétní užitek. Díky pevnému zakotvení v praxi neztrácíte čas planými teoriemi.',
    },
    balanced: {
      level: 'balanced',
      label: 'Vyvážené',
      rangeLabel: '40–60 %',
      title: 'Propojení nových nápadů s reálným dopadem',
      description:
        'Zajímají vás čerstvé inspirace i neotřelé pohledy, ale zároveň přirozeně ověřujete jejich praktický přínos. Snadno překládáte zajímavé koncepty do funkčních kroků.',
    },
    high: {
      level: 'high',
      label: 'Vysoké',
      rangeLabel: '61–100 %',
      title: 'Zvídavost, abstrakce a originální koncepty',
      description:
        'Neustále rozšiřujete svůj obzor přes nové obory, nečekané otázky a neobvyklá propojení. Vaše mysl přirozeně hledá svěží perspektivy tam, kde ostatní vidí jen zaběhnutou rutinu.',
    },
  },
};

const COGNITIVE_STYLE_AXIS: AxisDefinition = {
  id: 'cognitiveStyle',
  name: 'Kognitivní styl',
  shortName: 'Kognitivní styl',
  summary:
    'Tato osa popisuje, jak zpracováváte složité informace, tedy zda stavíte především na datech a logickém rozkladu, nebo na celostním vhledu a intuici.',
  leftPole: {
    label: 'Analyticko-datový',
    description:
      'Problémy rozebíráte krok za krokem, opíráte se o měřitelná kritéria, důkazy a přísnou logickou kontrolu.',
  },
  rightPole: {
    label: 'Intuitivně-celostní',
    description:
      'Rychle zachytáváte celkový obraz, čtete skryté vzorce mezi řádky a opíráte se o syntetický vnitřní vhled.',
  },
  highScorePole: 'right',
  bands: {
    low: {
      level: 'low',
      label: 'Nízké',
      rangeLabel: '0–39 %',
      title: 'Fakta, logický rozklad a ověřitelná data',
      description:
        'Nejistotu snižujete systematickým sběrem důkazů, přesným porovnáním variant a hledáním jasných příčin. Vaše rozhodnutí stojí na pevných argumentech, které obstojí při podrobném přezkoumání.',
    },
    balanced: {
      level: 'balanced',
      label: 'Vyvážené',
      rangeLabel: '40–60 %',
      title: 'Propojení datové analýzy s vhledem',
      description:
        'Dokážete zachytit celkový směr situace a zároveň svá tušení poctivě ověřit fakty a logikou. Podle povahy problému pružně přepínáte mezi detailem a nadhledem.',
    },
    high: {
      level: 'high',
      label: 'Vysoké',
      rangeLabel: '61–100 %',
      title: 'Celostní pohled, rychlý vhled a souvislosti',
      description:
        'Přirozeně vnímáte širší kontext a propojujete zdánlivě vzdálené podněty do jednoho smysluplného obrazu. V nejednoznačných situacích rychle vycítíte směr dříve, než jsou k dispozici všechna čísla.',
    },
  },
};

const RISK_APPETITE_AXIS: AxisDefinition = {
  id: 'riskAppetite',
  name: 'Tempo a vztah k riziku',
  shortName: 'Vztah k riziku',
  summary:
    'Tato osa zachycuje vaše přirozené tempo při rozhodování v nejistotě, od rozvážného jištění rezerv po svižné experimentování v praxi.',
  leftPole: {
    label: 'Opatrný stratég',
    description:
      'Před větším krokem mapujete rizika, připravujete záložní varianty a chráníte dlouhodobou stabilitu.',
  },
  rightPole: {
    label: 'Odvážný experimentátor',
    description:
      'Nové příležitosti zkoušíte svižně v praxi, učíte se za pochodu a změnu vnímáte jako prostor pro růst.',
  },
  highScorePole: 'right',
  bands: {
    low: {
      level: 'low',
      label: 'Nízké',
      rangeLabel: '0–39 %',
      title: 'Rozvaha, plánování rezerv a promyšlené kroky',
      description:
        'Než uděláte zásadní změnu, pečlivě zvážíte dopady a vytvoříte si bezpečný polštář. Díky promyšlené strategii předcházíte zbytečným ztrátám a budujete stabilní dlouhodobý postup.',
    },
    balanced: {
      level: 'balanced',
      label: 'Vyvážené',
      rangeLabel: '40–60 %',
      title: 'Uvážlivé zkoušení nových příležitostí',
      description:
        'Umíte využít slibnou šanci včas, ale zároveň hlídáte, aby případný neúspěch neohrozil důležitý základ. Spojujete zdravou odvahu s realistickým odhadem možných následků.',
    },
    high: {
      level: 'high',
      label: 'Vysoké',
      rangeLabel: '61–100 %',
      title: 'Svižné tempo, odvaha a učení praxí',
      description:
        'Místo dlouhého vyčkávání na dokonalé podmínky raději rychle vyzkoušíte živý pokus a zpětnou vazbu z reality. Dynamické prostředí a smělé výzvy ve vás probouzejí energii i tvořivost.',
    },
  },
};

export const AXES: readonly AxisDefinition[] = deepFreeze([
  HONESTY_AXIS,
  EMOTIONALITY_AXIS,
  EXTRAVERSION_AXIS,
  AGREEABLENESS_AXIS,
  CONSCIENTIOUSNESS_AXIS,
  OPENNESS_AXIS,
  COGNITIVE_STYLE_AXIS,
  RISK_APPETITE_AXIS,
]);

export const AXIS_MAP: Readonly<Record<AxisId, AxisDefinition>> = deepFreeze({
  honesty: HONESTY_AXIS,
  emotionality: EMOTIONALITY_AXIS,
  extraversion: EXTRAVERSION_AXIS,
  agreeableness: AGREEABLENESS_AXIS,
  conscientiousness: CONSCIENTIOUSNESS_AXIS,
  openness: OPENNESS_AXIS,
  cognitiveStyle: COGNITIVE_STYLE_AXIS,
  riskAppetite: RISK_APPETITE_AXIS,
});

export const QUESTIONS: readonly Question[] = deepFreeze([
  // Block 1 (Quick mode)
  {
    id: 'q01',
    order: 1,
    axis: 'honesty',
    reverse: false,
    inQuickMode: true,
    text: 'Při jednání s lidmi kladu na první místo otevřenost a férová pravidla.',
  },
  {
    id: 'q02',
    order: 2,
    axis: 'emotionality',
    reverse: true,
    inQuickMode: true,
    text: 'I v napjatých a náročných chvílích si udržuji vnitřní klid a chladnou hlavu.',
  },
  {
    id: 'q03',
    order: 3,
    axis: 'extraversion',
    reverse: false,
    inQuickMode: true,
    text: 'Setkání s novými lidmi a živé rozhovory mi dodávají energii a chuť do dalších aktivit.',
  },
  {
    id: 'q04',
    order: 4,
    axis: 'agreeableness',
    reverse: true,
    inQuickMode: true,
    text: 'Když v debatě narazím na slabé místo, pojmenuji ho zcela přímo a otevřeně.',
  },
  {
    id: 'q05',
    order: 5,
    axis: 'conscientiousness',
    reverse: false,
    inQuickMode: true,
    text: 'Své úkoly si rozděluji do jasných kroků a pracuji podle promyšleného plánu.',
  },
  {
    id: 'q06',
    order: 6,
    axis: 'openness',
    reverse: true,
    inQuickMode: true,
    text: 'Spoléhám především na osvědčené postupy, které mají jasný a hmatatelný výsledek.',
  },
  {
    id: 'q07',
    order: 7,
    axis: 'cognitiveStyle',
    reverse: false,
    inQuickMode: true,
    text: 'Při složitých volbách se silně opírám o vnitřní cit a celkový dojem ze situace.',
  },
  {
    id: 'q08',
    order: 8,
    axis: 'riskAppetite',
    reverse: true,
    inQuickMode: true,
    text: 'Před každým větším krokem si důkladně zmapuji rizika a připravím záložní variantu.',
  },

  // Block 2 (Quick mode)
  {
    id: 'q09',
    order: 9,
    axis: 'honesty',
    reverse: true,
    inQuickMode: true,
    text: 'Při vyjednávání přemýšlím několik tahů dopředu a hledám pro sebe co nejlepší pozici.',
  },
  {
    id: 'q10',
    order: 10,
    axis: 'emotionality',
    reverse: false,
    inQuickMode: true,
    text: 'Náladu a rozpoložení blízkých lidí vycítím velmi rychle a hluboce se mě dotýkají.',
  },
  {
    id: 'q11',
    order: 11,
    axis: 'extraversion',
    reverse: true,
    inQuickMode: true,
    text: 'Nejvíce energie čerpám v klidu o samotě nebo v rozhovoru jen s jedním blízkým člověkem.',
  },
  {
    id: 'q12',
    order: 12,
    axis: 'agreeableness',
    reverse: false,
    inQuickMode: true,
    text: 'Při sporech hledám řešení, které zachová dobré vztahy a respektuje obě strany.',
  },
  {
    id: 'q13',
    order: 13,
    axis: 'conscientiousness',
    reverse: true,
    inQuickMode: true,
    text: 'Při práci si nechávám volný prostor pro improvizaci a plán upravuji podle aktuálního vývoje.',
  },
  {
    id: 'q14',
    order: 14,
    axis: 'openness',
    reverse: false,
    inQuickMode: true,
    text: 'Fascinují mě originální koncepty, abstraktní teorie a hledání nových souvislostí.',
  },
  {
    id: 'q15',
    order: 15,
    axis: 'cognitiveStyle',
    reverse: true,
    inQuickMode: true,
    text: 'Před důležitým rozhodnutím si systematicky shromáždím fakta, čísla a ověřitelná data.',
  },
  {
    id: 'q16',
    order: 16,
    axis: 'riskAppetite',
    reverse: false,
    inQuickMode: true,
    text: 'Nové příležitosti zkouším rovnou v praxi, i když ještě chybí úplná záruka úspěchu.',
  },

  // Block 3 (Quick mode)
  {
    id: 'q17',
    order: 17,
    axis: 'honesty',
    reverse: false,
    inQuickMode: true,
    text: 'Úspěch má pro mě skutečnou hodnotu hlavně tehdy, když k němu vede čistá a rovná cesta.',
  },
  {
    id: 'q18',
    order: 18,
    axis: 'emotionality',
    reverse: true,
    inQuickMode: true,
    text: 'Náhlé změny a tlak okolí na mě působí minimálně a rychle se vracím k věcnému řešení.',
  },
  {
    id: 'q19',
    order: 19,
    axis: 'extraversion',
    reverse: false,
    inQuickMode: true,
    text: 'Ve skupině přirozeně přebírám iniciativu a rozvíjím společnou debatu.',
  },
  {
    id: 'q20',
    order: 20,
    axis: 'agreeableness',
    reverse: true,
    inQuickMode: true,
    text: 'Pevně hájím svůj postoj i ve chvílích, kdy diskuse nabírá ostřejší tón.',
  },
  {
    id: 'q21',
    order: 21,
    axis: 'conscientiousness',
    reverse: false,
    inQuickMode: true,
    text: 'Dotahuji rozdělané věci do detailu a pečlivě hlídám domluvené termíny.',
  },
  {
    id: 'q22',
    order: 22,
    axis: 'openness',
    reverse: true,
    inQuickMode: true,
    text: 'Nejvíce mě zajímají praktická řešení, která lze hned využít v každodenním životě.',
  },
  {
    id: 'q23',
    order: 23,
    axis: 'cognitiveStyle',
    reverse: false,
    inQuickMode: true,
    text: 'V rychlosti zachytím celkový obraz a směr dříve, než se pustím do jednotlivých detailů.',
  },
  {
    id: 'q24',
    order: 24,
    axis: 'riskAppetite',
    reverse: true,
    inQuickMode: true,
    text: 'Dávám přednost jistější, postupné cestě s předvídatelnými výsledky před prudkým skokem.',
  },

  // Block 4 (Quick mode)
  {
    id: 'q25',
    order: 25,
    axis: 'honesty',
    reverse: true,
    inQuickMode: true,
    text: 'Viditelné uznání, vliv a prestižní výsledky mě silně motivují k dalším výkonům.',
  },
  {
    id: 'q26',
    order: 26,
    axis: 'emotionality',
    reverse: false,
    inQuickMode: true,
    text: 'Před důležitými událostmi prožívám silné vnitřní napětí a pečlivě promýšlím možné dopady.',
  },
  {
    id: 'q27',
    order: 27,
    axis: 'extraversion',
    reverse: true,
    inQuickMode: true,
    text: 'Na společných poradách nejprve pozorně naslouchám a ozývám se až s promyšleným bodem.',
  },
  {
    id: 'q28',
    order: 28,
    axis: 'agreeableness',
    reverse: false,
    inQuickMode: true,
    text: 'Ke slovům a chybám druhých přistupuji s velkou trpělivostí a ochotou odpustit.',
  },
  {
    id: 'q29',
    order: 29,
    axis: 'conscientiousness',
    reverse: true,
    inQuickMode: true,
    text: 'Nejlépe tvořím ve chvíli, kdy mě vede okamžitý zápal a volný pracovní rytmus.',
  },
  {
    id: 'q30',
    order: 30,
    axis: 'openness',
    reverse: false,
    inQuickMode: true,
    text: 'Pravidelně vyhledávám nové obory, knihy nebo umělecké podněty mimo svou běžnou oblast.',
  },
  {
    id: 'q31',
    order: 31,
    axis: 'cognitiveStyle',
    reverse: true,
    inQuickMode: true,
    text: 'Složité problémy rozkládám na jasné logické části a krok za krokem hledám příčiny.',
  },
  {
    id: 'q32',
    order: 32,
    axis: 'riskAppetite',
    reverse: false,
    inQuickMode: true,
    text: 'Rychlé tempo, změny a odvážné pokusy ve mně probouzejí soutěživost a chuť tvořit.',
  },

  // Block 5 (Deep mode only)
  {
    id: 'q33',
    order: 33,
    axis: 'honesty',
    reverse: false,
    inQuickMode: false,
    text: 'Ke každému člověku přistupuji se stejným respektem, ať zastává jakoukoli roli.',
  },
  {
    id: 'q34',
    order: 34,
    axis: 'emotionality',
    reverse: true,
    inQuickMode: false,
    text: 'Obtížná období zvládám převážně vlastní silou a oporu hledám hlavně uvnitř sebe.',
  },
  {
    id: 'q35',
    order: 35,
    axis: 'extraversion',
    reverse: false,
    inQuickMode: false,
    text: 'Větší společenské akce vnímám jako inspirativní prostředí plné podnětů.',
  },
  {
    id: 'q36',
    order: 36,
    axis: 'agreeableness',
    reverse: true,
    inQuickMode: false,
    text: 'Upřímný a otevřený střet názorů považuji za nejrychlejší cestu k dobrému řešení.',
  },
  {
    id: 'q37',
    order: 37,
    axis: 'conscientiousness',
    reverse: false,
    inQuickMode: false,
    text: 'Přehledný systém a pořádek kolem mě výrazně zvyšují moje soustředění.',
  },
  {
    id: 'q38',
    order: 38,
    axis: 'openness',
    reverse: true,
    inQuickMode: false,
    text: 'Při hodnocení nových nápadů dávám přednost jejich reálné proveditelnosti před teorií.',
  },
  {
    id: 'q39',
    order: 39,
    axis: 'cognitiveStyle',
    reverse: false,
    inQuickMode: false,
    text: 'Při řešení složitých situací mi často napoví náhlý vhled a propojení vzdálených motivů.',
  },
  {
    id: 'q40',
    order: 40,
    axis: 'riskAppetite',
    reverse: true,
    inQuickMode: false,
    text: 'K zásadním životním či pracovním změnám přistupuji rozvážně a po pečlivém zvážení dopadů.',
  },

  // Block 6 (Deep mode only)
  {
    id: 'q41',
    order: 41,
    axis: 'honesty',
    reverse: true,
    inQuickMode: false,
    text: 'V profesním prostředí vědomě buduji kontakty a vliv, které otevírají cestu k větším cílům.',
  },
  {
    id: 'q42',
    order: 42,
    axis: 'emotionality',
    reverse: false,
    inQuickMode: false,
    text: 'V těžkých chvílích mi přináší skutečnou úlevu, když své pocity mohu sdílet s někým blízkým.',
  },
  {
    id: 'q43',
    order: 43,
    axis: 'extraversion',
    reverse: true,
    inQuickMode: false,
    text: 'Po dni plném schůzek vyhledávám ticho a klidný prostor pro vlastní myšlenky.',
  },
  {
    id: 'q44',
    order: 44,
    axis: 'agreeableness',
    reverse: false,
    inQuickMode: false,
    text: 'V napjatých debatách přirozeně mírním ostré hrany a pomáhám najít společnou řeč.',
  },
  {
    id: 'q45',
    order: 45,
    axis: 'conscientiousness',
    reverse: true,
    inQuickMode: false,
    text: 'V průběhu dne plynule přeskakuji mezi tématy podle toho, kde cítím největší tah.',
  },
  {
    id: 'q46',
    order: 46,
    axis: 'openness',
    reverse: false,
    inQuickMode: false,
    text: 'Baví mě klást překvapivé otázky a zkoumat, jak by známé věci mohly fungovat jinak.',
  },
  {
    id: 'q47',
    order: 47,
    axis: 'cognitiveStyle',
    reverse: true,
    inQuickMode: false,
    text: 'Při porovnávání možností stavím úsudek na měřitelných kritériích a pevných důkazech.',
  },
  {
    id: 'q48',
    order: 48,
    axis: 'riskAppetite',
    reverse: false,
    inQuickMode: false,
    text: 'Při rozhodování volím raději svižný experiment než dlouhé vyčkávání na ideální podmínky.',
  },

  // Block 7 (Deep mode only)
  {
    id: 'q49',
    order: 49,
    axis: 'honesty',
    reverse: false,
    inQuickMode: false,
    text: 'Ve skupině sdílím zásluhy rovnoměrně a dávám prostor práci ostatních.',
  },
  {
    id: 'q50',
    order: 50,
    axis: 'emotionality',
    reverse: true,
    inQuickMode: false,
    text: 'Když nastane krize, udržuji si jasný odstup a soustředím se rovnou na další kroky.',
  },
  {
    id: 'q51',
    order: 51,
    axis: 'extraversion',
    reverse: false,
    inQuickMode: false,
    text: 'Myšlenky si nejčastěji ujasňuji v živém rozhovoru s ostatními lidmi.',
  },
  {
    id: 'q52',
    order: 52,
    axis: 'agreeableness',
    reverse: true,
    inQuickMode: false,
    text: 'Když někdo poruší jasnou dohodu, okamžitě se ozvu a vyžaduji nápravu.',
  },
  {
    id: 'q53',
    order: 53,
    axis: 'conscientiousness',
    reverse: false,
    inQuickMode: false,
    text: 'Při dlouhodobých projektech držím stabilní pracovní rytmus i ve dnech slabší inspirace.',
  },
  {
    id: 'q54',
    order: 54,
    axis: 'openness',
    reverse: true,
    inQuickMode: false,
    text: 'Tradiční a časem prověřené přístupy mi dávají spolehlivý základ pro každodenní práci.',
  },
  {
    id: 'q55',
    order: 55,
    axis: 'cognitiveStyle',
    reverse: false,
    inQuickMode: false,
    text: 'Důvěřuji svému prvnímu dojmu a schopnosti číst skryté souvislosti mezi řádky.',
  },
  {
    id: 'q56',
    order: 56,
    axis: 'riskAppetite',
    reverse: true,
    inQuickMode: false,
    text: 'Dlouhodobá stabilita a bezpečná rezerva pro mě mají vyšší váhu než rychlý, riskantní zisk.',
  },

  // Block 8 (Deep mode only)
  {
    id: 'q57',
    order: 57,
    axis: 'honesty',
    reverse: true,
    inQuickMode: false,
    text: 'V náročných situacích přizpůsobuji tón komunikace tak, aby podpořil můj strategický záměr.',
  },
  {
    id: 'q58',
    order: 58,
    axis: 'emotionality',
    reverse: false,
    inQuickMode: false,
    text: 'Silné příběhy, umění nebo osudy druhých ve mně vyvolávají intenzivní emoční odezvu.',
  },
  {
    id: 'q59',
    order: 59,
    axis: 'extraversion',
    reverse: true,
    inQuickMode: false,
    text: 'Hluboké a klidné rozhovory v malém kruhu mi sedí mnohem více než rušné oslavy.',
  },
  {
    id: 'q60',
    order: 60,
    axis: 'agreeableness',
    reverse: false,
    inQuickMode: false,
    text: 'V rozdílných názorech hledám nejprve to, na čem se s druhou stranou můžeme shodnout.',
  },
  {
    id: 'q61',
    order: 61,
    axis: 'conscientiousness',
    reverse: true,
    inQuickMode: false,
    text: 'Rychlé přizpůsobení náhlé změně mi vyhovuje více než přísné dodržování původního scénáře.',
  },
  {
    id: 'q62',
    order: 62,
    axis: 'openness',
    reverse: false,
    inQuickMode: false,
    text: 'Různorodé kulturní pohledy a odlišné způsoby uvažování mě přirozeně přitahují a obohacují.',
  },
  {
    id: 'q63',
    order: 63,
    axis: 'cognitiveStyle',
    reverse: true,
    inQuickMode: false,
    text: 'Své závěry průběžně prověřuji logickou kontrolou a hledám případné rozpory v argumentaci.',
  },
  {
    id: 'q64',
    order: 64,
    axis: 'riskAppetite',
    reverse: false,
    inQuickMode: false,
    text: 'Smělé kroky do nových oblastí beru jako přirozenou a vítanou součást osobního růstu.',
  },
]);

export function getQuestionsForMode(mode: TestMode): Question[] {
  const source =
    mode === 'quick'
      ? QUESTIONS.filter((question) => question.inQuickMode)
      : QUESTIONS;
  return source.map((question) => ({ ...question }));
}

export const DEMO_ANSWERS: Readonly<AnswerMap> = deepFreeze({
  // Quick subset (q01–q32)
  q01: 4,
  q02: 2,
  q03: 3,
  q04: 3,
  q05: 5,
  q06: 2,
  q07: 2,
  q08: 2,
  q09: 2,
  q10: 4,
  q11: 4,
  q12: 4,
  q13: 2,
  q14: 5,
  q15: 4,
  q16: 3,
  q17: 3,
  q18: 3,
  q19: 3,
  q20: 3,
  q21: 4,
  q22: 2,
  q23: 1,
  q24: 2,
  q25: 2,
  q26: 4,
  q27: 3,
  q28: 3,
  q29: 2,
  q30: 5,
  q31: 4,
  q32: 4,
  // Deep-only subset (q33–q64)
  q33: 4,
  q34: 2,
  q35: 3,
  q36: 3,
  q37: 4,
  q38: 2,
  q39: 2,
  q40: 2,
  q41: 2,
  q42: 3,
  q43: 3,
  q44: 3,
  q45: 2,
  q46: 5,
  q47: 4,
  q48: 3,
  q49: 4,
  q50: 2,
  q51: 3,
  q52: 2,
  q53: 4,
  q54: 2,
  q55: 1,
  q56: 2,
  q57: 2,
  q58: 4,
  q59: 3,
  q60: 3,
  q61: 2,
  q62: 4,
  q63: 3,
  q64: 3,
});

export function getDemoAnswers(mode: TestMode = 'deep'): AnswerMap {
  if (mode === 'quick') {
    const subset: AnswerMap = {};
    for (const question of QUESTIONS) {
      if (question.inQuickMode) {
        subset[question.id] = DEMO_ANSWERS[question.id];
      }
    }
    return subset;
  }
  return { ...DEMO_ANSWERS };
}
