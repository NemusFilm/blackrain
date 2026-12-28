// BlackRain v0.28 prep — loader for the prepared Ethan: USG Ishimura model.
// Reads ishimura_model.json (manifest) + ishimura_model.bin (typed-array views).
// Works in the browser (fetch) and in Node (fs). Does not touch BlackRain by itself.
(function (root) {
'use strict';
const CTOR = { float32: Float32Array, uint32: Uint32Array, uint16: Uint16Array, uint8: Uint8Array };
function view(bin, v) {
  const C = CTOR[v.dtype];
  return new C(bin, v.offset, v.length);
}
function build(manifest, bin) {
  const prims = manifest.primitives.map(p => {
    const g = {
      name: p.name, material: p.material, vertices: p.vertices, triangles: p.triangles,
      position: view(bin, manifest.views[p.position]),
      normal: view(bin, manifest.views[p.normal]),
      uv: view(bin, manifest.views[p.uv]),
      tangent: view(bin, manifest.views[p.tangent]),
      joints: view(bin, manifest.views[p.joints]),
      weights: view(bin, manifest.views[p.weights]),
      indices: view(bin, manifest.views[p.indices]),
      weld: view(bin, manifest.views[p.weld]),
      adjOffsets: view(bin, manifest.views[p.adjOffsets]),
      adjList: view(bin, manifest.views[p.adjList]),
      dominantDriver: view(bin, manifest.views[p.dominantDriver]),
      morphs: p.morphs.map(m => ({ name: m.name, ids: view(bin, manifest.views[m.ids]), delta: view(bin, manifest.views[m.delta]) })),
      bbox: p.bbox
    };
    return g;
  });
  return { manifest, primitives: prims, skeleton: manifest.skeleton, alignment: manifest.alignment };
}
async function load(base) {
  base = base || '';
  if (typeof fetch === 'function' && typeof window !== 'undefined') {
    const [manifest, bin] = await Promise.all([
      fetch(base + 'ishimura_model.json').then(r => { if (!r.ok) throw new Error('HTTP ' + r.status + ' loading ' + base + 'ishimura_model.json'); return r.json(); }),
      fetch(base + 'ishimura_model.bin').then(r => { if (!r.ok) throw new Error('HTTP ' + r.status + ' loading ' + base + 'ishimura_model.bin'); return r.arrayBuffer(); })
    ]);
    return build(manifest, bin);
  }
  const fs = require('fs'), path = require('path');
  const manifest = JSON.parse(fs.readFileSync(path.join(base, 'ishimura_model.json'), 'utf8'));
  const b = fs.readFileSync(path.join(base, 'ishimura_model.bin'));
  return build(manifest, b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
}
// Build a THREE.BufferGeometry for one primitive, with the attributes BlackRain's
// body-interaction shaders expect (runoff, scar, clay, bandage, bandageSoak).
function toGeometry(T, prim) {
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(prim.position.slice(), 3));
  g.setAttribute('normal', new T.BufferAttribute(prim.normal.slice(), 3));
  g.setAttribute('uv', new T.BufferAttribute(prim.uv.slice(), 2));
  g.setAttribute('tangent', new T.BufferAttribute(prim.tangent.slice(), 4));
  g.setAttribute('skinIndex', new T.Uint16BufferAttribute(prim.joints.slice(), 4));
  g.setAttribute('skinWeight', new T.Float32BufferAttribute(prim.weights.slice(), 4));
  g.setIndex(new T.BufferAttribute(prim.indices.slice(), 1));
  const n = prim.vertices;
  g.setAttribute('runoff', new T.Uint8BufferAttribute(new Uint8Array(n), 1, true));
  g.setAttribute('scar', new T.Float32BufferAttribute(new Float32Array(n * 2), 2));
  g.setAttribute('clay', new T.Uint8BufferAttribute(new Uint8Array(n), 1, true));
  g.setAttribute('bandage', new T.Uint8BufferAttribute(new Uint8Array(n), 1, true));
  g.setAttribute('bandageSoak', new T.Uint8BufferAttribute(new Uint8Array(n), 1, true));
  if (prim.morphs.length) {
    g.morphTargetsRelative = true;
    g.morphAttributes.position = prim.morphs.map(m => {
      const arr = new Float32Array(n * 3);
      const amp = m.name === 'jaw_open' ? 7.5 : 6.2;
      for (let k = 0; k < m.ids.length; k++) { const i = m.ids[k]; arr[i*3] = m.delta[k*3]*amp; arr[i*3+1] = m.delta[k*3+1]*amp; arr[i*3+2] = m.delta[k*3+2]*amp; }
      const a = new T.Float32BufferAttribute(arr, 3); a.name = m.name; return a;
    });
    if (prim.name === 'head') {
      const blink = new Float32Array(n * 3);
      const pos = prim.position;
      for (let i = 0; i < n; i++) {
        const x = pos[i*3], y = pos[i*3+1], z = pos[i*3+2];
        const eyeY = 1.568, eyeZ = -0.078;
        const side = Math.min(Math.abs(x - 0.032), Math.abs(x + 0.032));
        if (z > -0.02 || y < 1.535 || y > 1.605 || side > 0.028) continue;
        const wy = Math.exp(-(((y - eyeY) / 0.016) ** 2));
        const wz = Math.exp(-(((z - eyeZ) / 0.028) ** 2));
        const wx = Math.exp(-((side / 0.018) ** 2));
        const w = wy * wz * wx;
        if (w < 0.08) continue;
        // upper lid drops, lower lid rises slightly
        blink[i*3+1] = (y >= eyeY ? -0.011 : 0.004) * w;
        blink[i*3+2] = 0.002 * w;
      }
      const ba = new T.Float32BufferAttribute(blink, 3); ba.name = 'blink';
      g.morphAttributes.position.push(ba);
    }
  }
  g.computeBoundingSphere();
  return g;
}
const api = { load, build, toGeometry };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
root.IshimuraModel = api;
})(typeof window !== 'undefined' ? window : globalThis);
