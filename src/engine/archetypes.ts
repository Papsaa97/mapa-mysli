import { getQuestionsForMode } from '../data/questions';
import { refineScoring } from './exploration';
import { isValidLikertValue, scoreAssessment } from './scoring';
import {
  AXIS_IDS,
  type AnswerMap,
  type ArchetypeDefinition,
  type ArchetypeMatchEntry,
  type ArchetypeMatchResult,
  type AxisId,
  type AxisProfileVector,
  type ChallengeItem,
  type ContrastInsight,
  type ContrastKind,
  type ExplorationResult,
  type MindMapReport,
  type ProfileSynthesis,
  type StrengthItem,
  type TestMode,
} from '../types/mindMap';

/**
 * Průměrná odchylka od středu (v bodech), při které už má profil dost výrazný
 * tvar na to, aby se dal porovnávat s vyhraněnými archetypy.
 */
const FULL_SHAPE_RMS = 12;
/** Odchylka, při které shoda s vyrovnaným archetypem klesne na nulu. */
const FLAT_PROFILE_RMS_LIMIT = 21;
/** Archetyp bez vlastního tvaru (všechny osy u středu) se hodnotí plochostí. */
const FLAT_TARGET_RMS = 5;
const QUANTIZE_SCALE = 1e9;
const LOW_BAND_MAX = 39;
const HIGH_BAND_MIN = 61;
const EXTREME_AXIS_OFFSET = 20;

let fallbackReportCounter = 0;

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

function normalizeZero(value: number): number {
  return value === 0 ? 0 : value;
}

function clampAxisScore(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return 50;
  }
  return normalizeZero(Math.min(100, Math.max(0, value)));
}

