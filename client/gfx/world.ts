// Die Landschaft: Hochebene mit Klippen, Fluss, Wald, Ruinen, Fackeln.
import * as THREE from 'three';
import * as P from './paint.ts';
import { Kit, fine, boulder, conifer, broadleaf, portal, fountain, torch, ruin, stump, guardian, bridge, ladder, crystals, toadstool, reeds, mats, TEAM } from './models.ts';
import { W, H, bend } from '../../shared/maps.ts';
import * as T from './town.ts';
import { terrain } from './terrain.ts';
import { city, finder } from './city.ts';
import type { City, Spot } from './city.ts';
import type { GameMap, Rect } from '../../shared/maps.ts';
import { colOf, rowOf } from '../../shared/sim.ts';

/** Die Mitte der gerade gezeigten Karte in Zeilen und Spalten. Dort liegt der Nullpunkt des Bildes. */
const origin = { r: (H - 1) / 2, c: (W - 1) / 2 };
export const center = (m: GameMap) => { const [c0, r0, c1, r1] = m.rect; origin.r = (r0 + r1) / 2; origin.c = (c0 + c1) / 2; };
export const X = (row: number) => row - origin.r, Z = (col: number) => col - origin.c;     // Spielreihen laufen auf dem Bildschirm von links nach rechts
export const uTime = { value: 0 }, uFog = { value: new THREE.Vector2(25, 47) };
const noise = (() => { const r = P.rnd(11), g = new Float32Array(4096).map(() => r()); const v = (x: number, y: number) => g[((x & 63) + (y & 63) * 64)]; return (x: number, y: number) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, k = y - j, a = f * f * (3 - 2 * f), b = k * k * (3 - 2 * k); return (v(i, j) * (1 - a) + v(i + 1, j) * a) * (1 - b) + (v(i, j + 1) * (1 - a) + v(i + 1, j + 1) * a) * b; }; })();
const fbm = (x: number, y: number) => noise(x, y) * 0.6 + noise(x * 2.1, y * 2.1) * 0.28 + noise(x * 4.3, y * 4.3) * 0.12;
const smooth = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
export const WATER = -0.85;
/** Farbe hinter der Welt. */
const SKY = 0x1c2f5a;
const UP = new THREE.Vector3(0, 1, 0);
/** Halbe Länge und Breite der Karte in Feldern, vom Rand der äussersten Felder aus. */
export const extent = (m: GameMap) => { const [c0, r0, c1, r1] = m.rect; return { hx: (r1 - r0) / 2, hz: (c1 - c0) / 2 }; };
/** So hoch liegt ein Felsvorsprung über dem Boden der Schlucht. */
export const LEDGE = 1;
type Box = [x0: number, z0: number, x1: number, z1: number];
const boxOf = ([c0, r0, c1, r1]: Rect): Box => [X(r0) - 0.5, Z(c0) - 0.5, X(r1) + 0.5, Z(c1) + 0.5];
const away = (b: Box, x: number, z: number) => Math.hypot(Math.max(0, b[0] - x, x - b[2]), Math.max(0, b[1] - z, z - b[3]));
/** Ebene Plätze für alles, was gross ist: ein Wahrzeichen je Tor, dazu Bahnhof, Hochhäuser, Stadthaus, Stadion und Burg. */
function places(m: GameMap): Spot[] {
  const { hx, hz } = extent(m), top = -hz - 4.7; return [...m.gates.map((g, i): Spot => ({ x: g.side * (hx + 4.6), z: Z(colOf(g.cell)) - 4.7, r: 2.5, h: 0.32, what: m.town!.gates[i] })),
    // Lage wie in Wirklichkeit, von der Altstadt aus gesehen: Bahnhof und roter Turm im Nordwesten, Spital im Norden, Stadthaus im Nordosten,
    // Hochhaus und Stadion im Westen, Technorama und Mörsburg weit im Nordosten, Schloss Hegi im Osten, Kyburg im Süden
    { x: -21, z: top, r: 1.7, h: 0.3, what: 'Hauptbahnhof' }, { x: -24, z: top, r: 1.7, h: 0.3, what: '' }, { x: -18, z: top, r: 1.7, h: 0.3, what: '' }, { x: -11.5, z: top - 0.2, r: 1.6, h: 0.3, what: 'Turm' },
    { x: -2.6, z: top - 0.1, r: 2.1, h: 0.3, what: 'Kantonsspital' }, { x: 11.5, z: top - 0.1, r: 2.2, h: 0.3, what: 'Stadthaus' }, { x: -hx - 12.7, z: 4.1, r: 1.8, h: 0.3, what: 'Scheibe' }, { x: -hx - 12.7, z: -4.2, r: 2.7, h: 0.3, what: 'Schützenwiese' },
    { x: hx + 12.7, z: top - 0.1, r: 2.4, h: 0.3, what: 'Technorama' }, { x: hx + 12.7, z: -4.1, r: 2.4, h: 0.3, what: 'Schloss Hegi' }, { x: hx + 20, z: -hz - 13.5, r: 1.8, h: 2.6, what: 'Mörsburg' }, { x: 13, z: hz + 11.6, r: 2.3, h: 1.6, what: 'Kyburg' }];
}
/** Höhe der Landschaft einer Karte: Felder ganz flach, daneben Schlucht, Vorsprünge, Wassergraben, hinten Klippen, vorne der Fluss. */
function relief(m: GameMap) {
  const { hx, hz } = extent(m), doors = m.gates.map(g => [g.side as number, Z(colOf(g.cell))]), land = m.rects.map(boxOf), ledges = m.ledges.map(boxOf), ridges = m.ridge.map(boxOf), wx = X(m.well[1]), wz = Z(m.well[0]), ISLE = m.isle, MOAT = m.moat, fall = wx + MOAT + 3 > hx;
  // Bäche als dichte Punktfolge, dazu ebene Plätze für die Häuser rund um die Tore
  const brooks = m.streams.map(l => bend(l, 9).map(([c, r]) => [X(r), Z(c)] as const)), pads = m.town ? places(m) : [];
  const brook = brooks.length ? finder(brooks.flat(), 3) : () => 99, plan = m.town ? city(hx, hz, doors.map(([side, z]) => ({ side, z })), brook, pads) : null;
  const passes = m.wild ? [] : m.gates.map(g => { const [, r0, , r1] = g.pass; return { x0: X(r0) - 0.5, x1: X(r1) + 0.5, z: Z(colOf(g.cell)), w: (g.rect[2] - g.rect[0]) / 2 + 0.5 }; });
  /** Felsvorsprung mit ausgebrochener Kante. */
  const ledge = (h: number, d: number, x: number, z: number) => { if (d >= 0.75) return h; const e = Math.max(0, noise(x * 1.25 + 7, z * 1.25 + 60) * 0.42 + noise(x * 3.7, z * 3.7 + 9) * 0.16 - 0.17) * 0.75; return Math.max(h, LEDGE * (1 - smooth(0.02 + e, 0.24 + e * 1.35, d))); };
  const wild = m.wild ? terrain(m, X(0), Z(0)) : null;
  /** Abstand zu allem, worauf jemand steht oder läuft. */
  const off = wild ? wild.off : (x: number, z: number) => { let d = 99; for (const b of land) d = Math.min(d, away(b, x, z)); for (const b of ledges) d = Math.min(d, away(b, x, z)); return d; };
  /** Wie felsig eine Gegend ist: 0 sanfter Waldboden, 1 Felswand. */
  const crag = (x: number, z: number) => smooth(0.4, 0.6, fbm(x * 0.13 + 31, z * 0.13 + 17) + (wild!.rock(x, z) < 1.6 ? 0.25 : 0));
  /** Das Tal: Hügel, Felswände und Böschungen, die direkt am Rand des offenen Landes beginnen. Vorne bleiben sie so niedrig, dass sie niemanden verdecken. */
  const hills = (x: number, z: number, d: number, n: number) => {
    const e = d + (noise(x * 1.1 + 12, z * 1.1) - 0.5) * 0.5, k = crag(x, z), rise = smooth(0.12, 0.95, e) * (0.3 + n * 0.35 + k * (0.75 + n * 0.8)) + smooth(1.5, 2.6, e) * (0.35 + k * 0.9) + smooth(3, 4.4, e) * (0.4 + k * 0.6);
    return Math.min(rise, 0.22 + 0.7 * wild!.behind(x, z));
  };
  const height = (x: number, z: number) => {
    const n = fbm(x * 0.32 + 9, z * 0.32 + 5), dx = Math.max(0, Math.abs(x) - hx - 1.1), back = Math.max(0, -z - hz - 0.9), wob = (n - 0.5) * 1.1, near = off(x, z), front = Math.max(0, z - hz - 0.95 + (wild ? (noise(x * 0.24 + 70, 3.5) * 2.7 - 0.7) * smooth(0.4, 1.8, near) : 0));
    let gate = 0; for (const [side, gz] of doors) if (x * side > 0) gate = Math.max(gate, 1 - smooth(1.4, 2.6, Math.abs(z - gz)));
    let h = 0;
    if (plan) { h += smooth(0.2, 1.2, Math.max(dx, back) + wob * 0.3) * (0.26 + n * 0.1) * (1 - gate * (1 - smooth(1, 3, dx))) + plan.rise(x, z) * (1 + (n - 0.5) * 0.35); if (Math.abs(z - plan.rail) < 2.4) h += (0.2 - h) * (1 - smooth(1.5, 2.4, Math.abs(z - plan.rail))); }
    else if (wild) { const d = Math.max(near, dx + 0.3, back); h += hills(x, z, d, n) * (1 - gate * (1 - smooth(3, 5, dx))) * (1 - smooth(0.1, 1.2, front)) + smooth(2.6, 3.6, back + wob) * 1.1 + smooth(5.4, 6.6, back + wob) * 1.5 + smooth(4, 5.4, dx + wob) * 1.1 * (1 - smooth(-1, 3, front)); }
    else {
    h += smooth(0.1, 0.75, back + wob * 0.55) * (1.5 + n * 0.9) + smooth(2.6, 3.4, back + wob) * 1.5 + smooth(5.4, 6.4, back + wob) * 1.6;
    h += smooth(0.3, 1.0, dx + wob * 0.6) * (0.95 + n * 0.7) * (1 - gate) * (1 - smooth(0.2, 1.6, front)) + smooth(4, 5.2, dx + wob) * 1.3 * (1 - smooth(-1, 3, front));
    }
    h -= smooth(0.15, 1.0, front + wob * 0.5) * 1.25 * (1 - smooth(4.4, 6.2, front + wob * 1.6)); h += smooth(5.6, 7, front + wob) * 0.6;
    if (!wild && !dx && !back && !front && near > 0.05) {
      let rid = 9, gorge = 0, north = 0; for (const b of ridges) rid = Math.min(rid, away(b, x, z)); if (!m.town) for (const p of passes) if (Math.abs(z - p.z) < p.w + 0.6) { const k = smooth(0, 0.8, Math.min(x - p.x0, p.x1 - x) + 0.35 + (noise(x * 0.9 + 12, z * 0.9) - 0.55) * 1.6); if (k > gorge) { gorge = k; north = z < p.z ? 1 : 0; } }
      const open = m.town ? smooth(0.1, 0.7, near) * 0.22 : rid < 0.1 ? smooth(0.12, 0.8, near + wob * 0.35) * (0.62 + n * 0.8) : smooth(0.5, 1.4, near + wob * 0.5) * (0.8 + n * 0.8);
      h = Math.max(open, gorge * smooth(0.05, 0.95, near + wob * 1.1 + (noise(x * 2.6, z * 2.6 + 33) - 0.5) * 0.4) * (north ? 2.1 + n * 1.7 : 0.85 + n * 1.3));           // hinten hohe Wände, vorne niedrige, damit sie nichts verdecken
    }
    if (near < 0.95) h *= smooth(0.05 + noise(x * 1.7 + 40, z * 1.7) * 0.5, 0.95, near + 0.1);                    // wo gebaut wird, ist der Boden ganz flach, sonst ragt er durch den Pfad
    if (wild) h = ledge(h, wild.rock(x, z), x, z); else for (const b of ledges) h = ledge(h, away(b, x, z), x, z);
    for (const p of pads) { const d = Math.hypot(x - p.x, z - p.z); if (d < p.r + 1.6) h += (p.h - h) * (1 - smooth(p.r, p.r + 1.6, d)); }
    if (brooks.length && near > 0.02) { const d = brook(x, z) + (noise(x * 1.4 + 5, z * 1.4) - 0.5) * 0.35; if (d < 2.4) { const k = smooth(0, 0.9, near); h += (Math.min(h, -0.8 * k) - h) * (1 - smooth(0.85, dx ? 2.2 : 1.35, d)); } }
    // Wassergraben um die Quelle, auf Karten mit Klippe dahinter führt ein Bach vom Wasserfall hinein
    const q = Math.hypot(x - wx, z - wz) + (noise(x * 0.85 + 3, z * 0.85 + 21) - 0.5) * 0.5 + (noise(x * 2.3 + 30, z * 2.3) - 0.5) * 0.16, ring = 0.78 - Math.abs(q - (ISLE + MOAT) / 2 - 0.02); h -= smooth(-0.12, 0.45, ring + wob * 0.12) * (h + 0.95);
    if (fall) { const run = Math.min(1.0 - Math.abs(z - wz), x - wx - MOAT + 0.9, wx + MOAT + 1.75 - x); if (run > -0.2) h -= smooth(-0.15, 0.35, run) * (h + 0.95); if (x > wx + MOAT + 1.4 && Math.abs(z - wz) < 4) h = Math.max(h, smooth(1.5, 2.1, x - wx - MOAT) * (1 - smooth(2.2, 4, Math.abs(z - wz))) * (2.9 + n * 0.6)); }
    return h + (dx || back || front ? (fbm(x * 0.9, z * 0.9) - 0.5) * 0.22 * smooth(0, 0.6, dx + back + front) : 0);
  };
  return { height, off, hx, hz, doors, passes, land, ledges, ridges, wx, wz, fall, ISLE, MOAT, brooks, brook, pads, plan, wild };
}
/** Wasser mit wandernden Lichtadern. */
const waterMat = (deep = 0, saum = 1e4) => new THREE.ShaderMaterial({
  transparent: true, uniforms: { t: uTime, fogC: { value: new THREE.Color(0x33508c) }, fogR: uFog, deep: { value: deep }, saum: { value: saum }, dunst: { value: new THREE.Color(SKY) } },
  vertexShader: 'varying vec3 w; varying float d; void main(){ vec4 p=modelMatrix*vec4(position,1.); w=p.xyz; vec4 v=viewMatrix*p; d=-v.z; gl_Position=projectionMatrix*v; }',
  fragmentShader: `uniform float t,deep,saum; uniform vec3 fogC,dunst; uniform vec2 fogR; varying vec3 w; varying float d;
      vec2 h(vec2 p){ p=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))); return fract(sin(p)*43758.5453); }
      float cell(vec2 p){ vec2 i=floor(p),f=fract(p); float a=8.,b=8.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(float(x),float(y)),o=h(i+g); o=.5+.42*sin(t*.9+6.28*o); float q=length(g+o-f); if(q<a){b=a;a=q;}else if(q<b)b=q; } return b-a; }
      void main(){ vec2 p=w.xz*vec2(.75,1.1)*(1.+deep*.7)+vec2(-t*.35,0.); float c=cell(p+.35*sin(p.yx*1.3+t*.5)),c2=cell(p*2.1+4.); float line=1.-smoothstep(.02,.13,c); float sp=1.-smoothstep(.0,.05,c2);
        vec3 col=mix(vec3(.03,.3,.46),vec3(.06,.58,.66),smoothstep(0.,.6,c)); col=mix(col,col*vec3(.6,1.05,1.3)+vec3(0.,.1,.16),deep); col+=line*vec3(.35,.62,.6)+sp*vec3(.28,.34,.3); float f=smoothstep(fogR.x,fogR.y,d); gl_FragColor=vec4(mix(dunst,mix(col,fogC,f),smoothstep(.5,9.,saum-abs(w.x))),.93);
      }` });
