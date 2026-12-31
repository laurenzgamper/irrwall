// Schauraum: zeigt die echten Modelle eines Volks einzeln, zum Drehen, Zoomen und Vergleichen.
// Figuren, Bewegung, Licht und Effekte kommen unverändert aus dem Spiel. Hier steht nur die Bühne.
import './schau.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RACES, RANKS, UNITS, CREEPS, FREEZE } from '../shared/config.ts';
import type { FolkKind } from '../shared/config.ts';
import { helpRange } from '../shared/sim.ts';
import { renderer } from './gfx/multidraw.ts';
import { folk, minion } from './gfx/folk.ts';
import type { FolkModel, MinionModel } from './gfx/folk.ts';
import { mats } from './gfx/models.ts';
import type { Fine } from './gfx/models.ts';
import { creep } from './gfx/gegner.ts';
import { walk } from './gfx/creeps.ts';
import type { CreepModel } from './gfx/creeps.ts';
import { blowOf, feel, strike as hit, wear } from './gfx/blows.ts';
import type { Feel } from './gfx/blows.ts';
import { Crowd } from './gfx/crowd.ts';
import { FX, Sparks, HUE, HOP } from './gfx/fx.ts';
import { makeLights, uTime } from './gfx/world.ts';
import { glow, smoke, grass } from './gfx/paint.ts';
import { Board, energyMat } from './scene.ts';
import { Field } from './feld.ts';

const READY = [0, 1, 2, 3], V = THREE.Vector3, $ = (id: string) => document.getElementById(id)!;
type Act = 'ruhe' | 'angriff' | 'spezial';
interface Foe { m: CreepModel; at: THREE.Vector3; hurt: number; cold: number; ice: number; feel: Feel; hot: number; floor: number }
interface Actor { m: FolkModel; kind: FolkKind; lv: number; z: number; foe?: Foe; more: Foe[]; o: Record<string, unknown> & { shot: number; cast: number; energy: number; n: number } }
const plain = (s: string) => s.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue'), slug = (k: FolkKind) => plain(UNITS[k].name);      // READY: Völker, deren Figuren fertig modelliert sind
let race = READY[READY.length - 1], kinds = RACES[race].units, who: FolkKind | 'alle' = 'alle', feld = false, dicht = false, field: Field | null = null, lv = 1, trio = false, act: Act = 'ruhe', spin = false, riss = false, spiel = false, nah = false;

