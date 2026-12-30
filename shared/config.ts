// Alle Werte, die das Spielgefühl bestimmen. Wer balancen will, ändert nur diese Datei
// und lässt danach `npm run balance` laufen.

export { W, H } from './maps.ts';
export const TICK = 0.05;         // Sekunden pro Rechenschritt
export const SPEEDS = [1, 2, 4];                 // wählbares Tempo während der Welle
export const MAX_PLAYERS = 8;
export const START_LIVES = [20, 30, 40, 50, 60, 68, 76, 84];         // Leben je nach Personenzahl, alle teilen sie sich
export const START_GOLD = 100;
export const SELL_RATE = 0.75;
export const GIFT = 20;
export const FIRST_BREAK = 35;    // Sekunden Bauzeit vor Welle 1
export const BREAK = 14;          // Sekunden Bauzeit zwischen den Wellen
export const HURRY = 5;           // so viele Sekunden bleiben noch, wenn die Mehrheit bereit ist


// ---------- Völker, ihre sechs Ränge und ihr Haus ----------
export type RaceId = 0 | 1 | 2 | 3;
export type Rank = 0 | 1 | 2 | 3 | 4 | 5 | 6;
export const RANKS = ['Bauer', 'Schütze', 'Ritter', 'Eigenart', 'Magier', 'König', 'Haus'];
/** Reihenfolge je Volk: Bauer, Schütze, Ritter, Eigenart, Magier, König, Haus. Die Eigenart hat nur dieses Volk. */
export type FolkKind =
  | 'coal' | 'cannon' | 'hammer' | 'pipe' | 'ember' | 'kingF' | 'forge'
  | 'gard' | 'star' | 'root' | 'pump' | 'stag' | 'kingD' | 'inn'
  | 'fish' | 'spear' | 'bear' | 'mammoth' | 'aurora' | 'kingI' | 'lamp'
  | 'grave' | 'soul' | 'bone' | 'crypt' | 'void' | 'kingS' | 'altar';
export type UnitKind = 'wall' | FolkKind;
export interface RaceDef { name: string; info: string; trait: string; color: string; units: FolkKind[]; names: string[] }
export const RACES: RaceDef[] = [
  { name: 'Glutklan', info: 'Schmiede vom Feuerberg, breit wie hoch. Stark gegen Horden.', trait: 'Wer brennend stirbt, explodiert und steckt die Nachbarn an.', color: '#ff7a1e', units: ['coal', 'cannon', 'hammer', 'pipe', 'ember', 'kingF', 'forge'], names: ['Borka', 'Tharo', 'Ilsa', 'Grimm', 'Runa', 'Odrik', 'Hedda', 'Brand'] },
  { name: 'Dornhain', info: 'Hüter des alten Waldes. Fängt klein an und wird jede Welle grösser.', trait: 'Alle wachsen mit jeder überstandenen Welle und schlagen härter zu.',    color: '#5fd63a', units: ['gard', 'star', 'root', 'pump', 'stag', 'kingD', 'inn'], names: ['Linde', 'Erlo', 'Mira', 'Hasel', 'Farn', 'Ulmo', 'Weide', 'Dorn'] },
  { name: 'Firnvolk', info: 'Nomaden aus dem ewigen Eis. Wenige Leute, viel Kontrolle.', trait: 'Nach fünf kalten Treffern friert ein Gegner zu Eis.',                 color: '#3ac4ff', units: ['fish', 'spear', 'bear', 'mammoth', 'aurora', 'kingI', 'lamp'], names: ['Svea', 'Joki', 'Ylva', 'Arvo', 'Nuka', 'Firn', 'Sanna', 'Tuuli'] },
  { name: 'Schattenhof', info: 'Ruhelose Seelen. Aus jedem Sieg wird Nachschub.', trait: 'Jeder dritte besiegte Gegner steht als Skelett auf und läuft den anderen entgegen.',      color: '#a44bff', units: ['grave', 'soul', 'bone', 'crypt', 'void', 'kingS', 'altar'], names: ['Morra', 'Vesper', 'Knöchel', 'Asche', 'Nyx', 'Grab', 'Lethe', 'Schauer'] },
];

