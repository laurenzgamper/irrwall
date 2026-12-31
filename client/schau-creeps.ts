// Schauraum für die Gegner: alle 15 Wellen, jede Art einzeln oder die ganze Welle im echten Abstand.
// Modelle, Gang, Tod und Licht kommen unverändert aus dem Spiel. Hier steht nur die Bühne.
import './schau-creeps.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { CREEPS, CREEP_KINDS, WAVES, HP_GROWTH, EARLY, DIFFICULTY, LANE_HP } from '../shared/config.ts';
import type { CreepKind } from '../shared/config.ts';
import { renderer } from './gfx/multidraw.ts';
import { walk, pace } from './gfx/creeps.ts';
import type { Blow, CreepModel } from './gfx/creeps.ts';
import { feel, strike, wear } from './gfx/blows.ts';
import type { Feel } from './gfx/blows.ts';
import { GEGNER, creep, guise, tierOf, tiers } from './gfx/gegner.ts';
import { frueher } from './gfx/frueher.ts';
import type { Tier } from './gfx/brut.ts';
import { vary, shade, aside } from './gfx/vielfalt.ts';
import type { Fine } from './gfx/models.ts';
import { Crowd } from './gfx/crowd.ts';
import { FX, Sparks } from './gfx/fx.ts';
import { makeLights, uTime } from './gfx/world.ts';
import { glow, smoke, grass } from './gfx/paint.ts';
import { Board, SIZE, luck, tinge } from './scene.ts';

const V = THREE.Vector3, $ = (id: string) => document.getElementById(id)!;
type Act = 'laufen' | 'stehen' | Blow | 'tod';
/** Womit man den Gegner treffen kann. */
const HITS: [string, Blow][] = [['Wucht', 'stoss'], ['Feuer', 'feuer'], ['Dornen', 'dorn'], ['Kälte', 'kalt'], ['Tritt', 'stampf'], ['Seele', 'seele']], hitting = () => HITS.some(h => h[1] === act);
/** Ein Gegner auf der Bühne. `at` ist in der ganzen Welle der Zeitpunkt, zu dem er kommt. */
interface Actor { id: number; kind: CreepKind; tier: Tier | 0; m: CreepModel; scale: number; x: number; z: number; at: number; step: number; go: number; feel: Feel; hot: number; next: number; blow: boolean; state: 'da' | 'fällt' | 'weg'; lane?: THREE.Texture }
const MANY: Record<CreepKind, string> = { kobold: 'Kobolde', imp: 'Wichtel', wolf: 'Wölfe', troll: 'Trolle', harpy: 'Harpyien', ogre: 'Oger', king: 'Moorkönige' };
/** So viel Breite bekommt jede Art, wenn mehrere nebeneinander stehen. */
const WIDE: Record<CreepKind, number> = { kobold: 1.25, imp: 1.05, wolf: 1.3, troll: 1.6, harpy: 2.6, ogre: 2.4, king: 2.4 };
const WAY = 11;                              // halbe Länge des Wegs, den die ganze Welle läuft
/** Neben den Modellen im Spiel stehen zum Vergleich die früheren. `wer` sagt, welche davon zu sehen sind. */
let wer: 'beide' | 'frueher' | 'neu' = 'beide', eine: Tier | 0 = 0, bunt = true, wave = 0, only: CreepKind | null = null, all = false, act: Act = 'laufen', spin = false, riss = false, spiel = false, nah = false;
const kinds = (): CreepKind[] => (wave ? CREEP_KINDS.filter(k => WAVES[wave - 1].groups.some(g => g.kind === k)) : CREEP_KINDS);
const count = (w: number, k: CreepKind) => WAVES[w - 1].groups.reduce((n, g) => n + (g.kind === k ? g.n : 0), 0);
/** Lebenspunkte allein auf Normal, gerechnet wie `creepHp` in sim.ts. */
const life = (w: number, k: CreepKind) => Math.round(CREEPS[k].hp * HP_GROWTH ** (w - 1) * (EARLY[w - 1] ?? 1) * DIFFICULTY[1].hp * LANE_HP[0]);

