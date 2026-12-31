// Das Spielfeld in 3D. Kennt keine Regeln: es zeigt Spielstände und meldet Klicks.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RACES, UNITS, CREEPS, HIGH, HOP, MAX_LEVEL } from '../shared/config.ts';
import { renderer } from './gfx/multidraw.ts';
import { W, H, MAPS, VOID, mayBuild } from '../shared/maps.ts';
import type { GameMap } from '../shared/maps.ts';
import type { UnitKind, FolkKind } from '../shared/config.ts';
import { decodeCreeps, decodeShots, decodeCasts, decodeMinions, decodeUnits, decodeWalls, flow, pathCells, bridgeShut, unitRange, helpRange, hops, beyond, buffsAt, colOf, rowOf, isBoss } from '../shared/sim.ts';
import type { CreepView, MinionView, Snapshot, UnitView } from '../shared/sim.ts';
import { log, mark, laneFlag, fine, TEAM } from './gfx/models.ts';
import type { Fine } from './gfx/models.ts';
import { walk, pace } from './gfx/creeps.ts';
import { GEGNER, cast, creep, creepKnown, guise } from './gfx/gegner.ts';
import { aside, shade, vary } from './gfx/vielfalt.ts';
import type { Blow, CreepModel } from './gfx/creeps.ts';
import { blowOf, feel, strike, wear } from './gfx/blows.ts';
import type { Feel } from './gfx/blows.ts';
import { folk, minion, drive } from './gfx/folk.ts';
import type { FolkModel, MinionModel } from './gfx/folk.ts';
import { FX, Sparks, C, any, rr, FIRE, MAGE, AQUA, GOLD, DUST, HAZE, HUE, HOT, HOP as HOP_T } from './gfx/fx.ts';
import { Crowd, Bars } from './gfx/crowd.ts';
import { Playback } from './playback.ts';
import { makeWorld, makeLights, center, extent, LEDGE, X, Z, uTime, uFog } from './gfx/world.ts';
import type { World, Lights } from './gfx/world.ts';
import { glow, smoke } from './gfx/paint.ts';
import { LEVELS } from './quality.ts';
import type { Level } from './quality.ts';

export type Tool = UnitKind | 'ping' | null;
interface CreepObj { id: number; /** So weit läuft er neben der Mitte des Wegs. */ side: number; view: CreepView; m: CreepModel; barW: number; x: number; y: number; step: number; yaw: number; scale: number; seen: boolean; top: number; go: number; turn: number; hurt: number; feel: Feel; ice?: THREE.Mesh }
/** Eine Figur auf dem Feld. `shot` und `cast` sind die Zeiten des letzten Angriffs und der letzten Spezialattacke. */
interface FolkObj { m: FolkModel; key: string; kind: FolkKind; lv: number; cell: number; born: number; aim: number; /** Ab wann sie sich wieder in die Ruhelage dreht. */ home: number; shot: number; n: number; cast: number; ring?: THREE.Mesh; energy: number; ph: number; grown: number; halo?: THREE.Mesh; next: number; look: number; lean: number; lookNow: number; leanNow: number; buffed: boolean; tall: number; wide: number }
interface Bones { m: MinionModel; x: number; z: number; step: number; yaw: number; born: number }
export const SIZE: Record<string, number> = { kobold: 0.8, imp: 0.74, wolf: 0.86, troll: 0.86, harpy: 0.86, ogre: 1.0, king: 1.12 };
const V = THREE.Vector3;
/** Kamera: weiter Winkel und flacher Blick, damit das Land in die Tiefe geht. */
const FOV = 38, HALF = Math.tan((FOV * Math.PI) / 360), PITCH = 0.84;
/** Federn für Schlag, Ausholen, Aufladen und Ruhe. */
const STRIKE = { k: 900, z: 0.6 }, WIND = { k: 95, z: 0.95 }, CAST = { k: 170, z: 0.72 }, REST = { k: 60, z: 0.7 };

/** Fester Zufall von 0 bis 1 für ein Feld oder einen Gegner, damit im Koop alle dasselbe sehen. */
export const luck = (id: number, salt: number) => { const v = Math.sin(id * 127.1 + salt * 311.7) * 43758.5453; return v - Math.floor(v); };
/** Jede Figur ist etwas heller, dunkler, wärmer oder kühler. */
export const tinge = (id: number, lv = 2) => { const k = (0.9 + luck(id, 9) * 0.16) * [0.86, 1, 1.14][lv - 1], w = (luck(id, 10) - 0.5) * 0.12; return new THREE.Color(k * (1 + w), k, k * (1 - w)); };
/** Ab dieser Höhe in Bildpunkten lohnt sich die nächstfeinere Stufe. */
const FINE_AT = [46, 130, 300];
/** Gegner kommen in Scharen und sind schon grob recht fein. Darum steigen sie erst auf, wenn sie grösser im Bild sind. Ohne Schatten, also auf der tiefsten Grafikstufe, zeigen sie ihre einfachste Form. */
const CREEP_FINE = 0.5;
/** Bäume, Felsen und Bauwerke entstehen einmal je Karte und behalten ihre Feinheit. */
const WORLD_FINE = 1;
export class Board {
  tool: Tool = null; selected = -1; mySlot = 0; insets = { top: 0, bottom: 0, left: 0, right: 0 }; /** Kleiner Bildschirm mit Fingerbedienung: feinere Bildpunkte, weniger Vorrat im Speicher. */ handy = false; interval = 50; /** So viel schneller läuft die Welle. Bewegung und Effekte folgen dieser Spielzeit (`clock`), Kamera, Licht und Oberfläche der Uhr. */ rate = 1; menu = true; private q: Level = LEVELS[3];
  onTap: (cell: number, paint: boolean) => void = () => {}; onLeak: () => void = () => {}; onHover: (cell: number) => void = () => {}; onCancel: () => void = () => {};
  units: UnitView[] = []; blocked = new Uint8Array(W * H); routes: number[][] = []; map: GameMap = MAPS[1]; private online: boolean[] = [true]; private open = -1;
  el: HTMLElement; renderer: THREE.WebGLRenderer; scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(FOV, 1, 2, 170); world!: World; private lights: Lights; private worlds = new Map<number, World>();
  private composer: EffectComposer; private bloom: UnrealBloomPass; private film = new Playback<{ c: Map<number, CreepView>; m: Map<number, MinionView> }>();
  creeps = new Map<number, CreepObj>(); private folk = new Map<number, FolkObj>(); fx: FX;
  private fades: { o: THREE.Object3D; t: number; dur: number; f: (k: number) => void; end?: () => void }[] = [];
  private add: Sparks; private dust: Sparks; private logs: THREE.InstancedMesh[]; private wisps: THREE.Points; private dirtC: HTMLCanvasElement; private dirtT: THREE.CanvasTexture; private gridM: THREE.Mesh; private ring: THREE.Mesh; private disc: THREE.Mesh; private pad: THREE.Mesh;
  private ghost = new THREE.Group(); private ghostKey = ''; private ghostOk = new THREE.MeshBasicMaterial({ color: 0x9dff8a, transparent: true, opacity: 0.55, depthWrite: false }); private ghostNo = new THREE.MeshBasicMaterial({ color: 0xff5a48, transparent: true, opacity: 0.55, depthWrite: false });
  private lastUn = '-'; private lastSeq = -1; private lastCast = -1; private kingLights: THREE.PointLight[] = []; private flashAt = 0; private pulled: { p: THREE.Vector3; r: number; k: number } | null = null; private blastP = new THREE.Vector3(); private blastS = 0; private blastT = 0; private deaths: number[] = []; private calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  onStreak: (n: number) => void = () => {}; onShout: (cell: number, kind: FolkKind) => void = () => {};
  /** Name des Geräuschs, Stufe und Ort von -1 (Portal) bis 1 (Quelle). */
  onSound: (name: string, lv: number, x: number, vol: number) => void = () => {};
  hover = -1; private painting = false; private lastPaint = -1; private lives = 20; private pingSeen = new Map<number, number>(); private last = performance.now(); private glowT = glow(); private view = { x: 0, z: 0, zoom: 1, yaw: 0 }; private goal: { x: number; z: number; zoom: number; slow?: boolean } | null = null; private gridKey = ''; private gridC = document.createElement('canvas'); private gridT = new THREE.CanvasTexture(this.gridC); private gridH = new THREE.Group(); private tileM!: THREE.MeshBasicMaterial; private signs = new THREE.Group(); private bars: Bars; private crowd: Crowd; private lightPool: THREE.PointLight[] = []; private keys = new Set<string>(); private frames = 0;