// ---------- Bühne ----------
const el = $('stage'), R = renderer(), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(38, 1, 0.1, 170);
R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.12; el.append(R.domElement);
const L = makeLights(scene), sky = scene.background, fog = scene.fog; for (const l of [L.portal, L.well, ...L.fires]) l.intensity = 0;
L.sun.position.set(5.5, 13, 9);      // Im Spiel kommt die Sonne von links vorn. Hier steht die Kamera bei +X, also dreht das Licht mit.
for (const o of scene.children) if (o instanceof THREE.DirectionalLight && o !== L.sun) o.position.set(-10, 6, -8);
Object.assign(L.sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7 }); L.sun.shadow.camera.updateProjectionMatrix();
const fade = document.createElement('canvas'); fade.width = fade.height = 256; { const c = fade.getContext('2d')!, g = c.createRadialGradient(128, 128, 40, 128, 128, 128); g.addColorStop(0, '#fff'); g.addColorStop(1, '#000'); c.fillStyle = g; c.fillRect(0, 0, 256, 256); }
const turf = grass(); turf.wrapS = turf.wrapT = THREE.RepeatWrapping; turf.repeat.set(5, 5); const floor = new THREE.Mesh(new THREE.CircleGeometry(9, 64), new THREE.MeshStandardMaterial({ map: turf, alphaMap: new THREE.CanvasTexture(fade), transparent: true, roughness: 1 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
const composer = new EffectComposer(R, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 })), bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.34, 0.6, 1.0); composer.addPass(new RenderPass(scene, cam)); composer.addPass(bloom); composer.addPass(new OutputPass());
const add = new Sparks(7000, true, glow()), dust = new Sparks(1800, false, smoke()); scene.add(add.pts, dust.pts);
const lamp = new THREE.PointLight(0xffffff, 0, 5.5, 1.6); scene.add(lamp);
const orbit = new OrbitControls(cam, R.domElement); orbit.enableDamping = true; orbit.minDistance = 0.8; orbit.maxDistance = 45; orbit.maxPolarAngle = 1.56; orbit.autoRotateSpeed = 2.4;
let broad = 1, high = 1; let crowd = new Crowd(scene), actors: Actor[] = [];
const fx = new FX({ scene, cam, add, dust, draw: o => crowd.add(o), undraw: o => crowd.remove(o), flash: () => {}, light: (p, c, i) => { lamp.color.set(c); lamp.position.copy(p); lamp.intensity = i; }, foes: () => actors.flatMap(a => herd(a).map(f => f.at.clone())), pull: () => {}, blast: () => { for (const a of actors) if (a.foe) a.foe.hurt = 1; } });
const herd = (a: Actor) => (a.foe ? [a.foe, ...a.more] : []);
/** Bei der Spezialattacke kommen die Gegner hintereinander, sonst im Bogen. So viele erreicht ein Treffer des Dornhains laut Konzept auf Stufe 1. Jede Stufe bringt einen mehr. Gezeigt werden höchstens fünf. */
const HOPS: Partial<Record<FolkKind, number>> = { gard: 2, star: 3, root: 4, pump: 4, stag: 6, kingD: 6, fish: 3, spear: 3, bear: 3, mammoth: 4, aurora: 4, kingI: 4 }, PATH = [[0, 0], [0.1, 1], [-0.6, 1.8], [-1.55, 2.1], [-2.5, 1.75]], ROW = [[0, 0], [0.8, 0], [1.6, 0], [2.4, 0], [3.2, 0]], RING = [[-0.2, 0.75], [-1.2, 1.5], [-2.6, 1.3], [-1.7, -1.55], [-0.3, -1.0]], LINE = [[0, 0], [0.9, 0.25], [1.7, -0.2], [-0.8, -0.2], [2.5, 0.2]];
/** Die Bewegung kommt direkt aus dem Spielfeld, damit beide nie auseinanderlaufen. */
const animate = (Board.prototype as unknown as { animate(o: unknown, t: number, dt: number, now: number): void }).animate, host = { creeps: { size: 0 }, noise() {}, fx, add, dust, tmp: new V() };

