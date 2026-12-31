// Zeichnet viele bewegte Figuren mit wenigen Aufrufen an die Grafikkarte.
// Die Modelle bleiben normale Objektbäume, damit die Animation einfach bleibt. Hier werden
// ihre Netze ausgeblendet und als Teile zweier Sammelnetze gezeichnet: fest und leuchtend.
import * as THREE from 'three';
import { mats, uber } from './models.ts';
import { alike } from './multidraw.ts';
import type { Shape } from './models.ts';

interface Part { o: THREE.Mesh; id: number }
/** So viele Ecken darf das Sammelnetz halten, rund 150 MB. Danach bleiben neue Figuren in ihrer groben Form. */
const MOST = 3_500_000, WHITE = new THREE.Color(1, 1, 1);
class Batch {
  mesh: THREE.BatchedMesh; private geo = new Map<THREE.BufferGeometry, number>(); private verts: number; private index: number; private usedV = 0; private usedI = 0; private slots: number; private used = 0;
  constructor(material: THREE.Material, slots: number, verts: number, index: number) {
    this.slots = slots; this.verts = verts; this.index = index; this.mesh = new THREE.BatchedMesh(slots, verts, index, material); this.mesh.sortObjects = false; this.mesh.perObjectFrustumCulled = false; this.mesh.frustumCulled = false; alike(this.mesh);
    // Schatten wirft immer die grobe Form. Das spart bei feinen Figuren fast die Hälfte der Dreiecke.
    const m = this.mesh, cast = m.onBeforeShadow; m.onBeforeShadow = (...a: Parameters<typeof cast>) => { for (const [id, l] of this.fine) m.setGeometryIdAt(id, l[0]); cast.apply(m, a); for (const [id, l] of this.fine) m.setGeometryIdAt(id, l[1]); };
  }
  private fine = new Map<number, [number, number]>();
  shape(g: THREE.BufferGeometry): number {
    let id = this.geo.get(g);
    if (id === undefined) {
      const v = g.attributes.position.count, i = g.index!.count; if (this.usedV + v > this.verts || this.usedI + i > this.index) { if (this.usedV + v > this.verts) this.verts = Math.ceil(Math.max(this.verts * 1.7, this.usedV + v)); if (this.usedI + i > this.index) this.index = Math.ceil(Math.max(this.index * 1.7, this.usedI + i)); this.mesh.setGeometrySize(this.verts, this.index); }
      id = this.mesh.addGeometry(g); this.geo.set(g, id); this.usedV += v; this.usedI += i;
    }
    return id;
  }
  get full() { return this.usedV > MOST; }
  /** Schafft auf Vorrat Platz, sonst stockt das Spiel mitten in der Welle beim Umziehen in ein grösseres Netz. */
  reserve(verts: number) { if (verts <= this.verts) return; this.index = Math.max(this.index, Math.ceil(verts * 3.2)); this.verts = verts;      // Figuren brauchen gut drei Einträge je Ecke
    this.mesh.setGeometrySize(this.verts, this.index); }
  swap(at: number, g: THREE.BufferGeometry, plain: THREE.BufferGeometry) { const a = this.shape(g), b = this.shape(plain); this.mesh.setGeometryIdAt(at, a); if (a === b) this.fine.delete(at); else this.fine.set(at, [b, a]); }
  add(g: THREE.BufferGeometry): number {
    const id = this.shape(g); if (this.used >= this.slots) { this.slots = Math.ceil(this.slots * 1.6); this.mesh.setInstanceCount(this.slots); }
    this.used++; return this.mesh.addInstance(id);
  }
  remove(id: number) { this.used--; this.fine.delete(id); this.mesh.deleteInstance(id); }
}
export class Crowd {
  private solid = new Batch(uber, 1800, 560_000, 1_500_000); private light = new Batch(mats.aura, 500, 60_000, 120_000); private all = new Map<THREE.Object3D, { solid: Part[]; light: Part[]; on: boolean; low?: Shape }>();
  constructor(scene: THREE.Scene) { this.solid.mesh.castShadow = this.solid.mesh.receiveShadow = true; this.light.mesh.renderOrder = 4; scene.add(this.solid.mesh, this.light.mesh); }
  /** Auf grossen Karten lohnt es sich, Teile ausserhalb des Bildes wegzulassen. */
  set cull(on: boolean) { this.solid.mesh.perObjectFrustumCulled = this.light.mesh.perObjectFrustumCulled = on; }
  /** Platz für so viele Leute. */
  reserve(people: number) { this.solid.reserve(420_000 + 170_000 * people); }
  /** Übernimmt alle Netze eines Modells. Das Modell muss selbst in der Szene hängen. `low` ist die einfachste Form, sie wirft den Schatten. */
  add(root: THREE.Object3D, tint = WHITE, low?: Shape) {
    const e = { solid: [] as Part[], light: [] as Part[], on: true, low };
    root.traverse(o => { if (!(o instanceof THREE.Mesh)) return; const b = o.material === uber ? 'solid' : o.material === mats.aura ? 'light' : null; if (!b) return; o.visible = false; const id = this[b].add(o.geometry); if (b === 'solid') { this.solid.mesh.setColorAt(id, tint); if (low) this.solid.swap(id, o.geometry, low.get(o.name) ?? o.geometry); } e[b].push({ o, id }); });
    if (e.solid.length || e.light.length) this.all.set(root, e);
  }
  /** Zeichnet dieselbe Figur mit anderen Netzen, feiner oder gröber. `null` heisst: wie gebaut. Falsch, wenn der Speicher voll ist. */
  refine(root: THREE.Object3D, s: Shape | null) { const e = this.all.get(root); if (!e || (s && this.solid.full)) return false; for (const b of ['solid', 'light'] as const) for (const p of e[b]) this[b].swap(p.id, s?.get(p.o.name) ?? p.o.geometry, e.low?.get(p.o.name) ?? p.o.geometry); return true; }
  /** Legt die Netze eines Modells ins Lager, ohne es zu zeigen. So verteilt sich die Arbeit, bevor viele auf einmal auftreten. */
  stock(root: THREE.Object3D, low?: Shape) { root.traverse(o => { if (o instanceof THREE.Mesh) { if (o.material === uber) { this.solid.shape(o.geometry); const l = low?.get(o.name); if (l) this.solid.shape(l); } else if (o.material === mats.aura) this.light.shape(o.geometry); } }); }
  remove(root: THREE.Object3D) { const e = this.all.get(root); if (!e) return; for (const p of e.solid) this.solid.remove(p.id); for (const p of e.light) this.light.remove(p.id); this.all.delete(root); }
  /** Nach der Animation: Lage aller Teile in die Sammelnetze schreiben. */
  sync() { for (const [root, e] of this.all) { if (root.visible !== e.on) { e.on = root.visible; for (const b of ['solid', 'light'] as const) for (const p of e[b]) this[b].mesh.setVisibleAt(p.id, e.on); } if (!e.on) continue; for (const p of e.solid) this.solid.mesh.setMatrixAt(p.id, p.o.matrixWorld); for (const p of e.light) this.light.mesh.setMatrixAt(p.id, p.o.matrixWorld); } }
}