function sanitizeProfileVector(profileVector: AxisProfileVector): AxisProfileVector {
  const isObject =
    profileVector !== null &&
    typeof profileVector === 'object' &&
    !Array.isArray(profileVector);
  const record = isObject
    ? (profileVector as unknown as Record<string, unknown>)
    : null;

  const clean = {} as AxisProfileVector;
  for (const axisId of AXIS_IDS) {
    if (record !== null && Object.prototype.hasOwnProperty.call(record, axisId)) {
      clean[axisId] = clampAxisScore(record[axisId]);
    } else {
      clean[axisId] = 50;
    }
  }
  return clean;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function isValidStrengthItem(item: unknown): item is StrengthItem {
  return (
    isPlainObject(item) &&
    isNonEmptyString(item.id) &&
    isNonEmptyString(item.title) &&
    isNonEmptyString(item.description)
  );
}

function isValidChallengeItem(item: unknown): item is ChallengeItem {
  return (
    isPlainObject(item) &&
    isNonEmptyString(item.id) &&
    isNonEmptyString(item.title) &&
    isNonEmptyString(item.risk) &&
    isNonEmptyString(item.solution)
  );
}

function cloneStrength(item: StrengthItem): StrengthItem {
  return item.relatedAxis !== undefined
    ? {
        id: item.id.trim(),
        title: item.title.trim(),
        description: item.description.trim(),
        relatedAxis: item.relatedAxis,
      }
    : {
        id: item.id.trim(),
        title: item.title.trim(),
        description: item.description.trim(),
      };
}

function cloneChallenge(item: ChallengeItem): ChallengeItem {
  return item.relatedAxis !== undefined
    ? {
        id: item.id.trim(),
        title: item.title.trim(),
        risk: item.risk.trim(),
        solution: item.solution.trim(),
        relatedAxis: item.relatedAxis,
      }
    : {
        id: item.id.trim(),
        title: item.title.trim(),
        risk: item.risk.trim(),
        solution: item.solution.trim(),
      };
}

function generateReportId(): string {
  try {
    if (
      typeof globalThis.crypto !== 'undefined' &&
      typeof globalThis.crypto.randomUUID === 'function'
    ) {
      return `mm-${globalThis.crypto.randomUUID()}`;
    }
  } catch {
    // Fallback below if crypto.randomUUID is unavailable or restricted
  }
  fallbackReportCounter += 1;
  return `mm-${Date.now().toString(36)}-${fallbackReportCounter.toString(36)}`;
}

export const ARCHETYPES: readonly ArchetypeDefinition[] = deepFreeze<
  ArchetypeDefinition[]
>([
  {
    id: 'strategicky-pruzkumnik',
    name: 'Strategický průzkumník',
    subtitle: 'Zvídavá mysl s disciplínou a odvahou měnit nové objevy ve funkční realitu',
    summary:
      'Přirozeně spojujete hlad po nových myšlenkách s analytickou přesností a poctivou systematičností. Nespokojíte se s povrchním nápadem – chcete mu rozumět do hloubky, ověřit jeho logiku na datech a dotáhnout ho do funkční podoby. Zároveň vnímáte lidské dopady svých rozhodnutí, takže vaše novátorství neztrácí etický základ.',
    targetProfile: {
      honesty: 70,
      emotionality: 62,
      extraversion: 48,
      agreeableness: 56,
      conscientiousness: 78,
      openness: 86,
      cognitiveStyle: 22,
      riskAppetite: 68,
    },
    signatureAxes: ['openness', 'conscientiousness', 'cognitiveStyle', 'riskAppetite'],
    strengths: [
      {
        id: 'sp-str-1',
        title: 'Přeměna nápadů v ověřený systém',
        description:
          'Dokážete spojit intelektuální zvídavost s pevnou strukturou, takže vaše nové koncepty nezůstávají na papíře, ale rychle získávají konkrétní plán a měřitelné kroky.',
        relatedAxis: 'openness',
      },
      {
        id: 'sp-str-2',
        title: 'Analytická jasnost v nejistotě',
        description:
          'I ve složitých a proměnlivých situacích dokážete oddělit podstatná data od šumu a vyhodnotit rizika s chladnou hlavou dříve, než uděláte další tah.',
        relatedAxis: 'cognitiveStyle',
      },
      {
        id: 'sp-str-3',
        title: 'Odvaha testovat s férovým kompasem',
        description:
          'Nebojíte se vstoupit na neprobádané území, přitom držíte transparentní pravidla a férový přístup ke všem lidem, kterých se experiment dotýká.',
        relatedAxis: 'riskAppetite',
      },
    ],
    challenges: [
      {
        id: 'sp-chl-1',
        title: 'Přetížení z vysokých nároků na sebe i projekt',
        risk: 'Kombinace zvídavosti, svědomitosti a vnímavosti může vést k tomu, že každý nový objev chcete dovést k bezchybné dokonalosti, což postupně vyčerpává energii.',
        solution:
          'Před zahájením každého pokusu si předem napište hranici dostatečně dobrého výsledku a po jejím dosažení projekt vědomě uzavřete nebo předejte dál.',
        relatedAxis: 'conscientiousness',
      },
      {
        id: 'sp-chl-2',
        title: 'Příliš dlouhé ověřování u citově náročných voleb',
        risk: 'Když se potká potřeba přesných důkazů se zvýšenou vnímavostí k dopadům, můžete u důležitých rozcestí zůstat déle v analýze než v akci.',
        solution:
          'Nastavte si pevný časový limit pro sběr informací a vyzkoušejte nejprve malý vratný krok, který vám přinese živou zkušenost z praxe.',
        relatedAxis: 'cognitiveStyle',
      },
      {
        id: 'sp-chl-3',
        title: 'Rozptýlení mezi příliš mnoha slibnými směry',
        risk: 'Rychle vidíte příležitosti k vylepšení a láká vás ověřovat nové hypotézy ještě předtím, než plně dozrají ty stávající.',
        solution:
          'Veďte si seznam odložených nápadů a držte rozpracované maximálně dva hlavní experimenty současně.',
        relatedAxis: 'openness',
      },
    ],
  },
  {
    id: 'klidny-architekt',
    name: 'Klidný architekt',
    subtitle: 'Rozvážný tvůrce spolehlivých struktur, který udrží stabilitu i pod tlakem',
    summary:
      'Vaše mysl pracuje s tichou přesností, hlubokým soustředěním a mimořádnou odolností vůči zmatku. Než se pustíte do řešení, promyslíte souvislosti, navrhnete pevnou kostru a předjímáte slabá místa. Lidé se na vás obracejí ve chvílích, kdy je potřeba zchladit emoce a přinést jasný, dlouhodobě udržitelný řád.',
    targetProfile: {
      honesty: 68,
      emotionality: 18,
      extraversion: 22,
      agreeableness: 58,
      conscientiousness: 86,
      openness: 68,
      cognitiveStyle: 18,
      riskAppetite: 24,
    },
    signatureAxes: ['conscientiousness', 'emotionality', 'cognitiveStyle', 'riskAppetite'],
    strengths: [
      {
        id: 'ka-str-1',
        title: 'Stálý klid v náročných situacích',
        description:
          'Nenecháte se strhnout panikou ani náhlými výkyvy nálad okolí, díky čemuž si uchováváte jasný úsudek i tam, kde ostatní ztrácejí půdu pod nohama.',
        relatedAxis: 'emotionality',
      },
      {
        id: 'ka-str-2',
        title: 'Architektonická pečlivost a spolehlivost',
        description:
          'Stavíte postupy, na které se dá spolehnout i po měsících. Promýšlíte detaily, hlídáte návaznosti a své závazky plníte bez zbytečných slov.',
        relatedAxis: 'conscientiousness',
      },
      {
        id: 'ka-str-3',
        title: 'Hluboké analytické soustředění',
        description:
          'V klidném prostředí dokážete proniknout k podstatě komplexních problémů a najít elegantní, logicky čisté řešení.',
        relatedAxis: 'cognitiveStyle',
      },
    ],
    challenges: [
      {
        id: 'ka-chl-1',
        title: 'Opatrnost brzdící rychlé příležitosti',
        risk: 'Silná potřeba mít všechny proměnné předem zajištěné může způsobit, že propásnete okamžiky, které vyžadují rozhodnutí s neúplnými daty.',
        solution:
          'Rozlišujte nevratná rozhodnutí od vratných. U vratných kroků si dovolte vyrazit už ve chvíli, kdy máte ověřených sedmdesát procent podkladů.',
        relatedAxis: 'riskAppetite',
      },
      {
        id: 'ka-chl-2',
        title: 'Působení odměřeného dojmu na citlivější okolí',
        risk: 'Váš věcný klid a preference tiché práce mohou druzí mylně vykládat jako nezájem o jejich prožívání nebo nedostatek nadšení.',
        solution:
          'Přidejte k věcnému zhodnocení jednu krátkou větu, která otevřeně ocení úsilí druhého člověka nebo pojmenuje společný cíl.',
        relatedAxis: 'emotionality',
      },
      {
        id: 'ka-chl-3',
        title: 'Neviditelnost vlastní práce ve větších kolektivech',
        risk: 'Protože nevyhledáváte pozornost a soustředíte se na samotnou kvalitu díla, mohou vaše klíčové přínosy zůstat bez patřičného uznání.',
        solution:
          'Jednou za dva týdny shrňte hlavní dokončené kroky ve stručné písemné zprávě pro lidi, kteří rozhodují o dalším směřování.',
        relatedAxis: 'extraversion',
      },
    ],
  },
  {
    id: 'intuitivni-katalyzator',
    name: 'Intuitivní katalyzátor',
    subtitle: 'Energický nositel nových vizí, který dává lidem i nápadům okamžitý pohyb',
    summary:
      'Vnímáte svět v širokých souvislostech, rychle zachytíte skryté možnosti a dokážete pro ně strhnout své okolí. Energie čerpaná z kontaktu s lidmi se u vás spojuje s intuitivním citem pro směr a chutí zkoušet dosud neprošlapané cesty. Nejlépe fungujete v dynamickém prostředí, kde se rodí nové iniciativy a mění zaběhnuté vzorce.',
    targetProfile: {
      honesty: 55,
      emotionality: 65,
      extraversion: 86,
      agreeableness: 62,
      conscientiousness: 32,
      openness: 86,
      cognitiveStyle: 86,
      riskAppetite: 82,
    },
    signatureAxes: ['cognitiveStyle', 'openness', 'extraversion', 'riskAppetite'],
    strengths: [
      {
        id: 'ik-str-1',
        title: 'Schopnost zažehnout jiskru a propojit lidi',
        description:
          'Přirozeně vnášíte do rozhovorů živost, optimismus a chuť jednat. Dokážete během krátké chvíle propojit různorodé pohledy do společného nadšení.',
        relatedAxis: 'extraversion',
      },
      {
        id: 'ik-str-2',
        title: 'Intuitivní cit pro nové vzorce a příležitosti',
        description:
          'Dříve než ostatní vidíte, jak by věci mohly fungovat jinak. Spojujete zdánlivě nesouvisející podněty do originálních a přitažlivých vizí.',
        relatedAxis: 'cognitiveStyle',
      },
      {
        id: 'ik-str-3',
        title: 'Odvaha spustit změnu bez dlouhého váhání',
        description:
          'Když cítíte správný okamžik, dokážete udělat první krok, učit se za pochodu a překonat počáteční setrvačnost tam, kde jiní vyčkávají.',
        relatedAxis: 'riskAppetite',
      },
    ],
    challenges: [
      {
        id: 'ik-chl-1',
        title: 'Ztráta dechu při dotahování rutinních detailů',
        risk: 'Jakmile opadne prvotní nadšení z objevu a nastoupí opakující se provozní práce, pozornost snadno přelétne k další lákavé myšlence.',
        solution:
          'Spojte se hned na začátku s někým, kdo rád buduje systém, nebo si rozkouskujte dokončení do krátkých dvacetiminutových bloků s jasným zakončením.',
        relatedAxis: 'conscientiousness',
      },
      {
        id: 'ik-chl-2',
        title: 'Přehlédnutí praktických omezení a čísel',
        risk: 'Rychlý intuitivní vhled může přeskočit náklady, časovou náročnost nebo nenápadná technická rizika, která se ozvou až později.',
        solution:
          'Před každým větším závazkem si vyhraďte patnáct minut na jednoduchou tabulku přínosů, nákladů a nejhoršího možného scénáře.',
        relatedAxis: 'cognitiveStyle',
      },
      {
        id: 'ik-chl-3',
        title: 'Energetické vyčerpání z příliš mnoha závazků',
        risk: 'Otevřenost vůči lidem a novým podnětům vás snadno přivede ke slibům, které v součtu překračují reálnou kapacitu vašeho týdne.',
        solution:
          'Zaveďte pravidlo jednoho dne na rozmyšlenou u každé nové pozvánky a každý týden si v kalendáři zamkněte volný prostor bez schůzek.',
        relatedAxis: 'extraversion',
      },
    ],
  },
  {
    id: 'vyvazeny-integrator',
    name: 'Vyvážený integrátor',
    subtitle: 'Přizpůsobivý prostředník, který spojuje protikladné pohledy ve funkční celek',
    summary:
      'Vaší nejsilnější kartou není jednostranný extrém, ale schopnost pružně měnit optiku podle toho, co situace právě potřebuje. Rozumíte řeči dat i lidské intuici, dokážete podpořit odvážný krok stejně dobře jako rozvážnou pojistku a v týmu přirozeně stavíte mosty mezi různými osobnostmi. Právě tato rovnováha vám dává vzácný nadhled.',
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
    signatureAxes: ['agreeableness', 'cognitiveStyle', 'conscientiousness', 'emotionality'],
    strengths: [
      {
        id: 'vi-str-1',
        title: 'Přirozený překladatel mezi různými světy',
        description:
          'Bez obtíží chápete jak analytiky zaměřené na přesnost, tak tvůrčí vizionáře. Pomáháte skupinám najít společnou řeč tam, kde se jinak míjejí.',
        relatedAxis: 'cognitiveStyle',
      },
      {
        id: 'vi-str-2',
        title: 'Pružná adaptace na proměnlivé role',
        description:
          'Dokážete převzít iniciativu, když situace vázne, i ustoupit do pozadí a podpořit ostatní, když je potřeba nechat prostor jiným.',
        relatedAxis: 'conscientiousness',
      },
      {
        id: 'vi-str-3',
        title: 'Vyrovnaný úsudek bez zbytečných výkyvů',
        description:
          'Než podlehnete krajnímu postoji, zvažujete obě strany mince, což z vás dělá spolehlivého partnera pro dlouhodobá rozhodnutí.',
        relatedAxis: 'emotionality',
      },
    ],
    challenges: [
      {
        id: 'vi-chl-1',
        title: 'Hledání vlastního vyhraněného postoje',
        risk: 'Protože dokážete pochopit argumenty všech zúčastněných stran, můžete někdy váhat zaujmout ostré stanovisko ve chvíli, kdy okolí čeká jasný směr.',
        solution:
          'Při klíčové volbě si nejprve sepište vlastní tři hlavní kritéria dříve, než vyslechnete názory ostatních, a rozhodujte se podle nich.',
        relatedAxis: 'agreeableness',
      },
      {
        id: 'vi-chl-2',
        title: 'Přizpůsobování se prioritám druhých na úkor vlastních',
        risk: 'Schopnost zaplnit v týmu jakoukoli chybějící roli může vést k tomu, že nesete cizí agendu a vlastní ambice odsouváte stranou.',
        solution:
          'Na začátku každého měsíce si určete jeden osobní cíl, který má přednost před operativní pomocí ostatním.',
        relatedAxis: 'honesty',
      },
      {
        id: 'vi-chl-3',
        title: 'Podceňování vlastní jedinečnosti',
        risk: 'Vyrovnaný profil bez křiklavých extrémů může svádět k pocitu, že nemáte jasnou specializaci, i když právě schopnost propojovat bývá nejvzácnější.',
        solution:
          'Zaznamenávejte si situace, ve kterých váš nadhled zklidňuje spory nebo propojuje odlišné přístupy – právě tam leží vaše přidaná hodnota.',
        relatedAxis: 'openness',
      },
    ],
  },
  {
    id: 'empaticky-navigator',
    name: 'Empatický navigátor',
    subtitle: 'Vnímavý průvodce mezilidským prostorem s pevným smyslem pro férovost',
    summary:
      'S mimořádnou přesností zachytíte náladu v místnosti, nevyslovené obavy i skutečné potřeby druhých lidí. Vaše rozhodování propojuje upřímnou férovost s trpělivostí a intuitivním pochopením lidských příběhů. Vztahy pro vás nejsou vedlejším produktem práce, ale samotným základem, na kterém stavíte trvalou důvěru.',
    targetProfile: {
      honesty: 84,
      emotionality: 84,
      extraversion: 62,
      agreeableness: 86,
      conscientiousness: 54,
      openness: 66,
      cognitiveStyle: 78,
      riskAppetite: 30,
    },
    signatureAxes: ['emotionality', 'agreeableness', 'honesty', 'cognitiveStyle'],
    strengths: [
      {
        id: 'en-str-1',
        title: 'Jemný radar na lidské prožívání a vztahy',
        description:
          'Všimnete si drobných signálů napětí nebo radosti dříve než ostatní, díky čemuž dokážete reagovat citlivě a včas předejít nedorozuměním.',
        relatedAxis: 'emotionality',
      },
      {
        id: 'en-str-2',
        title: 'Budování bezpečného prostoru a důvěry',
        description:
          'Spojení opravdové férovosti a smířlivosti vytváří kolem vás atmosféru, ve které se lidé nebojí mluvit otevřeně a hledat společnou cestu.',
        relatedAxis: 'agreeableness',
      },
      {
        id: 'en-str-3',
        title: 'Celostní vnímání dopadů na lidi',
        description:
          'Kromě holých faktů přirozeně vidíte i dlouhodobé lidské a hodnotové souvislosti, což pomáhá činit rozhodnutí, která obstojí i po letech.',
        relatedAxis: 'honesty',
      },
    ],
    challenges: [
      {
        id: 'en-chl-1',
        title: 'Odkládání nepříjemného vymezení hranic',
        risk: 'Snaha zachovat harmonii a nezranit druhé může vést k tomu, že přehlížíte vlastní únavu nebo příliš dlouho tolerujete neférové chování.',
        solution:
          'Natrénujte si laskavou a pevnou větu, která pojmenuje váš limit bez výčitek, a použijte ji hned při prvním překročení hranice.',
        relatedAxis: 'agreeableness',
      },
      {
        id: 'en-chl-2',
        title: 'Přejímání cizího napětí jako vlastního břemene',
        risk: 'Vysoká vnímavost způsobuje, že si domů odnášíte starosti jiných lidí, což postupně ubírá sílu na vlastní projekty.',
        solution:
          'Po náročném rozhovoru si dopřejte krátký fyzický předěl, třeba procházku, a vědomě rozlište, za co nesete odpovědnost vy a co patří druhé straně.',
        relatedAxis: 'emotionality',
      },
      {
        id: 'en-chl-3',
        title: 'Váhání u kroků, které nemají jednoznačný souhlas',
        risk: 'Při opatrnějším přístupu k riziku můžete čekat na plnou shodu všech zúčastněných i tehdy, když je potřeba rozhodnout rychle.',
        solution:
          'Vyslechněte pohledy klíčových lidí, ale stanovte předem, kdo má konečné slovo a do kdy rozhodnutí padne.',
        relatedAxis: 'riskAppetite',
      },
    ],
  },
  {
    id: 'odvazny-pragmatik',
    name: 'Odvážný pragmatik',
    subtitle: 'Rychlý realizátor, který míří přímo k výsledku bez zbytečné teorie',
    summary:
      'Spoléháte se na selský rozum, odolnost vůči tlaku a připravenost jednat ve chvíli, kdy ostatní teprve diskutují. Neztrácíte čas abstraktními debatami ani složitou byrokracií – soustředíte se na to, co funguje tady a teď a co přinese hmatatelný posun. Výzvy a soutěž vás nabuzují k maximálnímu výkonu.',
    targetProfile: {
      honesty: 30,
      emotionality: 18,
      extraversion: 66,
      agreeableness: 24,
      conscientiousness: 30,
      openness: 20,
      cognitiveStyle: 44,
      riskAppetite: 88,
    },
    signatureAxes: ['riskAppetite', 'openness', 'emotionality', 'honesty'],
    strengths: [
      {
        id: 'op-str-1',
        title: 'Rozhodnost v akci a vysoká odolnost vůči tlaku',
        description:
          'Když jde do tuhého, neuhýbáte. Dokážete zachovat klidnou hlavu, převzít odpovědnost a posunout věci z místa během pár minut.',
        relatedAxis: 'riskAppetite',
      },
      {
        id: 'op-str-2',
        title: 'Neomylný cit pro praktický výsledek',
        description:
          'Rychle prokouknete prázdné řeči a zbytečně složité plány. Zaměřujete energii na kroky, které mají bezprostřední a ověřitelný dopad.',
        relatedAxis: 'openness',
      },
      {
        id: 'op-str-3',
        title: 'Přímá komunikace a průraznost při vyjednávání',
        description:
          'Nebojíte se říct nepohodlnou pravdu a stát si za svými podmínkami, což zrychluje rozhodování a čistí nejasná očekávání.',
        relatedAxis: 'agreeableness',
      },
    ],
    challenges: [
      {
        id: 'op-chl-1',
        title: 'Podcenění dlouhodobých rizik a záložních plánů',
        risk: 'Chuť jít naplno do akce při nižší trpělivosti s podrobným plánováním může přinést zbytečné opravy nebo nákladná překvapení.',
        solution:
          'Před každým velkým tahem si položte dvě kontrolní otázky: co se pokazí nejpravděpodobněji a jaká jednoduchá pojistka omezí škodu.',
        relatedAxis: 'conscientiousness',
      },
      {
        id: 'op-chl-2',
        title: 'Zbytečné vyostřování sporů se spojenci',
        risk: 'Přímý styl bez okolků a silný tah na vlastní cíl mohou zanechat na druhé straně pocit, že na vztahu nezáleží.',
        solution:
          'Oddělte tvrdost k problému od respektu k člověku – nejprve potvrďte společný zájem a teprve potom pojmenujte svůj nekompromisní požadavek.',
        relatedAxis: 'agreeableness',
      },
      {
        id: 'op-chl-3',
        title: 'Odmítání neotřelých nápadů dříve, než dostanou šanci',
        risk: 'Silný pragmatismus může příliš rychle smést ze stolu nezvyklé návrhy, které by v delším horizontu přinesly velkou výhodu.',
        solution:
          'Když slyšíte nezvyklý nápad, vyžádejte si místo okamžitého zamítnutí malý praktický test za minimální náklady.',
        relatedAxis: 'openness',
      },
    ],
  },
  {
    id: 'tichy-badatel',
    name: 'Tichý badatel',
    subtitle: 'Nezávislý myslitel, který v soustředěném klidu odhaluje hluboké principy',
    summary:
      'Nejlépe se cítíte tam, kde máte prostor nerušeně přemýšlet, klást pronikavé otázky a skládat přesný obraz toho, jak věci skutečně fungují. Nepotřebujete vnější lesk ani společenský potlesk – vaším motorem je pravdivost, intelektuální poctivost a radost z hlubokého porozumění. Když promluvíte, vaše postřehy mívají mimořádnou váhu.',
    targetProfile: {
      honesty: 80,
      emotionality: 36,
      extraversion: 16,
      agreeableness: 44,
      conscientiousness: 42,
      openness: 88,
      cognitiveStyle: 20,
      riskAppetite: 34,
    },
    signatureAxes: ['extraversion', 'openness', 'cognitiveStyle', 'honesty'],
    strengths: [
      {
        id: 'tb-str-1',
        title: 'Hluboké samostatné bádání bez vnějšího hluku',
        description:
          'Dokážete se na dlouhou dobu ponořit do složitého tématu a dojít k originálním poznatkům, na které v uspěchaném provozu nezbývá čas.',
        relatedAxis: 'extraversion',
      },
      {
        id: 'tb-str-2',
        title: 'Kritické myšlení a intelektuální poctivost',
        description:
          'Ověřujete předpoklady, nenecháte se opít líbivými slogany a ochotně upravíte svůj názor, jakmile se objeví přesvědčivější důkazy.',
        relatedAxis: 'cognitiveStyle',
      },
      {
        id: 'tb-str-3',
        title: 'Původní pohled na zažité pravdy',
        description:
          'Vysoká zvídavost spojená s nezávislostí na mínění davu vám umožňuje odhalovat souvislosti, které ostatní berou bez přemýšlení jako dané.',
        relatedAxis: 'openness',
      },
    ],
    challenges: [
      {
        id: 'tb-chl-1',
        title: 'Odkládání sdílení výsledků, dokud nejsou dokonalé',
        risk: 'Při hlubokém ponoru snadno zůstanete ve fázi zkoumání příliš dlouho a okolí se o vašich cenných zjištěních dozví až pozdě.',
        solution:
          'Domluvte si průběžné sdílení rozpracovaných zjištění v menším okruhu jednoho či dvou důvěryhodných kolegů.',
        relatedAxis: 'extraversion',
      },
      {
        id: 'tb-chl-2',
        title: 'Proměnlivý rytmus u méně zajímavých povinností',
        risk: 'Když vás téma nepohltí, může chybět vnější řád, který by vás spolehlivě provedl všední administrativou.',
        solution:
          'Vyřiďte rutinní úkoly hned ráno v pevném třicetiminutovém okně a zbytek dne chraňte pro soustředěnou tvůrčí práci.',
        relatedAxis: 'conscientiousness',
      },
      {
        id: 'tb-chl-3',
        title: 'Podcenění potřeby srozumitelně přesvědčit okolí',
        risk: 'Spoléhání na to, že kvalitní argumenty promluví samy za sebe, v praxi nestačí, pokud je nepodáte jazykem posluchačů.',
        solution:
          'Začněte každou prezentaci svých zjištění jednou srozumitelnou větou o praktickém přínosu a teprve potom rozbalte podrobný postup.',
        relatedAxis: 'honesty',
      },
    ],
  },
  {
    id: 'diplomaticky-stavitel',
    name: 'Diplomatický stavitel',
    subtitle: 'Spolehlivý opěrný bod, který spojuje řád, laskavost a dlouhodobou péči',
    summary:
      'Vytváříte pevné zázemí, ve kterém se lidé cítí respektovaně a věci běží s předvídatelnou spolehlivostí. Spojujete přímou férovost, smířlivý přístup k druhým a vysokou svědomitost. Raději trpělivě vylepšujete osvědčené základy a pečujete o fungující vztahy místo zbytečného boření toho, co už dobře slouží.',
    targetProfile: {
      honesty: 82,
      emotionality: 40,
      extraversion: 66,
      agreeableness: 86,
      conscientiousness: 84,
      openness: 32,
      cognitiveStyle: 48,
      riskAppetite: 22,
    },
    signatureAxes: ['agreeableness', 'conscientiousness', 'honesty', 'riskAppetite'],
    strengths: [
      {
        id: 'ds-str-1',
        title: 'Důvěryhodná organizace a dotahování do konce',
        description:
          'Když něco převezmete, okolí ví, že termíny, kvalita i domluvená pravidla budou bez výjimky dodrženy.',
        relatedAxis: 'conscientiousness',
      },
      {
        id: 'ds-str-2',
        title: 'Laskavé slaďování lidí ke společnému cíli',
        description:
          'Dokážete spojovat otevřenost v kontaktu s mimořádnou trpělivostí, takže udržujete soudržnost týmu i při dlouhodobé zátěži.',
        relatedAxis: 'agreeableness',
      },
      {
        id: 'ds-str-3',
        title: 'Ochrana stability a poctivých standardů',
        description:
          'Hlídáte, aby se při snaze o rychlý efekt neobětovala kvalita ani férový přístup ke spolupracovníkům a klientům.',
        relatedAxis: 'honesty',
      },
    ],
    challenges: [
      {
        id: 'ds-chl-1',
        title: 'Pomalá reakce při náhlé změně pravidel',
        risk: 'Preference osvědčených postupů a opatrnosti může vyvolávat nepohodu ve chvílích, kdy prostředí vyžaduje rychlý obrat bez předchozího návodu.',
        solution:
          'Při změně si hned určete dva pevné pilíře, které zůstávají beze změny, a na zbytku si dovolte vyzkoušet nový postup po omezenou zkušební dobu.',
        relatedAxis: 'riskAppetite',
      },
      {
        id: 'ds-chl-2',
        title: 'Přehnaná shovívavost k nedůslednosti druhých',
        risk: 'Smířlivost a ochota pomoci mohou vést k tomu, že za ostatní tiše opravujete chyby místo toho, aby nesli vlastní odpovědnost.',
        solution:
          'Vyměňte tiché dopracování cizích úkolů za klidný rozhovor nad jasnými očekáváními a konkrétním termínem nápravy.',
        relatedAxis: 'agreeableness',
      },
      {
        id: 'ds-chl-3',
        title: 'Opatrnost vůči nekonvenčním zlepšením',
        risk: 'Důvěra v ověřenou praxi může zpomalit přijetí nových nástrojů, které by vám dlouhodobě ušetřily značné množství námahy.',
        solution:
          'Vyčleňte si jednou za čtvrtletí malý bezpečný experiment, kde otestujete jedno nové zjednodušení na vedlejším procesu.',
        relatedAxis: 'openness',
      },
    ],
  },
  {
    id: 'vizionarsky-rebel',
    name: 'Vizionářský rebel',
    subtitle: 'Nezkrotný průkopník, který boří staré limity a přináší zásadní zlomy',
    summary:
      'Přirozeně zpochybňujete zažité konvence a vidíte cesty, kterých se opatrnější většina bojí dotknout. Vaše myšlení je rychlé, odvážné, intuitivní a orientované na velký průlom spíše než na drobnou údržbu. Nebojíte se ostrého střetu názorů, když jde o prosazení nové myšlenky, která má podle vás sílu změnit hru.',
    targetProfile: {
      honesty: 30,
      emotionality: 34,
      extraversion: 70,
      agreeableness: 20,
      conscientiousness: 18,
      openness: 88,
      cognitiveStyle: 80,
      riskAppetite: 88,
    },
    signatureAxes: ['openness', 'riskAppetite', 'conscientiousness', 'agreeableness'],
    strengths: [
      {
        id: 'vr-str-1',
        title: 'Odvaha překračovat zažité hranice',
        description:
          'Tam, kde ostatní vidí neměnné překážky, vidíte prostor pro novou hru. Dokážete přijít s radikálně odlišným řešením dříve, než se trh pohne.',
        relatedAxis: 'openness',
      },
      {
        id: 'vr-str-2',
        title: 'Rychlý tah na příležitost a nezávislost na souhlasu',
        description:
          'Nepotřebujete svolení většiny k vyzkoušení smělého nápadu. Vysoká chuť experimentovat vám dává náskok v dynamických obdobích.',
        relatedAxis: 'riskAppetite',
      },
      {
        id: 'vr-str-3',
        title: 'Schopnost pojmenovat nepohodlnou realitu',
        description:
          'Otevřeně a přímo upozorníte na nefunkční pravidla a zkostnatělé zvyky, čímž rozhýbete stagnující prostředí.',
        relatedAxis: 'agreeableness',
      },
    ],
    challenges: [
      {
        id: 'vr-chl-1',
        title: 'Nedokončené projekty a rozpad provozní kázně',
        risk: 'Nízká chuť věnovat se rutinní struktuře a neustálý příliv nových vizí mohou zanechávat za vámi rozpracované iniciativy bez pevného zázemí.',
        solution:
          'Nastavte si jasnou dělbu práce: vy definujte směr a první prototyp, ale pro stabilní provoz a kontrolu milníků přizvěte spolehlivého parťáka.',
        relatedAxis: 'conscientiousness',
      },
      {
        id: 'vr-chl-2',
        title: 'Zbytečné pálení mostů při prosazování změn',
        risk: 'Ostrý styl komunikace a strategický tah na vlastní vizi mohou vyvolat odpor i u lidí, kteří by jinak váš nápad rádi podpořili.',
        solution:
          'Před ostrou kritikou stávajícího stavu nejprve oceňte alespoň jednu věc, která dosud fungovala, a přizvěte klíčové lidi ke spoluautorství.',
        relatedAxis: 'agreeableness',
      },
      {
        id: 'vr-chl-3',
        title: 'Přestřelení míry rizika bez záchranné sítě',
        risk: 'Optimistický intuitivní skok bez ověření finanční či časové rezervy může zbytečně ohrozit jinak brilantní záměr.',
        solution:
          'Před každým velkým krokem si stanovte nepřekročitelný strop ztráty, kterou si můžete dovolit, a při jeho dosažení směr upravte.',
        relatedAxis: 'riskAppetite',
      },
    ],
  },
  {
    id: 'principialni-ochrance',
    name: 'Principiální ochránce',
    subtitle: 'Pevný strážce hodnot, kvality a jasných pravidel bez kompromisů',
    summary:
      'Stojíte nohama pevně na zemi, držíte slovo a své zásady neměníte podle toho, odkud právě fouká vítr. Spojujete vysokou poctivost, důslednou disciplínu a odvahu ozvat se nahlas, kdykoli vidíte nedbalost nebo neférovost. V nejistých dobách přinášíte jasné hranice, osvědčenou kvalitu a čitelnou oporu.',
    targetProfile: {
      honesty: 90,
      emotionality: 32,
      extraversion: 58,
      agreeableness: 22,
      conscientiousness: 84,
      openness: 18,
      cognitiveStyle: 46,
      riskAppetite: 16,
    },
    signatureAxes: ['honesty', 'conscientiousness', 'riskAppetite', 'openness'],
    strengths: [
      {
        id: 'po-str-1',
        title: 'Neotřesitelná integrita a rovné jednání',
        description:
          'Lidé přesně vědí, na čem s vámi jsou. Nehrajete zákulisní hry a dokážete se zastat férových pravidel i tehdy, když to není pohodlné.',
        relatedAxis: 'honesty',
      },
      {
        id: 'po-str-2',
        title: 'Důslednost, pořádek a vysoký standard kvality',
        description:
          'Soustředíte se na ověřené postupy, hlídáte detaily a nedovolíte, aby spěch nebo povrchnost ohrozily výsledek.',
        relatedAxis: 'conscientiousness',
      },
      {
        id: 'po-str-3',
        title: 'Prozíravá ochrana před zbytečnými ztrátami',
        description:
          'Díky obezřetnosti a realistickému pohledu včas zachytíte slabiny, na které optimističtější okolí zapomíná.',
        relatedAxis: 'riskAppetite',
      },
    ],
    challenges: [
      {
        id: 'po-chl-1',
        title: 'Přílišná neústupnost v méně důležitých otázkách',
        risk: 'Pevný morální kompas spojený s přímým stylem v konfliktu může vyvolat napětí i u detailů, kde existuje více správných cest.',
        solution:
          'Rozdělte svá pravidla na nepřekročitelné zásady a pružné preference – u preferencí vědomě přenechte volbu ostatním.',
        relatedAxis: 'agreeableness',
      },
      {
        id: 'po-chl-2',
        title: 'Opatrnost vůči užitečným novinkám',
        risk: 'Silný důraz na osvědčené cesty a nízká chuť riskovat mohou zpomalit zavedení modernějších postupů, které by ulehčily práci.',
        solution:
          'Hodnoťte nové návrhy podle jasných měřitelných zkoušek v malém rozsahu místo okamžitého odmítnutí kvůli jejich nezvyklosti.',
        relatedAxis: 'openness',
      },
      {
        id: 'po-chl-3',
        title: 'Tvrdost při hodnocení chyb druhých i sebe',
        risk: 'Vysoké nároky bez dostatku vstřícného tónu mohou okolí odradit od otevřeného přiznání problému včas.',
        solution:
          'Když objevíte chybu, zaměřte se nejprve na společnou opravu postupu a dejte najevo, že si ceníte včasného upozornění.',
        relatedAxis: 'conscientiousness',
      },
    ],
  },
  {
    id: 'ambiciozni-taktik',
    name: 'Ambiciózní taktik',
    subtitle: 'Cílevědomý stratég, který spojuje ostrá data, disciplínu a silný tah na vliv',
    summary:
      'Přemýšlíte několik kroků napřed a přesně víte, jak poskládat zdroje, lidi i informace do vítězné strategie. Vaše mysl spojuje chladnou analytickou přesnost, železnou organizovanost a vysokou společenskou průraznost. Nebojíte se velkých cílů, odpovědnosti ani náročného vyjednávání, protože dokážete udržet chladnou hlavu a pevný kurz.',
    targetProfile: {
      honesty: 16,
      emotionality: 22,
      extraversion: 82,
      agreeableness: 26,
      conscientiousness: 86,
      openness: 66,
      cognitiveStyle: 18,
      riskAppetite: 72,
    },
    signatureAxes: ['honesty', 'conscientiousness', 'cognitiveStyle', 'extraversion'],
    strengths: [
      {
        id: 'at-str-1',
        title: 'Strategické plánování opřené o tvrdá data',
        description:
          'Dokážete spojit přesnou analýzu s disciplinovaným provedením, takže vaše ambiciózní záměry mají jasnou kostru, čísla i tah na branku.',
        relatedAxis: 'cognitiveStyle',
      },
      {
        id: 'at-str-2',
        title: 'Přirozená autorita a vliv v jednání',
        description:
          'Vystupujete energicky, přesvědčivě a s přehledem. Umíte si vyjednat podmínky, získat klíčové zdroje a vést tým k náročným metám.',
        relatedAxis: 'extraversion',
      },
      {
        id: 'at-str-3',
        title: 'Vysoký výkon i v konkurenčním prostředí',
        description:
          'Tlak, srovnávání a vysoké cíle vás nerozhodí – naopak zostřují vaše soustředění a disciplínu.',
        relatedAxis: 'conscientiousness',
      },
    ],
    challenges: [
      {
        id: 'at-chl-1',
        title: 'Oslabení důvěry při příliš taktickém jednání',
        risk: 'Když okolí cítí, že v každém kroku sledujete především vlastní výhodu a postavení, může začít být opatrné a méně otevřené.',
        solution:
          'Investujte do dlouhodobých vztahů tím, že v jednáních viditelně hlídáte přínos pro obě strany a držíte dohody i bez písemného dohledu.',
        relatedAxis: 'honesty',
      },
      {
        id: 'at-chl-2',
        title: 'Přehlížení emočního vyčerpání u sebe i v týmu',
        risk: 'Nízká emoční reaktivita a silný tlak na výkon mohou vést k tomu, že pozdě zaregistrujete únavu nebo tichý nesouhlas spolupracovníků.',
        solution:
          'Zařaďte do pravidelných porad krátkou otevřenou otázku na únosnost tempa a skutečně naslouchejte bez okamžité obhajoby plánu.',
        relatedAxis: 'emotionality',
      },
      {
        id: 'at-chl-3',
        title: 'Zbytečná soutěživost tam, kde stačí spolupráce',
        risk: 'Tendence měřit úspěch vítězstvím nad ostatními může vytvářet napětí v týmech, které potřebují sdílené vlastnictví výsledku.',
        solution:
          'Sdílejte viditelné zásluhy s lidmi, kteří se na úspěchu podíleli – paradoxně tím dlouhodobě posílíte vlastní vliv i loajalitu okolí.',
        relatedAxis: 'agreeableness',
      },
    ],
  },
  {
    id: 'citlivy-analytik',
    name: 'Citlivý analytik',
    subtitle: 'Pečlivý pozorovatel s hlubokým vhledem, přesnou logikou a jemnou vnímavostí',
    summary:
      'Spojujete mimořádnou přesnost analytické mysli s bohatým vnitřním prožíváním a ohleduplností k lidem kolem sebe. Všímáte si jak drobných logických nesrovnalostí, tak jemných odstínů atmosféry. Nejlépe tvoříte v klidném a předvídatelném prostředí, kde můžete svou pečlivost a poctivost proměnit v prvotřídní práci.',
    targetProfile: {
      honesty: 74,
      emotionality: 86,
      extraversion: 20,
      agreeableness: 66,
      conscientiousness: 78,
      openness: 48,
      cognitiveStyle: 16,
      riskAppetite: 20,
    },
    signatureAxes: ['emotionality', 'cognitiveStyle', 'extraversion', 'riskAppetite'],
    strengths: [
      {
        id: 'ca-str-1',
        title: 'Mimořádná pečlivost a zachycení jemných detailů',
        description:
          'Spojení analytické logiky a svědomitosti zajišťuje, že odhalíte chyby a rizika mnohem dříve, než stačí napáchat škody.',
        relatedAxis: 'cognitiveStyle',
      },
      {
        id: 'ca-str-2',
        title: 'Hluboké soustředění s lidským ohledem',
        description:
          'I když pracujete s přesnými daty a systémy, nikdy neztrácíte ze zřetele jejich skutečný dopad na jednotlivce a jejich pohodu.',
        relatedAxis: 'emotionality',
      },
      {
        id: 'ca-str-3',
        title: 'Vysoká spolehlivost a poctivé řemeslo',
        description:
          'Neuspokojíte se s polovičatým řešením. Vaše výstupy jsou promyšlené, dobře ověřené a nesou pečeť poctivé práce.',
        relatedAxis: 'conscientiousness',
      },
    ],
    challenges: [
      {
        id: 'ca-chl-1',
        title: 'Přemýšlení dokola nad možnými chybami',
        risk: 'Vysoká citlivost v kombinaci s analytickou důkladností a opatrností může snadno spustit nekonečné přehrávání obav z budoucnosti.',
        solution:
          'Přeneste obavy na papír do dvou sloupců: co mohu reálně ovlivnit dnes a co nechám být. Po dopsání vědomě přesuňte pozornost k prvnímu kroku.',
        relatedAxis: 'emotionality',
      },
      {
        id: 'ca-chl-2',
        title: 'Únava z hlučného a neuspořádaného prostředí',
        risk: 'Časté vyrušování, nejasné zadání nebo příliš mnoho společenských podnětů rychle vyčerpává vaši kapacitu pro kvalitní soustředění.',
        solution:
          'Domluvte si jasné bloky nerušené práce se ztlumenými oznámeními a žádejte u důležitých úkolů stručné písemné zadání.',
        relatedAxis: 'extraversion',
      },
      {
        id: 'ca-chl-3',
        title: 'Zbytečné otálení před vystoupením z komfortní zóny',
        risk: 'Přirozená obezřetnost může zdržet prezentaci skvělé práce nebo přijetí nové role, na kterou už dávno máte schopnosti.',
        solution:
          'Vyberte si jednou za měsíc jeden drobný krok mimo zaběhnutou rutinu s nízkou mírou rizika a vyhodnoťte si reálnou zkušenost po jeho skončení.',
        relatedAxis: 'riskAppetite',
      },
    ],
  },
  {
    id: 'spolecensky-hybatel',
    name: 'Společenský hybatel',
    subtitle: 'Srdečný organizátor dění, který dává lidem energii a chuť vyrazit vpřed',
    summary:
      'Dobíjíte se v kontaktu s lidmi, rychle navazujete přátelské vazby a vnášíte do každého prostoru živost, lehkost a akční tempo. Místo zdlouhavého rozebírání teorie dáváte přednost živé domluvě, pohotové improvizaci a společné zkušenosti. Lidé s vámi rádi spolupracují, protože dokážete spojit odvahu s velkorysostí.',
    targetProfile: {
      honesty: 44,
      emotionality: 32,
      extraversion: 88,
      agreeableness: 80,
      conscientiousness: 26,
      openness: 36,
      cognitiveStyle: 68,
      riskAppetite: 78,
    },
    signatureAxes: ['extraversion', 'agreeableness', 'riskAppetite', 'conscientiousness'],
    strengths: [
      {
        id: 'sh-str-1',
        title: 'Přirozené propojování lidí a uvolňování atmosféry',
        description:
          'Během okamžiku prolomíte ledy, vytvoříte přátelské naladění a přivedete k jednomu stolu lidi, kteří by se sami neoslovili.',
        relatedAxis: 'extraversion',
      },
      {
        id: 'sh-str-2',
        title: 'Pohotová improvizace v živém dění',
        description:
          'Když se plán na poslední chvíli změní, nezmatkujete – naopak s úsměvem a odvahou najdete náhradní cestu a udržíte ostatní v dobrém naladění.',
        relatedAxis: 'riskAppetite',
      },
      {
        id: 'sh-str-3',
        title: 'Velkorysost a podpora týmového ducha',
        description:
          'Dokážete odpouštět drobné přešlapy, povzbuzovat druhé a držet ve skupině pozitivní soudržnost i v náročných dnech.',
        relatedAxis: 'agreeableness',
      },
    ],
    challenges: [
      {
        id: 'sh-chl-1',
        title: 'Přehlížení termínů a písemných detailů',
        risk: 'Vysoké společenské tempo a spontánní styl mohou způsobit, že drobné závazky, rozpočty nebo návaznosti vypadnou z hlavy.',
        solution:
          'Hned po každé domluvě si zapište jediný další krok s termínem do jednoduchého seznamu a každý pátek si udělejte patnáctiminutovou revizi.',
        relatedAxis: 'conscientiousness',
      },
      {
        id: 'sh-chl-2',
        title: 'Kývání na příliš mnoho akcí ze snahy vyhovět',
        risk: 'Kombinace společenské energie a smířlivosti snadno přeplní váš program a ubere čas na skutečně podstatné priority.',
        solution:
          'Vyberte si před začátkem týdne tři hlavní věci, které musí vyjít, a nové prosby přijímejte až po jejich zajištění.',
        relatedAxis: 'agreeableness',
      },
      {
        id: 'sh-chl-3',
        title: 'Unáhlená rozhodnutí pod vlivem nadšení okamžiku',
        risk: 'Odvaha a intuitivní optimismus mohou vést k rychlému slibu dříve, než prověříte reálné kapacity a náklady.',
        solution:
          'Před potvrzením větší dohody si vyžádejte krátkou pauzu na kontrolu faktů s někým, kdo přirozeně vidí rizika a čísla.',
        relatedAxis: 'cognitiveStyle',
      },
    ],
  },
  {
    id: 'hloubavy-tvurce',
    name: 'Hloubavý tvůrce',
    subtitle: 'Vnímavý originál s bohatým vnitřním světem a nezaměnitelným tvůrčím hlasem',
    summary:
      'Vnímáte nuance, symboly, nálady i skryté významy s intenzitou, která obohacuje vše, na co sáhnete. Potřebujete dostatek vlastního prostoru a tvůrčí svobody, kde mohou vaše intuitivní vhledy dozrát do silné, autentické podoby. Váš přístup je opravdový, neokázalý a odolný vůči povrchním vlnám.',
    targetProfile: {
      honesty: 74,
      emotionality: 80,
      extraversion: 18,
      agreeableness: 58,
      conscientiousness: 24,
      openness: 88,
      cognitiveStyle: 86,
      riskAppetite: 52,
    },
    signatureAxes: ['openness', 'cognitiveStyle', 'extraversion', 'emotionality'],
    strengths: [
      {
        id: 'ht-str-1',
        title: 'Autentická představivost a hluboký cit pro význam',
        description:
          'Propojujete bohaté vnitřní vnímání s nevšední představivostí, takže vytváříte myšlenky a díla, která mají skutečnou hloubku a osobitost.',
        relatedAxis: 'openness',
      },
      {
        id: 'ht-str-2',
        title: 'Intuitivní syntéza zdánlivě vzdálených motivů',
        description:
          'Dokážete vycítit podstatu složitého tématu jedním celostním pohledem a přeložit ho do živého obrazu, příběhu nebo neotřelého konceptu.',
        relatedAxis: 'cognitiveStyle',
      },
      {
        id: 'ht-str-3',
        title: 'Vnitřní opravdovost a úcta k vlastnímu hlasu',
        description:
          'Nehoníte se za prázdným pozlátkem – tvoříte z upřímného zájmu a dáváte přednost pravdivosti před povrchním efektem.',
        relatedAxis: 'honesty',
      },
    ],
    challenges: [
      {
        id: 'ht-chl-1',
        title: 'Kolísavá pravidelnost při dokončování tvorby',
        risk: 'Čekání na správné vnitřní naladění v kombinaci s volnějším vztahem k řádu může protahovat cestu od silného nápadu k hotovému výsledku.',
        solution:
          'Zaveďte si jemný, ale pravidelný tvůrčí rituál na pevnou hodinu a oddělte fázi volného tvoření od pozdějšího klidného upravování.',
        relatedAxis: 'conscientiousness',
      },
      {
        id: 'ht-chl-2',
        title: 'Zranitelnost vůči ostré či necitlivé kritice',
        risk: 'Protože do své práce vkládáte kus vlastního prožívání, může vás chladná reakce okolí na čas zbrzdit nebo uzavřít.',
        solution:
          'Vybírejte si pro rané verze svých prací menší okruh laskavých a věcných čtenářů a vždy si předem řekněte, na jaký konkrétní aspekt se ptáte.',
        relatedAxis: 'emotionality',
      },
      {
        id: 'ht-chl-3',
        title: 'Uzavírání se před praktickým světem a prosazením díla',
        risk: 'Silná potřeba soukromí může způsobit, že hotové myšlenky zůstanou v šuplíku místo toho, aby našly lidi, kterým pomohou.',
        solution:
          'Domluvte si jednoduchý a klidný způsob sdílení hotových výstupů, který nevyžaduje hlasitou sebeprezentaci, ale dá vaší práci šanci zaznít.',
        relatedAxis: 'extraversion',
      },
    ],
  },
]);

interface ContrastRule {
  readonly id: string;
  readonly kind: Exclude<ContrastKind, 'balance'>;
  readonly kindLabel: 'Vnitřní napětí' | 'Silná synergie';
  readonly axes: readonly [AxisId, AxisId];
  readonly matches: (v: AxisProfileVector) => boolean;
  readonly title: string;
  readonly explanation: string;
  readonly practicalTip: string;
}

const CONTRAST_RULES: readonly ContrastRule[] = deepFreeze<ContrastRule[]>([
  {
    id: 'openness-high-conscientiousness-high',
    kind: 'synergy',
    kindLabel: 'Silná synergie',
    axes: ['openness', 'conscientiousness'],
    matches: (v) => v.openness >= HIGH_BAND_MIN && v.conscientiousness >= HIGH_BAND_MIN,
    title: 'Tvůrčí zvídavost podpořená pevnou disciplínou',
    explanation:
      'Vysoká otevřenost k novým myšlenkám se u vás potkává se silnou svědomitostí a smyslem pro řád. Díky tomu vaše nápady nekončí jen jako inspirativní poznámky, ale dokážete je převést do promyšleného plánu a dotáhnout do hmatatelného výsledku.',
    practicalTip:
      'Chraňte si v kalendáři oddělený čas na volné zkoumání a oddělený čas na plnění plánu, aby si zvídavost a disciplína vzájemně pomáhaly.',
  },
  {
    id: 'cognitive-analytical-emotionality-high',
    kind: 'tension',
    kindLabel: 'Vnitřní napětí',
    axes: ['cognitiveStyle', 'emotionality'],
    matches: (v) =>
      v.cognitiveStyle <= LOW_BAND_MAX && v.emotionality >= HIGH_BAND_MIN,
    title: 'Přesná analytická hlava a hluboká emoční vnímavost',
    explanation:
      'Vaše mysl vyžaduje jasná data, logickou čistotu a ověřené argumenty, ale zároveň silně prožíváte napětí, atmosféru a lidské dopady. V náročných chvílích může vznikat vnitřní přetahovaná mezi chladným výpočtem a intenzivním pocitem.',
    practicalTip:
      'Berte své emoce jako cenný vstupní signál k analýze, nikoli jako chybu logiky – krátce si pojmenujte, co prožíváte, a teprve potom vyhodnoťte fakta.',
  },
  {
    id: 'openness-high-risk-low',
    kind: 'tension',
    kindLabel: 'Vnitřní napětí',
    axes: ['openness', 'riskAppetite'],
    matches: (v) => v.openness >= HIGH_BAND_MIN && v.riskAppetite <= LOW_BAND_MAX,
    title: 'Bohatá fantazie brzděná obezřetností',
    explanation:
      'V hlavě dokážete vymyslet odvážné a neotřelé směry, ale při přechodu do praxe vás drží silná potřeba jistoty a záložních plánů. Výsledkem bývá pečlivá příprava, někdy však také zbytečně dlouhé vyčkávání na ideální podmínky.',
    practicalTip:
      'Převádějte velké nápady na drobné zkušební kroky s nízkým rizikem, které uspokojí vaši zvídavost a zároveň respektují potřebu bezpečí.',
  },
  {
    id: 'openness-low-risk-high',
    kind: 'tension',
    kindLabel: 'Vnitřní napětí',
    axes: ['openness', 'riskAppetite'],
    matches: (v) => v.openness <= LOW_BAND_MAX && v.riskAppetite >= HIGH_BAND_MIN,
    title: 'Pragmatická střízlivost s chutí do odvážných tahů',
    explanation:
      'Nespoléháte se na abstraktní teorie a držíte se osvědčené reality, přesto se nebojíte rychlých a smělých rozhodnutí. Jednáte napřímo a sázíte na konkrétní příležitost, i když se vyhýbáte neověřeným konceptům.',
    practicalTip:
      'Než vsadíte na rychlý tah podle dřívější zkušenosti, ověřte si alespoň dvěma nezávislými pohledy, zda se okolnosti mezitím nezměnily.',
  },
  {
    id: 'conscientiousness-high-risk-high',
    kind: 'tension',
    kindLabel: 'Vnitřní napětí',
    axes: ['conscientiousness', 'riskAppetite'],
    matches: (v) =>
      v.conscientiousness >= HIGH_BAND_MIN && v.riskAppetite >= HIGH_BAND_MIN,
    title: 'Potřeba přesného řádu proti touze rychle experimentovat',
    explanation:
      'Jedna část vaší osobnosti chce mít vše precizně naplánované a pod kontrolou, zatímco druhá touží vyrazit vpřed a zkoušet nové možnosti za pochodu. Když tato dvojice spolupracuje, vzniká odvážný, ale mimořádně dobře řízený pokrok.',
    practicalTip:
      'Určete si dopředu pevná pravidla pro bezpečnostní hranice a uvnitř tohoto rámce dejte volný průchod rychlému testování.',
  },
  {
    id: 'conscientiousness-low-risk-low',
    kind: 'tension',
    kindLabel: 'Vnitřní napětí',
    axes: ['conscientiousness', 'riskAppetite'],
    matches: (v) =>
      v.conscientiousness <= LOW_BAND_MAX && v.riskAppetite <= LOW_BAND_MAX,
    title: 'Spontánní tempo spojené s opatrností vůči změnám',
    explanation:
      'Nechcete se svazovat tuhým plánem, ale zároveň nevyhledáváte zbytečná rizika a potřebujete mít pocit klidného zázemí. V praxi to může vést k odkládání rozhodnutí ve chvílích, kdy chybí jak vnější řád, tak chuť skočit do neznáma.',
    practicalTip:
      'Místo velkého plánu si každé ráno vyberte jediný malý a bezpečný krok, který posune váš hlavní cíl bez tlaku na dokonalost.',
  },
  {
    id: 'extraversion-low-agreeableness-low',
    kind: 'tension',
    kindLabel: 'Vnitřní napětí',
    axes: ['extraversion', 'agreeableness'],
    matches: (v) =>
      v.extraversion <= LOW_BAND_MAX && v.agreeableness <= LOW_BAND_MAX,
    title: 'Tichá nezávislost s ostrým kritickým úsudkem',
    explanation:
      'Nepotřebujete častý společenský kontakt a ve sporu neuhýbáte jen kvůli zachování zdánlivého klidu. Ostatní tak mohou vnímat vaši věcnou přímočarost jako příliš tvrdou, zvláště pokud k ní chybí častější neformální rozhovor.',
    practicalTip:
      'Když nesouhlasíte, ukažte v jedné větě, co na návrhu druhého dává smysl, a teprve potom pojmenujte své výhrady.',
  },
  {
    id: 'extraversion-high-agreeableness-low',
    kind: 'synergy',
    kindLabel: 'Silná synergie',
    axes: ['extraversion', 'agreeableness'],
    matches: (v) =>
      v.extraversion >= HIGH_BAND_MIN && v.agreeableness <= LOW_BAND_MAX,
    title: 'Průrazná energie a odvaha jít do otevřené debaty',
    explanation:
      'Vysoká společenská energie v kombinaci s přímým stylem v konfliktu z vás dělá viditelného tahouna, který se nebojí pojmenovat problémy a prosadit jasný směr. Dokážete strhnout diskusi k podstatě věci bez zbytečného přešlapování.',
    practicalTip:
      'Po rázném prosazení svého stanoviska dejte vědomě prostor tichým členům skupiny, aby se k tématu mohli bezpečně vyjádřit.',
  },
  {
    id: 'extraversion-low-openness-high',
    kind: 'synergy',
    kindLabel: 'Silná synergie',
    axes: ['extraversion', 'openness'],
    matches: (v) =>
      v.extraversion <= LOW_BAND_MAX && v.openness >= HIGH_BAND_MIN,
    title: 'Hluboký vnitřní svět plný původních myšlenek',
    explanation:
      'Klidné prostředí bez vnějšího rozptylování dává vaší zvídavosti prostor dozrát do neobvykle hlubokých a originálních pohledů. Místo rychlé výměny povrchních dojmů přinášíte promyšlené nápady, které vydrží zkoušku času.',
    practicalTip:
      'Zaznamenávejte si své objevy písemně a sdílejte je ve strukturované podobě, která respektuje vaše tempo a dává vyniknout jejich hloubce.',
  },
  {
    id: 'extraversion-high-emotionality-high',
    kind: 'tension',
    kindLabel: 'Vnitřní napětí',
    axes: ['extraversion', 'emotionality'],
    matches: (v) =>
      v.extraversion >= HIGH_BAND_MIN && v.emotionality >= HIGH_BAND_MIN,
    title: 'Společenská otevřenost a intenzivní prožívání podnětů',
    explanation:
      'Kontakt s lidmi vás láká a nabíjí, ale současně silně vstřebáváte emoce a napětí okolí. Po dni plném živých rozhovorů tak můžete cítit překvapivou vnitřní únavu, i když setkání sama byla příjemná.',
    practicalTip:
      'Zařazujte mezi intenzivní společenské akce krátká tichá okna na vydechnutí, která pomohou v klidu zpracovat nasbírané dojmy.',
  },
  {
    id: 'honesty-high-agreeableness-low',
    kind: 'tension',
    kindLabel: 'Vnitřní napětí',
    axes: ['honesty', 'agreeableness'],
    matches: (v) =>
      v.honesty >= HIGH_BAND_MIN && v.agreeableness <= LOW_BAND_MAX,
    title: 'Zásadová férovost bez diplomatických obalů',
    explanation:
      'Vysoký důraz na pravdivost a rovná pravidla se u vás spojuje s přímou, konfrontační komunikací. Nikdy nejednáte za zády, ale vaše upřímnost může na citlivější okolí působit nekompromisně a vyvolávat obrannou reakci.',
    practicalTip:
      'Zvolte pro náročné výhrady soukromý rozhovor a jasně oddělte popis konkrétní situace od hodnocení člověka.',
  },
  {
    id: 'honesty-low-agreeableness-high',
    kind: 'tension',
    kindLabel: 'Vnitřní napětí',
    axes: ['honesty', 'agreeableness'],
    matches: (v) =>
      v.honesty <= LOW_BAND_MAX && v.agreeableness >= HIGH_BAND_MIN,
    title: 'Vysoké ambice zabalené do vstřícné diplomacie',
    explanation:
      'Sledujete jasné osobní cíle a přemýšlíte strategicky, zároveň ale dáváte přednost laskavé a smířlivé komunikaci před otevřeným střetem. Umíte získávat lidi na svou stranu po dobrém, jen občas hrozí, že vlastní nároky nevyslovíte dost zřetelně.',
    practicalTip:
      'Při důležitých vyjednáváních pojmenujte svá očekávání přímo a srozumitelně – zachováte dobrý vztah a předejdete skryté frustraci.',
  },
  {
    id: 'honesty-high-risk-high',
    kind: 'synergy',
    kindLabel: 'Silná synergie',
    axes: ['honesty', 'riskAppetite'],
    matches: (v) =>
      v.honesty >= HIGH_BAND_MIN && v.riskAppetite >= HIGH_BAND_MIN,
    title: 'Odvážné průkopnictví s čistým štítem',
    explanation:
      'Nebojíte se zkoušet nové cesty a přijímat smělé výzvy, přitom však odmítáte zkratky na úkor druhých. Právě spojení odvahy a osobní integrity vám umožňuje otevírat nové příležitosti a současně si udržet dlouhodobou důvěru okolí.',
    practicalTip:
      'Využijte tuto vzácnou kombinaci v projektech, kde je potřeba rychlá inovace a zároveň absolutní transparentnost vůči lidem.',
  },
  {
    id: 'honesty-low-conscientiousness-high',
    kind: 'synergy',
    kindLabel: 'Silná synergie',
    axes: ['honesty', 'conscientiousness'],
    matches: (v) =>
      v.honesty <= LOW_BAND_MAX && v.conscientiousness >= HIGH_BAND_MIN,
    title: 'Cílevědomá ambice podložená tvrdou disciplínou',
    explanation:
      'Váš strategický tah na vliv a vysoké cíle nestojí na prázdných slibech, ale na mimořádné systematičnosti a vytrvalém plnění plánu. Dokážete krok za krokem budovat silnou pozici i dlouhodobé výsledky.',
    practicalTip:
      'Pravidelně si ověřujte, že vaše cíle vytvářejí hodnotu i pro partnery kolem vás – zajistí vám to trvalou podporu místo pouhé soutěže.',
  },
  {
    id: 'emotionality-low-agreeableness-high',
    kind: 'synergy',
    kindLabel: 'Silná synergie',
    axes: ['emotionality', 'agreeableness'],
    matches: (v) =>
      v.emotionality <= LOW_BAND_MAX && v.agreeableness >= HIGH_BAND_MIN,
    title: 'Klidná opora, která ztiší každé napětí',
    explanation:
      'Nízká emoční reaktivita se u vás pojí s velkou dávkou tolerance a smířlivosti. Ve vypjatých situacích zůstáváte pevným bodem, který si nic nebere přehnaně osobně a dokáže přivést rozhádané strany zpět k věcné domluvě.',
    practicalTip:
      'Hlídejte si, ať ze zvyku neberete cizí nálady bez ozvání ve chvílích, kdy jde o vaše vlastní důležité hranice.',
  },
  {
    id: 'emotionality-high-agreeableness-high',
    kind: 'synergy',
    kindLabel: 'Silná synergie',
    axes: ['emotionality', 'agreeableness'],
    matches: (v) =>
      v.emotionality >= HIGH_BAND_MIN && v.agreeableness >= HIGH_BAND_MIN,
    title: 'Mimořádná empatie a cit pro lidskou soudržnost',
    explanation:
      'Vysoká vnímavost k prožívání spojená se vstřícným a smířlivým přístupem z vás dělá člověka, vedle kterého se ostatní cítí skutečně slyšeni. Přirozeně pečujete o kvalitu vztahů a včas vnímáte jemné proměny atmosféry.',
    practicalTip:
      'Dopřávejte si stejnou laskavost a péči, jakou běžně nabízíte druhým, a pravidelně obnovujte své síly mimo náročné vztahové situace.',
  },
  {
    id: 'emotionality-low-risk-high',
    kind: 'synergy',
    kindLabel: 'Silná synergie',
    axes: ['emotionality', 'riskAppetite'],
    matches: (v) =>
      v.emotionality <= LOW_BAND_MAX && v.riskAppetite >= HIGH_BAND_MIN,
    title: 'Chladnokrevná odvaha v nejistém prostředí',
    explanation:
      'Tlak z neznámého vás nerozhodí a změny berete jako přirozený prostor pro akci. Díky spojení emoční odolnosti a ochoty experimentovat zvládáte krize i rychlé obraty s lehkostí, která dodává jistotu ostatním.',
    practicalTip:
      'Nezapomínejte, že okolí může tutéž míru nejistoty prožívat mnohem intenzivněji – průběžně komunikujte, jaký krok právě děláte a proč.',
  },
  {
    id: 'emotionality-high-risk-high',
    kind: 'tension',
    kindLabel: 'Vnitřní napětí',
    axes: ['emotionality', 'riskAppetite'],
    matches: (v) =>
      v.emotionality >= HIGH_BAND_MIN && v.riskAppetite >= HIGH_BAND_MIN,
    title: 'Odvaha skočit do neznáma při vysoké citlivosti',
    explanation:
      'Lákají vás smělé kroky a nové výzvy, ale současně intenzivně prožíváte napětí, které s sebou nejistota přináší. Nevyhýbáte se riziku z pasivity, spíše jdete vpřed i navzdory silným vnitřním pocitům, což může být energeticky náročné.',
    practicalTip:
      'Před velkou změnou si připravte jednoduchou záchrannou kotvu a prostor na odpočinek po akci, aby odvaha nevedla k vyčerpání.',
  },
  {
    id: 'cognitive-intuitive-conscientiousness-high',
    kind: 'synergy',
    kindLabel: 'Silná synergie',
    axes: ['cognitiveStyle', 'conscientiousness'],
    matches: (v) =>
      v.cognitiveStyle >= HIGH_BAND_MIN && v.conscientiousness >= HIGH_BAND_MIN,
    title: 'Celostní intuice ukotvená ve spolehlivé praxi',
    explanation:
      'Dokážete rychle zachytit celkový obraz a směr bez utopení v drobnostech, přitom ale máte pevnou disciplínu potřebnou k dotažení záměru do konce. Spojujete nadhled vizionáře s vytrvalostí organizátora.',
    practicalTip:
      'Při spolupráci s datově zaměřenými lidmi doplňte svůj celostní pohled o pár klíčových čísel, která potvrdí správnost vašeho směru.',
  },
  {
    id: 'cognitive-analytical-openness-high',
    kind: 'synergy',
    kindLabel: 'Silná synergie',
    axes: ['cognitiveStyle', 'openness'],
    matches: (v) =>
      v.cognitiveStyle <= LOW_BAND_MAX && v.openness >= HIGH_BAND_MIN,
    title: 'Zvídavá mysl vyzbrojená ostrou logikou',
    explanation:
      'Přitahují vás nové koncepty a neobvyklé otázky, ale každou z nich podrobujete pečlivému rozboru a ověřování. Díky tomu dokážete rychle odlišit skutečně převratný nápad od líbivé, leč nefunkční bubliny.',
    practicalTip:
      'Při hledání zcela nových cest si dovolte nejdříve sesbírat nápady bez hodnocení a analytický filtr zapněte až v druhém kroku.',
  },
  {
    id: 'cognitive-intuitive-risk-low',
    kind: 'tension',
    kindLabel: 'Vnitřní napětí',
    axes: ['cognitiveStyle', 'riskAppetite'],
    matches: (v) =>
      v.cognitiveStyle >= HIGH_BAND_MIN && v.riskAppetite <= LOW_BAND_MAX,
    title: 'Rychlý intuitivní vhled korigovaný opatrným tempem',
    explanation:
      'Směr řešení často vycítíte téměř okamžitě, ale vaše obezřetnost vám velí brzdit a hledat jistotu dříve, než uděláte závazný krok. Toto spojení vás chrání před unáhleností, může však vyvolávat vnitřní netrpělivost.',
    practicalTip:
      'Zapište si svůj první intuitivní odhad a ověřte ho jedním rychlým rozhovorem nebo drobným testem, který bezpečně potvrdí správný směr.',
  },
  {
    id: 'cognitive-analytical-conscientiousness-low',
    kind: 'tension',
    kindLabel: 'Vnitřní napětí',
    axes: ['cognitiveStyle', 'conscientiousness'],
    matches: (v) =>
      v.cognitiveStyle <= LOW_BAND_MAX && v.conscientiousness <= LOW_BAND_MAX,
    title: 'Bystrá logika bez potřeby přísného denního řádu',
    explanation:
      'Dokážete bleskově rozebrat složitý problém a navrhnout čistý model, ale každodenní rutinní dodržování harmonogramu vás svazuje. Nejvyšší výkon podáváte ve vlnách hlubokého zájmu spíše než v pevně nalinkovaném režimu.',
    practicalTip:
      'Využijte své logické myšlení ke zjednodušení a automatizaci rutiny, aby vám zbyla většina energie na náročné myšlenkové výzvy.',
  },
  {
    id: 'cognitive-intuitive-openness-low',
    kind: 'tension',
    kindLabel: 'Vnitřní napětí',
    axes: ['cognitiveStyle', 'openness'],
    matches: (v) =>
      v.cognitiveStyle >= HIGH_BAND_MIN && v.openness <= LOW_BAND_MAX,
    title: 'Praktická zkušenostní intuice bez touhy po experimentech',
    explanation:
      'Rozhodujete se rychle na základě celkového dojmu a nabytých zkušeností, aniž by vás lákalo měnit zavedené postupy nebo rozebírat abstraktní teorie. Dobře odhadnete praktickou situaci v běžném životě, ale novinky raději necháváte prověřit ostatními.',
    practicalTip:
      'Když narazíte na zcela neznámý typ problému, doplňte svůj první praktický odhad o krátkou kontrolu základních faktů.',
  },
  {
    id: 'conscientiousness-high-cognitive-analytical',
    kind: 'synergy',
    kindLabel: 'Silná synergie',
    axes: ['conscientiousness', 'cognitiveStyle'],
    matches: (v) =>
      v.conscientiousness >= HIGH_BAND_MIN && v.cognitiveStyle <= LOW_BAND_MAX,
    title: 'Precizní systémová mysl s mimořádnou spolehlivostí',
    explanation:
      'Propojení silné disciplíny a analytického uvažování tvoří pevný motor pro náročnou odbornou práci. Rozkládáte složité celky na přesné kroky, hlídáte souvislosti a dotahujete úkoly v kvalitě, na kterou se lze dlouhodobě spolehnout.',
    practicalTip:
      'Zastavte se občas nad širším smyslem celého projektu, aby dokonalost jednotlivých detailů nezastínila hlavní cíl.',
  },
  {
    id: 'honesty-low-emotionality-low',
    kind: 'synergy',
    kindLabel: 'Silná synergie',
    axes: ['honesty', 'emotionality'],
    matches: (v) =>
      v.honesty <= LOW_BAND_MAX && v.emotionality <= LOW_BAND_MAX,
    title: 'Strategický nadhled s vysokou emoční odolností',
    explanation:
      'Dokážete číst zájmy různých stran bez zbytečného emočního zatížení a soustředíte se na dlouhodobý výsledek. Při náročném vyjednávání neztrácíte rozvahu a umíte si stát za ambiciózními cíli i pod silným tlakem.',
    practicalTip:
      'Vědomě věnujte pozornost hodnotám a citlivosti lidí kolem sebe – posílíte důvěru, která násobí účinek každé dobré strategie.',
  },
  {
    id: 'openness-low-conscientiousness-high',
    kind: 'synergy',
    kindLabel: 'Silná synergie',
    axes: ['openness', 'conscientiousness'],
    matches: (v) =>
      v.openness <= LOW_BAND_MAX && v.conscientiousness >= HIGH_BAND_MIN,
    title: 'Mistrovství osvědčených postupů a spolehlivého řemesla',
    explanation:
      'Nerozptylujete se honbou za každou módní novinkou – místo toho soustředěně zdokonalujete to, co v praxi spolehlivě funguje. Přinášíte do projektů pevnost, předvídatelnost a trvalý standard kvality.',
    practicalTip:
      'Jednou za čas porovnejte své zaběhnuté postupy s novým řešením zvenčí a ověřte si, že vaše metoda zůstává tou nejlepší.',
  },
]);

interface BalanceFallbackRule {
  readonly id: string;
  readonly axes: readonly [AxisId, AxisId];
  readonly title: string;
  readonly explanation: string;
  readonly practicalTip: string;
}

const BALANCE_FALLBACKS: readonly BalanceFallbackRule[] = deepFreeze<
  BalanceFallbackRule[]
>([
  {
    id: 'balance-cognition-order',
    axes: ['cognitiveStyle', 'conscientiousness'],
    title: 'Pružná rovnováha mezi analýzou, intuicí a řádem',
    explanation:
      'Váš způsob uvažování a organizace se drží v pružném středu, takže se umíte opřít o přesná data i celkový nadhled a přepínat mezi jasným plánem a improvizací podle aktuální situace.',
    practicalTip:
      'Před zahájením nového úkolu si krátce ujasněte, zda teď více pomůže pevná struktura, nebo volnější hledání směru.',
  },
  {
    id: 'balance-people-conflict',
    axes: ['extraversion', 'agreeableness'],
    title: 'Vyrovnaný styl ve společnosti i v řešení sporů',
    explanation:
      'Dokážete si užít týmovou spolupráci i soustředěnou práci o samotě a v náročných rozhovorech spojujete respekt s přiměřenou přímostí. Díky tomu snadno vytváříte konstruktivní atmosféru napříč různými typy lidí.',
    practicalTip:
      'Využijte svůj nadhled jako prostředník ve chvílích, kdy se potkají výrazně odlišné komunikační styly.',
  },
  {
    id: 'balance-openness-risk',
    axes: ['openness', 'riskAppetite'],
    title: 'Rozvážný poměr mezi novinkami a ověřenou jistotou',
    explanation:
      'K novým možnostem přistupujete se zdravou zvídavostí i realistickým filtrem. Nevrháte se bezhlavě do každého trendu, ale ani se neuzavíráte rozumným změnám, které mají praktický smysl.',
    practicalTip:
      'Když zvažujete větší změnu, určete si jedno jasné kritérium přínosu, podle kterého poznáte, že stojí za vyzkoušení.',
  },
  {
    id: 'balance-honesty-emotion',
    axes: ['honesty', 'emotionality'],
    title: 'Spojení férového postoje, ambicí a emoční stability',
    explanation:
      'Udržujete přirozenou rovnováhu mezi vlastními cíli a ohledem na férová pravidla a zároveň dokážete vnímat emoce bez toho, aby vás zcela zaplavily. To vám dává spolehlivý vnitřní kompas v běžných i složitějších dnech.',
    practicalTip:
      'Opírejte se o tento klidný střed v obdobích rychlých změn a vědomě si připomínejte své hlavní dlouhodobé priority.',
  },
]);

interface ExtremeAxisOverride {
  readonly low: {
    readonly strength: StrengthItem;
    readonly challenge: ChallengeItem;
  };
  readonly high: {
    readonly strength: StrengthItem;
    readonly challenge: ChallengeItem;
  };
}

const EXTREME_AXIS_OVERRIDES: Readonly<Record<AxisId, ExtremeAxisOverride>> =
  deepFreeze<Record<AxisId, ExtremeAxisOverride>>({
    honesty: {
      // Axis 1: highScorePole === 'left' => high = Přímý a férový, low = Strategický a ambiciózní
      low: {
        strength: {
          id: 'ext-honesty-low-str',
          title: 'Výrazný strategický tah a cit pro vliv',
          description:
            'Jasně čtete vyjednávací pozice, přemýšlíte v dlouhodobých tazích a dokážete sebevědomě prosadit vysoké ambice i v náročném prostředí.',
          relatedAxis: 'honesty',
        },
        challenge: {
          id: 'ext-honesty-low-chl',
          title: 'Riziko nedůvěry při přehnaném taktickém přístupu',
          risk: 'Když okolí vycítí, že každý rozhovor vnímáte jako vyjednávání o výhodu, může se uzavřít a omezit otevřenou spolupráci.',
          solution:
            'U klíčových partnerů vědomě nastavte oboustranně výhodná pravidla a dejte přednost dlouhodobé důvěře před krátkodobým ziskem.',
          relatedAxis: 'honesty',
        },
      },
      high: {
        strength: {
          id: 'ext-honesty-high-str',
          title: 'Výjimečná důvěryhodnost a čisté jednání',
          description:
            'Vaše slova a činy jsou v naprostém souladu. Otevřeností a férovostí si přirozeně získáváte respekt a trvalou důvěru lidí kolem sebe.',
          relatedAxis: 'honesty',
        },
        challenge: {
          id: 'ext-honesty-high-chl',
          title: 'Zdrženlivost při vyjednávání vlastních zájmů',
          risk: 'Silná skromnost a nechuť zdůrazňovat vlastní zásluhy mohou způsobit, že získáte méně uznání nebo zdrojů, než si vaše práce zaslouží.',
          solution:
            'Připravte si před důležitým rozhovorem věcný přehled svých výsledků – mluvit o faktech není chlubení, ale férová informace.',
          relatedAxis: 'honesty',
        },
      },
    },
    emotionality: {
      low: {
        strength: {
          id: 'ext-emotionality-low-str',
          title: 'Skálopevná rozvaha v zátěžových situacích',
          description:
            'Udržujete chladnou hlavu i při náhlém tlaku nebo nejistotě, takže dokážete rychle převzít vedení a uklidnit rozvířenou situaci.',
          relatedAxis: 'emotionality',
        },
        challenge: {
          id: 'ext-emotionality-low-chl',
          title: 'Přehlédnutí citlivých signálů u druhých lidí',
          risk: 'Vlastní vysoká odolnost může svádět k podcenění toho, jak silně podobnou zátěž nebo kritiku prožívají lidé kolem vás.',
          solution:
            'Než nabídnete věcné řešení problému, zeptejte se nejprve jednou větou, jak se v situaci cítí druhá strana.',
          relatedAxis: 'emotionality',
        },
      },
      high: {
        strength: {
          id: 'ext-emotionality-high-str',
          title: 'Hluboká vnímavost k nuancím a lidským potřebám',
          description:
            'Zachycujete jemné proměny atmosféry i nevyslovené obavy, což prohlubuje vaše vztahy a pomáhá včas odhalit skrytá rizika.',
          relatedAxis: 'emotionality',
        },
        challenge: {
          id: 'ext-emotionality-high-chl',
          title: 'Rychlejší zahlcení v dlouhodobě vypjatém prostředí',
          risk: 'Intenzivní prožívání podnětů a obav může po náročném dni výrazně vyčerpat vaši vnitřní kapacitu a ztížit odpočinek.',
          solution:
            'Vytvořte si krátký večerní rituál uzavření dne a sepište starosti mimo hlavu dříve, než se pustíte do regenerace.',
          relatedAxis: 'emotionality',
        },
      },
    },
    extraversion: {
      low: {
        strength: {
          id: 'ext-extraversion-low-str',
          title: 'Schopnost hluboké nerušené koncentrace',
          description:
            'Dokážete samostatně a klidně promyslet složité úkoly do hloubky bez potřeby neustálé vnější stimulace nebo publika.',
          relatedAxis: 'extraversion',
        },
        challenge: {
          id: 'ext-extraversion-low-chl',
          title: 'Únava z častých schůzek a tišší viditelnost nápadů',
          risk: 'V hlučných skupinových diskusích mohou vaše promyšlené postřehy zapadnout, zatímco dlouhé společenské akce rychle odčerpají energii.',
          solution:
            'Posílejte své klíčové body písemně před jednáním a po intenzivním setkání si vždy vyhraďte čas na tiché dobití sil.',
          relatedAxis: 'extraversion',
        },
      },
      high: {
        strength: {
          id: 'ext-extraversion-high-str',
          title: 'Nakažlivá společenská energie a iniciativa',
          description:
            'Snadno oslovujete lidi, rozhýbáváte konverzaci a přinášíte do spolupráce dynamiku, která překonává počáteční ostych i pasivitu.',
          relatedAxis: 'extraversion',
        },
        challenge: {
          id: 'ext-extraversion-high-chl',
          title: 'Nedostatek tichého času pro vlastní rozvahu',
          risk: 'Neustálý proud setkání a rozhovorů může vytlačit klidné soustředění potřebné k promyšlení složitějších rozhodnutí.',
          solution:
            'Naplánujte si každý týden alespoň dva pevné bloky samostatné práce bez schůzek a nechte si myšlenky dozrát v tichu.',
          relatedAxis: 'extraversion',
        },
      },
    },
    agreeableness: {
      low: {
        strength: {
          id: 'ext-agreeableness-low-str',
          title: 'Odvaha k jasným hranicím a přímé zpětné vazbě',
          description:
            'Nebojíte se otevřeně pojmenovat nedostatky a stát si za svým názorem, díky čemuž se problémy řeší rychle a bez přetvářky.',
          relatedAxis: 'agreeableness',
        },
        challenge: {
          id: 'ext-agreeableness-low-chl',
          title: 'Riziko zbytečného vyhrocení běžných neshod',
          risk: 'Příliš přímá reakce v okamžiku nesouhlasu může druhou stranu zatlačit do obrany a zkomplikovat hledání společného řešení.',
          solution:
            'Nadechněte se před první odpovědí a položte jednu otevřenou otázku na pohled druhé strany dříve, než předložíte vlastní kritiku.',
          relatedAxis: 'agreeableness',
        },
      },
      high: {
        strength: {
          id: 'ext-agreeableness-high-str',
          title: 'Mimořádná smířlivost a schopnost tlumit spory',
          description:
            'Přistupujete k lidem s velkou dávkou trpělivosti a dobré vůle, díky čemuž dokážete udržet spolupráci i tam, kde hrozí rozkol.',
          relatedAxis: 'agreeableness',
        },
        challenge: {
          id: 'ext-agreeableness-high-chl',
          title: 'Ustupování v situacích, které vyžadují pevné ne',
          risk: 'Snaha nikoho nerozhněvat může vést k odkládání nutných hranic a tichému přetížení požadavky ostatních.',
          solution:
            'Připravte si klidnou formulaci odmítnutí bez zbytečných omluv a uplatněte ji hned, jakmile nový požadavek koliduje s vaší prioritou.',
          relatedAxis: 'agreeableness',
        },
      },
    },
    conscientiousness: {
      low: {
        strength: {
          id: 'ext-conscientiousness-low-str',
          title: 'Vysoká pružnost a pohotová improvizace',
          description:
            'Nezaskočí vás náhlé změny plánu ani nečekané příležitosti – dokážete se bleskově přizpůsobit a tvořivě využít to, co je právě po ruce.',
          relatedAxis: 'conscientiousness',
        },
        challenge: {
          id: 'ext-conscientiousness-low-chl',
          title: 'Hromadění nedokončených povinností na poslední chvíli',
          risk: 'Volný přístup k rozvrhu může způsobit zbytečný časový tlak před termíny a únavu z neustálého dohánění restů.',
          solution:
            'Nastavte si lehkou oporu v podobě maximálně tří hlavních denních bodů a splňte nejméně oblíbený úkol hned v první hodině dne.',
          relatedAxis: 'conscientiousness',
        },
      },
      high: {
        strength: {
          id: 'ext-conscientiousness-high-str',
          title: 'Mimořádná spolehlivost, řád a vytrvalost',
          description:
            'Systematicky plánujete, hlídáte kvalitu a své závazky plníte přesně a včas, což z vás dělá pevný základ každého náročného projektu.',
          relatedAxis: 'conscientiousness',
        },
        challenge: {
          id: 'ext-conscientiousness-high-chl',
          title: 'Tuhé lpění na plánu a sklon k perfekcionismu',
          risk: 'Snaha dotáhnout každý detail na sto procent může ubírat flexibilitu a zdržovat postup u úkolů, kde stačí rychlé a funkční řešení.',
          solution:
            'Rozlišujte úkoly vyžadující bezchybnou přesnost od běžné operativy a u běžných věcí vědomě ukončete ladění v dohodnutý čas.',
          relatedAxis: 'conscientiousness',
        },
      },
    },
    openness: {
      low: {
        strength: {
          id: 'ext-openness-low-str',
          title: 'Střízlivý realismus a důvěra v ověřenou praxi',
          description:
            'Nenecháte se unést neověřenými módními vlnami. Soustředíte se na konkrétní užitek a postupy, které spolehlivě obstály v reálném životě.',
          relatedAxis: 'openness',
        },
        challenge: {
          id: 'ext-openness-low-chl',
          title: 'Opatrnost vůči novým trendům a neobvyklým metodám',
          risk: 'Rychlé odmítání nezvyklých řešení může oddálit přijetí novinek, které by postupně přinesly znatelnou úsporu času i sil.',
          solution:
            'Dejte občas novému postupu krátkou zkušební lhůtu s jasným cílem a hodnoťte ho až podle skutečných výsledků v praxi.',
          relatedAxis: 'openness',
        },
      },
      high: {
        strength: {
          id: 'ext-openness-high-str',
          title: 'Nevyčerpatelná zvídavost a šíře obzorů',
          description:
            'Rychle vstřebáváte nové obory, nacházíte nečekané paralely a přicházíte s podněty, které rozšiřují možnosti celého okolí.',
          relatedAxis: 'openness',
        },
        challenge: {
          id: 'ext-openness-high-chl',
          title: 'Tříštění pozornosti mezi příliš mnoho inspirací',
          risk: 'Každý nový podnět vypadá lákavě, takže hrozí, že opustíte rozpracovanou věc těsně před cílem kvůli novějšímu nápadu.',
          solution:
            'Zapisujte si nové inspirace do odkládacího zápisníku a otevírejte nový projekt až ve chvíli, kdy jeden ze stávajících dokončíte.',
          relatedAxis: 'openness',
        },
      },
    },
    cognitiveStyle: {
      low: {
        strength: {
          id: 'ext-cognitive-low-str',
          title: 'Břitká analyticko-datová přesnost',
          description:
            'Rozkládáte složité otázky na jasná fakta, ověřujete logiku krok za krokem a přinášíte rozhodnutím pevnou oporu v důkazech.',
          relatedAxis: 'cognitiveStyle',
        },
        challenge: {
          id: 'ext-cognitive-low-chl',
          title: 'Zaseknutí v nadměrném sběru dalších dat',
          risk: 'Snaha odstranit každou sebemenší nejistotu další analýzou může zpomalit rozhodnutí v situacích, kde úplná data neexistují.',
          solution:
            'Určete si dopředu tři rozhodující ukazatele a jakmile je máte pohromadě, udělejte první krok bez dalšího odkládání.',
          relatedAxis: 'cognitiveStyle',
        },
      },
      high: {
        strength: {
          id: 'ext-cognitive-high-str',
          title: 'Silný intuitivně-celostní nadhled',
          description:
            'Okamžitě zachycujete širší souvislosti, skryté vzorce a celkový směr, takže se dobře orientujete i v nejasných a proměnlivých zadáních.',
          relatedAxis: 'cognitiveStyle',
        },
        challenge: {
          id: 'ext-cognitive-high-chl',
          title: 'Přeskakování ověřitelných mezikroků a detailů',
          risk: 'Spolehnutí na rychlý celkový dojem může přehlédnout důležité omezení v číslech nebo ztížit vysvětlení vašeho postupu druhým.',
          solution:
            'Přeložte svůj intuitivní závěr do tří konkrétních ověřitelných faktů, která ukážou, na čem vaše rozhodnutí stojí.',
          relatedAxis: 'cognitiveStyle',
        },
      },
    },
    riskAppetite: {
      low: {
        strength: {
          id: 'ext-risk-low-str',
          title: 'Prozíravá obezřetnost a ochrana stability',
          description:
            'Včas vidíte možná úskalí, počítáte se zadními vrátky a chráníte důležité zdroje před unáhlenými ztrátami.',
          relatedAxis: 'riskAppetite',
        },
        challenge: {
          id: 'ext-risk-low-chl',
          title: 'Odkládání příležitostí kvůli obavě z chyby',
          risk: 'Příliš dlouhé vyčkávání na stoprocentní jistotu může vést k tomu, že nadějná šance mezitím pomine.',
          solution:
            'Vyzkoušejte si nové rozhodnutí v malém měřítku, kde ani případný neúspěch neohrozí vaše klíčové zázemí.',
          relatedAxis: 'riskAppetite',
        },
      },
      high: {
        strength: {
          id: 'ext-risk-high-str',
          title: 'Odvaha jednat rychle a otevírat nové cesty',
          description:
            'Nejistota vás neparalyzuje – naopak vás motivuje k rychlému ověřování možností a přináší náskok tam, kde ostatní vyčkávají.',
          relatedAxis: 'riskAppetite',
        },
        challenge: {
          id: 'ext-risk-high-chl',
          title: 'Podcenění nutných pojistek při rychlém postupu',
          risk: 'Nadšení pro odvážný krok může zastínit skryté náklady nebo dopady na lidi, kteří potřebují delší čas na přípravu.',
          solution:
            'Před každým výrazným krokem si sepište jednu jasnou brzdu, při které experiment zastavíte nebo upravíte bez zbytečných škod.',
          relatedAxis: 'riskAppetite',
        },
      },
    },
  });

/**
 * Podobnost tvaru profilu a archetypu v rozsahu 0–1.
 *
 * Prostá vzdálenost bodů zvýhodňovala archetyp uprostřed škály: skutečné
 * profily leží blíž středu než vyhraněné vzory, takže většina lidí dostala
 * stejný výsledek. Porovnáváme proto směr odchylek od středu (kosinová
 * podobnost). Vyrovnaný archetyp vyhrává jen tehdy, když je profil opravdu
 * plochý.
 */
function shapeSimilarity(
  dot: number,
  profileSquares: number,
  targetSquares: number,
): number {
  const profileRms = Math.sqrt(profileSquares / AXIS_IDS.length);
  const targetRms = Math.sqrt(targetSquares / AXIS_IDS.length);
  if (targetRms < FLAT_TARGET_RMS) {
    return Math.max(0, 1 - Math.abs(profileRms - targetRms) / FLAT_PROFILE_RMS_LIMIT);
  }
  if (profileRms === 0) {
    return 0;
  }
  const cosine = dot / Math.sqrt(profileSquares * targetSquares);
  return Math.min(1, Math.max(0, cosine * Math.min(1, profileRms / FULL_SHAPE_RMS)));
}

export function matchArchetype(
  profileVector: AxisProfileVector,
  catalog: readonly ArchetypeDefinition[] = ARCHETYPES,
): ArchetypeMatchResult {
  if (!Array.isArray(catalog) || catalog.length === 0) {
    throw new RangeError('Katalog archetypů musí obsahovat alespoň jeden archetyp.');
  }

  const cleanProfile = sanitizeProfileVector(profileVector);

  interface ScoredArchetype {
    archetype: ArchetypeDefinition;
    matchPercent: number;
    similarity: number;
    distance: number;
    l1: number;
    catalogIndex: number;
  }

  const scored: ScoredArchetype[] = [];
  for (let catalogIndex = 0; catalogIndex < catalog.length; catalogIndex += 1) {
    const rawArchetype: unknown = catalog[catalogIndex];
    if (
      !isPlainObject(rawArchetype) ||
      !isPlainObject(rawArchetype.targetProfile)
    ) {
      throw new RangeError('Katalog archetypů obsahuje neplatný záznam archetypu.');
    }

    const archetype = catalog[catalogIndex];
    const target = sanitizeProfileVector(archetype.targetProfile);
    let sumSquares = 0;
    let l1 = 0;
    let dot = 0;
    let profileSquares = 0;
    let targetSquares = 0;
    for (const axisId of AXIS_IDS) {
      const diff = cleanProfile[axisId] - target[axisId];
      sumSquares += diff * diff;
      l1 += Math.abs(diff);
      const profileOffset = cleanProfile[axisId] - 50;
      const targetOffset = target[axisId] - 50;
      dot += profileOffset * targetOffset;
      profileSquares += profileOffset * profileOffset;
      targetSquares += targetOffset * targetOffset;
    }
    const distance = normalizeZero(Math.sqrt(sumSquares));
    const normalizedL1 = normalizeZero(l1);
    const similarity = shapeSimilarity(dot, profileSquares, targetSquares);
    const matchPercent = normalizeZero(Math.round(similarity * 100));
    scored.push({
      archetype,
      matchPercent,
      similarity,
      distance,
      l1: normalizedL1,
      catalogIndex,
    });
  }

  scored.sort((a, b) => {
    const similarityDiff =
      Math.round(b.similarity * QUANTIZE_SCALE) -
      Math.round(a.similarity * QUANTIZE_SCALE);
    if (similarityDiff !== 0) {
      return similarityDiff;
    }
    const distDiff =
      Math.round(a.distance * QUANTIZE_SCALE) -
      Math.round(b.distance * QUANTIZE_SCALE);
    if (distDiff !== 0) {
      return distDiff;
    }
    const l1Diff =
      Math.round(a.l1 * QUANTIZE_SCALE) - Math.round(b.l1 * QUANTIZE_SCALE);
    if (l1Diff !== 0) {
      return l1Diff;
    }
    return a.catalogIndex - b.catalogIndex;
  });

  const ranked: ArchetypeMatchEntry[] = scored.map((entry) => ({
    archetype: entry.archetype,
    matchPercent: entry.matchPercent,
    distance: entry.distance,
  }));

  const top = ranked[0];
  const secondarySource = ranked[1] ?? ranked[0];
  const secondary: ArchetypeMatchEntry = {
    archetype: secondarySource.archetype,
    matchPercent: secondarySource.matchPercent,
    distance: secondarySource.distance,
  };

  return {
    primary: top.archetype,
    matchPercent: top.matchPercent,
    distance: top.distance,
    secondary,
    ranked,
  };
}

function makeAxisPairKey(axes: readonly AxisId[]): string {
  return [...axes].sort().join('::');
}

export function detectContrasts(
  profileVector: AxisProfileVector,
): ContrastInsight[] {
  const clean = sanitizeProfileVector(profileVector);
  // Align band evaluation with classifyBand (Math.round on clamped [0, 100] scores)
  const rounded = {} as AxisProfileVector;
  for (const axisId of AXIS_IDS) {
    rounded[axisId] = normalizeZero(Math.round(clean[axisId]));
  }

  interface ScoredRule {
    rule: ContrastRule;
    relevance: number;
    index: number;
  }

  const active: ScoredRule[] = [];
  for (let i = 0; i < CONTRAST_RULES.length; i += 1) {
    const rule = CONTRAST_RULES[i];
    if (rule.matches(rounded)) {
      const [axisA, axisB] = rule.axes;
      const relevance = normalizeZero(
        Math.max(
          1,
          Math.round(Math.abs(rounded[axisA] - 50) + Math.abs(rounded[axisB] - 50)),
        ),
      );
      active.push({ rule, relevance, index: i });
    }
  }

  active.sort((a, b) => {
    if (b.relevance !== a.relevance) {
      return b.relevance - a.relevance;
    }
    return a.index - b.index;
  });

  const picked: ContrastInsight[] = [];
  const usedIds = new Set<string>();
  const usedPairs = new Set<string>();
  const coveredAxes = new Set<AxisId>();

  const addActive = (entry: ScoredRule): void => {
    usedIds.add(entry.rule.id);
    usedPairs.add(makeAxisPairKey(entry.rule.axes));
    for (const axisId of entry.rule.axes) {
      coveredAxes.add(axisId);
    }
    picked.push({
      id: entry.rule.id,
      kind: entry.rule.kind,
      kindLabel: entry.rule.kindLabel,
      title: entry.rule.title,
      axes: [...entry.rule.axes],
      explanation: entry.rule.explanation,
      practicalTip: entry.rule.practicalTip,
      relevance: entry.relevance,
    });
  };

  if (active.length > 0) {
    const remaining = [...active];
    const first = remaining.shift()!;
    addActive(first);

    // Prefer an opposite-kind contrast as #2 (tension + synergy diversity) when available
    if (remaining.length > 0) {
      const oppositeIdx = remaining.findIndex(
        (item) => item.rule.kind !== first.rule.kind,
      );
      if (oppositeIdx !== -1) {
        const [opposite] = remaining.splice(oppositeIdx, 1);
        addActive(opposite);
      }
    }

    // Fill up to 3 active contrasts, preferring rules that introduce an uncovered axis
    while (picked.length < 3 && remaining.length > 0) {
      const freshAxisIdx = remaining.findIndex((item) =>
        item.rule.axes.some((axisId) => !coveredAxes.has(axisId)),
      );
      const nextIdx = freshAxisIdx !== -1 ? freshAxisIdx : 0;
      const [next] = remaining.splice(nextIdx, 1);
      addActive(next);
    }
  }

  // Guarantee at least 2 contrasts via balance fallbacks
  if (picked.length < 2) {
    const scoredFallbacks = BALANCE_FALLBACKS.map((fb, index) => {
      const [axisA, axisB] = fb.axes;
      const avgDist =
        (Math.abs(rounded[axisA] - 50) + Math.abs(rounded[axisB] - 50)) / 2;
      const relevance = normalizeZero(Math.max(1, Math.round(100 - avgDist)));
      return { fb, relevance, index };
    });

    scoredFallbacks.sort((a, b) => {
      if (b.relevance !== a.relevance) {
        return b.relevance - a.relevance;
      }
      return a.index - b.index;
    });

    for (const entry of scoredFallbacks) {
      if (picked.length >= 2) {
        break;
      }
      const pairKey = makeAxisPairKey(entry.fb.axes);
      if (usedIds.has(entry.fb.id) || usedPairs.has(pairKey)) {
        continue;
      }
      usedIds.add(entry.fb.id);
      usedPairs.add(pairKey);
      picked.push({
        id: entry.fb.id,
        kind: 'balance',
        kindLabel: 'Vyvážený most',
        title: entry.fb.title,
        axes: [...entry.fb.axes],
        explanation: entry.fb.explanation,
        practicalTip: entry.fb.practicalTip,
        relevance: entry.relevance,
      });
    }

    // Secondary unique-ID safety pass (cannot normally be reached with 4 disjoint pairs)
    for (const entry of scoredFallbacks) {
      if (picked.length >= 2) {
        break;
      }
      if (usedIds.has(entry.fb.id)) {
        continue;
      }
      usedIds.add(entry.fb.id);
      picked.push({
        id: entry.fb.id,
        kind: 'balance',
        kindLabel: 'Vyvážený most',
        title: entry.fb.title,
        axes: [...entry.fb.axes],
        explanation: entry.fb.explanation,
        practicalTip: entry.fb.practicalTip,
        relevance: entry.relevance,
      });
    }
  }

  return picked;
}

export function selectStrengthsAndChallenges(
  profileVector: AxisProfileVector,
  primaryArchetype: ArchetypeDefinition,
): {
  strengths: [StrengthItem, StrengthItem, StrengthItem];
  challenges: [ChallengeItem, ChallengeItem, ChallengeItem];
} {
  const clean = sanitizeProfileVector(profileVector);
  const hasArchetype = isPlainObject(primaryArchetype);
  const signatureSet = new Set<AxisId>(
    hasArchetype && Array.isArray(primaryArchetype.signatureAxes)
      ? primaryArchetype.signatureAxes
      : [],
  );

  const rankedExtremes = AXIS_IDS.map((axisId, index) => {
    const score = clean[axisId];
    const offset = Math.abs(score - 50);
    const pole: 'low' | 'high' = score >= 50 ? 'high' : 'low';
    return { axisId, offset, pole, index };
  })
    .filter((entry) => entry.offset >= EXTREME_AXIS_OFFSET)
    .sort((a, b) => {
      if (b.offset !== a.offset) {
        return b.offset - a.offset;
      }
      return a.index - b.index;
    });

  // Build strengths (exact 3 unique valid items)
  const baseStrengths =
    hasArchetype && Array.isArray(primaryArchetype.strengths)
      ? primaryArchetype.strengths
      : [];
  const selectedStrengths: StrengthItem[] = [];
  const seenStrengthIds = new Set<string>();
  const usedStrengthAxes = new Set<AxisId>();

  for (let i = 0; i < Math.min(2, baseStrengths.length); i += 1) {
    const item: unknown = baseStrengths[i];
    if (isValidStrengthItem(item)) {
      const normalizedId = item.id.trim();
      if (!seenStrengthIds.has(normalizedId)) {
        seenStrengthIds.add(normalizedId);
        if (item.relatedAxis) {
          usedStrengthAxes.add(item.relatedAxis);
        }
        selectedStrengths.push(cloneStrength(item));
      }
    }
  }

  const strengthExtreme = rankedExtremes.find((entry) => {
    if (signatureSet.has(entry.axisId) || usedStrengthAxes.has(entry.axisId)) {
      return false;
    }
    const candidate = EXTREME_AXIS_OVERRIDES[entry.axisId][entry.pole].strength;
    return !seenStrengthIds.has(candidate.id);
  });

  if (strengthExtreme && selectedStrengths.length < 3) {
    const override =
      EXTREME_AXIS_OVERRIDES[strengthExtreme.axisId][strengthExtreme.pole].strength;
    seenStrengthIds.add(override.id);
    selectedStrengths.push(cloneStrength(override));
  }

  for (const item of baseStrengths) {
    if (selectedStrengths.length >= 3) {
      break;
    }
    if (isValidStrengthItem(item)) {
      const normalizedId = item.id.trim();
      if (!seenStrengthIds.has(normalizedId)) {
        seenStrengthIds.add(normalizedId);
        selectedStrengths.push(cloneStrength(item));
      }
    }
  }

  // Fallback backfill if a custom test archetype had duplicate, blank, or missing entries
  for (const axisId of AXIS_IDS) {
    if (selectedStrengths.length >= 3) {
      break;
    }
    const pole: 'low' | 'high' = clean[axisId] >= 50 ? 'high' : 'low';
    const candidate = EXTREME_AXIS_OVERRIDES[axisId][pole].strength;
    if (!seenStrengthIds.has(candidate.id)) {
      seenStrengthIds.add(candidate.id);
      selectedStrengths.push(cloneStrength(candidate));
    }
  }

  // Build challenges (exact 3 unique valid items)
  const baseChallenges =
    hasArchetype && Array.isArray(primaryArchetype.challenges)
      ? primaryArchetype.challenges
      : [];
  const selectedChallenges: ChallengeItem[] = [];
  const seenChallengeIds = new Set<string>();
  const usedChallengeAxes = new Set<AxisId>();

  for (let i = 0; i < Math.min(2, baseChallenges.length); i += 1) {
    const item: unknown = baseChallenges[i];
    if (isValidChallengeItem(item)) {
      const normalizedId = item.id.trim();
      if (!seenChallengeIds.has(normalizedId)) {
        seenChallengeIds.add(normalizedId);
        if (item.relatedAxis) {
          usedChallengeAxes.add(item.relatedAxis);
        }
        selectedChallenges.push(cloneChallenge(item));
      }
    }
  }

  const challengeExtreme = rankedExtremes.find((entry) => {
    if (signatureSet.has(entry.axisId) || usedChallengeAxes.has(entry.axisId)) {
      return false;
    }
    const candidate = EXTREME_AXIS_OVERRIDES[entry.axisId][entry.pole].challenge;
    return !seenChallengeIds.has(candidate.id);
  });

  if (challengeExtreme && selectedChallenges.length < 3) {
    const override =
      EXTREME_AXIS_OVERRIDES[challengeExtreme.axisId][challengeExtreme.pole]
        .challenge;
    seenChallengeIds.add(override.id);
    selectedChallenges.push(cloneChallenge(override));
  }

  for (const item of baseChallenges) {
    if (selectedChallenges.length >= 3) {
      break;
    }
    if (isValidChallengeItem(item)) {
      const normalizedId = item.id.trim();
      if (!seenChallengeIds.has(normalizedId)) {
        seenChallengeIds.add(normalizedId);
        selectedChallenges.push(cloneChallenge(item));
      }
    }
  }

  for (const axisId of AXIS_IDS) {
    if (selectedChallenges.length >= 3) {
      break;
    }
    const pole: 'low' | 'high' = clean[axisId] >= 50 ? 'high' : 'low';
    const candidate = EXTREME_AXIS_OVERRIDES[axisId][pole].challenge;
    if (!seenChallengeIds.has(candidate.id)) {
      seenChallengeIds.add(candidate.id);
      selectedChallenges.push(cloneChallenge(candidate));
    }
  }

  return {
    strengths: [
      selectedStrengths[0],
      selectedStrengths[1],
      selectedStrengths[2],
    ],
    challenges: [
      selectedChallenges[0],
      selectedChallenges[1],
      selectedChallenges[2],
    ],
  };
}

export function synthesizeProfile(
  profileVector: AxisProfileVector,
  catalog: readonly ArchetypeDefinition[] = ARCHETYPES,
): ProfileSynthesis {
  const cleanProfile = sanitizeProfileVector(profileVector);
  const archetypeMatch = matchArchetype(cleanProfile, catalog);
  const contrasts = detectContrasts(cleanProfile);
  const { strengths, challenges } = selectStrengthsAndChallenges(
    cleanProfile,
    archetypeMatch.primary,
  );

  return {
    archetypeMatch,
    contrasts,
    strengths,
    challenges,
  };
}

export function buildMindMapReport(
  answers: AnswerMap,
  options?: {
    mode?: TestMode;
    isDemo?: boolean;
    id?: string;
    completedAt?: Date;
    exploration?: ExplorationResult;
  },
): MindMapReport {
  const mode: TestMode = options?.mode === 'quick' ? 'quick' : 'deep';
  const isDemo = Boolean(options?.isDemo);

  const sanitizedAnswers: AnswerMap = {};
  const hasAnswersObject =
    answers !== null && typeof answers === 'object' && !Array.isArray(answers);

  if (hasAnswersObject) {
    const modeQuestions = getQuestionsForMode(mode);
    for (const question of modeQuestions) {
      if (Object.prototype.hasOwnProperty.call(answers, question.id)) {
        const rawValue: unknown = answers[question.id];
        if (isValidLikertValue(rawValue)) {
          sanitizedAnswers[question.id] = rawValue;
        }
      }
    }
  }

  const completedAtDate =
    options?.completedAt instanceof Date &&
    Number.isFinite(options.completedAt.getTime())
      ? options.completedAt
      : new Date();

  const id =
    typeof options?.id === 'string' && options.id.trim().length > 0
      ? options.id.trim()
      : generateReportId();

  const exploration = options?.exploration;
  const baseScoring = scoreAssessment(sanitizedAnswers, mode);
  const scoring = exploration
    ? refineScoring(baseScoring, exploration)
    : baseScoring;
  const synthesis = synthesizeProfile(scoring.profileVector);

  return {
    id,
    mode,
    isDemo,
    completedAtIso: completedAtDate.toISOString(),
    answers: sanitizedAnswers,
    ...(exploration ? { exploration } : {}),
    scoring,
    synthesis,
  };
}