// ---------- Aufstellen ----------
function build() {
  fx.clear(); for (const b of dead) scene.remove(b.m.root); dead = []; for (const a of actors) { scene.remove(a.m.root); for (const f of herd(a)) scene.remove(f.m.root); }
  for (const o of scene.children.filter(o => o instanceof THREE.BatchedMesh)) { scene.remove(o); (o as THREE.BatchedMesh).dispose(); }
  crowd = new Crowd(scene); const list: [FolkKind, number][] = who === 'alle' ? kinds.map(k => [k, lv]) : trio ? [1, 2, 3].map(l => [who as FolkKind, l]) : [[who, lv]], t = performance.now() / 1000, big = list.map(([k]) => (UNITS[k].rank === 5 ? 2.1 : who === 'alle' ? 1.3 : 1.75)), cut = who === 'alle' && act === 'ruhe' && el.clientWidth <= 760 ? 4 : list.length, sum = (a: number, b: number) => a + b, rows = [big.slice(0, cut).reduce(sum, 0), big.slice(cut).reduce(sum, 0)]; broad = Math.max(...rows); let from = rows[0] / 2;   // am Handy stehen alle in zwei Reihen, solange niemand angreift
  actors = list.map(([kind, l], i) => {
    const m = folk(kind, l, 0), def = UNITS[kind], back = i >= cut ? -2.2 : 0; if (i === cut) from = rows[1] / 2; const z = from - big[i] / 2, k = [0.86, 1, 1.14][l - 1]; from -= big[i]; m.root.position.set(back, 0, z); scene.add(m.root); m.root.updateMatrixWorld(true); high = Math.max(i ? high : 0, new THREE.Box3().setFromObject(m.root).max.y); crowd.add(m.root, new THREE.Color(k, k, k)); const f = m.root.userData.fine as Fine; crowd.refine(m.root, f.make(spiel ? 1 : list.length > 1 ? 2 : 3));
    const a: Actor = { m, kind, lv: l, z, more: [], o: { m, kind, lv: l, born: performance.now(), aim: 0, cell: -1, home: 0, shot: -9, n: 0, cast: -99, energy: 0, ph: i * 1.7, grown: 0, next: 0, look: 0, lean: 0, lookNow: 0, leanNow: 0, buffed: false, tall: 1, wide: 1 } };
    if (l >= def.ult.from) { const r = new THREE.Mesh(new THREE.PlaneGeometry(0.98, 0.98), energyMat(HUE[def.race])); r.rotation.x = -Math.PI / 2; r.position.y = m.foot + 0.06; r.scale.setScalar(def.rank === 5 ? 1.9 : 1.35); r.renderOrder = 4; m.root.add(r); a.o.ring = r; }
    if (def.rank === 6 && !riss) { const h = fx.halo(def.race, helpRange(kind, l) + 0.5); if (list.length === 1) { m.root.add(h); a.o.halo = h; } }
    if (act !== 'ruhe' && def.rank !== 6) { const fly = def.rank === 1, x = kind === 'crypt' ? 2.7 : Math.min(2.6, def.range * 0.8), n = list.length === 1 ? Math.min(5, (HOPS[kind] ?? 1) + (HOPS[kind] ? l - 1 : 0)) : 1, make = (_: unknown, i: number): Foe => { const c = creep(fly ? 'harpy' : 'kobold', 1), [u, w] = (act === 'spezial' ? LINE : kind === 'mammoth' ? RING : def.race === 2 ? ROW : PATH)[i], X = x + u, Z = z + w, y = fly ? 0.95 : 0; c.root.position.set(X, y, Z); c.root.rotation.y = Math.PI + (i ? 0.5 : 0); c.root.scale.setScalar(0.82); scene.add(c.root); crowd.add(c.root); return { m: c, at: new V(X, y + 0.35, Z), hurt: 0, cold: 0, ice: 0, feel: feel(), hot: 0, floor: y }; }; [a.foe, ...a.more] = Array.from({ length: n }, make); }
    a.o.cast = t - 99; return a;
  });
  host.creeps.size = act === 'ruhe' ? 0 : 1; dress();
}
/** Schattenriss: alles schwarz vor hellem Grund, ohne Sockel und Leuchten. */
function dress() {
  scene.overrideMaterial = riss ? new THREE.MeshBasicMaterial({ color: 0x0a0508 }) : null; scene.background = riss ? new THREE.Color(0xf0c890) : sky; scene.fog = riss ? null : fog; floor.visible = add.pts.visible = dust.pts.visible = !riss; bloom.enabled = !riss; document.body.classList.toggle('riss', riss);
  for (const o of scene.children) if (o instanceof THREE.BatchedMesh && o.material === mats.aura) o.visible = !riss; for (const a of actors) { const b = a.m.root.children[0], k = (b.userData.breit ??= b.scale.x) as number; b.scale.set(riss ? 0 : k, riss ? 0 : 1, riss ? 0 : k); if (a.o.ring) (a.o.ring as THREE.Mesh).visible = !riss; }
}
/** Für Prüfbilder: `blick(2.2)` dreht die Kamera um die Figur, `nah` holt sie heran. */
(window as unknown as { blick(az: number, near?: number): void }).blick = (az, near = 1) => { const d = cam.position.distanceTo(orbit.target) * near, y = cam.position.y - orbit.target.y, r = Math.sqrt(Math.max(0.01, d * d - y * y)); cam.position.set(Math.cos(az) * r, y, Math.sin(az) * r).add(orbit.target); orbit.update(); };
/** Stellt die Kamera so, dass alles ins Bild passt. */
function frame() {
  if (nah && who !== 'alle') {                                       // Gesicht: auf Augenhöhe, leicht von der Seite
    const p = new V(), q = new V(); for (const a of actors) { a.m.root.updateWorldMatrix(true, true); (a.m.J.head ?? a.m.root).getWorldPosition(q); p.add(q); } p.divideScalar(actors.length); p.y += 0.12; const crew = who === 'pump' || who === 'pipe' || UNITS[who].rank === 6; if (crew && !trio) p.z = 0;
    const half = Math.tan((cam.fov * Math.PI) / 360), d = trio ? (broad + 0.1) / (2 * half * cam.aspect * 0.8) : (UNITS[who].rank === 5 ? 2.5 : crew ? 1.8 : 1.55) * Math.max(1, 0.95 / cam.aspect), az = trio ? -0.1 : -0.18; orbit.target.copy(p); cam.position.set(Math.cos(az) * d, d * 0.14, Math.sin(az) * d).add(p); orbit.update(); return;
  }
  const w = el.clientWidth, h = el.clientHeight, small = w <= 760, top = Math.max(high, ...actors.map(a => a.m.top)), foe = actors.some(a => a.foe), pack = actors.some(a => a.more.length), row = pack && act === 'angriff' && actors[0].kind !== 'mammoth' && UNITS[actors[0].kind].race === 2, wide = broad + 0.1, half = Math.tan((cam.fov * Math.PI) / 360), az = actors.length > 1 ? -0.12 : foe ? -1.05 : -0.5, pitch = spiel ? 0.84 : act === 'spezial' ? 0.42 : pack ? 0.36 : 0.2;
  const span = Math.max(wide, act === 'spezial' ? 9 : row ? 5.6 : pack ? 4.6 : foe ? 3.6 : 0), d = spiel ? 22 : Math.max(((top + 0.25) / (small ? 0.46 : 0.62)) / (2 * half), span / (2 * half * (w / h) * (small ? 0.94 : (w - 190) / w))) + 0.6;
  orbit.target.set(foe ? (actors.length > 1 ? 0.6 : row ? 1.7 : 1) : 0, spiel ? 0.5 : top * (small ? 0.4 : 0.46), pack && !row && act !== 'spezial' ? 0.6 : 0); cam.position.set(Math.cos(az) * Math.cos(pitch) * d, Math.sin(pitch) * d, Math.sin(az) * Math.cos(pitch) * d).add(orbit.target); orbit.update();
}
function size() { const w = el.clientWidth, h = el.clientHeight, dpr = Math.min(2, devicePixelRatio); R.setPixelRatio(dpr); R.setSize(w, h); composer.setPixelRatio(dpr); composer.setSize(w, h); cam.aspect = w / h; if (w > 760) cam.setViewOffset(w, h, -80, 0, w, h); else cam.clearViewOffset(); cam.updateProjectionMatrix(); for (const s of [add, dust]) (s.pts.material as THREE.ShaderMaterial).uniforms.k.value = (h * dpr) / (2 * Math.tan((cam.fov * Math.PI) / 360)); }