// ---------- Bühne ----------
const el = $('stage'), R = renderer(), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(38, 1, 0.1, 170);
R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.12; el.append(R.domElement);
const L = makeLights(scene), sky = scene.background, fog = scene.fog; for (const l of [L.portal, L.well, ...L.fires]) l.intensity = 0;
L.sun.position.set(5.5, 13, 9);              // Im Spiel kommt die Sonne von links vorn. Hier steht die Kamera bei +X, also dreht das Licht mit.
for (const o of scene.children) if (o instanceof THREE.DirectionalLight && o !== L.sun) o.position.set(-10, 6, -8);
const paint = (w: number, h: number, f: (c: CanvasRenderingContext2D) => void) => { const e = document.createElement('canvas'); e.width = w; e.height = h; f(e.getContext('2d')!); return new THREE.CanvasTexture(e); };
const round = paint(256, 256, c => { const g = c.createRadialGradient(128, 128, 40, 128, 128, 128); g.addColorStop(0, '#fff'); g.addColorStop(1, '#000'); c.fillStyle = g; c.fillRect(0, 0, 256, 256); });
/** Weicher Rand für die Wegstreifen, an den Enden länger als an den Seiten. */
const soft = paint(256, 64, c => { const p = c.createImageData(256, 64); for (let y = 0; y < 64; y++) for (let x = 0; x < 256; x++) { const e = Math.min(1, Math.min(x, 255 - x) / 80) * Math.min(1, Math.min(y, 63 - y) / (18 + 5 * Math.sin(x * 0.12))), v = 235 * e * e * (3 - 2 * e); p.data.set([v, v, v, 255], (y * 256 + x) * 4); } c.putImageData(p, 0, 0); });
const turf = grass(); turf.wrapS = turf.wrapT = THREE.RepeatWrapping; turf.repeat.set(5, 5);
const floor = new THREE.Mesh(new THREE.CircleGeometry(9, 64), new THREE.MeshStandardMaterial({ map: turf, alphaMap: round, transparent: true, roughness: 1 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
const composer = new EffectComposer(R, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 })), bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.34, 0.6, 1.0); composer.addPass(new RenderPass(scene, cam)); composer.addPass(bloom); composer.addPass(new OutputPass());
const add = new Sparks(3000, true, glow()), dust = new Sparks(1800, false, smoke()); scene.add(add.pts, dust.pts);
const orbit = new OrbitControls(cam, R.domElement); orbit.enableDamping = true; orbit.minDistance = 0.8; orbit.maxDistance = 45; orbit.maxPolarAngle = 1.56; orbit.autoRotateSpeed = 2.4;
let crowd = new Crowd(scene), actors: Actor[] = [], lanes: THREE.Mesh[] = [], broad = 1, high = 1, clock = 0, round0 = 1;
const fx = new FX({ scene, cam, add, dust, draw: o => crowd.add(o), undraw: o => crowd.remove(o), flash: () => {}, light: () => {}, foes: () => [], pull: () => {}, blast: () => {} });

/** Der Tod kommt direkt aus dem Spielfeld, damit beide nie auseinanderlaufen. */
interface Fade { t: number; dur: number; f: (k: number) => void; end?: () => void }
const gone = (Board.prototype as unknown as { gone(c: unknown, s: unknown): void }).gone;
const host = { map: { exit: 0 }, rate: 1, interval: 50, lives: 0, world: { well: new V() }, creeps: new Map(), add, dust, fx, menu: true, blastT: 9, blastS: 0, blastP: new V(), fades: [] as Fade[], deaths: [] as number[], noise() {}, onLeak() {}, gonePart: (o: THREE.Object3D) => { const a = actors.find(q => q.m.root === o); if (a) { a.state = 'weg'; a.next = clock + 0.5; o.visible = false; } } };
function die(a: Actor) {
  a.state = 'fällt'; a.blow = !a.blow; const p = a.m.root.position; host.blastT = a.blow ? 9 : 0; host.blastS = 1.1; host.blastP.set(p.x + 0.7, 0, p.z + 0.1);     // abwechselnd umkippen und wegfliegen
  gone.call(host, { id: a.id, view: { kind: a.kind, burning: false, x: 0, y: 0 }, m: a.m, x: 0, y: 0, scale: a.scale, top: a.m.h }, { lv: 0 });
}

