import { AXIS_MAP } from '../data/questions';
import {
  AXIS_IDS,
  type AxisId,
  type AxisProfileVector,
} from '../types/mindMap';
import { polePercent } from './terrain';

export type PairRelation = 'shared' | 'different' | 'near';

interface PairText {
  title: string;
  text: string;
}

interface AxisPairTexts {
  bothLeft: PairText;
  bothRight: PairText;
  /** Praktická rada pro dvojici, která stojí na opačných stranách osy. */
  different: PairText;
}

const PAIR_TEXTS: Readonly<Record<AxisId, AxisPairTexts>> = {
  honesty: {
    bothLeft: {
      title: 'Oba hrajete s otevřenými kartami',
      text: 'Nemusíte hádat, co tím ten druhý myslel. Pozor jen na to, abyste si o uznání nebo peníze řekli dost nahlas i navenek.',
    },
    bothRight: {
      title: 'Oba míříte vysoko',
      text: 'Umíte se navzájem hnát dopředu. Dohodněte se předem, kdo má v čem poslední slovo, ať si nezačnete konkurovat.',
    },
    different: {
      title: 'Přímost proti taktice',
      text: 'Co jeden bere jako chytrý tah, může druhému připadat jako hra za zády. Pomáhá říct záměr nahlas dřív, než se začne jednat.',
    },
  },
  emotionality: {
    bothLeft: {
      title: 'Oba držíte klid',
      text: 'V krizi jste skvělá dvojka. O starostech se ale nemusí mluvit vůbec, proto se občas zeptejte, i když nic nevypadá vážně.',
    },
    bothRight: {
      title: 'Oba prožíváte naplno',
      text: 'Rozumíte si beze slov a umíte se podržet. Když jste ve stresu oba naráz, dejte si nejdřív pauzu a řešte to až potom.',
    },
    different: {
      title: 'Jeden to cítí, druhý řeší',
      text: 'Citlivější z vás potřebuje nejdřív vyslechnout, klidnější nabízí rovnou řešení. Stačí se zeptat: chceš poradit, nebo jen poslouchat?',
    },
  },
  extraversion: {
    bothLeft: {
      title: 'Oběma vám svědčí ticho',
      text: 'Umíte být spolu, aniž byste museli mluvit. Občas si naplánujte něco mezi lidmi, samo se to nejspíš nestane.',
    },
    bothRight: {
      title: 'Oba vás nabíjejí lidé',
      text: 'Kolem vás bývá živo. Hlídejte si, abyste se v tom ruchu dostali ke slovu oba a měli i čas jen pro sebe.',
    },
    different: {
      title: 'Jeden se dobíjí mezi lidmi, druhý doma',
      text: 'Není to nezájem, jen jiná baterie. Domluvte se dopředu, kdy se z akce odchází, nebo choďte někdy každý zvlášť.',
    },
  },
  agreeableness: {
    bothLeft: {
      title: 'Oba říkáte věci na rovinu',
      text: 'Nic se mezi vámi nehromadí. Spor ale může rychle zesílit, proto si dohodněte slovo, po kterém si oba dáte deset minut.',
    },
    bothRight: {
      title: 'Oba hledáte smír',
      text: 'Hádat se skoro neumíte. Riziko je, že se nepříjemná věc odkládá, takže ji raději otevřete brzy a v malém.',
    },
    different: {
      title: 'Jeden jde do střetu, druhý tlumí',
      text: 'Přímější z vás může působit tvrdě, smířlivější nečitelně. Pomůže, když první zpomalí a druhý řekne jasné ano, nebo ne.',
    },
  },
  conscientiousness: {
    bothLeft: {
      title: 'Oba jedete podle chuti',
      text: 'Spontánní výlet zvládnete za deset minut. Na složenky, termíny a rezervace si ale založte společný seznam.',
    },
    bothRight: {
      title: 'Oba máte rádi řád',
      text: 'Co si domluvíte, to platí. Nechte si v plánu i prázdné místo, ať vás nerozhodí, když něco nevyjde.',
    },
    different: {
      title: 'Plán proti improvizaci',
      text: 'Rozdělte si oblasti: kde záleží na termínu, vede ten systematičtější, kde jde o zábavu, ten spontánnější.',
    },
  },
  openness: {
    bothLeft: {
      title: 'Oba stojíte nohama na zemi',
      text: 'Rychle se shodnete na tom, co funguje. Jednou za čas zkuste něco, co by ani jednoho z vás samo nenapadlo.',
    },
    bothRight: {
      title: 'Oba vás táhne neznámo',
      text: 'Nápadů máte na tři životy. Vyberte vždy jeden a dotáhněte ho, než otevřete další.',
    },
    different: {
      title: 'Nápady proti praxi',
      text: 'Jeden vymýšlí, druhý se ptá, k čemu to bude. Je to silná dvojice, když se nápad nejdřív vyslechne a teprve potom testuje.',
    },
  },
  cognitiveStyle: {
    bothLeft: {
      title: 'Oba chcete vidět data',
      text: 'Rozhodnutí máte podložená. Určete si, kolik informací stačí, jinak budete porovnávat do nekonečna.',
    },
    bothRight: {
      title: 'Oba dáte na první dojem',
      text: 'Rozumíte si v náznacích. U velkých věcí, jako je smlouva nebo koupě, si čísla raději ověřte ještě jednou.',
    },
    different: {
      title: 'Tabulka proti pocitu',
      text: 'Jeden potřebuje důvody, druhý už to ví. Ať intuitivnější popíše, co přesně vidí, a analytičtější řekne, co by ho přesvědčilo.',
    },
  },
  riskAppetite: {
    bothLeft: {
      title: 'Oba si jistíte záda',
      text: 'Hloupost jen tak neuděláte. Občas si dejte malý pokus, u kterého nevadí, když nevyjde.',
    },
    bothRight: {
      title: 'Oba do toho jdete po hlavě',
      text: 'Nudit se nebudete. U peněz a zdraví si předem řekněte hranici, za kterou nejdete ani jeden.',
    },
    different: {
      title: 'Plyn a brzda',
      text: 'Odvážnější rozjede věci, které by jinak nevznikly, opatrnější ohlídá, aby to nebolelo. Domluvte si, kdo má kdy poslední slovo.',
    },
  },
};