// ---------- Angriffe ----------
function strike(a: Actor, t: number) { const f = a.foe!; a.o.shot = t; if (a.kind === 'crypt') fx.after(0.35, () => raise(a, performance.now() / 1000)); a.o.n++; a.m.root.updateWorldMatrix(true, true); fx.attack(a.kind, a.lv, a.m.tip.getWorldPosition(new V()), a.m.root.position.clone(), herd(a).map(q => q.at.clone()), () => f.at.clone(), a.o.n as number); if (a.kind !== 'crypt') herd(a).forEach((q, i) => fx.after(UNITS[a.kind].flight + i * (HOP[a.kind] ?? 0), () => { hit(q.feel, blowOf(a.kind), UNITS[a.kind].rank + (a.lv - 1) * 0.5, q.m.kind, q.at.x - a.m.root.position.x, q.at.z - a.m.root.position.z, q.m.root.rotation.y); if (UNITS[a.kind].burn) q.hot = performance.now() / 1000 + 1.5; if (UNITS[a.kind].race === 2) frost(a, q); })); }
/** Firnvolk: Wer oft genug getroffen ist, steckt im Eis. */
function frost(a: Actor, f: Foe) { const t = performance.now() / 1000; if (t < f.ice || ++f.cold < (UNITS[a.kind].rank > 3 ? 3 : FREEZE.hits)) return; f.cold = 0; f.ice = t + FREEZE.time; fx.encase(f.at, 0.95, FREEZE.time); }
function ult(a: Actor, t: number) {
  const u = UNITS[a.kind].ult, f = a.foe!; a.o.cast = t; const pts = Array.from({ length: u.hits }, (_, i) => (u.aim === 'path' ? new V(0.8 + (i / u.hits) * 3.4, 0, a.z + Math.sin(i * 0.5) * 0.35) : u.aim === 'scatter' ? new V(f.at.x + (Math.random() - 0.5) * 2.6, 0, a.z + (Math.random() - 0.5) * 2.6) : new V(f.at.x, 0, a.z))); fx.ult(a.kind, a.lv, a.m.root.position.clone(), pts);
}
/** Beinhaus: Ein Skelett steigt aus der Erde, läuft zum Gegner, schlägt zu und zerfällt. */
let dead: { m: MinionModel; a: Actor; born: number; step: number }[] = [];
function raise(a: Actor, t: number) { const m = minion(); m.root.position.set(1, -0.9, a.z + 0.1); scene.add(m.root); crowd.add(m.root); dead.push({ m, a, born: t, step: 0 }); fx.rise(new V(1, 0, a.z + 0.1)); }
function march(t: number, dt: number) { dead = dead.filter(b => { const o = b.m.root, age = t - b.born, end = b.a.foe!.at.x - 0.42, go = age > 0.5 && o.position.x < end; if (go) { o.position.x += dt * 0.95; b.step += dt * 8.5; } else b.step += dt * 2; o.position.y = Math.min(0, (age / 0.45 - 1) * 0.9) + Math.abs(Math.sin(b.step)) * 0.04; o.rotation.z = Math.sin(b.step * 0.5) * 0.08; for (const l of b.m.limbs) l.o.rotation.z = Math.sin(b.step + l.phase) * l.amp * (go ? 1 : 0.35); if (go || age < 0.5) return true; b.a.foe!.hurt = 1; fx.debris(fx.chip, o.position.clone().setY(0.45), 6, 1.4, 0.8); scene.remove(o); crowd.remove(o); return false; }); }
let last = performance.now();
function tick(now: number) {
  if ((window as { halt?: boolean }).halt) { requestAnimationFrame(tick); return; }
  if (feld) { field?.frame(now); last = now; requestAnimationFrame(tick); return; }
  const dt = Math.min(0.05, (now - last) / 1000), t = now / 1000; last = now; uTime.value = t;
  for (const a of actors) {
    const def = UNITS[a.kind], can = a.lv >= def.ult.from, since = t - (a.o.cast as number), busy = act === 'spezial' && can; if (a.foe && act === 'angriff' && t - a.o.shot > def.cd) strike(a, t);
    if (a.foe && busy) { const wait = def.ult.delay + def.ult.hits * def.ult.every + 2.6; a.o.energy = Math.min(1, since / wait); if (since > wait) { a.o.energy = 0; ult(a, t); } } else a.o.energy = can ? 1 : 0;
    animate.call(host, a.o, t, dt, now); if (nah) a.o.look = Math.max(-0.14, Math.min(0.14, a.o.look as number));      // aus der Nähe schaut die Figur zur Kamera
    for (const [i, f] of herd(a).entries()) { f.hurt = Math.max(0, f.hurt - dt * 4.5); wear(f.feel, dt, t < f.hot, t < f.ice); if (t > f.ice) f.m.root.position.y = f.floor + walk(f.m, { step: 0, go: 0, turn: 0, hurt: f.hurt, t, id: 3 + i * 5, ...f.feel }) * f.m.root.scale.x; }
  }
  march(t, dt); fx.step(dt); add.step(dt); dust.step(dt); lamp.intensity *= Math.exp(-dt * 9); orbit.autoRotate = spin; orbit.update(dt); scene.updateMatrixWorld(); crowd.sync(); composer.render(); requestAnimationFrame(tick);
}

