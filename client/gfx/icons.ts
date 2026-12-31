// Bilder für Knöpfe und Porträts, aus denselben 3D-Modellen gerendert, jedes erst bei Bedarf.
import * as THREE from 'three';
import { log } from './models.ts';
import { creep } from './gegner.ts';
import type { Fine } from './models.ts';
import { folk } from './folk.ts';
import { UNITS, CREEP_KINDS } from '../../shared/config.ts';
import type { UnitKind, FolkKind, CreepKind } from '../../shared/config.ts';
import { stone } from './paint.ts';
import { order, idle } from './workshop.ts';
import { isBoss } from '../../shared/sim.ts';
const cache = new Map<string, string>(), S = 160;
let warm = false, R: THREE.WebGLRenderer | null = null, scene: THREE.Scene, cam: THREE.PerspectiveCamera;
export const stoneUrl = () => (stone(232, 20).image as HTMLCanvasElement).toDataURL('image/jpeg', 0.85);
function setup() {
  R = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); R.setSize(S, S); R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.3;
  scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(24, 1, 0.1, 60); scene.add(new THREE.HemisphereLight(0xcfe0ff, 0x7a5a4a, 1.9)); const k = new THREE.DirectionalLight(0xffe6b8, 4.4); k.position.set(-3, 5, 4); scene.add(k); const m = new THREE.DirectionalLight(0x8ab0ff, 2.6); m.position.set(4, 2, -3); scene.add(m);
}
async function shot(o: THREE.Object3D, y: number, f: number, yaw: number) { if (!R) setup(); o.rotation.y = yaw; scene.add(o); if (!warm) { warm = true; await R!.compileAsync(scene, cam).catch(() => {}); } cam.position.set(0, y + f * 0.75, f * 2.6); cam.lookAt(0, y, 0); R!.render(scene, cam); scene.remove(o); return { u: new Promise<string>((done, fail) => R!.domElement.toBlob(b => (b ? done(URL.createObjectURL(b)) : fail(new Error('Kein Bild'))))) }; }      // eingepackt, damit das nächste Modell nicht auf das Speichern wartet
/** Schlüssel: Gegner («wolf») oder Einheit mit Stufe und Besitzer («bear20»). */
function icon(kind: UnitKind | CreepKind, level: number, owner: number) {
  let u: ReturnType<typeof shot>;
  if ((CREEP_KINDS as string[]).includes(kind)) { const q = creep(kind as CreepKind, level), fein = (q.root.userData.fine as Fine).make(1); q.root.traverse(o => { if (o instanceof THREE.Mesh) o.geometry = fein.get(o.name) ?? o.geometry; }); const boss = isBoss(kind as CreepKind); u = shot(q.root, q.h * (boss ? 0.64 : 0.56), q.h * (boss ? 1.12 : 1.25), q.fly || q.legs.length > 2 ? -0.75 : boss ? -1.35 : -1.05); }      // Zweibeiner mehr von vorn, sonst verdeckt die Waffe das Gesicht
  else if (kind === 'wall') { const g = new THREE.Group(); for (const x of [-0.42, -0.21, 0, 0.21, 0.42]) for (const l of log()) { const q = new THREE.Mesh(l.geometry, l.material); q.position.x = x; q.scale.y = 1 + Math.sin(x * 9) * 0.1; g.add(q); } u = shot(g, 0.52, 1.2, 0.35); }
  else { const m = folk(kind as FolkKind, level, owner), fein = (m.root.userData.fine as Fine).make(1); m.root.traverse(o => { if (o instanceof THREE.Mesh) o.geometry = fein.get(o.name) ?? o.geometry; }); const siege = m.rank === 3, king = m.rank === 5; m.body.rotation.y = kind === 'crypt' ? -1.1 : siege ? -0.5 : -1.0; const h = m.top; u = siege ? shot(m.root, 0.62 + level * 0.05, 1.55 + level * 0.12, 0) : shot(m.root, h * (king ? 0.64 : 0.55), h * (king ? 0.92 : 1.02), 0); }
  return u;
}
/** Das fertige Bild, falls es schon eines gibt. */
export const iconNow = (kind: UnitKind | CreepKind, level = 1, owner = 0) => cache.get(kind + level + owner);
const asked = new Map<string, Promise<string>>(); let shots: { key: string; run: () => Promise<void> }[] = [], busy = false; /** Bilder, auf die jemand schaut, das jüngste zuletzt. */ const eager = new Set<string>();
/** Fotografiert höchstens ein Modell je Pause, das Bild auf dem Schirm geht vor. */
function shoot() { if (busy || !shots.length) return; busy = true; const rank = [...eager], at = (k: string) => rank.indexOf(k), pause = shots.some(s => eager.has(s.key)) ? (f: () => void) => setTimeout(f, 16) : idle;
  pause(() => { let i = 0; shots.forEach((s, k) => { if (at(s.key) > at(shots[i].key)) i = k; }); const s = shots.splice(i, 1)[0]; eager.delete(s.key); void s.run().finally(() => { busy = false; shoot(); }); }); }
/** Bestellt ein Bild. Das Modell dazu entsteht im Hintergrund. */
export function iconSoon(kind: UnitKind | CreepKind, level = 1, owner = 0, soon = true): Promise<string> {
  const key = kind + level + owner, foe = (CREEP_KINDS as string[]).includes(kind); let p = asked.get(key); if (soon && !cache.has(key)) { eager.delete(key); eager.add(key); } if (kind !== 'wall' && soon && !cache.has(key)) void order({ kind, level: foe ? 0 : level, owner: foe ? level : owner, q: 1 }, true); if (p) return p;
  p = (async () => { if (kind !== 'wall') await order({ kind, level: foe ? 0 : level, owner: foe ? level : owner, q: 1 }, soon); return new Promise<string>((done, fail) => { shots.push({ key, run: async () => { try { (await icon(kind, level, owner)).u.then(u => { cache.set(key, u); done(u); }, fail); } catch (e) { fail(e); } } }); shoot(); }); })();
  asked.set(key, p); return p;
}
export const nameOf = (kind: UnitKind) => UNITS[kind].name;
