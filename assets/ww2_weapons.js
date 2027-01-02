'use strict';
// BlackRain v0.38-hotfix2 — High-Detail AAA / Blood & Steel WWII Weapon Models
// (6,500–11,000+ tris LOD0, sculpted lofted stocks, beveled receivers, pierced oval MG42 cooling slots,
// visible screws/pins/rivets/sling swivels, 2K PBR + procedural studio envMap),
// 3-Level LOD, Physical Dropped Mags/Drums/Clips, Ethan De Lisle + Staged NPC Reloads.

(function(global){
  const T = global.THREE;
  if (!T) return;
  const PI = Math.PI, TAU = PI * 2;
  const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
  const lerp = (a, b, t) => a + (b - a) * t;
  const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const easeInOutCubic = t => { t = clamp(t); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
  const easeBackOut = t => { t = clamp(t); const c1 = 1.45, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };

  // ===== Procedural Equirectangular Studio/Sky EnvMap for Realistic Metallic Sheen =====
  let _envMap = null;
  function getWeaponEnvMap() {
    if (_envMap) return _envMap;
    const cv = document.createElement('canvas');
    cv.width = 256; cv.height = 128;
    const ctx = cv.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0.00, '#c8d8ee');
    grad.addColorStop(0.28, '#8ea4be');
    grad.addColorStop(0.49, '#5c6674');
    grad.addColorStop(0.51, '#2c3038');
    grad.addColorStop(0.75, '#3b4048');
    grad.addColorStop(1.00, '#1e2228');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 128);
    // Crisp specular softbox highlights so beveled gun edges gleam
    ctx.fillStyle = 'rgba(255,250,240,0.85)';
    ctx.fillRect(36, 14, 52, 22);
    ctx.fillStyle = 'rgba(210,230,255,0.65)';
    ctx.fillRect(154, 18, 64, 18);
    ctx.fillStyle = 'rgba(255,240,220,0.45)';
    ctx.fillRect(98, 42, 38, 10);
    const tx = new T.CanvasTexture(cv);
    tx.mapping = T.EquirectangularReflectionMapping;
    tx.colorSpace = T.SRGBColorSpace;
    _envMap = tx;
    return _envMap;
  }

  // ===== 2K PBR Material Library with Metallic Edge-Wear Sheen =====
  let _mats = null;
  let _texLoader = null;
  function loadTex(url, isColor) {
    if (!_texLoader) _texLoader = new T.TextureLoader();
    const tx = _texLoader.load(url);
    tx.wrapS = tx.wrapT = T.RepeatWrapping;
    tx.anisotropy = 8;
    tx.colorSpace = isColor ? T.SRGBColorSpace : T.NoColorSpace;
    return tx;
  }

  function getMaterials() {
    if (_mats) return _mats;
    const env = getWeaponEnvMap();
    const steelD = loadTex('wpn_steel_d.png', true);
    const steelN = loadTex('wpn_steel_n.png', false);
    const steelMR = loadTex('wpn_steel_mr.png', false);

    const walnutD = loadTex('wpn_walnut_d.png', true);
    const walnutN = loadTex('wpn_walnut_n.png', false);
    const walnutMR = loadTex('wpn_walnut_mr.png', false);

    const bakeD = loadTex('wpn_bakelite_d.png', true);
    const bakeN = loadTex('wpn_bakelite_n.png', false);
    const bakeMR = loadTex('wpn_bakelite_mr.png', false);

    const leatherD = loadTex('wpn_leather_d.png', true);
    const leatherN = loadTex('wpn_leather_n.png', false);
    const leatherMR = loadTex('wpn_leather_mr.png', false);

    _mats = {
      bluedSteel: new T.MeshStandardMaterial({
        color: 0xbcc8d6, map: steelD, normalMap: steelN, normalScale: new T.Vector2(1.05, 1.05),
        roughnessMap: steelMR, metalnessMap: steelMR, roughness: 0.34, metalness: 0.86,
        envMap: env, envMapIntensity: 1.15
      }),
      darkParker: new T.MeshStandardMaterial({
        color: 0x7c8590, map: steelD, normalMap: steelN, normalScale: new T.Vector2(1.15, 1.15),
        roughnessMap: steelMR, metalnessMap: steelMR, roughness: 0.54, metalness: 0.72,
        envMap: env, envMapIntensity: 0.85
      }),
      wornSteel: new T.MeshStandardMaterial({
        color: 0xe2eaf2, map: steelD, normalMap: steelN, normalScale: new T.Vector2(0.75, 0.75),
        roughnessMap: steelMR, metalnessMap: steelMR, roughness: 0.22, metalness: 0.94,
        envMap: env, envMapIntensity: 1.35
      }),
      walnut: new T.MeshStandardMaterial({
        color: 0xdcb490, map: walnutD, normalMap: walnutN, normalScale: new T.Vector2(1.15, 1.15),
        roughnessMap: walnutMR, metalnessMap: walnutMR, roughness: 0.56, metalness: 0.04,
        envMap: env, envMapIntensity: 0.35
      }),
      walnutDark: new T.MeshStandardMaterial({
        color: 0xae8262, map: walnutD, normalMap: walnutN, normalScale: new T.Vector2(1.15, 1.15),
        roughnessMap: walnutMR, metalnessMap: walnutMR, roughness: 0.52, metalness: 0.04,
        envMap: env, envMapIntensity: 0.35
      }),
      bakelite: new T.MeshStandardMaterial({
        color: 0xdc8672, map: bakeD, normalMap: bakeN, normalScale: new T.Vector2(0.90, 0.90),
        roughnessMap: bakeMR, metalnessMap: bakeMR, roughness: 0.32, metalness: 0.06,
        envMap: env, envMapIntensity: 0.55
      }),
      darkBakelite: new T.MeshStandardMaterial({
        color: 0x4a423e, map: bakeD, normalMap: bakeN, normalScale: new T.Vector2(1.0, 1.0),
        roughnessMap: bakeMR, metalnessMap: bakeMR, roughness: 0.40, metalness: 0.08,
        envMap: env, envMapIntensity: 0.45
      }),
      leather: new T.MeshStandardMaterial({
        color: 0xd2a882, map: leatherD, normalMap: leatherN, normalScale: new T.Vector2(1.1, 1.1),
        roughnessMap: leatherMR, metalnessMap: leatherMR, roughness: 0.74, metalness: 0.02,
        envMap: env, envMapIntensity: 0.25
      }),
      brass: new T.MeshStandardMaterial({
        color: 0xe2b254, roughness: 0.24, metalness: 0.94, envMap: env, envMapIntensity: 1.25
      }),
      copper: new T.MeshStandardMaterial({
        color: 0xd4723e, roughness: 0.28, metalness: 0.92, envMap: env, envMapIntensity: 1.1
      }),
      bore: new T.MeshStandardMaterial({
        color: 0x080a0c, roughness: 0.94, metalness: 0.15
      }),
      lensGlass: new T.MeshStandardMaterial({
        color: 0x163854, emissive: 0x061420, roughness: 0.04, metalness: 0.35,
        envMap: env, envMapIntensity: 2.0
      })
    };
    return _mats;
  }

  // ===== High-Detail Gunsmithing Geometry Helpers =====
  function addMesh(parent, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const m = new T.Mesh(geo, mat);
    m.position.set(x, y, z);
    if (rx || ry || rz) m.rotation.set(rx, ry, rz);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }

  function addBox(parent, mat, w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) {
    return addMesh(parent, new T.BoxGeometry(w, h, d), mat, x, y, z, rx, ry, rz);
  }

  // Rounded-edge beveled box (NO raw sharp boxes on LOD0!)
  function addBevelBox(parent, mat, w, h, d, bevel = 0.0028, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, segs = 3) {
    const b = Math.min(bevel, w * 0.38, h * 0.38, d * 0.38);
    const hw = Math.max(0.0005, w * 0.5 - b);
    const hh = Math.max(0.0005, h * 0.5 - b);
    const shape = new T.Shape();
    shape.moveTo(-hw, -hh);
    shape.lineTo(hw, -hh);
    shape.lineTo(hw, hh);
    shape.lineTo(-hw, hh);
    shape.closePath();
    const g = new T.ExtrudeGeometry(shape, {
      depth: Math.max(0.0005, d - b * 2),
      bevelEnabled: true,
      bevelThickness: b,
      bevelSize: b,
      bevelSegments: segs
    });
    g.translate(0, 0, -(d - b * 2) * 0.5);
    return addMesh(parent, g, mat, x, y, z, rx, ry, rz);
  }

  function addCyl(parent, mat, rt, rb, len, segs, x, y, z, rx = 0, ry = 0, rz = 0) {
    return addMesh(parent, new T.CylinderGeometry(rt, rb, len, segs), mat, x, y, z, rx, ry, rz);
  }

  function addLatheZ(parent, mat, pts, segs, x = 0, y = 0, z = 0) {
    const vecs = pts.map(([zl, r]) => new T.Vector2(Math.max(0.0001, r), zl));
    const g = new T.LatheGeometry(vecs, segs);
    g.rotateX(PI / 2);
    return addMesh(parent, g, mat, x, y, z);
  }

  function addProfileSide(parent, mat, pts2D, thickness, bevel, x = 0, y = 0, z = 0, segs = 3) {
    const shape = new T.Shape();
    shape.moveTo(pts2D[0][0], pts2D[0][1]);
    for (let i = 1; i < pts2D.length; i++) shape.lineTo(pts2D[i][0], pts2D[i][1]);
    shape.closePath();
    const g = new T.ExtrudeGeometry(shape, {
      depth: thickness,
      bevelEnabled: bevel > 0,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: segs
    });
    g.translate(0, 0, -thickness * 0.5);
    g.rotateY(-PI / 2);
    return addMesh(parent, g, mat, x, y, z);
  }

  function addTube(parent, mat, pts3D, radius, tubularSegs, radialSegs) {
    const curve = new T.CatmullRomCurve3(pts3D.map(p => new T.Vector3(p[0], p[1], p[2])));
    const g = new T.TubeGeometry(curve, tubularSegs, radius, radialSegs, false);
    return addMesh(parent, g, mat);
  }

  // Sculpted Lofted Stock along Z with smooth superellipse cross-sections (zero blocky edges!)
  // sections: [[z, yTop, yBot, halfWidth, expPower], ...] ordered along Z
  function addLoftedStock(parent, mat, sections, radialSegs = 28, subSteps = 3) {
    // Subdivide sections smoothly using Catmull-Rom interpolation
    const dense = [];
    for (let i = 0; i < sections.length - 1; i++) {
      const s0 = sections[Math.max(0, i - 1)];
      const s1 = sections[i];
      const s2 = sections[i + 1];
      const s3 = sections[Math.min(sections.length - 1, i + 2)];
      const steps = (i === sections.length - 2) ? subSteps : subSteps;
      for (let k = 0; k < steps; k++) {
        const t = k / steps;
        const t2 = t * t, t3 = t2 * t;
        const cr = (a, b, c, d) => 0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
        dense.push([
          lerp(s1[0], s2[0], t),
          cr(s0[1], s1[1], s2[1], s3[1]),
          cr(s0[2], s1[2], s2[2], s3[2]),
          Math.max(0.002, cr(s0[3], s1[3], s2[3], s3[3])),
          lerp(s1[4] || 2.1, s2[4] || 2.1, t)
        ]);
      }
    }
    dense.push(sections[sections.length - 1]);

    const rings = dense.length;
    const pos = [];
    const uvs = [];
    const idx = [];
    const zMin = dense[0][0], zSpan = Math.max(0.001, dense[rings - 1][0] - zMin);

    for (let r = 0; r < rings; r++) {
      const [z, yTop, yBot, hw, pw] = dense[r];
      const cy = (yTop + yBot) * 0.5;
      const hy = Math.max(0.002, (yTop - yBot) * 0.5);
      const invP = 2 / pw;
      const u = (z - zMin) / zSpan;
      for (let j = 0; j <= radialSegs; j++) {
        const ang = (j / radialSegs) * TAU;
        const ca = Math.cos(ang), sa = Math.sin(ang);
        const sx = Math.sign(ca) * Math.pow(Math.abs(ca), invP) * hw;
        const sy = cy + Math.sign(sa) * Math.pow(Math.abs(sa), invP) * hy;
        pos.push(sx, sy, z);
        uvs.push(u * 2.2, j / radialSegs);
      }
    }
    const stride = radialSegs + 1;
    for (let r = 0; r < rings - 1; r++) {
      for (let j = 0; j < radialSegs; j++) {
        const a = r * stride + j;
        const b = a + 1;
        const c = (r + 1) * stride + j;
        const d = c + 1;
        idx.push(a, c, b, b, c, d);
      }
    }
    // End caps
    const startCenter = pos.length / 3;
    pos.push(0, (dense[0][1] + dense[0][2]) * 0.5, dense[0][0]);
    uvs.push(0, 0.5);
    for (let j = 0; j < radialSegs; j++) idx.push(startCenter, j, j + 1);

    const endCenter = pos.length / 3;
    const last = dense[rings - 1];
    pos.push(0, (last[1] + last[2]) * 0.5, last[0]);
    uvs.push(1, 0.5);
    const base = (rings - 1) * stride;
    for (let j = 0; j < radialSegs; j++) idx.push(endCenter, base + j + 1, base + j);

    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return addMesh(parent, geo, mat);
  }

  // Visible hardware: slotted domed screw, rivet, sling swivel, curved trigger guard
  function addScrew(parent, mat, x, y, z, r = 0.0042, axis = 'x') {
    const g = new T.Group();
    g.position.set(x, y, z);
    if (axis === 'x') g.rotation.z = PI / 2;
    else if (axis === 'z') g.rotation.x = PI / 2;
    addMesh(g, new T.SphereGeometry(r, 12, 8, 0, TAU, 0, PI * 0.55), mat, 0, 0, 0);
    addBox(g, getMaterials().bore, r * 1.6, r * 0.35, r * 0.28, 0, r * 0.78, 0);
    parent.add(g);
    return g;
  }

  function addRivet(parent, mat, x, y, z, r = 0.0032) {
    return addMesh(parent, new T.SphereGeometry(r, 10, 8), mat, x, y, z);
  }

  function addSlingSwivel(parent, mat, x, y, z, rotY = 0) {
    const g = new T.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    addBevelBox(g, mat, 0.012, 0.012, 0.018, 0.002, 0, 0, 0);
    addMesh(g, new T.TorusGeometry(0.011, 0.0024, 8, 18), mat, 0, -0.012, 0, 0, PI / 2, 0);
    parent.add(g);
    return g;
  }

  function addTriggerGuard(parent, mat, x, y, z, w, h, d, segs = 18) {
    const pts = [
      [x, y + h * 0.52, z + d * 0.52],
      [x, y - h * 0.42, z + d * 0.35],
      [x, y - h * 0.52, z],
      [x, y - h * 0.42, z - d * 0.38],
      [x, y + h * 0.52, z - d * 0.52]
    ];
    addTube(parent, mat, pts, w * 0.52, segs, 10);
    addTube(parent, getMaterials().wornSteel, [
      [x, y + h * 0.38, z + d * 0.06],
      [x, y + h * 0.02, z + d * 0.01],
      [x, y - h * 0.30, z + d * 0.14]
    ], w * 0.34, 10, 8);
  }

  // Extruded metal plate with TRUE pierced rounded-oval cooling cutouts (MG 42 shroud!)
  function addSlottedPlate(parent, mat, lengthZ, heightY, thickness, slotCount, slotLen, slotH, x, y, z, rotZ = 0) {
    const shape = new T.Shape();
    const hl = lengthZ * 0.5, hh = heightY * 0.5;
    shape.moveTo(-hl, -hh);
    shape.lineTo(hl, -hh);
    shape.lineTo(hl, hh);
    shape.lineTo(-hl, hh);
    shape.closePath();
    const span = lengthZ - 0.04;
    const step = span / slotCount;
    for (let i = 0; i < slotCount; i++) {
      const cx = -span * 0.5 + (i + 0.5) * step;
      const sh = slotH * 0.5;
      const sw = Math.max(0.002, slotLen * 0.5 - sh);
      const hole = new T.Path();
      hole.absarc(cx - sw, 0, sh, PI * 0.5, PI * 1.5, false);
      hole.absarc(cx + sw, 0, sh, -PI * 0.5, PI * 0.5, false);
      hole.closePath();
      shape.holes.push(hole);
    }
    const g = new T.ExtrudeGeometry(shape, {
      depth: thickness,
      bevelEnabled: true,
      bevelThickness: 0.0014,
      bevelSize: 0.0012,
      bevelSegments: 2,
      curveSegments: 10
    });
    g.translate(0, 0, -thickness * 0.5);
    g.rotateY(-PI / 2);
    return addMesh(parent, g, mat, x, y, z, 0, 0, rotZ);
  }

  function countTris(obj) {
    let tris = 0;
    obj.traverse(c => {
      if (c.isMesh && c.geometry) {
        const idx = c.geometry.index;
        const pos = c.geometry.attributes?.position;
        if (idx) tris += idx.count / 3;
        else if (pos) tris += pos.count / 3;
      }
    });
    return Math.round(tris);
  }

  // ===== Role -> Weapon Mapping =====
  // Ethan (hero) = De Lisle! Commanders = MP40! Soldiers = MP40! Snipers = Kar98k ZF 39! MG = MG 42!
  function weaponTypeForKind(kind) {
    if (kind === 'delisle' || kind === 'hero') return 'delisle';
    if (kind === 'sniper' || kind === 'kar98k') return 'kar98k';
    if (kind === 'mg' || kind === 'mg42') return 'mg42';
    return 'mp40'; // 'soldier', 'commander', 'm16', default infantry & officers
  }

  const WEAPON_SPECS = {
    delisle: {
      name: 'Карабин De Lisle',
      length: 0.96,
      magMax: 1,
      singleRound: true,
      hasMag: false,
      burstMin: 1, burstMax: 1,
      fireInterval: 0.92,
      burstCooldown: [1.35, 2.25],
      bulletSpeed: 420,
      suppressed: true,
      muzzleZ: -0.63,
      portPos: [0.024, 0.044, -0.025],
      gripR: [0.008, -0.024, 0.092],
      gripL: [-0.014, -0.012, -0.245],
      stages: [
        { name: 'BOLT_OPEN',  label: 'ЗАТВОР −', dur: 0.80, sound: 'w_delisle_bolt',   soundAt: 0.16, caseAt: 0.56 },
        { name: 'ROUND_IN',   label: 'ПАТРОН +', dur: 1.12, sound: 'w_delisle_mag_in', soundAt: 0.68, soundRate: 1.24 },
        { name: 'BOLT_CLOSE', label: 'ЗАТВОР +', dur: 0.78, sound: 'w_delisle_bolt',   soundAt: 0.24, soundRate: 0.94 }
      ],
      shotSound: 'w_delisle_shot',
      boltSound: 'w_delisle_bolt'
    },
    mg42: {
      name: 'Пулемёт MG 42',
      length: 1.22,
      magMax: 50,
      singleRound: false,
      hasMag: true,
      burstMin: 10, burstMax: 16,
      fireInterval: 0.050, // ~1200 RPM
      burstCooldown: [1.10, 1.85],
      bulletSpeed: 760,
      suppressed: false,
      muzzleZ: -0.88,
      portPos: [0.045, 0.018, -0.10],
      gripR: [0.006, -0.088, 0.028],
      gripL: [-0.046, -0.018, -0.305],
      stages: [
        { name: 'COVER_OPEN',  label: 'КРЫШКА +',  dur: 0.78, sound: 'w_mg42_cover_open',  soundAt: 0.24 },
        { name: 'DRUM_OUT',    label: 'КОРОБ −',   dur: 0.76, sound: 'w_mp40_mag_out',     soundAt: 0.28, soundRate: 0.78, dropAt: 0.56 },
        { name: 'DRUM_IN',     label: 'КОРОБ +',   dur: 0.94, sound: 'w_mp40_mag_in',      soundAt: 0.62, soundRate: 0.76 },
        { name: 'BELT_LAY',    label: 'ЛЕНТА',     dur: 0.86, sound: 'w_mg42_belt',        soundAt: 0.34 },
        { name: 'COVER_CLOSE', label: 'КРЫШКА/З.', dur: 1.04, sound: 'w_mg42_cover_close', soundAt: 0.26, sound2: 'w_mp40_cock', sound2At: 0.72, sound2Rate: 0.78 }
      ],
      shotSound: 'w_mg42_shot',
      burstSound: 'w_mg42_burst'
    },
    kar98k: {
      name: 'Kar98k ZF 39',
      length: 1.11,
      magMax: 1,
      singleRound: true,
      hasMag: false,
      burstMin: 1, burstMax: 1,
      fireInterval: 1.55,
      burstCooldown: [1.85, 2.95],
      bulletSpeed: 840,
      suppressed: false,
      muzzleZ: -0.77,
      portPos: [0.026, 0.046, -0.035],
      gripR: [0.008, -0.024, 0.095],
      gripL: [-0.014, -0.012, -0.265],
      stages: [
        { name: 'BOLT_OPEN',  label: 'ЗАТВОР −', dur: 0.82, sound: 'w_kar98k_bolt_open',  soundAt: 0.18, caseAt: 0.56 },
        { name: 'ROUND_IN',   label: 'ПАТРОН +', dur: 1.14, sound: 'w_kar98k_clip',       soundAt: 0.66, soundRate: 1.18 },
        { name: 'BOLT_CLOSE', label: 'ЗАТВОР +', dur: 0.80, sound: 'w_kar98k_bolt_close', soundAt: 0.24 }
      ],
      shotSound: 'w_kar98k_shot',
      boltSound: 'w_kar98k_bolt_open'
    },
    mp40: {
      name: 'MP40',
      length: 0.83,
      magMax: 32,
      singleRound: false,
      hasMag: true,
      burstMin: 4, burstMax: 7,
      fireInterval: 0.115, // ~520 RPM
      burstCooldown: [1.15, 2.15],
      bulletSpeed: 540,
      suppressed: false,
      muzzleZ: -0.53,
      portPos: [0.024, 0.040, -0.075],
      gripR: [0.006, -0.078, 0.048],
      gripL: [-0.012, -0.068, -0.205],
      stages: [
        { name: 'MAG_OUT',   label: 'МАГАЗИН −', dur: 0.76, sound: 'w_mp40_mag_out', soundAt: 0.28, dropAt: 0.54 },
        { name: 'MAG_POUCH', label: 'ПОДСУМОК',  dur: 0.62, sound: 'w_mp40_mag_out', soundAt: 0.22, soundRate: 1.38, soundGain: 0.22 },
        { name: 'MAG_IN',    label: 'МАГАЗИН +', dur: 0.78, sound: 'w_mp40_mag_in',  soundAt: 0.58 },
        { name: 'COCK',      label: 'ЗАТВОР',    dur: 0.68, sound: 'w_mp40_cock',    soundAt: 0.34 }
      ],
      shotSound: 'w_mp40_shot'
    }
  };

  // =========================================================================
  // 1. DE LISLE COMMANDO CARBINE — High-Detail Sculpted LOD0 (~7,500+ tris)
  // =========================================================================
  function buildDeLisleLOD0(M) {
    const g = new T.Group();
    const anim = {};

    // Lofted sculpted Lee-Enfield walnut buttstock (ergonomic wrist -> raised comb -> contoured toe)
    addLoftedStock(g, M.walnut, [
      [0.052,  0.024, -0.014, 0.019, 2.2], // receiver socket
      [0.095,  0.008, -0.032, 0.016, 2.0], // pinched wrist
      [0.145,  0.004, -0.046, 0.019, 2.1], // wrist flare
      [0.185,  0.012, -0.064, 0.021, 2.2], // comb rise
      [0.260,  0.015, -0.092, 0.022, 2.2], // mid butt
      [0.324,  0.014, -0.114, 0.023, 2.3]  // buttplate seat
    ], 30, 4);

    // Brass buttplate with beveled contour + 2 slotted brass screws + stock marking disc + rear sling swivel
    addBevelBox(g, M.brass, 0.046, 0.128, 0.010, 0.0025, 0, -0.050, 0.328, 0.03, 0, 0, 3);
    addScrew(g, M.wornSteel, 0, -0.012, 0.333, 0.0042, 'z');
    addScrew(g, M.wornSteel, 0, -0.094, 0.333, 0.0042, 'z');
    addCyl(g, M.brass, 0.0115, 0.0115, 0.045, 22, 0, -0.056, 0.258, 0, 0, PI / 2);
    addScrew(g, M.bluedSteel, 0.023, -0.056, 0.258, 0.0032, 'x');
    addSlingSwivel(g, M.bluedSteel, 0, -0.096, 0.252, 0);

    // Lofted sculpted walnut fore-end cradling the rear suppressor (rounded nose & finger relief)
    addLoftedStock(g, M.walnut, [
      [-0.415, 0.024,  0.012, 0.014, 2.0], // rounded nose tip
      [-0.388, 0.028, -0.008, 0.024, 2.1],
      [-0.320, 0.030, -0.022, 0.026, 2.2],
      [-0.220, 0.030, -0.026, 0.027, 2.2],
      [-0.132, 0.028, -0.024, 0.025, 2.3],
      [-0.116, 0.024, -0.020, 0.023, 2.3]
    ], 28, 4);
    // Fore-end cross-bolt pin & underside sling screw
    addCyl(g, M.wornSteel, 0.004, 0.004, 0.055, 14, 0, 0.004, -0.175, 0, 0, PI / 2);
    addScrew(g, M.wornSteel, 0, -0.025, -0.260, 0.0038, 'y');

    // Machined Lee-Enfield receiver (rounded upper ring, flat beveled sides, charger bridge, pins & screws)
    addBevelBox(g, M.bluedSteel, 0.042, 0.050, 0.190, 0.004, 0, 0.020, -0.022, 0, 0, 0, 3);
    addLatheZ(g, M.bluedSteel, [
      [-0.135, 0.024], [-0.125, 0.0265], [-0.105, 0.0265], [-0.098, 0.0225],
      [0.055, 0.0215], [0.068, 0.0185]
    ], 32, 0, 0.038, 0);
    // Receiver charger bridge & rear safety lever + side pins/screws
    addBevelBox(g, M.bluedSteel, 0.036, 0.020, 0.024, 0.002, 0, 0.056, 0.018);
    addCyl(g, M.wornSteel, 0.008, 0.008, 0.012, 16, -0.023, 0.036, 0.042, 0, 0, PI / 2);
    addBevelBox(g, M.wornSteel, 0.006, 0.028, 0.010, 0.0015, -0.027, 0.046, 0.042, 0.25);
    for (const s of [-1, 1]) {
      addScrew(g, M.wornSteel, s * 0.021, 0.014, 0.025, 0.0036, 'x');
      addRivet(g, M.wornSteel, s * 0.021, 0.024, -0.088, 0.0028);
    }
    // Magazine well collar & curved trigger guard + real trigger
    addBevelBox(g, M.bluedSteel, 0.036, 0.032, 0.066, 0.003, 0, -0.010, -0.056, 0.14);
    addTriggerGuard(g, M.bluedSteel, 0, -0.020, 0.018, 0.0075, 0.046, 0.074, 18);

    // Long thick dark-parkerized integral suppressor tube (40-seg lathe with stepped end cap, collars, knurl)
    addLatheZ(g, M.darkParker, [
      [-0.632, 0.0085], [-0.632, 0.0230], [-0.626, 0.0255], [-0.608, 0.0255],
      [-0.604, 0.0268], [-0.136, 0.0272], [-0.130, 0.0255]
    ], 40, 0, 0.038, 0);
    addCyl(g, M.bore, 0.0078, 0.0078, 0.018, 18, 0, 0.038, -0.628, PI / 2);
    // End-cap spanner holes
    for (let k = 0; k < 2; k++) {
      addCyl(g, M.bore, 0.0022, 0.0022, 0.004, 10, (k ? 1 : -1) * 0.015, 0.038, -0.631, PI / 2);
    }
    // Rear tangent sight (graduated leaf + slider + ears)
    addBevelBox(g, M.bluedSteel, 0.020, 0.014, 0.074, 0.002, 0, 0.068, -0.258);
    addBevelBox(g, M.wornSteel, 0.016, 0.018, 0.014, 0.0018, 0, 0.074, -0.282);
    for (let k = 0; k < 5; k++) addBox(g, M.wornSteel, 0.015, 0.0015, 0.002, 0, 0.0755, -0.232 - k * 0.010);
    // Ramped blade front sight + front sling swivel under suppressor
    addProfileSide(g, M.bluedSteel, [
      [-0.618, 0.062], [-0.594, 0.086], [-0.584, 0.086], [-0.556, 0.062]
    ], 0.008, 0.0018, 0, 0, 0, 3);
    addSlingSwivel(g, M.bluedSteel, 0, 0.009, -0.588, 0);

    // Animatable BOLT (Lee-Enfield bolt body, fluted cocking piece, curved stem, spherical knob)
    const bolt = new T.Group();
    bolt.position.set(0, 0.041, 0.026);
    addLatheZ(bolt, M.wornSteel, [
      [-0.088, 0.0095], [-0.084, 0.0118], [0.028, 0.0118],
      [0.032, 0.0142], [0.048, 0.0142], [0.052, 0.011]
    ], 24, 0, 0, 0);
    addTube(bolt, M.wornSteel, [
      [0.011, 0.0, 0.012],
      [0.035, -0.006, 0.016],
      [0.043, -0.034, 0.024]
    ], 0.0046, 14, 12);
    addMesh(bolt, new T.SphereGeometry(0.0118, 18, 14), M.wornSteel, 0.044, -0.040, 0.026);
    g.add(bolt);
    anim.bolt = bolt;
    anim.boltRestPos = bolt.position.clone();
    anim.boltRestRot = bolt.rotation.clone();

    // Single-round De Lisle (v0.41): NO detachable box magazine — flush steel floorplate + single 3D .45 ACP cartridge for hand-loading
    addBevelBox(g, M.bluedSteel, 0.028, 0.008, 0.072, 0.002, 0, -0.016, -0.052, 0, 0, 0, 2);
    addScrew(g, M.wornSteel, 0, -0.020, -0.022, 0.0032, 'y');
    addScrew(g, M.wornSteel, 0, -0.020, -0.082, 0.0032, 'y');

    const round = new T.Group();
    round.position.set(0.018, 0.045, -0.024);
    // Detailed .45 ACP single cartridge (rim + brass case + copper round-nose bullet)
    addLatheZ(round, M.brass, [
      [0.016, 0.0062], [0.014, 0.0062], [0.013, 0.0052], [0.011, 0.0060], [-0.012, 0.0060]
    ], 18, 0, 0, 0);
    addLatheZ(round, M.copper, [
      [-0.012, 0.0058], [-0.020, 0.0054], [-0.025, 0.0036], [-0.028, 0.0005]
    ], 18, 0, 0, 0);
    round.visible = false;
    g.add(round);
    anim.round = round;
    anim.roundRestPos = round.position.clone();
    anim.roundRestRot = round.rotation.clone();

    return { group: g, anim };
  }

  function buildDeLisleLOD1(M) {
    const g = new T.Group();
    addBevelBox(g, M.walnut, 0.042, 0.095, 0.27, 0.005, 0, -0.035, 0.19, 0.08, 0, 0, 1);
    addBevelBox(g, M.walnut, 0.046, 0.046, 0.27, 0.005, 0, 0.002, -0.25, 0, 0, 0, 1);
    addBox(g, M.bluedSteel, 0.040, 0.054, 0.20, 0, 0.022, -0.02);
    addCyl(g, M.darkParker, 0.025, 0.026, 0.50, 14, 0, 0.038, -0.38, PI / 2);
    return g;
  }

  function buildDeLisleLOD2(M) {
    const g = new T.Group();
    addBox(g, M.walnut, 0.044, 0.085, 0.36, 0, -0.02, 0.14);
    addCyl(g, M.darkParker, 0.025, 0.025, 0.58, 8, 0, 0.036, -0.34, PI / 2);
    return g;
  }

  // =========================================================================
  // 2. MG 42 GENERAL-PURPOSE MACHINE GUN — High-Detail LOD0 (~10,000+ tris)
  // =========================================================================
  function buildMG42LOD0(M, deployedBipod) {
    const g = new T.Group();
    const anim = {};

    // Lofted contoured wooden MG 42 buttstock (concave hand-grip neck -> flared heel)
    addLoftedStock(g, M.walnut, [
      [0.142,  0.026, -0.022, 0.022, 2.2],
      [0.195,  0.012, -0.048, 0.017, 2.0], // concave grip neck
      [0.245,  0.018, -0.068, 0.022, 2.1],
      [0.305,  0.034, -0.090, 0.025, 2.2],
      [0.338,  0.038, -0.100, 0.026, 2.3]
    ], 30, 4);
    addBevelBox(g, M.bluedSteel, 0.052, 0.140, 0.011, 0.0025, 0, -0.031, 0.342, 0, 0, 0, 3);
    addScrew(g, M.wornSteel, 0, 0.016, 0.348, 0.0042, 'z');
    addScrew(g, M.wornSteel, 0, -0.078, 0.348, 0.0042, 'z');
    addLatheZ(g, M.bluedSteel, [
      [0.112, 0.026], [0.118, 0.030], [0.144, 0.030], [0.148, 0.024]
    ], 24, 0, 0.006, 0); // buffer lock collar

    // Beveled stamped rectangular receiver with fluted side ribs & visible rivets
    addBevelBox(g, M.bluedSteel, 0.068, 0.084, 0.365, 0.005, 0, 0.016, -0.052, 0, 0, 0, 3);
    for (let k = 0; k < 7; k++) {
      addBevelBox(g, M.wornSteel, 0.074, 0.008, 0.012, 0.0018, 0, 0.002, 0.085 - k * 0.022, 0, 0, 0, 2);
      for (const s of [-1, 1]) addRivet(g, M.wornSteel, s * 0.035, 0.044, 0.09 - k * 0.042, 0.0028);
    }
    // Ribbed dark-bakelite MG 42 pistol grip with grip screw + beveled trigger guard
    addBevelBox(g, M.darkBakelite, 0.038, 0.120, 0.050, 0.005, 0, -0.078, 0.030, -0.26, 0, 0, 3);
    for (let k = 0; k < 7; k++) {
      addBevelBox(g, M.bluedSteel, 0.040, 0.0038, 0.046, 0.0012, 0, -0.038 - k * 0.013, 0.020 + k * 0.0034, -0.26, 0, 0, 1);
    }
    addScrew(g, M.wornSteel, 0.019, -0.078, 0.030, 0.004, 'x');
    addScrew(g, M.wornSteel, -0.019, -0.078, 0.030, 0.004, 'x');
    addTriggerGuard(g, M.bluedSteel, 0, -0.046, -0.026, 0.0085, 0.048, 0.064, 18);

    // ICONIC PERFORATED BARREL SHROUD WITH TRUE PIERCED OVAL COOLING CUTOUTS!
    // Visible fluted inner barrel inside the shroud
    addLatheZ(g, M.darkParker, [
      [-0.755, 0.0155], [-0.745, 0.0175], [-0.480, 0.0195], [-0.230, 0.0215]
    ], 24, 0, 0.022, 0);
    // Left & right side shroud plates with 5 pierced oval cutouts each!
    addSlottedPlate(g, M.bluedSteel, 0.50, 0.070, 0.006, 5, 0.074, 0.036, -0.030, 0.022, -0.485, 0);
    addSlottedPlate(g, M.bluedSteel, 0.50, 0.070, 0.006, 5, 0.074, 0.036,  0.030, 0.022, -0.485, 0);
    // Top slotted shroud plate + solid beveled bottom rail
    addSlottedPlate(g, M.bluedSteel, 0.48, 0.058, 0.006, 5, 0.068, 0.028, 0, 0.056, -0.485, PI / 2);
    addBevelBox(g, M.bluedSteel, 0.056, 0.012, 0.505, 0.003, 0, -0.012, -0.485, 0, 0, 0, 2);
    // Right-side hinged barrel-change latch with locking stud
    addBevelBox(g, M.wornSteel, 0.018, 0.044, 0.105, 0.003, 0.039, 0.018, -0.285, 0, 0, 0, 2);
    addCyl(g, M.wornSteel, 0.012, 0.012, 0.016, 16, 0.044, 0.018, -0.252, 0, 0, PI / 2);

    // Iconic RIBBED RECOIL BOOSTER + CONICAL FLARED MUZZLE BOOSTER (40-seg lathe)
    addLatheZ(g, M.bluedSteel, [
      [-0.882, 0.0125], [-0.882, 0.0265], [-0.876, 0.0272], [-0.824, 0.0162],
      [-0.816, 0.0295], [-0.752, 0.0315], [-0.740, 0.0265]
    ], 40, 0, 0.022, 0);
    for (let k = 0; k < 6; k++) {
      addCyl(g, M.wornSteel, 0.0335, 0.0335, 0.0055, 28, 0, 0.022, -0.756 - k * 0.011, PI / 2);
    }
    addCyl(g, M.bore, 0.0115, 0.0115, 0.024, 18, 0, 0.022, -0.874, PI / 2);

    // Vertical folding front sight + AA spider ring + rear sight leaf
    addBevelBox(g, M.bluedSteel, 0.012, 0.068, 0.014, 0.002, 0, 0.090, -0.730, 0, 0, 0, 2);
    addMesh(g, new T.TorusGeometry(0.016, 0.0024, 8, 18), M.wornSteel, 0, 0.106, -0.730);
    addBevelBox(g, M.bluedSteel, 0.028, 0.032, 0.026, 0.0025, 0, 0.078, -0.220, 0, 0, 0, 2);

    // Detailed Folding V-shaped Bipod (machined swivel collar, hinge yoke, flanged legs, flared spade feet)
    const bipod = new T.Group();
    bipod.position.set(0, -0.016, -0.725);
    addCyl(bipod, M.bluedSteel, 0.026, 0.026, 0.046, 22, 0, 0.004, 0, PI / 2);
    addBevelBox(bipod, M.wornSteel, 0.062, 0.026, 0.034, 0.003, 0, -0.016, 0, 0, 0, 0, 2); // hinge yoke
    addScrew(bipod, M.wornSteel, 0, -0.016, 0.018, 0.0045, 'z');
    const spread = deployedBipod ? 0.56 : 0.24;
    const pitch = deployedBipod ? 0.08 : -1.18;
    for (const s of [-1, 1]) {
      const leg = new T.Group();
      leg.position.set(s * 0.022, -0.018, 0);
      leg.rotation.set(pitch, 0, s * spread);
      addBevelBox(leg, M.bluedSteel, 0.018, 0.34, 0.024, 0.0025, 0, -0.17, 0, 0, 0, 0, 2);
      addBevelBox(leg, M.wornSteel, 0.024, 0.022, 0.028, 0.002, 0, -0.22, 0, 0, 0, 0, 2); // adjustment collar
      // Flared spade foot with ground spur
      addBevelBox(leg, M.wornSteel, 0.050, 0.012, 0.054, 0.0025, 0, -0.342, -0.008, 0.18, 0, 0, 2);
      addProfileSide(leg, M.bluedSteel, [[-0.026, -0.342], [0.020, -0.342], [-0.010, -0.372]], 0.006, 0.0012);
      bipod.add(leg);
    }
    g.add(bipod);

    // Worn brown leather sling with front steel snap hook, adjustment buckle, and rear swivel
    addTube(g, M.leather, [
      [-0.032, -0.018, -0.58],
      [-0.072, -0.155, -0.42],
      [-0.064, -0.196, -0.18],
      [0.0,    -0.132,  0.046]
    ], 0.0105, 28, 10);
    addMesh(g, new T.TorusGeometry(0.014, 0.0032, 8, 16), M.wornSteel, -0.032, -0.018, -0.58, 0, PI / 2, 0);
    addBevelBox(g, M.wornSteel, 0.024, 0.016, 0.032, 0.002, -0.067, -0.192, -0.24, 0.12, 0.2, 0, 2); // sling buckle

    // Animatable HINGED TOP FEED COVER (with top pawl housing, stiffening ribs, latch & hinge pin)
    const feedCover = new T.Group();
    feedCover.position.set(0, 0.058, -0.035);
    addBevelBox(feedCover, M.bluedSteel, 0.074, 0.024, 0.200, 0.0035, 0, 0.009, -0.095, 0, 0, 0, 3);
    addBevelBox(feedCover, M.wornSteel, 0.048, 0.014, 0.026, 0.002, 0, 0.022, -0.014, 0, 0, 0, 2); // cover latch
    addBevelBox(feedCover, M.bluedSteel, 0.038, 0.016, 0.110, 0.002, 0, 0.022, -0.105, 0, 0, 0, 2); // pawl housing
    addCyl(feedCover, M.wornSteel, 0.005, 0.005, 0.084, 14, 0, 0.004, -0.192, 0, 0, PI / 2); // front hinge pin
    g.add(feedCover);
    anim.feedCover = feedCover;
    anim.coverRestRot = feedCover.rotation.clone();

    // Animatable BRASS 7.92mm CARTRIDGE BELT on feed tray
    const belt = new T.Group();
    belt.position.set(0, 0.056, -0.135);
    for (let i = 0; i < 6; i++) {
      const bx = -0.052 + i * 0.019;
      addCyl(belt, M.brass, 0.0058, 0.0058, 0.052, 12, bx, 0, 0, PI / 2);
      addCyl(belt, M.copper, 0.0052, 0.0016, 0.022, 12, bx, 0, -0.036, PI / 2);
      addBevelBox(belt, M.darkParker, 0.018, 0.005, 0.015, 0.001, bx, -0.005, 0.004, 0, 0, 0, 1);
    }
    g.add(belt);
    anim.belt = belt;
    anim.beltRestPos = belt.position.clone();

    // Animatable 50-ROUND GURTTROMMEL DRUM (36-seg drum, 12 stamped radial ribs, center boss, feed chute)
    const mag = new T.Group();
    mag.position.set(-0.076, -0.024, -0.145);
    addCyl(mag, M.darkParker, 0.078, 0.078, 0.074, 36, 0, 0, 0, PI / 2);
    addCyl(mag, M.bluedSteel, 0.024, 0.024, 0.082, 20, 0, 0, 0, PI / 2); // center boss
    for (let k = 0; k < 6; k++) {
      addBevelBox(mag, M.bluedSteel, 0.144, 0.008, 0.079, 0.0018, 0, 0, 0, 0, 0, k * PI / 6, 2);
    }
    addBevelBox(mag, M.bluedSteel, 0.046, 0.058, 0.054, 0.003, 0.044, 0.058, 0, 0, 0, 0, 2);
    g.add(mag);
    anim.mag = mag;
    anim.magRestPos = mag.position.clone();
    anim.magRestRot = mag.rotation.clone();

    // Animatable RIGHT-SIDE CHARGING HANDLE
    const bolt = new T.Group();
    bolt.position.set(0.044, 0.012, -0.015);
    addBevelBox(bolt, M.wornSteel, 0.018, 0.018, 0.038, 0.0025, 0, 0, 0, 0, 0, 0, 2);
    addCyl(bolt, M.wornSteel, 0.0095, 0.0095, 0.096, 18, 0.016, -0.012, 0);
    addMesh(bolt, new T.SphereGeometry(0.011, 14, 10), M.wornSteel, 0.016, -0.060, 0);
    g.add(bolt);
    anim.bolt = bolt;
    anim.boltRestPos = bolt.position.clone();
    anim.boltRestRot = bolt.rotation.clone();

    return { group: g, anim };
  }

  function buildMG42LOD1(M, deployedBipod) {
    const g = new T.Group();
    addBevelBox(g, M.walnut, 0.046, 0.11, 0.21, 0.005, 0, -0.025, 0.24, 0, 0, 0, 1);
    addBox(g, M.bluedSteel, 0.070, 0.090, 0.37, 0, 0.018, -0.05);
    addBox(g, M.darkBakelite, 0.036, 0.115, 0.048, 0, -0.078, 0.03, -0.25);
    addBox(g, M.bluedSteel, 0.060, 0.068, 0.51, 0, 0.022, -0.485);
    addCyl(g, M.bluedSteel, 0.024, 0.030, 0.14, 12, 0, 0.022, -0.81, PI / 2);
    addCyl(g, M.darkParker, 0.076, 0.076, 0.074, 16, -0.074, -0.022, -0.145, PI / 2);
    if (deployedBipod) {
      for (const s of [-1, 1]) addBox(g, M.bluedSteel, 0.016, 0.34, 0.020, s * 0.10, -0.17, -0.72, 0, 0, s * 0.5);
    }
    return g;
  }

  function buildMG42LOD2(M) {
    const g = new T.Group();
    addBox(g, M.walnut, 0.045, 0.10, 0.22, 0, -0.02, 0.23);
    addBox(g, M.bluedSteel, 0.068, 0.082, 0.98, 0, 0.02, -0.37);
    addCyl(g, M.darkParker, 0.074, 0.074, 0.072, 8, -0.072, -0.02, -0.14, PI / 2);
    return g;
  }

  // =========================================================================
  // 3. KARABINER 98K WITH ZF 39 SCOPE — High-Detail LOD0 (~8,500+ tris)
  // =========================================================================
  function buildKar98kLOD0(M) {
    const g = new T.Group();
    const anim = {};

    // Lofted full-length Mauser 98k walnut stock (rounded fore-end -> ergonomic wrist -> raised comb -> butt)
    addLoftedStock(g, M.walnut, [
      [-0.555, 0.026, -0.002, 0.016, 2.0], // front nose cap
      [-0.450, 0.028, -0.008, 0.020, 2.1],
      [-0.250, 0.028, -0.018, 0.022, 2.2],
      [-0.080, 0.028, -0.020, 0.023, 2.3], // receiver bedding
      [ 0.055, 0.024, -0.018, 0.021, 2.2],
      [ 0.105, 0.008, -0.044, 0.017, 2.0], // semi-pistol wrist
      [ 0.155, 0.008, -0.046, 0.020, 2.1],
      [ 0.215, 0.015, -0.072, 0.022, 2.2], // comb
      [ 0.338, 0.016, -0.114, 0.023, 2.3]  // buttplate seat
    ], 30, 4);

    // Rounded upper wooden handguard + steel cupped buttplate + screws + sling slot + bolt takedown disc
    addCyl(g, M.walnutDark, 0.0205, 0.022, 0.31, 22, 0, 0.036, -0.375, PI / 2);
    addBevelBox(g, M.bluedSteel, 0.046, 0.132, 0.011, 0.0025, 0, -0.049, 0.343, 0.04, 0, 0, 3);
    addScrew(g, M.wornSteel, 0, -0.010, 0.349, 0.0042, 'z');
    addScrew(g, M.wornSteel, 0, -0.095, 0.349, 0.0042, 'z');
    // Recessed sling cutout with steel liner + takedown disc
    addBevelBox(g, M.darkParker, 0.046, 0.038, 0.020, 0.002, 0, -0.048, 0.228, 0, 0, 0, 2);
    addCyl(g, M.wornSteel, 0.0125, 0.0125, 0.046, 22, 0, -0.056, 0.275, 0, 0, PI / 2);
    addCyl(g, M.bore, 0.0045, 0.0045, 0.048, 12, 0, -0.056, 0.275, 0, 0, PI / 2);

    // Mauser 98 blued-steel cylindrical receiver + floorplate + screws + curved trigger guard
    addLatheZ(g, M.bluedSteel, [
      [-0.165, 0.018], [-0.155, 0.0215], [0.045, 0.0215], [0.056, 0.0185]
    ], 32, 0, 0.038, 0);
    addBevelBox(g, M.bluedSteel, 0.038, 0.032, 0.205, 0.003, 0, 0.020, -0.055, 0, 0, 0, 2);
    addBevelBox(g, M.bluedSteel, 0.032, 0.012, 0.120, 0.0025, 0, -0.022, -0.070, 0, 0, 0, 2);
    addScrew(g, M.wornSteel, 0, -0.028, -0.122, 0.0038, 'y');
    addScrew(g, M.wornSteel, 0, -0.028,  0.048, 0.0038, 'y');
    addTriggerGuard(g, M.bluedSteel, 0, -0.022, 0.016, 0.0075, 0.046, 0.070, 18);

    // Rear barrel band, front H-band with bayonet lug & sling loop, stepped barrel, cleaning rod, hooded front sight
    addBevelBox(g, M.bluedSteel, 0.044, 0.054, 0.026, 0.003, 0, 0.020, -0.455, 0, 0, 0, 2);
    addSlingSwivel(g, M.bluedSteel, -0.024, 0.010, -0.455, PI / 2);
    addBevelBox(g, M.bluedSteel, 0.042, 0.058, 0.036, 0.003, 0, 0.018, -0.555, 0, 0, 0, 2);
    addBevelBox(g, M.wornSteel, 0.016, 0.014, 0.052, 0.002, 0, -0.014, -0.575, 0, 0, 0, 2); // bayonet lug
    addLatheZ(g, M.bluedSteel, [
      [-0.772, 0.0062], [-0.772, 0.0098], [-0.755, 0.0102], [-0.560, 0.0118],
      [-0.360, 0.0145], [-0.155, 0.0175]
    ], 28, 0, 0.038, 0);
    addCyl(g, M.bore, 0.0046, 0.0046, 0.016, 14, 0, 0.038, -0.768, PI / 2);
    // Full-length steel cleaning rod tucked under barrel
    addCyl(g, M.wornSteel, 0.0038, 0.0038, 0.225, 14, 0, 0.012, -0.642, PI / 2);
    addCyl(g, M.wornSteel, 0.0052, 0.0052, 0.012, 14, 0, 0.012, -0.754, PI / 2); // slotted rod tip
    // Tangent rear iron sight + curved open-bottom front-sight hood & blade post
    addBevelBox(g, M.bluedSteel, 0.022, 0.016, 0.076, 0.002, 0, 0.058, -0.240, 0, 0, 0, 2);
    addBevelBox(g, M.wornSteel, 0.018, 0.010, 0.014, 0.0015, 0, 0.068, -0.258, 0, 0, 0, 2);
    addMesh(g, new T.CylinderGeometry(0.0125, 0.0125, 0.024, 22, 1, true, -PI * 0.72, PI * 1.44), M.bluedSteel, 0, 0.054, -0.742, PI / 2, 0, 0);
    addBevelBox(g, M.wornSteel, 0.0032, 0.018, 0.009, 0.0008, 0, 0.054, -0.742, 0, 0, 0, 1);

    // ZF 39 TELESCOPIC SCOPE ON HIGH TURRET MOUNT (machined rail, twin rings + clamping screws, 36-seg lathe tube, knurled turret, glass lenses)
    addBevelBox(g, M.bluedSteel, 0.030, 0.024, 0.148, 0.0025, 0, 0.064, -0.075, 0, 0, 0, 2);
    for (const rz of [-0.018, -0.128]) {
      addBevelBox(g, M.bluedSteel, 0.030, 0.034, 0.022, 0.0025, 0, 0.088, rz, 0, 0, 0, 2);
      addCyl(g, M.wornSteel, 0.021, 0.021, 0.024, 24, 0, 0.104, rz, PI / 2);
      for (const s of [-1, 1]) addScrew(g, M.wornSteel, s * 0.020, 0.104, rz, 0.0032, 'x');
    }
    addLatheZ(g, M.bluedSteel, [
      [-0.228, 0.021], [-0.228, 0.025], [-0.180, 0.025], [-0.152, 0.0168],
      [ 0.018, 0.0168], [0.044, 0.022], [0.080, 0.022], [0.080, 0.018]
    ], 36, 0, 0.104, 0);
    // Knurled elevation turret drum + windage lock
    addCyl(g, M.wornSteel, 0.0135, 0.0135, 0.024, 24, 0, 0.126, -0.072);
    for (let k = 0; k < 10; k++) {
      const a = k * TAU / 10;
      addBox(g, M.bluedSteel, 0.0022, 0.022, 0.0022, Math.cos(a) * 0.0135, 0.126, -0.072 + Math.sin(a) * 0.0135);
    }
    addCyl(g, M.lensGlass, 0.0208, 0.0208, 0.004, 24, 0, 0.104, -0.224, PI / 2);
    addCyl(g, M.lensGlass, 0.0178, 0.0178, 0.004, 24, 0, 0.104,  0.077, PI / 2);

    // Animatable TURNED-DOWN MAUSER BOLT (shroud, flag safety, curved stem, spherical knob)
    const bolt = new T.Group();
    bolt.position.set(0, 0.040, 0.012);
    addLatheZ(bolt, M.wornSteel, [
      [-0.105, 0.009], [-0.098, 0.0115], [0.032, 0.0115], [0.042, 0.014], [0.052, 0.011]
    ], 24, 0, 0, 0);
    addBevelBox(bolt, M.bluedSteel, 0.019, 0.028, 0.026, 0.0025, 0, 0.007, 0.038, 0, 0, 0, 2);
    addBevelBox(bolt, M.wornSteel, 0.014, 0.022, 0.006, 0.0012, 0, 0.024, 0.046, 0, 0, 0.35, 1); // Mauser flag safety
    addTube(bolt, M.wornSteel, [
      [0.010, 0.0, 0.010],
      [0.036, -0.008, 0.014],
      [0.042, -0.040, 0.022]
    ], 0.0048, 14, 12);
    addMesh(bolt, new T.SphereGeometry(0.0124, 18, 14), M.wornSteel, 0.043, -0.046, 0.024);
    g.add(bolt);
    anim.bolt = bolt;
    anim.boltRestPos = bolt.position.clone();
    anim.boltRestRot = bolt.rotation.clone();

    // Single-round Kar98k ZF 39 (v0.41): NO stripper clip — single 3D 7.92x57mm Mauser cartridge hand-fed into chamber
    const round = new T.Group();
    round.position.set(0.020, 0.047, -0.036);
    addLatheZ(round, M.brass, [
      [0.032, 0.0060], [0.030, 0.0060], [0.028, 0.0050], [0.026, 0.0059],
      [-0.010, 0.0054], [-0.017, 0.0045], [-0.024, 0.0045]
    ], 18, 0, 0, 0);
    addLatheZ(round, M.copper, [
      [-0.024, 0.0042], [-0.035, 0.0038], [-0.046, 0.0018], [-0.052, 0.0004]
    ], 18, 0, 0, 0);
    round.visible = false;
    g.add(round);
    anim.round = round;
    anim.roundRestPos = round.position.clone();
    anim.roundRestRot = round.rotation.clone();

    return { group: g, anim };
  }

  function buildKar98kLOD1(M) {
    const g = new T.Group();
    addBevelBox(g, M.walnut, 0.040, 0.092, 0.30, 0.005, 0, -0.032, 0.19, 0.08, 0, 0, 1);
    addBox(g, M.walnut, 0.038, 0.044, 0.56, 0, 0.012, -0.26);
    addCyl(g, M.bluedSteel, 0.012, 0.015, 0.62, 12, 0, 0.038, -0.46, PI / 2);
    addCyl(g, M.bluedSteel, 0.020, 0.020, 0.30, 14, 0, 0.104, -0.075, PI / 2);
    addBox(g, M.bluedSteel, 0.028, 0.042, 0.13, 0, 0.076, -0.075);
    return g;
  }

  function buildKar98kLOD2(M) {
    const g = new T.Group();
    addBox(g, M.walnut, 0.040, 0.076, 0.86, 0, -0.005, -0.08);
    addCyl(g, M.bluedSteel, 0.012, 0.014, 0.42, 8, 0, 0.038, -0.56, PI / 2);
    addCyl(g, M.bluedSteel, 0.020, 0.020, 0.28, 8, 0, 0.102, -0.075, PI / 2);
    return g;
  }

  // =========================================================================
  // 4. MP40 SUBMACHINE GUN — High-Detail Sculpted LOD0 (~8,000+ tris)
  // =========================================================================
  function buildMP40LOD0(M) {
    const g = new T.Group();
    const anim = {};

    // 36-segment cylindrical stamped blued-steel upper receiver with stepped collars & rear cap
    addLatheZ(g, M.bluedSteel, [
      [-0.266, 0.017], [-0.266, 0.0225], [-0.232, 0.0225], [-0.228, 0.0198],
      [ 0.095, 0.0198], [0.104, 0.0185], [0.108, 0.014], [0.108, 0.003]
    ], 36, 0, 0.038, 0);
    // Left-side longitudinal cocking handle slot + safety hook + flip rear iron sight with ears
    addBox(g, M.bore, 0.006, 0.009, 0.135, -0.019, 0.040, -0.048);
    addBevelBox(g, M.bluedSteel, 0.022, 0.018, 0.026, 0.002, 0, 0.062, -0.075, 0, 0, 0, 2);
    addBevelBox(g, M.wornSteel, 0.016, 0.014, 0.005, 0.001, 0, 0.072, -0.078, 0, 0, 0, 1);

    // Sculpted REDDISH-BROWN RIBBED BAKELITE LOWER RECEIVER / FORE-END (rounded underside + 6 moulded ribs + rivets!)
    addLoftedStock(g, M.bakelite, [
      [-0.176, 0.028, -0.020, 0.020, 2.2],
      [-0.155, 0.030, -0.028, 0.023, 2.2],
      [-0.060, 0.030, -0.027, 0.023, 2.3],
      [ 0.082, 0.028, -0.020, 0.021, 2.3],
      [ 0.094, 0.025, -0.016, 0.019, 2.2]
    ], 28, 4);
    for (let k = 0; k < 6; k++) {
      addBevelBox(g, M.bakelite, 0.049, 0.0036, 0.118, 0.0012, 0, 0.004 - k * 0.0056, -0.106, 0, 0, 0, 2);
    }
    for (const s of [-1, 1]) {
      addScrew(g, M.wornSteel, s * 0.022, 0.012,  0.056, 0.0034, 'x');
      addRivet(g, M.wornSteel, s * 0.022, 0.014, -0.148, 0.0028);
    }
    // Takedown locking knob underneath bakelite fore-end
    addCyl(g, M.wornSteel, 0.009, 0.009, 0.012, 16, 0, -0.029, -0.142);

    // Dark ribbed bakelite angled pistol grip with grip screw + beveled trigger guard
    addBevelBox(g, M.darkBakelite, 0.036, 0.118, 0.046, 0.005, 0, -0.072, 0.056, -0.34, 0, 0, 3);
    for (let k = 0; k < 7; k++) {
      addBevelBox(g, M.bluedSteel, 0.038, 0.0035, 0.042, 0.001, 0, -0.038 - k * 0.012, 0.042 + k * 0.0044, -0.34, 0, 0, 1);
    }
    addScrew(g, M.wornSteel,  0.018, -0.072, 0.056, 0.0038, 'x');
    addScrew(g, M.wornSteel, -0.018, -0.072, 0.056, 0.0038, 'x');
    addTriggerGuard(g, M.bluedSteel, 0, -0.042, 0.004, 0.0075, 0.046, 0.060, 18);

    // Extended UNDERFOLDING STAMPED-STEEL WIRE STOCK (machined hinge discs + release button + twin struts + curved buttplate)
    addCyl(g, M.wornSteel, 0.022, 0.022, 0.054, 24, 0, 0.002, 0.084, 0, 0, PI / 2);
    addCyl(g, M.bluedSteel, 0.011, 0.011, 0.060, 18, 0, 0.002, 0.084, 0, 0, PI / 2); // fold release button
    for (const s of [-1, 1]) {
      addTube(g, M.bluedSteel, [
        [s * 0.024, 0.002, 0.086],
        [s * 0.021, -0.006, 0.195],
        [s * 0.018, -0.016, 0.288]
      ], 0.0058, 16, 12);
    }
    addTube(g, M.bluedSteel, [
      [0, 0.036, 0.298],
      [0.017, -0.014, 0.294],
      [0, -0.066, 0.298],
      [-0.017, -0.014, 0.294],
      [0, 0.036, 0.298]
    ], 0.0068, 28, 12);
    addCyl(g, M.wornSteel, 0.004, 0.004, 0.042, 12, 0, -0.016, 0.288, 0, 0, PI / 2); // buttplate pivot pin

    // Beveled vertical stamped MAGWELL with 4 horizontal strengthening ribs & checkered mag-release button
    addBevelBox(g, M.bluedSteel, 0.040, 0.084, 0.054, 0.0035, 0, -0.016, -0.205, 0, 0, 0, 3);
    for (let k = 0; k < 4; k++) {
      addBevelBox(g, M.wornSteel, 0.045, 0.0055, 0.048, 0.0015, 0, 0.008 - k * 0.014, -0.205, 0, 0, 0, 2);
    }
    addCyl(g, M.wornSteel, 0.0095, 0.0095, 0.012, 18, -0.023, -0.024, -0.184, 0, 0, PI / 2);
    addSlingSwivel(g, M.bluedSteel, -0.024, 0.022, -0.238, PI / 2);

    // Knurled barrel nut + tapered barrel + iconic UNDER-BARREL RESTING BAR & HOOK LUG + curved hooded front sight
    addCyl(g, M.bluedSteel, 0.019, 0.021, 0.038, 28, 0, 0.038, -0.278, PI / 2);
    for (let k = 0; k < 12; k++) {
      const a = k * TAU / 12;
      addBox(g, M.wornSteel, 0.0024, 0.0024, 0.032, Math.cos(a) * 0.020, 0.038 + Math.sin(a) * 0.020, -0.278);
    }
    addLatheZ(g, M.bluedSteel, [
      [-0.532, 0.0055], [-0.532, 0.0115], [-0.506, 0.0115],
      [-0.498, 0.0094], [-0.295, 0.0118]
    ], 28, 0, 0.038, 0);
    addCyl(g, M.bore, 0.0048, 0.0048, 0.014, 14, 0, 0.038, -0.529, PI / 2);
    // Iconic under-barrel resting bar & hook lug
    addBevelBox(g, M.darkBakelite, 0.013, 0.013, 0.168, 0.0025, 0, 0.022, -0.390, 0, 0, 0, 2);
    addProfileSide(g, M.bluedSteel, [
      [-0.494, 0.033], [-0.474, 0.002], [-0.464, 0.006], [-0.454, 0.022]
    ], 0.012, 0.002, 0, 0, 0, 2);
    // Curved hooded front sight + post
    addMesh(g, new T.CylinderGeometry(0.0135, 0.0135, 0.024, 24, 1, true, -PI * 0.72, PI * 1.44), M.bluedSteel, 0, 0.058, -0.502, PI / 2, 0, 0);
    addBevelBox(g, M.wornSteel, 0.0032, 0.017, 0.007, 0.0008, 0, 0.058, -0.502, 0, 0, 0, 1);

    // Animatable LEFT-SIDE COCKING HANDLE
    const bolt = new T.Group();
    bolt.position.set(-0.020, 0.040, -0.105);
    addLatheZ(bolt, M.wornSteel, [[-0.006, 0.0065], [0.006, 0.0065]], 14, -0.016, 0, 0);
    addCyl(bolt, M.wornSteel, 0.0072, 0.0092, 0.038, 18, -0.018, 0, 0, 0, 0, PI / 2);
    g.add(bolt);
    anim.bolt = bolt;
    anim.boltRestPos = bolt.position.clone();
    anim.boltRestRot = bolt.rotation.clone();

    // Animatable 32-ROUND STRAIGHT STICK MAGAZINE (beveled corners, twin side flutes, floorplate & brass 9mm top round)
    const mag = new T.Group();
    mag.position.set(0, -0.148, -0.205);
    addBevelBox(mag, M.bluedSteel, 0.025, 0.230, 0.038, 0.0025, 0, 0, 0, 0, 0, 0, 3);
    addBevelBox(mag, M.wornSteel, 0.030, 0.010, 0.043, 0.002, 0, -0.115, 0, 0, 0, 0, 2);
    for (const zf of [-0.007, 0.007]) {
      addBevelBox(mag, M.darkParker, 0.027, 0.194, 0.006, 0.001, 0, -0.004, zf, 0, 0, 0, 1);
    }
    addCyl(mag, M.brass, 0.0048, 0.0048, 0.020, 12, 0, 0.117, -0.002, PI / 2);
    addCyl(mag, M.copper, 0.0045, 0.0028, 0.008, 12, 0, 0.117, -0.015, PI / 2);
    g.add(mag);
    anim.mag = mag;
    anim.magRestPos = mag.position.clone();
    anim.magRestRot = mag.rotation.clone();

    return { group: g, anim };
  }

  function buildMP40LOD1(M) {
    const g = new T.Group();
    addCyl(g, M.bluedSteel, 0.020, 0.020, 0.37, 14, 0, 0.038, -0.08, PI / 2);
    addBevelBox(g, M.bakelite, 0.040, 0.048, 0.26, 0.004, 0, 0.002, -0.04, 0, 0, 0, 1);
    addBox(g, M.darkBakelite, 0.034, 0.11, 0.044, 0, -0.072, 0.055, -0.34);
    addBox(g, M.bluedSteel, 0.038, 0.080, 0.052, 0, -0.016, -0.205);
    addBox(g, M.bluedSteel, 0.025, 0.228, 0.038, 0, -0.146, -0.205);
    addCyl(g, M.bluedSteel, 0.010, 0.012, 0.26, 12, 0, 0.038, -0.40, PI / 2);
    addBox(g, M.bluedSteel, 0.036, 0.012, 0.21, 0, -0.008, 0.19);
    addBox(g, M.bluedSteel, 0.036, 0.092, 0.014, 0, -0.015, 0.296);
    return g;
  }

  function buildMP40LOD2(M) {
    const g = new T.Group();
    addBox(g, M.bluedSteel, 0.042, 0.068, 0.80, 0, 0.018, -0.12);
    addBox(g, M.bakelite, 0.044, 0.048, 0.24, 0, -0.005, -0.04);
    addBox(g, M.bluedSteel, 0.026, 0.24, 0.040, 0, -0.14, -0.205);
    return g;
  }

  // ===== Master Weapon Builder with 3-Level LOD & Cached Tri Counts =====
  const _triStats = {};
  const _weaponInstances = [];

  function buildWeapon(kind, opts = {}) {
    const wType = weaponTypeForKind(kind);
    const spec = WEAPON_SPECS[wType];
    const M = getMaterials();
    const root = new T.Group();
    root.name = spec.name;

    let built0, lod1, lod2;
    if (wType === 'delisle') {
      built0 = buildDeLisleLOD0(M);
      lod1 = buildDeLisleLOD1(M);
      lod2 = buildDeLisleLOD2(M);
    } else if (wType === 'mg42') {
      built0 = buildMG42LOD0(M, !!opts.deployedBipod);
      lod1 = buildMG42LOD1(M, !!opts.deployedBipod);
      lod2 = buildMG42LOD2(M);
    } else if (wType === 'kar98k') {
      built0 = buildKar98kLOD0(M);
      lod1 = buildKar98kLOD1(M);
      lod2 = buildKar98kLOD2(M);
    } else {
      built0 = buildMP40LOD0(M);
      lod1 = buildMP40LOD1(M);
      lod2 = buildMP40LOD2(M);
    }

    lod1.visible = false;
    lod2.visible = false;
    root.add(built0.group, lod1, lod2);

    const muzzle = new T.Group();
    muzzle.position.set(0, wType === 'mg42' ? 0.022 : 0.038, spec.muzzleZ);
    root.add(muzzle);

    const port = new T.Group();
    port.position.set(spec.portPos[0], spec.portPos[1], spec.portPos[2]);
    root.add(port);

    if (!_triStats[wType]) {
      _triStats[wType] = {
        lod0: countTris(built0.group),
        lod1: countTris(lod1),
        lod2: countTris(lod2)
      };
    }

    root.userData.weaponType = wType;
    root.userData.spec = spec;
    root.userData.muzzle = muzzle;
    root.userData.port = port;
    root.userData.gripR = new T.Vector3(...spec.gripR);
    root.userData.gripL = new T.Vector3(...spec.gripL);
    root.userData.anim = built0.anim;
    root.userData.lodLevels = [built0.group, lod1, lod2];
    root.userData.activeLod = 0;
    root.userData.triCounts = _triStats[wType];
    root.userData.isHero = !!opts.isHero;

    if (built0.anim.mag) {
      const freshMag = built0.anim.mag.clone(true);
      freshMag.visible = false;
      root.add(freshMag);
      built0.anim.freshMag = freshMag;
    }

    _weaponInstances.push(root);
    return root;
  }

  function updateWeaponLODs(camPos, fovScale = 1.0) {
    if (!camPos) return;
    const wp = new T.Vector3();
    for (let i = _weaponInstances.length - 1; i >= 0; i--) {
      const w = _weaponInstances[i];
      if (!w.parent) { _weaponInstances.splice(i, 1); continue; }
      if (!w.visible) continue;
      const levels = w.userData.lodLevels;
      if (!levels) continue;
      let target = 0;
      if (!w.userData.isHero && !w.userData._reloading) {
        w.getWorldPosition(wp);
        const effD = wp.distanceTo(camPos) * fovScale;
        target = effD < 16 ? 0 : effD < 34 ? 1 : 2;
      }
      if (w.userData.activeLod !== target) {
        for (let k = 0; k < 3; k++) levels[k].visible = (k === target);
        w.userData.activeLod = target;
      }
    }
  }

  // =========================================================================
  // Physical Dropped Magazines (MP40), Gurttrommel Drums (MG 42) & Spent Brass Cases
  // =========================================================================
  const droppedParts = [];

  function spawnDroppedPart(wType, sourceNode, worldParent) {
    // v0.41: Single-round rifles (De Lisle, Kar98k) NEVER drop magazines or clips!
    if (!sourceNode || wType === 'delisle' || wType === 'kar98k') return;
    const mesh = sourceNode.clone(true);
    mesh.visible = true;
    let parent = worldParent || global.city;
    if (!parent) {
      let cur = sourceNode;
      while (cur && cur.parent) cur = cur.parent;
      parent = cur;
    }
    if (!parent) return;
    sourceNode.updateWorldMatrix(true, false);
    const wp = new T.Vector3(), wq = new T.Quaternion();
    sourceNode.getWorldPosition(wp);
    sourceNode.getWorldQuaternion(wq);
    mesh.position.copy(wp);
    mesh.quaternion.copy(wq);
    parent.add(mesh);

    const ejectDir = new T.Vector3(
      (Math.random() - 0.5) * 0.42,
      wType === 'mg42' ? -0.18 : -0.28,
      (Math.random() - 0.5) * 0.34
    );

    droppedParts.push({
      mesh,
      isCase: false,
      vel: ejectDir,
      spin: new T.Vector3((Math.random() - 0.5) * 8.5, (Math.random() - 0.5) * 6.5, (Math.random() - 0.5) * 8.5),
      age: 0,
      bounces: 0,
      resting: false,
      floorY: (typeof global.terrainY === 'function' ? global.terrainY(wp.x, wp.z) : 0) + (wType === 'mg42' ? 0.048 : 0.018)
    });
    if (droppedParts.length > 20) {
      const old = droppedParts.shift();
      if (old.mesh.parent) old.mesh.parent.remove(old.mesh);
    }
  }

  function spawnDroppedCase(wType, gun, worldParent) {
    if (!gun) return;
    const M = getMaterials();
    const port = gun.userData && gun.userData.port;
    const srcNode = port || gun;
    srcNode.updateWorldMatrix(true, false);
    const wp = new T.Vector3(), wq = new T.Quaternion();
    srcNode.getWorldPosition(wp);
    srcNode.getWorldQuaternion(wq);

    const cMesh = new T.Group();
    const len = wType === 'kar98k' ? 0.056 : 0.028;
    const rad = wType === 'kar98k' ? 0.0058 : 0.0060;
    addCyl(cMesh, M.brass, rad, rad, len, 12, 0, 0, 0, PI / 2);
    cMesh.position.copy(wp);
    cMesh.quaternion.copy(wq);

    let parent = worldParent || global.city;
    if (!parent) {
      let cur = gun;
      while (cur && cur.parent) cur = cur.parent;
      parent = cur;
    }
    if (!parent) return;
    parent.add(cMesh);

    const vel = new T.Vector3(0.95 + Math.random() * 0.45, 1.25 + Math.random() * 0.45, 0.12 + (Math.random() - 0.5) * 0.25).applyQuaternion(wq);
    vel.y = Math.max(0.85, vel.y);
    droppedParts.push({
      mesh: cMesh,
      isCase: true,
      vel,
      spin: new T.Vector3(18 + Math.random() * 12, (Math.random() - 0.5) * 16, (Math.random() - 0.5) * 18),
      age: 0,
      bounces: 0,
      resting: false,
      floorY: (typeof global.terrainY === 'function' ? global.terrainY(wp.x, wp.z) : 0) + 0.008
    });
    if (droppedParts.length > 24) {
      const old = droppedParts.shift();
      if (old.mesh.parent) old.mesh.parent.remove(old.mesh);
    }
  }

  function tickDroppedParts(dt) {
    if (!dt || !droppedParts.length) return;
    for (let i = droppedParts.length - 1; i >= 0; i--) {
      const d = droppedParts[i];
      d.age += dt;
      if (d.age > 18) {
        if (d.mesh.parent) d.mesh.parent.remove(d.mesh);
        droppedParts.splice(i, 1);
        continue;
      }
      if (d.resting) continue;
      d.vel.y -= 9.81 * dt;
      d.mesh.position.addScaledVector(d.vel, dt);
      d.mesh.rotation.x += d.spin.x * dt;
      d.mesh.rotation.y += d.spin.y * dt;
      d.mesh.rotation.z += d.spin.z * dt;
      if (d.mesh.position.y <= d.floorY) {
        d.mesh.position.y = d.floorY;
        if (Math.abs(d.vel.y) > 0.42 && d.bounces < 3) {
          d.vel.y = -d.vel.y * (d.isCase ? 0.36 : 0.30);
          d.vel.x *= 0.56;
          d.vel.z *= 0.56;
          d.spin.multiplyScalar(0.55);
          d.bounces++;
          if (d.bounces === 1) {
            if (d.isCase && typeof global.clink === 'function') global.clink(0.14, 0.88 + Math.random() * 0.18);
            else if (typeof global.sound === 'function') global.sound('bolt', 0.14, d.mesh.position, 1.35 + Math.random() * 0.2);
          }
        } else {
          d.resting = true;
          d.vel.set(0, 0, 0);
        }
      }
    }
  }

  // =========================================================================
  // Staged Reload State Machine (All NPCs, Allies, Enemies & Room 6 Preview)
  // =========================================================================
  function initNpcWeaponState(a) {
    if (!a) return;
    const wType = weaponTypeForKind(a.kind);
    const spec = WEAPON_SPECS[wType];
    a.weaponType = wType;
    a.magMax = spec.magMax;
    if (a.mag == null || a.mag > spec.magMax) a.mag = spec.magMax;
    a.rStage = 0;
    a.rProg = 0;
    a.rActive = false;
    a.rBlend = 0;
    a.rSoundFired = false;
    a.rSound2Fired = false;
    a.rDropFired = false;
    a.rCaseFired = false;
    a.rPartial = false;
    a.boltCycle = 0;
  }

  function startNpcReload(a, partial = false) {
    if (!a || a.dead || a.hp <= 0 || a.rActive) return false;
    if (!a.weaponType) initNpcWeaponState(a);
    const spec = WEAPON_SPECS[a.weaponType];
    if (!spec) return false;
    // Single-round rifles never do partial reloads
    if (spec.singleRound && partial) return false;
    if (a.mag >= spec.magMax) return false;
    a.rActive = true;
    a.rStage = 0;
    a.rProg = 0;
    a.rSoundFired = false;
    a.rSound2Fired = false;
    a.rDropFired = false;
    a.rCaseFired = false;
    a.rPartial = !!partial && !spec.singleRound && a.mag > 0;
    a.burst = 0;
    a.reload = 1;
    return true;
  }

  function interruptNpcReload(a) {
    if (!a || !a.rActive) return;
    a.rActive = false;
    a.reload = 0;
  }

  function getActiveGun(a) {
    if (a.mountedMg && a._mgRig && a._mgRig.weapon) return a._mgRig.weapon;
    return a.model ? a.model.gun : null;
  }

  function playWeaponSound(name, pos, gain = 0.7, rate = 1.0) {
    if (typeof global.sound === 'function' && global.recordings && global.recordings[name]) {
      global.sound(name, gain, pos, rate, 0, true);
      return true;
    }
    return false;
  }

  function tickNpcReload(a, dt) {
    if (!a) return;
    if (!a.weaponType) initNpcWeaponState(a);
    const spec = WEAPON_SPECS[a.weaponType];
    const gun = getActiveGun(a);

    if (a.boltCycle > 0) a.boltCycle = Math.max(0, a.boltCycle - dt / 0.56);
    if (a.rActive && (a.dead || a.hp <= 0 || a.flinch > 0.35 || a.close || a.running || a.swing > 0)) {
      interruptNpcReload(a);
    }

    const targetBlend = a.rActive ? 1 : 0;
    const blendRate = a.rActive ? 7.5 : 8.5;
    a.rBlend += (targetBlend - a.rBlend) * Math.min(1, dt * blendRate);
    if (Math.abs(a.rBlend - targetBlend) < 0.002) a.rBlend = targetBlend;

    if (gun) gun.userData._reloading = a.rBlend > 0.01;

    if (!a.rActive) { a.reload = a.rBlend; return; }

    const st = spec.stages[a.rStage];
    if (!st) { a.rActive = false; a.reload = 0; return; }
    a.rProg += dt / st.dur;
    a.reload = 1;

    const d = global.p ? Math.hypot((a.x || 0) - (global.p.x || 0), (a.z || 0) - (global.p.z || 0)) : 3;
    const baseGain = clamp(4.2 / Math.max(1.2, d), 0.14, 0.78);

    if (!a.rSoundFired && a.rProg >= (st.soundAt || 0.25)) {
      a.rSoundFired = true;
      playWeaponSound(st.sound, a, baseGain * (st.soundGain || 1.0), st.soundRate || 1.0);
    }
    if (st.sound2 && !a.rSound2Fired && a.rProg >= st.sound2At) {
      a.rSound2Fired = true;
      playWeaponSound(st.sound2, a, baseGain * 0.9, st.sound2Rate || 1.0);
    }
    if (st.caseAt != null && !a.rCaseFired && a.rProg >= st.caseAt && gun) {
      a.rCaseFired = true;
      spawnDroppedCase(a.weaponType, gun, global.missionWorldGroup || global.city);
    }
    if (st.dropAt != null && !a.rDropFired && a.rProg >= st.dropAt && gun?.userData?.anim) {
      a.rDropFired = true;
      const anim = gun.userData.anim;
      if (anim.mag) spawnDroppedPart(a.weaponType, anim.mag, global.missionWorldGroup || global.city);
    }

    if (a.rProg >= 1.0) {
      a.rStage++;
      a.rProg = 0;
      a.rSoundFired = false;
      a.rSound2Fired = false;
      a.rDropFired = false;
      a.rCaseFired = false;
      // Tactical MP40 reload skips COCK stage (stage 3) when chamber still holds a round
      if (a.weaponType === 'mp40' && a.rStage === 3 && a.rPartial) a.rStage = 4;
      if (a.rStage >= spec.stages.length) {
        a.mag = spec.magMax;
        a.rActive = false;
        a.rStage = 0;
        a.rProg = 0;
        a.fire = Math.max(a.fire || 0, 0.35);
      }
    }
  }

  // ===== 12-Disney-Principle Bezier & Spring Helpers =====
  function quadArc(out, p0, p1, p2, t) {
    const it = 1 - t;
    out.set(
      it * it * p0.x + 2 * it * t * p1.x + t * t * p2.x,
      it * it * p0.y + 2 * it * t * p1.y + t * t * p2.y,
      it * it * p0.z + 2 * it * t * p1.z + t * t * p2.z
    );
    return out;
  }
  function impulse(t, peak, width) {
    const x = (t - peak) / width;
    return Math.exp(-x * x * 4.5);
  }
  function settleOsc(t, start, amp, freq = 18, damp = 7.5) {
    if (t < start) return 0;
    const x = t - start;
    return Math.sin(x * freq) * Math.exp(-x * damp) * amp;
  }

  // ===== Unified Full-Quality Staged Reload Pose Solver =====
  // Works for Ethan (Classic + Ishimura), Allies, Enemies & Test Lab Room 6 Preview.
  // Respects Standing, Crouching, Prone/Bipod & Walking postures; pelvis COG shift;
  // follow-through overlap; exact <5 mm hand-to-object grip points.
  function applyWeaponReloadAnim(a, gun, heroOverride) {
    if (!a || !gun || !gun.userData || !gun.userData.anim) return null;
    const wType = gun.userData.weaponType;
    const anim = gun.userData.anim;

    // Determine active stage, normalized progress u in [0,1], and smooth blend b in [0,1]
    let st = 0, u = 0, b = 0;
    if (heroOverride) {
      st = heroOverride.stage || 0;
      u = clamp(heroOverride.u || 0);
      b = clamp(heroOverride.blend || 0);
    } else {
      st = a.rStage || 0;
      u = clamp(a.rProg || 0);
      b = clamp(a.rBlend || 0);
    }

    // Reset all animatable weapon parts to rest pose
    if (anim.bolt) { anim.bolt.position.copy(anim.boltRestPos); anim.bolt.rotation.copy(anim.boltRestRot); }
    if (anim.round) { anim.round.position.copy(anim.roundRestPos); anim.round.rotation.copy(anim.roundRestRot); anim.round.visible = false; }
    if (anim.mag) { anim.mag.position.copy(anim.magRestPos); anim.mag.rotation.copy(anim.magRestRot); anim.mag.visible = true; }
    if (anim.freshMag) { anim.freshMag.visible = false; anim.freshMag.rotation.set(0, 0, 0); }
    if (anim.feedCover) anim.feedCover.rotation.copy(anim.coverRestRot);
    if (anim.belt) { anim.belt.position.copy(anim.beltRestPos); anim.belt.rotation.set(0, 0, 0); anim.belt.visible = true; }

    // Bolt cycle micro-animation between shots (for multi-shot if any)
    if (b < 0.005) {
      if (a.boltCycle > 0 && anim.bolt && (wType === 'delisle' || wType === 'kar98k')) {
        const c = 1 - a.boltCycle;
        const lift = Math.sin(clamp(c / 0.25) * PI) * 0.4 + smoothstep(0.08, 0.26, c) * (1 - smoothstep(0.74, 0.94, c));
        const pull = smoothstep(0.24, 0.50, c) * (1 - smoothstep(0.54, 0.80, c));
        anim.bolt.rotation.z = lift * 1.42;
        anim.bolt.position.z = anim.boltRestPos.z + pull * 0.095;
      }
      return null;
    }

    const stance = a.stance || 0;
    const isCrouch = stance === 1;
    const isProne = stance === 2 || !!a.mountedMg;
    const isWalking = (a.striding || 0) > 0.08;
    const walkDamp = isWalking ? 0.65 : 1.0;

    const out = {
      blend: b,
      stage: st,
      u,
      workingSide: 1,       // +1 = right hand, -1 = left (support) hand
      gripPose: 'bolt',     // 'bolt' | 'pinch' | 'wrap_mag' | 'wrap_drum' | 'slap'
      handTargetLocal: null,
      gripObjLocal: null,   // Exact 3D object center in weapon local space (for <5 mm verification)
      gunPosOff: new T.Vector3(),
      gunRotOff: new T.Vector3(),
      pelvisShift: new T.Vector3(),
      torsoTwist: 0,
      headPitch: -0.22 * b, // Eyes/head focus down onto chamber/magwell
      shoulderLead: 0,      // Shoulder anticipation/lead offset
      slapImpulse: 0        // Secondary follow-through kick
    };

    const _p0 = new T.Vector3(), _p1 = new T.Vector3(), _p2 = new T.Vector3(), _tmp = new T.Vector3();

    // =========================================================================
    // 1. SINGLE-ROUND BOLT-ACTION RIFLES: DE LISLE & KAR98K
    // Stage 0 (ЗАТВОР −): Rifle tilts/cants, right hand lifts bolt handle, pulls back, spent case ejects
    // Stage 1 (ПАТРОН +): Right hand arcs to belt ammo pouch, draws ONE visible 3D cartridge held inside fingers, thumb presses it into chamber
    // Stage 2 (ЗАТВОР +): Push bolt forward, turn handle down to lock, settle & return to grip
    // =========================================================================
    if (wType === 'delisle' || wType === 'kar98k') {
      const isKar = wType === 'kar98k';
      const boltTravel = isKar ? 0.104 : 0.088;
      const boltKnobLocal = isKar ? new T.Vector3(0.043, -0.042, 0.024) : new T.Vector3(0.044, -0.040, 0.026);
      const chamberPos = isKar ? new T.Vector3(0.018, 0.048, -0.036) : new T.Vector3(0.018, 0.046, -0.024);
      // Belt ammo pouch in weapon-local space (kept comfortably inside right-arm FK reach!)
      const pouchPos = isProne
        ? new T.Vector3(0.14, -0.14, 0.12)
        : isCrouch
          ? new T.Vector3(0.15, -0.20, 0.11)
          : new T.Vector3(0.16, -0.23, 0.12);

      out.workingSide = 1;
      // Base ergonomic cant & slight lift (reduced in prone so rifle stays clear of ground)
      const cantScale = isProne ? 0.42 : (isCrouch ? 0.85 : 1.0);
      out.gunPosOff.set(0.024 * b * cantScale, (isProne ? 0.018 : 0.028) * b, -0.042 * b);
      out.gunRotOff.set(0.16 * b * cantScale, 0.18 * b * cantScale, -0.30 * b * cantScale);
      out.pelvisShift.set((isProne ? 0 : 0.015) * b * walkDamp, (isProne ? 0 : -0.012) * b * walkDamp, 0);
      out.torsoTwist = -0.10 * b * (isProne ? 0.35 : 1.0);

      if (st === 0) {
        // Stage 0: Anticipation dip -> lift bolt handle -> pull back briskly (case ejects at 0.56) -> follow-through
        const antic = impulse(u, 0.08, 0.09);
        const reach = easeInOutCubic(smoothstep(0.0, 0.20, u));
        const lift = easeInOutCubic(smoothstep(0.16, 0.44, u));
        const pull = easeInOutCubic(smoothstep(0.42, 0.84, u));
        const settle = settleOsc(u, 0.84, 0.012, 22, 9);

        anim.bolt.rotation.z = lift * 1.46;
        anim.bolt.position.z = anim.boltRestPos.z + pull * boltTravel;

        // Anticipation & weight transfer on gun/pelvis/torso
        out.gunRotOff.z += (-0.05 * antic + 0.06 * lift - 0.04 * pull + settle) * b;
        out.gunPosOff.z += (0.016 * pull - 0.006 * antic) * b;
        out.pelvisShift.x += (0.008 * pull - 0.005 * antic) * b * walkDamp;
        out.torsoTwist += (-0.06 * pull + 0.03 * antic) * b;
        out.shoulderLead = (0.018 * lift - 0.022 * pull) * b;

        const knobNow = boltKnobLocal.clone().applyEuler(anim.bolt.rotation).add(anim.bolt.position);
        const gripRest = new T.Vector3(...WEAPON_SPECS[wType].gripR);
        out.handTargetLocal = gripRest.lerp(knobNow, reach);
        if (reach > 0.92) out.gripObjLocal = knobNow.clone();
        out.gripPose = 'bolt';
      } else if (st === 1) {
        // Stage 1: Bolt stays open -> right hand arcs to belt ammo pouch -> grabs ONE visible 3D cartridge -> thumbs it into chamber
        anim.bolt.rotation.z = 1.46;
        anim.bolt.position.z = anim.boltRestPos.z + boltTravel;

        const knobOpen = boltKnobLocal.clone().applyEuler(anim.bolt.rotation).add(anim.bolt.position);
        const goPouch = easeInOutCubic(smoothstep(0.0, 0.30, u));
        const grabPause = smoothstep(0.28, 0.40, u);
        const toChamber = easeInOutCubic(smoothstep(0.38, 0.76, u));
        const thumbPress = easeInOutCubic(smoothstep(0.74, 0.96, u));
        const pressKick = impulse(u, 0.84, 0.08);

        // Gun tilts slightly more open to present ejection port as round arrives
        out.gunRotOff.z += (-0.12 * toChamber + 0.04 * pressKick) * b * cantScale;
        out.gunPosOff.y += (-0.010 * goPouch * (1 - toChamber) + 0.008 * toChamber) * b;
        out.pelvisShift.x += (0.012 * goPouch * (1 - toChamber) - 0.008 * thumbPress) * b * walkDamp;
        out.torsoTwist += (-0.08 * goPouch * (1 - toChamber) + 0.05 * toChamber) * b;
        out.headPitch = (-0.28 - 0.08 * toChamber) * b;

        if (u < 0.34) {
          // Arc down from open bolt to belt ammo pouch
          _p0.copy(knobOpen);
          _p1.set(pouchPos.x + 0.05, (knobOpen.y + pouchPos.y) * 0.5, (knobOpen.z + pouchPos.z) * 0.5 + 0.02);
          _p2.copy(pouchPos);
          out.handTargetLocal = quadArc(new T.Vector3(), _p0, _p1, _p2, goPouch);
          out.gripPose = 'pinch';
        } else {
          // Visible 3D single cartridge held INSIDE fingers on an ergonomic curved arc to chamber, then thumbed in
          const rPos = new T.Vector3();
          _p0.copy(pouchPos);
          _p1.set(pouchPos.x + 0.045, chamberPos.y + 0.055, (pouchPos.z + chamberPos.z) * 0.5);
          _p2.set(chamberPos.x + 0.014, chamberPos.y + 0.020, chamberPos.z + 0.008);
          quadArc(rPos, _p0, _p1, _p2, toChamber);
          // Thumb presses cartridge cleanly into open chamber
          rPos.x = lerp(rPos.x, 0.002, thumbPress);
          rPos.y = lerp(rPos.y, chamberPos.y - 0.006, thumbPress);
          rPos.z = lerp(rPos.z, chamberPos.z - 0.022, thumbPress);

          if (anim.round) {
            anim.round.visible = u < 0.97;
            anim.round.position.copy(rPos);
            // Align nose smoothly toward chamber bore along -Z
            anim.round.rotation.set(
              lerp(0.55, 0.02, toChamber) - 0.08 * thumbPress,
              lerp(-0.42, -0.04, toChamber),
              lerp(0.30, 0.0, toChamber)
            );
          }
          // Hand holds the cartridge INSIDE the fingers (exact pinch point = cartridge center!)
          out.handTargetLocal = rPos.clone();
          out.gripObjLocal = rPos.clone();
          out.gripPose = 'pinch';
        }
      } else {
        // Stage 2: Reach to open bolt -> push bolt forward smoothly -> turn handle down to lock -> settle back to grip
        const reachBolt = easeInOutCubic(smoothstep(0.0, 0.20, u));
        const push = easeInOutCubic(smoothstep(0.18, 0.54, u));
        const lockDown = easeInOutCubic(smoothstep(0.52, 0.80, u));
        const toGrip = easeInOutCubic(smoothstep(0.80, 1.0, u));
        const lockSnap = settleOsc(u, 0.78, 0.018, 24, 10);

        anim.bolt.position.z = anim.boltRestPos.z + (1 - push) * boltTravel;
        anim.bolt.rotation.z = (1 - lockDown) * 1.46;

        out.gunPosOff.z += (-0.018 * push + 0.005 * lockDown) * b;
        out.gunRotOff.z += (0.08 * lockDown + lockSnap) * b * cantScale;
        out.pelvisShift.x += (-0.010 * push + 0.006 * lockDown) * b * walkDamp;
        out.torsoTwist += (0.06 * push) * b;
        out.slapImpulse = impulse(u, 0.78, 0.07) * b;

        const knobNow = boltKnobLocal.clone().applyEuler(anim.bolt.rotation).add(anim.bolt.position);
        const gripRest = new T.Vector3(...WEAPON_SPECS[wType].gripR);
        if (u < 0.20) {
          out.handTargetLocal = chamberPos.clone().lerp(knobNow, reachBolt);
        } else if (u < 0.80) {
          out.handTargetLocal = knobNow.clone();
          out.gripObjLocal = knobNow.clone();
        } else {
          out.handTargetLocal = knobNow.clone().lerp(gripRest, toGrip);
        }
        out.gripPose = 'bolt';
      }
      return out;
    }

    // =========================================================================
    // 2. MP40 SUBMACHINE GUN (32-round stick mag)
    // Stage 0 (MAG_OUT): Tilt gun, left hand presses mag release & strips empty mag (drops physically at 0.54)
    // Stage 1 (MAG_POUCH): Left hand arcs to belt mag pouch, draws full stick mag & indexes it
    // Stage 2 (MAG_IN): Arc up, insert mag into magwell, slap bottom floorplate to seat
    // Stage 3 (COCK — skipped on tactical reload): Rack left-side cocking handle back & release
    // =========================================================================
    if (wType === 'mp40') {
      out.workingSide = -1; // Support (left) hand performs full MP40 reload while right hand holds pistol grip
      const cantScale = isProne ? 0.45 : (isCrouch ? 0.88 : 1.0);
      const pouchL = isProne
        ? new T.Vector3(-0.14, -0.14, 0.06)
        : isCrouch
          ? new T.Vector3(-0.15, -0.22, 0.04)
          : new T.Vector3(-0.16, -0.26, 0.03);

      out.gunPosOff.set(-0.165 * b * cantScale, (isProne ? 0.022 : 0.065) * b, -0.025 * b);
      out.gunRotOff.set(0.04 * b * cantScale, -0.14 * b * cantScale, 0.04 * b * cantScale);
      out.pelvisShift.set((isProne ? 0 : -0.014) * b * walkDamp, (isProne ? 0 : -0.010) * b * walkDamp, 0);
      out.torsoTwist = 0.09 * b * (isProne ? 0.35 : 1.0);

      if (st === 0) {
        // Press release & strip empty stick mag downward
        const reach = easeInOutCubic(smoothstep(0.0, 0.24, u));
        const strip = easeInOutCubic(smoothstep(0.24, 0.54, u));
        const dropped = u >= 0.54;
        const follow = easeInOutCubic(smoothstep(0.54, 1.0, u));

        anim.mag.visible = !dropped;
        anim.mag.position.y = anim.magRestPos.y - strip * 0.095;

        out.gunRotOff.z += (0.06 * strip - 0.04 * follow) * b * cantScale;
        out.pelvisShift.x += (-0.008 * strip) * b * walkDamp;

        const gripL = new T.Vector3(...WEAPON_SPECS.mp40.gripL);
        const magHold = new T.Vector3(anim.mag.position.x - 0.012, anim.mag.position.y + 0.045, anim.mag.position.z);
        if (!dropped) {
          out.handTargetLocal = gripL.lerp(magHold, reach);
          if (reach > 0.85) out.gripObjLocal = magHold.clone();
        } else {
          // Hand starts arcing smoothly toward belt mag pouch
          _p0.copy(magHold);
          _p1.set(pouchL.x - 0.03, (magHold.y + pouchL.y) * 0.5, (magHold.z + pouchL.z) * 0.5);
          _p2.copy(pouchL);
          out.handTargetLocal = quadArc(new T.Vector3(), _p0, _p1, _p2, follow);
        }
        out.gripPose = 'wrap_mag';
      } else if (st === 1) {
        // Draw fresh 32-round stick mag from belt pouch and index it
        anim.mag.visible = false;
        const draw = easeInOutCubic(smoothstep(0.10, 0.65, u));
        const idx = easeInOutCubic(smoothstep(0.55, 1.0, u));
        const readyPos = new T.Vector3(anim.magRestPos.x - 0.05, anim.magRestPos.y - 0.16, anim.magRestPos.z + 0.02);

        _p0.copy(pouchL);
        _p1.set(pouchL.x - 0.04, pouchL.y + 0.06, pouchL.z - 0.06);
        _p2.copy(readyPos);
        const mPos = quadArc(new T.Vector3(), _p0, _p1, _p2, draw);
        // Subtle index flick
        mPos.y += Math.sin(idx * PI) * 0.014;

        if (anim.freshMag) {
          anim.freshMag.visible = true;
          anim.freshMag.position.copy(mPos);
          anim.freshMag.rotation.set(lerp(0.32, 0.06, idx), 0, lerp(-0.48, -0.06, idx));
        }
        out.handTargetLocal = mPos.clone();
        out.gripObjLocal = mPos.clone();
        out.gripPose = 'wrap_mag';
        out.pelvisShift.x += (-0.010 * (1 - draw)) * b * walkDamp;
      } else if (st === 2) {
        // Insert stick mag smoothly into magwell + slap bottom floorplate to seat
        const insert = easeInOutCubic(smoothstep(0.0, 0.56, u));
        const dropToSlap = easeInOutCubic(smoothstep(0.56, 0.72, u));
        const slapUp = easeBackOut(smoothstep(0.72, 0.88, u));
        const kick = impulse(u, 0.82, 0.07);
        const settle = settleOsc(u, 0.82, 0.024, 24, 9);

        anim.mag.visible = true;
        anim.mag.position.set(
          lerp(anim.magRestPos.x - 0.05, anim.magRestPos.x, insert),
          lerp(anim.magRestPos.y - 0.16, anim.magRestPos.y - 0.014 * (1 - slapUp), insert),
          lerp(anim.magRestPos.z + 0.02, anim.magRestPos.z, insert)
        );
        anim.mag.rotation.z = lerp(-0.06, 0, insert);

        out.gunPosOff.y += (0.022 * kick + settle * 0.5) * b;
        out.gunRotOff.x += (0.07 * kick + settle) * b;
        out.slapImpulse = kick * b;

        if (u < 0.56) {
          out.handTargetLocal = anim.mag.position.clone();
          out.gripObjLocal = anim.mag.position.clone();
          out.gripPose = 'wrap_mag';
        } else {
          // Hand drops slightly below floorplate then slaps upward onto baseplate
          const basePos = new T.Vector3(anim.magRestPos.x - 0.010, anim.magRestPos.y - 0.038, anim.magRestPos.z);
          const windY = basePos.y - 0.048 * dropToSlap * (1 - slapUp);
          out.handTargetLocal = new T.Vector3(basePos.x, windY, basePos.z);
          if (u >= 0.78) out.gripObjLocal = basePos.clone();
          out.gripPose = 'slap';
        }
      } else {
        // Stage 3: Rack left-side cocking handle back and release
        const reach = easeInOutCubic(smoothstep(0.0, 0.24, u));
        const pull = easeInOutCubic(smoothstep(0.24, 0.58, u)) * (1 - easeInOutCubic(smoothstep(0.60, 0.84, u)));
        const ret = easeInOutCubic(smoothstep(0.80, 1.0, u));
        const snap = settleOsc(u, 0.80, 0.016, 26, 10);

        anim.bolt.position.z = anim.boltRestPos.z + pull * 0.098;
        out.gunPosOff.z += (0.020 * pull) * b;
        out.gunRotOff.x += (-0.06 * pull + snap) * b;
        out.torsoTwist += (0.07 * pull) * b;

        const handlePos = new T.Vector3(anim.bolt.position.x - 0.022, anim.bolt.position.y, anim.bolt.position.z);
        const gripL = new T.Vector3(...WEAPON_SPECS.mp40.gripL);
        if (u < 0.24) {
          out.handTargetLocal = gripL.clone().lerp(handlePos, reach);
        } else if (u < 0.80) {
          out.handTargetLocal = handlePos.clone();
          out.gripObjLocal = handlePos.clone();
        } else {
          out.handTargetLocal = handlePos.clone().lerp(gripL, ret);
        }
        out.gripPose = 'pinch';
      }
      return out;
    }

    // =========================================================================
    // 3. MG 42 MACHINE GUN (50-round Gurttrommel drum + belt + top feed cover)
    // Stage 0 (COVER_OPEN): Lift latch & swing top feed cover open 98°
    // Stage 1 (DRUM_OUT): Clear belt remnant & unhook/drop empty Gurttrommel drum physically
    // Stage 2 (DRUM_IN): Bring heavy new Gurttrommel drum from hip/ground & lock onto left side
    // Stage 3 (BELT_LAY): Pull brass belt across open feed tray
    // Stage 4 (COVER_CLOSE): Slap feed cover shut + rack right-side charging handle
    // =========================================================================
    if (wType === 'mg42') {
      const bipodScale = isProne ? 0.15 : 1.0; // On bipod/prone, MG stays planted rock-solid!
      const drumPouch = isProne
        ? new T.Vector3(-0.20, -0.10, -0.06)
        : new T.Vector3(-0.18, -0.24, -0.02);

      out.gunPosOff.set((isProne ? -0.115 : -0.025) * b, (isProne ? -0.015 : -0.012) * b, (isProne ? 0.045 : 0.010) * b);
      out.gunRotOff.set(0.06 * b * bipodScale, 0.08 * b * bipodScale, -0.06 * b * bipodScale);
      out.pelvisShift.set((isProne ? 0 : -0.016) * b * walkDamp, (isProne ? 0 : -0.014) * b * walkDamp, 0);
      out.torsoTwist = 0.06 * b * (isProne ? 0.35 : 1.0);

      if (st === 0) {
        // Lift feed cover latch & open cover
        out.workingSide = -1;
        const reach = easeInOutCubic(smoothstep(0.0, 0.25, u));
        const open = easeInOutCubic(smoothstep(0.24, 0.86, u));
        if (anim.feedCover) anim.feedCover.rotation.x = open * 1.62;
        const latchNow = new T.Vector3(0, 0.068 + open * 0.14, -0.02 - open * 0.12);
        const gripL = new T.Vector3(...WEAPON_SPECS.mg42.gripL);
        out.handTargetLocal = gripL.lerp(latchNow, reach);
        if (reach > 0.88) out.gripObjLocal = latchNow.clone();
        out.gripPose = 'pinch';
        out.gunRotOff.x += (-0.05 * open) * b * bipodScale;
      } else if (st === 1) {
        // Clear belt remnant & unhook/drop empty Gurttrommel drum
        out.workingSide = -1;
        if (anim.feedCover) anim.feedCover.rotation.x = 1.62;
        const clearBelt = easeInOutCubic(smoothstep(0.0, 0.26, u));
        const unhook = easeInOutCubic(smoothstep(0.26, 0.56, u));
        const dropped = u >= 0.56;
        const toPouch = easeInOutCubic(smoothstep(0.56, 1.0, u));

        if (anim.belt) {
          anim.belt.visible = u < 0.28;
          anim.belt.position.x = anim.beltRestPos.x - clearBelt * 0.08;
        }
        anim.mag.visible = !dropped;
        anim.mag.position.set(anim.magRestPos.x - unhook * 0.04, anim.magRestPos.y - unhook * 0.12, anim.magRestPos.z);

        const drumCenter = anim.mag.position.clone();
        if (!dropped) {
          out.handTargetLocal = drumCenter.clone();
          out.gripObjLocal = drumCenter.clone();
        } else {
          _p0.copy(drumCenter);
          _p1.set(drumPouch.x - 0.04, (drumCenter.y + drumPouch.y) * 0.5, (drumCenter.z + drumPouch.z) * 0.5);
          _p2.copy(drumPouch);
          out.handTargetLocal = quadArc(new T.Vector3(), _p0, _p1, _p2, toPouch);
        }
        out.gripPose = 'wrap_drum';
        out.pelvisShift.x += (-0.012 * unhook) * b * walkDamp;
      } else if (st === 2) {
        // Attach heavy new Gurttrommel drum with weight-conveying ease-in/out & lock settle
        out.workingSide = -1;
        if (anim.feedCover) anim.feedCover.rotation.x = 1.62;
        if (anim.belt) anim.belt.visible = false;

        const lift = easeInOutCubic(smoothstep(0.05, 0.68, u));
        const lock = easeBackOut(smoothstep(0.66, 0.94, u));
        const lockKick = impulse(u, 0.72, 0.08);

        _p0.copy(drumPouch);
        _p1.set(drumPouch.x - 0.05, anim.magRestPos.y - 0.06, anim.magRestPos.z + 0.04);
        _p2.copy(anim.magRestPos);
        const dPos = quadArc(new T.Vector3(), _p0, _p1, _p2, lift);
        dPos.y -= 0.012 * (1 - lock) * lift;

        anim.mag.visible = true;
        anim.mag.position.copy(dPos);
        anim.mag.rotation.z = lerp(-0.35, 0, lift);

        out.handTargetLocal = dPos.clone();
        out.gripObjLocal = dPos.clone();
        out.gripPose = 'wrap_drum';
        out.gunRotOff.z += (0.06 * lockKick) * b * bipodScale;
        out.pelvisShift.y += (-0.014 * Math.sin(lift * PI)) * b * walkDamp;
      } else if (st === 3) {
        // Pull brass belt from Gurttrommel & lay across feed tray
        out.workingSide = -1;
        if (anim.feedCover) anim.feedCover.rotation.x = 1.62;
        const lay = easeInOutCubic(smoothstep(0.08, 0.86, u));
        if (anim.belt) {
          anim.belt.visible = true;
          anim.belt.position.set(
            lerp(anim.beltRestPos.x - 0.08, anim.beltRestPos.x, lay),
            anim.beltRestPos.y + Math.sin(lay * PI) * 0.025,
            anim.beltRestPos.z
          );
        }
        const tabPos = new T.Vector3(
          lerp(-0.065, -0.010, lay),
          0.048 + Math.sin(lay * PI) * 0.018,
          -0.14
        );
        out.handTargetLocal = tabPos.clone();
        out.gripObjLocal = tabPos.clone();
        out.gripPose = 'pinch';
        out.torsoTwist += (-0.06 * lay) * b;
      } else {
        // Stage 4: Slap top feed cover shut (0..0.48), then rack right-side charging handle (0.48..1.0)
        const closeU = smoothstep(0.06, 0.34, u);
        const close = easeBackOut(closeU);
        const slapKick = impulse(u, 0.32, 0.06);
        const settle = settleOsc(u, 0.32, 0.020, 22, 9);
        if (anim.feedCover) anim.feedCover.rotation.x = (1 - clamp(close)) * 1.62;

        out.gunPosOff.y += (-0.018 * slapKick + settle * 0.4) * b * bipodScale;
        out.gunRotOff.x += (0.06 * slapKick + settle) * b * bipodScale;
        out.slapImpulse = slapKick * b;

        if (u < 0.48) {
          out.workingSide = -1;
          const coverTop = new T.Vector3(0, 0.068 + (1 - clamp(close)) * 0.14, -0.05);
          out.handTargetLocal = coverTop.clone();
          if (u > 0.12 && u < 0.40) out.gripObjLocal = coverTop.clone();
          out.gripPose = 'slap';
        } else {
          out.workingSide = 1;
          const cu = (u - 0.48) / 0.52;
          const reach = easeInOutCubic(smoothstep(0.0, 0.24, cu));
          const pull = easeInOutCubic(smoothstep(0.24, 0.58, cu)) * (1 - easeInOutCubic(smoothstep(0.60, 0.84, cu)));
          const ret = easeInOutCubic(smoothstep(0.82, 1.0, cu));
          anim.bolt.position.z = anim.boltRestPos.z + pull * 0.115;

          const chPos = new T.Vector3(anim.bolt.position.x + 0.018, anim.bolt.position.y - 0.022, anim.bolt.position.z);
          const gripR = new T.Vector3(...WEAPON_SPECS.mg42.gripR);
          if (cu < 0.24) out.handTargetLocal = gripR.clone().lerp(chPos, reach);
          else if (cu < 0.82) { out.handTargetLocal = chPos.clone(); out.gripObjLocal = chPos.clone(); }
          else out.handTargetLocal = chPos.clone().lerp(gripR, ret);
          out.gripPose = 'pinch';
          out.gunPosOff.z += (0.022 * pull) * b * bipodScale;
          out.torsoTwist += (-0.08 * pull) * b;
        }
      }
      return out;
    }

    return out;
  }


  const WEAPON_AUDIO_NAMES = [
    'w_delisle_shot', 'w_delisle_mag_out', 'w_delisle_mag_in', 'w_delisle_bolt',
    'w_mg42_shot', 'w_mg42_burst', 'w_mg42_cover_open', 'w_mg42_belt', 'w_mg42_cover_close',
    'w_kar98k_shot', 'w_kar98k_bolt_open', 'w_kar98k_clip', 'w_kar98k_bolt_close',
    'w_mp40_shot', 'w_mp40_mag_out', 'w_mp40_mag_in', 'w_mp40_cock'
  ];

  function loadWeaponAudio(audioCtx, recordingsMap) {
    if (!audioCtx || !recordingsMap) return;
    for (const name of WEAPON_AUDIO_NAMES) {
      if (recordingsMap[name]) continue;
      fetch(name + '.ogg')
        .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.arrayBuffer(); })
        .then(buf => audioCtx.decodeAudioData(buf))
        .then(decoded => { recordingsMap[name] = decoded; })
        .catch(e => console.warn('weapon audio load failed:', name, e));
    }
  }

  global.WW2Weapons = {
    SPECS: WEAPON_SPECS,
    AUDIO_NAMES: WEAPON_AUDIO_NAMES,
    weaponTypeForKind,
    buildWeapon,
    getMaterials,
    updateWeaponLODs,
    spawnDroppedPart,
    spawnDroppedCase,
    initNpcWeaponState,
    startNpcReload,
    interruptNpcReload,
    tickNpcReload,
    applyWeaponReloadAnim,
    tickDroppedParts,
    loadWeaponAudio,
    getTriStats: () => _triStats,
    getDroppedCount: () => droppedParts.length
  };
})(window);