export interface AxisPairInsight extends PairText {
  axisId: AxisId;
  relation: PairRelation;
  first: number;
  second: number;
  gap: number;
}

/** Rozdíl, od kterého už dva výsledky stojí znatelně na jiném místě osy. */
export const DIFFERENT_GAP = 25;
const SHARED_LEAN = 57;

export function comparePair(
  first: AxisProfileVector,
  second: AxisProfileVector,
): AxisPairInsight[] {
  return AXIS_IDS.map((axisId) => {
    const a = polePercent(first, axisId, 'right');
    const b = polePercent(second, axisId, 'right');
    const gap = Math.abs(a - b);
    const texts = PAIR_TEXTS[axisId];
    const base = { axisId, first: a, second: b, gap };
    if (gap >= DIFFERENT_GAP && (a - 50) * (b - 50) >= 0) {
      // Oba na stejné straně: popis protikladných povah by tu neplatil.
      const axis = AXIS_MAP[axisId];
      const pole = a + b >= 100 ? axis.rightPole : axis.leftPole;
      return {
        ...base,
        relation: 'different' as const,
        title: 'Stejný směr, jiná síla',
        text: `Oba máte blíž k pólu ${pole.label}, jeden z vás ale mnohem výrazněji. Co je pro jednoho samozřejmost, může být pro druhého už moc.`,
      };
    }
    if (gap >= DIFFERENT_GAP) {
      return { ...base, relation: 'different' as const, ...texts.different };
    }
    const average = (a + b) / 2;
    if (average >= SHARED_LEAN) {
      return { ...base, relation: 'shared' as const, ...texts.bothRight };
    }
    if (100 - average >= SHARED_LEAN) {
      return { ...base, relation: 'shared' as const, ...texts.bothLeft };
    }
    return {
      ...base,
      relation: 'near' as const,
      title: AXIS_MAP[axisId].name,
      text: 'Oba jste tu kolem středu, takže se přizpůsobíte podle situace.',
    };
  });
}

export interface PairSummary {
  shared: AxisPairInsight[];
  different: AxisPairInsight[];
  near: AxisPairInsight[];
}

export function summarizePair(insights: readonly AxisPairInsight[]): PairSummary {
  const lean = (item: AxisPairInsight) =>
    Math.abs((item.first + item.second) / 2 - 50) - item.gap / 4;
  return {
    shared: insights
      .filter((item) => item.relation === 'shared')
      .sort((a, b) => lean(b) - lean(a)),
    different: insights
      .filter((item) => item.relation === 'different')
      .sort((a, b) => b.gap - a.gap),
    near: insights.filter((item) => item.relation === 'near'),
  };
}