const coarse = <T>(f: () => T): T => { const keep = fine.q; fine.q = 0; try { return f(); } finally { fine.q = keep; } };
export interface World { group: THREE.Group; fires: THREE.Vector3[]; air: THREE.Object3D; mist: THREE.Vector3 | null; gates: { p: THREE.Vector3; side: number }[]; well: THREE.Vector3; tufts: THREE.Object3D; hx: number; hz: number; swirls: THREE.Object3D[]; tick: ((t: number) => void) | null; detail: (on: boolean) => void; /** Dreht die Ortsschilder zur Kamera. */ face: (yaw: number) => void; free: () => void }
/** Die Lichter gehören zu keiner Karte. Bliebe ihre Zahl nicht gleich, müsste die Grafikkarte alles neu übersetzen. */
export interface Lights { sun: THREE.DirectionalLight; portal: THREE.PointLight; well: THREE.PointLight; fires: THREE.PointLight[]; day: (k: number) => void; place: (w: World, gate: number) => void; follow: (x: number, z: number, rx: number, rz: number) => void }

export function makeLights(scene: THREE.Scene): Lights {
  scene.background = new THREE.Color(SKY); scene.fog = new THREE.Fog(0x33508c, 25, 47);
  const sky = new THREE.HemisphereLight(0xb4d4ff, 0x8a7a4a, 1.75); scene.add(sky);
  const sun = new THREE.DirectionalLight(0xffdf9e, 3.5); sun.position.set(-9, 13, 5.5); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03; Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 11, bottom: -11, near: 1, far: 40 }); scene.add(sun, sun.target);
  const rim = new THREE.DirectionalLight(0x7a8cff, 0.9); rim.position.set(8, 6, -10); scene.add(rim);

  const light = (c: number, i: number, d: number) => { const l = new THREE.PointLight(c, i, d, 1.6); scene.add(l); return l; };
  const portal = light(0xff3ad0, 22, 8), well = light(0x46f0ff, 20, 8), fires = [0, 1].map(() => light(0xff8a2a, 9, 6));
  return { sun, portal, well, fires, day: k => { sky.intensity = 1.75 * k; sun.intensity = 3.5 * k; rim.intensity = 0.9 * k; },
    place: (w, gate) => {
      const g = w.gates[gate] ?? w.gates[0]; portal.position.set(g.p.x - g.side * 0.9, 1.4, g.p.z); well.position.copy(w.well).setY(1.9); well.intensity = w.tick ? 5 : 20; fires.forEach((l, i) => l.position.copy(w.fires[i * 2]).setY(w.fires[i * 2].y));
      const big = Math.max(w.hx / 7, w.hz / 5.5, 1), c = sun.shadow.camera; sun.userData.o = sun.position.set(-9, 13, 5.5).multiplyScalar(Math.min(2.2, big)).clone(); Object.assign(c, { left: -w.hx - 6, right: w.hx + 6, top: w.hz * 1.05 + 5.8, bottom: -w.hz * 1.05 - 5.8, near: 1, far: 34 + 24 * big }); c.updateProjectionMatrix();
    },
    follow: (x, z, rx, rz) => { const c = sun.shadow.camera, k = Math.max(rx, rz) * 1.08 + 3.5, px = (2 * k) / sun.shadow.mapSize.x, gx = Math.round(x / px) * px, gz = Math.round(z / px) * px; if (Math.abs(c.right - k) > 0.02) { Object.assign(c, { left: -k, right: k, top: k, bottom: -k }); c.updateProjectionMatrix(); } sun.target.position.set(gx, 0, gz); const f = sun.userData.o as THREE.Vector3; sun.position.set(gx + f.x, f.y, gz + f.z); sun.updateMatrixWorld(); sun.target.updateMatrixWorld(); } };
}
/** Baut die Landschaft einer Karte. Steht noch nicht in der Szene. */
export function makeWorld(map: GameMap): World {
  const g = new THREE.Group(), { height, off, hx, hz, doors, passes, land: fields, ledges, ridges, wx, wz, fall, ISLE, MOAT, brooks, brook, pads, plan, wild } = relief(map), town = map.town, ox = hx - 7, oz = hz - 5, area = ((hx * 2 + 1) * (hz * 2 + 1)) / 165;

  const far = plan ? 10 : 0, south = plan ? 13 : 0;                  // so viel weiter reicht das Land rund um eine Stadt
  // Boden: Gras, Fels an Steilhängen, Erde am Ufer
  const grassT = P.grass(), rockT = P.rock(228, 10, 54), geo = new THREE.PlaneGeometry(76 + ox * 2 + far * 2, 40 + oz * 2 + far + south, Math.round((76 + ox * 2 + far * 2) * 3.4), Math.round((40 + oz * 2 + far + south) * 3.6)); geo.rotateX(-Math.PI / 2); geo.translate(0, 0, -3 - far / 2 + south / 2);
  const pos = geo.attributes.position, pave = new Float32Array(pos.count), tint = new Float32Array(pos.count * 3), kind = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), z = pos.getZ(i), h = height(x, z), e = 0.22, s = Math.hypot(height(x + e, z) - height(x - e, z), height(x, z + e) - height(x, z - e)) / (2 * e); pos.setY(i, h); if (plan) { const d = plan.road(x, z); pave[i] = Math.abs(x) < hx + 1.2 && z > -hz - 1 ? 0 : 1 - smooth(0.55, 0.95, d); } kind[i] = smooth(0.55, 1.15, s) + smooth(-0.25, -0.7, h) * 0.75; const n = fbm(x * 0.5, z * 0.5), k = 0.8 + n * 0.45; tint.set([k * (0.9 + n * 0.25), k, k * (0.95 - n * 0.2)], i * 3); }
  geo.computeVertexNormals(); geo.setAttribute('color', new THREE.BufferAttribute(tint, 3)); geo.setAttribute('aRock', new THREE.BufferAttribute(kind, 1)); geo.setAttribute('aPave', new THREE.BufferAttribute(pave, 1));
  const cw = hx * 2 + 4, ch = hz * 2 + 4, res = area > 14 ? 32 : area > 3 ? 46 : 64, to = (b: Box) => [(b[0] + cw / 2) * res, (b[1] + ch / 2) * res, (b[2] + cw / 2) * res, (b[3] + ch / 2) * res], turf = P.turf(Math.round(cw * res), Math.round(ch * res), res, grassT.image as HTMLCanvasElement, { field: (wild ? [...fields, ...ledges] : fields).map(to), hill: wild ? ledges.map(to) : [], pass: passes.map(p => to([p.x0, p.z - 1.5, p.x1, p.z + 1.5])), ledge: wild ? [] : ledges.map(to), bog: map.bogs.map(boxOf).map(to), isle: [(wx + cw / 2) * res, (wz + ch / 2) * res, (ISLE + 0.12) * res, (MOAT - 0.06) * res], roads: town ? map.gates.map(q => { const x0 = X(rowOf(q.cell)), z0 = Z(colOf(q.cell)), e = q.side * (hx - 22.5), e2 = wx + q.side * (MOAT + 0.7); return ([[x0 + q.side, z0], [q.side * (hx - 11), z0], [e, z0], [(e + e2) / 2 + q.side * 2, z0 * 0.62], [(e + e2) / 2 - q.side * 1.5, z0 * 0.2], [e2, 0], [wx + q.side * MOAT, 0]] as const).map(([x, z]) => [(x + cw / 2) * res, (z + ch / 2) * res]); }) : [] });
  const ground = new THREE.MeshStandardMaterial({ map: grassT, vertexColors: true, roughness: 0.95 });
  ground.onBeforeCompile = s => {
    s.uniforms.saum = { value: new THREE.Vector2(38 + ox + far, 20 + oz + far / 2 + south / 2) }; s.uniforms.dunst = { value: new THREE.Color(SKY) }; s.uniforms.rockMap = { value: rockT }; s.uniforms.turfMap = { value: turf }; s.uniforms.turfS = { value: new THREE.Vector2(cw, ch) };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aRock, aPave; varying float vRock, vPave; varying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRock=aRock; vPave=aPave; vP=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D rockMap, turfMap; uniform vec2 turfS, saum; uniform vec3 dunst; varying float vRock, vPave; varying vec3 vP;').replace('#include <map_fragment>', `vec4 gr=texture2D(map,vP.xz*.27); vec2 tu=vec2(vP.x/turfS.x+.5,.5-vP.z/turfS.y); vec4 tf=texture2D(turfMap,tu); tf.a*=step(0.,tu.x)*step(tu.x,1.)*step(0.,tu.y)*step(tu.y,1.); gr.rgb=mix(gr.rgb,tf.rgb,tf.a); if(vPave>.01){ float gl=dot(texture2D(rockMap,vP.xz*.55).rgb,vec3(.33)); vec3 pv=mix(vec3(.80,.74,.66),vec3(.47,.45,.46),smoothstep(.45,.75,vPave))*(.62+gl*.75); gr.rgb=mix(gr.rgb,pv,smoothstep(.12,.34,vPave)); } vec4 ro=texture2D(rockMap,vec2(vP.x*.3+vP.z*.3,vP.y*.42+vP.z*.12)); float lum=dot(gr.rgb,vec3(.33)); float m=smoothstep(.3,.7,vRock+(lum-.3)*.7); diffuseColor*=vec4(mix(gr.rgb,ro.rgb*vec3(1.22,1.12,1.02),m),1.);`)
      // Am Rand der Welt verschwindet das Land im Dunst
      .replace('#include <fog_fragment>', `#include <fog_fragment>
 vec2 weit=saum-abs(vP.xz-vec2(0.,${(-3 - far / 2 + south / 2).toFixed(1)})); gl_FragColor.rgb=mix(dunst,gl_FragColor.rgb,smoothstep(.5,9.,min(weit.x,weit.y)));`);
  };
  const land = new THREE.Mesh(geo, ground); land.receiveShadow = true;  g.add(land);
  // Lichtung als weich auslaufendes Bild
  // Fluss
  const water = new THREE.Mesh(new THREE.PlaneGeometry(62 + ox * 2 + far * 2, 16), waterMat(0, 31 + ox + far)); water.rotation.x = -Math.PI / 2; water.position.set(0, WATER, 11.2 + oz); g.add(water);
  { const moat = new THREE.Mesh(new THREE.RingGeometry(ISLE - 0.5, MOAT + 0.6, 64), waterMat(1)); moat.rotation.x = -Math.PI / 2; moat.position.set(wx, -0.3, wz); g.add(moat); }
  if (fall) { // Wasserfall aus der Klippe, ein Bach führt in den Graben
    const run = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.1), waterMat(1)); run.rotation.x = -Math.PI / 2; run.position.set(wx + MOAT + 0.9, -0.3, wz); g.add(run);
    const f = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 3.5, 6, 12), new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, uniforms: { t: uTime, m: { value: P.noise() } }, vertexShader: 'varying vec2 u; void main(){ u=uv; vec3 p=position; p.z+=.55*pow(1.-u.y,.5)*step(u.y,.93)+.12*sin(u.x*9.); gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }', fragmentShader: 'uniform float t; uniform sampler2D m; varying vec2 u; void main(){ float a=texture2D(m,vec2(u.x*1.3,u.y*.5+t*.85)).r, b=texture2D(m,vec2(u.x*2.7+.3,u.y*.9+t*1.3)).r; float f=smoothstep(.35,.8,a*.6+b*.6); vec3 c=mix(vec3(.12,.62,.86),vec3(1.05,1.25,1.3),f+smoothstep(.22,0.,u.y)*.7); float e=smoothstep(0.,.1,u.x)*smoothstep(1.,.9,u.x); gl_FragColor=vec4(c,e*(.82+f*.18)); }' })); f.rotation.set(0, -Math.PI / 2, 0); f.position.set(wx + MOAT + 1.95, 1.25, wz); g.add(f);
  }

  // Wald, als Instanzen mit Wind im Shader
  const r = P.rnd(23), spots: { x: number; z: number; h: number; k?: number }[] = [], near = plan ? finder(plan.lots.map(l => [l.x, l.z] as const), 3) : () => 99;
  const many0 = plan ? 1800 : (wild ? 400 : 330) + 100 * Math.min(area, 9); for (let i = 0; i < 2600 * area && spots.length < many0; i++) { const x = (r() - 0.5) * (62 + ox * 2 + far * 2), z = -21 - oz - far * 0.8 + r() * (32 + oz * 2 + far * 0.8 + south), h = height(x, z), d = off(x, z), wall = Math.abs(x) < hx + 0.6 && Math.abs(z) < hz + 0.6, grat = !wild && wall && (ridges.some(b => away(b, x, z) < 0.4) || passes.some(p => x > p.x0 - 1.6 && x < p.x1 + 1.6 && Math.abs(z - p.z) < p.w + 0.8)) || (fall && Math.abs(z - wz) < 1.6 && x > wx), inside = wild && x > -hx - 4 && x < hx + 4 ? d < 0.85 || (z > hz - 0.5 && d < 2) : wall ? d < 1.55 : d < 1.6 || (Math.abs(x) < hx + 2.1 && z > -hz - 1.7 && z < hz + 2); if (inside || grat || h < 0.1 || pads.some(p => (p.x - x) ** 2 + (p.z - z) ** 2 < (p.r + 0.5) ** 2) || (brooks.length > 0 && brook(x, z) < 1.5) || (plan && z < hz + 1 && (Math.abs(x) < hx + 1.4 && z > -hz - 3.7 || plan.road(x, z) < 0.85 || near(x, z) < 1.0 || Math.abs(z - plan.rail) < 1.6 || plan.rise(x, z) < 0.9 && r() < 0.35)) || doors.some(([s, gz]) => x * s > 0 && Math.abs(z - gz) < 2.6 && Math.abs(x) < hx + 5)) continue; if (Math.abs(height(x + 0.4, z) - height(x - 0.4, z)) + Math.abs(height(x, z + 0.4) - height(x, z - 0.4)) > 0.75) continue; if (z > hz && z < hz + 6.5) continue; if (spots.some(s => (s.x - x) ** 2 + (s.z - z) ** 2 < 0.95)) continue; spots.push({ x, z, h, k: plan ? (z < hz + 1 && plan.rise(x, z) < 0.9 ? 0.55 : 1) : wild ? Math.min(1, 0.24 + wild.behind(x, z) * 0.19, 0.25 + d * 0.4) : 1 }); }
  const trees = () => [conifer(1, 0x4fc46a), conifer(2, 0x36a878), conifer(3, 0x86d450), broadleaf(4, 0x9ee04a), broadleaf(5, 0xffa62e), broadleaf(6, 0xf2553a)].map(k => k.build().children as THREE.Mesh[]);
  const pick = spots.map(() => { const v = r(); return v < 0.27 ? 0 : v < 0.52 ? 1 : v < 0.7 ? 2 : v < 0.84 ? 3 : v < 0.94 ? 4 : 5; }), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), lean = new THREE.Euler(), tone = new THREE.Color();
  // Jedes Waldstück und jeder Fels hat eine feine und eine grobe Form. Der Wald ist in Streifen geteilt, damit nur zählt, was im Bild steht.
  const both: { m: THREE.InstancedMesh; f: THREE.BufferGeometry; c: THREE.BufferGeometry }[] = [], kinds = trees(), plain = coarse(trees), STRIP = 17;
  const rocks = (make: () => Kit, list: THREE.Matrix4[]) => { const a = make().build().children[0] as THREE.Mesh, c = coarse(() => (make().build().children[0] as THREE.Mesh).geometry), im = new THREE.InstancedMesh(a.geometry, a.material, list.length); list.forEach((q, i) => { im.setMatrixAt(i, q); const v = ((i * 0.618) % 1) - 0.5; im.setColorAt(i, new THREE.Color(1 + v * 0.2, 1 + v * 0.16, 1 + v * 0.05 - (i % 3) * 0.05)); }); im.castShadow = im.receiveShadow = true; g.add(im); both.push({ m: im, f: a.geometry, c }); };
  kinds.forEach((kids, si) => { const all = spots.filter((_, i) => pick[i] === si), strips = new Map<number, typeof spots>(); for (const s of all) { const k = Math.floor(s.x / STRIP); (strips.get(k) ?? (strips.set(k, []), strips.get(k)!)).push(s); } kids.forEach((kid, ki) => { const mat = (kid.material as THREE.MeshStandardMaterial).clone(); if (kid.material === mats.roof) mat.map = P.leaf(); mat.onBeforeCompile = s => { s.uniforms.uT = uTime; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat ph=instanceMatrix[3].x*.7+instanceMatrix[3].z*.5; transformed.x+=sin(uT*1.5+ph+transformed.y)*.05*transformed.y; transformed.z+=cos(uT*1.2+ph)*.03*transformed.y;'); }; for (const mine of kid.geometry.index!.count > 600 ? strips.values() : [all]) { if (!mine.length) continue; const im = new THREE.InstancedMesh(kid.geometry, mat, mine.length); im.castShadow = im.receiveShadow = true; mine.forEach((s, i) => { const u = (((s.x * 7.3 + s.z * 3.1) % 1) + 1) % 1, v = (((s.x * 3.7 - s.z * 5.9) % 1) + 1) % 1, sc = (0.78 + u * 1.05) * (s.k ?? 1); im.setColorAt(i, tone.setRGB(0.82 + v * 0.34, 0.84 + u * 0.28, 0.8 + (1 - v) * 0.3)); im.setMatrixAt(i, m4.compose(new THREE.Vector3(s.x, s.h - 0.08, s.z), q.setFromEuler(lean.set((u - 0.5) * 0.2, s.x * 9, (v - 0.5) * 0.24)), new THREE.Vector3(sc, sc * (0.95 + (s.z % 1) * 0.16), sc))); }); im.computeBoundingSphere(); im.boundingSphere!.radius += 0.4; g.add(im); both.push({ m: im, f: kid.geometry, c: plain[si][ki].geometry }); } }); });

  // Felsblöcke entlang der Kanten
  const blocks: THREE.Matrix4[] = [];
  for (let i = 0; i < 900 * area && blocks.length < 110 + 40 * area; i++) { const x = (r() - 0.5) * (34 + ox * 2), z = -14 - oz + r() * (26 + oz * 2), s = Math.hypot(height(x + 0.3, z) - height(x - 0.3, z), height(x, z + 0.3) - height(x, z - 0.3)) / 0.6; if (s < 0.7 || off(x, z) < 0.45 || map.crossings.some(b => away(boxOf(b), x, z) < 0.7) || pads.some(p => (p.x - x) ** 2 + (p.z - z) ** 2 < (p.r + 0.3) ** 2) || doors.some(([q, gz]) => x * q > 0 && Math.abs(z - gz) < 2.2 && Math.abs(x) < hx + 3)) continue; const c = 0.5 + r() * 1.0; blocks.push(new THREE.Matrix4().compose(new THREE.Vector3(x, height(x, z) - 0.1, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(r() * 0.5, r() * 6, r() * 0.5)), new THREE.Vector3(c, c * (0.8 + r() * 0.7), c))); }
  rocks(() => new Kit().add('rock', boulder(0.55, 31, 1), 0xfff4e4), blocks);
  // Grasbüschel, damit die Ebene lebt
  const tk = new Kit(); for (let i = 0; i < 5; i++) tk.add('cloth', new THREE.ConeGeometry(0.028, 0.26 + (i % 3) * 0.07, 3), i % 2 ? 0xb8f05a : 0x86d044, [Math.cos(i * 1.3) * 0.06, 0.12, Math.sin(i * 1.3) * 0.06], [Math.sin(i * 1.3) * 0.35, 0, -Math.cos(i * 1.3) * 0.35]);
  const tm = tk.build().children[0] as THREE.Mesh, many = Math.round(620 * Math.min(2.4, area)), ti = new THREE.InstancedMesh(tm.geometry, tm.material, many); let n = 0; while (n < many) { const x = (r() - 0.5) * (21 + ox * 2), z = (r() - 0.5) * (14 + oz * 2) - 0.4, h = height(x, z); if (h < -0.3 || Math.hypot(x - wx, z - wz) < MOAT + 1.1 || (brooks.length > 0 && brook(x, z) < 1.3) || passes.some(p => x > p.x0 - 0.2 && x < p.x1 + 0.2 && Math.abs(z - p.z) < 3.8)) continue; ti.setMatrixAt(n++, m4.compose(new THREE.Vector3(x, h, z), q.setFromAxisAngle(UP, r() * 6), new THREE.Vector3(1, 0.7 + r() * 0.6, 1).multiplyScalar(0.6 + r() * 0.35))); } ti.receiveShadow = true; g.add(ti);

  const put = (o: THREE.Object3D, x: number, z: number, s = 1, ry = 0, y?: number) => { o.position.set(x, y ?? height(x, z), z); o.scale.setScalar(s); o.rotation.y = ry; g.add(o); return o; };
  // Schilf an den Ecken der Sümpfe
  map.bogs.map(boxOf).forEach(([x0, z0, x1, z1], i) => { for (const [x, z] of [[x0 + 0.1, z0 + 0.15], [x1 - 0.1, z1 - 0.15], [x1 - 0.2, z0 + 0.1]]) { if (Math.hypot(x - wx, z - wz) < MOAT + 0.5) continue; put(reeds(i * 7 + x), x, z, 0.75 + ((i * 0.37 + Math.abs(x)) % 0.4), i + x * 3); } });
  // Felsgrat zwischen zwei Bahnen
  if (ridges.length && !town) { const list: THREE.Matrix4[] = []; for (const b of ridges) for (let i = 0; i < (b[2] - b[0]) * 2.6; i++) { const s = (0.42 + r() * 0.5) * (r() < 0.12 ? 1.6 : 1), x = b[0] + r() * (b[2] - b[0]), z = b[1] + 0.5 + r() * (b[3] - b[1] - 1); list.push(new THREE.Matrix4().compose(new THREE.Vector3(x, height(x, z) + 0.05, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(r() * 0.6, r() * 6, r() * 0.6)), new THREE.Vector3(s, s * (0.9 + r() * 0.7), s))); } rocks(() => new Kit().add('rock', boulder(0.5, 17, 1), 0xf2e6d8), list); }
  // Schlucht: zwei Wächter, Kristalle in der Farbe der Bahn. Brücken über den Graben.
  if (!town) passes.forEach((p, i) => { const own = map.gates.length > 1 ? TEAM[i] : 0x5cd8ff; for (const x of [p.x0 + 0.2, p.x1 - 0.2]) put(guardian(i * 2 + (x > 0 ? 1 : 0)), x, p.z - 4.75, 1.08, 0, height(x, p.z - 4.75) * 0.55); for (const [x, z, q] of [[p.x0 + 1.7, -4.3, 0.9], [p.x1 - 1.5, -4.6, 0.7], [p.x0 - 0.1, 4.7, 0.75], [p.x1 + 0.1, 4.5, 0.6]]) put(crystals(own, i * 7 + q * 10), x, p.z + z, q, i + q); });
  for (const b of [...map.bridges, ...map.crossings].map(boxOf)) put(bridge(b[2] - b[0] + 1.3, 2.9), (b[0] + b[2]) / 2, (b[1] + b[3]) / 2, 1, 0, 0.02);
  // Am Rand der Felder: Riesenpilze, Baumstümpfe, Säulenreste
  for (let i = 0, n = 0; !town && i < 600 && n < 9 + area * 4; i++) { const x = (r() - 0.5) * (hx * 2 + 3), z = (r() - 0.5) * (hz * 2 + 3), d = off(x, z); if (d < 0.75 || d > 1.7 || (town && (brook(x, z) < 1.5 || ridges.some(b => away(b, x, z) < 0.1) || pads.some(p => Math.hypot(p.x - x, p.z - z) < p.r + 0.4))) || doors.some(([q, gz]) => x * q > hx - 1 && Math.abs(z - gz) < 3) || Math.hypot(x - wx, z - wz) < MOAT + 1.5 || z > hz + 0.6 || (!!wild && brook(x, z) < 1.9) || passes.some(p => x > p.x0 - 1 && x < p.x1 + 1 && z > p.z && z < p.z + p.w)) continue; n++; const v = r(); put(v < 0.55 ? toadstool(i, [0xe8402e, 0xff9a3a, 0x9a5cf0, 0x3ac8b0][(r() * 4) | 0]) : v < 0.78 ? stump() : ruin(0.6 + r(), i), x, z, 0.75 + r() * 0.6, r() * 6); }
  // An jeder Anhöhe lehnt eine Leiter, damit man sieht: Hier kann jemand hinauf
  if (wild) for (const [c, r] of steps(map)) put(ladder(LEDGE), X(r), Z(c) + 0.66, 1, ((c * 7 + r) % 5 - 2) * 0.05, 0);
  flowing(map, { put, hx, hz, wx, wz, brooks, g }, off);
  const mitte = map.gates.length > 2, gates = map.gates.map(q => ({ p: new THREE.Vector3(X(rowOf(q.cell)) + q.side * 1.55, 0, Z(colOf(q.cell))), side: q.side as number })); const tick = town ? coarse(() => settle(map, { put, height, hx, hz, wx, wz, ISLE, pads, brooks, ridges, g, plan: plan!, passes })) : null; if (!town) put(fountain(), wx, wz, 1.3, 0, 0); void mitte;
  const swirl = new THREE.ShaderMaterial({ uniforms: { t: uTime }, transparent: true, side: THREE.DoubleSide, vertexShader: 'varying vec2 u; void main(){ u=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform float t; varying vec2 u; void main(){ float r=length(u),a=atan(u.y,u.x); float s=sin(a*4.+r*11.-t*3.2)*.5+.5; float s2=sin(a*7.-r*17.+t*4.7)*.5+.5; vec3 c=mix(vec3(.16,.0,.3),vec3(1.5,.18,1.05),s*(1.-r*.55)); c+=pow(s2,5.)*vec3(.9,.5,1.3)*(1.-r); c+=exp(-r*5.)*vec3(1.8,1.2,1.9); gl_FragColor=vec4(c,smoothstep(1.,.86,r)); }' }), fires: THREE.Vector3[] = [], swirls: THREE.Object3D[] = [];
  const fire = (x: number, z: number) => { put(torch(), x, z, 1.05); fires.push(new THREE.Vector3(x, height(x, z) + 1.36, z)); };
  for (const { p, side } of gates) {
    const ry = side < 0 ? -0.72 : Math.PI + 0.72; put(portal(), p.x, p.z, 1.4, ry, 0); const v = new THREE.Mesh(new THREE.CircleGeometry(0.98, 40), swirl); v.rotation.y = ry + Math.PI / 2; v.scale.set(1.22, 1.7, 1); v.position.set(p.x, 1.77, p.z); g.add(v); swirls.push(v); fire(p.x - side * 0.4, p.z - 2.5); fire(p.x - side * 0.4, p.z + 2.5);
  }
  for (const q of [-1, 1]) fire(wx - MOAT - 0.75, wz + q * 1.9); if (map.gates.length > 2) for (const q of [-1, 1]) fire(wx + MOAT + 0.75, wz + q * 1.9);
  if (!town) { put(ruin(1.7, 3), -5.4 - ox * 0.7, -6.7 - oz, 1); put(ruin(0.9, 4), 5.6 + ox * 0.7, -6.6 - oz, 1); put(ruin(2.2, 5), 9.7 + ox, -3.8 - oz * 0.2, 1); put(ruin(1.2, 6), -9.9 - ox, 3.9 + oz * (doors.length > 2 ? -0.75 : 0.9), 1); }
  // Wolkenschatten ziehen übers Feld, darüber Vögel. Beides zeigt, wie weit das Land ist.
  const air = new THREE.Group(); g.add(air);
  const cloud = new THREE.Mesh(new THREE.PlaneGeometry(hx * 2 + 2.6, hz * 2 + 2.4), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: uTime, m: { value: P.noise() }, r: { value: new THREE.Vector2(hx + 1.3, hz + 1.2) } }, vertexShader: 'varying vec2 w; void main(){ w=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform float t; uniform sampler2D m; uniform vec2 r; varying vec2 w; void main(){ vec2 p=w*.021+vec2(t*.009,t*.003); float n=texture2D(m,p).r*.62+texture2D(m,p*2.3+.4).r*.38; vec2 e=smoothstep(r,r-1.4,abs(w)); gl_FragColor=vec4(.02,.05,.13,smoothstep(.46,.68,n)*.3*e.x*e.y); }' })); cloud.rotation.x = -Math.PI / 2; cloud.position.y = LEDGE + 0.03; cloud.renderOrder = 2; air.add(cloud);
  const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute([0.16, 0, 0, -0.12, 0, 0, -0.05, 0, 0.52, 0.16, 0, 0, -0.05, 0, -0.52, -0.12, 0, 0], 3)); const flock = new THREE.InstancedMesh(bg, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { t: uTime, L: { value: hx * 2 + 34 } }, vertexShader: 'uniform float t,L; void main(){ vec4 o=instanceMatrix[3]; float s=o.w; vec3 p=position; p.y+=abs(p.z)*sin(t*7.+o.x*3.)*.55; float x=mod(o.x+t*1.5,L)-L*.5; vec4 w=vec4(p*.42+vec3(x,o.y+sin(t*.5+o.z)*.3,o.z+sin(t*.12+o.x*.1)*1.5),1.); gl_Position=projectionMatrix*viewMatrix*w; }', fragmentShader: 'void main(){ gl_FragColor=vec4(.93,.95,1.,1.); }' }), 14);
  for (let i = 0; i < 14; i++) { const n = i % 7, wing = n % 2 ? 1 : -1, back = Math.ceil(n / 2); flock.setMatrixAt(i, m4.makeTranslation((i > 6 ? hx * 1.4 : 0) - back * 0.42, 4.4 + r() * 0.3, (i > 6 ? hz * 0.5 : -hz * 0.35) + wing * back * 0.36)); } flock.frustumCulled = false; air.add(flock);
  return { group: g, fires, air, mist: fall ? new THREE.Vector3(wx + MOAT + 1.35, -0.2, wz) : null, gates, swirls, tick, well: new THREE.Vector3(wx, 0, wz), tufts: ti, hx, hz, detail: on => { for (const b of both) b.m.geometry = on ? b.f : b.c; },
    face: yaw => { for (const o of g.children) if (o.userData.wide && o.rotation.y !== yaw) { o.rotation.y = yaw; o.updateMatrix(); } },
    free: () => { g.traverse(o => { if (o instanceof THREE.Mesh) o.geometry.dispose(); if (o instanceof THREE.InstancedMesh) o.dispose(); }); for (const b of both) { b.f.dispose(); b.c.dispose(); } turf.dispose(); } };
}

