// Schauraum: ein vollgebautes Feld auf der echten Karte, mit echten Wellen. Zeigt, ob die Figuren auch dicht an dicht gut aussehen.
import { Board } from './scene.ts';
import { LEVELS } from './quality.ts';
import { Sim, encode, colOf, rowOf, unitRange } from '../shared/sim.ts';
import { MAPS } from '../shared/maps.ts';
import { RACES, UNITS } from '../shared/config.ts';
import type { FolkKind } from '../shared/config.ts';
import { planMaze, rng } from '../tools/bots.ts';

/** Höchstens so viele Türme einer Sorte, dazu ein König. */
const MOST = 3;
/** `alles`: Jeder Zaunpfahl ist ein Turm. So dicht wird es nie, aber hier fällt auf, wer zu breit ist. */
export interface Full { level: number; run: boolean; alles: boolean }
export class Field {
  board: Board; sim = new Sim(); private el: HTMLElement; private due = 0; private o: Full = { level: 2, run: true, alles: false }; private race: number;
  constructor(el: HTMLElement, race: number) { this.el = el; this.race = race; this.board = new Board(el); this.board.quality(LEVELS[3]); this.board.menu = false; this.board.interval = 50; }
  /** Baut das Feld neu: ein enges Labyrinth, darin die Türme dort, wo sie am meisten Weg sehen. */
  fill(o: Full) {
    this.o = o; const s = (this.sim = new Sim()), m = MAPS[1], [coal, cannon, hammer, pipe, ember, king, forge] = RACES[this.race].units; s.join('a'); s.command(0, { k: 'start', diff: 1 }); s.lay(1); s.players[0].race = this.race; s.players[0].gold = 1e7; s.lives = 1e6;
    const maze = planMaze(m, 0, 9, rng(7), 1).cells, taken = new Set<number>(), path = () => s.routes[0]; for (const cell of maze) s.command(0, { k: 'build', cell, kind: 'wall' });
    const order: FolkKind[] = [king]; for (let i = 0; i < MOST; i++) order.push(hammer, ember, pipe, forge, cannon, coal);
    const put = (kind: FolkKind, cell: number, level: number) => { if (s.command(0, { k: 'build', cell, kind })) return false; for (let l = 1; l < level; l++) s.command(0, { k: 'up', cell }); taken.add(cell); return true; };
    const near = (a: number, b: number) => (colOf(a) - colOf(b)) ** 2 + (rowOf(a) - rowOf(b)) ** 2;
    for (const kind of order) {
      const r2 = Math.max(1.6, unitRange(kind, 2)) ** 2, best = maze.filter(c => !taken.has(c)).map(c => ({ c, v: UNITS[kind].aura && kind !== king ? [...taken].reduce((n, t) => n + +(near(c, t) <= 2.6), 0) : path().reduce((n, p) => n + +(near(c, p) <= r2), 0) - [...taken].reduce((n, t) => n + (near(c, t) <= 2 ? 1.2 : 0), 0) })).sort((a, b) => b.v - a.v); for (const q of best) if (put(kind, q.c, o.level)) break;
    }
    if (o.alles) { let i = 0; const rest = [hammer, pipe, cannon, ember, forge, coal]; for (const c of maze) if (!taken.has(c)) put(rest[i++ % rest.length], c, 1 + (i % 3)); }
    s.wave = 8; s.timer = 0; this.due = performance.now(); this.board.clearBoard(); this.board.apply(encode(s)); if (o.run) for (let i = 0; i < 160; i++) this.beat();
  }
  private beat() { const s = this.sim; s.step(); if (s.phase === 'build') { s.wave = 8 + (s.wave % 5); s.timer = 0; } }
  frame(now: number) { if (this.o.run) { if (now - this.due > 500) this.due = now; while (now - this.due > 50) { this.due += 50; this.beat(); this.board.apply(encode(this.sim)); } } this.board.frame(now); }
  /** Platz für die Knöpfe: am Computer links und unten, am Handy nur unten. */
  size() { const small = innerWidth <= 760; this.board.insets = small ? { top: 80, bottom: 230, left: 0, right: 0 } : { top: 20, bottom: 70, left: 180, right: 0 }; this.board.focus(0, true); this.board.fit(); }
  /** Zahl der Türme, für die Beschriftung. */
  get towers() { let n = 0; for (const u of this.sim.units.values()) if (u.kind !== 'wall') n++; return n; }
}
