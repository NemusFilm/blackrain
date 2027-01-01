'use strict';
// BlackRain v0.38 — Realistic WWII Weapon Models (2K PBR), 3-Level LOD,
// Physical Dropped Magazines/Clips/Drums, and Staged NPC Reload Animations.
// Ethan's player rifle & staged reload in ammo.js remain untouched.

(function(global){
  const T = global.THREE;
  if (!T) return;
  const PI = Math.PI, TAU = PI * 2;
  const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
  const lerp = (a, b, t) => a + (b - a) * t;
  const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const easeOutCubic = t => { const u = 1 - clamp(t); return 1 - u * u * u; };
  const easeInOutCubic = t => { t = clamp(t); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
  const easeBackOut = t => { t = clamp(t); const c1 = 1.45, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };

  // ===== 2K PBR Material Library =====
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
        color: 0xcbd5e2, map: steelD, normalMap: steelN, normalScale: new T.Vector2(0.85, 0.85),
        roughnessMap: steelMR, metalnessMap: steelMR, roughness: 0.36, metalness: 0.66
      }),
      darkParker: new T.MeshStandardMaterial({
        color: 0x8e98a4, map: steelD, normalMap: steelN, normalScale: new T.Vector2(0.95, 0.95),
        roughnessMap: steelMR, metalnessMap: steelMR, roughness: 0.54, metalness: 0.58
      }),
      wornSteel: new T.MeshStandardMaterial({
        color: 0xe6eef6, map: steelD, normalMap: steelN, normalScale: new T.Vector2(0.65, 0.65),
        roughnessMap: steelMR, metalnessMap: steelMR, roughness: 0.24, metalness: 0.74
      }),
      walnut: new T.MeshStandardMaterial({
        color: 0xdcb898, map: walnutD, normalMap: walnutN, normalScale: new T.Vector2(1.0, 1.0),
        roughnessMap: walnutMR, metalnessMap: walnutMR, roughness: 0.62, metalness: 0.04
      }),
      walnutDark: new T.MeshStandardMaterial({
        color: 0xae886a, map: walnutD, normalMap: walnutN, normalScale: new T.Vector2(1.0, 1.0),
        roughnessMap: walnutMR, metalnessMap: walnutMR, roughness: 0.58, metalness: 0.04
      }),
      bakelite: new T.MeshStandardMaterial({
        color: 0xd88c7a, map: bakeD, normalMap: bakeN, normalScale: new T.Vector2(0.75, 0.75),
        roughnessMap: bakeMR, metalnessMap: bakeMR, roughness: 0.36, metalness: 0.06
      }),
      darkBakelite: new T.MeshStandardMaterial({
        color: 0x453e3a, map: bakeD, normalMap: bakeN, normalScale: new T.Vector2(0.85, 0.85),
        roughnessMap: bakeMR, metalnessMap: bakeMR, roughness: 0.44, metalness: 0.08
      }),
      leather: new T.MeshStandardMaterial({
        color: 0xcfa884, map: leatherD, normalMap: leatherN, normalScale: new T.Vector2(0.95, 0.95),
        roughnessMap: leatherMR, metalnessMap: leatherMR, roughness: 0.78, metalness: 0.02
      }),
      brass: new T.MeshStandardMaterial({
        color: 0xdba84c, roughness: 0.26, metalness: 0.95
      }),
      copper: new T.MeshStandardMaterial({
        color: 0xc96b3b, roughness: 0.30, metalness: 0.92
      }),
      bore: new T.MeshStandardMaterial({
        color: 0x090b0d, roughness: 0.92, metalness: 0.2
      }),
      lensGlass: new T.MeshStandardMaterial({
        color: 0x102638, emissive: 0x05101a, roughness: 0.06, metalness: 0.25
      })
    };
    return _mats;
  }

  // ===== Geometry Helpers =====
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

  function addCyl(parent, mat, rt, rb, len, segs, x, y, z, rx = 0, ry = 0, rz = 0) {
    return addMesh(parent, new T.CylinderGeometry(rt, rb, len, segs), mat, x, y, z, rx, ry, rz);
  }

  function addLatheZ(parent, mat, pts, segs, x = 0, y = 0, z = 0) {
    // pts: [[zLocal, radius], ...] -> revolved around Z axis
    const vecs = pts.map(([zl, r]) => new T.Vector2(Math.max(0.0001, r), zl));
    const g = new T.LatheGeometry(vecs, segs);
    g.rotateX(PI / 2);
    return addMesh(parent, g, mat, x, y, z);
  }

  function addProfileSide(parent, mat, pts2D, thickness, bevel, x = 0, y = 0, z = 0) {
    // pts2D: [[zCoord, yCoord], ...] in side view (Z horizontal, Y vertical), extruded along X
    const shape = new T.Shape();
    shape.moveTo(pts2D[0][0], pts2D[0][1]);
    for (let i = 1; i < pts2D.length; i++) shape.lineTo(pts2D[i][0], pts2D[i][1]);
    shape.closePath();
    const g = new T.ExtrudeGeometry(shape, {
      depth: thickness,
      bevelEnabled: bevel > 0,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: bevel > 0 ? 3 : 1
    });
    // Currently shape X = Z, shape Y = Y, extrude Z = X -> rotate so X is thickness centered at 0, Z is length
    g.translate(0, 0, -thickness * 0.5);
    g.rotateY(-PI / 2);
    return addMesh(parent, g, mat, x, y, z);
  }

  function addTube(parent, mat, pts3D, radius, tubularSegs, radialSegs) {
    const curve = new T.CatmullRomCurve3(pts3D.map(p => new T.Vector3(p[0], p[1], p[2])));
    const g = new T.TubeGeometry(curve, tubularSegs, radius, radialSegs, false);
    return addMesh(parent, g, mat);
  }

  function addTriggerGuard(parent, mat, x, y, z, w, h, d, segs = 12) {
    const pts = [
      [x, y + h * 0.5, z + d * 0.5],
      [x, y - h * 0.45, z + d * 0.32],
      [x, y - h * 0.5, z],
      [x, y - h * 0.42, z - d * 0.36],
      [x, y + h * 0.5, z - d * 0.5]
    ];
    addTube(parent, mat, pts, w * 0.5, segs, 6);
    // Curved trigger
    addTube(parent, mat, [
      [x, y + h * 0.36, z + d * 0.08],
      [x, y + h * 0.02, z + d * 0.02],
      [x, y - h * 0.28, z + d * 0.14]
    ], w * 0.34, 6, 5);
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
  function weaponTypeForKind(kind) {
    if (kind === 'sniper' || kind === 'kar98k') return 'kar98k';
    if (kind === 'mg' || kind === 'mg42') return 'mg42';
    if (kind === 'commander' || kind === 'delisle' || kind === 'commando') return 'delisle';
    return 'mp40'; // 'soldier', 'm16', default patrol infantry
  }

  const WEAPON_SPECS = {
    delisle: {
      name: 'Карабин De Lisle',
      length: 0.96,
      magMax: 7,
      burstMin: 1, burstMax: 1,
      fireInterval: 0.92,
      burstCooldown: [1.35, 2.25],
      bulletSpeed: 420, // subsonic .45 ACP
      suppressed: true,
      muzzleZ: -0.63,
      portPos: [0.024, 0.044, -0.025],
      gripR: [0.008, -0.026, 0.092],
      gripL: [-0.014, -0.018, -0.235],
      stages: [
        { name: 'MAG_OUT', dur: 0.78, sound: 'w_delisle_mag_out', soundAt: 0.36, dropAt: 0.62 },
        { name: 'MAG_IN',  dur: 0.96, sound: 'w_delisle_mag_in',  soundAt: 0.68 },
        { name: 'BOLT',    dur: 0.80, sound: 'w_delisle_bolt',    soundAt: 0.28 }
      ],
      shotSound: 'w_delisle_shot',
      boltSound: 'w_delisle_bolt'
    },
    mg42: {
      name: 'Пулемёт MG 42',
      length: 1.22,
      magMax: 50,
      burstMin: 10, burstMax: 16,
      fireInterval: 0.050, // ~1200 RPM!
      burstCooldown: [1.10, 1.85],
      bulletSpeed: 760,
      suppressed: false,
      muzzleZ: -0.88,
      portPos: [0.045, 0.018, -0.10],
      gripR: [0.006, -0.088, 0.028],
      gripL: [-0.046, -0.018, -0.305],
      stages: [
        { name: 'COVER_OPEN', dur: 1.04, sound: 'w_mg42_cover_open', soundAt: 0.24, dropAt: 0.68 },
        { name: 'BELT_LOAD',  dur: 1.36, sound: 'w_mg42_belt',       soundAt: 0.38 },
        { name: 'COVER_CLOSE',dur: 0.98, sound: 'w_mg42_cover_close',soundAt: 0.35 }
      ],
      shotSound: 'w_mg42_shot',
      burstSound: 'w_mg42_burst'
    },
    kar98k: {
      name: 'Kar98k ZF 39',
      length: 1.11,
      magMax: 5,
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
        { name: 'BOLT_OPEN',  dur: 0.74, sound: 'w_kar98k_bolt_open',  soundAt: 0.24 },
        { name: 'CLIP_LOAD',  dur: 1.24, sound: 'w_kar98k_clip',       soundAt: 0.36 },
        { name: 'BOLT_CLOSE', dur: 0.78, sound: 'w_kar98k_bolt_close', soundAt: 0.25, dropAt: 0.44 }
      ],
      shotSound: 'w_kar98k_shot',
      boltSound: 'w_kar98k_bolt_open'
    },
    mp40: {
      name: 'MP40',
      length: 0.83,
      magMax: 32,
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
        { name: 'MAG_OUT', dur: 0.80, sound: 'w_mp40_mag_out', soundAt: 0.34, dropAt: 0.62 },
        { name: 'MAG_IN',  dur: 1.02, sound: 'w_mp40_mag_in',  soundAt: 0.70 },
        { name: 'COCK',    dur: 0.66, sound: 'w_mp40_cock',    soundAt: 0.34 }
      ],
      shotSound: 'w_mp40_shot'
    }
  };

  // =========================================================================
  // 1. DE LISLE COMMANDO CARBINE (~0.96 m, butt +0.33 to muzzle -0.63)
  // =========================================================================
  function buildDeLisleLOD0(M) {
    const g = new T.Group();
    const anim = {};

    // Sculpted walnut Lee-Enfield buttstock + wrist
    addProfileSide(g, M.walnut, [
      [0.055, 0.018], [0.135, 0.004], [0.320, 0.012], [0.326, -0.108],
      [0.145, -0.046], [0.088, -0.044], [0.050, -0.018]
    ], 0.036, 0.007);
    // Brass buttplate & stock marking disc & rear sling swivel
    addBox(g, M.brass, 0.042, 0.122, 0.009, 0, -0.048, 0.327, 0.04);
    addCyl(g, M.brass, 0.011, 0.011, 0.044, 16, 0, -0.055, 0.255, 0, 0, PI / 2);
    addBox(g, M.bluedSteel, 0.012, 0.018, 0.022, 0, -0.098, 0.245);

    // Walnut fore-end cradling rear suppressor
    addProfileSide(g, M.walnut, [
      [-0.395, 0.020], [-0.365, -0.008], [-0.240, -0.026],
      [-0.125, -0.024], [-0.118, 0.022]
    ], 0.044, 0.008);

    // Milled Lee-Enfield receiver & barrel collar
    addBox(g, M.bluedSteel, 0.040, 0.052, 0.195, 0, 0.022, -0.022);
    addCyl(g, M.bluedSteel, 0.021, 0.021, 0.185, 18, 0, 0.040, -0.028, PI / 2);
    addCyl(g, M.wornSteel, 0.026, 0.026, 0.026, 18, 0, 0.036, -0.122, PI / 2); // receiver-suppressor collar
    addTriggerGuard(g, M.bluedSteel, 0, -0.018, 0.018, 0.008, 0.044, 0.072, 12);

    // Long thick matte dark-parkerized integral suppressor tube (~49 cm from collar to muzzle)
    addLatheZ(g, M.darkParker, [
      [-0.630, 0.008], [-0.630, 0.0235], [-0.618, 0.0255],
      [-0.132, 0.0265], [-0.125, 0.0245]
    ], 28, 0, 0.038, 0);
    addCyl(g, M.bore, 0.0075, 0.0075, 0.016, 14, 0, 0.038, -0.628, PI / 2);
    // Tangent rear sight + ramped front blade sight + front sling loop
    addBox(g, M.bluedSteel, 0.018, 0.014, 0.068, 0, 0.067, -0.255);
    addBox(g, M.wornSteel, 0.014, 0.018, 0.012, 0, 0.072, -0.280);
    addProfileSide(g, M.bluedSteel, [
      [-0.615, 0.062], [-0.592, 0.082], [-0.555, 0.062]
    ], 0.007, 0.0015);
    addBox(g, M.bluedSteel, 0.010, 0.022, 0.016, 0, 0.008, -0.588);

    // Animatable BOLT (Lee-Enfield bolt body + turned-down handle & spherical knob)
    const bolt = new T.Group();
    bolt.position.set(0, 0.041, 0.026);
    addCyl(bolt, M.wornSteel, 0.0115, 0.0115, 0.128, 16, 0, 0, -0.028, PI / 2);
    addCyl(bolt, M.bluedSteel, 0.014, 0.014, 0.024, 14, 0, 0, 0.036, PI / 2); // cocking piece
    addTube(bolt, M.wornSteel, [
      [0.011, 0.0, 0.014],
      [0.034, -0.006, 0.016],
      [0.042, -0.032, 0.024]
    ], 0.0045, 10, 8);
    addMesh(bolt, new T.SphereGeometry(0.0115, 14, 12), M.wornSteel, 0.044, -0.038, 0.026);
    g.add(bolt);
    anim.bolt = bolt;
    anim.boltRestPos = bolt.position.clone();
    anim.boltRestRot = bolt.rotation.clone();

    // Animatable MAGAZINE (short modified M1911 .45 ACP box mag)
    const mag = new T.Group();
    mag.position.set(0, -0.044, -0.056);
    addBox(mag, M.bluedSteel, 0.024, 0.095, 0.044, 0, 0, 0, 0.14);
    addBox(mag, M.wornSteel, 0.028, 0.008, 0.050, 0, -0.048, 0.007, 0.14); // floorplate
    // Top .45 ACP brass round visible when mag is out
    addCyl(mag, M.brass, 0.0058, 0.0058, 0.024, 10, 0, 0.048, -0.004, PI / 2);
    addCyl(mag, M.copper, 0.0055, 0.0042, 0.009, 10, 0, 0.048, -0.019, PI / 2);
    g.add(mag);
    anim.mag = mag;
    anim.magRestPos = mag.position.clone();
    anim.magRestRot = mag.rotation.clone();

    return { group: g, anim };
  }

  function buildDeLisleLOD1(M) {
    const g = new T.Group();
    addBox(g, M.walnut, 0.042, 0.095, 0.27, 0, -0.035, 0.19, 0.08);
    addBox(g, M.walnut, 0.046, 0.046, 0.27, 0, 0.002, -0.25);
    addBox(g, M.bluedSteel, 0.040, 0.054, 0.20, 0, 0.022, -0.02);
    addCyl(g, M.darkParker, 0.025, 0.026, 0.50, 12, 0, 0.038, -0.38, PI / 2);
    addBox(g, M.bluedSteel, 0.024, 0.092, 0.044, 0, -0.044, -0.056, 0.14);
    return g;
  }

  function buildDeLisleLOD2(M) {
    const g = new T.Group();
    addBox(g, M.walnut, 0.044, 0.085, 0.36, 0, -0.02, 0.14);
    addCyl(g, M.darkParker, 0.025, 0.025, 0.58, 7, 0, 0.036, -0.34, PI / 2);
    return g;
  }

  // =========================================================================
  // 2. MG 42 GENERAL-PURPOSE MACHINE GUN (~1.22 m, butt +0.34 to muzzle -0.88)
  // =========================================================================
  function buildMG42LOD0(M, deployedBipod) {
    const g = new T.Group();
    const anim = {};

    // Contoured wooden MG 42 buttstock with concave grip neck
    addProfileSide(g, M.walnut, [
      [0.140, 0.024], [0.225, 0.008], [0.332, 0.038], [0.340, -0.098],
      [0.245, -0.072], [0.200, -0.052], [0.140, -0.024]
    ], 0.042, 0.008);
    addBox(g, M.bluedSteel, 0.046, 0.136, 0.010, 0, -0.030, 0.341); // steel buttplate
    addCyl(g, M.bluedSteel, 0.026, 0.028, 0.048, 16, 0, 0.004, 0.135, PI / 2); // buffer collar

    // Stamped rectangular receiver with fluted side ribs
    addBox(g, M.bluedSteel, 0.068, 0.084, 0.365, 0, 0.016, -0.052);
    for (let k = 0; k < 6; k++) {
      addBox(g, M.wornSteel, 0.074, 0.008, 0.012, 0, 0.002, 0.08 - k * 0.022);
    }
    // Pistol grip (dark ribbed bakelite) + trigger guard
    addBox(g, M.darkBakelite, 0.036, 0.118, 0.048, 0, -0.078, 0.030, -0.26);
    for (let k = 0; k < 5; k++) {
      addBox(g, M.bluedSteel, 0.038, 0.004, 0.046, 0, -0.048 - k * 0.015, 0.022 + k * 0.004, -0.26);
    }
    addTriggerGuard(g, M.bluedSteel, 0, -0.046, -0.026, 0.009, 0.046, 0.062, 12);

    // Iconic perforated barrel shroud with real open cooling slots + visible inner barrel!
    // Inner dark heavy barrel running through shroud
    addCyl(g, M.darkParker, 0.0165, 0.0195, 0.56, 18, 0, 0.022, -0.49, PI / 2);
    // Top, bottom, left, right stamped shroud rails forming long open oval cooling slots
    addBox(g, M.bluedSteel, 0.058, 0.014, 0.51, 0, 0.055, -0.485); // top spine
    addBox(g, M.bluedSteel, 0.054, 0.014, 0.51, 0, -0.012, -0.485); // bottom spine
    // Side bridge dividers between cooling slots
    for (const zDiv of [-0.24, -0.37, -0.50, -0.63, -0.73]) {
      addBox(g, M.bluedSteel, 0.064, 0.074, 0.024, 0, 0.022, zDiv);
    }
    // Right-side barrel-change latch
    addBox(g, M.wornSteel, 0.016, 0.042, 0.095, 0.038, 0.018, -0.285);

    // Iconic ribbed recoil booster + conical flared muzzle booster (to z = -0.88)
    addLatheZ(g, M.bluedSteel, [
      [-0.880, 0.012], [-0.880, 0.026], [-0.825, 0.016],
      [-0.818, 0.029], [-0.752, 0.031], [-0.742, 0.026]
    ], 24, 0, 0.022, 0);
    // Booster cooling fins
    for (let k = 0; k < 5; k++) {
      addCyl(g, M.wornSteel, 0.033, 0.033, 0.006, 18, 0, 0.022, -0.758 - k * 0.012, PI / 2);
    }
    addCyl(g, M.bore, 0.011, 0.011, 0.022, 12, 0, 0.022, -0.875, PI / 2);

    // Vertical folding front sight & rear sight post
    addBox(g, M.bluedSteel, 0.012, 0.064, 0.014, 0, 0.088, -0.730);
    addBox(g, M.bluedSteel, 0.026, 0.028, 0.024, 0, 0.076, -0.220);

    // Folding sturdy V-shaped Bipod with spade feet
    const bipod = new T.Group();
    bipod.position.set(0, -0.016, -0.725);
    addCyl(bipod, M.bluedSteel, 0.024, 0.024, 0.044, 14, 0, 0.004, 0, PI / 2); // collar
    const spread = deployedBipod ? 0.56 : 0.24;
    const pitch = deployedBipod ? 0.08 : -1.18;
    for (const s of [-1, 1]) {
      const leg = new T.Group();
      leg.rotation.set(pitch, 0, s * spread);
      addBox(leg, M.bluedSteel, 0.016, 0.34, 0.024, 0, -0.17, 0);
      // Flared spade foot
      addBox(leg, M.wornSteel, 0.044, 0.012, 0.048, 0, -0.342, -0.008, 0.18);
      bipod.add(leg);
    }
    g.add(bipod);

    // Worn brown leather sling along natural curve from front shroud clip to rear grip
    addTube(g, M.leather, [
      [-0.032, -0.020, -0.58],
      [-0.068, -0.155, -0.42],
      [-0.062, -0.195, -0.18],
      [0.0, -0.132, 0.046]
    ], 0.010, 18, 6);
    addCyl(g, M.wornSteel, 0.014, 0.014, 0.008, 10, -0.032, -0.020, -0.58, 0, 0, PI / 2); // front sling snap

    // Animatable HINGED TOP FEED COVER (pivots upward ~85° around rear hinge at z = -0.035)
    const feedCover = new T.Group();
    feedCover.position.set(0, 0.058, -0.035);
    addBox(feedCover, M.bluedSteel, 0.072, 0.022, 0.195, 0, 0.008, -0.092);
    addBox(feedCover, M.wornSteel, 0.046, 0.012, 0.024, 0, 0.020, -0.015); // release latch
    addBox(feedCover, M.bluedSteel, 0.032, 0.024, 0.028, 0, 0.026, -0.165); // rear sight base
    g.add(feedCover);
    anim.feedCover = feedCover;
    anim.coverRestRot = feedCover.rotation.clone();

    // Animatable BRASS 7.92mm CARTRIDGE BELT on feed tray (revealed when feed cover opens!)
    const belt = new T.Group();
    belt.position.set(0, 0.056, -0.135);
    for (let i = 0; i < 6; i++) {
      const bx = -0.052 + i * 0.019;
      addCyl(belt, M.brass, 0.0058, 0.0058, 0.052, 8, bx, 0, 0, PI / 2);
      addCyl(belt, M.copper, 0.0052, 0.0018, 0.022, 8, bx, 0, -0.036, PI / 2);
      addBox(belt, M.darkParker, 0.018, 0.004, 0.014, bx, -0.005, 0.004); // belt link
    }
    g.add(belt);
    anim.belt = belt;
    anim.beltRestPos = belt.position.clone();

    // Animatable 50-ROUND GURTTROMMEL DRUM on left side of feedway
    const mag = new T.Group();
    mag.position.set(-0.074, -0.022, -0.145);
    addCyl(mag, M.darkParker, 0.076, 0.076, 0.074, 24, 0, 0, 0, PI / 2);
    // Radial reinforcement flutes on drum face
    for (let k = 0; k < 6; k++) {
      const ang = k * PI / 6;
      addBox(mag, M.bluedSteel, 0.132, 0.009, 0.078, 0, 0, 0, 0, 0, ang);
    }
    addBox(mag, M.bluedSteel, 0.044, 0.055, 0.052, 0.042, 0.056, 0); // feed chute neck
    g.add(mag);
    anim.mag = mag;
    anim.magRestPos = mag.position.clone();
    anim.magRestRot = mag.rotation.clone();

    // Animatable RIGHT-SIDE CHARGING HANDLE
    const bolt = new T.Group();
    bolt.position.set(0.044, 0.012, -0.015);
    addBox(bolt, M.wornSteel, 0.016, 0.016, 0.036, 0, 0, 0);
    addCyl(bolt, M.wornSteel, 0.009, 0.009, 0.092, 12, 0.016, -0.012, 0); // vertical T-bar handle
    g.add(bolt);
    anim.bolt = bolt;
    anim.boltRestPos = bolt.position.clone();
    anim.boltRestRot = bolt.rotation.clone();

    return { group: g, anim };
  }

  function buildMG42LOD1(M, deployedBipod) {
    const g = new T.Group();
    addBox(g, M.walnut, 0.044, 0.11, 0.21, 0, -0.025, 0.24);
    addBox(g, M.bluedSteel, 0.070, 0.090, 0.37, 0, 0.018, -0.05);
    addBox(g, M.darkBakelite, 0.036, 0.115, 0.048, 0, -0.078, 0.03, -0.25);
    addBox(g, M.bluedSteel, 0.060, 0.068, 0.51, 0, 0.022, -0.485);
    addCyl(g, M.bluedSteel, 0.024, 0.030, 0.14, 10, 0, 0.022, -0.81, PI / 2);
    addCyl(g, M.darkParker, 0.075, 0.075, 0.074, 14, -0.074, -0.022, -0.145, PI / 2);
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
  // 3. KARABINER 98K WITH ZF 39 SCOPE (~1.11 m, butt +0.34 to muzzle -0.77)
  // =========================================================================
  function buildKar98kLOD0(M) {
    const g = new T.Group();
    const anim = {};

    // Full-length sculpted WWII walnut Mauser 98k stock + fore-end
    addProfileSide(g, M.walnut, [
      [-0.545, 0.026], [-0.545, -0.004], [-0.155, -0.018], [0.060, -0.018],
      [0.105, -0.044], [0.150, -0.042], [0.335, -0.112], [0.340, 0.014],
      [0.145, 0.006], [0.060, 0.022], [-0.160, 0.026]
    ], 0.036, 0.007);
    // Upper wooden handguard over rear barrel
    addCyl(g, M.walnutDark, 0.021, 0.022, 0.30, 14, 0, 0.036, -0.37, PI / 2);
    // Steel buttplate + recessed sling cutout & bolt takedown disc on buttstock
    addBox(g, M.bluedSteel, 0.042, 0.128, 0.010, 0, -0.049, 0.342, 0.04);
    addBox(g, M.darkParker, 0.044, 0.036, 0.018, 0, -0.046, 0.228); // sling slot recess
    addCyl(g, M.wornSteel, 0.012, 0.012, 0.044, 14, 0, -0.056, 0.275, 0, 0, PI / 2); // takedown disc

    // Mauser 98 blued-steel receiver + floorplate + trigger guard
    addCyl(g, M.bluedSteel, 0.0205, 0.0205, 0.215, 20, 0, 0.038, -0.055, PI / 2);
    addBox(g, M.bluedSteel, 0.038, 0.034, 0.205, 0, 0.020, -0.055);
    addBox(g, M.bluedSteel, 0.032, 0.012, 0.115, 0, -0.020, -0.070); // magazine floorplate
    addTriggerGuard(g, M.bluedSteel, 0, -0.022, 0.016, 0.008, 0.044, 0.068, 12);

    // Barrel bands (H-band & rear band) + stepped barrel + cleaning rod + hooded front sight
    addBox(g, M.bluedSteel, 0.044, 0.054, 0.024, 0, 0.020, -0.455); // rear band
    addBox(g, M.bluedSteel, 0.042, 0.058, 0.034, 0, 0.018, -0.555); // front H-band + bayonet lug
    addLatheZ(g, M.bluedSteel, [
      [-0.770, 0.0065], [-0.770, 0.0098], [-0.560, 0.0115],
      [-0.360, 0.0142], [-0.155, 0.0168]
    ], 18, 0, 0.038, 0);
    addCyl(g, M.bore, 0.0045, 0.0045, 0.014, 10, 0, 0.038, -0.768, PI / 2);
    // Cleaning rod tucked under barrel
    addCyl(g, M.wornSteel, 0.0038, 0.0038, 0.22, 8, 0, 0.012, -0.640, PI / 2);
    // Tangent rear iron sight + hooded front sight
    addBox(g, M.bluedSteel, 0.020, 0.016, 0.074, 0, 0.058, -0.240);
    addCyl(g, M.bluedSteel, 0.012, 0.012, 0.024, 14, 0, 0.054, -0.742, PI / 2); // front sight hood
    addBox(g, M.wornSteel, 0.003, 0.016, 0.008, 0, 0.054, -0.742); // front post

    // ZF 39 TELESCOPIC SCOPE ON HIGH TURRET MOUNT
    addBox(g, M.bluedSteel, 0.028, 0.024, 0.145, 0, 0.064, -0.075); // turret rail base
    for (const rz of [-0.018, -0.128]) {
      addBox(g, M.bluedSteel, 0.030, 0.034, 0.022, 0, 0.088, rz); // high turret rings
      addCyl(g, M.wornSteel, 0.020, 0.020, 0.024, 16, 0, 0.104, rz, PI / 2);
    }
    // Scope tube + flared objective & ocular bells (turned Lathe)
    addLatheZ(g, M.bluedSteel, [
      [-0.225, 0.021], [-0.225, 0.0245], [-0.182, 0.0245], [-0.155, 0.0165],
      [0.018, 0.0165], [0.042, 0.0215], [0.078, 0.0215], [0.078, 0.018]
    ], 24, 0, 0.104, 0);
    // Elevation turret drum + glass lenses
    addCyl(g, M.wornSteel, 0.013, 0.013, 0.022, 16, 0, 0.126, -0.072);
    addCyl(g, M.lensGlass, 0.0205, 0.0205, 0.004, 18, 0, 0.104, -0.222, PI / 2);
    addCyl(g, M.lensGlass, 0.0175, 0.0175, 0.004, 18, 0, 0.104, 0.075, PI / 2);

    // Animatable TURNED-DOWN MAUSER BOLT
    const bolt = new T.Group();
    bolt.position.set(0, 0.040, 0.012);
    addCyl(bolt, M.wornSteel, 0.011, 0.011, 0.145, 16, 0, 0, -0.036, PI / 2);
    addBox(bolt, M.bluedSteel, 0.018, 0.026, 0.026, 0, 0.006, 0.038); // bolt shroud + safety
    addTube(bolt, M.wornSteel, [
      [0.010, 0.0, 0.010],
      [0.036, -0.008, 0.014],
      [0.042, -0.040, 0.022]
    ], 0.0046, 10, 8);
    addMesh(bolt, new T.SphereGeometry(0.012, 14, 12), M.wornSteel, 0.043, -0.046, 0.024);
    g.add(bolt);
    anim.bolt = bolt;
    anim.boltRestPos = bolt.position.clone();
    anim.boltRestRot = bolt.rotation.clone();

    // Animatable 5-ROUND STRIPPER CLIP (hidden until reload stage 1!)
    const clip = new T.Group();
    clip.position.set(0.014, 0.078, -0.048);
    clip.rotation.set(0, 0, -0.32); // angled cleanly around ZF 39 turret mount
    addBox(clip, M.wornSteel, 0.014, 0.062, 0.012, 0, 0, 0.028); // steel clip spine
    const clipRounds = new T.Group();
    for (let i = 0; i < 5; i++) {
      const ry = -0.022 + i * 0.011;
      addCyl(clipRounds, M.brass, 0.0052, 0.0052, 0.050, 8, 0, ry, 0, PI / 2);
      addCyl(clipRounds, M.copper, 0.0048, 0.0016, 0.022, 8, 0, ry, -0.035, PI / 2);
    }
    clip.add(clipRounds);
    clip.visible = false;
    g.add(clip);
    anim.clip = clip;
    anim.clipRounds = clipRounds;
    anim.clipRestPos = clip.position.clone();
    anim.clipRestRot = clip.rotation.clone();

    return { group: g, anim };
  }

  function buildKar98kLOD1(M) {
    const g = new T.Group();
    addBox(g, M.walnut, 0.040, 0.092, 0.30, 0, -0.032, 0.19, 0.08);
    addBox(g, M.walnut, 0.038, 0.044, 0.56, 0, 0.012, -0.26);
    addCyl(g, M.bluedSteel, 0.012, 0.015, 0.62, 10, 0, 0.038, -0.46, PI / 2);
    addCyl(g, M.bluedSteel, 0.020, 0.020, 0.30, 12, 0, 0.104, -0.075, PI / 2);
    addBox(g, M.bluedSteel, 0.028, 0.042, 0.13, 0, 0.076, -0.075);
    return g;
  }

  function buildKar98kLOD2(M) {
    const g = new T.Group();
    addBox(g, M.walnut, 0.040, 0.076, 0.86, 0, -0.005, -0.08);
    addCyl(g, M.bluedSteel, 0.012, 0.014, 0.42, 7, 0, 0.038, -0.56, PI / 2);
    addCyl(g, M.bluedSteel, 0.020, 0.020, 0.28, 7, 0, 0.102, -0.075, PI / 2);
    return g;
  }

  // =========================================================================
  // 4. MP40 SUBMACHINE GUN (~0.83 m extended, butt +0.30 to muzzle -0.53)
  // =========================================================================
  function buildMP40LOD0(M) {
    const g = new T.Group();
    const anim = {};

    // Stamped cylindrical blued-steel upper receiver
    addLatheZ(g, M.bluedSteel, [
      [-0.265, 0.017], [-0.265, 0.022], [-0.232, 0.022], [-0.228, 0.0195],
      [0.095, 0.0195], [0.105, 0.017], [0.105, 0.004]
    ], 24, 0, 0.038, 0);
    // Left-side longitudinal cocking handle slot + rear flip iron sight
    addBox(g, M.bore, 0.006, 0.009, 0.135, -0.019, 0.040, -0.048);
    addBox(g, M.bluedSteel, 0.018, 0.016, 0.024, 0, 0.062, -0.075);

    // Authentic REDDISH-BROWN RIBBED BAKELITE LOWER RECEIVER / FORE-END
    addProfileSide(g, M.bakelite, [
      [-0.172, 0.024], [-0.165, -0.024], [-0.055, -0.026],
      [0.088, -0.018], [0.092, 0.024]
    ], 0.038, 0.006);
    // Horizontal moulded bakelite grip ribs on sides
    for (let k = 0; k < 4; k++) {
      addBox(g, M.bakelite, 0.048, 0.004, 0.115, 0, -0.002 - k * 0.007, -0.105);
    }

    // Dark ribbed bakelite angled pistol grip + rounded steel trigger guard
    addBox(g, M.darkBakelite, 0.034, 0.115, 0.044, 0, -0.072, 0.056, -0.34);
    for (let k = 0; k < 5; k++) {
      addBox(g, M.bluedSteel, 0.036, 0.004, 0.040, 0, -0.046 - k * 0.014, 0.045 + k * 0.005, -0.34);
    }
    addTriggerGuard(g, M.bluedSteel, 0, -0.042, 0.004, 0.008, 0.044, 0.058, 12);

    // Extended UNDERFOLDING STAMPED-STEEL WIRE STOCK (to z = +0.30)
    addCyl(g, M.wornSteel, 0.020, 0.020, 0.052, 16, 0, 0.002, 0.084, 0, 0, PI / 2); // pivot hinge discs
    for (const s of [-1, 1]) {
      addTube(g, M.bluedSteel, [
        [s * 0.024, 0.002, 0.086],
        [s * 0.021, -0.006, 0.195],
        [s * 0.018, -0.016, 0.288]
      ], 0.0055, 10, 8);
    }
    // Curved hollow folding buttplate
    addTube(g, M.bluedSteel, [
      [0, 0.034, 0.298],
      [0.016, -0.014, 0.294],
      [0, -0.064, 0.298],
      [-0.016, -0.014, 0.294],
      [0, 0.034, 0.298]
    ], 0.0065, 16, 8);

    // Vertical stamped-steel MAGWELL with horizontal ribs + mag release button
    addBox(g, M.bluedSteel, 0.038, 0.082, 0.052, 0, -0.016, -0.205);
    for (let k = 0; k < 3; k++) {
      addBox(g, M.wornSteel, 0.043, 0.006, 0.046, 0, 0.004 - k * 0.016, -0.205);
    }
    addCyl(g, M.wornSteel, 0.009, 0.009, 0.010, 12, -0.022, -0.024, -0.184, 0, 0, PI / 2); // mag release button

    // Tapered barrel + knurled barrel nut + iconic UNDER-BARREL RESTING BAR + hooded front sight
    addCyl(g, M.bluedSteel, 0.018, 0.020, 0.036, 16, 0, 0.038, -0.278, PI / 2); // barrel nut
    addLatheZ(g, M.bluedSteel, [
      [-0.530, 0.0055], [-0.530, 0.011], [-0.506, 0.011],
      [-0.498, 0.0092], [-0.295, 0.0115]
    ], 18, 0, 0.038, 0);
    addCyl(g, M.bore, 0.0048, 0.0048, 0.014, 10, 0, 0.038, -0.528, PI / 2);
    // Iconic under-barrel resting bar & hook lug
    addBox(g, M.darkBakelite, 0.012, 0.012, 0.165, 0, 0.022, -0.390);
    addProfileSide(g, M.bluedSteel, [
      [-0.492, 0.032], [-0.474, 0.004], [-0.456, 0.022]
    ], 0.012, 0.002);
    // Hooded front sight
    addCyl(g, M.bluedSteel, 0.013, 0.013, 0.022, 16, 0, 0.058, -0.502, PI / 2);
    addBox(g, M.wornSteel, 0.003, 0.016, 0.006, 0, 0.058, -0.502);

    // Animatable LEFT-SIDE COCKING HANDLE
    const bolt = new T.Group();
    bolt.position.set(-0.020, 0.040, -0.105);
    addCyl(bolt, M.wornSteel, 0.0065, 0.0085, 0.036, 12, -0.016, 0, 0, 0, 0, PI / 2);
    g.add(bolt);
    anim.bolt = bolt;
    anim.boltRestPos = bolt.position.clone();
    anim.boltRestRot = bolt.rotation.clone();

    // Animatable 32-ROUND STRAIGHT STICK MAGAZINE
    const mag = new T.Group();
    mag.position.set(0, -0.146, -0.205);
    addBox(mag, M.bluedSteel, 0.025, 0.228, 0.038, 0, 0, 0);
    addBox(mag, M.wornSteel, 0.029, 0.010, 0.042, 0, -0.114, 0); // baseplate
    addBox(mag, M.darkParker, 0.027, 0.190, 0.010, 0, -0.004, 0); // side stiffening flute
    // Top 9mm brass round visible when magazine is pulled out
    addCyl(mag, M.brass, 0.0048, 0.0048, 0.020, 8, 0, 0.116, -0.002, PI / 2);
    addCyl(mag, M.copper, 0.0045, 0.0028, 0.008, 8, 0, 0.116, -0.015, PI / 2);
    g.add(mag);
    anim.mag = mag;
    anim.magRestPos = mag.position.clone();
    anim.magRestRot = mag.rotation.clone();

    return { group: g, anim };
  }

  function buildMP40LOD1(M) {
    const g = new T.Group();
    addCyl(g, M.bluedSteel, 0.020, 0.020, 0.37, 12, 0, 0.038, -0.08, PI / 2);
    addBox(g, M.bakelite, 0.040, 0.048, 0.26, 0, 0.002, -0.04);
    addBox(g, M.darkBakelite, 0.034, 0.11, 0.044, 0, -0.072, 0.055, -0.34);
    addBox(g, M.bluedSteel, 0.038, 0.080, 0.052, 0, -0.016, -0.205);
    addBox(g, M.bluedSteel, 0.025, 0.228, 0.038, 0, -0.146, -0.205);
    addCyl(g, M.bluedSteel, 0.010, 0.012, 0.26, 10, 0, 0.038, -0.40, PI / 2);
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

    // Secondary magazine/clip clone held in working hand during MAG_IN / BELT_LOAD
    if (built0.anim.mag) {
      const freshMag = built0.anim.mag.clone(true);
      freshMag.visible = false;
      root.add(freshMag);
      built0.anim.freshMag = freshMag;
    }

    _weaponInstances.push(root);
    return root;
  }

  // Update 3-level weapon LOD from camera distance (called by culling_lod.js or app loop).
  // Forces LOD0 whenever weapon is actively reloading or zoomed in scope.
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
      if (!w.userData._reloading) {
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
  // Physical Dropped Magazines / Gurttrommel Drums / Kar98k Stripper Clips
  // =========================================================================
  const droppedParts = [];

  function spawnDroppedPart(wType, sourceNode, worldParent) {
    if (!sourceNode) return;
    const M = getMaterials();
    let mesh;
    if (wType === 'kar98k') {
      // Empty steel 5-round stripper clip
      mesh = new T.Group();
      addBox(mesh, M.wornSteel, 0.014, 0.060, 0.010, 0, 0, 0);
      addBox(mesh, M.bluedSteel, 0.016, 0.012, 0.014, 0, 0.024, 0);
    } else {
      mesh = sourceNode.clone(true);
      mesh.visible = true;
    }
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

    const ejectDir = wType === 'kar98k'
      ? new T.Vector3(0.45 + Math.random() * 0.4, 0.95 + Math.random() * 0.4, -0.15).applyQuaternion(wq)
      : new T.Vector3((Math.random() - 0.5) * 0.45, -0.25, (Math.random() - 0.5) * 0.35);

    droppedParts.push({
      mesh,
      vel: ejectDir,
      spin: new T.Vector3((Math.random() - 0.5) * 9, (Math.random() - 0.5) * 7, (Math.random() - 0.5) * 9),
      age: 0,
      bounces: 0,
      resting: false,
      floorY: (typeof global.terrainY === 'function' ? global.terrainY(wp.x, wp.z) : 0) + (wType === 'mg42' ? 0.045 : 0.018)
    });
    if (droppedParts.length > 16) {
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
        if (Math.abs(d.vel.y) > 0.55 && d.bounces < 3) {
          d.vel.y = -d.vel.y * 0.32;
          d.vel.x *= 0.55;
          d.vel.z *= 0.55;
          d.spin.multiplyScalar(0.5);
          d.bounces++;
          if (typeof global.sound === 'function') {
            global.sound('bolt', 0.14, d.mesh.position, 1.35 + Math.random() * 0.2);
          }
        } else {
          d.resting = true;
          d.vel.set(0, 0, 0);
        }
      }
    }
  }

  // =========================================================================
  // Staged NPC Reload State Machine (mirroring Ethan's ammo.js stages)
  // =========================================================================
  function initNpcWeaponState(a) {
    if (!a) return;
    const wType = weaponTypeForKind(a.kind);
    const spec = WEAPON_SPECS[wType];
    a.weaponType = wType;
    a.magMax = spec.magMax;
    if (a.mag == null) a.mag = spec.magMax;
    a.rStage = 0;      // 0, 1, 2 (mirrors Ethan's p.cycle)
    a.rProg = 0;       // 0..1 progress within current stage (mirrors 1 - p.reload)
    a.rActive = false; // currently reloading
    a.rBlend = 0;      // smooth inertialization blend 0..1
    a.rSoundFired = false;
    a.rDropFired = false;
    a.rPartial = false;
    a.boltCycle = 0;   // post-shot bolt cycle animation (Kar98k / De Lisle)
  }

  function startNpcReload(a, partial = false) {
    if (!a || a.dead || a.hp <= 0 || a.rActive) return false;
    if (!a.weaponType) initNpcWeaponState(a);
    const spec = WEAPON_SPECS[a.weaponType];
    if (a.mag >= spec.magMax) return false;
    a.rActive = true;
    a.rStage = 0;
    a.rProg = 0;
    a.rSoundFired = false;
    a.rDropFired = false;
    a.rPartial = !!partial && a.mag > 0;
    a.burst = 0;
    a.reload = 1;
    return true;
  }

  function interruptNpcReload(a) {
    if (!a || !a.rActive) return;
    a.rActive = false;
    a.reload = 0;
    // Smoothly inertialize out via rBlend decay in tickNpcReload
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

    // Post-shot bolt cycle decay for bolt-action rifles (Kar98k, De Lisle)
    if (a.boltCycle > 0) {
      a.boltCycle = Math.max(0, a.boltCycle - dt / 0.56);
    }

    // Cancel smoothly if actor dies, flinches hard, or enters close melee
    if (a.rActive && (a.dead || a.hp <= 0 || a.flinch > 0.35 || a.close)) {
      interruptNpcReload(a);
    }

    // Smooth Inertialization blend (no snapping!)
    const targetBlend = a.rActive ? 1 : 0;
    const blendRate = a.rActive ? 5.8 : 6.5;
    a.rBlend += (targetBlend - a.rBlend) * Math.min(1, dt * blendRate);
    if (Math.abs(a.rBlend - targetBlend) < 0.002) a.rBlend = targetBlend;

    if (gun) gun.userData._reloading = a.rBlend > 0.01;

    if (!a.rActive) {
      a.reload = a.rBlend;
      return;
    }

    const st = spec.stages[a.rStage];
    const dur = (a.weaponType === 'kar98k' && a.rStage === 1 && a.rPartial) ? 0.85 : st.dur;
    a.rProg += dt / dur;
    a.reload = 1;

    // Trigger stage audio at exact normalized threshold
    if (!a.rSoundFired && a.rProg >= (st.soundAt || 0.25)) {
      a.rSoundFired = true;
      const d = global.p ? Math.hypot(a.x - global.p.x, a.z - global.p.z) : 5;
      const vol = clamp(4.2 / Math.max(1.2, d), 0.12, 0.78);
      playWeaponSound(st.sound, a, vol, 1.0);
    }

    // Trigger physical dropped magazine / drum / empty stripper clip
    if (st.dropAt != null && !a.rDropFired && a.rProg >= st.dropAt && gun?.userData?.anim) {
      a.rDropFired = true;
      const anim = gun.userData.anim;
      const src = a.weaponType === 'kar98k' ? anim.clip : anim.mag;
      spawnDroppedPart(a.weaponType, src, global.missionWorldGroup || global.city);
    }

    if (a.rProg >= 1.0) {
      a.rStage++;
      a.rProg = 0;
      a.rSoundFired = false;
      a.rDropFired = false;

      // MP40 tactical reload (still had round in chamber): skip cocking stage 2
      if (a.weaponType === 'mp40' && a.rStage === 2 && a.rPartial) {
        a.rStage = 3;
      }

      if (a.rStage >= spec.stages.length) {
        // Reload complete!
        a.mag = spec.magMax;
        a.rActive = false;
        a.rStage = 0;
        a.rProg = 0;
        a.fire = Math.max(a.fire || 0, 0.35);
      }
    }
  }

  // =========================================================================
  // Apply Staged Reload Animation to Weapon Parts + Whole-Skeleton Pose
  // Returns { leftHandLocal, rightHandLocal, gunPosOff, gunRotOff, pelvisShift, torsoTwist }
  // =========================================================================
  function applyWeaponReloadAnim(a, gun) {
    if (!a || !gun || !gun.userData || !gun.userData.anim) return null;
    const wType = gun.userData.weaponType;
    const anim = gun.userData.anim;
    const b = clamp(a.rBlend || 0);

    // Reset all animatable parts to rest first
    if (anim.bolt) {
      anim.bolt.position.copy(anim.boltRestPos);
      anim.bolt.rotation.copy(anim.boltRestRot);
    }
    if (anim.mag) {
      anim.mag.position.copy(anim.magRestPos);
      anim.mag.rotation.copy(anim.magRestRot);
      anim.mag.visible = true;
    }
    if (anim.freshMag) {
      anim.freshMag.visible = false;
    }
    if (anim.feedCover) {
      anim.feedCover.rotation.copy(anim.coverRestRot);
    }
    if (anim.belt) {
      anim.belt.position.copy(anim.beltRestPos);
      anim.belt.visible = true;
    }
    if (anim.clip) {
      anim.clip.position.copy(anim.clipRestPos);
      anim.clip.rotation.copy(anim.clipRestRot);
      anim.clip.visible = false;
    }

    // Post-shot bolt cycle animation (even when not reloading!)
    if (!a.rActive && a.boltCycle > 0 && anim.bolt && (wType === 'kar98k' || wType === 'delisle')) {
      const u = 1 - a.boltCycle;
      const lift = smoothstep(0.0, 0.22, u) * (1 - smoothstep(0.76, 1.0, u));
      const pull = smoothstep(0.18, 0.48, u) * (1 - smoothstep(0.55, 0.84, u));
      anim.bolt.rotation.z = lift * 1.48;
      anim.bolt.position.z = anim.boltRestPos.z + pull * 0.095;
      return {
        blend: Math.sin(u * PI) * 0.85,
        workingSide: 1, // right hand works bolt knob
        handTargetLocal: new T.Vector3(0.044, -0.024, 0.024).applyEuler(anim.bolt.rotation).add(anim.bolt.position),
        gunPosOff: new T.Vector3(0.012 * pull, 0.018 * lift, 0.022 * pull),
        gunRotOff: new T.Vector3(0.08 * lift, 0.06 * lift, -0.14 * lift),
        pelvisShift: new T.Vector3(0.012 * pull, -0.008 * lift, 0),
        torsoTwist: -0.08 * lift
      };
    }

    if (b < 0.005) return null;

    const st = a.rStage || 0;
    const u = clamp(a.rProg || 0);
    const out = {
      blend: b,
      workingSide: -1, // -1 = left hand, +1 = right hand
      handTargetLocal: null,
      gunPosOff: new T.Vector3(),
      gunRotOff: new T.Vector3(),
      pelvisShift: new T.Vector3(),
      torsoTwist: 0
    };

    // --- MP40 STAGED RELOAD ---
    if (wType === 'mp40') {
      out.gunPosOff.set(-0.018 * b, 0.042 * b, -0.025 * b);
      out.gunRotOff.set(0.22 * b, 0.28 * b, -0.34 * b);
      out.pelvisShift.set(-0.018 * b, -0.014 * b, 0);
      out.torsoTwist = 0.12 * b;

      if (st === 0) { // MAG_OUT
        const reach = easeInOutCubic(smoothstep(0.0, 0.34, u));
        const pull = easeInOutCubic(smoothstep(0.32, 0.64, u));
        const dropDone = u >= 0.62;
        anim.mag.visible = !dropDone;
        anim.mag.position.y = anim.magRestPos.y - pull * 0.16;
        // Hand wraps around magazine body (held INSIDE hand!)
        const hx = lerp(-0.012, -0.014, reach);
        const hy = lerp(-0.068, -0.16 - pull * 0.15, reach);
        const hz = lerp(-0.205, -0.205, reach);
        out.handTargetLocal = new T.Vector3(hx, hy, hz);
      } else if (st === 1) { // MAG_IN
        anim.mag.visible = u >= 0.72;
        const arc = easeInOutCubic(smoothstep(0.05, 0.72, u));
        const seat = easeBackOut(smoothstep(0.68, 0.94, u));
        // Arc from waist pouch up into magwell
        const mx = lerp(-0.14, anim.magRestPos.x, arc) - Math.sin(arc * PI) * 0.055;
        const my = lerp(-0.34, anim.magRestPos.y - 0.045 * (1 - seat), arc);
        const mz = lerp(-0.04, anim.magRestPos.z, arc);
        if (anim.freshMag) {
          anim.freshMag.visible = u < 0.72;
          anim.freshMag.position.set(mx, my, mz);
          anim.freshMag.rotation.set(0, 0, lerp(0.55, 0, arc));
        }
        if (u >= 0.72) {
          anim.mag.position.y = anim.magRestPos.y - 0.035 * (1 - seat);
        }
        out.handTargetLocal = new T.Vector3(mx, my - 0.02, mz);
      } else { // COCK (left-side cocking handle)
        const reach = easeInOutCubic(smoothstep(0.0, 0.30, u));
        const pull = smoothstep(0.28, 0.56, u) * (1 - smoothstep(0.58, 0.78, u));
        anim.bolt.position.z = anim.boltRestPos.z + pull * 0.11;
        out.handTargetLocal = new T.Vector3(
          lerp(-0.014, -0.042, reach),
          lerp(-0.068, 0.038, reach),
          lerp(-0.205, anim.bolt.position.z, reach)
        );
      }
    }

    // --- DE LISLE STAGED RELOAD ---
    else if (wType === 'delisle') {
      out.gunPosOff.set(-0.015 * b, 0.036 * b, -0.02 * b);
      out.gunRotOff.set(0.18 * b, 0.24 * b, -0.28 * b);
      out.pelvisShift.set(-0.015 * b, -0.012 * b, 0);
      out.torsoTwist = 0.10 * b;

      if (st === 0) { // MAG_OUT
        const reach = easeInOutCubic(smoothstep(0.0, 0.35, u));
        const pull = easeInOutCubic(smoothstep(0.32, 0.62, u));
        anim.mag.visible = u < 0.62;
        anim.mag.position.y = anim.magRestPos.y - pull * 0.12;
        out.handTargetLocal = new T.Vector3(
          lerp(-0.014, -0.012, reach),
          lerp(-0.018, anim.mag.position.y - 0.015, reach),
          lerp(-0.235, anim.magRestPos.z, reach)
        );
      } else if (st === 1) { // MAG_IN
        anim.mag.visible = u >= 0.70;
        const arc = easeInOutCubic(smoothstep(0.05, 0.70, u));
        const seat = easeBackOut(smoothstep(0.68, 0.94, u));
        const mx = lerp(-0.13, anim.magRestPos.x, arc) - Math.sin(arc * PI) * 0.045;
        const my = lerp(-0.30, anim.magRestPos.y - 0.03 * (1 - seat), arc);
        const mz = lerp(0.02, anim.magRestPos.z, arc);
        if (anim.freshMag) {
          anim.freshMag.visible = u < 0.70;
          anim.freshMag.position.set(mx, my, mz);
          anim.freshMag.rotation.set(0.14, 0, lerp(0.45, 0, arc));
        }
        if (u >= 0.70) anim.mag.position.y = anim.magRestPos.y - 0.025 * (1 - seat);
        out.handTargetLocal = new T.Vector3(mx, my - 0.015, mz);
      } else { // BOLT (right hand cycles Lee-Enfield bolt!)
        out.workingSide = 1;
        const lift = smoothstep(0.08, 0.28, u) * (1 - smoothstep(0.75, 0.96, u));
        const pull = smoothstep(0.24, 0.50, u) * (1 - smoothstep(0.56, 0.80, u));
        anim.bolt.rotation.z = lift * 1.42;
        anim.bolt.position.z = anim.boltRestPos.z + pull * 0.085;
        out.handTargetLocal = new T.Vector3(0.044, -0.034, 0.026).applyEuler(anim.bolt.rotation).add(anim.bolt.position);
      }
    }

    // --- KAR98K ZF 39 STAGED RELOAD ---
    else if (wType === 'kar98k') {
      out.workingSide = 1; // right hand works Mauser bolt & stripper clip
      out.gunPosOff.set(0.012 * b, 0.032 * b, 0.015 * b);
      out.gunRotOff.set(0.20 * b, 0.22 * b, -0.32 * b);
      out.pelvisShift.set(0.016 * b, -0.012 * b, 0);
      out.torsoTwist = -0.10 * b;

      if (st === 0) { // BOLT_OPEN
        const lift = easeInOutCubic(smoothstep(0.05, 0.42, u));
        const pull = easeInOutCubic(smoothstep(0.38, 0.90, u));
        anim.bolt.rotation.z = lift * 1.50;
        anim.bolt.position.z = anim.boltRestPos.z + pull * 0.102;
        out.handTargetLocal = new T.Vector3(0.043, -0.042, 0.024).applyEuler(anim.bolt.rotation).add(anim.bolt.position);
      } else if (st === 1) { // CLIP_LOAD (5-rd stripper clip or partial single round)
        anim.bolt.rotation.z = 1.50;
        anim.bolt.position.z = anim.boltRestPos.z + 0.102;
        const bring = easeInOutCubic(smoothstep(0.0, 0.36, u));
        const strip = easeInOutCubic(smoothstep(0.42, 0.88, u));
        if (anim.clip) {
          anim.clip.visible = true;
          anim.clip.position.set(
            lerp(0.15, anim.clipRestPos.x, bring),
            lerp(-0.18, anim.clipRestPos.y, bring),
            lerp(0.06, anim.clipRestPos.z, bring)
          );
          if (anim.clipRounds) {
            anim.clipRounds.position.y = -strip * 0.046;
            anim.clipRounds.visible = strip < 0.94;
          }
          out.handTargetLocal = anim.clip.position.clone().add(new T.Vector3(0.018, 0.028 - strip * 0.036, 0.012));
        }
      } else { // BOLT_CLOSE (auto-ejects empty clip physically at u=0.44!)
        const push = easeInOutCubic(smoothstep(0.12, 0.62, u));
        const lock = easeInOutCubic(smoothstep(0.60, 0.94, u));
        anim.bolt.position.z = anim.boltRestPos.z + (1 - push) * 0.102;
        anim.bolt.rotation.z = (1 - lock) * 1.50;
        if (anim.clip) {
          anim.clip.visible = u < 0.44;
          anim.clip.position.copy(anim.clipRestPos);
          if (anim.clipRounds) anim.clipRounds.visible = false;
        }
        out.handTargetLocal = new T.Vector3(0.043, -0.042, 0.024).applyEuler(anim.bolt.rotation).add(anim.bolt.position);
      }
    }

    // --- MG 42 STAGED RELOAD ---
    else if (wType === 'mg42') {
      out.gunPosOff.set(-0.010 * b, 0.028 * b, -0.012 * b);
      out.gunRotOff.set(0.14 * b, 0.18 * b, -0.18 * b);
      out.pelvisShift.set(-0.014 * b, -0.016 * b, 0);
      out.torsoTwist = 0.09 * b;

      if (st === 0) { // COVER_OPEN + detach empty Gurttrommel drum
        const open = easeBackOut(smoothstep(0.05, 0.42, u));
        const detach = easeInOutCubic(smoothstep(0.44, 0.70, u));
        anim.feedCover.rotation.x = open * 1.48; // ~85° open!
        anim.belt.visible = u < 0.55;
        anim.mag.visible = u < 0.68;
        anim.mag.position.x = anim.magRestPos.x - detach * 0.11;
        anim.mag.position.y = anim.magRestPos.y - detach * 0.12;
        if (u < 0.44) {
          out.handTargetLocal = new T.Vector3(-0.02, 0.068 + open * 0.14, -0.14 + open * 0.08);
        } else {
          out.handTargetLocal = anim.mag.position.clone().add(new T.Vector3(-0.03, -0.02, 0));
        }
      } else if (st === 1) { // BELT_LOAD (attach fresh drum + lay brass belt on feed tray)
        anim.feedCover.rotation.x = 1.48;
        const bringDrum = easeInOutCubic(smoothstep(0.04, 0.52, u));
        const layBelt = easeInOutCubic(smoothstep(0.54, 0.94, u));
        anim.mag.visible = u >= 0.52;
        if (anim.freshMag) {
          anim.freshMag.visible = u < 0.52;
          anim.freshMag.position.set(
            lerp(-0.22, anim.magRestPos.x, bringDrum),
            lerp(-0.30, anim.magRestPos.y, bringDrum),
            lerp(0.02, anim.magRestPos.z, bringDrum)
          );
        }
        anim.belt.visible = u >= 0.48;
        anim.belt.position.x = lerp(-0.08, anim.beltRestPos.x, layBelt);
        anim.belt.position.y = anim.beltRestPos.y + Math.sin(layBelt * PI) * 0.035;
        out.handTargetLocal = u < 0.52
          ? (anim.freshMag ? anim.freshMag.position.clone() : anim.magRestPos.clone())
          : new T.Vector3(lerp(-0.06, 0.025, layBelt), 0.082, -0.135);
      } else { // COVER_CLOSE + right-side charging handle rack
        const close = easeInOutCubic(smoothstep(0.04, 0.46, u));
        anim.feedCover.rotation.x = (1 - close) * 1.48;
        if (u < 0.48) {
          out.workingSide = -1;
          out.handTargetLocal = new T.Vector3(-0.015, 0.072 + (1 - close) * 0.14, -0.14 + (1 - close) * 0.06);
        } else {
          out.workingSide = 1;
          const pull = smoothstep(0.50, 0.74, u) * (1 - smoothstep(0.76, 0.95, u));
          anim.bolt.position.z = anim.boltRestPos.z + pull * 0.115;
          out.handTargetLocal = anim.bolt.position.clone().add(new T.Vector3(0.022, -0.012, 0));
        }
      }
    }

    return out;
  }

  // ===== Audio Preloader for the 17 Real .ogg Weapon Sounds =====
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
