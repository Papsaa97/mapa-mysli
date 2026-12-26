import personas from './intimacyPersonas.json';

/**
 * Intimita: dobrovolná část jen pro dospělé. Základ tvoří 40 výroků a 12 person
 * z aplikace Intimní hodnoty (github.com/Papsaa97/intimni-hodnoty-persona).
 *
 * Každý pól se měří zvlášť. Vedení a odevzdání, muži a ženy nebo cit a smysly
 * nejsou protiklady: člověk může mít rád obojí, nebo ani jedno.
 */
export type IntimacyScale =
  | 'drive'
  | 'calm'
  | 'brakes'
  | 'lead'
  | 'yield'
  | 'explore'
  | 'anchor'
  | 'bond'
  | 'senses'
  | 'masculine'
  | 'feminine'
  | 'voice'
  | 'body';

export type LoveSign = 'dotek' | 'slova' | 'cas' | 'pomoc' | 'pozornost';

export interface IntimacyStatement {
  type: 'statement';
  id: string;
  scale: IntimacyScale;
  reverse: boolean;
  text: string;
}

export interface IntimacyPair {
  type: 'pair';
  id: string;
  text: string;
  signs: readonly [LoveSign, LoveSign];
  options: readonly [string, string];
}

export type IntimacyItem = IntimacyStatement | IntimacyPair;

export interface IntimacyPersona {
  id: string;
  name: string;
  subtitle: string;
  description: string;
  target: Record<'drive' | 'dominance' | 'exploration' | 'affection', number>;
  priorities: string[];
  challenges: { risk: string; solution: string }[];
}

export const INTIMACY_PERSONAS: readonly IntimacyPersona[] = personas;

function item(
  id: string,
  scale: IntimacyScale,
  reverse: boolean,
  text: string,
): IntimacyStatement {
  return { type: 'statement', id, scale, reverse, text };
}

