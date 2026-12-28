'use strict';
// BlackRain v0.29 — High-Poly Realistic Multi-Part Geometry Builders & Instanced Batcher
// Zero crude single-box/single-cylinder placeholders. Every builder emits valid indexed BufferGeometry
// with position, normal, uv, uv2, and color attributes, grouped by PBR material key.

(function(global) {
  const T = global.THREE;
  const PI = Math.PI, TAU = Math.PI * 2;

  function makeRng(seed) {
    let s = (seed >>> 0) || 1;
    return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
  }

  // Lightweight multi-material geometry accumulator
  class PartCollector {
    constructor() {
      this.bins = new Map(); // matKey -> { pos:[], norm:[], uv:[], col:[], idx:[] }
    }
    _bin(matKey) {
      let b = this.bins.get(matKey);
      if (!b) { b = { pos: [], norm: [], uv: [], col: [], idx: [] }; this.bins.set(matKey, b); }
      return b;
    }
    addGeo(matKey, geo, opts) {
      const o = opts || {};
      const b = this._bin(matKey);
      const posAttr = geo.attributes.position;
      if (!geo.attributes.normal) geo.computeVertexNormals();
      const normAttr = geo.attributes.normal;
      const uvAttr = geo.attributes.uv;
      const base = b.pos.length / 3;

      const q = new T.Quaternion().setFromEuler(new T.Euler(o.rx || 0, o.ry || 0, o.rz || 0));
      const v = new T.Vector3();
      const n = new T.Vector3();
      const sx = o.sx !== undefined ? o.sx : 1;
      const sy = o.sy !== undefined ? o.sy : 1;
      const sz = o.sz !== undefined ? o.sz : 1;
      const px = o.x || 0, py = o.y || 0, pz = o.z || 0;
      const col = new T.Color(o.color !== undefined ? o.color : 0xffffff);
      const uvScale = o.uvScale || 1;

      for (let i = 0; i < posAttr.count; i++) {
        v.fromBufferAttribute(posAttr, i);
        v.x *= sx; v.y *= sy; v.z *= sz;
        v.applyQuaternion(q);
        b.pos.push(v.x + px, v.y + py, v.z + pz);

        n.fromBufferAttribute(normAttr, i);
        // Handle non-uniform scale on normals safely
        n.x /= (Math.abs(sx) > 1e-5 ? sx : 1);
        n.y /= (Math.abs(sy) > 1e-5 ? sy : 1);
        n.z /= (Math.abs(sz) > 1e-5 ? sz : 1);
        n.applyQuaternion(q).normalize();
        if (!Number.isFinite(n.x) || !Number.isFinite(n.y) || !Number.isFinite(n.z)) n.set(0, 1, 0);
        b.norm.push(n.x, n.y, n.z);

        if (uvAttr) {
          b.uv.push(uvAttr.getX(i) * uvScale, uvAttr.getY(i) * uvScale);
        } else {
          b.uv.push((v.x + px) * uvScale, (v.y + py) * uvScale);
        }
        b.col.push(col.r, col.g, col.b);
      }
      if (geo.index) {
        const arr = geo.index.array;
        for (let i = 0; i < arr.length; i++) b.idx.push(base + arr[i]);
      } else {
        for (let i = 0; i < posAttr.count; i++) b.idx.push(base + i);
      }
      if (o.dispose !== false && typeof geo.dispose === 'function') geo.dispose();
    }
    box(matKey, x, y, z, w, h, d, color, rx, ry, rz) {
      const g = new T.BoxGeometry(w, h, d, 1, 1, 1);
      this.addGeo(matKey, g, { x, y, z, color, rx, ry, rz });
    }
    bevelBox(matKey, x, y, z, w, h, d, bevel, color, rx, ry, rz) {
      const b = Math.min(bevel || 0.02, w * 0.2, h * 0.2, d * 0.2);
      const shape = new T.Shape();
      const hw = w * 0.5 - b, hh = h * 0.5 - b;
      shape.moveTo(-hw, -hh - b);
      shape.lineTo(hw, -hh - b);
      shape.quadraticCurveTo(hw + b, -hh - b, hw + b, -hh);
      shape.lineTo(hw + b, hh);
      shape.quadraticCurveTo(hw + b, hh + b, hw, hh + b);
      shape.lineTo(-hw, hh + b);
      shape.quadraticCurveTo(-hw - b, hh + b, -hw - b, hh);
      shape.lineTo(-hw - b, -hh);
      shape.quadraticCurveTo(-hw - b, -hh - b, -hw, -hh - b);
      const g = new T.ExtrudeGeometry(shape, { depth: Math.max(0.005, d - 2 * b), bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 1 });
      g.center();
      this.addGeo(matKey, g, { x, y, z, color, rx, ry, rz });
    }
    cyl(matKey, x, y, z, rt, rb, h, segs, color, rx, ry, rz) {
      const g = new T.CylinderGeometry(rt, rb, h, segs || 16, 1);
      this.addGeo(matKey, g, { x, y, z, color, rx, ry, rz });
    }
    lathe(matKey, pts2d, segs, x, y, z, color, rx, ry, rz) {
      const v2 = pts2d.map(([r, py]) => new T.Vector2(Math.max(0.0005, r), py));
      const g = new T.LatheGeometry(v2, segs || 20);
      this.addGeo(matKey, g, { x, y, z, color, rx, ry, rz });
    }
    extrudeProfile(matKey, pts2d, depth, x, y, z, color, rx, ry, rz, bevel) {
      const s = new T.Shape();
      s.moveTo(pts2d[0][0], pts2d[0][1]);
      for (let i = 1; i < pts2d.length; i++) s.lineTo(pts2d[i][0], pts2d[i][1]);
      s.closePath();
      const b = bevel || 0;
      const g = new T.ExtrudeGeometry(s, { depth, bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelSegments: 1 });
      g.translate(0, 0, -depth * 0.5);
      this.addGeo(matKey, g, { x, y, z, color, rx, ry, rz });
    }
    toParts() {
      const parts = {};
      for (const [matKey, b] of this.bins.entries()) {
        const geo = new T.BufferGeometry();
        geo.setAttribute('position', new T.Float32BufferAttribute(b.pos, 3));
        geo.setAttribute('normal', new T.Float32BufferAttribute(b.norm, 3));
        geo.setAttribute('uv', new T.Float32BufferAttribute(b.uv, 2));
        geo.setAttribute('uv2', new T.Float32BufferAttribute(b.uv, 2));
        geo.setAttribute('color', new T.Float32BufferAttribute(b.col, 3));
        geo.setIndex(b.idx);
        geo.computeBoundingBox();
        geo.computeBoundingSphere();
        parts[matKey] = geo;
      }
      return parts;
    }
    toGroup(materialResolver) {
      const g = new T.Group();
      const parts = this.toParts();
      const resolve = materialResolver || ((k) => (global.BlackRainPBR ? global.BlackRainPBR.getMaterial(k) : new T.MeshStandardMaterial({ vertexColors: true })));
      for (const [matKey, geo] of Object.entries(parts)) {
        const m = new T.Mesh(geo, resolve(matKey));
        m.castShadow = matKey !== 'shine' && matKey !== 'glass';
        m.receiveShadow = true;
        m.userData.pbrPreset = matKey;
        g.add(m);
      }
      return g;
    }
  }

  // Merge an array of BufferGeometries (all sharing same material) into one draw call
  function mergeGeometries(geos) {
    const pos = [], norm = [], uv = [], col = [], idx = [];
    for (const g of geos) {
      const pa = g.attributes.position;
      if (!pa) continue;
      if (!g.attributes.normal) g.computeVertexNormals();
      const na = g.attributes.normal;
      const ua = g.attributes.uv;
      const ca = g.attributes.color;
      const base = pos.length / 3;
      for (let i = 0; i < pa.count; i++) {
        pos.push(pa.getX(i), pa.getY(i), pa.getZ(i));
        norm.push(na.getX(i), na.getY(i), na.getZ(i));
        uv.push(ua ? ua.getX(i) : 0, ua ? ua.getY(i) : 0);
        col.push(ca ? ca.getX(i) : 1, ca ? ca.getY(i) : 1, ca ? ca.getZ(i) : 1);
      }
      if (g.index) {
        for (let i = 0; i < g.index.count; i++) idx.push(base + g.index.array[i]);
      } else {
        for (let i = 0; i < pa.count; i++) idx.push(base + i);
      }
    }
    const out = new T.BufferGeometry();
    out.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    out.setAttribute('normal', new T.Float32BufferAttribute(norm, 3));
    out.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    out.setAttribute('uv2', new T.Float32BufferAttribute(uv, 2));
    out.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    out.setIndex(idx);
    out.computeBoundingBox();
    out.computeBoundingSphere();
    return out;
  }

  // InstancedBatcher: collects repeated high-poly object placements -> 1 InstancedMesh per (archetype, matKey)
  class InstancedBatcher {
    constructor() {
      this.archetypes = new Map(); // name -> parts map
      this.instances = new Map();  // name -> Array<{ x,y,z, rx,ry,rz, sx,sy,sz, color }>
    }
    register(name, parts) {
      this.archetypes.set(name, parts);
    }
    add(name, transform) {
      let arr = this.instances.get(name);
      if (!arr) { arr = []; this.instances.set(name, arr); }
      arr.push(transform);
    }
    build(parent, materialResolver) {
      const meshes = [];
      const resolve = materialResolver || ((k) => (global.BlackRainPBR ? global.BlackRainPBR.getMaterial(k, { vertexColors: true }) : new T.MeshStandardMaterial({ vertexColors: true })));
      const m4 = new T.Matrix4(), q = new T.Quaternion(), eu = new T.Euler(), p = new T.Vector3(), s = new T.Vector3(), c = new T.Color();
      for (const [name, list] of this.instances.entries()) {
        const parts = this.archetypes.get(name);
        if (!parts || !list.length) continue;
        for (const [matKey, geo] of Object.entries(parts)) {
          const im = new T.InstancedMesh(geo, resolve(matKey), list.length);
          const _shadowArch = (name === 'wreck' || name === 'kiosk' || name === 'barricade' || name === 'jersey' || name === 'beacon' || name === 'log' || name === 'drum' || name === 'drumDent' || name.startsWith('boulder'));
          im.castShadow = _shadowArch && matKey !== 'shine' && matKey !== 'glass';
          im.receiveShadow = true;
          for (let i = 0; i < list.length; i++) {
            const tr = list[i];
            p.set(tr.x || 0, tr.y || 0, tr.z || 0);
            q.setFromEuler(eu.set(tr.rx || 0, tr.ry || 0, tr.rz || 0));
            s.set(tr.sx !== undefined ? tr.sx : 1, tr.sy !== undefined ? tr.sy : 1, tr.sz !== undefined ? tr.sz : 1);
            m4.compose(p, q, s);
            im.setMatrixAt(i, m4);
            if (tr.color !== undefined) im.setColorAt(i, c.setHex(tr.color));
          }
          im.instanceMatrix.needsUpdate = true;
          if (im.instanceColor) im.instanceColor.needsUpdate = true;
          im.userData.batchArchetype = name;
          im.userData.pbrPreset = matKey;
          if (parent && typeof parent.add === 'function') parent.add(im);
          meshes.push(im);
        }
      }
      return meshes;
    }
    clear() { this.instances.clear(); }
  }

  // ==================== 1. WEAPONS & ORDNANCE ====================

  function buildHeroRifle() {
    const pc = new PartCollector();
    // Contoured walnut stock & forend (extruded ergonomic side profile)
    const stockPts = [
      [-0.48, 0.025], [-0.22, 0.032], [-0.04, 0.030], [0.05, 0.012],
      [0.14, -0.018], [0.29, -0.008], [0.30, -0.105], [0.16, -0.072],
      [0.08, -0.055], [0.02, -0.015], [-0.08, -0.024], [-0.46, -0.016],
    ];
    pc.extrudeProfile('wood', stockPts, 0.046, 0, 0, 0, 0x6b4528, 0, PI / 2, 0, 0.008);
    // Steel buttplate
    pc.bevelBox('gunmetal', 0, -0.056, 0.308, 0.048, 0.105, 0.016, 0.004, 0x2b3034);
    // Fluted steel receiver & ejection port bridge
    pc.cyl('gunmetal', 0, 0.038, -0.08, 0.022, 0.022, 0.24, 18, 0x282d32, PI / 2);
    pc.bevelBox('gunmetal', 0, 0.055, -0.11, 0.024, 0.012, 0.16, 0.002, 0x1e2226); // dovetail rail
    // Bolt body, handle & spherical bolt knob
    pc.cyl('gunmetal', 0, 0.038, 0.03, 0.012, 0.012, 0.09, 14, 0x707880, PI / 2);
    pc.cyl('gunmetal', 0.034, 0.030, 0.015, 0.006, 0.006, 0.065, 10, 0x5c646c, 0, 0, -1.25);
    pc.addGeo('gunmetal', new T.SphereGeometry(0.013, 12, 10), { x: 0.064, y: 0.018, z: 0.015, color: 0x3b4046 });
    // Tapered floating barrel with recessed crown
    pc.cyl('gunmetal', 0, 0.039, -0.49, 0.011, 0.016, 0.68, 20, 0x252a2f, PI / 2);
    pc.cyl('gunmetal', 0, 0.039, -0.832, 0.012, 0.011, 0.018, 16, 0x14171a, PI / 2);
    // Barrel bands
    for (const z of [-0.30, -0.45]) pc.cyl('gunmetal', 0, 0.018, z, 0.029, 0.029, 0.018, 16, 0x30363c, PI / 2);
    // Trigger guard & curved trigger
    pc.extrudeProfile('gunmetal', [[-0.03, 0], [0.05, 0], [0.04, -0.042], [-0.02, -0.042]], 0.012, 0, -0.022, 0.01, 0x22262a, 0, PI / 2, 0, 0.002);
    pc.box('gunmetal', 0, -0.032, 0.008, 0.005, 0.028, 0.007, 0x484e54, 0.35);
    // Raised iron sights (front hooded post + rear notch)
    pc.box('gunmetal', 0, 0.068, -0.80, 0.006, 0.036, 0.018, 0x22262a);
    pc.box('shine', 0, 0.088, -0.798, 0.005, 0.005, 0.005, 0xe8d8a8);
    for (const s of [-1, 1]) {
      pc.box('gunmetal', s * 0.013, 0.072, -0.24, 0.008, 0.032, 0.014, 0x22262a, 0, 0, -s * 0.06);
    }
    return pc.toParts();
  }

  function buildPatrolWeapon(kind) {
    const pc = new PartCollector();
    const sn = kind === 'sniper', mg = kind === 'mg';
    const barrelLen = sn ? 0.66 : mg ? 0.72 : 0.48;
    const endZ = sn ? -0.92 : mg ? -0.98 : -0.78;
    // Upper & lower receiver
    pc.bevelBox('gunmetal', 0, 0.018, -0.08, 0.062, 0.088, 0.27, 0.006, 0x2c3236);
    pc.bevelBox('gunmetal', 0, 0.062, -0.08, 0.030, 0.014, 0.24, 0.002, 0x1e2226); // top rail
    // Ergonomic pistol grip
    pc.bevelBox('dry', 0, -0.075, 0.035, 0.038, 0.115, 0.052, 0.006, 0x1a1e20, -0.32);
    // Buttstock with rubber recoil pad
    pc.extrudeProfile('dry', [[0.05, 0.03], [0.29, 0.035], [0.29, -0.085], [0.05, -0.03]], 0.044, 0, 0, 0, 0x222628, 0, PI / 2, 0, 0.006);
    pc.bevelBox('dry', 0, -0.025, 0.296, 0.046, 0.125, 0.018, 0.004, 0x121518);
    // Vented / ribbed handguard
    pc.cyl('dry', 0, 0.034, -0.37, 0.034, 0.036, 0.31, 16, 0x232729, PI / 2);
    for (let k = 0; k < 10; k++) {
      pc.cyl('gunmetal', 0, 0.034, -0.50 + k * 0.028, 0.037, 0.037, 0.007, 14, 0x171a1c, PI / 2);
    }
    // Barrel + gas block + slotted flash hider / muzzle brake
    pc.cyl('gunmetal', 0, 0.039, (endZ - 0.18) * 0.5, mg ? 0.020 : 0.012, mg ? 0.023 : 0.014, barrelLen, 16, 0x262b2f, PI / 2);
    pc.cyl('gunmetal', 0, 0.039, endZ + 0.028, 0.018, 0.016, 0.056, 14, 0x1a1e21, PI / 2);
    // Magazine (box drum for MG, curved 30-rd for M16, short 10-rd for sniper)
    if (mg) {
      pc.bevelBox('milPaint', 0, -0.115, -0.14, 0.165, 0.185, 0.105, 0.008, 0x454c3b, 0.12);
    } else if (sn) {
      pc.bevelBox('gunmetal', 0, -0.072, -0.13, 0.042, 0.088, 0.085, 0.005, 0x262a2e);
    } else {
      pc.bevelBox('gunmetal', 0, -0.118, -0.145, 0.046, 0.195, 0.078, 0.005, 0x353a3e, 0.22);
    }
    // Optic scope (sniper) vs carry handle (M16) vs folding bipod (MG/sniper)
    if (sn) {
      pc.cyl('gunmetal', 0, 0.115, -0.12, 0.024, 0.024, 0.34, 18, 0x1c2024, PI / 2);
      pc.cyl('gunmetal', 0, 0.115, -0.30, 0.038, 0.025, 0.085, 18, 0x1c2024, PI / 2); // objective bell
      pc.cyl('gunmetal', 0, 0.115, 0.06, 0.030, 0.024, 0.065, 16, 0x1c2024, PI / 2); // ocular bell
      pc.cyl('gunmetal', 0, 0.142, -0.12, 0.012, 0.012, 0.024, 12, 0x3a4046); // elevation turret
      pc.cyl('gunmetal', 0.028, 0.115, -0.12, 0.012, 0.012, 0.024, 12, 0x3a4046, 0, 0, PI / 2); // windage turret
      for (const rz of [-0.04, -0.20]) pc.box('gunmetal', 0, 0.085, rz, 0.034, 0.036, 0.022, 0x262a2e); // scope rings
    } else if (!mg) {
      // M16 carry handle + front sight A-frame
      pc.bevelBox('gunmetal', 0, 0.112, -0.08, 0.038, 0.020, 0.21, 0.003, 0x262b2f);
      for (const z of [-0.17, 0.01]) pc.box('gunmetal', 0, 0.082, z, 0.034, 0.056, 0.028, 0x262b2f);
      pc.box('gunmetal', 0, 0.072, -0.53, 0.016, 0.085, 0.042, 0x262b2f);
    }
    if (mg || sn) {
      for (const s of [-1, 1]) {
        pc.cyl('gunmetal', s * 0.068, -0.11, -0.60, 0.007, 0.009, 0.34, 10, 0x2c3236, 0.18, 0, s * 0.38);
      }
    }
    return pc.toParts();
  }

  function buildMountedMg(kind) {
    const pc = new PartCollector();
    const L = kind === 'mk' ? 0.96 : 1.02;
    // Heavy DShK / PKM receiver + top hinged feed cover
    pc.bevelBox('gunmetal', 0, 0, -L * 0.08, 0.16, 0.17, L * 0.62, 0.012, 0x23282b);
    pc.bevelBox('gunmetal', 0, 0.095, -L * 0.06, 0.13, 0.036, L * 0.46, 0.006, 0x2e3438);
    // Cooling-ribbed heavy barrel + perforated jacket + slotted muzzle brake
    pc.cyl('gunmetal', 0, 0.02, L * 0.46, 0.026, 0.032, L * 0.66, 18, 0x1b1f22, PI / 2);
    pc.cyl('gunmetal', 0, 0.02, L * 0.25, 0.044, 0.046, L * 0.30, 18, 0x282e32, PI / 2);
    for (let i = 0; i < 6; i++) {
      pc.cyl('gunmetal', 0, 0.02, L * (0.14 + i * 0.044), 0.052, 0.052, 0.012, 16, 0x1f2428, PI / 2);
    }
    pc.bevelBox('gunmetal', 0, 0.02, L * 0.78, 0.064, 0.056, 0.095, 0.006, 0x191d20); // muzzle brake
    // Dual spade grips + butterfly trigger
    pc.box('gunmetal', 0, 0.01, -L * 0.39, 0.18, 0.028, 0.032, 0x282d31);
    for (const s of [-1, 1]) {
      pc.cyl('wood', s * 0.082, -0.02, -L * 0.42, 0.016, 0.016, 0.125, 12, 0x4b3423);
    }
    pc.box('gunmetal', 0, 0.025, -L * 0.41, 0.055, 0.022, 0.018, 0x5c6268);
    // Side olive ammo box + brass cartridge feed belt
    pc.bevelBox('milPaint', 0.155, -0.045, -0.02, 0.16, 0.145, 0.125, 0.008, 0x464e39);
    for (let i = 0; i < 5; i++) {
      pc.cyl('rust', 0.085 + i * 0.012, 0.015 - i * 0.01, -0.02, 0.006, 0.006, 0.068, 8, 0xb8964a, PI / 2);
    }
    // Pintle cradle mount
    pc.box('gunmetal', 0, -0.11, -0.02, 0.075, 0.085, 0.09, 0x222629);
    return pc.toParts();
  }

  function buildStickGrenade() {
    const pc = new PartCollector();
    // Lathe-turned wooden handle
    pc.lathe('wood', [[0.001, -0.18], [0.019, -0.175], [0.016, -0.12], [0.015, 0.04], [0.022, 0.075], [0.001, 0.078]], 16, 0, 0, 0, 0x8f623d);
    // Knurled steel screw cap at base
    pc.cyl('gunmetal', 0, -0.178, 0, 0.022, 0.021, 0.032, 16, 0x3f4448);
    // Serrated neck collar & crimped warhead can
    pc.cyl('milPaint', 0, 0.084, 0, 0.028, 0.024, 0.036, 16, 0x3d4637);
    pc.cyl('milPaint', 0, 0.148, 0, 0.046, 0.046, 0.106, 20, 0x4f5843);
    for (const y of [0.100, 0.194]) pc.cyl('gunmetal', 0, y, 0, 0.048, 0.048, 0.010, 20, 0x2c322d);
    // Belt clip
    pc.box('gunmetal', 0.048, 0.132, 0, 0.006, 0.068, 0.014, 0x2a2e30);
    return pc.toParts();
  }

  function buildCombatBlade() {
    const pc = new PartCollector();
    // Clip-point blade
    const bladePts = [[0, 0], [0.016, 0], [0.015, 0.12], [0.004, 0.18], [-0.012, 0.15], [-0.014, 0]];
    pc.extrudeProfile('gunmetal', bladePts, 0.005, 0, 0.04, 0, 0x8c949c, 0, 0, 0, 0.001);
    // Crossguard
    pc.bevelBox('gunmetal', 0, 0.036, 0, 0.068, 0.012, 0.018, 0.002, 0x2c3135);
    // Ribbed rubberized grip + pommel
    pc.cyl('dry', 0, -0.026, 0, 0.015, 0.014, 0.112, 14, 0x1d2124);
    for (let i = 0; i < 5; i++) pc.cyl('dry', 0, -0.068 + i * 0.020, 0, 0.017, 0.017, 0.007, 14, 0x131618);
    pc.cyl('gunmetal', 0, -0.088, 0, 0.018, 0.015, 0.018, 14, 0x343a3e);
    return pc.toParts();
  }

  // ==================== 2. FORTIFICATIONS & COVER ====================

  function buildSandbag() {
    const pc = new PartCollector();
    const g = new T.SphereGeometry(0.5, 20, 14);
    const pa = g.attributes.position;
    for (let i = 0; i < pa.count; i++) {
      let x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i);
      // Flatten into heavy slumped burlap pillow with cinched ends & flat bottom
      const endPinch = Math.pow(Math.abs(x * 2), 2.4);
      x *= 0.84;
      y = y * 0.30 * (1 - 0.38 * endPinch) + Math.sin(x * 9) * 0.012;
      if (y < -0.11) y = -0.11 + (y + 0.11) * 0.22; // flat grounded bottom
      z = z * 0.50 * (1 + 0.16 * endPinch) + Math.cos(x * 7) * 0.01;
      pa.setXYZ(i, x, y + 0.12, z);
    }
    g.computeVertexNormals();
    pc.addGeo('sandbag', g, { color: 0xc2b699 });
    // Cinched tie-off ear seam
    pc.box('sandbag', 0.41, 0.12, 0, 0.04, 0.04, 0.22, 0x9b8f74);
    return pc.toParts();
  }

  function buildJerseyBarrier() {
    const pc = new PartCollector();
    // Authentic New Jersey sloped profile (X = width, Y = height, extruded along Z -> rotated to X=length)
    const prof = [
      [-0.32, 0.00], [0.32, 0.00],
      [0.32, 0.09], [0.16, 0.30], [0.11, 0.88],
      [-0.11, 0.88], [-0.16, 0.30], [-0.32, 0.09],
    ];
    pc.extrudeProfile('concrete', prof, 2.42, 0, 0, 0, 0x989c9e, 0, PI / 2, 0, 0.015);
    // Steel lifting loops recessed on top
    for (const lx of [-0.68, 0.68]) {
      pc.cyl('rust', lx, 0.90, 0, 0.014, 0.014, 0.12, 10, 0x423a35, 0, 0, PI / 2);
    }
    return pc.toParts();
  }

  function buildBarricade(w, h) {
    const W = w || 3.2, H = h || 1.15;
    const pc = new PartCollector();
    // Sloped reinforced concrete base
    const prof = [[-0.36, 0], [0.36, 0], [0.24, H], [-0.24, H]];
    pc.extrudeProfile('concrete', prof, W, 0, 0, 0, 0x8d9190, 0, PI / 2, 0, 0.02);
    // Steel H-beam stanchions + diagonal braces
    const nPosts = Math.max(2, Math.round(W / 1.1));
    for (let i = 0; i < nPosts; i++) {
      const x = ((i / (nPosts - 1)) - 0.5) * (W - 0.35);
      pc.box('rust', x, H * 0.58, 0, 0.09, H * 1.18, 0.09, 0x4a423c);
      pc.box('rust', x, H * 0.45, -0.32, 0.06, H * 0.88, 0.06, 0x413a35, 0.52);
    }
    // Weathered timber impact planks
    for (const py of [H * 0.35, H * 0.72]) {
      pc.bevelBox('wood', 0, py, 0.28, W * 0.96, 0.22, 0.055, 0.008, 0x62503e);
    }
    // Barbed-wire concertina coils along crest
    const coils = Math.max(4, Math.round(W * 2.2));
    for (let i = 0; i < coils; i++) {
      const x = ((i + 0.5) / coils - 0.5) * (W * 0.9);
      pc.addGeo('rust', new T.TorusGeometry(0.17, 0.011, 6, 16), { x, y: H + 0.14, z: 0, color: 0x3b3d3e, ry: 0.45 + i * 0.2 });
    }
    return pc.toParts();
  }

  function buildDotEmbrasure(w, h, d) {
    const W = w || 4.8, H = h || 1.1, D = d || 0.78;
    const pc = new PartCollector();
    // Stepped anti-ricochet concrete cheeks (left/right) + chamfered sill & lintel
    for (const s of [-1, 1]) {
      for (let step = 0; step < 3; step++) {
        const zOff = (step - 1) * (D * 0.32);
        const xOff = s * (W * 0.36 + step * 0.12);
        pc.bevelBox('concrete', xOff, H * 0.5, zOff, 0.42, H, D * 0.34, 0.018, 0x7e827e);
      }
    }
    // Armored steel shutter frame around inner slit
    pc.box('steel', 0, 0.04, -D * 0.15, W * 0.76, 0.08, 0.22, 0x3a3f42);
    pc.box('steel', 0, H - 0.04, -D * 0.15, W * 0.76, 0.08, 0.22, 0x3a3f42);
    return pc.toParts();
  }

  function buildTrenchTimber(len) {
    const L = len || 4.0;
    const pc = new PartCollector();
    const posts = Math.max(3, Math.round(L / 0.85));
    for (let i = 0; i < posts; i++) {
      const x = ((i / (posts - 1)) - 0.5) * L;
      pc.cyl('bark', x, 0.65, 0, 0.075, 0.085, 1.35, 10, 0x4d3c2d);
    }
    for (let r = 0; r < 5; r++) {
      pc.bevelBox('wood', 0, 0.14 + r * 0.22, 0.08, L + 0.15, 0.20, 0.05, 0.008, r % 2 ? 0x5c4936 : 0x504030);
    }
    return pc.toParts();
  }

  // ==================== 3. BUILDINGS & ARCHITECTURE ====================

  function buildWindowFrame(w, h, d) {
    const W = w || 1.4, H = h || 1.45, D = d || 0.42;
    const pc = new PartCollector();
    // Recessed concrete sill with drip edge + top lintel
    pc.bevelBox('grit', 0, -H * 0.5 - 0.05, 0.04, W + 0.24, 0.11, D + 0.14, 0.015, 0x9fa3a4);
    pc.bevelBox('concrete', 0, H * 0.5 + 0.06, 0.02, W + 0.22, 0.14, D + 0.08, 0.015, 0x8b8f91);
    // Wooden/steel outer casing jambs
    for (const s of [-1, 1]) {
      pc.bevelBox('wood', s * (W * 0.5 - 0.035), 0, 0, 0.07, H, D * 0.45, 0.008, 0x4b4238);
    }
    // Center mullion + horizontal transom (center stays open for shots!)
    pc.box('wood', 0, 0, 0, 0.05, H - 0.06, 0.07, 0x453d34);
    pc.box('wood', 0, H * 0.16, 0, W - 0.08, 0.045, 0.065, 0x453d34);
    // Jagged shattered glass shards hugging frame corners
    pc.extrudeProfile('glass', [[0, 0], [0.22, 0], [0.06, 0.28]], 0.01, -W * 0.46, -H * 0.46, 0, 0x9ec0d0);
    pc.extrudeProfile('glass', [[0, 0], [-0.26, 0], [-0.08, -0.24]], 0.01, W * 0.46, H * 0.46, 0, 0x9ec0d0);
    return pc.toParts();
  }

  function buildDoorLeaf() {
    const pc = new PartCollector();
    // Door pivoted at x=0..0.96, y=0..2.14 (matches upgrade.js addDoor convention!)
    pc.bevelBox('wood', 0.48, 1.07, 0, 0.96, 2.14, 0.052, 0.006, 0x5c4a3a);
    // 6 recessed decorative panels (3 rows x 2 cols) framed by raised stiles/rails
    for (let r = 0; r < 3; r++) {
      for (const cx of [0.26, 0.70]) {
        pc.bevelBox('wood', cx, 0.42 + r * 0.64, 0, 0.30, 0.48, 0.064, 0.010, 0x4b3c2f);
      }
    }
    // Iron strap hinges on pivot edge
    for (const hy of [0.36, 1.07, 1.78]) {
      pc.box('rust', 0.08, hy, 0, 0.16, 0.045, 0.066, 0x34383b);
    }
    // Lock escutcheon plate + dual lever handles
    pc.bevelBox('steel', 0.84, 1.02, 0, 0.055, 0.18, 0.068, 0.005, 0x7c7a72);
    for (const sz of [-1, 1]) {
      pc.cyl('steel', 0.84, 1.04, sz * 0.055, 0.011, 0.011, 0.05, 10, 0x969288, PI / 2);
      pc.cyl('steel', 0.78, 1.04, sz * 0.075, 0.010, 0.010, 0.12, 10, 0x969288, 0, 0, PI / 2);
    }
    return pc.toParts();
  }

  function buildStairFlight(steps, w, h, d) {
    const N = steps || 18, W = w || 1.8, H = h || 3.12, D = d || 5.4;
    const pc = new PartCollector();
    const stepH = H / N, stepD = D / N;
    for (let k = 0; k < N; k++) {
      const y = (k + 0.5) * stepH;
      const z = (D * 0.5) - (k + 0.5) * stepD;
      // Solid riser + bullnose tread + anti-slip steel nosing
      pc.box('grit', 0, y * 0.5, z, W, y, stepD, 0x9ea2a2);
      pc.bevelBox('concrete', 0, (k + 1) * stepH - 0.02, z + 0.012, W + 0.02, 0.042, stepD + 0.025, 0.008, 0xa8acac);
      pc.box('steel', 0, (k + 1) * stepH - 0.008, z + stepD * 0.5, W + 0.01, 0.018, 0.032, 0xa2885c);
      // Turned balusters every 3rd step
      if (k % 3 === 0) {
        for (const s of [-1, 1]) {
          pc.cyl('rust', s * (W * 0.47), (k + 1) * stepH + 0.45, z, 0.018, 0.022, 0.90, 10, 0x4f473d);
        }
      }
    }
    // Sloped cylindrical handrails
    const slopeAngle = Math.atan2(H, D);
    const railLen = Math.hypot(H, D);
    for (const s of [-1, 1]) {
      pc.cyl('rust', s * (W * 0.47), H * 0.5 + 0.92, 0, 0.026, 0.026, railLen, 12, 0x6e5440, PI / 2 - slopeAngle);
    }
    return pc.toParts();
  }

  function buildKiosk() {
    const pc = new PartCollector();
    // Main corrugated steel booth
    pc.bevelBox('rust', 0, 1.28, 0, 2.52, 2.56, 1.66, 0.02, 0x465258);
    // Vertical corrugation ribs on front/back
    for (let i = -5; i <= 5; i++) {
      pc.box('steel', i * 0.22, 0.52, 0.84, 0.04, 1.02, 0.03, 0x3b454a);
      pc.box('steel', i * 0.22, 1.28, -0.84, 0.04, 2.48, 0.03, 0x3b454a);
    }
    // Recessed service window & stainless counter ledge
    pc.box('glass', 0, 1.56, 0.82, 2.04, 0.96, 0.04, 0x6c8896);
    pc.bevelBox('steel', 0, 1.04, 0.92, 2.26, 0.07, 0.28, 0.01, 0x72787c);
    // Overhanging pitched ribbed canopy roof
    pc.bevelBox('rust', 0, 2.64, 0.08, 2.92, 0.14, 2.16, 0.02, 0x353a3e, 0.06);
    return pc.toParts();
  }

  // ==================== 4. VEHICLES & STREET PROPS ====================

  function buildWreckCar() {
    const pc = new PartCollector();
    // Lower unibody chassis & floorpan (leaves under-car clearance y=0.22..0.72)
    pc.bevelBox('rust', 0, 0.46, 0, 1.88, 0.46, 4.24, 0.05, 0x544a42);
    // Sculpted sloped front hood (with slight wreck crumple)
    pc.extrudeProfile('rust', [[-0.90, 0], [0.90, 0], [0.84, 0.22], [-0.84, 0.20]], 1.38, 0, 0.68, 1.42, 0x624e3d, 0.06, 0, 0.03, 0.03);
    // Rear trunk deck
    pc.bevelBox('rust', 0, 0.76, -1.48, 1.78, 0.24, 1.12, 0.04, 0x4f4740, -0.04);
    // Roof panel (hollow cabin underneath so bullets fly cleanly through open windows!)
    pc.bevelBox('rust', 0, 1.36, -0.18, 1.62, 0.09, 1.98, 0.03, 0x4c453e, 0.03, 0, 0.02);
    // 6 cabin pillars (A, B, C left & right)
    const pillarZ = [0.72, -0.16, -1.04];
    const pillarTilt = [-0.42, 0.0, 0.36];
    for (const s of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        pc.box('rust', s * 0.78, 1.04, pillarZ[i], 0.075, 0.66, 0.085, 0x3f3a36, pillarTilt[i], 0, -s * 0.12);
      }
      // Side mirrors & door trim
      pc.bevelBox('dry', s * 0.96, 0.84, 0.56, 0.16, 0.09, 0.11, 0.015, 0x26282a);
      // Interior bucket seats
      pc.bevelBox('dry', s * 0.40, 0.84, -0.35, 0.52, 0.56, 0.16, 0.03, 0x302927, -0.16);
    }
    // Steering wheel
    pc.addGeo('dry', new T.TorusGeometry(0.16, 0.018, 8, 18), { x: -0.40, y: 0.92, z: 0.38, color: 0x1d1f21, rx: 0.45 });
    // Front grille slats + recessed headlights + steel bumpers
    pc.box('dry', 0, 0.56, 2.13, 1.04, 0.24, 0.05, 0x1c1e1f);
    for (let k = 0; k < 5; k++) pc.box('steel', 0, 0.48 + k * 0.04, 2.16, 0.96, 0.014, 0.02, 0x625d56);
    for (const s of [-1, 1]) {
      pc.bevelBox('glass', s * 0.68, 0.58, 2.12, 0.32, 0.17, 0.05, 0.015, 0xbcb098);
      pc.bevelBox('glass', s * 0.68, 0.62, -2.12, 0.34, 0.16, 0.05, 0.015, 0x8e3328);
    }
    for (const z of [-2.18, 2.18]) pc.bevelBox('steel', 0, 0.34, z, 1.94, 0.15, 0.12, 0.025, 0x323538);
    // 4 deep-tread wheels with 5-spoke rims & hubs
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const wx = sx * 0.90, wz = sz * 1.38;
        pc.addGeo('dry', new T.TorusGeometry(0.28, 0.115, 10, 20), { x: wx, y: 0.38, z: wz, color: 0x1b1d1f, ry: PI / 2 });
        pc.cyl('steel', wx + sx * 0.04, 0.38, wz, 0.21, 0.21, 0.06, 14, 0x5c5750, 0, 0, PI / 2);
        pc.cyl('rust', wx + sx * 0.07, 0.38, wz, 0.07, 0.07, 0.04, 10, 0x3c3732, 0, 0, PI / 2);
      }
    }
    return pc.toParts();
  }

  function buildBarrelDrum(dented) {
    const pc = new PartCollector();
    // 55-gallon steel drum with 2 rolled rolling hoops + top/bottom chimes + bung caps
    const profile = [
      [0.001, 0.00], [0.275, 0.00], [0.285, 0.025], [0.280, 0.28],
      [0.296, 0.30], [0.296, 0.33], [0.280, 0.35], [0.280, 0.56],
      [0.296, 0.58], [0.296, 0.61], [0.280, 0.63], [0.285, 0.87],
      [0.270, 0.89], [0.262, 0.86], [0.001, 0.86],
    ];
    const v2 = profile.map(([r, y]) => new T.Vector2(r, y));
    const g = new T.LatheGeometry(v2, 24);
    if (dented) {
      const pa = g.attributes.position;
      for (let i = 0; i < pa.count; i++) {
        const x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i);
        const d = Math.hypot(x - 0.24, y - 0.45, z - 0.12);
        if (d < 0.22) {
          const push = (1 - d / 0.22) * 0.055;
          pa.setXYZ(i, x - push, y, z - push * 0.5);
        }
      }
      g.computeVertexNormals();
    }
    pc.addGeo('rust', g, { color: 0x56645a });
    // Top bung & vent plugs
    pc.cyl('steel', 0.11, 0.875, 0.06, 0.028, 0.028, 0.024, 12, 0x35393d);
    pc.cyl('steel', -0.10, 0.875, -0.07, 0.016, 0.016, 0.022, 10, 0x35393d);
    return pc.toParts();
  }

  function buildAmmoCrate() {
    const pc = new PartCollector();
    // Main slatted military crate
    pc.bevelBox('wood', 0, 0.24, 0, 0.78, 0.46, 0.48, 0.012, 0x5a4c38);
    // Raised lid & battens
    pc.bevelBox('wood', 0, 0.49, 0, 0.82, 0.06, 0.52, 0.008, 0x4f4230);
    for (const sx of [-0.34, 0.34]) {
      pc.box('wood', sx, 0.24, 0, 0.07, 0.48, 0.51, 0x483c2c);
      // Metal carry handles on ends
      pc.addGeo('rust', new T.TorusGeometry(0.055, 0.009, 6, 12, PI), { x: sx * 1.18, y: 0.28, z: 0, color: 0x323638, ry: PI / 2, rz: PI });
    }
    // 8 steel corner reinforcement brackets + front latches
    for (const sx of [-0.39, 0.39]) for (const sz of [-0.24, 0.24]) for (const sy of [0.03, 0.47]) {
      pc.box('steel', sx, sy, sz, 0.05, 0.05, 0.05, 0x33383a);
    }
    for (const lx of [-0.22, 0.22]) pc.box('steel', lx, 0.43, 0.255, 0.045, 0.09, 0.02, 0x2c3133);
    return pc.toParts();
  }

  function buildPallet() {
    const pc = new PartCollector();
    // 3 stringer beams
    for (const sz of [-0.46, 0, 0.46]) pc.box('wood', 0, 0.055, sz, 1.32, 0.09, 0.09, 0x5b4a36);
    // 7 top deckboards with real gaps
    for (let i = 0; i < 7; i++) {
      const z = ((i / 6) - 0.5) * 0.98;
      pc.bevelBox('wood', 0, 0.115, z, 1.34, 0.026, 0.115, 0.004, i % 2 ? 0x6b5842 : 0x604f3b);
    }
    return pc.toParts();
  }

  function buildWorkLamp(h) {
    const H = h || 2.15;
    const pc = new PartCollector();
    // Tubular tripod legs + collar clamp + telescoping mast
    for (let a = 0; a < 3; a++) {
      const ang = (a * TAU) / 3;
      const dx = Math.cos(ang) * 0.24, dz = Math.sin(ang) * 0.24;
      pc.cyl('rust', dx, 0.32, dz, 0.015, 0.015, 0.72, 10, 0x383d40, dz * 1.4, 0, -dx * 1.4);
    }
    pc.cyl('steel', 0, 0.62, 0, 0.045, 0.045, 0.08, 14, 0x282c2f);
    pc.cyl('rust', 0, H * 0.52, 0, 0.024, 0.032, H, 12, 0x42474a);
    // Angled halogen housing + protective wire cage + warm emissive lens
    pc.bevelBox('milPaint', 0, H + 0.08, 0, 0.40, 0.26, 0.20, 0.02, 0x2c3235, 0.15);
    pc.box('shine', 0, H + 0.06, 0.095, 0.32, 0.18, 0.03, 0xffd88e, 0.15);
    for (let i = -2; i <= 2; i++) pc.box('steel', i * 0.065, H + 0.06, 0.115, 0.008, 0.20, 0.008, 0x222628, 0.15);
    return pc.toParts();
  }

  function buildStreetLamp(h) {
    const H = h || 5.2;
    const pc = new PartCollector();
    // Bolted base flange + fluted tapered pole
    pc.cyl('rust', 0, 0.04, 0, 0.22, 0.24, 0.08, 16, 0x363a3d);
    pc.cyl('rust', 0, H * 0.5, 0, 0.055, 0.11, H, 14, 0x454a4e);
    // Cantilever arm + cobra-head luminaire
    pc.cyl('rust', 0.55, H - 0.12, 0, 0.032, 0.040, 1.25, 10, 0x42474b, 0, 0, -1.32);
    pc.bevelBox('steel', 1.15, H + 0.02, 0, 0.56, 0.14, 0.26, 0.03, 0x3a3f42);
    pc.box('glass', 1.18, H - 0.05, 0, 0.38, 0.04, 0.18, 0xbfd0dc);
    return pc.toParts();
  }

  function buildBeacon() {
    const pc = new PartCollector();
    // Armored field generator base box with louvers
    pc.bevelBox('milPaint', 0, 0.45, 0, 0.72, 0.88, 0.54, 0.025, 0x5c6256);
    for (let i = 0; i < 4; i++) pc.box('steel', 0, 0.24 + i * 0.14, 0.275, 0.50, 0.04, 0.02, 0x2c3032);
    // Lattice radio mast + guy struts
    pc.cyl('rust', 0, 1.35, 0, 0.042, 0.062, 2.55, 14, 0x4e5459);
    for (const s of [-1, 1]) {
      pc.cyl('rust', s * 0.35, 0.48, s * 0.22, 0.018, 0.018, 1.15, 8, 0x3a3e40, s * 0.35, 0, -s * 0.58);
    }
    // 3-element Yagi antenna array
    for (let k = 0; k < 3; k++) {
      pc.cyl('steel', 0, 1.92 + k * 0.22, 0, 0.012, 0.012, 0.78 - k * 0.15, 8, 0x70767a, 0, 0, PI / 2);
    }
    // Caged strobe dome at apex
    pc.addGeo('shine', new T.SphereGeometry(0.115, 14, 10), { x: 0, y: 2.64, z: 0, color: 0xffaa52 });
    pc.addGeo('steel', new T.TorusGeometry(0.135, 0.010, 6, 14), { x: 0, y: 2.64, z: 0, color: 0x303438, rx: PI / 2 });
    return pc.toParts();
  }

  function buildLootCache() {
    const pc = new PartCollector();
    // Stamped-rib steel footlocker
    pc.bevelBox('milPaint', 0, 0.24, 0, 0.72, 0.46, 0.52, 0.018, 0x736946);
    pc.bevelBox('milPaint', 0, 0.48, 0, 0.75, 0.08, 0.55, 0.014, 0x675e3e);
    for (const x of [-0.22, 0.22]) {
      pc.box('steel', x, 0.26, 0, 0.055, 0.52, 0.56, 0xc8a85c); // brass reinforcement straps
    }
    // Center hasp & padlock
    pc.box('steel', 0, 0.41, 0.275, 0.06, 0.11, 0.025, 0x323638);
    pc.bevelBox('steel', 0, 0.34, 0.285, 0.05, 0.06, 0.025, 0.006, 0xc8a85c);
    return pc.toParts();
  }

  function buildCrater(radius) {
    const R = radius || 2.1;
    const pc = new PartCollector();
    // Depressed crater bowl + jagged raised ejecta ring
    const g = new T.RingGeometry(0.05, R * 1.18, 28, 5);
    g.rotateX(-PI / 2);
    const pa = g.attributes.position;
    const rng = makeRng(Math.round(R * 1000) + 77);
    for (let i = 0; i < pa.count; i++) {
      const x = pa.getX(i), z = pa.getZ(i);
      const r = Math.hypot(x, z) / R;
      const ang = Math.atan2(z, x);
      const jag = Math.sin(ang * 7) * 0.06 + Math.cos(ang * 11) * 0.04;
      let y = 0;
      if (r < 0.65) y = -0.26 * (1 - (r / 0.65) ** 2);
      else if (r < 1.0) y = Math.sin(((r - 0.65) / 0.35) * PI) * (0.28 + jag);
      else y = Math.max(0, (1.18 - r) / 0.18) * 0.08;
      pa.setY(i, y + 0.05);
    }
    g.computeVertexNormals();
    pc.addGeo('mud', g, { color: 0x3a322a });
    // Scattered broken earth/concrete rim chunks
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + rng() * 0.3;
      const d = R * (0.88 + rng() * 0.25);
      pc.addGeo('grit', new T.DodecahedronGeometry(0.14 + rng() * 0.14, 1), {
        x: Math.cos(a) * d, y: 0.12, z: Math.sin(a) * d, color: 0x55524e, rx: rng() * 3, ry: rng() * 3,
      });
    }
    return pc.toParts();
  }

  // ==================== 5. INTERIOR FURNITURE ====================

  function buildTable() {
    const pc = new PartCollector();
    pc.bevelBox('wood', 0, 0.74, 0, 1.30, 0.055, 0.76, 0.010, 0x624e3b);
    // Under-table apron frame
    pc.box('wood', 0, 0.68, 0.30, 1.12, 0.08, 0.03, 0x4f3e2e);
    pc.box('wood', 0, 0.68, -0.30, 1.12, 0.08, 0.03, 0x4f3e2e);
    for (const sx of [-0.56, 0.56]) {
      pc.box('wood', sx, 0.68, 0, 0.03, 0.08, 0.58, 0x4f3e2e);
      for (const sz of [-0.30, 0.30]) {
        pc.cyl('wood', sx, 0.36, sz, 0.032, 0.022, 0.72, 10, 0x4a3a2b);
      }
    }
    return pc.toParts();
  }

  function buildChair() {
    const pc = new PartCollector();
    pc.bevelBox('wood', 0, 0.45, 0, 0.44, 0.042, 0.44, 0.008, 0x5a4837);
    for (const sx of [-0.18, 0.18]) {
      for (const sz of [-0.18, 0.18]) {
        pc.cyl('wood', sx, 0.22, sz, 0.020, 0.016, 0.44, 8, 0x48392b);
      }
      pc.cyl('wood', sx, 0.70, -0.19, 0.020, 0.020, 0.52, 8, 0x4e3e30, -0.08);
    }
    for (const sy of [0.64, 0.80, 0.92]) {
      pc.bevelBox('wood', 0, sy, -0.20, 0.38, 0.065, 0.026, 0.005, 0x564434);
    }
    return pc.toParts();
  }

  function buildBookshelf() {
    const pc = new PartCollector();
    // Side walls, back panel, crown molding & 5 shelves
    for (const sx of [-0.56, 0.56]) pc.bevelBox('wood', sx, 0.92, 0, 0.04, 1.84, 0.34, 0.005, 0x4e3e30);
    pc.box('wood', 0, 0.92, -0.16, 1.12, 1.82, 0.02, 0x3d3025);
    pc.bevelBox('wood', 0, 1.86, 0.01, 1.22, 0.06, 0.38, 0.01, 0x594737);
    const bookColors = [0x6c4234, 0x3f544e, 0x7c6f58, 0x484452, 0x5e4a36];
    for (let k = 0; k < 4; k++) {
      const sy = 0.26 + k * 0.42;
      pc.box('wood', 0, sy, 0, 1.10, 0.032, 0.32, 0x5f4d3b);
      for (let b = 0; b < 5; b++) {
        const bx = -0.40 + b * 0.19;
        const bh = 0.20 + ((k + b) % 3) * 0.035;
        pc.bevelBox('dry', bx, sy + 0.02 + bh * 0.5, 0.01, 0.055, bh, 0.21, 0.004, bookColors[(k * 3 + b) % bookColors.length], 0, 0, b === 4 ? -0.18 : 0);
      }
    }
    return pc.toParts();
  }

  function buildSofa() {
    const pc = new PartCollector();
    // Wooden plinth & legs
    pc.box('wood', 0, 0.16, 0, 1.62, 0.14, 0.72, 0x44382e);
    for (const sx of [-0.74, 0.74]) for (const sz of [-0.30, 0.30]) pc.cyl('wood', sx, 0.05, sz, 0.03, 0.025, 0.10, 8, 0x362c24);
    // 3 tufted seat cushions + 3 back cushions + rolled armrests
    for (let i = -1; i <= 1; i++) {
      pc.bevelBox('sandbag', i * 0.48, 0.34, 0.04, 0.46, 0.18, 0.62, 0.035, 0x4c5856);
      pc.bevelBox('sandbag', i * 0.48, 0.66, -0.24, 0.46, 0.44, 0.18, 0.035, 0x434e4d, -0.12);
    }
    for (const sx of [-0.78, 0.78]) {
      pc.bevelBox('sandbag', sx, 0.44, 0, 0.16, 0.42, 0.74, 0.035, 0x3f4948);
      pc.cyl('sandbag', sx, 0.62, 0, 0.09, 0.09, 0.74, 12, 0x475250, PI / 2);
    }
    return pc.toParts();
  }

  function buildCot() {
    const pc = new PartCollector();
    // Tubular steel folding frame & X-legs
    for (const sx of [-0.44, 0.44]) pc.cyl('steel', sx, 0.28, 0, 0.018, 0.018, 1.90, 10, 0x404548, PI / 2);
    for (const sz of [-0.88, 0.88]) pc.cyl('steel', 0, 0.28, sz, 0.018, 0.018, 0.90, 10, 0x404548, 0, 0, PI / 2);
    for (const sz of [-0.72, 0, 0.72]) {
      pc.cyl('steel', 0, 0.14, sz, 0.014, 0.014, 0.88, 8, 0x383c3e, 0, 0, 1.18);
      pc.cyl('steel', 0, 0.14, sz, 0.014, 0.014, 0.88, 8, 0x383c3e, 0, 0, -1.18);
    }
    // Quilted mattress, pillow, folded wool blanket
    pc.bevelBox('sandbag', 0, 0.35, 0, 0.84, 0.12, 1.82, 0.03, 0x9b9282);
    pc.bevelBox('sandbag', 0, 0.44, -0.64, 0.64, 0.11, 0.38, 0.035, 0xc4bbae);
    pc.bevelBox('sandbag', 0, 0.43, 0.34, 0.86, 0.06, 0.94, 0.02, 0x44544c);
    return pc.toParts();
  }

  function buildKitchenCounter() {
    const pc = new PartCollector();
    pc.bevelBox('wood', 0, 0.42, 0, 1.20, 0.84, 0.56, 0.01, 0x584a3c);
    // 2 recessed cabinet doors + pulls
    for (const sx of [-0.28, 0.28]) {
      pc.bevelBox('wood', sx, 0.42, 0.285, 0.50, 0.72, 0.025, 0.006, 0x4c3f33);
      pc.cyl('steel', sx * 0.4, 0.56, 0.31, 0.010, 0.010, 0.12, 8, 0x84888c);
    }
    // Beveled stone countertop + stainless sink basin & curved faucet
    pc.bevelBox('grit', 0, 0.86, 0.01, 1.24, 0.05, 0.60, 0.01, 0x8d9190);
    pc.bevelBox('steel', 0.30, 0.89, 0.01, 0.46, 0.03, 0.42, 0.008, 0x62686c);
    pc.cyl('steel', 0.30, 0.98, -0.18, 0.012, 0.014, 0.18, 10, 0x9aa0a4);
    pc.cyl('steel', 0.30, 1.06, -0.11, 0.010, 0.010, 0.14, 10, 0x9aa0a4, PI / 2);
    return pc.toParts();
  }

  // ==================== 6. NATURE & TERRAIN PROPS ====================

  function buildBoulder(seed, rx, ry, rz) {
    const pc = new PartCollector();
    const g = new T.IcosahedronGeometry(1, 2); // 320 triangles, rich organic rock facets
    const pa = g.attributes.position;
    const s = seed || 17;
    const sx = rx || 1.0, sy = ry || 0.75, sz = rz || 0.92;
    for (let i = 0; i < pa.count; i++) {
      let x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i);
      // Stratified faceted rock displacement
      const n1 = Math.sin(x * 3.1 + s) * Math.cos(y * 2.7 + s * 0.7) * Math.sin(z * 3.5 - s * 0.4);
      const n2 = Math.cos(x * 7.3 - z * 6.1 + s * 1.9) * 0.10;
      const strata = Math.sin(y * 9.0 + x * 2.0) * 0.05;
      const disp = 0.86 + n1 * 0.22 + n2 + strata;
      x *= sx * disp;
      y *= sy * disp;
      z *= sz * disp;
      if (y < -sy * 0.38) y = -sy * 0.38 + (y + sy * 0.38) * 0.2; // flat grounded base
      pa.setXYZ(i, x, y + sy * 0.38, z);
    }
    g.computeVertexNormals();
    pc.addGeo('grit', g, { color: 0x6c706b });
    return pc.toParts();
  }

  function buildFelledLog(len, radius, seed) {
    const L = len || 3.2, R = radius || 0.22;
    const pc = new PartCollector();
    const g = new T.CylinderGeometry(R * 0.84, R * 1.08, L, 16, 10);
    g.rotateZ(PI / 2);
    const pa = g.attributes.position;
    const s = seed || 31;
    for (let i = 0; i < pa.count; i++) {
      let x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i);
      const ang = Math.atan2(z, y);
      const ridge = Math.sin(ang * 7 + x * 2.1 + s) * 0.022 + Math.cos(x * 4.5 + s) * 0.015;
      const bend = Math.sin((x / L) * PI) * 0.06;
      const r = Math.hypot(y, z);
      if (r > 0.01) {
        const nr = r + ridge;
        y = (y / r) * nr + bend;
        z = (z / r) * nr;
      }
      pa.setXYZ(i, x, y + R, z);
    }
    g.computeVertexNormals();
    pc.addGeo('bark', g, { color: 0x524232 });
    // Broken branch stub
    pc.cyl('bark', L * 0.14, R * 1.55, R * 0.35, R * 0.22, R * 0.34, 0.42, 8, 0x4b3b2c, 0.45, 0, -0.55);
    return pc.toParts();
  }

  function buildTree(seed, h) {
    const H = h || 6.5;
    const pc = new PartCollector();
    const rng = makeRng(seed || 505);
    // Flared buttress trunk
    pc.lathe('bark', [[0.001, 0], [0.42, 0], [0.24, 0.6], [0.18, H * 0.45], [0.11, H * 0.85], [0.03, H]], 14, 0, 0, 0, 0x4b3b2d);
    // 5 primary boughs + layered crossed foliage canopy cards
    for (let b = 0; b < 5; b++) {
      const ang = (b / 5) * TAU + rng() * 0.4;
      const by = H * (0.48 + b * 0.09);
      const blen = 1.4 + rng() * 0.9;
      const bx = Math.cos(ang) * blen * 0.45, bz = Math.sin(ang) * blen * 0.45;
      pc.cyl('bark', bx, by + 0.25, bz, 0.035, 0.08, blen, 8, 0x4a3a2c, Math.sin(ang) * 0.85, 0, -Math.cos(ang) * 0.85);
      // Crossed foliage planes at branch tip
      const fx = Math.cos(ang) * blen * 0.85, fz = Math.sin(ang) * blen * 0.85;
      for (let p = 0; p < 3; p++) {
        pc.addGeo('foliage', new T.PlaneGeometry(1.75, 1.45), {
          x: fx, y: by + 0.55, z: fz, ry: ang + p * (PI / 3), rx: 0.25, color: 0x3b4d2f,
        });
      }
    }
    return pc.toParts();
  }

  // ==================== 7. PICKUPS ====================

  function buildMedkit() {
    const pc = new PartCollector();
    pc.bevelBox('milPaint', 0, 0.06, 0, 0.26, 0.11, 0.20, 0.015, 0x4d5a46);
    pc.bevelBox('concrete', 0, 0.12, 0, 0.11, 0.014, 0.036, 0.003, 0xd8322a);
    pc.bevelBox('concrete', 0, 0.12, 0, 0.036, 0.014, 0.11, 0.003, 0xd8322a);
    pc.box('steel', 0, 0.06, 0.105, 0.06, 0.05, 0.016, 0x323638);
    return pc.toParts();
  }

  function buildAmmoBoxPickup() {
    const pc = new PartCollector();
    pc.bevelBox('milPaint', 0, 0.095, 0, 0.30, 0.18, 0.155, 0.010, 0x434d37);
    pc.bevelBox('milPaint', 0, 0.195, 0, 0.315, 0.032, 0.168, 0.006, 0x3b4430);
    pc.box('steel', 0.155, 0.14, 0, 0.02, 0.09, 0.04, 0x2c3032);
    pc.cyl('steel', 0, 0.22, 0, 0.007, 0.007, 0.16, 8, 0x2c3032, 0, 0, PI / 2);
    return pc.toParts();
  }

  // Geometry stats helper for budgeting & validation
  function countPartsStats(parts) {
    let vertices = 0, triangles = 0, drawCalls = 0;
    for (const geo of Object.values(parts)) {
      drawCalls++;
      vertices += geo.attributes.position.count;
      triangles += geo.index ? geo.index.count / 3 : geo.attributes.position.count / 3;
    }
    return { vertices, triangles: Math.round(triangles), drawCalls };
  }

  global.BlackRainModels = {
    PartCollector,
    mergeGeometries,
    InstancedBatcher,
    countPartsStats,
    // Weapons & Ordnance
    buildHeroRifle,
    buildPatrolWeapon,
    buildMountedMg,
    buildStickGrenade,
    buildCombatBlade,
    // Fortifications
    buildSandbag,
    buildJerseyBarrier,
    buildBarricade,
    buildDotEmbrasure,
    buildTrenchTimber,
    // Buildings & Architecture
    buildWindowFrame,
    buildDoorLeaf,
    buildStairFlight,
    buildKiosk,
    // Vehicles & Street Props
    buildWreckCar,
    buildBarrelDrum,
    buildAmmoCrate,
    buildPallet,
    buildWorkLamp,
    buildStreetLamp,
    buildBeacon,
    buildLootCache,
    buildCrater,
    // Furniture
    buildTable,
    buildChair,
    buildBookshelf,
    buildSofa,
    buildCot,
    buildKitchenCounter,
    // Nature
    buildBoulder,
    buildFelledLog,
    buildTree,
    // Pickups
    buildMedkit,
    buildAmmoBoxPickup,
  };
})(typeof window !== 'undefined' ? window : globalThis);