// ---------- Bedienung ----------
function press(id: string, items: [string, boolean, () => void][]) { const b = $(id); b.replaceChildren(...items.map(([t, on, f]) => { const x = document.createElement('button'); x.type = 'button'; x.textContent = t; x.setAttribute('aria-pressed', String(on)); x.onclick = () => { const at = [...b.children].indexOf(x); f(); (b.children[at] as HTMLElement | undefined)?.focus(); }; return x; })); b.hidden = !items.length; }
function ui() {
  const one = who === 'alle' || feld ? null : UNITS[who], set = (f: () => void, move = true) => () => { f(); show(move); };
  $('name').textContent = feld ? 'Volles Feld' : one ? one.name : RACES[race].name; $('info').textContent = feld ? `${field?.towers ?? ''} Türme auf der Karte Lichtung. ${dicht ? 'Belastungsprobe: Jeder Zaun ist ein Turm.' : 'Drei von jeder Sorte und ein König, dazwischen Zaun.'}` : one ? `${RANKS[one.rank]}. ${one.info}${act === 'spezial' && one.ult.name ? ` ${one.ult.name}: ${one.ult.info}` : ''}` : RACES[race].info;
  press('volk', READY.map(r => [RACES[r].name, race === r, () => (location.hash = (feld ? 'feld-' : '') + plain(RACES[r].name))]));
  press('who', [['Volles Feld', feld, () => (location.hash = 'feld-' + plain(RACES[race].name))], ['Alle', !feld && who === 'alle', () => (location.hash = plain(RACES[race].name))], ...kinds.map(k => [UNITS[k].name, !feld && who === k, () => (location.hash = slug(k))] as [string, boolean, () => void])]);
  press('lv', [...[1, 2, 3].map(l => [`Stufe ${l}`, !trio && lv === l, set(() => { trio = false; lv = l; if (one && l < one.ult.from && act === 'spezial') act = 'ruhe'; }, trio)] as [string, boolean, () => void]), ...(one ? [['Vergleich', trio, set(() => (trio = true))] as [string, boolean, () => void]] : [])]);
  press('act', feld ? [['Ruhe', act === 'ruhe', set(() => (act = 'ruhe'))], ['Welle', act !== 'ruhe', set(() => (act = 'angriff'))]] : one?.rank === 6 ? [] : [['Ruhe', act === 'ruhe', set(() => (act = 'ruhe'))], ['Angriff', act === 'angriff', set(() => (act = 'angriff'))], ...(one?.ult.name ? [['Spezial', act === 'spezial', set(() => { act = 'spezial'; if (lv < one.ult.from) lv = one.ult.from; })] as [string, boolean, () => void]] : [])]);
  if (feld) press('view', [['3 je Sorte', !dicht, set(() => (dicht = false))], ['Alles voll', dicht, set(() => (dicht = true))]]); else press('view', [...(one ? [['Gesicht', nah, set(() => { nah = !nah; spiel = false; act = 'ruhe'; })] as [string, boolean, () => void]] : []), ['Drehen', spin, () => { spin = !spin; ui(); }], ['Schattenriss', riss, set(() => (riss = !riss), false)], ['Wie im Spiel', spiel, set(() => { spiel = !spiel; nah = false; })]]);
}
/** Feine Modelle brauchen einen Moment. Erst den Hinweis zeigen, dann bauen. */
let job = 0;
function show(move = true) { ui(); $('wait').hidden = false; clearTimeout(job); job = window.setTimeout(() => { if (feld) { field ??= new Field($('feld')); field.fill({ race, level: lv, run: act !== 'ruhe', alles: dicht }); field.size(); ui(); } else { build(); if (move) frame(); } $('wait').hidden = true; }, 30); }
function route() { const h = location.hash.slice(1), onto = h.startsWith('feld'), to = READY.find(r => h.replace('feld-', '') === plain(RACES[r].name) || RACES[r].units.some(k => slug(k) === h)); if (to !== undefined) { race = to; kinds = RACES[race].units; } if (feld !== onto) { feld = onto; if (feld) act = 'angriff'; } $('feld').hidden = !feld; el.hidden = feld; document.body.classList.toggle('voll', feld); if (feld) document.body.classList.remove('riss'); if (feld) { trio = false; riss = false; return show(); } size(); const k = kinds.find(q => slug(q) === h); who = k ?? 'alle'; if (!k) trio = false; const d = k && UNITS[k]; if (d && (d.rank === 6 || (act === 'spezial' && (!d.ult.name || lv < d.ult.from)))) act = 'ruhe'; if (!k && act === 'spezial') act = 'ruhe'; show(); }
addEventListener('hashchange', route); addEventListener('resize', () => { if (feld) field?.size(); else { size(); frame(); } }); route(); requestAnimationFrame(tick);
/** Zum Messen: `platz` nennt den Platz jeder gezeigten Figur in Feldern, ohne Sockel, Leuchten und Auren. `bau` nennt Bauzeit und Dreiecke je Feinheit. */
Object.assign(window, { feld: (level: number, alles: boolean, run: boolean, frames: number, volk = race) => { race = volk; feld = true; el.hidden = true; $('feld').hidden = false; field ??= new Field($('feld')); field.fill({ race, level, alles, run }); field.size(); for (let i = 0; i < frames; i++) field.board.frame(performance.now() + i * 250, 0.25); return field; }, bau: (race: number, level: number) => (Object.keys(UNITS) as FolkKind[]).filter(k => UNITS[k].race === race).map(kind => { const t0 = performance.now(), f = folk(kind, level, 5).root.userData.fine as Fine, out: (string | number)[] = [kind, Math.round(performance.now() - t0)]; for (const q of [0, 1, 2]) { const t = performance.now(), m = f.make(q); let n = 0; for (const g of m.values()) n += (g.index?.count ?? g.attributes.position.count) / 3; out.push(Math.round(performance.now() - t), Math.round(n)); } return out; }), platz: () => actors.map(a => { const b = new THREE.Box3(), q = new THREE.Box3(), rows: Record<string, number[]> = {}; a.m.root.updateWorldMatrix(true, true); const walkIn = (o: THREE.Object3D, n: string) => { const j = Object.entries(a.m.J).find(e => e[1] === o)?.[0] ?? n; if (o instanceof THREE.Mesh && o.name.endsWith('/s') && !o.name.startsWith('fuss')) { q.setFromObject(o, true); b.union(q); const r = (rows[j] ??= [9, -9, 9, -9]); r[0] = Math.min(r[0], q.min.x); r[1] = Math.max(r[1], q.max.x); r[2] = Math.min(r[2], q.min.z - a.z); r[3] = Math.max(r[3], q.max.z - a.z); } for (const c of o.children) walkIn(c, j); }; walkIn(a.m.body, 'hip'); return { kind: a.kind, lv: a.lv, x: [b.min.x, b.max.x], z: [b.min.z - a.z, b.max.z - a.z], hoch: b.max.y, rows }; }) });