const STATEMENTS: readonly IntimacyStatement[] = [
  item('q01', 'drive', false, 'Během běžného dne mě často a spontánně provázejí živé erotické představy.'),
  item('q02', 'senses', false, 'Čistou tělesnou chemii a smyslovou rozkoš si dokážu naplno vychutnat samu o sobě.'),
  item('q04', 'yield', false, 'Při intimitě se s důvěrou nechávám vést a přenechávám hlavní iniciativu druhému člověku.'),
  item('n1', 'voice', false, 'Dokážu bez ostychu říct, co se mi líbí.'),
  item('q05', 'explore', false, 'V intimním životě mě nadšeně láká zkoušet nové postupy, prostředí a svěží nápady.'),
  item('q06', 'bond', false, 'Hluboká vzájemná důvěra a citové bezpečí tvoří hlavní základ mého intimního otevření.'),
  item('q07', 'anchor', false, 'V intimitě dávám přednost osvědčeným způsobům blízkosti, u kterých dobře znám svůj prožitek.'),
  item('n2', 'brakes', false, 'Stres z práce mi chuť na blízkost spolehlivě vezme.'),
  item('q08', 'calm', false, 'V intimitě mi vyhovuje pozvolné naladění a klidné tempo, při kterém touha pomalu zraje.'),
  item('q09', 'lead', false, 'V intimních chvílích přirozeně přebírám iniciativu a udávám společné tempo.'),
  item('q11', 'anchor', false, 'Známé společné rituály a stálost doteků mi v milování přinášejí hluboký klid i radost.'),
  item('n3', 'body', false, 'Ve svém těle se před druhým cítím dobře.'),
  item('q13', 'bond', false, 'Skutečné naplnění v intimitě prožívám především tam, kde cítím upřímnou lásku a silné citové pouto.'),
  item('q14', 'brakes', false, 'K probuzení mé intimní touhy je pro mě zásadní odpočinutá mysl a úplný klid od starostí.'),
  item('q15', 'lead', false, 'Přináší mi potěšení aktivně vést druhého člověka a navrhovat směr našeho sblížení.'),
  item('n4', 'voice', true, 'Když mi něco nesedí, většinou to spolknu, ať nepokazím chvíli.'),
  item('q17', 'drive', false, 'Při lehkém flirtu či pohledu na přitažlivého člověka ve mně rychle vzplane vzrušení.'),
  item('q18', 'yield', false, 'Když druhý člověk sebejistě určuje tempo, dokážu se naplno uvolnit a oddat prožitku.'),
  item('q19', 'senses', false, 'Spontánní fyzická jiskra a přitažlivost přítomného okamžiku pro mě představují silný zdroj rozkoše.'),
  item('n5', 'brakes', true, 'I po náročném dni se dokážu rychle naladit.'),
  item('q20', 'explore', false, 'Hravé přenášení fantazií a proměnlivých rolí do reality mě přirozeně nabíjí energií.'),
  item('q21', 'yield', false, 'Vyhovuje mi, když partner nebo partnerka udává směr našeho sblížení a já jej následuji.'),
  item('q22', 'explore', false, 'Při jasném souhlasu s chutí objevuji originální smyslové podněty a rozšiřuji vlastní obzory.'),
  item('n6', 'body', true, 'Při blízkosti často myslím na to, jak zrovna vypadám.'),
  item('q24', 'bond', false, 'Každodenní něha, laskavost a vnímavost k mým pocitům jsou pro mě klíčem k intimnímu sblížení.'),
  item('q25', 'drive', false, 'Častá fyzická intimita mi dodává vitalitu a přirozeně patří k mému každodennímu rytmu.'),
  item('q26', 'anchor', false, 'Klasické a přirozené formy intimity mi nabízejí vše potřebné k plnému uspokojení.'),
  item('n7', 'voice', false, 'Když mi je něco nepříjemné, řeknu to hned.'),
  item('q27', 'lead', false, 'Při blízkosti mě baví držet pevné vedení a mít dění vědomě ve vlastních rukou.'),
  item('q28', 'calm', false, 'Před častou a rychlou intimitou dávám přednost pozvolným chvílím s delším odstupem.'),
  item('q30', 'senses', false, 'V intimitě oceňuji především tělesné prožitky, bezprostřední vášeň a hravou radost ze smyslů.'),
  item('n8', 'brakes', false, 'Když mezi námi visí nedořešená hádka, nemám na blízkost pomyšlení.'),
  item('q31', 'drive', false, 'Už letmý smyslný dotek či hravý náznak ve mně dokáže okamžitě zažehnout touhu.'),
  item('q32', 'yield', false, 'V blízkém kontaktu mě uvolňuje předat kontrolu druhému člověku a plně vnímat vlastní tělo.'),
  item('q33', 'bond', false, 'Milování vnímám především jako projev oddanosti a sounáležitosti v dlouhodobém partnerském vztahu.'),
  item('n9', 'body', false, 'Umím přijmout kompliment na to, jak vypadám.'),
  item('q34', 'explore', false, 'Rozmanitost a tvůrčí změna v intimitě pro mě představují silný zdroj vzrušení.'),
  item('q36', 'senses', false, 'Když mezi námi přeskočí jasná jiskra, s lehkostí se otevírám fyzické blízkosti už na začátku poznávání.'),
  item('q38', 'anchor', false, 'Když vím, co mě v blízkosti čeká, cítím větší jistotu a hlouběji si chvíle užívám.'),
  item('n10', 'voice', true, 'O svých přáních mluvím nanejvýš v náznacích.'),
  item('q39', 'lead', false, 'Silně mě vzrušuje určovat další krok a sledovat, jak se protějšek s důvěrou uvolňuje.'),
  item('q40', 'brakes', false, 'Tiché soukromí a chráněné prostředí v plném klidu jsou pro mou chuť k blízkosti klíčové.'),
  item('n11', 'brakes', true, 'Nepořádek nebo rušivé zvuky kolem mi při blízkosti nevadí.'),
  item('n12', 'body', true, 'Radši mám tmu, aby na mě nebylo vidět.'),
];