/** Spezialattacke. `aim` legt fest, wo die Treffer landen. */
export interface UltDef {
  name: string; info: string; from: number;      // from: ab dieser Stufe
  aim: 'target' | 'path' | 'scatter' | 'all';    // dichteste Gruppe, den Weg entlang, verstreut, überall
  hits: number; every: number; delay: number;    // Anzahl Treffer, Abstand und Vorlauf in Sekunden
  radius: number; dmg: number; stun: number; slow: number; slowTime: number; burn: number;
}
/** Verstärkung für alle im Umkreis, auch für die Leute der Mitspieler. */
export interface Aura { dmg: number; haste: number; reach: number; charge: number }
export interface UnitDef {
  name: string; race: RaceId | -1; rank: Rank | -1; cost: number; dmg: number; cd: number; range: number;
  air: boolean; ground: boolean; splash: number; chain: number;
  slow: number; slowTime: number; burn: number;  // burn: Schaden pro Sekunde, 3 Sekunden lang
  pierce: number; execute: number; airBonus: number; // ignorierte Rüstung; Zuschlag unter 40 % Leben; Zuschlag gegen Fliegende
  cone: number; nova: boolean; summon: boolean;     // Flammenkegel (halber Winkel), Stampfer um sich herum, Beschwörer
  aura?: Aura;                                     // Häuser: was die Nachbarn davon haben, auf Stufe 1
  harvest: number;                                 // Gold pro überstandene Welle
  flight: number; info: string; ult: UltDef;
}
const NO_ULT: UltDef = { name: '', info: '', from: 99, aim: 'target', hits: 0, every: 0, delay: 0, radius: 0, dmg: 0, stun: 0, slow: 0, slowTime: 0, burn: 0 };
const PLAIN = { cone: 0, nova: false, summon: false, harvest: 0 };
// Grundwerte je Rang. Jedes Volk weicht in ein, zwei Punkten davon ab.
const BASE: Omit<UnitDef, 'name' | 'race' | 'info' | 'ult'>[] = [
  { rank: 0, cost: 10,  dmg: 7,   cd: 0.95, range: 2.2, air: false, ground: true, splash: 0,   chain: 0, slow: 0, slowTime: 0, burn: 0, pierce: 0,   execute: 0, airBonus: 0,   ...PLAIN, flight: 0.3 },
  { rank: 1, cost: 30,  dmg: 11,  cd: 0.75, range: 3.1, air: true,  ground: true, splash: 0,   chain: 0, slow: 0, slowTime: 0, burn: 0, pierce: 0,   execute: 0, airBonus: 1.0, ...PLAIN, flight: 0.16 },
  { rank: 2, cost: 75,  dmg: 31,  cd: 1.5,  range: 1.9, air: false, ground: true, splash: 1.2, chain: 0, slow: 0, slowTime: 0, burn: 0, pierce: 0.5, execute: 0, airBonus: 0,   ...PLAIN, flight: 0.1 },
  { rank: 3, cost: 100,  dmg: 40,  cd: 2.5,  range: 4.0, air: false, ground: true, splash: 1.3, chain: 0, slow: 0, slowTime: 0, burn: 0, pierce: 0.6, execute: 0, airBonus: 0,   ...PLAIN, flight: 0.65 },
  { rank: 4, cost: 140,  dmg: 18,  cd: 1.2,  range: 2.9, air: true,  ground: true, splash: 0,   chain: 0, slow: 0, slowTime: 0, burn: 0, pierce: 0.3, execute: 0, airBonus: 0,   ...PLAIN, flight: 0.1 },
  { rank: 5, cost: 450, dmg: 120, cd: 1.25, range: 3.6, air: true,  ground: true, splash: 1.3, chain: 0, slow: 0, slowTime: 0, burn: 0, pierce: 0.8, execute: 0, airBonus: 0,   ...PLAIN, flight: 0.12 },
  { rank: 6, cost: 70,  dmg: 0,   cd: 1,    range: 1.6, air: false, ground: false, splash: 0,  chain: 0, slow: 0, slowTime: 0, burn: 0, pierce: 0,   execute: 0, airBonus: 0,   ...PLAIN, flight: 0 },
];
type Extra = Partial<Omit<UnitDef, 'ult'>> & { ult?: Partial<UltDef> & Pick<UltDef, 'name' | 'info' | 'aim' | 'hits' | 'dmg' | 'radius'> };
/** Schlagkraft je Rang: Bauern füllen Lücken, Ritter, Geräte, Magier und Könige sind ihr Geld mehr als wert. */
const PUNCH = [0.72, 1, 1.7, 1.8, 3.4, 1.8, 1];
const folk = (race: RaceId, rank: Rank, name: string, info: string, x: Extra = {}): UnitDef => {
  const { ult, ...rest } = x, d = { ...BASE[rank], ...rest }, k = PUNCH[rank]; return { ...d, dmg: Math.round(d.dmg * k * 2) / 2, burn: Math.round(d.burn * k * 2) / 2, name, race, rank, info, ult: ult ? { ...NO_ULT, from: rank === 5 ? 1 : 3, every: 0.12, delay: 0.55, ...ult } : NO_ULT };
};
export const UNITS: Record<UnitKind, UnitDef> = {
  wall: { ...BASE[0], name: 'Palisade', race: -1, rank: -1, cost: 3, dmg: 0, range: 0, ground: false, info: 'Lenkt den Weg um. Du kannst später jemanden daraufstellen.', ult: NO_ULT },
  // Glutklan
  coal:   folk(0, 0, 'Köhler', 'Wirft glühende Kohlen aus dem Eimer.', { burn: 1.5 }),
  cannon: folk(0, 1, 'Kanonierin', 'Holt mit der Schulterkanone vor allem Fliegende vom Himmel.', { dmg: 14, cd: 0.95, splash: 0.6 }),
  hammer: folk(0, 2, 'Hammerritter', 'Schlägt auf den Boden und trifft ganze Gruppen.', { dmg: 36, cd: 1.6, burn: 2,
    ult: { name: 'Meteorregen', info: 'Glühende Felsen stürzen vom Himmel.', aim: 'scatter', hits: 12, every: 0.16, delay: 0.8, radius: 1.2, dmg: 22 } }),
  pipe:   folk(0, 3, 'Flammenrohr', 'Zwei Schmiede pumpen am Blasebalg, vorne kommt Feuer heraus. Trifft alles im Kegel.', { cost: 105, dmg: 8, cd: 0.4, range: 2.4, splash: 0, cone: 0.5, burn: 7, pierce: 0.4, flight: 0.1 }),
  ember:  folk(0, 4, 'Glutmagierin', 'Setzt Gegner in Brand. Rüstung hilft nicht gegen Feuer.', { dmg: 16, splash: 1.0, burn: 12, flight: 0.3,
    ult: { name: 'Vulkan', info: 'Unter den Gegnern bricht ein Vulkan aus.', aim: 'target', hits: 9, every: 0.28, delay: 0.6, radius: 1.7, dmg: 17, burn: 13 } }),
  kingF:  folk(0, 5, 'Vulkankönig', 'Sein Flammenschwert spaltet den Boden. Wer neben ihm steht, kämpft schneller.', { burn: 24,
    ult: { name: 'Drachenfeuer', info: 'Ein Feuerdrache fliegt den Weg entlang und verbrennt alles unter sich.', aim: 'path', hits: 14, every: 0.11, delay: 0.8, radius: 1.4, dmg: 88, burn: 36 } }),
  forge: folk(0, 6, 'Schmiede', 'Wer daneben steht, bekommt scharfe Waffen und schlägt härter zu.', { aura: { dmg: 0.22, haste: 0, reach: 0, charge: 0 } }),
  // Dornhain
  gard:   folk(1, 0, 'Rübenbäuerin', 'Wirft Rüben und verkauft nach jeder Welle ihre Ernte.', { range: 2.5, dmg: 6, harvest: 3 }),
  star:   folk(1, 1, 'Sternschützin', 'Schiesst schnell und weit, am liebsten auf Fliegende.', { dmg: 8.5, cd: 0.6, range: 3.5 }),
  root:   folk(1, 2, 'Eichenritter', 'Schlägt mit Baumarmen zu und bremst.', { dmg: 29, slow: 0.3, slowTime: 1.2,
    ult: { name: 'Dornenwald', info: 'Riesige Dornen brechen aus dem Weg und halten Gegner fest.', aim: 'path', hits: 9, every: 0.09, radius: 1.1, dmg: 24, stun: 1.6 } }),
  pump:   folk(1, 3, 'Kürbisschleuder', 'Zwei Wichtel verschiessen Kürbisse, quer übers halbe Feld. Das einzige Katapult im Spiel.', { splash: 1.6, dmg: 37, range: 4.4 }),
  stag:   folk(1, 4, 'Hirschruferin', 'Ihr Lichtgeist springt auf vier Gegner über.', { dmg: 24, chain: 4,
    ult: { name: 'Sternenregen', info: 'Lichtpfeile prasseln auf alle Gegner in der Nähe.', aim: 'scatter', hits: 26, every: 0.06, delay: 0.6, radius: 0.7, dmg: 20 } }),
  kingD:  folk(1, 5, 'Hirschkönig', 'Wurzeln brechen auf, wohin er zeigt. Wer neben ihm steht, kämpft schneller.', { range: 4.0, slow: 0.3, slowTime: 1.5,
    ult: { name: 'Geisterherde', info: 'Eine Herde Geisterhirsche rast den Weg entlang.', aim: 'path', hits: 18, every: 0.08, delay: 0.8, radius: 1.3, dmg: 72, stun: 0.25 } }),
  inn: folk(1, 6, 'Wirtshaus', 'Satte Leute arbeiten schneller. Gilt für alle, die nahe genug zum Riechen stehen.', { aura: { dmg: 0, haste: 0.22, reach: 0, charge: 0 } }),
  // Firnvolk
  fish:   folk(2, 0, 'Eisfischer', 'Wirft gefrorene Fische. Die Getroffenen rutschen langsamer weiter.', { dmg: 8, slow: 0.15, slowTime: 1.2 }),
  spear:  folk(2, 1, 'Eisspeerin', 'Ihre Speere durchbohren Rüstung und holen Fliegende herunter.', { dmg: 24, cd: 1.05, pierce: 0.6, slow: 0.15, slowTime: 1.2 }),
  bear:   folk(2, 2, 'Bärenritter', 'Sein Prankenhieb trifft und bremst Gruppen.', { dmg: 32, cd: 1.4, slow: 0.3, slowTime: 1.4,
    ult: { name: 'Lawine', info: 'Eine Lawine rollt über den Weg.', aim: 'path', hits: 12, every: 0.11, delay: 0.6, radius: 1.4, dmg: 17, slow: 0.6, slowTime: 3 } }),
  mammoth: folk(2, 3, 'Mammutreiter', 'Das Mammut stampft und wirft alle um sich herum aus dem Tritt. Der Reiter hält sich fest.', { cost: 120, dmg: 42, cd: 2.0, range: 2.2, splash: 0, nova: true, slow: 0.4, slowTime: 1.6, flight: 0.1 }),
  aurora: folk(2, 4, 'Nordlichtschamanin', 'Bremst grosse Gruppen stark.', { dmg: 20, splash: 1.6, slow: 0.45, slowTime: 2.2, flight: 0.25,
    ult: { name: 'Himmelslanze', info: 'Eine turmhohe Lanze aus Eis schlägt ein.', aim: 'target', hits: 1, delay: 0.9, radius: 1.8, dmg: 140, stun: 1.4 } }),
  kingI:  folk(2, 5, 'Eiskönig', 'Unter seinem Dreizack gefriert der Boden. Wer neben ihm steht, kämpft schneller.', { slow: 0.4, slowTime: 2,
    ult: { name: 'Weisser Sturm', info: 'Nordlichter leuchten auf und alle Gegner weitherum erstarren.', aim: 'all', hits: 5, every: 0.4, delay: 0.8, radius: 0, dmg: 56, stun: 0.5, slow: 0.5, slowTime: 3 } }),
  lamp: folk(2, 6, 'Nordlaterne', 'In ihrem Licht treffen alle weiter und ein wenig härter.', { aura: { dmg: 0.08, haste: 0, reach: 0.45, charge: 0 } }),
  // Schattenhof
  grave:  folk(3, 0, 'Totengräber', 'Wirft, was auf dem Friedhof herumliegt.', { dmg: 10, cd: 1.1, execute: 0.4 }),
  soul:   folk(3, 1, 'Seelenjägerin', 'Ihre Sensenklingen treffen Fliegende und Geschwächte viel härter.', { dmg: 17, cd: 1.05, execute: 0.6 }),
  bone:   folk(3, 2, 'Knochenritter', 'Zerschmettert Rüstungen und trifft Gruppen.', { dmg: 42, cd: 1.75, pierce: 0.8,
    ult: { name: 'Totenhand', info: 'Eine Knochenhand bricht aus der Erde und zerdrückt Gegner.', aim: 'target', hits: 1, delay: 0.9, radius: 1.7, dmg: 150, stun: 1.7 } }),
  crypt:  folk(3, 3, 'Beinhaus', 'Alle paar Sekunden geht die Tür auf und ein Skelett läuft den Gegnern entgegen.', { cost: 110, dmg: 50, cd: 3.4, range: 0.1, splash: 0, summon: true, flight: 0.1 }),
  void:   folk(3, 4, 'Leerenweberin', 'Ihr Seelenstrahl springt auf drei Gegner über.', { dmg: 31, chain: 3, execute: 0.4,
    ult: { name: 'Seelensense', info: 'Eine riesige Sense mäht dreimal durch die Gegner.', aim: 'target', hits: 3, every: 0.32, delay: 0.6, radius: 2.1, dmg: 50 } }),
  kingS:  folk(3, 5, 'Schattenkönig', 'Seine Geisterhände greifen aus dem Nichts. Wer neben ihm steht, kämpft schneller.', { execute: 0.5,
    ult: { name: 'Schwarzes Loch', info: 'Ein Schwarzes Loch hält alles fest, was ihm zu nahe kommt.', aim: 'target', hits: 9, every: 0.2, delay: 0.6, radius: 1.9, dmg: 68, stun: 0.3 } }),
  altar: folk(3, 6, 'Seelenaltar', 'Wer daneben steht, lädt die Spezialattacke viel schneller auf und schlägt etwas härter zu.', { aura: { dmg: 0.12, haste: 0, reach: 0, charge: 0.7 } }),
};
export const UNIT_KINDS: UnitKind[] = ['wall', ...RACES.flatMap(r => r.units)];
// Was nur ein Volk kann
export const BLAST = { radius: 1.15, share: 0.22, weak: 0.4 };   // Glutklan: Anteil der Lebenspunkte als Explosionsschaden. weak: Bauern zünden schwächer
export const GROWTH = { step: 0.04, max: 10 };               // Dornhain: Zuwachs pro überstandene Welle
export const FREEZE = { hits: 5, time: 1.4 };                // Firnvolk: Treffer bis zum Einfrieren
export const RISE = { every: 3, share: 0.5, speed: 1.9, cap: 24, hits: [2, 3, 4] };  // Schattenhof: Skelette
export const KING_CAP = 1;         // Könige pro Person
export const KING_AURA = { range: 2.3, haste: 0.25 };   // Wer so nah bei einem König steht, greift so viel schneller an
/** So viel langsamer geht es durch den Sumpf. */
export const MUD = 0.35;
/** So weit wirft ein Ritter kleine Gegner zurück, in Feldern. */
export const SHOVE = 0.45;
/** Wer auf einem Felsvorsprung steht, sieht weiter und trifft von oben härter. */
export const HIGH = { reach: 1, dmg: 0.25 };
export const UP_AURA = [1, 1.6, 2.3];                    // Häuser: Wirkung je Stufe
export const ULT_TIME = 16;        // Sekunden im Kampf, bis die Spezialattacke bereit ist
export const ULT_WAIT = 5;         // danach löst sie nach so vielen Sekunden selbst aus
export const BURN_TIME = 3;
export const MAX_LEVEL = 3;
/** Ausbau: Kosten als Vielfaches des Grundpreises, Schaden als Vielfaches der Stufe 1. */
export const UP_COST = [0, 1.1, 2.3];
export const UP_DMG = [1, 2.1, 4.5];
export const UP_RANGE = [0, 0.2, 0.45];