interface Ground { put: (o: THREE.Object3D, x: number, z: number, s?: number, ry?: number, y?: number) => THREE.Object3D; height: (x: number, z: number) => number; hx: number; hz: number; wx: number; wz: number; ISLE: number; pads: Spot[]; plan: City; passes: { x0: number; x1: number; z: number; w: number }[]; brooks: (readonly [number, number])[][]; ridges: Box[]; g: THREE.Group }
/** Je Anhöhe das Feld, an dessen vorderer Kante offener Boden liegt, möglichst in der Mitte. */
function steps(m: GameMap): [col: number, row: number][] {
  const seen = new Set<number>(), out: [number, number][] = [];
  for (let i = 0; i < W * H; i++) { if (!m.high[i] || seen.has(i)) continue; const hill = [i]; seen.add(i); for (const c of hill) for (const q of [c - 1, c + 1, c - W, c + W]) if (m.high[q] && !seen.has(q)) { seen.add(q); hill.push(q); }
    const foot = hill.filter(c => c % W < W - 1 && !m.base[c + 1] && !m.mud[c + 1]).sort((a, b) => a - b); if (hill.length > 3 && foot.length) { const c = foot[foot.length >> 1]; out.push([colOf(c), rowOf(c)]); } }
  return out;
}
/** Bäche: ein Band, das draussen und unter Brücken tief liegt. In der Stadt läuft es auf offenem Land als flache Furt über den Boden. Vor der Karte fällt es bis zum Fluss ab. */
function flowing(m: GameMap, { put, hx, hz, wx, wz, brooks, g }: Pick<Ground, 'put' | 'hx' | 'hz' | 'wx' | 'wz' | 'brooks' | 'g'>, dry: (x: number, z: number) => number) {
  const r = P.rnd(61);
  for (const l of brooks) {
    const p0: number[] = [], idx: number[] = [], stones = new Kit(); l.forEach(([x, z], i) => {
      const [ax, az] = l[Math.max(0, i - 1)], [bx, bz] = l[Math.min(l.length - 1, i + 1)], q = Math.hypot(bx - ax, bz - az) || 1, nx = -(bz - az) / q, nz = (bx - ax) / q, d = dry(x, z), out = smooth(0, 1.1, d), ring = smooth(m.moat + 0.5, m.moat - 0.3, Math.hypot(x - wx, z - wz)), drop = m.wild ? smooth(hz + 0.3, hz + 1.8, z) : 0, y = 0.034 - 0.33 * Math.max(out, ring) - 0.62 * drop, w = 0.86 + out * 0.75;
      for (const s of [-1, 1]) p0.push(x + nx * s * w, y, z + nz * s * w); if (i) idx.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2);
      if (!m.wild && d < 0.3 && ring < 0.4) for (const s of [-1, 1]) for (let k = 0; k < 2; k++) stones.add('rock', boulder(0.13 + r() * 0.1, i * 4 + k + s, 1), 0xf0e8dc, [x + nx * s * (w + 0.02 + r() * 0.12) + (r() - 0.5) * 0.3, 0.03, z + nz * s * (w + 0.02 + r() * 0.12) + (r() - 0.5) * 0.3], [r(), r() * 6, r()], [1.2, 0.6, 1]);
    });
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(p0, 3)); geo.setIndex(idx); const mat = waterMat(1, hx + 41); mat.side = THREE.DoubleSide; const band = new THREE.Mesh(geo, mat); band.renderOrder = 1; g.add(band); if (stones.parts.size) put(stones.build(0.35), 0, 0, 1, 0, 0);
  }
}
/** Bebaut eine Stadtkarte: Altstadt mit Kirche auf der Insel, ein Dorf je Tor, Häuserzeilen zwischen den Bahnen, Bäche, Reben und Schilder. */
function settle(m: GameMap, { put, height, hx, hz, wx, wz, ISLE, pads, brooks, ridges, g, plan, passes }: Ground) {
  const town = m.town!, r = P.rnd(61), add = (k: Kit, x = 0, z = 0, s = 1, ry = 0, y?: number) => put(k.build(0.35), x, z, s, ry, y);
  // Altstadt: Marktgasse in der Mitte frei, Häuser in zwei Reihen darüber und darunter, Stadtmauer, zwei Tore
  const core = new Kit(); T.put(core, T.minster(), 0.15, 0, 0, 0, 1.16); let n = 0;
  for (const [z, s, list] of [[-2.45, 0.96, [-3.1, -2.1, 2.45, 3.3]], [-3.3, 1.05, [-2.05, -1.0, 0.05, 1.1, 2.1]], [2.55, 0.84, [-3.0, -2.05, 2.2, 3.05]], [3.4, 0.86, [-1.75, -0.8, 0.15, 1.1, 2.0]]] as const) for (const x of list) { n++; T.put(core, T.house(n * 3 + 1, { w: 0.92, d: 0.92 }), x + (r() - 0.5) * 0.12, 0, z + (r() - 0.5) * 0.14, (r() - 0.5) * 0.16, s * (0.94 + r() * 0.14)); }
  const w0 = 0.42; T.put(core, T.rampart(ISLE - 0.02, w0, Math.PI - w0), 0, 0, 0); T.put(core, T.rampart(ISLE - 0.02, Math.PI + w0, Math.PI * 2 - w0), 0, 0, 0); for (const s of [-1, 1]) T.put(core, T.gatehouse(s), s * (ISLE - 0.15), 0, 0, 0, 0.96); add(core, wx, wz, 1, 0, 0);
  // Wahrzeichen und Häuser rund um die Tore
  const block = () => { const k = new Kit(); [[-1.2, -0.9, 0], [1.25, -0.7, 1], [0, 1.0, 2]].forEach(([x, z, i]) => T.put(k, T.flats(i), x, 0, z, 0, 0.92)); return k; };
  const marks: Record<string, () => Kit> = { Töss: T.factory, Oberwinterthur: T.chapel, 'Schloss Hegi': T.castle, Kantonsspital: T.clinic, Technorama: T.hall, Mörsburg: T.keep, Wülflingen: T.manor, Seen: T.farm, Veltheim: T.chapel, Mattenbach: block, Hauptbahnhof: T.station, Turm: () => T.highrise(true), Scheibe: () => T.highrise(false), Stadthaus: T.temple, Schützenwiese: T.stadium, Kyburg: T.fortress }, village = new Kit();
  for (const p of pads) if (p.what) { const gate = town.gates.includes(p.what), side = Math.sign(p.x); T.put(village, (marks[p.what] ?? T.chapel)(), p.x, p.h - 0.02, p.z, gate ? side * -0.1 : 0, gate ? 1.15 : 1); }
  for (const [x, z] of [[-hx - 18.5, 6.4], [-4, hz + 11.4]]) T.put(village, T.lookout(), x, height(x, z) - 0.05, z);
  T.put(village, T.rails(hx * 2 + 80, -21), 0, 0.2, plan.rail);
  // Die Quartiere: vierzehn Hausformen, viele hundert Mal aufgestellt
  { const lots = [...plan.lots], stock = T.STOCK().map(k => k.figure().children[0] as THREE.Mesh), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), tone = new THREE.Color(); for (const p of passes) for (const [o, s] of [[-4.45, 0], [-5.95, 0], [4.65, 1], [5.95, 1]]) for (let i = 0; i < 4; i++) lots.push({ x: p.x0 + 0.62 + i * 1.25 + (r() - 0.5) * 0.12, z: p.z + o, ry: (r() - 0.5) * 0.12 + (r() < 0.25 ? Math.PI / 2 : 0), big: false, u: s ? r() * 0.4 : r() });
    const groups = new Map<number, typeof lots>(); for (const l of lots) { const kind = l.big ? 10 + Math.floor(l.u * 4) : Math.floor(((l.u * 97) % 1) * 10), key = kind * 100 + Math.floor((l.x + 84) / 28); (groups.get(key) ?? (groups.set(key, []), groups.get(key)!)).push(l); }
    for (const [key, list] of groups) { const a = stock[Math.floor(key / 100)], im = new THREE.InstancedMesh(a.geometry, a.material, list.length); im.castShadow = im.receiveShadow = true; list.forEach((l, i) => { const k = 0.9 + l.u * 0.22, v = (l.u * 7.7) % 1; im.setMatrixAt(i, m4.compose(new THREE.Vector3(l.x, height(l.x, l.z) - 0.05, l.z), q.setFromEuler(new THREE.Euler(0, l.ry, 0)), new THREE.Vector3(k, k * (0.92 + v * 0.2), k))); im.setColorAt(i, tone.setRGB(0.9 + v * 0.16, 0.9 + ((v * 3.1) % 1) * 0.14, 0.88 + ((v * 5.3) % 1) * 0.16)); }); im.computeBoundingSphere(); g.add(im); } }
  // Häuserzeilen auf den Streifen zwischen zwei Bahnen, mit Hecken und Bäumen dazwischen
  for (const b of ridges) for (let x = b[0] + 1.1, i = 0; x < b[2] - 0.7; x += 1.35 + r() * 0.5, i++) { if (i % 4 === 3) { T.put(village, T.vines(3, i), x, 0.2, (b[1] + b[3]) / 2 - 0.35); T.put(village, T.vines(3, i + 9), x, 0.2, (b[1] + b[3]) / 2 + 0.35); continue; } T.put(village, T.house(i * 5 + Math.round(b[1]) * 3 + 400), x, 0.18, (b[1] + b[3]) / 2 + (r() - 0.5) * 0.5, (r() < 0.3 ? Math.PI / 2 : 0) + (r() - 0.5) * 0.3, 0.92 + r() * 0.16); }
  add(village, 0, 0, 1, 0, 0);
  // Reben am Südhang hinter Veltheim und Oberwinterthur
  const wine = new Kit(); for (const x0 of [-hx * 0.52, hx * 0.58]) for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const x = x0 + (j - 1.5) * 2.5, z = -hz - 2.0 - i * 0.62; T.put(wine, T.vines(6, i * 5 + j), x, height(x, z) - 0.03, z, (r() - 0.5) * 0.06); } add(wine, 0, 0, 1, 0, 0);
  for (const [x, z] of [[X(24), Z(27)], [X(42.4), Z(12.6)], [X(41), Z(17.6)], [X(25), Z(31.2)]]) put(reeds(x + z), x, z, 0.9, x);
  // Ortsschilder an den Toren, kleine Schilder an Hügeln und Bach
  for (const p of pads) if (town.gates.includes(p.what)) { const o = T.placard(p.what, 1.05, 3.75), q = Math.sign(p.x), z = p.z + 1.95; void z; put(o, q * (hx + 1.7), p.z + 4.5, 1, 0, 0); }
  for (const h of town.peaks) { const b = boxOf(h.rect), z = b[1] - 0.12, x = (b[0] + b[2]) / 2; put(T.placard(h.name, 0.62, 0.4), x, z, 1, 0, LEDGE - 0.05); }
  put(T.placard('Altstadt', 0.8, 0.5), wx, wz + m.moat + 0.55, 1, 0, 0); put(T.placard('Eulach', 0.56, 0.35), X(47), Z(14) - 1.15, 1, 0, 0.1); put(T.placard('Eulach', 0.56, 0.35), X(19), Z(30) - 1.2, 1, 0, 0.1); put(T.placard('Die Töss', 0.75, 0.5), X(40), hz + 1.2, 1, 0);
  for (const p of pads) if (p.what && !['Turm', 'Scheibe', ...town.gates].includes(p.what)) put(T.placard(p.what, 0.72, p.z < -hz && p.z > -hz - 6 && p.x < hx ? 0.42 : 1.15), p.x, p.z + p.r + (p.r < 2 ? 0.45 : -0.1), 1, 0, p.h - 0.1); put(T.placard('Eschenberg', 0.9, 3.4), -7.5, hz + 10.2, 1, 0); put(T.placard('Lindberg', 1.0, 2.2), 17, -hz - 11.6, 1, 0); put(T.placard('Brühlberg', 0.8, 1.9), -hx - 20.5, 4.2, 1, 0);
  // Der Zug fährt alle paar Minuten durch, von Zürich nach St. Gallen
  const zug = T.train().figure(); zug.position.set(-200, height(0, plan.rail) + 0.16, plan.rail + 0.6); g.add(zug); zug.traverse(o => (o.frustumCulled = false)); const lap = hx * 2 + 120; return (t: number) => { zug.position.x = ((t * 6.5) % (lap * 2)) - lap / 2; };
}