const ATTRACTION: readonly IntimacyStatement[] = [
  item('q03', 'masculine', false, 'V intimní přitažlivosti mě výrazně láká mužná energie a zemitá síla druhého člověka.'),
  item('q10', 'feminine', false, 'Při prvním jiskření mě okamžitě oslovuje ženská energie a přirozená smyslná ladnost.'),
  item('q12', 'masculine', false, 'Pevná fyzická opora a stabilní mužný postoj v blízkosti výrazně umocňují mou touhu.'),
  item('q16', 'feminine', false, 'Jemné rysy, měkký hlas a půvabné ženské vyzařování ve mně probouzejí touhu.'),
  item('q23', 'feminine', false, 'V blízkém kontaktu mě okouzluje hebkost, lehkost pohybu a něžný ženský šarm.'),
  item('q29', 'masculine', false, 'Smyslově mě oslovuje hlubší hlas, výrazné rysy a přímočará mužná jiskra.'),
  item('q35', 'feminine', false, 'Na druhém člověku mě silně přitahuje hravá elegance a hřejivé ženské kouzlo.'),
  item('q37', 'masculine', false, 'U protějšku mě přitahuje lehce drsný šarm a sebejisté mužské vyzařování.'),
];

const SIGN_TEXTS: Readonly<Record<LoveSign, readonly string[]>> = {
  dotek: ['Obejme mě, když přijdu domů', 'Vezme mě za ruku na ulici', 'Pohladí mě jen tak mimochodem', 'Usne těsně vedle mě'],
  slova: ['Řekne mi, čeho si na mně váží', 'Pochválí mě před ostatními', 'Napíše mi uprostřed dne, že na mě myslí', 'Řekne nahlas, že mě miluje'],
  cas: ['Vypne telefon a je jen se mnou', 'Jde se mnou i na to, co baví hlavně mě', 'Naplánuje nám společný den', 'Povídá si se mnou dlouho do noci'],
  pomoc: ['Udělá za mě věc, na kterou nemám sílu', 'Postará se, když je mi zle', 'Vyřeší, co mě už týden trápí', 'Uvaří, když přijdu pozdě'],
  pozornost: ['Donese mi drobnost, protože si na mě vzpomene', 'Pamatuje si, co mi kdy udělalo radost', 'Vybere dárek, který mě přesně vystihuje', 'Překvapí mě bez důvodu'],
};

const SIGN_PAIRS: readonly (readonly [LoveSign, LoveSign])[] = [
  ['dotek', 'slova'],
  ['cas', 'pomoc'],
  ['pozornost', 'dotek'],
  ['slova', 'cas'],
  ['pomoc', 'pozornost'],
  ['dotek', 'cas'],
  ['slova', 'pomoc'],
  ['cas', 'pozornost'],
  ['pomoc', 'dotek'],
  ['pozornost', 'slova'],
];

const PAIRS: readonly IntimacyPair[] = (() => {
  const used: Record<LoveSign, number> = { dotek: 0, slova: 0, cas: 0, pomoc: 0, pozornost: 0 };
  return SIGN_PAIRS.map((signs, index) => {
    const [first, second] = signs.map((sign) => SIGN_TEXTS[sign][used[sign]++]);
    return {
      type: 'pair' as const,
      id: `d${index + 1}`,
      text: 'Z čeho víc poznáte, že na vás druhému záleží?',
      signs,
      options: [first, second] as const,
    };
  });
})();

export const INTIMACY_STAGES: readonly {
  title: string;
  intro: string;
  items: readonly IntimacyItem[];
}[] = [
  {
    title: 'Co vám dělá dobře',
    intro:
      'Pokud zrovna s nikým nejste, odpovídejte podle toho, co by vám bylo příjemné. Každou otázku můžete přeskočit.',
    items: STATEMENTS,
  },
  { title: 'Jak poznáte lásku', intro: 'Vždy jen jedno ze dvou.', items: PAIRS },
  {
    title: 'Kdo vás přitahuje',
    intro:
      'Přitažlivost k mužům a k ženám se měří zvlášť. Může platit obojí, jedno i nic. Celou část můžete přeskočit.',
    items: ATTRACTION,
  },
];

export const INTIMACY_ITEMS: readonly IntimacyItem[] = INTIMACY_STAGES.flatMap(
  (stage) => stage.items,
);
export const INTIMACY_MINUTES = 9;
