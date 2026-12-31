// Läuft im Hintergrund (Web Worker) und baut Modelle, damit das Bild nie darauf wartet. Kennt weder Spielstand noch Grafikkarte.
import { sketch, shape, sketchMinion } from './folk.ts';
import { sketchCreep, shapeCreep } from './gegner.ts';
import { pack } from './pack.ts';
import type { FolkKind, CreepKind } from '../../shared/config.ts';
import type { Piece } from './workshop.ts';

const port = self as unknown as { onmessage: (e: MessageEvent<Piece>) => void; postMessage(m: unknown, move: ArrayBufferLike[]): void };
port.onmessage = ({ data: { kind, level, owner, q } }) => {
  const move = new Set<ArrayBufferLike>(), f = kind as FolkKind, c = kind as CreepKind, made = kind === 'bones' ? sketchMinion() : level ? (q ? shape(f, level, owner, q) : sketch(f, level, owner)) : q ? shapeCreep(c, owner, q) : sketchCreep(c, owner);
  const sent = pack(made, move); port.postMessage(sent, [...move]);
};