// ---------- Aufstellen ----------
type Cast = [CreepKind, Tier | 0];
/** Wer einzeln auf der Bühne steht. Die Fassungen im Spiel kommen rechts neben das frühere Modell. Sind alle Arten da, steht jede nur einmal. */
const cast = (): Cast[] => (only ? [only] : kinds()).flatMap((k): Cast[] => { const t = !tiers(k).length ? [] : wave ? [tierOf(k, wave)] : only ? (eine ? [eine] : tiers(k)) : [1 as Tier]; return wer === 'frueher' || !t.length ? [[k, 0]] : wer === 'neu' || (!wave && !only) ? t.map((q): Cast => [k, q]) : [[k, 0], ...t.map((q): Cast => [k, q])]; });
/** Name im Link, etwa #wichtel. */
const slug = (k: CreepKind) => CREEPS[k].name.toLowerCase().replace('ö', 'oe');
/** Wellen, in denen eine Fassung kommt. */
const waves = (k: CreepKind, t: Tier) => WAVES.flatMap((_, i) => (count(i + 1, k) && tierOf(k, i + 1) === t ? [i + 1] : [])).join(', ');
function build() {
  fx.clear(); host.fades = []; for (const a of actors) scene.remove(a.m.root); for (const o of lanes) { scene.remove(o); o.geometry.dispose(); const m = o.material as THREE.MeshStandardMaterial; m.map?.dispose(); m.dispose(); } lanes = [];
  for (const o of scene.children.filter(o => o instanceof THREE.BatchedMesh)) { scene.remove(o); (o as THREE.BatchedMesh).dispose(); }
  crowd = new Crowd(scene); actors = []; clock = 0; high = 0;
  const put = (kind: CreepKind, id: number, x: number, z: number, at: number, q: number, tier: Tier | 0) => {
    const m = tier ? creep(kind, tier) : frueher(kind), boss = kind === 'ogre' || kind === 'king', scale = SIZE[kind] * (tier ? GEGNER[kind].grown[tier - 1] : 1) * (boss ? 1 : at < 0 ? 1.01 : 0.9 + luck(id, 8) * 0.22), a: Actor = { id, kind, tier, m, scale, x, z, at, step: luck(id, 3) * 6, go: 0, feel: feel(), hot: 0, next: 1.2 + (id % 7) * 0.25, blow: false, state: 'da' };
    m.root.scale.setScalar(scale); m.root.position.set(x, 0, z); scene.add(m.root); crowd.add(m.root, tier && at >= 0 && bunt ? shade(id) : tinge(id), (m.root.userData.fine as Fine).low); if (tier && at >= 0 && bunt) vary(m, id); if (q) crowd.refine(m.root, (m.root.userData.fine as Fine).make(q)); high = Math.max(high, m.h * scale + (CREEPS[kind].fly ? 0.95 : 0)); actors.push(a); return a;
  };
  if (all && wave) {
    let id = 1; round0 = 0; for (const g of WAVES[wave - 1].groups) for (let i = 0; i < g.n; i++) { const at = (g.delay ?? 0) + i * g.gap; if (only && g.kind !== only) continue; put(g.kind, id, -WAY, (CREEPS[g.kind].fly ? [-2, 2, 0][id % 3] : 0) + (bunt && wer !== 'frueher' ? aside(id, g.kind) : 0), at, g.n > 30 ? 0 : 1, wer === 'frueher' ? 0 : bunt ? guise(g.kind, wave, id) : tierOf(g.kind, wave)); id++; round0 = Math.max(round0, at + (2 * WAY) / CREEPS[g.kind].speed); }
    clock = Math.min(9, Math.min(...actors.map(a => a.at)) + WAY * 1.25 / Math.max(...actors.map(a => CREEPS[a.kind].speed))); broad = 2; lane(null, 0, 0, 2 * WAY + 1, 1.7);
  } else {
    const list = cast(), cut = list.length > 4 && el.clientWidth <= 760 ? 4 : list.length, sum = (l: Cast[]) => l.reduce((n, [k]) => n + WIDE[k], 0), rows = [list.slice(0, cut), list.slice(cut)]; broad = Math.max(...rows.map(sum));
    rows.forEach((row, r) => { let from = sum(row) / 2; for (const [k, tier] of row) { const z = from - WIDE[k] / 2, x = r * -2.4; from -= WIDE[k]; const a = put(k, 1 + CREEP_KINDS.indexOf(k), x, z, -1, spiel ? 1 : list.length > 1 ? 2 : 3, tier); lane(a, x, z, list.length > 4 && cut < list.length ? 2.3 : 5.5, WIDE[k] * 0.86); } });
  }
  const far = all && wave ? WAY : 7; Object.assign(L.sun.shadow.camera, { left: -far, right: far, top: far, bottom: -far }); L.sun.shadow.camera.updateProjectionMatrix(); floor.scale.setScalar(all && wave ? 1.45 : 1); dress();
}
/** Wegstreifen unter dem Gegner. Er zieht so schnell vorbei, wie der Gegner läuft, darum bleiben die Füsse am Boden haften. */
function lane(a: Actor | null, x: number, z: number, long: number, wide: number) {
  const t = turf.clone(); t.repeat.set(long / 3.6, wide / 3.6); t.needsUpdate = true; const o = new THREE.Mesh(new THREE.PlaneGeometry(long, wide), new THREE.MeshStandardMaterial({ map: t, alphaMap: soft, color: 0xffa878, transparent: true, roughness: 1, depthWrite: false })); o.rotation.x = -Math.PI / 2; o.position.set(x, 0.012, z); o.receiveShadow = true; o.renderOrder = 1; o.userData.long = long; scene.add(o); lanes.push(o); if (a) a.lane = t;
}
/** Schattenriss: alles schwarz vor hellem Grund. */
function dress() {
  scene.overrideMaterial = riss ? new THREE.MeshBasicMaterial({ color: 0x0a0508 }) : null; scene.background = riss ? new THREE.Color(0xf0c890) : sky; scene.fog = riss ? null : fog;
  floor.visible = add.pts.visible = dust.pts.visible = bloom.enabled = !riss; for (const o of lanes) o.visible = !riss; document.body.classList.toggle('riss', riss);
}
/** Stellt die Kamera so, dass alles ins Bild passt. */
function frame() {
  const w = el.clientWidth, h = el.clientHeight, small = w <= 760, half = Math.tan((cam.fov * Math.PI) / 360), look = (az: number, pitch: number, d: number) => { cam.position.set(Math.cos(az) * Math.cos(pitch) * d, Math.sin(pitch) * d, Math.sin(az) * Math.cos(pitch) * d).add(orbit.target); orbit.update(); };
  if (nah && actors.length > 1) { const p = new V(), q = new V(); for (const a of actors) { pose(a, 0); a.m.root.updateWorldMatrix(true, true); p.add(a.m.J.head.getWorldPosition(q)); } orbit.target.copy(p.divideScalar(actors.length)).setY(p.y + 0.05); look(-0.2, 0.1, ((broad + 0.1) / (2 * half * (w / h) * (small ? 0.94 : (w - 270) / w))) + 0.3); return; }
  if (nah && actors.length === 1) { const a = actors[0]; pose(a, 0); a.m.root.updateWorldMatrix(true, true); a.m.J.head.getWorldPosition(orbit.target); orbit.target.y += (a.kind === 'troll' ? -0.2 : 0.1) * a.scale; orbit.target.x += 0.12 * a.scale; look(-0.45, 0.1, (a.kind === 'king' ? 3 : a.kind === 'ogre' ? 2.6 : a.kind === 'troll' ? 2 : 1.6) * Math.max(1, 0.95 / cam.aspect)); return; }
  if (all && wave) { orbit.target.set(spiel ? 0 : 1, 0.4, 0); look(spiel ? -1.2 : -0.85, spiel ? 0.84 : 0.36, spiel ? 22 : small ? 15 : 11.5); return; }
  const rows = new Set(actors.map(a => a.x)).size > 1, free = small ? 0.94 : (w - 270) / w, d = spiel ? 22 : Math.max((high + 0.3) / (small ? 0.46 : 0.6) / (2 * half), (broad + 0.2) / (2 * half * (w / h) * free)) + 0.7;
  orbit.target.set(rows ? -1.2 : 0, spiel ? 0.5 : high * (small ? 0.36 : 0.45), 0); look(actors.length > 1 ? -0.14 : -0.6, spiel ? 0.84 : rows ? 0.5 : 0.2, d);
}
function size() { const w = el.clientWidth, h = el.clientHeight, dpr = Math.min(2, devicePixelRatio); R.setPixelRatio(dpr); R.setSize(w, h); composer.setPixelRatio(dpr); composer.setSize(w, h); cam.aspect = w / h; if (w > 760) cam.setViewOffset(w, h, -120, 0, w, h); else cam.clearViewOffset(); cam.updateProjectionMatrix(); for (const s of [add, dust]) (s.pts.material as THREE.ShaderMaterial).uniforms.k.value = (h * dpr) / (2 * Math.tan((cam.fov * Math.PI) / 360)); }