export type CreepKind = 'kobold' | 'imp' | 'wolf' | 'troll' | 'harpy' | 'ogre' | 'king';
export interface CreepDef { name: string; hp: number; speed: number; armor: number; fly: boolean; gold: number; lives: number; r: number }
export const CREEP_KINDS: CreepKind[] = ['kobold', 'imp', 'wolf', 'troll', 'harpy', 'ogre', 'king'];
export const CREEPS: Record<CreepKind, CreepDef> = {
  kobold: { name: 'Kobold',    hp: 32,  speed: 1.7, armor: 0, fly: false, gold: 4,  lives: 1,  r: 0.30 },
  imp:    { name: 'Wichtel',   hp: 12,  speed: 1.9,  armor: 0, fly: false, gold: 2,  lives: 1,  r: 0.22 },
  wolf:   { name: 'Wolf',      hp: 26,  speed: 2.99,  armor: 0, fly: false, gold: 4,  lives: 1,  r: 0.30 },
  troll:  { name: 'Troll',     hp: 95, speed: 1.16, armor: 3, fly: false, gold: 9,  lives: 2,  r: 0.40 },
  harpy:  { name: 'Harpyie',   hp: 23,  speed: 1.7, armor: 0, fly: true,  gold: 5,  lives: 1,  r: 0.32 },
  ogre:   { name: 'Oger',      hp: 540, speed: 1.02, armor: 3, fly: false, gold: 60, lives: 7, r: 0.55 },
  king:   { name: 'Moorkönig', hp: 820, speed: 0.95, armor: 4, fly: false, gold: 0,  lives: 20, r: 0.62 },
};

