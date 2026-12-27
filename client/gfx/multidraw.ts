// Firefox kennt die Erweiterung WEBGL_multi_draw nicht. Three.js zeichnet dann jedes Teil jeder Figur mit einem eigenen Aufruf,
// bei acht Leuten sind das Tausende je Bild. Hier entsteht ein Ersatz: Gleiche Teile stehen dank `alike` hintereinander
// und gehen als Instanzen in einem Aufruf hinaus. Die Nummer des Teils ist dann Anfang der Gruppe plus Nummer der Instanz.
import * as THREE from 'three';

let substitute = false;
/** Baut den Renderer, für Browser ohne WEBGL_multi_draw mit dem Ersatz. */
export function renderer(force = false): THREE.WebGLRenderer {
  const canvas = document.createElement('canvas'), gl = canvas.getContext('webgl2', { alpha: true, depth: true, stencil: false, antialias: false, powerPreference: 'high-performance' });
  if (!gl) return new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });      // meldet selbst, was fehlt
  if (force || !gl.getExtension('WEBGL_multi_draw')) { substitute = true; patch(gl); }
  return new THREE.WebGLRenderer({ canvas, context: gl, antialias: false, powerPreference: 'high-performance' });
}
/** Ordnet gleiche Teile hintereinander, aber nur, wenn der Ersatz das braucht. */
export function alike(m: THREE.BatchedMesh) { if (!substitute) return; m.sortObjects = true; m.setCustomSort(list => { (list as { start: number }[]).sort((a, b) => a.start - b.start); }); }

function patch(gl: WebGL2RenderingContext) {
  const get = gl.getExtension.bind(gl) as (n: string) => unknown, source = gl.shaderSource.bind(gl), use = gl.useProgram.bind(gl), spots = new WeakMap<WebGLProgram, WebGLUniformLocation | null>(); let now: WebGLProgram | null = null;
  const spot = () => { let s = spots.get(now!); if (s === undefined) spots.set(now!, (s = gl.getUniformLocation(now!, '_gl_DrawID'))); return s; };
  type Ints = Int32Array | number[]; const runs = (n: number, same: (a: number, b: number) => boolean, draw: (i: number, times: number) => void) => { const s = spot(); for (let i = 0; i < n;) { let k = i + 1; while (k < n && same(i, k)) k++; gl.uniform1i(s, i); draw(i, k - i); i = k; } };
  const extension = {
    multiDrawElementsWEBGL(mode: number, counts: Ints, c0: number, type: number, starts: Ints, s0: number, n: number) { runs(n, (a, b) => counts[c0 + a] === counts[c0 + b] && starts[s0 + a] === starts[s0 + b], (i, times) => gl.drawElementsInstanced(mode, counts[c0 + i], type, starts[s0 + i], times)); },
    multiDrawArraysWEBGL(mode: number, starts: Ints, s0: number, counts: Ints, c0: number, n: number) { runs(n, (a, b) => counts[c0 + a] === counts[c0 + b] && starts[s0 + a] === starts[s0 + b], (i, times) => gl.drawArraysInstanced(mode, starts[s0 + i], counts[c0 + i], times)); },
  };
  Object.assign(gl, {
    getExtension: (name: string) => (name === 'WEBGL_multi_draw' ? extension : get(name)),
    shaderSource: (s: WebGLShader, text: string) => source(s, text.replace('#extension GL_ANGLE_multi_draw : require', '').replace('#define gl_DrawID _gl_DrawID', '#define gl_DrawID (_gl_DrawID + gl_InstanceID)')),
    useProgram: (p: WebGLProgram | null) => { now = p; use(p); },
  });
}