// ---------- Bewegung ----------
function pose(a: Actor, dt: number) {
  const def = CREEPS[a.kind], o = a.m.root, run = act !== 'stehen' || (all && !!wave); a.go += ((run ? 1 : 0) - a.go) * (1 - Math.exp(-dt * 6)); if (!dt) a.go = run ? 1 : 0;
  a.step += def.speed * a.go * dt * pace(a.m, a.scale); wear(a.feel, dt, clock < a.hot);
  o.position.y = (def.fly ? 0.95 + Math.sin(clock * 1.1 + a.id) * 0.07 : 0) + walk(a.m, { step: a.step, go: a.go, turn: 0, hurt: 0, t: clock, id: a.id, ...a.feel }) * a.scale; if (a.lane) a.lane.offset.x = (a.lane.offset.x + (def.speed * a.go * dt) / 3.6) % 1;
}
let last = performance.now();
function tick(now: number) {
  requestAnimationFrame(tick); const dt = Math.min(0.05, (now - last) / 1000); last = now; uTime.value = now / 1000; clock += dt;
  if (all && wave) for (const a of actors) {
    const speed = CREEPS[a.kind].speed, x = -WAY + ((clock % round0) - a.at) * speed, on = x > -WAY && x < WAY; a.m.root.visible = on; if (!on) continue;
    pose(a, dt); a.m.root.position.x = x; a.m.root.scale.setScalar(a.scale * Math.min(1, (WAY - Math.abs(x)) * 0.8));
  } else for (const a of actors) {
    if (a.state === 'weg' && clock > a.next) { const o = a.m.root; a.state = 'da'; a.next = clock + 1.6; o.visible = true; o.position.set(a.x, 0, a.z); o.rotation.set(0, 0, 0); o.scale.setScalar(a.scale); }
    if (a.state !== 'da') continue; if (clock > a.next && hitting()) { a.blow = !a.blow; strike(a.feel, act as Blow, 2, a.kind, a.blow ? -1 : -0.4, a.blow ? 0.2 : -1, 0); if (act === 'feuer') a.hot = clock + 2; a.next = clock + (act === 'feuer' ? 3 : 1.3); } pose(a, dt); if (clock > a.next && act === 'tod') die(a);
  }
  if (actors.length === 1 && !all && actors[0].state === 'da') turf.offset.x = (turf.offset.x + (CREEPS[actors[0].kind].speed * actors[0].go * dt * 5) / 18) % 1;
  for (const q of host.fades) { q.t += dt; if (q.t > 0) q.f(Math.min(1, q.t / q.dur)); if (q.t >= q.dur) q.end?.(); } host.fades = host.fades.filter(q => q.t < q.dur);
  fx.step(dt); add.step(dt); dust.step(dt); orbit.autoRotate = spin; orbit.update(dt); scene.updateMatrixWorld(); crowd.sync(); composer.render();
}

