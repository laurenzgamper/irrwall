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
export const EARLY_GOLD = 4;      // für je so viele gesparte Sekunden gibt es 1 Gold, wenn alle bereit sind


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
  { name: 'Glutklan', info: 'Breite Schmiede vom Feuerberg. Sie zünden ganze Gruppen auf einmal an.', trait: 'Brennende Gegner verlieren Rüstung. Wer brennend stirbt, explodiert und steckt die Gegner daneben an.', color: '#ff7a1e', units: ['coal', 'cannon', 'hammer', 'pipe', 'ember', 'kingF', 'forge'], names: ['Borka', 'Tharo', 'Ilsa', 'Grimm', 'Runa', 'Odrik', 'Hedda', 'Brand'] },
  { name: 'Dornhain', info: 'Bäume, Pilze und Tiere aus dem alten Wald. Sie fangen schwach an und werden mit jeder Welle stärker.', trait: 'Alle wachsen nach jeder überstandenen Welle. Ihre Treffer springen auf den nächsten Gegner über.', color: '#5fd63a', units: ['gard', 'star', 'root', 'pump', 'stag', 'kingD', 'inn'], names: ['Linde', 'Erlo', 'Mira', 'Hasel', 'Farn', 'Ulmo', 'Weide', 'Dorn'] },
  { name: 'Firnvolk', info: 'Jäger und Fischer aus dem Eis. Sie kosten mehr, dafür brauchst du weniger von ihnen.', trait: 'Ihre Angriffe treffen alle Gegner in einer Reihe und bremsen sie. Nach fünf Treffern friert ein Gegner ein.', color: '#3ac4ff', units: ['fish', 'spear', 'bear', 'mammoth', 'aurora', 'kingI', 'lamp'], names: ['Svea', 'Joki', 'Ylva', 'Arvo', 'Nuka', 'Firn', 'Sanna', 'Tuuli'] },
  { name: 'Schattenhof', info: 'Tote, die keine Ruhe finden. Sie greifen einzelne Gegner an, und zwar hart.', trait: 'Jeder dritte Gegner, den sie töten, steht als Skelett auf und kämpft für dich. Unter 40 % Leben nehmen Gegner die Hälfte mehr Schaden.', color: '#a44bff', units: ['grave', 'soul', 'bone', 'crypt', 'void', 'kingS', 'altar'], names: ['Morra', 'Vesper', 'Knöchel', 'Asche', 'Nyx', 'Grab', 'Lethe', 'Schauer'] },
];