  constructor(el: HTMLElement) {
    this.el = el; this.renderer = renderer(location.hash === '#ersatz'); const R = this.renderer; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.12; el.append(R.domElement);
    this.scene.matrixWorldAutoUpdate = false; this.lights = makeLights(this.scene);
    this.composer = new EffectComposer(R, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 })); this.composer.addPass(new RenderPass(this.scene, this.cam)); this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.34, 0.6, 1.0); { const h = this.bloom.materialHighPassFilter, a = 'vec4 texel = texture2D( tDiffuse, vUv );'; h.fragmentShader = h.fragmentShader.replace(a, a + ' if (!(texel.r + texel.g + texel.b < 200.)) texel = vec4(1.);'); } this.composer.addPass(this.bloom); this.composer.addPass(new OutputPass()); { const b = this.bloom, g = new THREE.PlaneGeometry(); g.deleteAttribute('normal'); for (const m of [b.materialHighPassFilter, ...b.separableBlurMaterials, b.compositeMaterial, b.blendMaterial]) this.glare.add(new THREE.Mesh(g, m)); }
    this.add = new Sparks(7000, true, this.glowT); this.dust = new Sparks(1800, false, smoke()); this.scene.add(this.add.pts, this.dust.pts);
    this.crowd = new Crowd(this.scene);
    this.fx = new FX({ draw: o => this.crowd.add(o), undraw: o => this.crowd.remove(o), scene: this.scene, cam: this.cam, add: this.add, dust: this.dust, light: (p, c, i) => this.flash(p, c, i),
      flash: (c, a) => { const t = performance.now(); if (this.calm || this.menu || t - this.flashAt < 1200) return; this.flashAt = t; const e = this.flashEl; e.style.transition = 'none'; e.style.background = '#' + new THREE.Color(c).getHexString(); e.style.opacity = String(Math.min(0.12, a * 0.5)); void e.offsetWidth; e.style.transition = 'opacity .5s'; e.style.opacity = '0'; },
      foes: () => [...this.creeps.values()].map(c => c.m.root.position.clone()), pull: (p, r) => (this.pulled = p ? { p: p.clone(), r, k: 0 } : null), blast: (p, w) => { if (this.blastT > 0.3 || w > this.blastS) { this.blastP.copy(p); this.blastS = w; this.blastT = 0; } } });
    this.flashEl.id = 'flash'; el.append(this.flashEl, this.perk); for (let i = 0; i < 2; i++) { const l = new THREE.PointLight(0xffffff, 0, 5.5, 1.5); this.scene.add(l); this.kingLights.push(l); }
    this.logs = log().map(m => { const i = new THREE.InstancedMesh(m.geometry, m.material, 1400); i.count = 0; i.castShadow = i.receiveShadow = true; i.frustumCulled = false; this.scene.add(i); return i; });
    // Trampelpfad, wird bei jedem Umbau neu gemalt
    this.dirtC = document.createElement('canvas'); this.dirtT = new THREE.CanvasTexture(this.dirtC); this.dirtT.colorSpace = THREE.SRGBColorSpace; this.dirtT.anisotropy = 8;
    const flat = (o: THREE.Mesh, y: number) => { o.rotation.x = -Math.PI / 2; o.position.y = y; this.scene.add(o); return o; };
    this.dirt = flat(new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({ map: this.dirtT, transparent: true, alphaTest: 0.01, roughness: 1 })), 0.014); this.dirt.receiveShadow = true;
    const gc = document.createElement('canvas'); gc.width = gc.height = 128; const g = gc.getContext('2d')!; g.strokeStyle = 'rgba(255,248,206,.95)'; g.lineWidth = 3; g.lineCap = 'round'; g.beginPath(); for (let i = 0; i <= 72; i++) { const a = (i / 72) * Math.PI * 2, c = Math.cos(a), q = Math.sin(a), w = 57 / Math.max(Math.abs(c), Math.abs(q)) ** 0.82 - 3 + Math.sin(a * 5 + 1) * 1.8 + Math.sin(a * 11) * 1.2; i ? g.lineTo(64 + c * w, 64 + q * w) : g.moveTo(64 + c * w, 64 + q * w); } g.closePath(); g.stroke(); g.fillStyle = 'rgba(255,248,206,.07)'; g.fill();
    this.gridT.anisotropy = 8; this.gridM = flat(new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.gridT, transparent: true, opacity: 0, depthWrite: false })), 0.022);
    this.ring = flat(new THREE.Mesh(new THREE.RingGeometry(0.975, 1, 90), new THREE.MeshBasicMaterial({ color: C(0xffe9a0, 1.5), transparent: true, opacity: 0.95, depthWrite: false, toneMapped: false })), 0.05); this.disc = flat(new THREE.Mesh(new THREE.CircleGeometry(1, 90), new THREE.MeshBasicMaterial({ color: 0xffe9a0, transparent: true, opacity: 0.12, depthWrite: false })), 0.04); this.pad = flat(new THREE.Mesh(new THREE.PlaneGeometry(0.98, 0.98), new THREE.MeshBasicMaterial({ map: (() => { const t = new THREE.CanvasTexture(gc); return t; })(), transparent: true, depthWrite: false, toneMapped: false })), 0.045); this.tileM = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }); this.scene.add(this.gridH); this.scene.add(this.ghost);
    const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(720), 3)); this.wisps = new THREE.Points(wg, new THREE.PointsMaterial({ map: this.glowT, color: C(0xfff0a8, 1.6), size: 0.36, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); this.wisps.frustumCulled = false; this.scene.add(this.wisps);
    this.bars = new Bars(this.scene);
    for (let i = 0; i < 3; i++) { const l = new THREE.PointLight(0xffffff, 0, 3.6, 1.7); this.scene.add(l); this.lightPool.push(l); }
    const cv = R.domElement; cv.style.display = 'block';
    // Maus: Die Karte lässt sich mit jeder Taste greifen und ziehen. Links baut ein kurzer Klick, nur die Palisade malt beim Ziehen.
    // Finger: Einer tippt, zieht oder malt Palisaden. Wer kurz liegen bleibt, zielt über der Fingerspitze. Zwei verschieben und zoomen.
    cv.addEventListener('pointerdown', e => {
      cv.setPointerCapture(e.pointerId); if (e.pointerType === 'touch') { this.fingers.set(e.pointerId, [e.clientX, e.clientY]); if (this.fingers.size > 1) return this.pinchStart(); }
      this.moved = 0; this.mouse = [e.clientX, e.clientY]; this.vel = [0, 0]; if (this.menu) return; this.held = this.ground(e);
      if (e.button) { e.preventDefault(); this.hand = e.shiftKey || e.altKey ? 'turn' : 'pan'; } else if (this.tool === 'wall' && e.pointerType !== 'touch') { this.hand = 'paint'; this.painting = true; this.lastPaint = -1; this.move(e); this.tap(false); } else { this.hand = 'press'; this.move(e); }
      if (e.pointerType === 'touch') { clearTimeout(this.holdT); if (this.tool) this.holdT = window.setTimeout(() => { if (this.hand !== 'press' || !this.tool) return; this.hand = 'aim'; navigator.vibrate?.(12); this.move(this.above(e.clientX, e.clientY)); }, 330); }
      this.grip();
    });
    cv.addEventListener('pointermove', e => {
      if (e.pointerType === 'touch') { if (!this.fingers.has(e.pointerId)) return; this.fingers.set(e.pointerId, [e.clientX, e.clientY]); if (this.hand === 'pinch') return this.pinch(); }
      const dx = e.clientX - this.mouse[0]; this.moved += Math.abs(dx) + Math.abs(e.clientY - this.mouse[1]); this.mouse = [e.clientX, e.clientY]; if (this.hand === 'aim') return this.move(this.above(e.clientX, e.clientY));
      if (this.hand === 'press' && this.moved > 9) { if (e.pointerType === 'touch' && this.tool === 'wall' && this.hover >= 0) { this.hand = 'paint'; this.painting = true; this.lastPaint = -1; this.tap(false); } else { this.hand = 'pan'; if (e.pointerType === 'touch') { this.held = this.ground(e); this.hover = -1; this.aim(); } this.grip(); } }
      if (this.hand === 'pan') return this.haul(e); if (this.hand === 'turn') { this.view.yaw = this.base + Math.max(-1.1, Math.min(1.1, this.view.yaw - this.base + dx * 0.005)); this.world.face(this.view.yaw); return; } this.move(e);
    });
    addEventListener('pointerup', e => {
      if (e.pointerType === 'touch') { if (!this.fingers.delete(e.pointerId)) return; clearTimeout(this.holdT); if (this.hand === 'pinch') { const [f] = this.fingers.values(); if (f) { this.mouse = f; this.held = this.ground({ clientX: f[0], clientY: f[1] }); } this.hand = f ? 'pan' : ''; return; } }
      const hand = this.hand; this.hand = ''; this.painting = false; this.grip(); if (hand === 'press' && !this.menu) { this.move(e); if (e.pointerType === 'touch') this.snap(e); this.tap(false); } if (hand === 'aim') this.tap(false); if (e.button === 2 && hand && this.moved < 7) this.onCancel();
      if (hand === 'pan' && performance.now() - this.hauled > 70) this.vel = [0, 0]; if (e.pointerType === 'touch') { this.hover = -1; this.aim(); }
    });
    addEventListener('pointercancel', e => { this.fingers.delete(e.pointerId); clearTimeout(this.holdT); this.hand = ''; this.painting = false; this.hover = -1; this.aim(); this.grip(); });
    cv.addEventListener('pointerleave', () => { this.mouse = [-1, -1]; this.hover = -1; this.aim(); }); cv.addEventListener('contextmenu', e => e.preventDefault());
    // Rad: weich auf die Stelle unter dem Zeiger zu und wieder weg. Quer wischen auf dem Touchpad verschiebt.
    cv.addEventListener('wheel', e => {
      e.preventDefault(); if (this.menu) return; this.goal = null; const u = e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? 400 : 1; if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) { this.shift(e.deltaX * u * this.unit(), 0); return; }
      this.zoomTo = Math.max(0.8, Math.min(3.6 * this.vast(), (this.zoomTo || this.view.zoom) * Math.exp(-Math.max(-240, Math.min(240, e.deltaY * u)) * (e.ctrlKey ? 0.009 : 0.0019)))); this.zoomAt = e;
    }, { passive: false });
    addEventListener('keydown', e => { if (!(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.ctrlKey || e.metaKey)) this.keys.add(e.code); }); addEventListener('keyup', e => this.keys.delete(e.code)); addEventListener('blur', () => this.keys.clear());
    this.scene.add(this.signs); this.lay(1);
  }
  /** Verschiebt den Ausschnitt, gemessen am Bildschirm, auch bei gedrehter Kamera. */
  private shift(dx: number, dz: number) { const c = Math.cos(this.view.yaw), q = Math.sin(this.view.yaw); this.view.x += dx * c + dz * q; this.view.z += dz * c - dx * q; }
  /** Was die Maus gerade tut: greifen, drehen, malen oder noch unentschieden, ob es ein Klick wird. */
  private hand: '' | 'press' | 'pan' | 'turn' | 'paint' | 'aim' | 'pinch' = ''; private moved = 0; private mouse = [-1, -1]; private held: THREE.Vector3 | null = null; private vel = [0, 0]; private hauled = 0; private zoomTo = 0; private zoomAt: MouseEvent | null = null;
  private fingers = new Map<number, [number, number]>(); private holdT = 0; private wideFrom = 1; private zoomFrom = 1;
  /** Zwei Finger: Abstand und Mitte. */
  private spread() { const [a, b] = [...this.fingers.values()]; return { d: Math.max(20, Math.hypot(a[0] - b[0], a[1] - b[1])), at: { clientX: (a[0] + b[0]) / 2, clientY: (a[1] + b[1]) / 2 } }; }
  private pinchStart() { clearTimeout(this.holdT); this.hand = 'pinch'; this.painting = false; this.hover = -1; this.goal = null; this.zoomTo = 0; this.vel = [0, 0]; if (this.menu) return; const { d, at } = this.spread(); this.wideFrom = d; this.zoomFrom = this.view.zoom; this.held = this.ground(at); this.aim(); }
  /** Der Boden zwischen den Fingern bleibt zwischen den Fingern. */
  private pinch() { if (this.menu || this.fingers.size < 2) return; const { d, at } = this.spread(); this.view.zoom = Math.max(0.8, Math.min(3.6 * this.vast(), this.zoomFrom * (d / this.wideFrom))); this.settle(); const p = this.ground(at); if (p && this.held) { this.view.x += this.held.x - p.x; this.view.z += this.held.z - p.z; this.bound(); this.settle(); } }
  /** Beim Zielen liegt das Feld ein Stück über der Fingerspitze, damit man es sieht. */
  private above(x: number, y: number) { return { clientX: x, clientY: y - 56, buttons: 1 }; }
  /** Finger treffen ungenau: Liegt das Feld daneben, gilt das nächste freie Nachbarfeld. */
  private snap(e: MouseEvent) {
    const t = this.tool, h = this.hover; if (!t || t === 'ping' || h < 0 || this.free(h, t) || this.units.some(q => q.cell === h)) return; let best = 34, to = -1; const b = this.renderer.domElement.getBoundingClientRect();
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) { const c = h + dc + dr * W, k = colOf(h) + dc; if (k < 0 || k >= W || c < 0 || c >= W * H || !this.free(c, t)) continue; const [x, y] = this.screen(c), d = Math.hypot(x + b.left - e.clientX, y + b.top - e.clientY); if (d < best) { best = d; to = c; } }
    if (to >= 0) this.hover = to;
  }
  /** Darf ich hier grundsätzlich bauen? Den Weg prüft erst `aim`. */
  private free(h: number, tool: UnitKind) { const over = this.units.find(q => q.cell === h); return mayBuild(this.map, h, this.mySlot, q => this.online[q]) && (over ? over.kind === 'wall' && tool !== 'wall' : this.map.high[h] ? tool !== 'wall' : !this.blocked[h] && !this.map.keep[h]); }
  private grip() { this.renderer.domElement.style.cursor = this.hand === 'pan' ? 'grabbing' : this.hand === 'turn' ? 'ew-resize' : ''; }
  /** Zieht die Karte so mit, dass der gegriffene Punkt unter dem Zeiger bleibt. */
  private haul(e: MouseEvent) {
    const p = this.ground(e); if (!p || !this.held) return; const dx = this.held.x - p.x, dz = this.held.z - p.z, now = performance.now(), dt = Math.max(0.004, (now - this.hauled) / 1000); this.goal = null; this.view.x += dx; this.view.z += dz; this.bound(); this.settle();
    if (dt < 0.2) { const k = Math.min(1, dt * 18); this.vel = [this.vel[0] + (dx / dt - this.vel[0]) * k, this.vel[1] + (dz / dt - this.vel[1]) * k]; const v = Math.hypot(...this.vel), most = 20 / Math.max(1, this.view.zoom * 0.7); if (v > most) this.vel = [this.vel[0] * most / v, this.vel[1] * most / v]; } this.hauled = now;
  }
  /** Rückt die Kamera sofort nach, damit der nächste Strahl vom Zeiger stimmt. */
  private settle() { this.place(this.clock); this.cam.updateMatrixWorld(); }
  private bound() { const m = Math.max(0.3, 1 - 1 / this.view.zoom + 0.4), { hx, hz } = this.world; this.view.x = Math.max(-m * hx, Math.min(m * hx, this.view.x)); this.view.z = Math.max(-m * hz, Math.min(m * hz, this.view.z)); }
  /** Rad und Schwung: läuft weich nach. */
  private glide(dt: number) {
    if (this.zoomTo) { const p = this.zoomAt && this.ground(this.zoomAt), z = this.view.zoom, n = Math.abs(this.zoomTo - z) < z * 0.002 ? this.zoomTo : z + (this.zoomTo - z) * (1 - Math.exp(-dt * 13)); this.view.zoom = n; this.settle(); const q = this.zoomAt && this.ground(this.zoomAt); if (p && q) { this.view.x += p.x - q.x; this.view.z += p.z - q.z; } if (n === this.zoomTo) { this.zoomTo = 0; this.zoomAt = null; } }
    if (!this.hand && (this.vel[0] || this.vel[1])) { this.view.x += this.vel[0] * dt; this.view.z += this.vel[1] * dt; const k = Math.exp(-dt * 5.5); this.vel = Math.hypot(...this.vel) < 0.15 ? [0, 0] : [this.vel[0] * k, this.vel[1] * k]; }
  }
  private dirt: THREE.Mesh; private flashEl = document.createElement('div');
  private blockRocks() { return (this.blocked = this.map.base.slice()); }
  private findRoutes() { const d = flow(this.blocked, [this.map.exit]); return this.map.gates.map((_, i) => pathCells(this.blocked, this.map, i, d)); }
  /** Höhe des Bodens unter einem Feld. */
  private floor(cell: number) { return this.map.high[cell] ? LEDGE : 0; }
  /** Baut die Landschaft einer Karte schon in der Wartehalle, damit der Start nicht stockt. */
  ready(id: number) {
    if (this.worlds.has(id)) return; for (const [k, w] of this.worlds) if (w !== this.world) { w.free(); this.worlds.delete(k); }        // höchstens zwei Karten im Speicher
    center(MAPS[id]); fine.q = WORLD_FINE; try { this.worlds.set(id, makeWorld(MAPS[id])); } finally { fine.q = 0; center(this.map); }
  }
  /** Wechselt die Karte: Landschaft, Trampelpfad, Raster, Licht und Kamera. */
  private lay(id: number) {
    this.ready(id); if (this.world) this.scene.remove(this.world.group); const old = this.world; this.world = this.worlds.get(id)!; this.world.detail(this.lush); this.map = MAPS[id]; center(this.map); this.scene.add(this.world.group); this.world.tufts.visible = this.world.air.visible = this.q.grass; this.lights.place(this.world, this.mySlot); if (old !== this.world) this.renderer.shadowMap.needsUpdate = true;
    const { hx, hz } = extent(this.map), w = hx * 2 + 1, h = hz * 2 + 1, K = w * h > 2500 ? 26 : w > 20 ? 44 : 84; this.crowd.cull = w > 20; this.dirtC.width = w * K; this.dirtC.height = h * K; this.dirtT.dispose(); this.dirt.scale.set(w, h, 1); this.gridM.scale.set(w, h, 1); this.gridKey = '';
    this.crowd.reserve(this.handy ? 1 : this.map.town ? 8 : Math.max(5, this.map.gates.length))      // auch das Menü zeigt mit der Zeit alle Völker
   ; this.blockRocks(); this.routes = this.findRoutes(); this.open = -1; this.pathKey = ''; this.world.swirls.forEach(q => (q.visible = true)); this.paintPath(); this.view = { x: 0, z: 0, zoom: 1, yaw: 0 }; this.goal = null; this.plant();
  }
  /** Fahnen in der Farbe der Person, dort wo ihre Bahn ins gemeinsame Feld mündet. */
  private plant() {
    for (const o of [...this.signs.children]) { this.crowd.remove(o); this.signs.remove(o); } if (this.map.gates.length < 2) return;
    this.map.gates.forEach((g, i) => { if (this.map.town && !this.online[i]) return; const [c0, r0, c1, r1] = g.rect, x = g.side < 0 ? X(r1) + 0.5 : X(r0) - 0.5; for (const z of [Z(c0) - 0.42, Z(c1) + 0.42]) { const f = laneFlag(i); f.position.set(x, 0, z); f.rotation.y = -1.45; f.scale.setScalar(1.2); this.signs.add(f); this.crowd.add(f); } for (const z of [g.cell]) { const f = laneFlag(i); f.position.set(X(rowOf(z)) + g.side * 0.55, 0, Z(colOf(z)) - 1.5); f.rotation.y = -1.45; f.scale.setScalar(1.45); this.signs.add(f); this.crowd.add(f); } });
  }
  /** Raster nur dort, wo ich bauen darf, die Ränder der Bahnen in ihrer Farbe. */
  private paintGrid() {
    const key = [this.map.id, this.mySlot, this.online.join()].join(); if (key === this.gridKey) return; this.gridKey = key; const m = this.map, { hx, hz } = extent(m), w = hx * 2 + 1, h = hz * 2 + 1, K = w * h > 2500 ? 30 : w > 20 ? 40 : 64, cv = this.gridC, [c0, r0] = m.rect; cv.width = w * K; cv.height = h * K; this.gridT.dispose();
    // Kieselsteine an den Ecken, dazwischen dünne Kratzer, als hätte jemand die Felder mit dem Stock in den Boden geritzt. Jede Kante nur einmal.
    const draw = (cv: HTMLCanvasElement, high: boolean) => { const g = cv.getContext('2d')!; g.lineCap = 'round'; const here = (c: number, r: number) => { const i = c + r * W; return c >= 0 && c < W && r >= 0 && r < H && m.zone[i] !== VOID && !(m.base[i] && !m.high[i]) && !m.keep[i] && !!m.high[i] === high && mayBuild(m, i, this.mySlot, q => this.online[q]); }, at = (c: number, r: number) => { const id = r + c * 97; return [(r - r0 + (luck(id, 11) - 0.5) * 0.09) * K, (c - c0 + (luck(id, 12) - 0.5) * 0.09) * K]; };
    const scratch = (c: number, r: number, c2: number, r2: number) => { const [ax, ay] = at(c, r), [bx, by] = at(c2, r2), id = r + c * 97 + (c2 > c ? 5000 : 0), j = (luck(id, 13) - 0.5) * 0.12 * K, t0 = 0.12 + luck(id, 14) * 0.12, t1 = 0.76 + luck(id, 15) * 0.14; g.beginPath(); for (let k = 0; k <= 5; k++) { const t = t0 + ((t1 - t0) * k) / 5, w = Math.sin(t * 3.14) * j; const x = ax + (bx - ax) * t + (c2 > c ? w : 0), y = ay + (by - ay) * t + (c2 > c ? 0 : w); k ? g.lineTo(x, y) : g.moveTo(x, y); } g.lineWidth = K * (0.025 + luck(id, 16) * 0.025); g.stroke(); };
    for (let r = 0; r <= H; r++) for (let c = 0; c <= W; c++) {
      // Wo man bauen darf, ist das Feld heller. An den Engpässen und auf Pflaster sieht man die Linien allein zu schlecht.
      if (here(c, r)) { const [ax, ay] = at(c, r), [bx, by] = at(c + 1, r + 1), p = K * 0.07; g.fillStyle = high ? 'rgba(255,206,70,.34)' : m.mud[c + r * W] ? 'rgba(178,255,120,.26)' : 'rgba(196,255,140,.12)'; g.beginPath(); g.roundRect(ax + p, ay + p, bx - ax - p * 2, by - ay - p * 2, K * 0.16); g.fill();
        // Zwei Winkel nach oben: Hier steht jemand höher
        if (high) { const x = (ax + bx) / 2, y = (ay + by) / 2, w = K * 0.17; g.lineJoin = 'round'; for (const [col, wd] of [['rgba(70,44,8,.55)', 0.12], ['rgba(255,244,190,1)', 0.065]] as const) { g.strokeStyle = col; g.lineWidth = K * wd; for (const d of [-0.07, 0.11]) { g.beginPath(); g.moveTo(x - w, y + K * d + w * 0.7); g.lineTo(x, y + K * d - w * 0.3); g.lineTo(x + w, y + K * d + w * 0.7); g.stroke(); } } } }
      const a = here(c, r), up = here(c, r - 1), left = here(c - 1, r), far = here(c - 1, r - 1); if (!a && !up && !left && !far) continue; g.strokeStyle = 'rgba(255,248,206,.42)'; if (a || up) scratch(c, r, c + 1, r); if (a || left) scratch(c, r, c, r + 1);
      const [x, y] = at(c, r), id = r + c * 97; for (const [f, d] of [['rgba(40,34,20,.5)', 0.025], ['rgba(255,250,226,.95)', 0]] as const) { g.fillStyle = f; g.beginPath(); g.ellipse(x + d * K, y + d * K, K * (0.05 + luck(id, 17) * 0.035), K * (0.04 + luck(id, 18) * 0.025), luck(id, 19) * 3, 0, 7); g.fill(); }
    }
    };
    draw(cv, false); this.gridT.needsUpdate = true; this.gridH.clear(); (this.tileM.map as THREE.Texture | null)?.dispose(); if (!m.ledges.length) return;
    const up = document.createElement('canvas'); up.width = cv.width; up.height = cv.height; draw(up, true); const t = (this.tileM.map = new THREE.CanvasTexture(up)); t.anisotropy = 8; this.tileM.needsUpdate = true; const o = new THREE.Mesh(this.gridM.geometry, this.tileM); o.rotation.x = -Math.PI / 2; o.position.y = LEDGE + 0.03; o.scale.set(w, h, 1); this.gridH.add(o);
  }
  /** Im Hochformat dreht sich die Karte, damit die Bahn von oben nach unten läuft. Das eigene Tor liegt dann oben. */
  private base = 0; private get turned() { return !this.menu && Math.abs(Math.sin(this.base)) > 0.7; }
  private turnTo() { const w = this.el.clientWidth || innerWidth, h = this.el.clientHeight || innerHeight, g = this.map.gates[this.mySlot] ?? this.map.gates[0]; this.base = this.menu || w / h > 0.8 ? 0 : g.side < 0 ? Math.PI / 2 : -Math.PI / 2; this.view.yaw = this.base; this.world.face(this.base); }
  /** Nach dem Drehen des Geräts: neue Blickrichtung, gleiche Bahn. */
  relayout() { const old = this.base; this.fit(); if (this.menu) return; this.turnTo(); if (old !== this.base) this.focus(this.wide ? -1 : this.mySlot < this.map.gates.length ? this.mySlot : 0, true); }
  /** Wie viel grösser diese Karte ist als die für eine Person. */
  private vast() { return this.reach(extent(this.map).hx, extent(this.map).hz) / this.reach(7, 5); }
  /** Abstand der Kamera, damit so viele Felder nach beiden Seiten ins Bild passen. */
  private reach(hx: number, hz: number) { if (this.turned) [hx, hz] = [hz, hx]; const w = Math.max(120, (this.el.clientWidth || innerWidth) - this.insets.left - this.insets.right), h = this.el.clientHeight || innerHeight, free = Math.max(120, h - this.insets.top - this.insets.bottom); const [mx, mz, near] = !this.handy ? [2.4, 0.7, 0.45] : this.turned ? [0.1, 0.4, 0.33] : [1.1, 0.1, 0.38]; return Math.max((hx + mx) / (HALF * (w / h)) + hz * near, (hz + mz) / (HALF * (free / h))); }
  /** Felder pro Bildpunkt auf der Bildmitte. */
  private unit() { const { hx, hz } = extent(this.map); return (2 * HALF * this.reach(hx, hz)) / this.view.zoom / (this.el.clientHeight || innerHeight); }
  /** Fährt zur eigenen Bahn samt Anfang des gemeinsamen Feldes, oder zeigt mit -1 die ganze Karte. */
  focus(slot: number, now = false) {
    this.turnTo(); const m = this.map, g = m.gates[slot]; let to = { x: 0, z: 0, zoom: 1 }; if (g) { const [c0, r0, c1, r1] = g.rect, x0 = X(r0) - (g.side > 0 ? 1.5 : 0.5), x1 = X(r1) + (g.side < 0 ? 1.5 : 0.5), { hx, hz } = extent(m); to = { x: (x0 + x1) / 2, z: Z((c0 + c1) / 2), zoom: this.reach(hx, hz) / this.reach((x1 - x0) / 2 - 1.4, (c1 - c0) / 2 + 0.6) }; }
    this.zoomTo = 0; this.vel = [0, 0]; if (now) { Object.assign(this.view, to); this.goal = null; } else this.goal = to;
  }
  /** Zum Beginn: erst das ganze Land, dann langsam hinunter zur eigenen Bahn. */
  arrive(slot: number) { this.view = { x: 0, z: 0, zoom: 0.92, yaw: 0 }; this.focus(slot); this.goal!.slow = true; }
  get wide() { const v = this.goal ?? this.view; return v.zoom < 1.12; }
  /** Sichtbarer Ausschnitt in Zeilen und Spalten: links oben, rechts unten. */
  frameOn() { const h = this.el.clientHeight || innerHeight, w = this.el.clientWidth || innerWidth, u = this.unit(), a0 = (w / 2) * u, b0 = ((h - this.insets.top - this.insets.bottom) / 2) * u * 1.28, r = -X(0), c = -Z(0); let a = a0, b = b0; if (this.turned) [a, b] = [b0, a0]; return [this.view.x - a + r, this.view.z - b + c, this.view.x + a + r, this.view.z + b + c]; }
  look(x: number, z: number) { this.zoomTo = 0; this.vel = [0, 0]; this.goal = { x, z, zoom: Math.max(this.view.zoom, 1.5) }; }
  /** Übersetzt alles im Voraus, sonst ruckeln das erste Bild und die erste Spezialattacke. Die Sammelnetze kennen ihre Programme erst mit einer Figur, darum liegt eine winzige tief unter dem Boden. */
  async warm() { const dot = mark(); dot.position.y = -60; this.scene.add(dot); this.crowd.add(dot); const g = this.fx.samples(); g.add(new THREE.Mesh(this.iceG, this.iceM), new THREE.Mesh(this.pad.geometry, energyMat(1))); g.position.y = -60; this.scene.add(g); g.updateMatrixWorld(true); this.compile(); this.scene.remove(g); await this.ripe(3000); }
  /** Übersetzt für dasselbe Ziel, in das auch das Bild entsteht. Sonst entstehen Programme, die niemand braucht. */
  private compile() { const R = this.renderer, t = R.getRenderTarget(); R.setRenderTarget(this.composer.renderTarget1); try { R.compile(this.scene, this.cam); if (this.q.bloom) R.compile(this.glare, this.cam); } catch { /* dann eben beim ersten Einsatz */ } finally { R.setRenderTarget(t); } }
  /** Wartet, bis die Grafikkarte alle Programme fertig hat, höchstens `most` Millisekunden, und nimmt sie verteilt über mehrere Bilder in Betrieb. */
  private async ripe(most = 8000) {
    const end = performance.now() + most, nap = (ms: number) => new Promise(ok => setTimeout(ok, ms)); let t = performance.now();
    for (const p of [...this.renderer.info.programs ?? []] as unknown as { isReady(): boolean; getUniforms(): unknown }[]) { const gone = () => !(this.renderer.info.programs as unknown[]).includes(p); while (!gone() && !p.isReady() && performance.now() < end) await nap(50); if (performance.now() > end) return; if (gone()) continue; p.getUniforms(); if (performance.now() - t > 4) { await nap(20); t = performance.now(); } }
  }
  /** Schaltet die Lichter einer Stufe. Eine andere Zahl von Lichtern verlangt neue Programme. */
  private lamps(q: Level) { this.lights.sun.castShadow = q.shadow > 0; this.lightPool.forEach((l, i) => (l.visible = i < q.lights)); this.kingLights.forEach((l, i) => (l.visible = i < Math.min(2, q.lights))); this.lights.fires.forEach(l => (l.visible = q.lights > 0)); }
  /** Stellt eine andere Stufe ein, sobald ihre Programme im Hintergrund übersetzt sind. So stockt das Bild nicht. `still` sagt, ob sie dann noch gewünscht ist. */
  async raise(q: Level, still: () => boolean) { const old = this.q; this.q = q; this.lamps(q); this.compile(); this.q = old; this.lamps(old); await this.ripe(); if (still()) this.quality(q); }
  /** Stellt Auflösung, Schatten, Leuchten und Teilchenmenge ein. */
  quality(q: Level) {
    const old = this.q, sun = this.lights.sun, sm = this.renderer.shadowMap; this.q = q; this.bloom.enabled = q.bloom; this.add.keep = this.dust.keep = this.fx.keep = q.keep; this.world.tufts.visible = this.world.air.visible = q.grass;
    this.lamps(q); sm.autoUpdate = q.every === 1; sm.needsUpdate = true; if (q.shadow && sun.shadow.mapSize.x !== q.shadow) { sun.shadow.mapSize.set(q.shadow, q.shadow); sun.shadow.map?.dispose(); sun.shadow.map = null; }
    if (old.msaa !== q.msaa) for (const t of [this.composer.renderTarget1, this.composer.renderTarget2]) { t.samples = q.msaa; t.dispose(); } this.fit();
  }
  fit() { const w = this.el.clientWidth || innerWidth, h = this.el.clientHeight || innerHeight, fine = this.q.dpr * (this.handy ? 1.7 : 1), d = Math.min(fine, (devicePixelRatio || 1) * Math.min(1, fine)); this.renderer.setPixelRatio(d); this.renderer.setSize(w, h); this.composer.setPixelRatio(d); this.composer.setSize(w, h); for (const s of [this.add, this.dust]) (s.pts.material as THREE.ShaderMaterial).uniforms.k.value = h * d * 1.7; this.cam.aspect = w / h; this.place(0); }
  private place(t: number) {
    const w = this.el.clientWidth || innerWidth, h = this.el.clientHeight || innerHeight, { top, bottom, left, right } = this.insets, { hx, hz } = extent(this.map);
    let D = this.reach(hx, hz) / this.view.zoom, yaw = this.view.yaw, pitch = PITCH, tx = this.view.x, tz = this.view.z + 0.15;
    if (this.menu) { D = Math.max(15, (9.6 / (HALF * (w / h))) * 0.95); yaw = Math.sin(t * 0.07) * 0.26 - 0.1; pitch = 0.66; tx = w > 900 ? -2.6 : 0; tz = 0.4; }
    this.cam.position.set(tx + Math.sin(yaw) * Math.cos(pitch) * D, Math.sin(pitch) * D, tz + Math.cos(yaw) * Math.cos(pitch) * D); this.cam.lookAt(tx, 0, tz);
    this.cam.setViewOffset(w, h, this.menu ? 0 : (right - left) / 2, this.menu ? 0 : (bottom - top) / 2, w, h); const big = Math.max(1, hx / 7), fog = this.scene.fog as THREE.Fog; fog.near = D + 5 * big; fog.far = D + 27 * big; uFog.value.set(fog.near, fog.far); { const u = (D * HALF) / 1, across = u * (w / h) * 1.12, along = u * 1.25, rx = Math.min(hx + 2, this.turned ? along : across), rz = Math.min(hz + 2, this.turned ? across : along); this.lights.follow(this.menu ? tx : Math.max(-(hx + 2 - rx), Math.min(hx + 2 - rx, tx)), this.menu ? tz : Math.max(-(hz + 2 - rz), Math.min(hz + 2 - rz, tz)), rx, rz); }
  }
  private ray = new THREE.Raycaster(); private flatP = new THREE.Plane(new V(0, 1, 0), 0);
  private high = new THREE.Plane(new V(0, 1, 0), -LEDGE);
  private ground(e: { clientX: number; clientY: number }, plane = this.flatP) { const r = this.renderer.domElement.getBoundingClientRect(); this.ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), this.cam); return this.ray.ray.intersectPlane(plane, new V()); }
  private cellOf(e: { clientX: number; clientY: number }) {
    const at = (p: THREE.Vector3 | null) => { if (!p) return -1; const row = Math.round(p.x - X(0)), col = Math.round(p.z - Z(0)); return row < 0 || col < 0 || row >= H || col >= W ? -1 : col + row * W; };
    const up = at(this.ground(e, this.high)); if (up >= 0 && this.map.high[up]) return up; const c = at(this.ground(e)); return c < 0 || this.map.zone[c] === VOID || this.map.high[c] ? -1 : c;
  }
  screen(cell: number) { const p = new V(X(rowOf(cell)), this.floor(cell), Z(colOf(cell))).project(this.cam); return [(p.x * 0.5 + 0.5) * this.el.clientWidth, (0.5 - p.y * 0.5) * this.el.clientHeight]; }
  /** Wo ein Feld liegt, von -1 (links) bis 1 (rechts), für den Klang. */
  side(cell: number) { return X(rowOf(cell)) / (this.world.hx + 1); }
  /** Höhe einer Figur in Bildpunkten, für Sprechblasen. */
  tall(cell: number) { const o = this.folk.get(cell), p = new V(X(rowOf(cell)), this.floor(cell), Z(colOf(cell))), a = p.clone().project(this.cam).y, b = p.setY(this.floor(cell) + (o?.m.top ?? 1) + 0.15).project(this.cam).y; return (b - a) * 0.5 * this.el.clientHeight; }
  private move(e: { clientX: number; clientY: number; buttons: number }) { const c = this.cellOf(e); if (c !== this.hover) { this.hover = c; this.aim(); this.onHover(c); } if (this.painting && e.buttons & 1 && this.tool === 'wall' && c !== this.lastPaint) this.drawTo(c); }
  /** Bei schnellen Mausbewegungen meldet der Browser nicht jedes Feld. Die Lücken dazwischen werden aufgefüllt, sonst hat die Mauer Löcher. */
  private drawTo(c: number) { const from = this.lastPaint; if (from >= 0 && c >= 0) { const x0 = colOf(from), y0 = rowOf(from), x1 = colOf(c), y1 = rowOf(c), n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)); for (let i = 1; i < n; i++) this.onTap(Math.round(x0 + ((x1 - x0) * i) / n) + Math.round(y0 + ((y1 - y0) * i) / n) * W, true); } this.tap(true); }
  private tap(paint: boolean) { if (this.goal) this.goal.slow = false; this.lastPaint = this.hover; if (!this.menu) this.onTap(this.hover, paint); }

  /** Würde dieses Feld die letzte Lücke vor einer Brücke schliessen? */
  shuts(cell: number) { this.blocked[cell] = 1; const no = bridgeShut(this.map, this.blocked); this.blocked[cell] = 0; return no; }
  aim() {
    const tool = this.tool && this.tool !== 'ping' ? this.tool : null, h = this.hover, over = this.units.find(q => q.cell === h), sel = this.units.find(q => q.cell === this.selected);
    const ring = (cell: number, r: number, ok = true) => { const on = r > 0; for (const o of [this.ring, this.disc]) { o.visible = on; o.position.set(X(rowOf(cell)), this.floor(cell) + (o === this.ring ? 0.05 : 0.04), Z(colOf(cell))); o.scale.setScalar(r || 1); } void ok; }, pad = (cell: number, c: number) => { this.pad.visible = true; this.pad.position.set(X(rowOf(cell)), this.floor(cell) + 0.045, Z(colOf(cell))); (this.pad.material as THREE.MeshBasicMaterial).color.set(c).multiplyScalar(1.4); };
    this.ring.visible = this.disc.visible = this.pad.visible = this.ghost.visible = false; this.perk.hidden = true; let routes: number[][] | null = null; this.paintGrid();
    if (sel && !tool) { ring(sel.cell, unitRange(sel.kind, sel.level) + buffsAt(sel.cell, this.units, this.map).reach); pad(sel.cell, 0xffe27a); }
    if (tool && h >= 0) {
      const free = this.free(h, tool); let ok = free;
      if (free && !over && !this.map.high[h]) { this.blocked[h] = 1; routes = this.findRoutes(); this.blocked[h] = 0; if (routes.some(q => !q.length) || this.shuts(h)) { ok = false; routes = null; } }
      const rock = ok && !!this.map.high[h] && UNITS[tool].dmg > 0; pad(h, ok ? (rock ? 0xffd24a : 0xb8ff8a) : 0xff5a48); if (rock) this.showPerk(h);
      if (free) { if (this.ghostKey !== tool) { this.ghost.clear(); this.ghostKey = tool; const o = tool === 'wall' ? new THREE.Group().add(...[-0.3, 0, 0.3].flatMap(z => this.logs.map(l => { const m = new THREE.Mesh(l.geometry); m.position.z = z; return m; }))) : folk(tool, 1, this.mySlot).root; this.ghost.add(o); } this.ghost.traverse(o => { if (o instanceof THREE.Mesh) { o.material = ok ? this.ghostOk : this.ghostNo; o.castShadow = false; } }); this.ghost.visible = true; this.ghost.position.set(X(rowOf(h)), this.floor(h), Z(colOf(h))); if (ok) ring(h, UNITS[tool].range + (UNITS[tool].dmg ? buffsAt(h, this.units, this.map).reach : 0)); }
    } else if (h >= 0 && over && !tool) pad(h, 0xffffff);
    this.routes = routes ?? this.findRoutes();
  }
  /** Sagt beim Zielen auf einen Felsen, was die Höhe bringt. */
  private perk = Object.assign(document.createElement('div'), { id: 'perk', hidden: true, innerHTML: `<b>Anhöhe</b>+${Math.round(HIGH.dmg * 100)} % Schaden<br>+${HIGH.reach} Feld Reichweite` }); private perkAt = -1;
  private showPerk(cell: number) { this.perkAt = cell; this.perk.hidden = false; this.placePerk(); }
  private placePerk() { if (this.perk.hidden) return; const v = this.tmp.set(X(rowOf(this.perkAt)), LEDGE + 1.7, Z(colOf(this.perkAt))).project(this.cam); this.perk.style.left = (v.x * 0.5 + 0.5) * 100 + '%'; this.perk.style.top = (0.5 - v.y * 0.5) * 100 + '%'; }
  /** Leuchtende Felder für den Rat des Trainers. Sie liegen über allem, damit man sie auch hinter Figuren sieht. */
  private marks: THREE.InstancedMesh | null = null; private arrow = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.62, 4), new THREE.MeshBasicMaterial({ color: C(0x10c8ff, 1.5), depthTest: false, transparent: true, toneMapped: false })); private arrowY = 0;
  mark(cells: number[]) {
    if (!this.marks) { if (!cells.length) return; const o = (this.marks = new THREE.InstancedMesh(new THREE.RingGeometry(0.34, 0.62, 4, 1, Math.PI / 4), new THREE.MeshBasicMaterial({ color: C(0x10c8ff, 1.5), transparent: true, depthWrite: false, depthTest: false, toneMapped: false }), 32)); o.frustumCulled = false; o.renderOrder = 5; this.arrow.rotation.x = Math.PI; this.arrow.renderOrder = 6; this.scene.add(o, this.arrow); }
    const o = this.marks, at = new THREE.Matrix4(); o.count = Math.min(32, cells.length); o.visible = o.count > 0; for (let i = 0; i < o.count; i++) o.setMatrixAt(i, at.makeRotationX(-Math.PI / 2).setPosition(X(rowOf(cells[i])), this.floor(cells[i]) + 0.05, Z(colOf(cells[i])))); o.instanceMatrix.needsUpdate = true;
    this.arrow.visible = o.visible; if (!o.visible) return; const c = cells[cells.length >> 1], up = this.folk.get(c); this.arrowY = this.floor(c) + (up?.m.top ?? 0.75) + 0.65; this.arrow.position.set(X(rowOf(c)), this.arrowY, Z(colOf(c)));
  }
  /** Malt den Trampelpfad beim nächsten Bild neu. Das kostet viel, darum nur, wenn sich ein Weg geändert hat, und nie öfter als viermal je Sekunde. */
  private paintPath() { this.dirty = true; } private dirty = false; private pathAt = 0; private pathKey = ''; private bits: Set<string>[] = []; private patchC = document.createElement('canvas'); private patchT = new THREE.CanvasTexture(this.patchC);
  // Ein Mauerteil verschiebt den Weg meist nur um ein paar Felder. Darum malt repaint() nur die Flicken neu, in denen sich ein Weg geändert hat.
  private repaint(now: number) {
    this.dirty = false; const ways = this.findRoutes(), all = [this.map.id, this.online.join('')].join('|'), key = [all, this.open, ...ways.map(r => r.join())].join('|'); if (key === this.pathKey) return; const whole = !this.pathKey.startsWith(all + '|'); this.pathKey = key; this.pathAt = now;
    const m = this.map, [c0, r0] = m.rect, { hx } = extent(m), w = this.dirtC.width, h = this.dirtC.height, K = w / (hx * 2 + 1), q = K / 100, at = (row: number, col: number): [number, number] => [(row - r0 + 0.5) * K, (col - c0 + 0.5) * K];
    const lines = ways.map((r, i) => { if (!r.length || !(this.open & (1 << i))) return []; const g = m.gates[i], p = r.map(z => at(rowOf(z), colOf(z))), [ex, ey] = at(m.well[1], m.well[0]); p.unshift([p[0][0] + g.side * 1.1 * K, p[0][1]]); if (m.well[1] > rowOf(m.exit)) p.push([ex + K, ey]); return p; });
    // Ausgetreten statt gezogen: Der Weg schlängelt sich leicht und wird mal breiter, mal schmaler.
    const wave = (x: number, y: number) => Math.sin(x * 1.9 + Math.sin(y * 2.3) * 1.4) * 0.6 + Math.sin(x * 4.7 - y * 3.9 + 1) * 0.4, dots: [number, number, number][] = [];
    for (const p of lines) { if (!p.length) continue; let [px, py] = p[0]; for (let i = 1; i < p.length; i++) { const end = i === p.length - 1, [qx, qy] = p[i], nx = end ? qx : (qx + p[i + 1][0]) / 2, ny = end ? qy : (qy + p[i + 1][1]) / 2, n = Math.max(2, Math.ceil((Math.hypot(nx - px, ny - py) / K) * 6)); for (let j = 0; j < n; j++) { const t = j / n, u = 1 - t, x = u * u * px + 2 * u * t * qx + t * t * nx, y = u * u * py + 2 * u * t * qy + t * t * ny, a = x / K, b = y / K; dots.push([x + wave(b, a) * 0.07 * K, y + wave(a + 9, b) * 0.07 * K, 1 + wave(a * 0.8, b * 0.8 + 4) * 0.2]); } px = nx; py = ny; } }
    // Je Weg der Kasten um alles, was seit dem letzten Mal dazukam oder wegfiel
    const bits = lines.map(p => new Set(p.map((v, i) => [p[i - 1] ?? v, v, p[i + 1] ?? v].map(o => Math.round(o[0]) + ',' + Math.round(o[1])).join(';')))), boxes: number[][] = [];
    if (whole) boxes.push([0, 0, w, h]); else bits.forEach((now, i) => { const old = this.bits[i] ?? new Set<string>(); let a = 1e9, b = 1e9, c = -1, d = -1; for (const [x, y] of [[now, old], [old, now]]) for (const s of x) if (!y.has(s)) for (const o of s.split(';')) { const [u, v] = o.split(',').map(Number); a = Math.min(a, u); b = Math.min(b, v); c = Math.max(c, u); d = Math.max(d, v); } if (c < 0) return; const e = K * 0.8; a = Math.max(0, Math.floor(a - e)); b = Math.max(0, Math.floor(b - e)); boxes.push([a, b, Math.min(w, Math.ceil(c + e)) - a, Math.min(h, Math.ceil(d + e)) - b]); });
    this.bits = bits; const full = this.dirtC.getContext('2d')!, mips = this.dirtT.generateMipmaps;
    boxes.forEach(([x0, y0, bw, bh], n) => {
      let c = full; if (whole) c.clearRect(0, 0, w, h); else { this.patchC.width = bw; this.patchC.height = bh; c = this.patchC.getContext('2d')!; c.translate(-x0, -y0); }
      const near = (x: number, y: number, r: number) => x > x0 - r && y > y0 - r && x < x0 + bw + r && y < y0 + bh + r, some = dots.filter(d => near(d[0], d[1], K * 0.6));
      // Weiche Ränder aus mehreren dünnen Schichten. Der Weichzeichner der Zeichenfläche braucht in Firefox eine halbe Sekunde.
      for (const [wd, col] of [[82, 'rgba(74,52,24,.1)'], [76, 'rgba(74,52,24,.14)'], [70, 'rgba(82,58,27,.2)'], [64, 'rgba(112,78,40,.34)'], [58, 'rgba(140,98,50,.55)'], [52, 'rgba(150,104,54,.8)'], [40, 'rgba(172,126,69,.4)'], [34, 'rgba(188,140,78,.45)'], [27, 'rgba(196,148,84,.5)']] as const) { c.fillStyle = col; c.beginPath(); for (const [x, y, k] of some) { const R = (wd / 2) * q * k; c.moveTo(x + R, y); c.arc(x, y, R, 0, 6.29); } c.fill(); }
      // Steinchen: Ihr Muster hängt am Feld, damit ein Flicken zum Rest passt.
      for (const p of lines) for (const [x, y] of p) { if (!near(x, y, K * 0.7)) continue; let s = 7 + Math.round(x) * 131 + Math.round(y) * 7919; const rn = () => (s = (s * 16807) % 2147483647) / 2147483647; rn(); for (let k = 0; k < 9; k++) { const a = rn() * 6.28, d = (12 + rn() * 24) * q, z = (2 + rn() * 5) * q; c.fillStyle = rn() < 0.5 ? 'rgba(98,64,34,.6)' : 'rgba(232,196,138,.7)'; c.beginPath(); c.ellipse(x + Math.cos(a) * d + (rn() * 40 - 20) * q, y + Math.sin(a) * d, z, z * 0.7, a, 0, 7); c.fill(); } }
      // Rand jeder Bahn in der Farbe ihrer Person
      if (m.gates.length > 1) m.gates.forEach((g, i) => { if (m.town && !this.online[i]) return; const [a0, b0, a1, b1] = g.rect, [xa, ya] = at(b0, a0), [xb, yb] = at(b1, a1), k = K * 0.5, t = '#' + new THREE.Color(TEAM[i]).getHexString(); c.lineWidth = K * 0.11; c.strokeStyle = t; c.globalAlpha = 0.55; c.setLineDash([K * 0.42, K * 0.3]); const x = g.side < 0 ? xb + k : xa - k; c.beginPath(); c.moveTo(x, ya - k); c.lineTo(x, yb + k); c.stroke(); c.setLineDash([]); c.globalAlpha = 1; });
      if (whole) { this.dirtT.needsUpdate = true; return; }
      full.clearRect(x0, y0, bw, bh); full.drawImage(this.patchC, x0, y0); this.dirtT.generateMipmaps = mips && n === boxes.length - 1; this.renderer.copyTextureToTexture(this.patchT, this.dirtT, null, new THREE.Vector2(x0, h - y0 - bh)); this.dirtT.generateMipmaps = mips;
    });
  }

  apply(s: Snapshot) {
    const now = performance.now(); if (s.mp !== this.map.id) this.lay(s.mp); const on = s.p.map(p => !!p[3]); if (on.join() !== this.online.join()) { this.online = on; this.paintGrid(); this.plant(); this.paintPath(); }
    if (s.og !== this.open) { this.open = s.og; this.world.swirls.forEach((q, i) => (q.visible = !!(s.og & (1 << i)))); this.paintPath(); }
    if (s.un + s.wl !== this.lastUn) {
      const first = this.lastUn === '-'; this.lastUn = s.un + s.wl; this.units = [...decodeUnits(s.un), ...decodeWalls(s.wl)]; this.blockRocks(); const keep = new Set<number>();
      for (const t of this.units) this.blocked[t.cell] = 1;
      for (const t of this.units) {
        if (t.kind === 'wall') continue; keep.add(t.cell); const key = t.kind + t.level + t.owner, o = this.folk.get(t.cell); if (o) { if (t.grown > o.grown && !first) this.fx.burst(1, new V(X(rowOf(t.cell)), this.floor(t.cell) + 0.6, Z(colOf(t.cell))), 10, 1.2, 0.18); o.grown = t.grown; } if (o?.key === key) continue;
        if (o) this.drop(o); const m = folk(t.kind, t.level, t.owner), x = X(rowOf(t.cell)), z = Z(colOf(t.cell)), def = UNITS[t.kind], n: FolkObj = { m, key, kind: t.kind, lv: t.level, cell: t.cell, born: first ? 0 : now, aim: o?.aim ?? this.facing(t.cell), home: 0, shot: -9, n: 0, cast: -9, energy: 0, ph: Math.random() * 9, next: 0, look: 0, lean: 0, lookNow: 0, leanNow: 0, grown: t.grown, buffed: false, tall: 1 + (luck(t.cell, 1) - 0.5) * 0.13, wide: 1 + (luck(t.cell, 2) - 0.5) * 0.13 };
        m.root.position.set(x + (luck(t.cell, 3) - 0.5) * 0.13, this.floor(t.cell), z + (luck(t.cell, 4) - 0.5) * 0.13); m.root.rotation.set((luck(t.cell, 5) - 0.5) * 0.08, 0, (luck(t.cell, 6) - 0.5) * 0.08); m.root.children[0].rotation.y = (luck(t.cell, 7) - 0.5) * 0.9; m.body.rotation.y = n.aim; this.scene.add(m.root); this.crowd.add(m.root, tinge(t.cell, t.level)); this.folk.set(t.cell, n);
        if (t.level >= def.ult.from) { n.ring = new THREE.Mesh(this.pad.geometry, energyMat(HUE[def.race])); n.ring.rotation.x = -Math.PI / 2; n.ring.position.y = m.foot + 0.06; n.ring.scale.setScalar(def.rank === 5 ? 1.9 : 1.35); n.ring.renderOrder = 4; m.root.add(n.ring); }
        if (def.rank === 6) { n.halo = this.fx.halo(def.race, helpRange(t.kind, t.level) + 0.5); m.root.add(n.halo); }
        if (!first && t.level === 1 && def.dmg && this.map.high[t.cell]) this.text(x, LEDGE + 1.5, z, `+${Math.round(HIGH.dmg * 100)} % Schaden`);
        if (!first) { const p = new V(x, this.floor(t.cell) + 0.1, z), king = def.rank === 5, c = HUE[def.race]; this.noise(king && t.level === 1 ? 'koenig' : t.level > 1 ? 'ausbau' : 'bau', t.level, x); const g = 0.5 + def.rank * 0.12 + (king ? 0.9 : 0); this.fx.puff(def.race, p, 8 + def.rank * 3, 1.2 * g + 0.4, 0.45); if (t.level > 1 || king) { this.fx.column(x, z, 0.55 * g + 0.25, 2.4 + def.rank * 0.6 + (king ? 3 : 0), king ? 1.5 : 0.8, c, HOT[def.race]); this.fx.decal(('rune' + def.race) as 'rune0', c, x, z, 0.4, 2.2 * g + 0.8, king ? 1.8 : 0.9, { spin: 2.5, hold: 0.5 }); this.fx.burst(def.race, p.clone().setY(0.4), 14 + def.rank * 8, 2 + g, 0.24); } if (king) { for (let i = 0; i < 3; i++) this.fx.decal('wave', i ? c : 0xffe8a0, x, z, 0.5, 7 + i * 2, 0.8, { delay: 0.1 + i * 0.12 }); } }
      }
      for (const [cell, o] of this.folk) if (!keep.has(cell)) { this.drop(o); this.folk.delete(cell); }
      for (const o of this.folk.values()) { const b = buffsAt(o.cell, this.units), d = UNITS[o.kind], on = d.dmg > 0 && (b.reach > 0 || b.grow > 0 || (b.frost > 0 && d.race === 2) || (b.hop > 0 && d.chain > 0) || (b.charge > 0 && o.lv >= d.ult.from)); if (on && !o.buffed && !first) this.fx.column(o.m.root.position.x, o.m.root.position.z, 0.36, 1.6, 0.7, 0xffb02a, 0xfff0a0); o.buffed = on; }
      const fence = this.units.reduce((a, u) => a + +(u.kind === 'wall'), 0); if (!first && fence > this.fence) this.noise('palisade', 1, 0); else if (!first && this.units.length < this.count) this.noise('weg', 1, 0); this.fence = fence; this.count = this.units.length;
      this.buildWalls(); this.paintPath(); this.aim();
    }
    if (s.en !== this.lastEn) { this.lastEn = s.en; const v = decodeUnits(s.un, s.en); v.forEach((u, i) => { if (this.units[i]) this.units[i].energy = u.energy; const o = this.folk.get(u.cell); if (o) o.energy = u.energy; }); }
    const list = decodeCreeps(s.cr, s.cf), map = new Map(list.map(c => [c.id, c])), mv = decodeMinions(s.mi); this.film.push(s.ct ?? s.t, { c: map, m: new Map(mv.map(q => [q.id, q])) }, s.ph === 'wave' ? s.sp : 1);
    for (const [id, c] of this.creeps) if (!map.has(id)) this.gone(c, s);
    for (const v of list) { const c = this.creeps.get(v.id); if (c) { if (v.hp < c.view.hp - 0.004) { if (this.clock < this.wrath.until && !c.feel.struck) strike(c.feel, this.wrath.how, 5, v.kind, c.m.root.position.x - this.wrath.x, c.m.root.position.z - this.wrath.z, c.yaw); else if (!c.feel.struck && !v.burning && !v.cursed) c.hurt = Math.max(c.hurt, Math.min(1, 0.45 + (c.view.hp - v.hp) * 2)); } c.view = v; continue; } const tier = guise(v.kind, s.w, v.id), m = creep(v.kind, tier), k = SIZE[v.kind] * GEGNER[v.kind].grown[tier - 1] * (isBoss(v.kind) ? 1 : 0.9 + luck(v.id, 8) * 0.22); m.root.scale.setScalar(k); vary(m, v.id); this.scene.add(m.root); const { low } = m.root.userData.fine as Fine; this.crowd.add(m.root, shade(v.id), low); if (!this.q.shadow && low && this.crowd.refine(m.root, low)) m.root.userData.q = -1; this.creeps.set(v.id, { id: v.id, side: aside(v.id, v.kind), view: v, m, barW: isBoss(v.kind) ? 1.25 : v.kind === 'troll' ? 0.78 : 0.56, x: v.x, y: v.y, step: Math.random() * 6, yaw: 0, scale: k, seen: false, top: m.h * k + 0.22, go: 0, turn: 0, hurt: 0, feel: feel() }); }
    // Skelette: neue erscheinen aus dem Boden, bei einem Beinhaus geht dazu die Tür auf
    const ids = new Set(mv.map(q => q.id)); for (const [id, b] of this.bones) if (!ids.has(id)) { const p = b.m.root.position; this.fx.debris(this.fx.chip, p.clone().setY(0.4), 5, 1.4, 0.8); this.gonePart(b.m.root); this.bones.delete(id); }
    for (const q of mv) { const x = X(q.y), z = Z(q.x), b = this.bones.get(q.id); if (b) continue; const m = minion(); m.root.position.set(x, 0, z); this.scene.add(m.root); this.crowd.add(m.root); this.bones.set(q.id, { m, x, z, step: 0, yaw: Math.PI, born: now }); this.fx.rise(new V(x, 0, z)); this.noise('auf', 1, x); for (const o of this.folk.values()) if (o.kind === 'crypt' && o.m.root.position.distanceTo(m.root.position) < 3.2 && this.clock - o.shot > 2) { o.shot = this.clock; this.noise('crypt', o.lv, x); this.fx.toll(o.m.tip.getWorldPosition(new V()), o.lv); break; } }
    if (this.lastSeq < 0 || s.sq < this.lastSeq) this.lastSeq = s.sq; for (const q of decodeShots(s.sh, s.sq)) if (q.seq > this.lastSeq) this.shoot(q.from, q.to); this.lastSeq = s.sq;
    if (this.lastCast < 0 || s.uq < this.lastCast) this.lastCast = s.uq; for (const q of decodeCasts(s.ul, s.uq)) if (q.seq > this.lastCast) this.cast(q.cell, q.pts); this.lastCast = s.uq;
    for (const [slot, cell, tick] of s.pg) if (this.pingSeen.get(slot) !== tick) { this.pingSeen.set(slot, tick); this.ping(cell, slot); }
    this.lives = s.lv; this.rate = s.ph === 'wave' ? s.sp : 1;
  }
  private fence = 0; private count = 0; private lastEn = '-'; private drop(o: FolkObj) { this.gonePart(o.m.root); for (const q of [o.ring, o.halo]) (q?.material as THREE.Material | undefined)?.dispose(); }
  private gonePart(o: THREE.Object3D) { this.crowd.remove(o); this.scene.remove(o); }
  /** Feinste Stufe, die der Leistungstest für diesen Rechner gefunden hat. */
  finest = 2; gain = 1; private turn = 0; private staged: THREE.Object3D[] = []; private testing = false; private wanted: { f: Fine; q: number }[] = []; private built = 0;
  /** Wie fein eine Figur sein soll, je nach Grösse auf dem Bildschirm. Etwas Spielraum verhindert, dass sie an der Grenze flackert. */
  private wish(root: THREE.Object3D, tall: number, px: number, most: number) {
    const now = (root.userData.q as number) ?? 0, d = this.tmp.copy(root.position).distanceTo(this.cam.position), size = (tall * px) / d; let q = 0; for (let i = 0; i < 3; i++) if (size * this.gain > FINE_AT[i] * (now > i ? 0.85 : 1)) q = i + 1; q = Math.min(q, most); const f = root.userData.fine as Fine | undefined; if (q < 0 && !f?.low) q = 0; if (q === now || !f) return; while (q > 0 && !f.get(q)) { if (!this.wanted.some(w => w.f === f && w.q === q)) this.wanted.push({ f, q }); q--; } if (q !== now && (q > now || size * this.gain < FINE_AT[now - 1] * 0.85 || now > most) && this.crowd.refine(root, q > 0 ? f.get(q)! : q < 0 ? f.low! : null)) root.userData.q = q;
  }
  /** Stellt für den Leistungstest `count` Figuren in einer Feinheit ins Bild. `count` -1 beendet den Test. */
  async stage(count: number, q: number) {
    for (const o of this.staged) this.gonePart(o); this.staged = []; this.testing = count >= 0; this.renderer.info.autoReset = !this.testing; if (count <= 0) return;
    const [r0, c0, r1, c1] = this.frameOn(), kinds = RACES.flatMap(r => [1, 2, 4].map(i => r.units[i])), w = r1 - r0, h = c1 - c0, cols = Math.ceil(Math.sqrt((count * w) / h)), rows = Math.ceil(count / cols), size = Math.min(1, 1.15 * Math.sqrt((w * h) / count) / 1.5);
    for (const k of kinds) { const f = folk(k, 2, UNITS[k].race).root.userData.fine as Fine; if (q && !f.get(q)) { f.make(q); await new Promise(r => setTimeout(r)); } }
    for (let i = 0; i < count; i++) { const k = kinds[(i * 5 + Math.floor(i / cols)) % kinds.length], m = folk(k, 2, UNITS[k].race), x = r0 + ((i % cols) + 0.5) * (w / cols), z = c0 + (Math.floor(i / cols) + 0.5) * (h / rows); m.root.position.set(X(0) + x, 0, Z(0) + z); m.root.scale.setScalar(size); m.body.rotation.y = -1.2 + Math.sin(i * 7) * 0.5; this.scene.add(m.root); this.crowd.add(m.root); if (q) this.crowd.refine(m.root, (m.root.userData.fine as Fine).get(q)!); this.staged.push(m.root); }
  }
  /** Dreiecke des letzten Bildes, mit Schatten. */
  get tris() { return this.renderer.info.render.triangles; }
  /** Die vier Ränder des Bildes auf dem Boden, je Rand Richtung nach innen und Abstand. */
  private edges = new Float32Array(12);
  private findEdges() {
    const P4: [number, number][] = [], c = this.cam.position; this.cam.updateMatrixWorld(); for (const [x, y] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) { const v = this.tmp.set(x, y, 0.5).unproject(this.cam), k = -c.y / Math.min(-0.01, v.y - c.y); P4.push([c.x + (v.x - c.x) * k, c.z + (v.z - c.z) * k]); }
    for (let i = 0; i < 4; i++) { const [ax, az] = P4[i], [bx, bz] = P4[(i + 1) % 4], l = Math.hypot(bx - ax, bz - az) || 1, nx = -(bz - az) / l, nz = (bx - ax) / l; this.edges.set([nx, nz, -(nx * ax + nz * az)], i * 3); }
  }
  /** Steht das im Bild? Was draussen ist, zeichnet und bewegt niemand. Der Rand lässt Platz für lange Schatten und hohe Könige. */
  private seen(o: THREE.Object3D) { const { x, z } = o.position, e = this.edges; let on = true; if (!this.menu) for (let i = 0; i < 12; i += 3) if (e[i] * x + e[i + 1] * z + e[i + 2] < -3.6) { on = false; break; } if (o.visible !== on) { o.visible = on; if (on) delete (o as { updateMatrixWorld?: unknown }).updateMatrixWorld; else o.updateMatrixWorld = () => {}; } return on; }
  /** Prüft reihum einen Teil der Figuren und bestellt feine Modelle im Hintergrund (`workshop.ts`), damit nichts stockt. */
  private lush = true; /** Hält die Programme des Leuchtens, nur zum Übersetzen im Voraus. */ private glare = new THREE.Scene();
  private refine(now: number) {
    if (this.testing) return; const near = this.menu ? 99 : this.renderer.getPixelRatio() / this.unit(), lush = this.q.fine > 0 && this.finest > 0 && near > (this.lush ? 27 : 32); if (lush !== this.lush) { this.lush = lush; this.world.detail(lush); }
    const px = ((this.renderer.domElement.height || 1) / 2) / Math.tan((FOV * Math.PI) / 360), most = Math.min(this.q.fine, this.finest), n = 8; let i = 0; this.turn = (this.turn + 1) % n;
    for (const o of this.folk.values()) if (i++ % n === this.turn) this.wish(o.m.root, o.m.top, px, most); for (const c of this.creeps.values()) if (i++ % n === this.turn) this.wish(c.m.root, c.m.h * c.scale * CREEP_FINE, px, this.q.shadow ? Math.min(2, most) : -1);
    if (this.wanted.length && now - this.built > 220) { const w = this.wanted.shift()!; w.f.fetch(w.q); this.built = performance.now(); }
  }
  /** Neue Figuren schauen zum nächsten Stück Weg. */
  /** Wohin eine Figur in Ruhe schaut: halb zum Weg, halb zur Kamera, damit man ihr Gesicht sieht. */
  private facing(cell: number) { const cx = Math.sin(this.view.yaw) * 1.3, cz = Math.cos(this.view.yaw) * 1.3; let b = Math.atan2(-cz, cx), bd = 99; for (const q of this.routes.flat()) { const dx = rowOf(q) - rowOf(cell), dz = colOf(q) - colOf(cell), d = dx * dx + dz * dz; if (d < bd) { bd = d; const n = Math.sqrt(d) || 1; b = Math.atan2(-(dz / n + cz), dx / n + cx); } } return b; }
  /** Pfähle stehen in Richtung der Nachbarn, damit Mauern durchgehen. */
  private buildWalls() {
    const walls = this.units.filter(t => t.kind === 'wall'), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), hue = new THREE.Color(); let n = 0;
    const put = (x: number, z: number, seed: number) => { const a = (seed * 0.618) % 1, b = (seed * 0.37) % 1, d = (seed * 0.73) % 1, r = 0.84 + b * 0.4; q.setFromEuler(e.set((b - 0.5) * 0.3, seed, (d - 0.5) * 0.3)); m.compose(new V(x + (d - 0.5) * 0.09, -a * 0.08, z + (a - 0.5) * 0.09), q, new V(r, 0.84 + a * 0.46, r)); hue.setRGB(0.8 + a * 0.36, 0.82 + d * 0.28, 0.84 + b * 0.22); for (const l of this.logs) { l.setMatrixAt(n, m); l.setColorAt(n, hue); } n++; };
    for (const w of walls) { const c = colOf(w.cell), r = rowOf(w.cell), x = X(r), z = Z(c), solid = (a: number, b: number) => a >= 0 && b >= 0 && a < W && b < H && !!this.blocked[a + b * W]; let dirs = ([[0, -1], [0, 1], [-1, 0], [1, 0]] as const).filter(([dr, dc]) => solid(c + dc, r + dr)); if (!dirs.length) dirs = [[0, -1], [0, 1]]; put(x, z, w.cell + 1); for (const [dr, dc] of dirs) { put(x + dr * 0.21, z + dc * 0.21, w.cell * 3 + dr + dc * 2 + 5); put(x + dr * 0.42, z + dc * 0.42, w.cell * 5 + dr * 3 + dc + 9); } }
    for (const l of this.logs) { l.count = n; l.instanceMatrix.needsUpdate = true; if (l.instanceColor) l.instanceColor.needsUpdate = true; }
  }
  private gone(c: CreepObj, s: Snapshot) {
    const p = c.m.root.position, def = CREEPS[c.view.kind], leaked = Math.hypot(c.view.y - rowOf(this.map.exit), (c.view.x - colOf(this.map.exit)) * 0.6) < 1.6 + (def.speed * (this.rate - 1) * this.interval) / 1000 && s.lv < this.lives, w0 = this.world.well; this.creeps.delete(c.id);
    if (leaked) { for (let i = 0; i < 40; i++) this.add.add(w0.x, 1, w0.z, rr(-2, 2), rr(1, 5), rr(-2, 2), rr(0.5, 1.1), 0.3, any(AQUA), 6); this.gonePart(c.m.root); this.noise('leck', 1, w0.x); this.onLeak(); return; }
    const big = isBoss(c.view.kind); for (let i = 0; i < (big ? 70 : 13); i++) { const a = rr(0, 6.28), v = rr(0.5, big ? 4 : 2); this.add.add(p.x, p.y + 0.4, p.z, Math.cos(a) * v, rr(0.6, 3), Math.sin(a) * v, rr(0.3, 0.8), big ? 0.34 : 0.2, any(MAGE), 3); if (i % 2) this.dust.add(p.x, 0.2, p.z, Math.cos(a) * v * 0.6, rr(0.2, 0.9), Math.sin(a) * v * 0.6, rr(0.4, 0.9), 0.4, any(DUST), 0, 0.7); }
    if (c.view.burning && (!def.fly || this.units.some(u => u.level >= MAX_LEVEL && UNITS[u.kind].top === 'airfire')) && !this.menu) { this.fx.boom(0, p.clone().setY(p.y + 0.35), big ? 2 : 0.85); this.noise('knall', 1, p.x, p.z); }                    // Kettenbrand
    if (c.ice?.visible) { this.fx.debris(this.fx.shard, p.clone().setY(0.4), big ? 16 : 6, 2.2, 0.9); c.ice.visible = false; }
    const o = c.m.root, r0 = o.rotation.clone(), near = this.blastT < 0.3 && this.blastP.distanceTo(p) < 1.2 + this.blastS * 1.5, w = near ? Math.min(3, this.blastS) : 0;
    // Wer von einem grossen Treffer stirbt, fliegt im Bogen davon.
    if (w > 0.7) { const d = p.clone().sub(this.blastP).setY(0); if (d.lengthSq() < 0.01) d.set(rr(-1, 1), 0, rr(-1, 1)); d.normalize().multiplyScalar(rr(1.2, 2.4) * w); const x = p.x, y = p.y, z = p.z, vy = rr(2.6, 4.4) * Math.sqrt(w), sp = rr(6, 13) * (Math.random() < 0.5 ? 1 : -1), T = big ? 1.5 : 1.15; this.fades.push({ o, t: 0, dur: T, f: k => { const t = k * T; o.position.set(x + d.x * t, Math.max(0.05, y + vy * t - 5 * t * t), z + d.z * t); o.rotation.set(r0.x + sp * t * 0.6, r0.y, r0.z + sp * t); o.scale.setScalar(c.scale * (1 - Math.max(0, (k - 0.7) / 0.3))); }, end: () => this.gonePart(o) }); }
    // Die anderen kippen um, federn einmal nach und versinken.
    else { const back = Math.random() < 0.6, side = Math.random() < 0.5 ? 1 : -1, y0 = p.y, T = big ? 1.5 : 0.85; this.fades.push({ o, t: 0, dur: T, f: k => { const a = Math.min(1, k / 0.38), fall = a * a * (2.4 - 1.4 * a), bump = k > 0.38 && k < 0.6 ? Math.sin(((k - 0.38) / 0.22) * Math.PI) : 0, sink = Math.max(0, (k - 0.66) / 0.34); o.rotation.set(back ? 0 : side * (1.5 * fall - bump * 0.14), r0.y, back ? 1.5 * fall - bump * 0.14 : 0); o.position.y = y0 * (1 - fall) + 0.12 * fall * c.scale + bump * 0.07 - sink * 0.55 * c.scale; o.scale.setScalar(c.scale * (1 - sink * 0.35)); }, end: () => this.gonePart(o) }); }
    const nowT = performance.now(); this.deaths = this.deaths.filter(t => nowT - t < 900 / this.rate); this.deaths.push(nowT); this.noise(big ? 'bossTod' : 'tod', 1, p.x, p.z); if (!this.menu && this.deaths.length >= 7) this.onStreak(this.deaths.length);
    if (def.gold && !this.menu) this.text(p.x, c.top, p.z, '+' + def.gold);
  }
  private text(x: number, y: number, z: number, t: string) { if (document.querySelectorAll('.coin').length > 18) return; const v = new V(x, y, z).project(this.cam), e = document.createElement('span'); e.className = 'coin'; e.textContent = t; e.style.left = (v.x * 0.5 + 0.5) * 100 + '%'; e.style.top = (0.5 - v.y * 0.5) * 100 + '%'; this.el.append(e); setTimeout(() => e.remove(), 900); }
  /** Nimmt eine Figur auf Vorrat ins Lager, sobald sie gebaut ist. */
  stockFoes(wave: number) { for (const q of cast(wave)) if (creepKnown(q.kind, q.tier)) { const { root } = creep(q.kind, q.tier); this.crowd.stock(root, (root.userData.fine as Fine).low); } }
  stock(kind: FolkKind, level: number, owner: number) { this.crowd.stock(folk(kind, level, owner).root); }
  clearBoard() { this.lastUn = '-'; this.lastSeq = -1; this.units = []; this.film.clear(); for (const o of this.folk.values()) this.drop(o); this.folk.clear(); for (const b of this.bones.values()) this.gonePart(b.m.root); this.bones.clear(); this.fx.clear(); this.lastCast = -1; this.lastEn = '-'; for (const c of this.creeps.values()) this.gonePart(c.m.root); this.creeps.clear(); this.lives = 20; this.selected = -1; this.blockRocks(); this.buildWalls(); this.routes = this.findRoutes(); this.paintPath(); }
  ping(cell: number, slot: number) { this.noise('zeigen', 1, 0); const x = X(rowOf(cell)), z = Z(colOf(cell)); for (let i = 0; i < 3; i++) { const r = new THREE.Mesh(this.ring.geometry, new THREE.MeshBasicMaterial({ color: C(TEAM[slot & 7], 2), transparent: true, depthTest: false, toneMapped: false })); r.rotation.x = -Math.PI / 2; r.position.set(x, 0.1, z); this.scene.add(r); this.fades.push({ o: r, t: -i * 0.35 * this.rate, dur: 0.95 * this.rate, f: k => { r.scale.setScalar(0.1 + k * 1.5); (r.material as THREE.Material).opacity = 1 - k; }, end: () => this.scene.remove(r) }); } for (let i = 0; i < 24; i++) this.add.add(x, 0.1 + i * 0.12, z, 0, 1.4 / this.rate, 0, (0.9 + i * 0.03) * this.rate, 0.34, C(TEAM[slot & 7], 2)); }

  /** Die letzte Spezialattacke. Wer in dieser Zeit Leben verliert, reagiert auf sie. */
  private wrath = { how: 'stoss' as Blow, until: 0, x: 0, z: 0 };
  /** Der Schuss kommt an: Der Getroffene reagiert, je nach Angriff anders. Bei Flächen auch alle daneben. */
  private struck(kind: FolkKind, lv: number, q: CreepObj, base: THREE.Vector3) {
    const def = UNITS[kind], how = blowOf(kind), hit = (e: CreepObj) => { if (this.creeps.has(e.id)) strike(e.feel, how, def.rank + (lv - 1) * 0.5, e.view.kind, e.m.root.position.x - base.x, e.m.root.position.z - base.z, e.yaw); }; hit(q);
    if (def.splash) for (const e of this.creeps.values()) if (e !== q && (CREEPS[e.view.kind].fly ? def.air : def.ground) && Math.hypot(e.x - q.x, e.y - q.y) <= def.splash) hit(e);
  }
  private shoot(from: number, to: number) {
    const c = this.creeps.get(to), o = this.folk.get(from); if (!c || !o) return; const def = UNITS[o.kind], base = o.m.root.position, at = (q: CreepObj) => new V(q.m.root.position.x, q.m.root.position.y + 0.42 * q.scale, q.m.root.position.z), end = at(c);
    o.aim = Math.atan2(-(end.z - base.z), end.x - base.x); o.shot = this.clock; o.n++; if (!o.m.root.visible && !c.m.root.visible) return this.noise(o.kind, o.lv, base.x, base.z);      // draussen: nur hören
    const tip = o.m.tip.getWorldPosition(new V()), herd = [c], b = buffsAt(o.cell, this.units, this.map), far = unitRange(o.kind, o.lv) + b.reach, able = (q: CreepObj) => (CREEPS[q.view.kind].fly ? def.air : def.ground), cx = colOf(o.cell), cy = rowOf(o.cell);
    // Dieselben Ziele, die auch die Regeln treffen: alle in der Reihe, alle rundherum oder einer nach dem anderen
    if (def.line) { const l = Math.hypot(c.x - cx, c.y - cy) || 1, dx = (c.x - cx) / l, dy = (c.y - cy) / l, row: [number, CreepObj][] = []; for (const q of this.creeps.values()) { const a = q.x - cx, d = q.y - cy, t = a * dx + d * dy; if (q !== c && able(q) && t > l && t <= far + beyond(o.kind, o.lv) && Math.abs(a * dy - d * dx) <= def.broad) row.push([t, q]); } for (const [, q] of row.sort((a, b) => a[0] - b[0]).slice(0, 7)) herd.push(q); }
    if (def.nova) for (const q of this.creeps.values()) if (q !== c && able(q) && herd.length < 10 && Math.hypot(q.x - cx, q.y - cy) <= far + 0.2) herd.push(q);
    if (def.chain) { let cur = c; const done = new Set([to]), most = hops(o.kind, o.lv, b); while (herd.length < most) { let n: CreepObj | null = null, bd = HOP * HOP; for (const q of this.creeps.values()) if (!done.has(q.id) && able(q)) { const d = (q.x - cur.x) ** 2 + (q.y - cur.y) ** 2; if (d < bd) { bd = d; n = q; } } if (!n) break; done.add(n.id); herd.push(n); cur = n; } }
    herd.forEach((q, i) => this.fx.after(def.flight + i * (HOP_T[o.kind] ?? 0), () => this.struck(o.kind, o.lv, q, base)));
    this.noise(o.kind, o.lv, base.x, base.z); this.fx.attack(o.kind, o.lv, tip, base.clone(), [end, ...herd.slice(1).map(at)], () => (this.creeps.has(to) ? end.copy(at(c)) : end).clone(), o.n);
  }
  private cast(cell: number, pts: [number, number][]) { const o = this.folk.get(cell); if (!o) return; o.cast = this.clock; { const u = UNITS[o.kind].ult; this.wrath = { how: blowOf(o.kind), until: this.clock + u.delay + u.hits * u.every + 0.3, x: o.m.root.position.x, z: o.m.root.position.z }; } this.noise('ult-' + o.kind, o.lv, o.m.root.position.x, o.m.root.position.z); this.fx.ult(o.kind, o.lv, o.m.root.position.clone(), pts.map(([x, y]) => new V(X(y), 0, Z(x)))); if (pts.length && UNITS[o.kind].ult.aim !== 'scatter') { const p = new V(X(pts[0][1]), 0, Z(pts[0][0])), b = o.m.root.position; if (p.distanceTo(b) > 0.3) o.aim = Math.atan2(-(p.z - b.z), p.x - b.x); } this.onShout(cell, o.kind); }
  private tmp = new THREE.Vector3(); private clock = 0; private bones = new Map<number, Bones>();
  private iceG = new THREE.IcosahedronGeometry(0.62, 0); private iceM = new THREE.MeshStandardMaterial({ color: 0xa8e8ff, emissive: 0x2a8ac8, emissiveIntensity: 0.5, transparent: true, opacity: 0.6, roughness: 0.05, flatShading: true, depthWrite: false });
  private flash(p: THREE.Vector3, c: number, i: number) { if (!this.q.lights) return; const l = this.lightPool.slice(0, this.q.lights).reduce((a, b) => (a.intensity < b.intensity ? a : b)); l.color.set(c); l.position.copy(p); l.intensity = i; }
  /** Geräusch an einem Ort. Laut ist, was man sieht, der Rest der Karte klingt nur leise herüber. */
  private noise(name: string, lv: number, x: number, z = this.view.z) { if (this.menu) return; const half = (this.unit() * (this.el.clientWidth || innerWidth)) / 2, tall = (this.unit() * (this.el.clientHeight || innerHeight)) / 2, dx = (x - this.view.x) / half, far = Math.max(0, Math.abs(dx) - 1, Math.abs(z - this.view.z) / tall - 1); this.onSound(name, lv, Math.max(-1, Math.min(1, dx)), 1 / (1 + far * 6)); }
  /** Bewegt eine Figur: ausholen, zuschlagen, Spezialattacke. In Ruhe bewegt sich jedes Volk anders. */
  private animate(o: FolkObj, t: number, dt: number, now: number) {
    const m = o.m, J = m.J, def = UNITS[o.kind], act = m.act, since = t - o.shot, beatT = def.cd, cs = t - o.cast, D = def.ult.delay, casting = D > 0 && cs < D + 0.45, p = m.root.position, ease = (v: number) => 1 - Math.exp(-dt * v), king = m.rank === 5; let y = 0, squash = 0;
    if (m.rank === 6 && since > [0.95, 3.4, 2.8, 2.6][m.race]) { o.shot = t; this.noise(o.kind, 1, p.x, p.z); if (o.kind === 'forge') { m.tip.getWorldPosition(this.tmp); this.fx.burst(0, this.tmp.setY(m.foot + 0.42), 7, 1.7, 0.13); } }
    if (casting && m.rank !== 3) { const up = cs < D - 0.12; drive(m, up ? act.cast : act.hit, up ? CAST : STRIKE, dt); const e = up ? 1 - (1 - Math.min(1, cs / (D * 0.8))) ** 3 : Math.max(0, 1 - ((cs - D + 0.12) / 0.12) ** 2); y = e * (0.75 + m.scale * 0.3); if (!up) squash = Math.max(0, 1 - (cs - D) * 3) * 0.16; }
    else if (since < Math.min(0.3, beatT * 0.36) || (m.rank < 6 && since > beatT - 0.1 && since < beatT * 1.2 && this.creeps.size > 0)) { drive(m, act.hit, STRIKE, dt, !!act.swap && (o.n + +(since > 0.3)) % 2 === 0); squash = since > 0.3 ? 0 : Math.sin(Math.min(1, since * 6) * Math.PI) * [0.05, 0.15, 0.03, 0.05][m.race]; }
    else if (m.rank === 6 ? since > 0.5 : since > beatT * 0.42 && since < beatT * 1.2 && this.creeps.size > 0) drive(m, act.wind, WIND, dt, !!act.swap && o.n % 2 === 1);
    else drive(m, act.rest, REST, dt);
    if (since > 4 && !casting && now > o.home) { o.home = now + 2500; if (o.cell >= 0) o.aim = this.facing(o.cell); } let w = o.aim - m.body.rotation.y; w = Math.atan2(Math.sin(w), Math.cos(w)); m.body.rotation.y += w * ease(9);
    // Umherschauen und Gewicht verlagern, nur wenn gerade nichts los ist
    if (t > o.next) { o.next = t + rr(1.6, 4.6); o.look = Math.random() < 0.35 ? 0 : rr(-0.75, 0.75); o.lean = rr(-1, 1); } const still = !casting && since > def.cd * 1.4 ? 1 : 0; o.lookNow += (o.look * still - o.lookNow) * ease(m.race === 3 ? 1.3 : 3.2); o.leanNow += (o.lean * still - o.leanNow) * ease(1.8);
    if (J.head) { J.head.rotation.y += o.lookNow; J.head.rotation.x += o.leanNow * 0.06; } J.torso!.rotation.y += o.lookNow * 0.28; J.torso!.rotation.x -= o.leanNow * 0.05; if (J.armL) J.armL.rotation.z += Math.sin(t * 1.4 + o.ph) * 0.05; if (J.armR) J.armR.rotation.z += Math.sin(t * 1.4 + o.ph + 0.8) * 0.035;
    // Ruhebewegung: schwer atmen, sich wiegen, still stehen, an Fäden hängen
    const q = t + o.ph, tr = J.torso!, beat = m.rank === 0 ? 1.5 : king ? 0.6 : 1; let sy = 0;
    if (m.race === 0) { sy = Math.sin(q * 1.5 * beat) * 0.014; tr.rotation.x += Math.sin(q * 0.7 * beat) * 0.03; }
    if (m.race === 1) { sy = Math.sin(q * 1.1 * beat) * 0.01; m.body.rotation.z = Math.sin(q * 0.8 * beat) * 0.014 + Math.sin(q * 0.31) * 0.012; m.body.rotation.x = Math.sin(q * 0.53 * beat + 1) * 0.018; }      // wie ein Baum im Wind
    if (m.race === 2) sy = Math.sin(q * 1.3 * beat) * 0.013;
    if (m.race === 3) {                                                 // wie an Fäden: Der Körper pendelt langsam, Kopf und Arme kommen verspätet nach, ab und zu legt sich der Kopf schief
      const u = q * 0.95 * (king ? 0.7 : 1), slow = Math.sin(q * 0.37 + Math.sin(q * 0.23) * 1.4), tilt = Math.sign(slow) * slow * slow * (3 - 2 * Math.abs(slow)); tr.rotation.x += Math.sin(u) * 0.05; tr.rotation.z += Math.sin(u * 0.63 + 1.2) * 0.035; tr.rotation.y += Math.sin(u * 0.5) * 0.05;
      if (J.head) { J.head.rotation.x += Math.sin(u - 0.9) * -0.06 + tilt * 0.17; J.head.rotation.z += Math.sin(u * 0.63 + 0.3) * 0.04; } if (J.armL) J.armL.rotation.x += Math.sin(u - 1.3) * 0.06; if (J.armR) J.armR.rotation.x += Math.sin(u - 1.1) * 0.03; sy = Math.sin(u * 1.26) * 0.009;
    }
    if (act.hover) y += (act.hover + Math.sin(q * 1.9) * act.hover * 0.55) * m.scale;
    const S = m.scale * (1 + Math.min(0.12, o.grown * 0.006)), pop = Math.min(1, (now - o.born) / (king ? 900 : 420)), grow = pop < 1 ? 1 + 1.9 * (pop - 1) ** 3 + 0.9 * (pop - 1) ** 2 : 1; m.root.scale.setScalar(grow); m.body.position.y = m.foot + y; m.body.scale.set(S * o.wide * (1 + squash * 0.6 - sy * 0.6), S * o.tall * (1 - squash + sy), S * o.wide * (1 + squash * 0.6 - sy * 0.6));
    if (J.cape) { const c = J.cape, to = -(0.1 + Math.sin(q * 2.2) * 0.07 + (since < 0.35 ? 0.55 : 0) + (casting ? 0.85 : 0)), v = (c.userData.v ?? 0) + ((to - c.rotation.z) * 70 - (c.userData.v ?? 0) * 7) * Math.min(dt, 0.03); c.userData.v = v; c.rotation.z += v * Math.min(dt, 0.03); c.rotation.x = Math.sin(q * 1.7) * 0.05 + w * 0.12; } const lunge = Math.sin(Math.min(1, since * 2.2) ** 0.6 * Math.PI) * 0.5; if (J.legR) J.legR.rotation.z = casting && y > 0.2 ? 0.5 : -lunge; if (J.legL) J.legL.rotation.z = casting && y > 0.2 ? -0.35 : lunge; if (J.orbit) J.orbit.rotation.y = t * (casting ? 7 : 1.1) + o.ph; if (J.mate && o.kind === 'crypt') J.mate.rotation.y += ((since < 1.1 ? -2.1 : 0) - J.mate.rotation.y) * ease(9); else if (J.mate && o.kind === 'mammoth') { J.mate.position.y = 0.5 + (since < 0.5 ? Math.sin(since * 6.28) * 0.14 : Math.sin(q * 2.4) * 0.015); J.mate.rotation.z = Math.sin(q * 2.4) * 0.06; } else if (J.mate && (o.kind === 'pipe' || o.kind === 'pump')) { J.mate.position.y = o.kind === 'pipe' ? 0.2 : 0.04; J.mate.rotation.z = Math.sin(t * (since < 0.6 ? 14 : 1.3) + o.ph) * (since < 0.6 ? 0.12 : 0.03); } else if (J.mate && o.kind === 'altar') { J.mate.position.y = 0.66 * (1 + (o.lv - 1) * 0.1) + Math.sin(q * 1.6) * 0.04; J.mate.rotation.y = Math.sin(q * 0.6) * 0.5; } else if (J.mate) { J.mate.position.y = since < 0.9 ? Math.abs(Math.sin(since * 10)) * 0.16 : Math.max(0, Math.sin(q * 3)) * 0.02; J.mate.rotation.y = Math.sin(q * 0.7) * 0.3; }
    if (o.halo) o.halo.rotation.z = t * 0.12; if (o.kind === 'inn' && Math.random() < dt * 5) this.dust.add(p.x - 0.3, 1.0 * m.scale, p.z - 0.2, rr(0, 0.2), rr(0.4, 0.7), 0, 1.6, 0.3, C(0xf4f0ea), -0.05, 0.45, 0.4); if (o.buffed && Math.random() < dt * 3) this.add.add(p.x + rr(-0.35, 0.35), m.foot + 0.05, p.z + rr(-0.35, 0.35), 0, rr(0.5, 1.1), 0, rr(0.5, 0.9), 0.15, GOLD[0]);
    for (const [n, s] of [['wingR', 1], ['wingL', -1]] as const) if (J[n]) J[n]!.rotation.y = -s * (0.5 + Math.sin(q * (casting ? 14 : 2.6)) * (casting ? 0.5 : 0.22));
    if (o.ring) { const u = (o.ring.material as THREE.ShaderMaterial).uniforms; u.k.value += (o.energy - u.k.value) * ease(5); u.t.value = t; if (o.energy > 0.99 && Math.random() < dt * 26) { const a = rr(0, 6.28), r = 0.55 * (king ? 1.4 : 1); this.add.add(p.x + Math.cos(a) * r, m.foot, p.z + Math.sin(a) * r, 0, rr(0.8, 2.2), 0, rr(0.4, 0.9), 0.2, C(HUE[m.race], 1.8)); } }
    if ((king || (o.lv > 2 && m.rank > 0)) && Math.random() < dt * (king ? 7 * o.lv : 4)) { const r = m.scale * 0.42; this.add.add(p.x + rr(-r, r), m.foot + rr(0.2, m.top * 0.8), p.z + rr(-r, r), 0, rr(0.3, 1), 0, rr(0.5, 1.1), king ? 0.24 : 0.15, any([C(HUE[m.race], 1.6), C(HOT[m.race], 1.3)])); }
  }

  /** Ein Bild. Wird von main.ts aufgerufen, für Aufnahmen auch mit fester Zeit. */
  frame(now = performance.now(), dtFix?: number) {
    if (this.testing) { this.renderer.info.reset(); let i = 0; for (const o of this.staged) o.children[1].rotation.y += Math.sin(now / 600 + i++) * 0.01; }
    const dt = dtFix ?? Math.min(0.1, (now - this.last) / 1000), t = now / 1000, g = dt * this.rate, clock = (this.clock += g); this.last = now; this.blastT += g; uTime.value = t; this.world.tick?.(t); this.frames++; if (this.dirty && now - this.pathAt > 240) this.repaint(now);
    if (this.q.every > 1) this.renderer.shadowMap.needsUpdate = this.frames % this.q.every === 0;
    if (!this.menu) { const k = (dt * 15 * this.vast()) / this.view.zoom; if (document.fullscreenElement && this.mouse[0] >= 0) { const [mx, my] = this.mouse, w = innerWidth, h = innerHeight; if (mx < 4) this.shift(-k, 0); else if (mx > w - 5) this.shift(k, 0); if (my < 4) this.shift(0, -k); else if (my > h - 5) this.shift(0, k); if (mx < 4 || mx > w - 5 || my < 4 || my > h - 5) this.goal = null; } if (this.keys.has('ArrowLeft') || this.keys.has('KeyA')) this.shift(-k, 0); if (this.keys.has('ArrowRight') || this.keys.has('KeyD')) this.shift(k, 0); if (this.keys.has('ArrowUp') || this.keys.has('KeyW')) this.shift(0, -k); if (this.keys.has('ArrowDown') || this.keys.has('KeyS')) this.shift(0, k); if (this.keys.size && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyW', 'KeyA', 'KeyS', 'KeyD'].some(q => this.keys.has(q))) this.goal = null; if (this.goal) { const g = this.goal, f = 1 - Math.exp(-dt * (g.slow ? 1.9 : 6)); this.view.x += (g.x - this.view.x) * f; this.view.z += (g.z - this.view.z) * f; this.view.zoom += (g.zoom - this.view.zoom) * f; if (Math.abs(g.zoom - this.view.zoom) + Math.abs(g.x - this.view.x) + Math.abs(g.z - this.view.z) < 0.01) this.goal = null; } this.glide(dt); this.bound(); }
    this.place(t); this.findEdges();
    // Gegner zwischen zwei Spielständen weich bewegen
    const film = this.film.step(dt, this.rate), a = film?.a, b = film?.b, f = film?.f ?? 1, ease = 1 - Math.exp(-g * 18);      // `ease` rundet die Ecken des Wegs
    this.bars.begin(); if (this.pulled) this.pulled.k += g * 3;
    for (const c of this.creeps.values()) {
      const p = a?.c.get(c.id), q = b?.c.get(c.id) ?? c.view, r = p ?? q, nx = c.x + (r.x + (q.x - r.x) * f - c.x) * ease, ny = c.y + (r.y + (q.y - r.y) * f - c.y) * ease, def = CREEPS[c.view.kind], dx = ny - c.y, dz = nx - c.x, d = Math.hypot(dx, dz); c.x = nx; c.y = ny; const o = c.m.root;
      const was = c.yaw; if (d > 0.0015) { let w = Math.atan2(-dz, dx) - c.yaw; w = Math.atan2(Math.sin(w), Math.cos(w)); c.yaw += w * Math.min(1, g * 12); }
      const lift = def.fly ? 0.95 + Math.sin(clock * 1.1 + c.id) * 0.07 : 0, rise = Math.min(1, this.map.gates.reduce((q, g) => Math.min(q, Math.abs(ny - rowOf(g.cell) - g.side) + (def.fly ? 0 : Math.abs(nx - colOf(g.cell)))), 9) + 0.15); o.position.set(X(ny) + Math.sin(c.yaw) * c.side, lift, Z(nx) + Math.cos(c.yaw) * c.side); o.rotation.set(0, c.yaw, 0); o.scale.setScalar(c.scale * (0.35 + 0.65 * rise));
      if (!this.seen(o)) { c.step += d * pace(c.m, c.scale); continue; }
      // Der Schritt folgt dem Weg, darum rutschen die Füsse nicht. Wer steht, setzt die Füsse weich ab.
      const speed = g > 0 ? d / g : 0, near = 1 - Math.exp(-g * 9), still = c.view.iced; if (!still) { c.go += (Math.min(1, speed / (def.speed * 0.45)) - c.go) * near; c.turn += (Math.max(-3, Math.min(3, (c.yaw - was) / Math.max(g, 0.004))) - c.turn) * near; c.step += d * pace(c.m, c.scale); c.hurt = Math.max(0, c.hurt - g * 4.5); wear(c.feel, g, c.view.burning); o.position.y += walk(c.m, { step: c.step, go: c.go, turn: c.turn, hurt: c.hurt, t: clock, id: c.id, ...c.feel }) * c.scale; } else wear(c.feel, g, false, true);
      if (this.pulled) { const u = this.pulled, dx2 = u.p.x - o.position.x, dz2 = u.p.z - o.position.z, d2 = Math.hypot(dx2, dz2); if (d2 < u.r) { const k = Math.min(1, u.k) * 0.72, a = t * 5 + c.id; o.position.x += dx2 * k + Math.cos(a) * 0.45 * k; o.position.z += dz2 * k + Math.sin(a) * 0.45 * k; o.position.y += k * (0.7 + Math.sin(a * 1.3) * 0.3); o.rotation.z += a; } }
      if (c.view.iced !== !!c.ice?.visible) { if (c.view.iced) { if (!c.ice) { c.ice = new THREE.Mesh(this.iceG, this.iceM); c.ice.position.y = c.m.h * 0.45; c.ice.scale.set(1.05, c.m.h * 1.05, 0.95); c.m.root.add(c.ice); } c.ice.visible = true; this.noise('eis', 1, o.position.x, o.position.z); } else { c.ice!.visible = false; this.fx.debris(this.fx.shard, o.position.clone().setY(0.4), 4, 1.6, 0.7); } }
      if (c.view.stunned && !c.view.iced && !this.pulled && Math.random() < g * 14) { const a = t * 7 + c.id; this.add.add(o.position.x + Math.cos(a) * 0.3, lift + c.top - 0.1, o.position.z + Math.sin(a) * 0.3, 0, 0, 0, 0.35, 0.2, C(0xfff0a0, 1.7)); } if (c.view.burning && Math.random() < g * 22) this.add.add(o.position.x + rr(-0.2, 0.2) * c.scale, lift + rr(0.1, 0.7) * c.m.h * c.scale, o.position.z + rr(-0.2, 0.2) * c.scale, 0, rr(0.7, 1.5), 0, rr(0.25, 0.5), 0.3, any(FIRE)); if (c.view.cursed && Math.random() < g * 11) { const a = rr(0, 6.28), r = 0.34 * c.scale + 0.08; this.dust.add(o.position.x + Math.cos(a) * r, lift + rr(0.1, 0.9) * c.m.h * c.scale, o.position.z + Math.sin(a) * r, -Math.sin(a) * 0.5, rr(0.1, 0.4), Math.cos(a) * 0.5, rr(0.6, 1), rr(0.2, 0.34), any(HAZE), -0.1, 0.55); }
      if (!def.fly && Math.random() < g * (isBoss(c.view.kind) ? 9 : 1.4)) this.dust.add(o.position.x, 0.06, o.position.z, rr(-0.3, 0.3), rr(0.1, 0.5), rr(-0.3, 0.3), 0.6, 0.3 * c.scale, any(DUST), 0, 0.5); if (c.view.slowed && Math.random() < g * 9) this.add.add(o.position.x + rr(-0.25, 0.25), lift + rr(0.1, 0.8) * c.m.h * c.scale, o.position.z + rr(-0.25, 0.25), 0, 0.3, 0, 0.5, 0.17, any(AQUA));
      const hp = c.view.hp; if (hp < 0.999 || isBoss(c.view.kind)) this.bars.put(o.position.x, lift + c.top, o.position.z, c.barW, Math.max(0.02, hp));
    }
    let kl = 0; for (const o of this.folk.values()) { if (!this.seen(o.m.root)) continue; this.animate(o, clock, g, now); if (o.m.rank === 5 && kl < this.kingLights.length) { const l = this.kingLights[kl++]; l.color.set(HUE[o.m.race]); l.position.set(o.m.root.position.x, o.m.root.position.y + 1.6 + o.lv * 0.5, o.m.root.position.z + 0.6); l.intensity = 3 + o.lv * 2 + Math.sin(t * 6 + o.ph); } } for (; kl < this.kingLights.length; kl++) this.kingLights[kl].intensity = 0;
    for (const [id, b] of this.bones) { const p = film?.a.m.get(id), q = film?.b.m.get(id) ?? p; if (q) { const r = p ?? q; b.x = X(r.y + (q.y - r.y) * f); b.z = Z(r.x + (q.x - r.x) * f); } const o = b.m.root, k = 1 - Math.exp(-g * 13), dx = (b.x - o.position.x) * k, dz = (b.z - o.position.z) * k, d = Math.hypot(dx, dz), age = Math.min(1, (now - b.born) / 420); o.position.x += dx; o.position.z += dz; if (d > 0.002) { let w = Math.atan2(-dz, dx) - b.yaw; w = Math.atan2(Math.sin(w), Math.cos(w)); b.yaw += w * k; } b.step += d * 9 + (d < 0.004 ? g * 12 : 0); o.position.y = (age - 1) * 0.9 + Math.abs(Math.sin(b.step)) * 0.05; o.rotation.set(0, b.yaw, Math.sin(b.step * 0.5) * 0.08); for (const l of b.m.limbs) l.o.rotation.z = Math.sin(b.step + l.phase) * l.amp; }
    this.fx.step(g); for (const l of this.lightPool) l.intensity *= Math.exp(-g * 9);
    for (const q of this.fades) { q.t += g; if (q.t > 0) q.f(Math.min(1, q.t / q.dur)); if (q.t >= q.dur) q.end?.(); } this.fades = this.fades.filter(q => q.t < q.dur);
    // Dauerndes Leben: Fackeln, Portal, Quelle, Glühwürmchen
    const W0 = this.world, L0 = this.lights, near = W0.gates.length; W0.fires.forEach(p => { for (let k = 0; k < 2; k++) if (Math.random() < (g * 68) / Math.sqrt(near * 2 + 2)) this.add.add(p.x + rr(-0.07, 0.07), p.y - 0.08, p.z + rr(-0.07, 0.07), rr(-0.12, 0.12), rr(0.7, 1.5), rr(-0.12, 0.12), rr(0.25, 0.6), 0.36, any(FIRE)); }); L0.fires.forEach((l, i) => (l.intensity = 7 + Math.sin(t * 13 + i * 3) * 1.4 + Math.sin(t * 29 + i) * 0.9));
    W0.gates.forEach(({ p, side }, i) => { if (near > 1 && !this.online[i]) return; if (Math.random() < g * 30) { const q = rr(0, 6.28), u = Math.cos(q) * 0.95; this.add.add(p.x - side * (0.05 - u * 0.66), 1.45 + Math.sin(q) * 1.25, p.z + u * 0.75, -side * rr(0.4, 1.5), rr(-0.2, 0.5), rr(0, 1), rr(0.6, 1.3), 0.22, any(MAGE)); } });
    if (W0.mist) { const p = W0.mist; for (let k = 0; k < 2; k++) if (Math.random() < g * 40) this.dust.add(p.x + rr(-0.3, 0.3), p.y + rr(0, 0.3), p.z + rr(-0.8, 0.8), rr(-0.9, 0.1), rr(0.3, 1.1), rr(-0.3, 0.3), rr(0.6, 1.3), rr(0.3, 0.6), C(0xe8fbff), 0.3, 0.4, 0.8); }
    if (Math.random() < g * 34) { const q = rr(0, 6.28); this.add.add(W0.well.x + Math.cos(q) * rr(0, 0.7), 0.6, W0.well.z + Math.sin(q) * rr(0, 0.7), 0, rr(0.5, 1.7), 0, rr(0.6, 1.4), 0.2, any(AQUA)); } if (Math.random() < g * 9 * Math.min(3, W0.hx / 7)) this.add.add(rr(-W0.hx - 3, W0.hx + 3), rr(0.3, 1.8), rr(-W0.hz - 1.5, W0.hz + 1.5), rr(-0.3, 0.3), rr(0.05, 0.35), rr(-0.2, 0.2), rr(2, 4), 0.11, C(0xf8ff9a, 1.5)); L0.portal.intensity = 22 + Math.sin(t * 5) * 5; L0.well.intensity = 18 + Math.sin(t * 2.4) * 4;
    this.add.step(g); this.dust.step(g);
    const grid = this.gridM.material as THREE.MeshBasicMaterial; grid.opacity += ((this.tool && this.tool !== 'ping' && !this.menu ? (this.map.wild ? 0.48 : 0.62) : 0) - grid.opacity) * Math.min(1, dt * 8); this.gridM.visible = this.gridH.visible = grid.opacity > 0.01; this.tileM.opacity = Math.min(1, grid.opacity * (this.tool === 'wall' ? 0 : 1.45 + Math.sin(t * 3) * 0.15)); this.tileM.color.set(this.tool === 'wall' ? 0xffffff : 0xffd24a); this.ring.rotation.z = t * 0.3; if (this.marks?.visible) { this.marks.visible = this.arrow.visible = !this.menu; if (!this.calm) { (this.marks.material as THREE.MeshBasicMaterial).opacity = 0.68 + Math.sin(t * 4) * 0.25; this.arrow.position.y = this.arrowY + Math.abs(Math.sin(t * 3)) * 0.22; this.arrow.rotation.y = t * 1.5; } }
    const wp = this.wisps.geometry.attributes.position as THREE.BufferAttribute, gap = 1.3, off = (t * 1.7) % gap; let wi = 0;
    for (const way of this.routes) for (let q = off; q < way.length - 1 && wi < 240; q += gap) { const k = Math.floor(q), A = way[k], N = way[k + 1], g = q - k; wp.setXYZ(wi++, X(rowOf(A) + (rowOf(N) - rowOf(A)) * g), 0.17 + Math.sin(t * 3 + wi) * 0.05, Z(colOf(A) + (colOf(N) - colOf(A)) * g)); } this.wisps.geometry.setDrawRange(0, wi); wp.needsUpdate = true;
    this.bars.end(); this.placePerk(); this.refine(now); this.scene.updateMatrixWorld(); this.crowd.sync(); this.composer.render();
  }
}
/** Ring am Boden, der sich füllt, bis die Spezialattacke bereit ist. */
export const energyMat = (c: number) => new THREE.ShaderMaterial({ uniforms: { c: { value: C(c) }, k: { value: 0 }, t: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 u; void main(){ u=uv-.5; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform vec3 c; uniform float k,t; varying vec2 u; void main(){ float d=length(u)*2., a=fract(atan(u.x,-u.y)/6.2832+.5); float r=smoothstep(.8,.84,d)*smoothstep(.97,.93,d); float f=step(a,k); float p=k>.985?1.05+sin(t*9.)*.35:.7; gl_FragColor=vec4(c*(f*p+.1),r*(f*.8+.2)); }' });