export interface Group { kind: CreepKind; n: number; gap: number; delay?: number }
export const WAVES: { title: string; groups: Group[] }[] = [
  { title: 'Kobolde',             groups: [{ kind: 'kobold', n: 8, gap: 0.74 }] },
  { title: 'Wichtelschwarm',      groups: [{ kind: 'imp', n: 16, gap: 0.33 }] },
  { title: 'Wölfe',               groups: [{ kind: 'wolf', n: 10, gap: 0.59 }] },
  { title: 'Harpyien',            groups: [{ kind: 'harpy', n: 9, gap: 0.67 }] },
  { title: 'Trolle',              groups: [{ kind: 'troll', n: 5, gap: 1.33 }] },
  { title: 'Grosser Schwarm',     groups: [{ kind: 'imp', n: 38, gap: 0.21 }] },
  { title: 'Kobolde und Trolle',  groups: [{ kind: 'kobold', n: 18, gap: 0.37 }, { kind: 'troll', n: 4, gap: 1.18, delay: 3 }] },
  { title: 'Wolfsrudel',          groups: [{ kind: 'wolf', n: 27, gap: 0.28 }] },
  { title: 'Harpyiensturm',       groups: [{ kind: 'harpy', n: 18, gap: 0.41 }] },
  { title: 'Oger',                groups: [{ kind: 'ogre', n: 1, gap: 0.74 }, { kind: 'kobold', n: 20, gap: 0.33, delay: 1.5 }] },
  { title: 'Trollmarsch',         groups: [{ kind: 'troll', n: 14, gap: 0.67 }, { kind: 'imp', n: 30, gap: 0.18, delay: 3.8 }] },
  { title: 'Wichtelflut',         groups: [{ kind: 'imp', n: 110, gap: 0.09 }] },
  { title: 'Luft und Boden',      groups: [{ kind: 'harpy', n: 20, gap: 0.37 }, { kind: 'wolf', n: 40, gap: 0.18, delay: 1.5 }] },
  { title: 'Drei Oger',           groups: [{ kind: 'ogre', n: 3, gap: 3.7 }, { kind: 'kobold', n: 44, gap: 0.22, delay: 1.5 }] },
  { title: 'Der Moorkönig',       groups: [{ kind: 'king', n: 1, gap: 0.74 }, { kind: 'kobold', n: 40, gap: 0.26, delay: 2.2 }, { kind: 'imp', n: 50, gap: 0.15, delay: 6 }, { kind: 'harpy', n: 12, gap: 0.59, delay: 6 }] },
];
export const HP_GROWTH = 1.232;             // Lebenspunkte pro Welle
/** Die ersten Wellen sind zäher, als die Kurve verlangt, sonst ist der Anfang gemütlich. */
export const EARLY = [1.3, 1.3, 1.22, 1.08, 1.1, 1.05];
export const ARMOR_GROWTH = 0.45;         // Rüstung pro Welle, nur bei gerüsteten Gegnern
export const LANE_HP = [0.72, 0.75, 0.73, 0.72, 0.72, 0.73, 0.73, 0.73];         // Lebenspunkte je nach Zahl der Bahnen: hinten im gemeinsamen Feld helfen sich alle
export const TOWN_EVERY = 5;                                                     // So viele Wellen, bis in der Stadt ein weiteres Tor aufgeht
/** Gold, das die Stadt jeder Person zahlt, bevor das nächste Tor aufgeht. */
export const TOWN_PAY = (wave: number) => 40 + 14 * wave;
export const TOWN_HP = [0.44, 0.46, 0.52, 0.62, 0.68, 0.74, 0.78, 0.8];           // dasselbe für die Stadt: Dort muss man mehrere Tore hüten
export const LANE_SWARM = (n: number) => (n > 24 ? 24 + Math.round((n - 24) * 0.35) : n);   // Zu mehreren schickt jedes Tor kleinere Schwärme, dafür zähere
export const WAVE_GOLD = (wave: number) => 12 + 4 * wave;

export type Difficulty = 0 | 1 | 2;
export const DIFFICULTY = [
  { name: 'Leicht', hp: 0.8 },
  { name: 'Normal', hp: 1.12 },
  { name: 'Schwer', hp: 1.55 },
];