/** Spezialattacke. `aim` legt fest, wo die Treffer landen. */
export interface UltDef {
  name: string; info: string; from: number;      // from: ab dieser Stufe
  aim: 'target' | 'path' | 'scatter' | 'all';    // dichteste Gruppe, den Weg entlang, verstreut, überall
  hits: number; every: number; delay: number;    // Anzahl Treffer, Abstand und Vorlauf in Sekunden
  radius: number; dmg: number; stun: number; slow: number; slowTime: number; burn: number;
}
/** Was gerade auf eine Figur wirkt: Felsvorsprung, Häuser und Könige, auch die der Mitspieler. */
export interface Aura { dmg: number; reach: number; charge: number; frost: number; hop: number; grow: number; full: number }
type PerLevel = [number, number, number];
/** Was jemand um sich herum bewirkt, je Stufe ein Wert. */
export interface Help {
  reach?: PerLevel;      // Nachbarn treffen so viele Felder weiter
  charge?: PerLevel;     // laden ihre Spezialattacke um diesen Anteil schneller
  frost?: PerLevel;      // frieren Gegner schon nach so vielen Treffern ein
  hop?: PerLevel;        // ihre Treffer springen so viele Gegner weiter
  grow?: PerLevel; full?: PerLevel;   // wachsen so viel schneller, höchstens bis zu diesem Anteil
  melt?: PerLevel;       // Brennende verlieren diesen Anteil ihrer Rüstung
  heat?: PerLevel;       // jede Explosion macht die Leute des Volks um diesen Anteil schneller
  blast?: PerLevel;      // Explosionen reichen so viel Mal weiter
  rise?: PerLevel;       // jeder wievielte Tote aufsteht
  bones?: PerLevel;      // so viele Schläge mehr haben Skelette, die hier aufstehen
}
/** Was Stufe 3 Neues bringt. Wer nichts davon hat, lernt eine Spezialattacke. */
export type Top = 'coals' | 'airfire' | 'steady' | 'trail' | 'giant' | 'twin' | 'burst' | 'again' | 'skid' | 'back' | 'quake' | 'ridge' | 'cut' | 'wake';
export interface UnitDef {
  name: string; race: RaceId | -1; rank: Rank | -1; cost: number; dmg: number; cd: number; range: number;
  air: boolean; ground: boolean; pierce: number; airBonus: number;       // pierce: ignorierte Rüstung; airBonus: Zuschlag gegen Fliegende
  splash: number; cone: number; nova: boolean; spread: boolean;           // Fläche, Flammenkegel (halber Winkel), Stampfer um sich herum; spread: trägt das Feuer des Getroffenen weiter
  chain: number; fall: number; bump: number; near: number;               // springt über so viele Gegner und behält je Sprung diesen Anteil; bump: Aufschlag trifft so weit daneben halb; near: was näher steht, trifft sie nicht
  line: number; broad: number;                                           // durchbohrt alle bis so viele Felder hinter der Reichweite; halbe Breite dieser Linie
  slow: number; slowTime: number; frost: number; burn: number;            // frost: Treffer bis zum Einfrieren; burn: Schaden pro Sekunde, 3 Sekunden lang
  execute: number; curse: number; pick: 'front' | 'strong' | 'fresh';     // Zuschlag unter 40 % Leben; Sekunden Fluch; wen sie zuerst nimmt: den Vordersten, den Stärksten, wer noch nicht verflucht ist
  summon: boolean; harvest: number; root: number;                        // Beschwörer; Gold nach der ersten Welle; so viel schneller wächst er
  wider: number; ups: [string, string]; top?: Top;                       // grössere Fläche ab Stufe 2; was Stufe 2 und 3 bringen
  help?: Help; flight: number; info: string; ult: UltDef;
}
const NO_ULT: UltDef = { name: '', info: '', from: 99, aim: 'target', hits: 0, every: 0, delay: 0, radius: 0, dmg: 0, stun: 0, slow: 0, slowTime: 0, burn: 0 };
const PLAIN = { airBonus: 0, splash: 0, cone: 0, nova: false, spread: false, chain: 0, fall: 0.75, bump: 0, near: 0, line: 0, broad: 0.45, slow: 0, slowTime: 0, frost: 0, burn: 0, execute: 0, curse: 0, pick: 'front' as const, summon: false, harvest: 0, root: 1, wider: 1, ups: ['Reicht weiter und macht mehr Schaden.', 'Macht nochmals mehr Schaden.'] as [string, string] };
// Was ein Rang bei allen Völkern gemeinsam hat. Preis, Schaden, Tempo und Reichweite hat jede Figur für sich.
const BASE = [
  { air: false, ground: true,  pierce: 0,   flight: 0.3 },     // Bauer
  { air: true,  ground: true,  pierce: 0,   flight: 0.16, airBonus: 1 },
  { air: false, ground: true,  pierce: 0.5, flight: 0.1 },
  { air: false, ground: true,  pierce: 0.6, flight: 0.65 },
  { air: true,  ground: true,  pierce: 0.3, flight: 0.1 },
  { air: true,  ground: true,  pierce: 0.8, flight: 0.12 },
  { air: false, ground: false, pierce: 0,   flight: 0, dmg: 0, cd: 1 },      // Haus
];
type Extra = Partial<Omit<UnitDef, 'ult'>> & { ult?: Partial<UltDef> & Pick<UltDef, 'name' | 'info' | 'aim' | 'hits' | 'dmg' | 'radius'> };
const folk = (race: RaceId, rank: Rank, name: string, info: string, cost: number, dmg: number, cd: number, range: number, x: Extra = {}): UnitDef => {
  const { ult, ...rest } = x; return { ...PLAIN, ...BASE[rank], name, info, race, rank, cost, dmg, cd, range, ...rest, ult: ult ? { ...NO_ULT, from: rank === 5 ? 1 : 3, every: 0.12, delay: 0.55, ...ult } : NO_ULT };
};
const house = (race: RaceId, name: string, info: string, cost: number, range: number, x: Extra) => folk(race, 6, name, info, cost, 0, 1, range, x);
const MORE = 'Reicht weiter und macht mehr Schaden.', FURTHER = 'Reicht weiter und trifft einen Gegner mehr.';
export const UNITS: Record<UnitKind, UnitDef> = {
  wall: { ...PLAIN, ...BASE[0], name: 'Palisade', race: -1, rank: -1, cost: 3, dmg: 0, cd: 1, range: 0, ground: false, info: 'Lenkt den Weg um. Du kannst später eine Figur daraufstellen.', ult: NO_ULT },
  // Glutklan: kurz, schnell, in der Fläche. Alles dreht sich ums Feuer.
  coal:   folk(0, 0, 'Köhler', 'Wirft glühende Kohlen. Getroffene brennen, verlieren Rüstung und explodieren, wenn sie dabei sterben.', 50, 15, 0.6, 2.0, { burn: 9, top: 'coals', ups: ['Reicht weiter, und das Feuer macht mehr Schaden.', 'Die Kohle bleibt liegen und zündet die nächsten zwei Gegner an.'] }),
  cannon: folk(0, 1, 'Kanonierin', 'Schiesst Funken auf kleine Gruppen. Fliegende nehmen doppelten Schaden.', 100, 28, 0.5, 2.7, { splash: 0.6, burn: 10, wider: 1.5, top: 'airfire', ups: ['Reicht weiter und trifft eine grössere Fläche.', 'Brennende Harpyien explodieren und stecken andere Fliegende an.'] }),
  hammer: folk(0, 2, 'Hammerritter', 'Schlägt auf den Boden und wirft kleine Gegner zurück. Wenn der Getroffene schon brennt, greift sein Feuer auf alle daneben über.', 200, 170, 0.9, 1.8, { splash: 1.2, burn: 18, spread: true, wider: 1.25, ups: ['Reicht weiter und trifft eine grössere Fläche.', 'Lernt den Meteorregen.'],
    ult: { name: 'Meteorregen', info: 'Glühende Felsen fallen auf die Gegner in der Nähe.', aim: 'scatter', hits: 12, every: 0.16, delay: 0.8, radius: 1.2, dmg: 59 } }),
  pipe:   folk(0, 3, 'Flammenrohr', 'Zwei Schmiede blasen Feuer in einem Kegel. Je länger sie blasen, desto mehr Schaden machen sie.', 300, 60, 0.3, 2.4, { cone: 0.5, burn: 50, pierce: 0.4, flight: 0.1, wider: 1.35, top: 'steady', ups: ['Reicht weiter, und der Kegel wird breiter.', 'Kühlt nicht mehr ab, solange irgendwo ein Gegner brennt.'] }),
  ember:  folk(0, 4, 'Glutmagierin', 'Setzt ganze Gruppen in Brand. In ihrer Reichweite reichen Explosionen doppelt so weit.', 450, 220, 0.77, 2.5, { splash: 1.0, burn: 180, flight: 0.3, help: { blast: [2, 2, 2] }, ups: ['Reicht weiter, und das Feuer macht mehr Schaden.', 'Lernt den Vulkan.'],
    ult: { name: 'Vulkan', info: 'Unter der dichtesten Gruppe bricht ein Vulkan aus.', aim: 'target', hits: 9, every: 0.28, delay: 0.6, radius: 1.7, dmg: 55, burn: 42 } }),
  kingF:  folk(0, 5, 'Vulkankönig', 'Sein Flammenschwert trifft eine grosse Fläche. Nach jeder Explosion in seiner Nähe greift der Glutklan dort schneller an.', 1000, 700, 0.77, 3.1, { splash: 1.6, burn: 180, help: { heat: [0.05, 0.05, 0.05] }, top: 'trail', ups: ['Treibt Leute in einem grösseren Umkreis an.', 'Das Drachenfeuer hinterlässt eine brennende Spur.'],
    ult: { name: 'Drachenfeuer', info: 'Ein Feuerdrache fliegt den Weg entlang und verbrennt alle unter sich.', aim: 'path', hits: 14, every: 0.11, delay: 0.8, radius: 1.4, dmg: 196, burn: 80 } }),
  forge: house(0, 'Schmiede', 'Wenn Gegner in ihrem Umkreis brennen, verlieren sie mehr Rüstung als anderswo.', 150, 2.0, { help: { melt: [0.5, 0.75, 1] }, ups: ['Grösserer Umkreis, und Brennende verlieren noch mehr Rüstung.', 'Brennende verlieren im Umkreis die ganze Rüstung.'] }),
  // Dornhain: schwach am Anfang, wächst jede Welle. Treffer springen weiter.
  gard:   folk(1, 0, 'Rübenbäuerin', 'Ihre Rübe hüpft von einem Gegner zum nächsten. Nach jeder Welle bringt die Ernte Gold, jedes Mal etwas mehr.', 50, 20, 0.95, 2.5, { chain: 2, harvest: 3, top: 'giant', ups: ['Erntet doppelt so viel Gold und reicht weiter.', 'Erntet dreifach. Jede fünfte Rübe ist riesig und macht dreimal so viel Schaden.'] }),
  star:   folk(1, 1, 'Sternschützin', 'Ihr Pfeil fliegt weit und trifft mehrere Gegner nacheinander. Fliegende nehmen doppelten Schaden.', 100, 28, 0.6, 3.5, { chain: 3, top: 'twin', ups: [FURTHER, 'Schiesst zwei Pfeile auf zwei verschiedene Gegner.'] }),
  root:   folk(1, 2, 'Eichenritter', 'Seine Wurzel packt mehrere Gegner nacheinander. Er wächst doppelt so schnell wie die anderen.', 200, 230, 1.4, 2.1, { chain: 4, root: 2, ups: [FURTHER, 'Lernt den Dornenwald.'],
    ult: { name: 'Dornenwald', info: 'Dornen brechen aus dem Weg und halten die Gegner kurz fest.', aim: 'path', hits: 9, every: 0.09, radius: 1.1, dmg: 64, stun: 1.6 } }),
  pump:   folk(1, 3, 'Kürbisschleuder', 'Der Kürbis fliegt weit und hüpft dann von Gegner zu Gegner. Wer direkt vor der Schleuder läuft, wird nicht getroffen.', 300, 310, 2.2, 4.4, { chain: 4, bump: 0.9, near: 1.3, wider: 1.35, top: 'burst', ups: ['Der Kürbis wird grösser und trifft einen Gegner mehr.', 'Der Kürbis platzt beim letzten Aufprall und trifft alle rundherum.'] }),
  stag:   folk(1, 4, 'Hirschruferin', 'Ihr Geisterreh springt durch viele Gegner und trifft den letzten so hart wie den ersten.', 450, 300, 1.2, 3.3, { chain: 6, fall: 1, ups: [FURTHER, 'Lernt den Sternenregen.'],
    ult: { name: 'Sternenregen', info: 'Lichtpfeile regnen auf die Gegner in der Nähe.', aim: 'scatter', hits: 26, every: 0.06, delay: 0.6, radius: 0.7, dmg: 64 } }),
  kingD:  folk(1, 5, 'Hirschkönig', 'Lässt Geweihe aus dem Boden brechen. Neben ihm springen Treffer zwei Gegner weiter.', 1000, 900, 1.2, 4.0, { chain: 6, help: { hop: [2, 2, 2] }, top: 'again', ups: ['Hilft in einem grösseren Umkreis.', 'Die Geisterherde läuft den Weg zweimal.'],
    ult: { name: 'Geisterherde', info: 'Eine Herde Geisterhirsche rennt den Weg entlang über die Gegner.', aim: 'path', hits: 18, every: 0.08, delay: 0.8, radius: 1.3, dmg: 160, stun: 0.25 } }),
  inn: house(1, 'Wirtshaus', 'Wer in seinem Umkreis steht, wächst dreimal so schnell. Hier wachsen auch Leute der anderen Völker.', 150, 2.3, { help: { grow: [3, 3, 4], full: [1.2, 1.2, 2] }, ups: ['Grösserer Umkreis.', 'Die Nachbarn wachsen noch schneller und werden noch stärker.'] }),
  // Firnvolk: wenige Teure. Jeder Angriff geht gerade durch alle hindurch, bremst und friert ein.
  fish:   folk(2, 0, 'Eisfischer', 'Sein Fisch schlittert unter allen Gegnern in einer Reihe durch und bremst sie.', 75, 53, 1.11, 2.5, { line: 1.5, slow: 0.3, slowTime: 1.6, top: 'skid', ups: [MORE, 'Der Schwertfisch trifft auch Gegner, die weiter hinten in der Reihe laufen.'] }),
  spear:  folk(2, 1, 'Eisspeerin', 'Ihre Lanze geht durch alle Gegner in einer Reihe. Fliegende nehmen doppelten Schaden.', 125, 76, 1.11, 3.3, { line: 1.5, slow: 0.3, slowTime: 1.6, top: 'back', ups: [MORE, 'Die Lanze kommt zurück und trifft alle nochmals, halb so stark.'] }),
  bear:   folk(2, 2, 'Bärenritter', 'Seine Pranke trifft alle Gegner auf einem breiten Streifen und wirft kleine zurück.', 300, 400, 1.43, 2.3, { line: 2, broad: 0.7, slow: 0.35, slowTime: 1.6, ups: [MORE, 'Lernt die Lawine.'],
    ult: { name: 'Lawine', info: 'Eine Lawine rollt über den Weg und bremst die Gegner.', aim: 'path', hits: 12, every: 0.11, delay: 0.6, radius: 1.4, dmg: 100, slow: 0.6, slowTime: 3 } }),
  mammoth: folk(2, 3, 'Mammutreiter', 'Das Mammut stampft und trifft alle Gegner rundherum. In einer Kurve erreicht es am meisten.', 450, 750, 2.0, 2.5, { nova: true, slow: 0.5, slowTime: 1.8, flight: 0.1, top: 'quake', ups: [MORE, 'Jedes dritte Stampfen friert die Getroffenen ein.'] }),
  aurora: folk(2, 4, 'Nordlichtschamanin', 'Ihr Licht trifft alle Gegner in einer Reihe und friert sie schon nach drei Treffern ein.', 650, 1000, 1.67, 3.1, { line: 2.5, slow: 0.4, slowTime: 2, frost: 3, flight: 0.25, ups: [MORE, 'Lernt die Himmelslanze.'],
    ult: { name: 'Himmelslanze', info: 'Eine Lanze aus Eis schlägt in die dichteste Gruppe ein.', aim: 'target', hits: 1, delay: 0.9, radius: 1.8, dmg: 900, stun: 1.4 } }),
  kingI:  folk(2, 5, 'Eiskönig', 'Trifft alle Gegner auf einer Linie bis zum Rand des Feldes. Neben ihm friert das Firnvolk Gegner schon nach drei Treffern ein.', 1000, 3000, 1.67, 3.6, { line: 60, broad: 0.6, slow: 0.5, slowTime: 2, help: { frost: [3, 3, 3] }, top: 'ridge', ups: ['Hilft in einem grösseren Umkreis.', 'Sein Eis bleibt kurz liegen und bremst alle, die darüberlaufen.'],
    ult: { name: 'Weisser Sturm', info: 'Alle Gegner weit herum erstarren kurz und laufen danach langsamer.', aim: 'all', hits: 5, every: 0.4, delay: 0.8, radius: 0, dmg: 260, stun: 0.5, slow: 0.5, slowTime: 3 } }),
  lamp: house(2, 'Nordlaterne', 'In ihrem Licht treffen alle weiter. Das Firnvolk friert Gegner dort schon nach drei Treffern ein.', 200, 2.3, { help: { reach: [0.6, 0.6, 0.6], frost: [3, 3, 2] }, ups: ['Grösserer Umkreis.', 'Das Firnvolk friert Gegner hier schon nach zwei Treffern ein.'] }),
  // Schattenhof: ein Ziel, dafür hart. Tote stehen als Skelette auf.
  grave:  folk(3, 0, 'Totengräber', 'Hände greifen aus dem Grab nach einem Gegner. In seiner Reichweite steht jeder zweite Tote als Skelett auf, sonst nur jeder dritte.', 50, 40, 1.3, 2.4, { execute: 0.5, help: { rise: [2, 2, 1] }, ups: [MORE, 'In seiner Reichweite steht jeder Tote als Skelett auf.'] }),
  soul:   folk(3, 1, 'Seelenjägerin', 'Wirft Sicheln aus Licht auf einzelne Gegner. Fliegende nehmen doppelten Schaden, stehen aber nie als Skelett auf.', 100, 76, 1.1, 3.2, { execute: 0.5, top: 'cut', ups: [MORE, 'Nach jedem getöteten Gegner greift sie sofort nochmals an.'] }),
  bone:   folk(3, 2, 'Knochenritter', 'Greift immer den Gegner mit dem meisten Leben an. Rüstung schützt kaum vor ihm.', 200, 500, 1.6, 1.9, { pierce: 0.8, execute: 0.5, pick: 'strong', ups: [MORE, 'Lernt die Totenhand.'],
    ult: { name: 'Totenhand', info: 'Eine Knochenhand packt die dichteste Gruppe und hält sie kurz fest.', aim: 'target', hits: 1, delay: 0.9, radius: 1.7, dmg: 500, stun: 1.7 } }),
  crypt:  folk(3, 3, 'Beinhaus', 'Alle paar Sekunden kommt ein Skelett heraus und läuft den Gegnern entgegen. Stell das Beinhaus nah an den Weg.', 300, 400, 3.4, 0.1, { summon: true, flight: 0.1, ups: ['Seine Skelette schlagen dreimal zu statt zweimal.', 'Seine Skelette schlagen viermal zu.'] }),
  void:   folk(3, 4, 'Leerenweberin', 'Verflucht einzelne Gegner. Verfluchte nehmen drei Sekunden lang von allen Figuren mehr Schaden.', 450, 1000, 1.4, 2.9, { execute: 0.5, curse: 3, pick: 'fresh', ups: [MORE, 'Lernt die Seelensense.'],
    ult: { name: 'Seelensense', info: 'Eine Sense fährt dreimal durch die dichteste Gruppe.', aim: 'target', hits: 3, every: 0.32, delay: 0.6, radius: 2.1, dmg: 220 } }),
  kingS:  folk(3, 5, 'Schattenkönig', 'Greift den Gegner mit dem meisten Leben an. In seinem Umkreis steht jeder Tote als Skelett auf.', 1000, 3800, 1.4, 3.4, { execute: 0.5, pick: 'strong', help: { rise: [1, 1, 1] }, top: 'wake', ups: [MORE, 'Aus dem Schwarzen Loch steigen fünf Skelette.'],
    ult: { name: 'Schwarzes Loch', info: 'Ein Schwarzes Loch hält die dichteste Gruppe fest.', aim: 'target', hits: 9, every: 0.2, delay: 0.6, radius: 1.9, dmg: 320, stun: 0.3 } }),
  altar: house(3, 'Seelenaltar', 'Skelette, die in seinem Umkreis aufstehen, schlagen öfter zu. Die Nachbarn laden ihre Spezialattacke schneller.', 150, 2.5, { help: { charge: [0.7, 0.7, 0.7], bones: [2, 2, 4] }, ups: ['Grösserer Umkreis.', 'Skelette schlagen hier noch öfter zu.'] }),
};
export const UNIT_KINDS: UnitKind[] = ['wall', ...RACES.flatMap(r => r.units)];
// Was nur ein Volk kann
export const BLAST = { radius: 1.15, share: 0.22, weak: 0.4 };   // Glutklan: Anteil der Lebenspunkte als Explosionsschaden. weak: Bauern zünden schwächer
export const MELT = 0.3;                                     // so viel Rüstung verliert, wer brennt
export const HOT = { max: 0.5, rise: 3, cool: 1 };           // Flammenrohr: Zuschlag, Sekunden bis dahin, Sekunden ohne Gegner bis zum Abkühlen
export const HEAT = { max: 0.5, time: 4 };                   // Vulkankönig: höchstens so viel schneller, so lange nach der letzten Explosion
export const COALS = { n: 2, radius: 0.5, time: 8 };         // liegende Kohle: für so viele Gegner, so viele Sekunden
export const TRAIL = { radius: 0.9, time: 5 };               // Feuerspur des Drachen
export const GROWTH = { step: 0.06, max: 0.6 };              // Dornhain: Zuwachs pro überstandene Welle
export const HARVEST = { more: 1, max: 10 };                 // jede Welle so viel mehr Ernte, höchstens so viel
export const GIANT = { every: 5, dmg: 3 };                   // Riesenrübe
export const HOP = 1.9;                                      // so weit springt ein Treffer zum nächsten Gegner
export const BURST = 1.8;                                    // Umkreis des platzenden Kürbisses
export const FREEZE = { hits: 5, time: 1.4 };                // Firnvolk: Treffer bis zum Einfrieren
export const QUAKE = 3;                                      // jeder wievielte Stampfer alle einfriert
export const RIDGE = { radius: 0.7, time: 3 };               // Eisgrat des Eiskönigs
export const CURSE = 0.3;                                    // Schattenhof: So viel mehr Schaden nehmen Verfluchte
export const RISE = { every: 3, share: 1, dead: 3, again: 0.25, speed: 1.9, cap: 24, hits: [2, 3, 4], wake: 5 };  // Skelette. dead: Schläge eines Auferstandenen; again: so viel zählt, wen ein Skelett erschlägt; wake: so viele steigen aus dem Schwarzen Loch
export const KING_CAP = 1;         // Könige pro Person
export const KING_RING = 2.3;      // so weit reicht, was ein König bei seinen Nachbarn bewirkt
/** So viel langsamer geht es durch den Sumpf. */
export const MUD = 0.35;
/** So weit wirft ein Ritter kleine Gegner zurück, in Feldern. */
export const SHOVE = 0.45;
/** Wer auf einem Felsvorsprung steht, sieht weiter und trifft von oben härter. */
export const HIGH = { reach: 1, dmg: 0.25 };
export const ULT_TIME = 16;        // Sekunden im Kampf, bis die Spezialattacke bereit ist
export const ULT_WAIT = 5;         // danach löst sie nach so vielen Sekunden selbst aus
export const BURN_TIME = 3;
export const MAX_LEVEL = 3;
/** Ausbau: Kosten als Vielfaches des Grundpreises, Schaden als Vielfaches der Stufe 1. */
export const UP_COST = [0, 1, 1.5];
export const UP_DMG = [1, 2.2, 4];
export const UP_RANGE = [0, 0.2, 0.45];
export const UP_RING = [0, 0.5, 0.7];                    // Umkreis von Häusern und Königen je Stufe

