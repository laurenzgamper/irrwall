// Bilder für Knöpfe und Porträts, aus denselben 3D-Modellen gerendert, jedes erst bei Bedarf.
import * as THREE from 'three';
import { log } from './models.ts';
import { creep } from './creeps.ts';
import type { Fine } from './models.ts';
import { folk } from './folk.ts';
import { UNITS, CREEP_KINDS } from '../../shared/config.ts';
import type { UnitKind, FolkKind, CreepKind } from '../../shared/config.ts';
import { stone } from './paint.ts';
const cache = new Map<string, string>(), S = 160;
let R: THREE.WebGLRenderer | null = null, scene: THREE.Scene, cam: THREE.PerspectiveCamera;
export const stoneUrl = () => (stone(232, 20).image as HTMLCanvasElement).toDataURL('image/jpeg', 0.85);
function setup() {
  R = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); R.setSize(S, S); R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.3;
  scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(24, 1, 0.1, 60); scene.add(new THREE.HemisphereLight(0xcfe0ff, 0x7a5a4a, 1.9)); const k = new THREE.DirectionalLight(0xffe6b8, 4.4); k.position.set(-3, 5, 4); scene.add(k); const m = new THREE.DirectionalLight(0x8ab0ff, 2.6); m.position.set(4, 2, -3); scene.add(m);
}
function shot(o: THREE.Object3D, y: number, f: number, yaw: number) { if (!R) setup(); o.rotation.y = yaw; scene.add(o); cam.position.set(0, y + f * 0.75, f * 2.6); cam.lookAt(0, y, 0); R!.render(scene, cam); const u = R!.domElement.toDataURL(); scene.remove(o); return u; }
/** Schlüssel: Gegner («wolf») oder Einheit mit Stufe und Besitzer («bear20»). */
export function icon(kind: UnitKind | CreepKind, level = 1, owner = 0): string {
  const key = kind + level + owner; let u = cache.get(key); if (u) return u;
  if ((CREEP_KINDS as string[]).includes(kind)) { const q = creep(kind as CreepKind), fein = (q.root.userData.fine as Fine).make(1); q.root.traverse(o => { if (o instanceof THREE.Mesh) o.geometry = fein.get(o.name) ?? o.geometry; }); u = shot(q.root, q.h * 0.56, q.h * 1.25, -0.75); }
  else if (kind === 'wall') { const g = new THREE.Group(); for (const x of [-0.42, -0.21, 0, 0.21, 0.42]) for (const l of log()) { const q = new THREE.Mesh(l.geometry, l.material); q.position.x = x; q.scale.y = 1 + Math.sin(x * 9) * 0.1; g.add(q); } u = shot(g, 0.52, 1.2, 0.35); }
  else { const m = folk(kind as FolkKind, level, owner), fein = (m.root.userData.fine as Fine).make(1); m.root.traverse(o => { if (o instanceof THREE.Mesh) o.geometry = fein.get(o.name) ?? o.geometry; }); const siege = m.rank === 3, king = m.rank === 5; m.body.rotation.y = kind === 'crypt' ? -1.1 : siege ? -0.5 : -1.0; const h = m.top; u = siege ? shot(m.root, 0.62 + level * 0.05, 1.55 + level * 0.12, 0) : shot(m.root, h * (king ? 0.64 : 0.55), h * (king ? 0.92 : 1.02), 0); }
  cache.set(key, u); return u;
}
export const nameOf = (kind: UnitKind) => UNITS[kind].name;