// ---------- Bedienung ----------
type Item = [text: string, on: boolean, f: () => void];
function press(id: string, items: Item[]) { const b = $(id); b.replaceChildren(...items.map(([t, on, f]) => { const x = document.createElement('button'); x.type = 'button'; x.textContent = t; x.setAttribute('aria-pressed', String(on)); x.onclick = () => { const at = [...b.children].indexOf(x); f(); (b.children[at] as HTMLElement | undefined)?.focus(); }; return x; })); b.hidden = !items.length; }
function ui() {
  const set = (f: () => void, move = true) => () => { f(); show(move); }, k = kinds(), one = only ?? (k.length === 1 ? k[0] : null), group = all && !!wave, shown = only ? [only] : k, draft = shown.filter(q => GEGNER[q]), e = one && GEGNER[one], wechsel = !!wave || !!only;
  const neu = wer !== 'frueher' && draft.length ? (wave ? ` Fassung: ${draft.map(q => `${CREEPS[q].name} als ${GEGNER[q].names[tierOf(q, wave) - 1]}`).join(', ')}.${wer === 'beide' && !group ? ' Links steht jeweils der frühere.' : ''}` : '') : '';
  $('name').textContent = wave ? `Welle ${wave}: ${WAVES[wave - 1].title}` : one ? CREEPS[one].name : 'Alle Arten';
  $('info').textContent = wave ? shown.map(q => { const n = count(wave, q); return `${n} ${n === 1 ? CREEPS[q].name : MANY[q]} mit ${n === 1 ? '' : 'je '}${life(wave, q)} Leben`; }).join(', ') + '. Allein auf Normal.' + neu
    : one ? (e && wer !== 'frueher' ? `${wer === 'beide' ? 'Links der frühere. ' : ''}${e.names.length > 1 && !eine ? 'Fassungen: ' : 'Fassung: '}${tiers(one).filter(t => !eine || t === eine).map(t => `${e.names[t - 1]} (Welle ${waves(one, t)})`).join(', ')}.` : `Kommt in Welle ${WAVES.flatMap((_, i) => (count(i + 1, one) ? [i + 1] : [])).join(', ')}.`)
    : draft.length && wer !== 'frueher' ? `So laufen sie im Spiel. Wähle unten eine Art, um sie neben der früheren zu sehen.` : 'Die früheren Modelle im Grössenvergleich.';
  press('wave', [['Alle Arten', !wave, () => (location.hash = 'alle')], ...WAVES.map((w, i): Item => [`${i + 1}  ${w.title}`, wave === i + 1, () => (location.hash = `welle-${i + 1}`)])]);
  press('kind', k.length > 1 ? [['Alle', !only, wave ? set(() => { only = null; nah = false; }) : () => (location.hash = 'alle')], ...k.map((q): Item => [CREEPS[q].name, only === q, wave ? set(() => (only = q)) : () => (location.hash = slug(q))])] : []);
  press('neu', !draft.length ? [] : [...(group || !wechsel ? [] : [['Beide', wer === 'beide', set(() => { wer = 'beide'; eine = 0; })] as Item]), ['Früher', wer === 'frueher', set(() => (wer = 'frueher'))], ...(!wave && only ? tiers(only).map((q): Item => [e!.names[q - 1], wer === 'neu' && eine === q, set(() => { wer = 'neu'; eine = q; })]) : [['Neu', wer === 'neu' || ((group || !wechsel) && wer === 'beide'), set(() => (wer = 'neu'))] as Item])]);
  press('act', group ? [] : ([['Laufen', 'laufen'], ['Stehen', 'stehen'], ...HITS, ['Tod', 'tod']] as [string, Act][]).map(([t, v]): Item => [t, act === v, () => { act = v; for (const a of actors) a.next = clock + 0.3; ui(); }]));
  press('view', [...(wave ? [['Ganze Welle', all, set(() => { all = !all; nah = false; })] as Item] : []), ...(one && !group ? [['Gesicht', nah, set(() => { nah = !nah; spiel = false; act = 'stehen'; })] as Item] : []), ...(group && draft.length && wer !== 'frueher' ? [['Variation', bunt, set(() => (bunt = !bunt), false)] as Item] : []), ['Drehen', spin, () => { spin = !spin; ui(); }], ['Schattenriss', riss, set(() => (riss = !riss), false)], ['Wie im Spiel', spiel, set(() => { spiel = !spiel; nah = false; })]]);
}
/** Feine Modelle brauchen einen Moment. Erst den Hinweis zeigen, dann bauen. */
let job = 0;
function show(move = true) { ui(); $('wait').hidden = false; clearTimeout(job); job = window.setTimeout(() => { build(); if (move) frame(); $('wait').hidden = true; }, 30); }
function route() {
  const h = location.hash.slice(1), n = Number(/^welle-(\d+)$/.exec(h)?.[1] ?? 0); wave = n <= WAVES.length ? n : 0;
  eine = 0; if (wer === 'neu') wer = 'beide'; only = wave ? null : CREEP_KINDS.find(k => slug(k) === h) ?? null; if (!only && kinds().length > 1) nah = false;
  show(); $('wave').children[wave]?.scrollIntoView({ block: 'nearest', inline: 'center' });
}
addEventListener('hashchange', route); addEventListener('resize', () => { size(); frame(); }); size(); route(); requestAnimationFrame(tick);
/** Zum Messen: Dreiecke je Feinheit, zuerst das frühere Modell, dann jede Fassung, je zuerst die einfachste Form. */
Object.assign(window, { bau: (k: CreepKind) => [frueher(k), ...tiers(k).map(t => creep(k, t))].map(m => [-1, 0, 1, 2, 3].map(q => { let n = 0; const f = m.root.userData.fine as Fine; for (const g of (q < 0 ? f.low! : f.make(q)).values()) n += (g.index?.count ?? g.attributes.position.count) / 3; return n; })) });
/** Zum Messen: Rechenzeit je Bild ohne Zeichnen in Millisekunden, dazu Zeichenaufrufe und Dreiecke des letzten Bilds. */
Object.assign(window, { mess: (n = 60) => { const t = performance.now(); for (let i = 0; i < n; i++) { for (const a of actors) pose(a, 0.016); scene.updateMatrixWorld(); crowd.sync(); } const ms = (performance.now() - t) / n; R.info.autoReset = false; R.info.reset(); composer.render(); const { calls, triangles } = R.info.render; R.info.autoReset = true; return { gegner: actors.length, ms: +ms.toFixed(2), calls, triangles }; } });