export type CreepKind = 'kobold' | 'imp' | 'wolf' | 'troll' | 'harpy' | 'ogre' | 'king';
/** `armor`: Anteil des Schadens, den die Rüstung schluckt. Wer sie durchschlägt oder wegbrennt, trifft härter. */
export interface CreepDef { name: string; hp: number; speed: number; armor: number; fly: boolean; gold: number; lives: number; r: number }
export const CREEP_KINDS: CreepKind[] = ['kobold', 'imp', 'wolf', 'troll', 'harpy', 'ogre', 'king'];
export const CREEPS: Record<CreepKind, CreepDef> = {
  kobold: { name: 'Kobold',    hp: 32,  speed: 1.7, armor: 0, fly: false, gold: 4,  lives: 1,  r: 0.30 },
  imp:    { name: 'Wichtel',   hp: 12,  speed: 1.9,  armor: 0, fly: false, gold: 2,  lives: 1,  r: 0.22 },
  wolf:   { name: 'Wolf',      hp: 26,  speed: 2.99,  armor: 0, fly: false, gold: 4,  lives: 1,  r: 0.30 },
  troll:  { name: 'Troll',     hp: 80, speed: 1.16, armor: 0.4, fly: false, gold: 9,  lives: 2,  r: 0.40 },
  harpy:  { name: 'Harpyie',   hp: 20,  speed: 1.7, armor: 0, fly: true,  gold: 5,  lives: 1,  r: 0.32 },
  ogre:   { name: 'Oger',      hp: 350, speed: 1.02, armor: 0.4, fly: false, gold: 60, lives: 7, r: 0.55 },
  king:   { name: 'Moorkönig', hp: 650, speed: 0.95, armor: 0.55, fly: false, gold: 0,  lives: 20, r: 0.62 },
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
export const HP_GROWTH = 1.25;             // Lebenspunkte pro Welle
/** Die ersten Wellen sind zäher, als die Kurve verlangt, sonst ist der Anfang gemütlich. */
export const EARLY = [1.3, 1.3, 1.22, 1.08, 1.1, 1.05];
export const LANE_HP = [0.72, 0.68, 0.56, 0.67, 0.69, 0.78, 0.88, 0.98];         // Lebenspunkte je nach Zahl der Bahnen: hinten im gemeinsamen Feld helfen sich alle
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