/** Alle Lebensbalken in einem Aufruf. */
export class Bars {
  mesh: THREE.Mesh; private pos: THREE.InstancedBufferAttribute; private dat: THREE.InstancedBufferAttribute; private geo = new THREE.InstancedBufferGeometry(); private n = 0; private cap = 256;
  constructor(scene: THREE.Scene) {
    const q = new THREE.PlaneGeometry(1, 1); this.geo.index = q.index; this.geo.setAttribute('position', q.attributes.position); this.geo.setAttribute('uv', q.attributes.uv);
    this.pos = new THREE.InstancedBufferAttribute(new Float32Array(this.cap * 3), 3).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute; this.dat = new THREE.InstancedBufferAttribute(new Float32Array(this.cap * 2), 2).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute; this.geo.setAttribute('iP', this.pos); this.geo.setAttribute('iD', this.dat); this.geo.instanceCount = 0;
    this.mesh = new THREE.Mesh(this.geo, new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, vertexShader: 'attribute vec3 iP; attribute vec2 iD; varying vec2 u; varying vec2 d; void main(){ u=uv; d=iD; vec4 p=viewMatrix*vec4(iP,1.); p.xy+=position.xy*vec2(iD.x+.05,.13); gl_Position=projectionMatrix*p; }',
      fragmentShader: 'varying vec2 u; varying vec2 d; void main(){ float x=(u.x*(d.x+.05)-.025)/d.x; vec3 c=d.y>.55?vec3(.107,.87,.042):d.y>.27?vec3(1.,.527,.023):vec3(1.,.042,.018); bool on=x>0.&&x<d.y&&abs(u.y-.5)<.29; gl_FragColor=vec4(on?c:vec3(.006,.003,.008),1.); }' })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 8; scene.add(this.mesh);
  }
  begin() { this.n = 0; }
  put(x: number, y: number, z: number, w: number, hp: number) { if (this.n >= this.cap) return; this.pos.setXYZ(this.n, x, y, z); this.dat.setXY(this.n++, w, hp); }
  end() { this.geo.instanceCount = this.n; this.mesh.visible = this.n > 0; this.pos.needsUpdate = this.dat.needsUpdate = true; }
}
