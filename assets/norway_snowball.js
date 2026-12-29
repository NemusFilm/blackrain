'use strict';
// BlackRain v0.34 — Mission 04: «СНЕЖОК: ПЕРВЫЙ УДАР» (Норвегия)
// Faithful to Hidden & Dangerous 2 — Operation Snowball: First Strike
// Snowy forest, knee-deep deformable snow, snowfall, central swamp, wooden cabin,
// crashed Spitfire + campfire, snow-stuck crossroads truck, fortified base with
// MG watchtower + working AA Flak gun, 2-floor underground bunker (5 C4 spots +
// 3 stealable research models), pre-mission clone selector, airplane cutscene,
// live parachute combat & dead-fall, repeatable no-cutscene clone airdrop loop,
// 50 initial enemies + infinite 10-man commander road reinforcements.

(function (global) {
  const T = global.THREE;
  const PI = Math.PI, TAU = PI * 2;
  const sin = Math.sin, cos = Math.cos, abs = Math.abs, min = Math.min, max = Math.max;
  const hypot = Math.hypot, atan2 = Math.atan2, sqrt = Math.sqrt;
  const clamp = (v, a = 0, b = 1) => v < a ? a : (v > b ? b : v);
  const mix = (a, b, t) => a + (b - a) * t;

  // ── Pre-mission Clone Allies Roster ────────────────────────────────────────
  const NORWAY_CLONE_ROSTER = [
    { id: 0, name: 'Клон-1 · Штурмовик', role: 'Штурм', selected: true },
    { id: 1, name: 'Клон-2 · Снайпер',   role: 'Снайпер', selected: true },
    { id: 2, name: 'Клон-3 · Пулемётчик',role: 'Огонь', selected: true },
    { id: 3, name: 'Клон-4 · Медик',     role: 'Медик', selected: true },
    { id: 4, name: 'Клон-5 · Сапёр',     role: 'Сапёр', selected: false },
    { id: 5, name: 'Клон-6 · Разведчик', role: 'Разведка', selected: false },
    { id: 6, name: 'Клон-7 · Гренадёр',  role: 'Штурм', selected: false },
    { id: 7, name: 'Клон-8 · Связист',   role: 'Поддержка', selected: false },
  ];

  function loadCloneSelection() {
    try {
      const raw = localStorage.getItem('br_norway_clones_v1');
      if (raw) {
        const arr = JSON.parse(raw);
        if (Array.isArray(arr) && arr.length === NORWAY_CLONE_ROSTER.length) {
          for (let i = 0; i < arr.length; i++) NORWAY_CLONE_ROSTER[i].selected = !!arr[i];
        }
      }
    } catch (e) {}
  }
  function saveCloneSelection() {
    try {
      localStorage.setItem('br_norway_clones_v1', JSON.stringify(NORWAY_CLONE_ROSTER.map(c => !!c.selected)));
    } catch (e) {}
  }
  loadCloneSelection();

  function getSelectedCloneCount() {
    let n = 0;
    for (let i = 0; i < NORWAY_CLONE_ROSTER.length; i++) if (NORWAY_CLONE_ROSTER[i].selected) n++;
    return n;
  }

  // ── Key World Coordinates (faithful to H&D2 First Strike map) ──────────────
  // North = -z (fjord & pier), South = +z (forest & drop zone), West = -x, East = +x
  const NW_BOUNDS = { x: 90, z: 94 };
  const NW_DROP = { x: -42, z: 68 };            // SW forest parachute drop zone
  const NW_CABIN = { x: -56, z: 56 };           // Wooden cabin in SW forest
  const NW_SPITFIRE = { x: -22, z: 54 };        // Crashed Spitfire clearing
  const NW_CAMPFIRE = { x: -16.8, z: 52.2 };    // Burning campfire beside Spitfire
  const NW_TRUCK = { x: 44, z: 18 };            // Snow-stuck truck at crossroads
  const NW_BASE = { x0: -18, x1: 40, z0: -76, z1: -28, y: 2.4 };
  const NW_TOWER = { x: -12, z: -34, deckY: 7.0 }; // Watchtower MG nest (base 2.4 + 4.6)
  const NW_AA_POS = { x: 24, z: -48, y: 2.4 };     // Working AA Flak 38 gun
  const NW_BUNKER_ENTRY = { x: 18, z: -56 };       // Entrance shaft (#4 on H&D2 map)
  const NW_BUNKER_F1_Y = -14.0;
  const NW_BUNKER_F2_Y = -19.0;
  const NW_BUNKER_BOX = { x0: -18, x1: 38, z0: -74, z1: -28 };

  // Swamp islets (winding safe path across the central diagonal bog)
  const SWAMP_ISLETS = [
    { x: -32, z: 2,  rx: 4.8, rz: 4.0 },
    { x: -20, z: 6,  rx: 4.6, rz: 3.8 },
    { x: -9,  z: 11, rx: 4.4, rz: 3.6 },
    { x: 2,   z: 14, rx: 4.6, rz: 3.8 },
    { x: 13,  z: 18, rx: 4.8, rz: 4.0 },
    { x: 23,  z: 22, rx: 4.4, rz: 3.6 },
    { x: -14, z: 20, rx: 3.8, rz: 3.2 },
  ];

  // Road waypoints (SE map edge -> Crossroads -> Base Gate, plus East edge -> Crossroads)
  const ROAD_WAYPOINTS_EAST = [
    { x: 84, z: 18 },
    { x: 64, z: 18 },
    { x: 44, z: 18 },
    { x: 36, z: 4 },
    { x: 28, z: -12 },
    { x: 18, z: -26 },
    { x: 14, z: -42 },
  ];
  const ROAD_WAYPOINTS_SOUTH = [
    { x: 52, z: 86 },
    { x: 50, z: 58 },
    { x: 48, z: 36 },
    { x: 44, z: 18 },
    { x: 36, z: 4 },
    { x: 28, z: -12 },
    { x: 18, z: -26 },
    { x: 10, z: -44 },
  ];

  // Two wide walkable concrete stairwells inside the 2-floor underground bunker
  const BUNKER_STAIRS = [
    { x0: -14.5, x1: -9.5, zTop: -47.0, zBot: -57.0 }, // West stairwell
    { x0: 29.5,  x1: 34.5, zTop: -47.0, zBot: -57.0 }, // East stairwell
  ];

  // ── Terrain & Snow Math ────────────────────────────────────────────────────
  function _roadDist(x, z) {
    // Distance to main snowy road network (East branch + South branch + North-to-Base branch)
    const segDist = (px, pz, ax, az, bx, bz) => {
      const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1;
      const t = clamp(((px - ax) * dx + (pz - az) * dz) / l2, 0, 1);
      return hypot(px - (ax + dx * t), pz - (az + dz * t));
    };
    let d = 1e9;
    d = min(d, segDist(x, z, 52, 92, 48, 36));
    d = min(d, segDist(x, z, 48, 36, 44, 18));
    d = min(d, segDist(x, z, 44, 18, 90, 18));
    d = min(d, segDist(x, z, 44, 18, 36, 4));
    d = min(d, segDist(x, z, 36, 4, 28, -12));
    d = min(d, segDist(x, z, 28, -12, 16, -28));
    return d;
  }

  // Diagonal central swamp mask (0..1; >0.45 is swamp basin)
  function norwaySwampFactor(x, z) {
    // Rotated ellipse from (-36, 0) to (26, 24)
    const cx = -5, cz = 12;
    const dx = x - cx, dz = z - cz;
    const ang = 0.36; // diagonal NW->SE
    const rx = dx * cos(ang) + dz * sin(ang);
    const rz = -dx * sin(ang) + dz * cos(ang);
    const ell = hypot(rx / 39, rz / 13.5);
    if (ell >= 1.15) return 0;
    let f = clamp((1.15 - ell) / 0.32, 0, 1);
    // Carve out mossy safe islets
    for (let i = 0; i < SWAMP_ISLETS.length; i++) {
      const isl = SWAMP_ISLETS[i];
      const di = hypot((x - isl.x) / isl.rx, (z - isl.z) / isl.rz);
      if (di < 1.15) {
        const mask = clamp((1.15 - di) / 0.35, 0, 1);
        f *= (1 - mask);
      }
    }
    // Keep road dry
    const rd = _roadDist(x, z);
    if (rd < 4.5) f *= clamp((rd - 2.6) / 1.9, 0, 1);
    return f;
  }

  function norwayIsDeepSwamp(x, z) {
    return norwaySwampFactor(x, z) > 0.55;
  }

  function norwaySurfaceTerrainY(x, z) {
    // Fjord water in the north (z < -76)
    if (z < -76.5) {
      // Pier deck
      if (x >= 8 && x <= 14 && z >= -93 && z <= -76) return 0.9;
      if (x >= 1 && x <= 14 && z >= -91 && z <= -86.5) return 0.9;
      const t = clamp((-76.5 - z) / 5.5, 0, 1);
      return mix(1.4, -0.45, t);
    }

    // Flat military base plateau (x: -18..40, z: -76..-28)
    const bx = max(0, max(NW_BASE.x0 - x, x - NW_BASE.x1));
    const bz = max(0, max(NW_BASE.z0 - z, z - NW_BASE.z1));
    const bDist = hypot(bx, bz);

    // Base rolling Arctic hills
    let h = 1.6
      + 1.35 * sin(x * 0.045 + 0.5) * cos(z * 0.042 - 0.2)
      + 0.72 * sin(x * 0.095 - z * 0.08)
      + 0.35 * cos(x * 0.17 + z * 0.14);

    // Perimeter rocky ridges (West, East, far South)
    const edgeX = max(0, (abs(x) - 66) / 24);
    const edgeS = max(0, (z - 76) / 18);
    h += (edgeX * edgeX * 8.5 + edgeS * edgeS * 5.2);

    // Blend smoothly onto military base plateau
    if (bDist < 12) {
      const u = clamp(1 - bDist / 12, 0, 1);
      const s = u * u * (3 - 2 * u);
      h = mix(h, NW_BASE.y, s);
    }

    // Flatten wooden cabin pad & Spitfire clearing
    const dCab = hypot(x - NW_CABIN.x, z - NW_CABIN.z);
    if (dCab < 11) {
      const u = clamp(1 - dCab / 11, 0, 1);
      h = mix(h, 1.5, u * u * (3 - 2 * u));
    }
    const dSpit = hypot(x - NW_SPITFIRE.x, z - NW_SPITFIRE.z);
    if (dSpit < 12) {
      const u = clamp(1 - dSpit / 12, 0, 1);
      h = mix(h, 1.4, u * u * (3 - 2 * u));
    }

    // Flatten snowy road slightly
    const rd = _roadDist(x, z);
    if (rd < 5.5) {
      const u = clamp(1 - rd / 5.5, 0, 1);
      h = mix(h, clamp(h * 0.65 + 0.7, 0.9, 2.45), u * u * 0.7);
    }

    // Carve central swamp basin
    const sw = norwaySwampFactor(x, z);
    if (sw > 0.01) {
      h = mix(h, -0.42, sw);
    }

    // Slope gently down toward fjord edge (-76.5..-72)
    if (z < -72 && z >= -76.5) {
      const u = clamp((-72 - z) / 4.5, 0, 1);
      h = mix(h, 1.4, u * u);
    }

    return h;
  }

  function norwayBunkerFloorY(x, z, refY) {
    // Check if inside one of the two stairwells connecting Floor -1 (-14) and Floor -2 (-19)
    for (let i = 0; i < BUNKER_STAIRS.length; i++) {
      const st = BUNKER_STAIRS[i];
      if (x >= st.x0 && x <= st.x1 && z >= st.zBot && z <= st.zTop) {
        const u = clamp((z - st.zBot) / (st.zTop - st.zBot), 0, 1);
        return mix(NW_BUNKER_F2_Y, NW_BUNKER_F1_Y, u);
      }
    }
    if (typeof refY === 'number' && refY < -16.5) return NW_BUNKER_F2_Y;
    return NW_BUNKER_F1_Y;
  }

  function norwayTerrainY(x, z, refY) {
    const pObj = (typeof p !== 'undefined' ? p : null);
    if (pObj && pObj.norwayZone === 'bunker') {
      return norwayBunkerFloorY(x, z, typeof refY === 'number' ? refY : pObj.y);
    }
    return norwaySurfaceTerrainY(x, z);
  }

  // Knee-deep snow depth (0..0.42 m)
  function norwaySnowDepth(x, z) {
    const pObj = (typeof p !== 'undefined' ? p : null);
    if (pObj && pObj.norwayZone === 'bunker') return 0;
    if (z < -75.5) return 0; // fjord & pier
    if (norwaySwampFactor(x, z) > 0.25) return 0; // unfrozen bog
    // Inside wooden cabin
    if (abs(x - NW_CABIN.x) < 3.4 && abs(z - NW_CABIN.z) < 2.8) return 0;
    // Cleared concrete inside base courtyard & buildings
    if (x >= NW_BASE.x0 + 2 && x <= NW_BASE.x1 - 2 && z >= NW_BASE.z0 + 2 && z <= NW_BASE.z1 - 2) {
      return 0.14; // thin packed snow on base concrete
    }
    // Snowy road has medium snow
    if (_roadDist(x, z) < 3.2) return 0.24;
    // Deep knee-high snow across forest and hills!
    return 0.38 + 0.04 * sin(x * 0.23 + z * 0.19);
  }

  // ── Runtime State ──────────────────────────────────────────────────────────
  let _root = null;
  let _surfaceGroup = null;
  let _bunkerGroup = null;
  let _snowParticles = null;
  let _snowGeo = null;
  let _snowTrackMesh = null;
  let _snowTrackIdx = 0;
  const MAX_SNOW_TRACKS = 640;
  const _trackDummy = new T.Object3D();

  // Snow spray puff pool
  let _snowPuffs = [];
  let _snowPuffGeo = null, _snowPuffMat = null;

  // Campfire & Spitfire smoke
  let _campfireLight = null;
  let _campfireFlames = [];
  let _campfireSparks = [];
  let _spitSmokePuffs = [];
  let _chimneySmoke = [];
  let _auroraRibbons = [];
  let _hqBeaconMesh = null;
  let _bunkerRotors = [];

  // AA Gun & Searchlight
  let _aaGun = null; // { group, yawPivot, pitchPivot, barrelTip, searchlight, lightCone, alive, ownerId, fireCd, detected, crew:[], tracers:[], flaks:[] }

  // Active Transport Planes (opening cutscene + repeatable reinforcement airdrops)
  let _planes = []; // { group, props:[], x, y, z, vx, vz, life, maxLife, isCutscene, dropsPending:[], dropTimer, lightMesh }

  // Active Parachutes (for player + clones)
  let _chutes = new Map(); // actor -> { canopyGroup, active, deadFall, driftX, driftZ, swayPh }

  // Cutscene state
  let _cutscene = null; // { active, t, dur, jumpedPlayer, clonesToDrop:[], nextCloneAt, plane }

  // Sabotage points (5) & Research models (3)
  let _c4Spots = [];       // { id, floor, x, y, z, name, planted, detonated, timer, marker, chargeMesh, targetGroup }
  let _researchModels = []; // { id, floor, x, y, z, name, stolen, mesh, light }

  // Commander reinforcement system
  let _commander = null;
  let _cmdReinforceTimer = 24;
  let _cmdWaveCount = 0;
  let _reinforceCooldown = 0; // player clone airdrop cooldown

  // HUD / UI elements
  let _skipBtn = null;
  let _objBanner = null;
  let _alertTimer = 0;
  let _swampDmgAcc = 0;
  let _stepTrackAcc = new WeakMap();
  let _bunkerLights = [];

  // Shared materials & procedural PBR texture cache for Norway v0.34
  const _mats = {};
  const _texCache = {};
  function getMat(key, factory) {
    if (!_mats[key]) _mats[key] = factory();
    return _mats[key];
  }
  function _getTex(key, w, h, drawFn, repeatX = 1, repeatY = 1, srgb = true) {
    if (_texCache[key]) return _texCache[key];
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const ctx = c.getContext('2d');
    drawFn(ctx, w, h);
    const tex = new T.CanvasTexture(c);
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    if (srgb && T.SRGBColorSpace) tex.colorSpace = T.SRGBColorSpace;
    tex.needsUpdate = true;
    _texCache[key] = tex;
    return tex;
  }

  // Deterministic pseudo-random helper for textures & geometry
  function _hash(n) {
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  }

  // Pure Three.js BufferGeometry merger (for zero-overhead InstancedMesh spruce prototypes)
  function _mergeGeos(geos) {
    let totalVerts = 0;
    const normGeos = [];
    for (let i = 0; i < geos.length; i++) {
      let g = geos[i];
      if (!g) continue;
      if (g.index) g = g.toNonIndexed();
      if (!g.attributes.normal) g.computeVertexNormals();
      if (!g.attributes.uv) {
        const cnt = g.attributes.position.count;
        g.setAttribute('uv', new T.BufferAttribute(new Float32Array(cnt * 2), 2));
      }
      totalVerts += g.attributes.position.count;
      normGeos.push(g);
    }
    const pos = new Float32Array(totalVerts * 3);
    const nor = new Float32Array(totalVerts * 3);
    const uvs = new Float32Array(totalVerts * 2);
    let vOff = 0;
    for (let i = 0; i < normGeos.length; i++) {
      const g = normGeos[i];
      const pA = g.attributes.position.array;
      const nA = g.attributes.normal.array;
      const uA = g.attributes.uv.array;
      pos.set(pA, vOff * 3);
      nor.set(nA, vOff * 3);
      uvs.set(uA, vOff * 2);
      vOff += g.attributes.position.count;
      g.dispose();
    }
    const out = new T.BufferGeometry();
    out.setAttribute('position', new T.BufferAttribute(pos, 3));
    out.setAttribute('normal', new T.BufferAttribute(nor, 3));
    out.setAttribute('uv', new T.BufferAttribute(uvs, 2));
    out.computeBoundingSphere();
    return out;
  }

  // ── Procedural High-Res PBR Texture Library for Norway Night ───────────────
  function _makeSnowTexture() {
    return _getTex('snow_albedo', 256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#dce8f6';
      ctx.fillRect(0, 0, w, h);
      // Wind-sculpted drift ripples
      for (let y = 0; y < h; y += 6) {
        ctx.fillStyle = 'rgba(175,198,225,0.16)';
        ctx.fillRect(0, y, w, 3);
      }
      for (let i = 0; i < 2400; i++) {
        const x = (_hash(i * 1.1) * w) | 0, y = (_hash(i * 2.3) * h) | 0;
        const s = 1 + (i % 3);
        ctx.fillStyle = (i % 4 === 0) ? 'rgba(255,255,255,0.72)' : 'rgba(150,176,208,0.26)';
        ctx.fillRect(x, y, s, s);
      }
    }, 30, 30, true);
  }
  function _makeSnowBump() {
    return _getTex('snow_bump', 256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 8) {
        const g = ctx.createLinearGradient(0, y, 0, y + 8);
        g.addColorStop(0, '#9a9a9a'); g.addColorStop(0.5, '#686868'); g.addColorStop(1, '#9a9a9a');
        ctx.fillStyle = g;
        ctx.fillRect(0, y, w, 8);
      }
      for (let i = 0; i < 1600; i++) {
        const x = (_hash(i * 3.7) * w) | 0, y = (_hash(i * 5.1) * h) | 0;
        ctx.fillStyle = (i % 2 === 0) ? 'rgba(235,235,235,0.35)' : 'rgba(40,40,40,0.3)';
        ctx.fillRect(x, y, 2, 2);
      }
    }, 30, 30, false);
  }
  function _makeBarkTex() {
    return _getTex('spruce_bark', 256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#38281c';
      ctx.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 5) {
        const v = _hash(x * 1.9);
        ctx.fillStyle = v > 0.5 ? '#261a11' : '#4a3525';
        ctx.fillRect(x, 0, 3 + (v * 3) | 0, h);
      }
      for (let i = 0; i < 900; i++) {
        const x = (_hash(i * 4.1) * w) | 0, y = (_hash(i * 7.3) * h) | 0;
        ctx.fillStyle = (i % 9 === 0) ? 'rgba(130,148,136,0.22)' : 'rgba(22,14,8,0.45)';
        ctx.fillRect(x, y, 2, 8 + (i % 14));
      }
    }, 1, 3, true);
  }
  function _makeBarkBump() {
    return _getTex('spruce_bark_b', 256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#787878';
      ctx.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 6) {
        ctx.fillStyle = (x % 12 === 0) ? '#2a2a2a' : '#b8b8b8';
        ctx.fillRect(x, 0, 3, h);
      }
    }, 1, 3, false);
  }
  function _makeSpruceBoughTex() {
    return _getTex('spruce_bough', 256, 256, (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      // Central dark woody branch stem
      ctx.strokeStyle = '#362619';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(w * 0.5, h * 0.96);
      ctx.quadraticCurveTo(w * 0.51, h * 0.5, w * 0.5, h * 0.08);
      ctx.stroke();
      // Organic feathery side twigs + dense pine needles
      for (let row = 0; row < 26; row++) {
        const u = row / 25; // 0 bottom -> 1 tip
        const y = h * (0.92 - u * 0.84);
        const span = w * (0.44 * (1 - u * 0.72) + 0.05);
        for (const side of [-1, 1]) {
          const ex = w * 0.5 + side * span * (0.85 + 0.25 * _hash(row * 7 + side));
          const ey = y - h * 0.08 * (0.7 + 0.4 * _hash(row * 3 + side));
          // Sub-twig
          ctx.strokeStyle = '#2d2015';
          ctx.lineWidth = 2.4 * (1 - u * 0.5);
          ctx.beginPath(); ctx.moveTo(w * 0.5, y); ctx.lineTo(ex, ey); ctx.stroke();
          // Dense needles radiating along sub-twig
          const steps = 10;
          for (let s = 1; s <= steps; s++) {
            const t = s / steps;
            const nx = w * 0.5 + (ex - w * 0.5) * t;
            const ny = y + (ey - y) * t;
            for (let k = -1; k <= 1; k += 2) {
              const ang = Math.atan2(ey - y, ex - w * 0.5) + k * (0.55 + 0.35 * _hash(row * 19 + s * 5 + k));
              const nl = 10 + 11 * (1 - u * 0.45);
              const gVal = 48 + ((_hash(row * 13 + s * 7 + k) * 34) | 0);
              const rVal = 20 + ((_hash(row * 11 + s) * 14) | 0);
              const bVal = 30 + ((_hash(row * 17 + s) * 18) | 0);
              ctx.strokeStyle = 'rgb(' + rVal + ',' + gVal + ',' + bVal + ')';
              ctx.lineWidth = 2.6;
              ctx.beginPath();
              ctx.moveTo(nx, ny);
              ctx.lineTo(nx + Math.cos(ang) * nl, ny + Math.sin(ang) * nl);
              ctx.stroke();
            }
          }
          // Subtle frost dusting on needle tips
          if (_hash(row * 29 + side) > 0.35) {
            ctx.fillStyle = 'rgba(218,234,248,0.68)';
            ctx.beginPath();
            ctx.ellipse(ex * 0.72 + w * 0.14, ey - 2, 10 * (1 - u * 0.5), 4.2, side * -0.25, 0, TAU);
            ctx.fill();
          }
        }
      }
    }, 1, 1, true);
  }
  function _makeLogWallTex() {
    return _getTex('log_wall', 256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#47311e';
      ctx.fillRect(0, 0, w, h);
      const courses = 8;
      const ch = h / courses;
      for (let i = 0; i < courses; i++) {
        const y = i * ch;
        const g = ctx.createLinearGradient(0, y, 0, y + ch);
        g.addColorStop(0, '#2a1b10');
        g.addColorStop(0.16, '#5c3f27');
        g.addColorStop(0.45, '#6b4a2f');
        g.addColorStop(0.84, '#3d2817');
        g.addColorStop(1, '#1e130b');
        ctx.fillStyle = g;
        ctx.fillRect(0, y, w, ch);
        // Pale chinking seam + frost
        ctx.fillStyle = 'rgba(182,174,158,0.35)';
        ctx.fillRect(0, y + ch - 2, w, 2);
        // Wood grain streaks
        for (let k = 0; k < 28; k++) {
          ctx.fillStyle = 'rgba(28,16,8,0.22)';
          ctx.fillRect((_hash(i * 40 + k) * w) | 0, y + 4 + ((_hash(i * 19 + k) * (ch - 8)) | 0), 22 + (k % 24), 1.5);
        }
      }
    }, 2, 1, true);
  }
  function _makeSpitCamoTex() {
    return _getTex('spit_camo', 256, 256, (ctx, w, h) => {
      // RAF Dark Green & Dark Earth WWII camouflage
      ctx.fillStyle = '#33422b';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#4f402c';
      for (let i = 0; i < 9; i++) {
        ctx.beginPath();
        ctx.ellipse(_hash(i * 3.1) * w, _hash(i * 7.7) * h, 46 + (i % 3) * 18, 28 + (i % 2) * 14, _hash(i) * 3, 0, TAU);
        ctx.fill();
      }
      // Riveted aluminum panel lines
      ctx.strokeStyle = 'rgba(18,22,18,0.55)';
      ctx.lineWidth = 1.5;
      for (let x = 0; x < w; x += 64) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
      for (let y = 0; y < h; y += 64) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
      // Chipped bare aluminum rivets & scorch marks
      ctx.fillStyle = 'rgba(195,205,214,0.42)';
      for (let x = 4; x < w; x += 64) {
        for (let y = 6; y < h; y += 12) ctx.fillRect(x, y, 2, 2);
      }
      ctx.fillStyle = 'rgba(16,14,14,0.34)';
      ctx.beginPath(); ctx.ellipse(w * 0.35, h * 0.55, 58, 22, 0.3, 0, TAU); ctx.fill();
    }, 2, 2, true);
  }
  function _makeBunkerWallTex() {
    return _getTex('bunker_wall', 256, 256, (ctx, w, h) => {
      // Upper weathered poured concrete
      ctx.fillStyle = '#535a62';
      ctx.fillRect(0, 0, w, h);
      // Damp dark concrete wainscoting lower third
      ctx.fillStyle = '#333a42';
      ctx.fillRect(0, h * 0.68, w, h * 0.32);
      // Yellow/black industrial hazard stripe band
      const sy = (h * 0.65) | 0;
      ctx.fillStyle = '#c49828';
      ctx.fillRect(0, sy, w, 12);
      ctx.fillStyle = '#1b1e22';
      for (let x = -24; x < w + 24; x += 24) {
        ctx.beginPath();
        ctx.moveTo(x, sy); ctx.lineTo(x + 12, sy); ctx.lineTo(x + 4, sy + 12); ctx.lineTo(x - 8, sy + 12);
        ctx.closePath(); ctx.fill();
      }
      // Concrete form seams & grime drips
      ctx.strokeStyle = 'rgba(25,28,32,0.42)';
      ctx.lineWidth = 2;
      for (let y = 0; y < h; y += 64) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
      for (let x = 0; x < w; x += 85) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
      for (let i = 0; i < 650; i++) {
        ctx.fillStyle = (i % 2 === 0) ? 'rgba(20,24,28,0.18)' : 'rgba(130,140,150,0.14)';
        ctx.fillRect((_hash(i * 2.1) * w) | 0, (_hash(i * 5.7) * h) | 0, 3, 5 + (i % 8));
      }
    }, 3, 1, true);
  }
  function _makeCorrugatedTex() {
    return _getTex('corrugated', 256, 256, (ctx, w, h) => {
      for (let x = 0; x < w; x += 16) {
        const g = ctx.createLinearGradient(x, 0, x + 16, 0);
        g.addColorStop(0, '#363f48'); g.addColorStop(0.45, '#626f7a'); g.addColorStop(1, '#2b323a');
        ctx.fillStyle = g;
        ctx.fillRect(x, 0, 16, h);
      }
      // Rust patches
      for (let i = 0; i < 40; i++) {
        ctx.fillStyle = 'rgba(116,58,28,0.28)';
        ctx.fillRect((_hash(i * 3.3) * w) | 0, (_hash(i * 8.1) * h) | 0, 14 + (i % 24), 18 + (i % 32));
      }
    }, 3, 2, true);
  }
  function _makeGraniteTex() {
    return _getTex('granite', 256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#3f4752';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 120; i++) {
        const x = _hash(i * 1.7) * w, y = _hash(i * 4.3) * h;
        ctx.fillStyle = (i % 5 === 0) ? 'rgba(205,222,240,0.32)' : (i % 2 === 0 ? 'rgba(28,33,40,0.45)' : 'rgba(92,102,116,0.36)');
        ctx.fillRect(x, y, 24 + (i % 40), 5 + (i % 12));
      }
    }, 2, 2, true);
  }
  function _makePlankTex() {
    return _getTex('planks', 256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#4e3c2c';
      ctx.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 32) {
        const shade = ((_hash(y * 1.3) - 0.5) * 26) | 0;
        ctx.fillStyle = 'rgb(' + (78 + shade) + ',' + (60 + shade) + ',' + (44 + shade) + ')';
        ctx.fillRect(0, y + 2, w, 29);
        ctx.fillStyle = '#20160f';
        ctx.fillRect(0, y, w, 2);
      }
      for (let i = 0; i < 240; i++) {
        ctx.fillStyle = (i % 7 === 0) ? 'rgba(210,226,242,0.22)' : 'rgba(28,18,10,0.22)';
        ctx.fillRect((_hash(i * 6.1) * w) | 0, (_hash(i * 2.9) * h) | 0, 18, 2);
      }
    }, 2, 2, true);
  }
  function _makeAuroraTex() {
    return _getTex('aurora_ribbon', 256, 128, (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      const vg = ctx.createLinearGradient(0, h, 0, 0);
      vg.addColorStop(0.0, 'rgba(30,210,160,0.0)');
      vg.addColorStop(0.22, 'rgba(42,225,175,0.48)');
      vg.addColorStop(0.55, 'rgba(54,165,220,0.28)');
      vg.addColorStop(1.0, 'rgba(70,100,210,0.0)');
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, w, h);
      // Vertical curtains
      for (let x = 0; x < w; x += 6) {
        const a = 0.08 + 0.22 * (0.5 + 0.5 * Math.sin(x * 0.14));
        ctx.fillStyle = 'rgba(110,255,205,' + a.toFixed(2) + ')';
        ctx.fillRect(x, h * 0.18, 3, h * 0.65);
      }
    }, 1, 1, true);
  }

  // ── Helper: Place destructible contoured prop with soldier-scale hitbox ────
  function placeProp(parent, parts, x, y, z, rotY, opts = {}) {
    const g = (typeof partsToGroup === 'function') ? partsToGroup(parts, true) : new T.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY || 0;
    if (opts.scale) g.scale.setScalar(opts.scale);
    parent.add(g);
    g.updateMatrixWorld(true);
    let ownerId = opts.ownerId || null;
    if (opts.destructible && typeof BlackRainDestructible !== 'undefined' && BlackRainDestructible.register) {
      ownerId = BlackRainDestructible.register(g, {
        kind: opts.kind || 'wood',
        hp: opts.hp || 60,
        explosive: !!opts.explosive,
        floor: 0,
        onDestroy: opts.onDestroy || null,
      });
    }
    if (opts.hitbox !== false && typeof addMeshHitbox === 'function') {
      addMeshHitbox(g, opts.kind || 'wood', 0, ownerId);
    }
    return { group: g, ownerId };
  }

  // Solid box helper for buildings / bunker walls
  function addSolidWall(parent, x, y, z, w, h, d, colorOrMat, matKind = 'concrete', noCollider = false) {
    const mat = (typeof colorOrMat === 'number')
      ? getMat('solid_' + colorOrMat + '_' + matKind, () => new T.MeshStandardMaterial({
          color: colorOrMat,
          roughness: matKind === 'metal' ? 0.42 : (matKind === 'wood' ? 0.85 : 0.88),
          metalness: matKind === 'metal' ? 0.65 : 0.05,
        }))
      : colorOrMat;
    const m = new T.Mesh(new T.BoxGeometry(w, h, d), mat);
    m.position.set(x, y + h * 0.5, z);
    m.castShadow = h > 1.2 && w < 30;
    m.receiveShadow = true;
    parent.add(m);
    if (!noCollider && typeof solids !== 'undefined' && solids[0]) {
      solids[0].push({
        l: x - w * 0.5, r: x + w * 0.5,
        n: z - d * 0.5, s: z + d * 0.5,
        base: y, top: y + h,
        kind: matKind,
      });
    }
    return m;
  }

  // ── 0. Arctic Night Sky: Glowing Full Moon, Starfield & Faint Aurora ───────
  function _buildNightSky(parent) {
    _auroraRibbons = [];
    // Full Moon aligned with keyPos [-36, 42, -28]
    const moonPos = new T.Vector3(-96, 86, -78);
    const moonDisc = new T.Mesh(
      new T.SphereGeometry(7.2, 18, 14),
      new T.MeshBasicMaterial({ color: 0xebf4ff, fog: false })
    );
    moonDisc.position.copy(moonPos);
    parent.add(moonDisc);

    // Soft additive moonlight halo corona
    const haloTex = _getTex('moon_halo', 128, 128, (ctx, w, h) => {
      const g = ctx.createRadialGradient(w / 2, h / 2, 6, w / 2, h / 2, w / 2);
      g.addColorStop(0, 'rgba(195,222,255,0.72)');
      g.addColorStop(0.35, 'rgba(115,165,230,0.28)');
      g.addColorStop(1, 'rgba(40,70,130,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }, 1, 1, true);
    const moonHalo = new T.Mesh(
      new T.PlaneGeometry(46, 46),
      new T.MeshBasicMaterial({ map: haloTex, transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false })
    );
    moonHalo.position.copy(moonPos);
    moonHalo.lookAt(0, 12, 0);
    parent.add(moonHalo);

    // Crisp Arctic starfield (460 stars)
    const starN = 460;
    const starPos = new Float32Array(starN * 3);
    const starCol = new Float32Array(starN * 3);
    for (let i = 0; i < starN; i++) {
      const az = _hash(i * 1.7 + 3) * TAU;
      const el = 0.14 + _hash(i * 2.9 + 7) * 1.28;
      const rad = 162 + _hash(i * 4.1) * 18;
      starPos[i * 3] = Math.cos(az) * Math.cos(el) * rad;
      starPos[i * 3 + 1] = Math.sin(el) * rad + 6;
      starPos[i * 3 + 2] = Math.sin(az) * Math.cos(el) * rad;
      const br = 0.55 + 0.45 * _hash(i * 5.3);
      starCol[i * 3] = br * (i % 7 === 0 ? 1.0 : 0.84);
      starCol[i * 3 + 1] = br * 0.92;
      starCol[i * 3 + 2] = br;
    }
    const starGeo = new T.BufferGeometry();
    starGeo.setAttribute('position', new T.BufferAttribute(starPos, 3));
    starGeo.setAttribute('color', new T.BufferAttribute(starCol, 3));
    const stars = new T.Points(starGeo, new T.PointsMaterial({
      size: 1.35, vertexColors: true, transparent: true, opacity: 0.88, depthWrite: false, fog: false, sizeAttenuation: true,
    }));
    parent.add(stars);

    // Faint cold Arctic Aurora Borealis ribbons high on northern horizon
    const aurTex = _makeAuroraTex();
    for (let r = 0; r < 2; r++) {
      const rGeo = new T.PlaneGeometry(170, 26, 20, 1);
      const pA = rGeo.attributes.position;
      for (let i = 0; i < pA.count; i++) {
        const x = pA.getX(i);
        pA.setZ(i, Math.sin(x * 0.045 + r * 1.7) * 18 + (x * x) * 0.0016);
      }
      rGeo.computeVertexNormals();
      const rMat = new T.MeshBasicMaterial({
        map: aurTex,
        transparent: true,
        opacity: r === 0 ? 0.34 : 0.24,
        side: T.DoubleSide,
        blending: T.AdditiveBlending,
        depthWrite: false,
        fog: false,
      });
      const rib = new T.Mesh(rGeo, rMat);
      rib.position.set(r === 0 ? 12 : -22, 62 + r * 11, -138 - r * 14);
      rib.rotation.y = r === 0 ? 0.14 : -0.18;
      rib.userData.baseOp = rMat.opacity;
      rib.userData.idx = r;
      parent.add(rib);
      _auroraRibbons.push(rib);
    }
  }

  // ── 1. Build Terrain Mesh + Swamp + Fjord + Pier + Layered Granite Cliffs ──
  function _buildSurfaceTerrain(parent) {
    const segs = 112;
    const W = 192, H = 196;
    const geo = new T.PlaneGeometry(W, H, segs, segs);
    geo.rotateX(-PI / 2);
    const pos = geo.attributes.position;
    const cols = new Float32Array(pos.count * 3);
    const cSnow = new T.Color(0xcbdcf0);
    const cShadowSnow = new T.Color(0x8ea9c9);
    const cRoad = new T.Color(0x5d6876);
    const cRoadRut = new T.Color(0x3a404a);
    const cBase = new T.Color(0x58626e);
    const cBog = new T.Color(0x1b2620);
    const cMoss = new T.Color(0x3c4b38);
    const cRock = new T.Color(0x434c58);
    const tmp = new T.Color();

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      const y = norwaySurfaceTerrainY(x, z);
      pos.setY(i, y);

      tmp.copy(cSnow);
      const n = 0.5 + 0.5 * sin(x * 0.19 + z * 0.13);
      tmp.lerp(cShadowSnow, n * 0.28);

      if (y > 4.0) tmp.lerp(cRock, clamp((y - 4.0) / 3.4, 0, 0.82));

      const rd = _roadDist(x, z);
      if (rd < 3.8) {
        const rf = clamp(1 - rd / 3.8, 0, 1);
        tmp.lerp(cRoad, rf * 0.72);
        // Tire-rut tracks along road shoulders
        if (Math.abs(rd - 1.15) < 0.45) tmp.lerp(cRoadRut, 0.45);
      }
      if (x >= NW_BASE.x0 && x <= NW_BASE.x1 && z >= NW_BASE.z0 && z <= NW_BASE.z1) {
        tmp.lerp(cBase, 0.68);
      }
      const sw = norwaySwampFactor(x, z);
      if (sw > 0.05) {
        tmp.lerp(cBog, clamp(sw * 1.15, 0, 1));
      } else {
        for (let k = 0; k < SWAMP_ISLETS.length; k++) {
          const isl = SWAMP_ISLETS[k];
          if (hypot((x - isl.x) / (isl.rx + 1.2), (z - isl.z) / (isl.rz + 1.2)) < 1) {
            tmp.lerp(cMoss, 0.58);
            break;
          }
        }
      }

      cols[i * 3] = tmp.r;
      cols[i * 3 + 1] = tmp.g;
      cols[i * 3 + 2] = tmp.b;
    }
    geo.setAttribute('color', new T.BufferAttribute(cols, 3));
    geo.computeVertexNormals();

    const snowTex = _makeSnowTexture();
    const snowBump = _makeSnowBump();
    const mat = new T.MeshStandardMaterial({
      vertexColors: true,
      map: snowTex,
      bumpMap: snowBump,
      bumpScale: 0.14,
      roughness: 0.84,
      metalness: 0.06,
    });
    const mesh = new T.Mesh(geo, mat);
    mesh.receiveShadow = true;
    parent.add(mesh);

    // Unfrozen dark reflective swamp bog water + icy shoreline rim
    const bogGeo = new T.PlaneGeometry(82, 34);
    bogGeo.rotateX(-PI / 2);
    const bogMat = new T.MeshStandardMaterial({
      color: 0x101c1a,
      roughness: 0.12,
      metalness: 0.55,
      transparent: true,
      opacity: 0.92,
    });
    const bog = new T.Mesh(bogGeo, bogMat);
    bog.position.set(-5, -0.22, 12);
    bog.rotation.y = -0.36;
    parent.add(bog);

    // Realistic Swamp Details on the 7 Islets: dead birch/alder stumps, frozen reeds, boulders & night mist
    const mStump = getMat('swamp_stump', () => new T.MeshStandardMaterial({ map: _makeBarkTex(), color: 0x625a52, roughness: 0.92 }));
    const mReed  = getMat('swamp_reed',  () => new T.MeshStandardMaterial({ color: 0x5c5b44, roughness: 0.88 }));
    const mRock  = getMat('nw_granite',  () => new T.MeshStandardMaterial({ map: _makeGraniteTex(), roughness: 0.88, metalness: 0.08 }));
    const mSnowRock = getMat('nw_snow_cap', () => new T.MeshStandardMaterial({ map: snowTex, color: 0xd8e8f8, roughness: 0.82 }));
    const mMist = new T.MeshBasicMaterial({ color: 0x5b7fa6, transparent: true, opacity: 0.12, depthWrite: false, side: T.DoubleSide });

    for (let k = 0; k < SWAMP_ISLETS.length; k++) {
      const isl = SWAMP_ISLETS[k];
      const iy = norwaySurfaceTerrainY(isl.x, isl.z);
      // Dead gnarled tree stump
      const stH = 1.1 + _hash(k * 7.1) * 1.3;
      const stump = new T.Mesh(new T.CylinderGeometry(0.11, 0.24, stH, 7), mStump);
      stump.position.set(isl.x + (k % 2 ? 0.8 : -0.7), iy + stH * 0.45, isl.z + 0.5);
      stump.rotation.set(0.12, k * 1.1, (k % 2 ? -0.18 : 0.16));
      parent.add(stump);
      // Frozen reed stalks cluster
      for (let r = 0; r < 6; r++) {
        const ra = (r / 6) * TAU + k;
        const rd = new T.Mesh(new T.CylinderGeometry(0.018, 0.03, 0.85 + (r % 3) * 0.22, 5), mReed);
        rd.position.set(isl.x + cos(ra) * (isl.rx * 0.72), iy + 0.35, isl.z + sin(ra) * (isl.rz * 0.72));
        rd.rotation.z = (r % 2 ? 0.14 : -0.14);
        parent.add(rd);
      }
      // Mossy boulder
      const bld = new T.Mesh(new T.DodecahedronGeometry(0.55 + (k % 3) * 0.18, 1), mRock);
      bld.scale.set(1.2, 0.7, 1.0);
      bld.position.set(isl.x - 0.6, iy + 0.15, isl.z - 0.5);
      parent.add(bld);
      // Subtle low-lying swamp mist patch
      const mist = new T.Mesh(new T.CircleGeometry(isl.rx * 1.7, 12), mMist);
      mist.rotation.x = -PI / 2;
      mist.position.set(isl.x, iy + 0.28, isl.z);
      parent.add(mist);
    }

    // Layered Jagged Granite Fjord Cliffs & Snow Ledges around Perimeter (instanced for low draw calls!)
    const cliffPositions = [];
    for (let z = -76; z <= 82; z += 11) {
      cliffPositions.push({ x: -86 + (_hash(z * 1.3) - 0.5) * 6, z, sx: 6.5 + _hash(z) * 4, sy: 5.5 + _hash(z * 2) * 5, sz: 7.5 + _hash(z * 3) * 4, ry: _hash(z * 5) * TAU });
      cliffPositions.push({ x: 86 + (_hash(z * 2.1) - 0.5) * 6, z, sx: 6.5 + _hash(z + 4) * 4, sy: 5.5 + _hash(z * 2 + 4) * 5, sz: 7.5 + _hash(z * 3 + 4) * 4, ry: _hash(z * 7) * TAU });
    }
    for (let x = -78; x <= 78; x += 13) {
      if (x > -24 && x < 44) continue; // keep fjord pier & base open on north
      cliffPositions.push({ x, z: -83 + (_hash(x * 1.7) - 0.5) * 4, sx: 7.5, sy: 6.5 + _hash(x * 3) * 4, sz: 6.0, ry: _hash(x * 9) * TAU });
    }
    const cliffGeo = new T.DodecahedronGeometry(1.0, 1);
    const cp = cliffGeo.attributes.position;
    for (let i = 0; i < cp.count; i++) {
      const vx = cp.getX(i), vy = cp.getY(i), vz = cp.getZ(i);
      const jag = 0.78 + 0.36 * _hash(i * 11.3);
      cp.setXYZ(i, vx * jag, vy * (vy > 0 ? 0.95 : 0.65), vz * jag);
    }
    cliffGeo.computeVertexNormals();
    const cliffMesh = new T.InstancedMesh(cliffGeo, mRock, cliffPositions.length);
    const cliffSnowGeo = new T.DodecahedronGeometry(0.84, 1);
    cliffSnowGeo.scale(1.02, 0.24, 1.02);
    cliffSnowGeo.translate(0, 0.78, 0);
    const cliffSnowMesh = new T.InstancedMesh(cliffSnowGeo, mSnowRock, cliffPositions.length);
    const dObj = new T.Object3D();
    for (let i = 0; i < cliffPositions.length; i++) {
      const c = cliffPositions[i];
      const cy = norwaySurfaceTerrainY(c.x, c.z);
      dObj.position.set(c.x, cy + c.sy * 0.22, c.z);
      dObj.rotation.set(0, c.ry, 0);
      dObj.scale.set(c.sx, c.sy, c.sz);
      dObj.updateMatrix();
      cliffMesh.setMatrixAt(i, dObj.matrix);
      cliffSnowMesh.setMatrixAt(i, dObj.matrix);
    }
    cliffMesh.instanceMatrix.needsUpdate = true;
    cliffSnowMesh.instanceMatrix.needsUpdate = true;
    parent.add(cliffMesh, cliffSnowMesh);

    // Moonlit Arctic Fjord Water in the North
    const fjordGeo = new T.PlaneGeometry(220, 48);
    fjordGeo.rotateX(-PI / 2);
    const fjordMat = new T.MeshStandardMaterial({
      color: 0x091726,
      roughness: 0.14,
      metalness: 0.62,
    });
    const fjord = new T.Mesh(fjordGeo, fjordMat);
    fjord.position.set(0, -0.32, -96);
    parent.add(fjord);

    // Detailed T-shaped Timber Fjord Pier with pilings, plank decking, bollards & warm dock lanterns
    const mPierDeck = getMat('pier_deck', () => new T.MeshStandardMaterial({ map: _makePlankTex(), roughness: 0.85 }));
    const mPiling   = getMat('pier_pile', () => new T.MeshStandardMaterial({ map: _makeBarkTex(), color: 0x382c22, roughness: 0.92 }));
    const mBollard  = getMat('pier_boll', () => new T.MeshStandardMaterial({ color: 0x262c33, metalness: 0.72, roughness: 0.42 }));
    addSolidWall(parent, 11, -0.1, -84.5, 5.6, 1.0, 17.0, mPierDeck, 'wood');
    addSolidWall(parent, 7.5, -0.1, -88.8, 13.0, 1.0, 4.4, mPierDeck, 'wood');
    // Heavy timber pilings descending into fjord water
    const pileGeo = new T.CylinderGeometry(0.22, 0.25, 2.8, 8);
    for (const [px, pz] of [
      [8.3, -78], [13.7, -78], [8.3, -82.5], [13.7, -82.5], [8.3, -86.5], [13.7, -86.5],
      [1.3, -86.8], [1.3, -90.8], [5.5, -90.8], [9.8, -90.8], [13.7, -90.8],
    ]) {
      const pl = new T.Mesh(pileGeo, mPiling);
      pl.position.set(px, 0.05, pz);
      parent.add(pl);
    }
    // Steel mooring bollards & warm glowing dock lanterns
    const mDockGlow = new T.MeshBasicMaterial({ color: 0xffc66e });
    for (const [bx, bz] of [[2.2, -90.4], [13.2, -90.4], [8.5, -79.5]]) {
      const bol = new T.Mesh(new T.CylinderGeometry(0.14, 0.18, 0.48, 8), mBollard);
      bol.position.set(bx, 1.12, bz);
      parent.add(bol);
    }
    for (const [lx, lz] of [[1.6, -87.0], [13.6, -87.0], [13.6, -77.5]]) {
      const post = new T.Mesh(new T.CylinderGeometry(0.06, 0.08, 2.4, 6), mBollard);
      post.position.set(lx, 2.1, lz);
      const lamp = new T.Mesh(new T.BoxGeometry(0.26, 0.34, 0.26), mDockGlow);
      lamp.position.set(lx, 3.25, lz);
      parent.add(post, lamp);
    }
  }

  // ── 2. Realistic Snowy Norwegian Spruce / Pine Forest (NO Cones!) ──────────
  function _buildSprucePrototype(variant) {
    const barkParts = [];
    const needleParts = [];
    const snowParts = [];

    const totalH = 8.4 + variant * 1.45;
    const baseR = 0.24 + variant * 0.035;
    const leanX = (variant - 1) * 0.18;
    const leanZ = (variant === 1 ? -0.14 : 0.11);

    // Tapered organic multi-segment trunk + root flare at snow level
    const flare = new T.CylinderGeometry(baseR * 1.05, baseR * 1.65, 1.1, 8);
    flare.translate(0, 0.55, 0);
    barkParts.push(flare);

    const segs = 4;
    const segH = totalH / segs;
    for (let s = 0; s < segs; s++) {
      const u0 = s / segs, u1 = (s + 1) / segs;
      const r0 = baseR * (1 - u0 * 0.84), r1 = baseR * (1 - u1 * 0.88);
      const cg = new T.CylinderGeometry(Math.max(0.03, r1), Math.max(0.05, r0), segH + 0.08, 7);
      cg.translate(leanX * (u0 + u1) * 0.5, (s + 0.5) * segH, leanZ * (u0 + u1) * 0.5);
      barkParts.push(cg);
    }
    // Dead lower woody stubs
    for (let st = 0; st < 3; st++) {
      const sa = st * 2.1 + variant * 1.2;
      const sb = new T.CylinderGeometry(0.025, 0.055, 0.85, 5);
      sb.rotateZ(PI * 0.42);
      sb.rotateY(sa);
      sb.translate(cos(sa) * 0.42, 1.15 + st * 0.42, sin(sa) * 0.42);
      barkParts.push(sb);
    }

    // 7 irregular overlapping tiers of drooping radial boughs (woody limb + crossed organic needle cards + snow cushion)
    const tiers = 7;
    for (let t = 0; t < tiers; t++) {
      const u = t / (tiers - 1); // 0 bottom -> 1 crown
      const ty = 1.95 + u * (totalH - 2.35);
      const tx = leanX * (ty / totalH);
      const tz = leanZ * (ty / totalH);
      const branchCount = t < 2 ? 7 : (t < 5 ? 6 : 5);
      const bLen = (2.65 - u * 1.85) * (0.94 + variant * 0.06);
      const bWid = bLen * 0.92;

      for (let b = 0; b < branchCount; b++) {
        const ang = (b / branchCount) * TAU + t * 0.68 + variant * 0.45 + (_hash(t * 17 + b * 7 + variant) - 0.5) * 0.28;
        const len = bLen * (0.82 + 0.32 * _hash(t * 23 + b * 11 + variant));
        const droop = 0.26 + (1 - u) * 0.22;

        // Woody radial branch limb
        const limb = new T.CylinderGeometry(0.02, 0.055 * (1 - u * 0.55), len * 0.78, 5);
        limb.rotateZ(PI * 0.5 + droop);
        limb.rotateY(-ang);
        limb.translate(tx + cos(ang) * len * 0.36, ty - Math.sin(droop) * len * 0.32, tz + sin(ang) * len * 0.36);
        barkParts.push(limb);

        // Organic drooping needle bough card (top horizontal-angled frond)
        const card1 = new T.PlaneGeometry(bWid * (0.85 + 0.2 * _hash(b + t)), len);
        card1.rotateX(-PI * 0.5 + droop);
        card1.translate(0, 0, len * 0.46);
        card1.rotateY(PI * 0.5 - ang);
        card1.translate(tx, ty + 0.06, tz);
        needleParts.push(card1);

        // Crossed pitched needle frond for rich 3D volume from every angle (including parachute top-down!)
        const card2 = new T.PlaneGeometry(bWid * 0.72, len * 0.92);
        card2.rotateZ(0.45);
        card2.rotateX(-PI * 0.36 + droop);
        card2.translate(0, -0.06, len * 0.44);
        card2.rotateY(PI * 0.5 - ang + 0.14);
        card2.translate(tx, ty, tz);
        needleParts.push(card2);

        // Sculpted organic snow cushion resting on upper branch surface (NOT a cone!)
        if (b % 2 === 0 || t >= 3) {
          const sGeo = new T.SphereGeometry(0.5, 6, 4, 0, TAU, 0, PI * 0.55);
          sGeo.scale(bWid * 0.56, 0.14 + (1 - u) * 0.07, len * 0.74);
          sGeo.rotateX(droop * 0.75);
          sGeo.translate(0, 0.04, len * 0.46);
          sGeo.rotateY(PI * 0.5 - ang);
          sGeo.translate(tx, ty + 0.08, tz);
          snowParts.push(sGeo);
        }
      }
    }
    // Crown leader needle spire + snow tuft
    const tip1 = new T.PlaneGeometry(1.15, 1.85);
    tip1.translate(leanX, totalH - 0.15, leanZ);
    needleParts.push(tip1);
    const tip2 = new T.PlaneGeometry(1.15, 1.85);
    tip2.rotateY(PI * 0.5);
    tip2.translate(leanX, totalH - 0.15, leanZ);
    needleParts.push(tip2);
    const tipSnow = new T.SphereGeometry(0.32, 6, 4);
    tipSnow.scale(1.0, 1.35, 1.0);
    tipSnow.translate(leanX, totalH + 0.42, leanZ);
    snowParts.push(tipSnow);

    return {
      barkGeo: _mergeGeos(barkParts),
      needleGeo: _mergeGeos(needleParts),
      snowGeo: _mergeGeos(snowParts),
    };
  }

  function _buildSnowyForest(parent) {
    const trunkMat = getMat('spruce_trunk_mat', () => new T.MeshStandardMaterial({
      map: _makeBarkTex(),
      bumpMap: _makeBarkBump(),
      bumpScale: 0.22,
      roughness: 0.94,
    }));
    const needleMat = getMat('spruce_needle_mat', () => new T.MeshStandardMaterial({
      map: _makeSpruceBoughTex(),
      alphaTest: 0.36,
      side: T.DoubleSide,
      roughness: 0.88,
      metalness: 0.02,
    }));
    const snowCapMat = getMat('spruce_snow_mat', () => new T.MeshStandardMaterial({
      map: _makeSnowTexture(),
      color: 0xdceafb,
      roughness: 0.84,
      metalness: 0.04,
    }));

    const protos = [_buildSprucePrototype(0), _buildSprucePrototype(1), _buildSprucePrototype(2)];

    let seed = 13371;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
    const buckets = [[], [], []];
    const allSpots = [];

    for (let i = 0; i < 420 && allSpots.length < 142; i++) {
      const x = -80 + rnd() * 160;
      const z = -72 + rnd() * 154;
      if (x > NW_BASE.x0 - 5 && x < NW_BASE.x1 + 5 && z > NW_BASE.z0 - 5 && z < NW_BASE.z1 + 5) continue;
      if (norwaySwampFactor(x, z) > 0.14) continue;
      if (_roadDist(x, z) < 5.6) continue;
      if (hypot(x - NW_CABIN.x, z - NW_CABIN.z) < 8.8) continue;
      if (hypot(x - NW_SPITFIRE.x, z - NW_SPITFIRE.z) < 10.2) continue;
      if (hypot(x - NW_TRUCK.x, z - NW_TRUCK.z) < 8.8) continue;
      if (hypot(x - 12, z - 66) < 8.0) continue;
      let tooClose = false;
      for (let j = 0; j < allSpots.length; j++) {
        if (hypot(x - allSpots[j].x, z - allSpots[j].z) < 5.4) { tooClose = true; break; }
      }
      if (tooClose) continue;
      const sc = 0.82 + rnd() * 0.44;
      const v = allSpots.length % 3;
      const sp = { x, z, y: norwaySurfaceTerrainY(x, z), sc, ry: rnd() * TAU };
      allSpots.push(sp);
      buckets[v].push(sp);
    }

    const d = new T.Object3D();
    for (let v = 0; v < 3; v++) {
      const list = buckets[v];
      if (!list.length) continue;
      const mTrunk  = new T.InstancedMesh(protos[v].barkGeo, trunkMat, list.length);
      const mNeedle = new T.InstancedMesh(protos[v].needleGeo, needleMat, list.length);
      const mSnow   = new T.InstancedMesh(protos[v].snowGeo, snowCapMat, list.length);
      mTrunk.castShadow = true; mTrunk.receiveShadow = true;
      mNeedle.castShadow = true; mNeedle.receiveShadow = true;
      mSnow.receiveShadow = true;

      for (let i = 0; i < list.length; i++) {
        const t = list[i];
        d.position.set(t.x, t.y - 0.22, t.z);
        d.rotation.set(0, t.ry, 0);
        d.scale.set(t.sc, t.sc, t.sc);
        d.updateMatrix();
        mTrunk.setMatrixAt(i, d.matrix);
        mNeedle.setMatrixAt(i, d.matrix);
        mSnow.setMatrixAt(i, d.matrix);
        // Contoured trunk collider (foliage excluded so bullets pass through branches cleanly)
        if (typeof solids !== 'undefined' && solids[0]) {
          const r = 0.30 * t.sc;
          solids[0].push({ l: t.x - r, r: t.x + r, n: t.z - r, s: t.z + r, base: t.y, top: t.y + 4.8 * t.sc, kind: 'wood' });
        }
      }
      mTrunk.instanceMatrix.needsUpdate = true;
      mNeedle.instanceMatrix.needsUpdate = true;
      mSnow.instanceMatrix.needsUpdate = true;
      parent.add(mTrunk, mNeedle, mSnow);
    }
  }

  // ── 3. Realistic Wooden Norwegian Forest Cabin (Enterable, Warm Night Glow) ─
  function _buildWoodenCabin(parent) {
    _chimneySmoke = [];
    const cx = NW_CABIN.x, cz = NW_CABIN.z, cy = norwaySurfaceTerrainY(cx, cz);
    const w = 6.6, d = 5.4, h = 3.15;

    const mLog    = getMat('cabin_log', () => new T.MeshStandardMaterial({ map: _makeLogWallTex(), roughness: 0.88 }));
    const mPlank  = getMat('cabin_plank', () => new T.MeshStandardMaterial({ map: _makePlankTex(), roughness: 0.86 }));
    const mStone  = getMat('cabin_stone', () => new T.MeshStandardMaterial({ map: _makeGraniteTex(), roughness: 0.92 }));
    const mRoof   = getMat('cabin_roof', () => new T.MeshStandardMaterial({ map: _makePlankTex(), color: 0x3b2c20, roughness: 0.9 }));
    const mSnow   = getMat('nw_snow_cap', () => new T.MeshStandardMaterial({ map: _makeSnowTexture(), color: 0xd8e8f8, roughness: 0.82 }));
    const mFrame  = getMat('cabin_frame', () => new T.MeshStandardMaterial({ color: 0x2c1e14, roughness: 0.85 }));
    const mWinLit = getMat('win_warm_lit', () => new T.MeshStandardMaterial({
      color: 0xffd088, emissive: 0xff9b33, emissiveIntensity: 1.55, roughness: 0.25,
    }));

    // Stone foundation plinth + wooden floor slab
    addSolidWall(parent, cx, cy - 0.35, cz, w + 0.35, 0.42, d + 0.35, mStone, 'concrete', true);
    addSolidWall(parent, cx, cy - 0.02, cz, w, 0.14, d, mPlank, 'wood', true);

    // Interlocking notched timber log walls
    addSolidWall(parent, cx, cy, cz - d / 2, w, h, 0.32, mLog, 'wood');
    addSolidWall(parent, cx - w / 2, cy, cz, 0.32, h, d, mLog, 'wood');
    addSolidWall(parent, cx + w / 2, cy, cz, 0.32, h, d, mLog, 'wood');
    // Front wall (+z) with 1.2m wide doorway (2.25m tall)
    addSolidWall(parent, cx - 1.95, cy, cz + d / 2, 2.7, h, 0.32, mLog, 'wood');
    addSolidWall(parent, cx + 1.95, cy, cz + d / 2, 2.7, h, 0.32, mLog, 'wood');
    addSolidWall(parent, cx, cy + 2.25, cz + d / 2, 1.5, h - 2.25, 0.32, mLog, 'wood');

    // Protruding notched corner log ends (classic Norwegian lafteverk timber cabin!)
    const buttGeo = new T.CylinderGeometry(0.14, 0.14, 0.56, 7);
    buttGeo.rotateZ(PI / 2);
    const buttGeoZ = new T.CylinderGeometry(0.14, 0.14, 0.56, 7);
    buttGeoZ.rotateX(PI / 2);
    for (const [bx, bz] of [[cx - w / 2, cz - d / 2], [cx + w / 2, cz - d / 2], [cx - w / 2, cz + d / 2], [cx + w / 2, cz + d / 2]]) {
      for (let row = 0; row < 8; row++) {
        const ly = cy + 0.22 + row * 0.37;
        const m1 = new T.Mesh(buttGeo, mLog); m1.position.set(bx + (bx < cx ? -0.18 : 0.18), ly, bz); parent.add(m1);
        const m2 = new T.Mesh(buttGeoZ, mLog); m2.position.set(bx, ly + 0.16, bz + (bz < cz ? -0.18 : 0.18)); parent.add(m2);
      }
    }

    // Steep pitched shingled roof with overhanging eaves, gable triangles, rafters & thick snow blanket
    const roofAng = 0.48;
    const slopeLen = 3.75;
    for (const side of [-1, 1]) {
      const rWood = new T.Mesh(new T.BoxGeometry(w + 1.4, 0.18, slopeLen), mRoof);
      rWood.position.set(cx, cy + h + 0.72, cz + side * 1.52);
      rWood.rotation.x = side * roofAng;
      rWood.castShadow = true;
      parent.add(rWood);

      const rSnow = new T.Mesh(new T.BoxGeometry(w + 1.5, 0.26, slopeLen + 0.12), mSnow);
      rSnow.position.set(cx, cy + h + 0.90, cz + side * 1.54);
      rSnow.rotation.x = side * roofAng;
      rSnow.receiveShadow = true;
      parent.add(rSnow);
    }
    // Ridge beam
    const ridge = new T.Mesh(new T.CylinderGeometry(0.14, 0.14, w + 1.7, 7), mFrame);
    ridge.rotation.z = PI / 2;
    ridge.position.set(cx, cy + h + 1.58, cz);
    parent.add(ridge);
    // Triangular timber gable ends
    const gableShape = new T.Shape();
    gableShape.moveTo(-d / 2, 0); gableShape.lineTo(d / 2, 0); gableShape.lineTo(0, 1.58); gableShape.closePath();
    const gableGeo = new T.ExtrudeGeometry(gableShape, { depth: 0.24, bevelEnabled: false });
    gableGeo.rotateY(PI / 2);
    for (const gx of [cx - w / 2 - 0.12, cx + w / 2 - 0.12]) {
      const gb = new T.Mesh(gableGeo, mLog);
      gb.position.set(gx, cy + h, cz);
      parent.add(gb);
    }

    // Recessed mullioned windows with warm glowing night panes
    const addLitWindow = (wx, wy, wz, rotY) => {
      const wg = new T.Group();
      wg.position.set(wx, wy, wz);
      wg.rotation.y = rotY;
      const pane = new T.Mesh(new T.BoxGeometry(1.12, 0.92, 0.08), mWinLit);
      wg.add(pane);
      const frTop = new T.Mesh(new T.BoxGeometry(1.28, 0.10, 0.18), mFrame); frTop.position.y = 0.50;
      const frBot = new T.Mesh(new T.BoxGeometry(1.32, 0.12, 0.24), mFrame); frBot.position.y = -0.50;
      const frL   = new T.Mesh(new T.BoxGeometry(0.10, 1.04, 0.18), mFrame); frL.position.x = -0.58;
      const frR   = new T.Mesh(new T.BoxGeometry(0.10, 1.04, 0.18), mFrame); frR.position.x = 0.58;
      const mulV  = new T.Mesh(new T.BoxGeometry(0.06, 0.92, 0.14), mFrame);
      const mulH  = new T.Mesh(new T.BoxGeometry(1.12, 0.06, 0.14), mFrame);
      wg.add(frTop, frBot, frL, frR, mulV, mulH);
      parent.add(wg);
    };
    addLitWindow(cx - 1.95, cy + 1.55, cz + d / 2 + 0.12, 0);
    addLitWindow(cx + 1.95, cy + 1.55, cz + d / 2 + 0.12, 0);
    addLitWindow(cx - w / 2 - 0.12, cy + 1.55, cz, PI / 2);
    addLitWindow(cx + w / 2 + 0.12, cy + 1.55, cz, PI / 2);

    // Covered wooden entrance porch + steps + warm glowing porch lantern
    addSolidWall(parent, cx, cy - 0.06, cz + d / 2 + 1.05, 2.8, 0.18, 1.9, mPlank, 'wood', true);
    for (const px of [cx - 1.2, cx + 1.2]) {
      const post = new T.Mesh(new T.CylinderGeometry(0.09, 0.10, 2.45, 7), mFrame);
      post.position.set(px, cy + 1.22, cz + d / 2 + 1.85);
      parent.add(post);
    }
    const pRoof = new T.Mesh(new T.BoxGeometry(3.0, 0.18, 2.2), mSnow);
    pRoof.position.set(cx, cy + 2.52, cz + d / 2 + 1.05);
    pRoof.rotation.x = 0.22;
    parent.add(pRoof);
    const lantern = new T.Mesh(new T.BoxGeometry(0.22, 0.30, 0.22), mWinLit);
    lantern.position.set(cx + 0.92, cy + 2.15, cz + d / 2 + 0.45);
    parent.add(lantern);

    // Stone Chimney + drifting woodsmoke puffs
    addSolidWall(parent, cx - 2.1, cy + h, cz - 1.4, 0.85, 2.35, 0.85, mStone, 'brick', true);
    const chCap = new T.Mesh(new T.BoxGeometry(1.02, 0.14, 1.02), mStone);
    chCap.position.set(cx - 2.1, cy + h + 2.4, cz - 1.4);
    parent.add(chCap);
    const chSmGeo = new T.SphereGeometry(0.36, 7, 5);
    for (let i = 0; i < 5; i++) {
      const sm = new T.Mesh(chSmGeo, new T.MeshBasicMaterial({ color: 0x7c8ea4, transparent: true, opacity: 0.26, depthWrite: false }));
      sm.userData = { phase: i / 5, bx: cx - 2.1, by: cy + h + 2.5, bz: cz - 1.4 };
      parent.add(sm);
      _chimneySmoke.push(sm);
    }

    // Cast-iron wood stove inside cabin
    const mIron = getMat('cabin_iron', () => new T.MeshStandardMaterial({ color: 0x22252a, metalness: 0.72, roughness: 0.48 }));
    const stove = new T.Mesh(new T.BoxGeometry(0.68, 0.78, 0.62), mIron);
    stove.position.set(cx - 2.0, cy + 0.48, cz - 1.4);
    const sPipe = new T.Mesh(new T.CylinderGeometry(0.08, 0.08, 2.6, 8), mIron);
    sPipe.position.set(cx - 2.0, cy + 2.1, cz - 1.4);
    const emberSlot = new T.Mesh(new T.BoxGeometry(0.26, 0.12, 0.04), new T.MeshBasicMaterial({ color: 0xff6a18 }));
    emberSlot.position.set(cx - 2.0, cy + 0.45, cz - 1.08);
    parent.add(stove, sPipe, emberSlot);

    // Interior furniture (soldier-scale + trimesh hitboxes + GMod destructible!)
    if (typeof BlackRainModels !== 'undefined') {
      placeProp(parent, BlackRainModels.buildTable(), cx + 1.25, cy + 0.12, cz - 1.0, 0.1, { destructible: true, kind: 'wood', hp: 45 });
      placeProp(parent, BlackRainModels.buildChair(), cx + 0.25, cy + 0.12, cz - 1.0, 1.4, { destructible: true, kind: 'wood', hp: 30 });
      placeProp(parent, BlackRainModels.buildCot(), cx - 1.8, cy + 0.12, cz + 0.85, 0, { destructible: true, kind: 'wood', hp: 50 });
      placeProp(parent, BlackRainModels.buildAmmoCrate(), cx - 2.3, cy + 0.12, cz + 1.8, 0.3, { destructible: true, kind: 'wood', hp: 40 });
      placeProp(parent, BlackRainModels.buildWorkLamp(), cx + 2.35, cy + 0.12, cz + 1.5, -0.8, { destructible: true, kind: 'metal', hp: 35 });
    }
    // Single warm cabin/porch PointLight illuminating interior and snowy porch
    if (typeof BlackRainPerf !== 'undefined') BlackRainPerf.registerWorldLight(0xffa448, 4.4, 17, 1.45, cx + 0.4, cy + 2.25, cz + d / 2 + 0.35);
    else { const warm = new T.PointLight(0xffa448, 4.4, 17, 1.45); warm.position.set(cx + 0.4, cy + 2.25, cz + d / 2 + 0.35); parent.add(warm); }
  }

  // ── 4. Realistic Crashed WWII Spitfire Wreckage + Campfire ─────────────────
  function _buildSpitfireAndCampfire(parent) {
    const sx = NW_SPITFIRE.x, sz = NW_SPITFIRE.z, sy = norwaySurfaceTerrainY(sx, sz);
    const spit = new T.Group();
    spit.position.set(sx, sy + 0.48, sz);
    spit.rotation.set(0.15, 0.65, -0.20);

    const mCamo   = getMat('spit_camo_mat', () => new T.MeshStandardMaterial({ map: _makeSpitCamoTex(), roughness: 0.52, metalness: 0.34 }));
    const mBelly  = new T.MeshStandardMaterial({ color: 0x7c8e8a, roughness: 0.58, metalness: 0.32 });
    const mDark   = new T.MeshStandardMaterial({ color: 0x222629, roughness: 0.48, metalness: 0.62 });
    const mFrame  = new T.MeshStandardMaterial({ color: 0x2b3228, roughness: 0.55, metalness: 0.42 });
    const mGlass  = new T.MeshStandardMaterial({ color: 0x8bb6d4, roughness: 0.14, metalness: 0.35, transparent: true, opacity: 0.58 });
    const mRed    = new T.MeshStandardMaterial({ color: 0x9c2824, roughness: 0.5 });
    const mBlue   = new T.MeshStandardMaterial({ color: 0x1a3b70, roughness: 0.5 });
    const mWhite  = new T.MeshStandardMaterial({ color: 0xe6e8ec, roughness: 0.55 });
    const mYellow = new T.MeshStandardMaterial({ color: 0xd9a826, roughness: 0.52 });

    // Sculpted multi-station tapered Spitfire fuselage (LatheGeometry along Z)
    const fusePts = [
      new T.Vector2(0.01, -5.65),
      new T.Vector2(0.28, -5.10), // spinner base
      new T.Vector2(0.46, -4.30), // Merlin engine cowling
      new T.Vector2(0.60, -2.80),
      new T.Vector2(0.64, -1.10), // cockpit forward
      new T.Vector2(0.58,  0.60), // cockpit aft
      new T.Vector2(0.44,  2.40),
      new T.Vector2(0.28,  4.10),
      new T.Vector2(0.14,  5.00), // tail cone
      new T.Vector2(0.01,  5.25),
    ];
    const fuseGeo = new T.LatheGeometry(fusePts, 16);
    fuseGeo.rotateX(PI / 2);
    fuseGeo.scale(0.86, 1.06, 1.0); // tall oval WWII fighter cross-section
    const fuse = new T.Mesh(fuseGeo, mCamo);
    fuse.castShadow = true;
    spit.add(fuse);

    // Under-belly radiator scoop + carburettor chin intake
    const rad = new T.Mesh(new T.BoxGeometry(0.52, 0.34, 1.15), mBelly);
    rad.position.set(0.32, -0.52, -0.75);
    spit.add(rad);
    const chin = new T.Mesh(new T.BoxGeometry(0.28, 0.24, 0.72), mDark);
    chin.position.set(0, -0.48, -3.55);
    spit.add(chin);

    // 6-stack Merlin exhaust manifolds on both sides of nose
    for (const side of [-1, 1]) {
      for (let e = 0; e < 6; e++) {
        const ex = new T.Mesh(new T.CylinderGeometry(0.036, 0.042, 0.24, 6), mDark);
        ex.rotation.z = side * 1.15;
        ex.rotation.y = side * -0.35;
        ex.position.set(side * 0.48, 0.08, -3.85 + e * 0.22);
        spit.add(ex);
      }
    }

    // Red/white nose spinner & 3 curved/bent crash propeller blades
    const spin = new T.Mesh(new T.ConeGeometry(0.29, 0.78, 12), mRed);
    spin.rotation.x = -PI / 2;
    spin.position.z = -5.42;
    spit.add(spin);
    const spinBand = new T.Mesh(new T.CylinderGeometry(0.25, 0.29, 0.16, 12), mWhite);
    spinBand.rotation.x = PI / 2;
    spinBand.position.z = -5.12;
    spit.add(spinBand);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU + 0.45;
      const blade = new T.Mesh(new T.BoxGeometry(0.18, 1.48, 0.045), mDark);
      blade.position.set(cos(a) * 0.72, sin(a) * 0.72, -5.18);
      blade.rotation.z = a - PI / 2;
      blade.rotation.x = i === 1 ? 0.58 : (i === 2 ? -0.32 : 0.18); // bent from snow impact
      spit.add(blade);
      const yTip = new T.Mesh(new T.BoxGeometry(0.17, 0.16, 0.05), mYellow);
      yTip.position.set(0, 0.66, 0);
      blade.add(yTip);
    }

    // Iconic Elliptical Spitfire Wings (true extruded elliptical planform!)
    function makeEllipticalWing(span, chord, side) {
      const sh = new T.Shape();
      sh.moveTo(0, -chord * 0.42);
      sh.bezierCurveTo(side * span * 0.42, -chord * 0.52, side * span * 0.88, -chord * 0.36, side * span, -chord * 0.04);
      sh.bezierCurveTo(side * span * 0.92, chord * 0.38, side * span * 0.48, chord * 0.55, 0, chord * 0.50);
      sh.closePath();
      const wg = new T.ExtrudeGeometry(sh, { depth: 0.15, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.04, bevelSegments: 2 });
      wg.rotateX(PI / 2);
      return wg;
    }
    const wingL = new T.Mesh(makeEllipticalWing(4.95, 2.15, -1), mCamo);
    wingL.position.set(-0.35, -0.14, -1.15);
    wingL.rotation.z = 0.09;
    wingL.castShadow = true;
    spit.add(wingL);

    const wingR = new T.Mesh(makeEllipticalWing(4.45, 2.05, 1), mCamo);
    wingR.position.set(0.35, -0.26, -1.05);
    wingR.rotation.set(0.12, -0.14, -0.25); // cracked & drooping from impact
    wingR.castShadow = true;
    spit.add(wingR);

    // 20mm Hispano wing cannon barrels
    for (const cxW of [-2.05, 1.95]) {
      const can = new T.Mesh(new T.CylinderGeometry(0.032, 0.04, 1.1, 6), mDark);
      can.rotation.x = PI / 2;
      can.position.set(cxW, -0.24, -2.25);
      spit.add(can);
    }

    // Authentic 4-ring RAF Roundels on upper wings
    for (const [wx, wy, wz] of [[-3.1, 0.09, -1.15], [2.75, -0.58, -1.02]]) {
      const rY = new T.Mesh(new T.CylinderGeometry(0.64, 0.64, 0.02, 16), mYellow); rY.position.set(wx, wy, wz); spit.add(rY);
      const rB = new T.Mesh(new T.CylinderGeometry(0.54, 0.54, 0.028, 16), mBlue);  rB.position.set(wx, wy + 0.005, wz); spit.add(rB);
      const rW = new T.Mesh(new T.CylinderGeometry(0.34, 0.34, 0.034, 16), mWhite); rW.position.set(wx, wy + 0.01, wz); spit.add(rW);
      const rR = new T.Mesh(new T.CylinderGeometry(0.17, 0.17, 0.04, 16), mRed);    rR.position.set(wx, wy + 0.015, wz); spit.add(rR);
    }

    // Framed Glass Cockpit Canopy + visible pilot seat & instrument coaming
    const seat = new T.Mesh(new T.BoxGeometry(0.46, 0.56, 0.42), mDark);
    seat.position.set(0, 0.25, 0.12);
    spit.add(seat);
    const canopy = new T.Mesh(new T.SphereGeometry(0.50, 14, 9, 0, TAU, 0, PI * 0.56), mGlass);
    canopy.scale.set(0.84, 0.92, 2.05);
    canopy.position.set(0, 0.40, -0.18);
    spit.add(canopy);
    for (const fz of [-0.82, -0.25, 0.36]) {
      const rib = new T.Mesh(new T.TorusGeometry(0.42, 0.032, 6, 12, PI), mFrame);
      rib.position.set(0, 0.42, fz);
      spit.add(rib);
    }

    // Curved Spitfire Vertical Tail Fin + Elliptical Horizontal Stabilizers + RAF Fin Flash
    const finSh = new T.Shape();
    finSh.moveTo(0, 0); finSh.lineTo(1.35, 0);
    finSh.bezierCurveTo(1.42, 0.95, 0.92, 1.72, 0.42, 1.65);
    finSh.bezierCurveTo(0.12, 1.35, 0.02, 0.65, 0, 0);
    const finGeo = new T.ExtrudeGeometry(finSh, { depth: 0.11, bevelEnabled: false });
    finGeo.rotateY(-PI / 2);
    const fin = new T.Mesh(finGeo, mCamo);
    fin.position.set(0.055, 0.18, 3.65);
    spit.add(fin);
    const stabL = new T.Mesh(makeEllipticalWing(1.65, 0.88, -1), mCamo);
    stabL.position.set(-0.1, 0.24, 4.35); spit.add(stabL);
    const stabR = new T.Mesh(makeEllipticalWing(1.65, 0.88, 1), mCamo);
    stabR.position.set(0.1, 0.24, 4.35); spit.add(stabR);

    parent.add(spit);
    spit.updateMatrixWorld(true);
    if (typeof addMeshHitbox === 'function') addMeshHitbox(spit, 'metal', 0, null);

    // Plowed snow crash trench & scattered torn metal wreckage plates
    const mSnow = getMat('nw_snow_cap', () => new T.MeshStandardMaterial({ map: _makeSnowTexture(), color: 0xd8e8f8, roughness: 0.84 }));
    for (let i = 0; i < 4; i++) {
      const mound = new T.Mesh(new T.SphereGeometry(1.1 + i * 0.22, 8, 6), mSnow);
      mound.scale.set(1.3, 0.42, 1.6);
      mound.position.set(sx - 2.6 + i * 0.7, sy + 0.08, sz - 3.2 - i * 0.6);
      parent.add(mound);
    }
    for (const [dx, dz, ry] of [[3.2, 1.8, 0.4], [-3.8, 2.4, 1.8], [1.6, -4.4, 2.5]]) {
      const plate = new T.Mesh(new T.BoxGeometry(0.95, 0.06, 0.65), mCamo);
      plate.position.set(sx + dx, norwaySurfaceTerrainY(sx + dx, sz + dz) + 0.08, sz + dz);
      plate.rotation.set(0.18, ry, 0.14);
      parent.add(plate);
    }

    // Rising crash smoke puffs (pooled)
    _spitSmokePuffs = [];
    const smGeo = new T.SphereGeometry(0.58, 8, 6);
    for (let i = 0; i < 8; i++) {
      const smMat = new T.MeshBasicMaterial({ color: 0x22262c, transparent: true, opacity: 0.44, depthWrite: false });
      const sm = new T.Mesh(smGeo, smMat);
      sm.position.set(sx - 1.2, sy + 1.0 + i * 0.7, sz - 1.2);
      sm.userData.phase = i / 8;
      parent.add(sm);
      _spitSmokePuffs.push(sm);
    }

    // Detailed Burning Campfire beside the Spitfire (warm night centerpiece!)
    const fx = NW_CAMPFIRE.x, fz = NW_CAMPFIRE.z, fy = norwaySurfaceTerrainY(fx, fz);
    const fireGrp = new T.Group();
    fireGrp.position.set(fx, fy, fz);
    const mStone = getMat('nw_granite', () => new T.MeshStandardMaterial({ map: _makeGraniteTex(), roughness: 0.9 }));
    const mLog   = new T.MeshStandardMaterial({ map: _makeBarkTex(), color: 0x2b1b12, roughness: 0.95 });
    const mEmber = new T.MeshStandardMaterial({ color: 0xff4510, emissive: 0xff4a0a, emissiveIntensity: 2.2, roughness: 0.8 });

    // Glowing ember bed
    const emberBed = new T.Mesh(new T.CylinderGeometry(0.54, 0.62, 0.14, 12), mEmber);
    emberBed.position.y = 0.07;
    fireGrp.add(emberBed);

    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      const st = new T.Mesh(new T.DodecahedronGeometry(0.18 + (i % 3) * 0.03, 0), mStone);
      st.scale.set(1.15, 0.78, 1.0);
      st.position.set(cos(a) * 0.68, 0.11, sin(a) * 0.68);
      fireGrp.add(st);
    }
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      const lg = new T.Mesh(new T.CylinderGeometry(0.065, 0.085, 0.98, 7), mLog);
      lg.position.set(cos(a) * 0.16, 0.22, sin(a) * 0.16);
      lg.rotation.set(sin(a) * 0.75, a, cos(a) * 0.75);
      fireGrp.add(lg);
    }
    _campfireFlames = [];
    const flGeo = new T.ConeGeometry(0.24, 0.92, 7);
    const flColors = [0xff550e, 0xff981c, 0xffe466];
    for (let i = 0; i < 6; i++) {
      const fm = new T.Mesh(flGeo, new T.MeshBasicMaterial({
        color: flColors[i % 3], transparent: true, opacity: 0.88, blending: T.AdditiveBlending, depthWrite: false,
      }));
      fm.position.set(cos(i * 1.15) * 0.16, 0.48, sin(i * 1.15) * 0.16);
      fm.userData.idx = i;
      fireGrp.add(fm);
      _campfireFlames.push(fm);
    }
    // Rising glowing ember sparks
    _campfireSparks = [];
    const spGeo = new T.BoxGeometry(0.05, 0.05, 0.05);
    const spMat = new T.MeshBasicMaterial({ color: 0xffc655 });
    for (let i = 0; i < 12; i++) {
      const sp = new T.Mesh(spGeo, spMat);
      sp.userData = { phase: i / 12, ang: i * 1.7 };
      fireGrp.add(sp);
      _campfireSparks.push(sp);
    }
    parent.add(fireGrp);
    if (typeof BlackRainPerf !== 'undefined') {
      fireGrp.updateMatrixWorld(true);
      const _cfW = fireGrp.localToWorld(new T.Vector3(0, 1.25, 0));
      _campfireLight = BlackRainPerf.registerWorldLight(0xff7d24, 5.8, 24, 1.45, _cfW.x, _cfW.y, _cfW.z);
    } else {
      _campfireLight = new T.PointLight(0xff7d24, 5.8, 24, 1.45);
      _campfireLight.position.set(0, 1.25, 0);
      fireGrp.add(_campfireLight);
    }
  }

  // ── 5. Realistic Snow-Stuck Military Truck (Opel Blitz) with Night Headlights ─
  function _buildStuckTruck(parent) {
    const tx = NW_TRUCK.x, tz = NW_TRUCK.z, ty = norwaySurfaceTerrainY(tx, tz);
    const truck = new T.Group();
    truck.position.set(tx, ty + 0.12, tz);
    truck.rotation.set(0.06, -0.55, 0.12);

    const mBody   = getMat('truck_body', () => new T.MeshStandardMaterial({ map: _makeCorrugatedTex(), color: 0x4b564b, roughness: 0.62, metalness: 0.36 }));
    const mDark   = new T.MeshStandardMaterial({ color: 0x202428, roughness: 0.58, metalness: 0.62 });
    const mCanvas = new T.MeshStandardMaterial({ color: 0x676959, roughness: 0.92 });
    const mWood   = getMat('truck_wood', () => new T.MeshStandardMaterial({ map: _makePlankTex(), color: 0x6a5844, roughness: 0.88 }));
    const mTire   = new T.MeshStandardMaterial({ color: 0x16191c, roughness: 0.92 });
    const mHub    = new T.MeshStandardMaterial({ color: 0x495149, roughness: 0.55, metalness: 0.45 });
    const mGlass  = new T.MeshStandardMaterial({ color: 0x6c8ca3, roughness: 0.16, metalness: 0.42, transparent: true, opacity: 0.72 });
    const mLamp   = new T.MeshBasicMaterial({ color: 0xfff0c4 });

    // Ladder chassis + heavy steel front bumper with tow hooks
    const chassis = new T.Mesh(new T.BoxGeometry(1.92, 0.30, 5.9), mDark);
    chassis.position.set(0, 0.68, 0); truck.add(chassis);
    const bumper = new T.Mesh(new T.BoxGeometry(2.18, 0.22, 0.18), mDark);
    bumper.position.set(0, 0.72, -3.02); truck.add(bumper);

    // Sculpted tapered engine hood + louvered radiator grille + curved front fenders
    const hood = new T.Mesh(new T.BoxGeometry(1.48, 0.92, 1.58), mBody);
    hood.position.set(0, 1.32, -2.08); hood.castShadow = true; truck.add(hood);
    const grille = new T.Mesh(new T.BoxGeometry(1.18, 0.76, 0.10), mDark);
    grille.position.set(0, 1.28, -2.88); truck.add(grille);
    for (let g = 0; g < 6; g++) {
      const slat = new T.Mesh(new T.BoxGeometry(1.06, 0.04, 0.13), mHub);
      slat.position.set(0, 1.00 + g * 0.11, -2.90); truck.add(slat);
    }
    for (const side of [-1, 1]) {
      const fend = new T.Mesh(new T.CylinderGeometry(0.56, 0.56, 0.42, 10, 1, false, 0, PI), mBody);
      fend.rotation.z = PI / 2;
      fend.position.set(side * 0.96, 0.72, -2.05);
      truck.add(fend);
      // Glowing Headlight housing + volumetric night beam cone!
      const hlPod = new T.Mesh(new T.CylinderGeometry(0.14, 0.12, 0.22, 10), mDark);
      hlPod.rotation.x = PI / 2;
      hlPod.position.set(side * 0.82, 1.08, -2.86);
      truck.add(hlPod);
      const hlLens = new T.Mesh(new T.CircleGeometry(0.12, 10), mLamp);
      hlLens.rotation.y = PI;
      hlLens.position.set(side * 0.82, 1.08, -2.98);
      truck.add(hlLens);

      const beamGeo = new T.ConeGeometry(2.6, 17, 12, 1, true);
      beamGeo.translate(0, -8.5, 0);
      beamGeo.rotateX(PI / 2);
      const beam = new T.Mesh(beamGeo, new T.MeshBasicMaterial({
        color: 0xffe8b0, transparent: true, opacity: 0.13, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending,
      }));
      beam.position.set(side * 0.82, 1.08, -3.0);
      beam.rotation.x = 0.08;
      truck.add(beam);
    }
    // Single headlight virtual PointLight illuminating the snowy crossroads ahead
    if (typeof BlackRainPerf !== 'undefined') {
      truck.updateMatrixWorld(true);
      const _hlW = truck.localToWorld(new T.Vector3(0, 1.2, -5.2));
      BlackRainPerf.registerWorldLight(0xffe2a4, 4.6, 20, 1.5, _hlW.x, _hlW.y, _hlW.z);
    } else {
      const hlLight = new T.PointLight(0xffe2a4, 4.6, 20, 1.5);
      hlLight.position.set(0, 1.2, -5.2);
      truck.add(hlLight);
    }

    // Detailed Cab + split windshield + wipers + side mirrors
    const cab = new T.Mesh(new T.BoxGeometry(2.04, 1.58, 1.38), mBody);
    cab.position.set(0, 1.64, -0.72); cab.castShadow = true; truck.add(cab);
    const cabRoof = new T.Mesh(new T.BoxGeometry(2.12, 0.14, 1.46), mBody);
    cabRoof.position.set(0, 2.46, -0.72); truck.add(cabRoof);
    const wind = new T.Mesh(new T.BoxGeometry(1.78, 0.56, 0.08), mGlass);
    wind.position.set(0, 1.94, -1.42); truck.add(wind);
    const wDiv = new T.Mesh(new T.BoxGeometry(0.06, 0.58, 0.10), mDark);
    wDiv.position.set(0, 1.94, -1.43); truck.add(wDiv);

    // Timber-slat cargo bed + arched canvas hoops + canvas cover + ammo crates & red fuel drum inside
    const bed = new T.Mesh(new T.BoxGeometry(2.26, 0.74, 3.55), mWood);
    bed.position.set(0, 1.24, 1.35); bed.castShadow = true; truck.add(bed);
    const canopy = new T.Mesh(new T.CylinderGeometry(1.13, 1.13, 3.40, 12, 1, true, 0, PI), mCanvas);
    canopy.rotation.z = PI / 2;
    canopy.rotation.y = PI / 2;
    canopy.position.set(0, 1.68, 1.35);
    canopy.castShadow = true;
    truck.add(canopy);
    for (let r = 0; r < 4; r++) {
      const rib = new T.Mesh(new T.TorusGeometry(1.11, 0.032, 6, 12, PI), mDark);
      rib.position.set(0, 1.68, -0.25 + r * 1.05);
      truck.add(rib);
    }
    const cargoCrate = new T.Mesh(new T.BoxGeometry(0.95, 0.62, 0.95), mWood);
    cargoCrate.position.set(-0.42, 1.82, 2.25); truck.add(cargoCrate);
    const cargoDrum = new T.Mesh(new T.CylinderGeometry(0.30, 0.30, 0.86, 10), new T.MeshStandardMaterial({ color: 0x9c2824, roughness: 0.5, metalness: 0.35 }));
    cargoDrum.position.set(0.52, 1.92, 2.35); truck.add(cargoDrum);

    // 6 treaded rubber wheels (front pair + dual rear axle) deeply buried in snowdrifts
    const wheelGeo = new T.CylinderGeometry(0.49, 0.49, 0.32, 14);
    wheelGeo.rotateZ(PI / 2);
    const hubGeo = new T.CylinderGeometry(0.24, 0.24, 0.35, 10);
    hubGeo.rotateZ(PI / 2);
    for (const [wx, wz] of [[-1.02, -2.02], [1.02, -2.02], [-1.06, 1.32], [1.06, 1.32], [-0.74, 1.32], [0.74, 1.32]]) {
      const wh = new T.Mesh(wheelGeo, mTire); wh.position.set(wx, 0.46, wz); truck.add(wh);
      const hb = new T.Mesh(hubGeo, mHub); hb.position.set(wx, 0.46, wz); truck.add(hb);
    }

    // Sculpted snowbanks piled against stuck front & rear wheels
    const mSnow = getMat('nw_snow_cap', () => new T.MeshStandardMaterial({ map: _makeSnowTexture(), color: 0xd8e8f8, roughness: 0.84 }));
    for (const [sxB, szB, scX, scZ] of [[-0.95, -2.25, 1.5, 1.3], [0.85, -2.15, 1.2, 1.1], [-1.1, 1.4, 1.2, 1.4]]) {
      const bank = new T.Mesh(new T.SphereGeometry(1.15, 9, 7), mSnow);
      bank.scale.set(scX, 0.48, scZ);
      bank.position.set(sxB, 0.20, szB);
      truck.add(bank);
    }

    parent.add(truck);
    truck.updateMatrixWorld(true);
    let truckOwner = null;
    if (typeof BlackRainDestructible !== 'undefined' && BlackRainDestructible.register) {
      truckOwner = BlackRainDestructible.register(truck, { kind: 'metal', hp: 160, explosive: true, floor: 0 });
    }
    if (typeof addMeshHitbox === 'function') addMeshHitbox(truck, 'metal', 0, truckOwner);

    // Wooden crossroads signpost + sandbag cover + explosive barrel
    addSolidWall(parent, tx - 5.2, ty, tz + 4.0, 0.18, 2.5, 0.18, mWood, 'wood');
    const signBoard = new T.Mesh(new T.BoxGeometry(1.25, 0.28, 0.08), mWood);
    signBoard.position.set(tx - 4.7, ty + 2.25, tz + 4.0);
    signBoard.rotation.y = 0.35;
    parent.add(signBoard);
    if (typeof BlackRainModels !== 'undefined') {
      placeProp(parent, BlackRainModels.buildSandbagWall(), tx + 3.8, ty, tz - 3.2, 0.7, { destructible: true, kind: 'concrete', hp: 110 });
      placeProp(parent, BlackRainModels.buildBarrelDrum(true), tx - 2.6, ty, tz + 2.4, 0, { destructible: true, kind: 'metal', hp: 40, explosive: true });
    }
  }

  // ── 6. Realistic Fortified Military Base, MG Watchtower & Flak 38 AA Gun ───
  function _buildBaseBuilding(parent, x, y, z, w, h, d, wallMat, roofMat, opts = {}) {
    addSolidWall(parent, x, y, z, w, h, d, wallMat, opts.kind || 'concrete');
    const mSnow = getMat('nw_snow_cap', () => new T.MeshStandardMaterial({ map: _makeSnowTexture(), color: 0xd8e8f8, roughness: 0.84 }));
    const mWinLit = getMat('win_warm_lit', () => new T.MeshStandardMaterial({ color: 0xffd088, emissive: 0xff9b33, emissiveIntensity: 1.55, roughness: 0.25 }));
    const mWinDark = getMat('win_dark', () => new T.MeshStandardMaterial({ color: 0x162230, roughness: 0.25, metalness: 0.45 }));
    const mFrame = getMat('base_frame', () => new T.MeshStandardMaterial({ color: 0x262b30, roughness: 0.7, metalness: 0.4 }));

    // Pitched or overhanging roof with snow drift
    const roofBase = new T.Mesh(new T.BoxGeometry(w + 0.8, 0.32, d + 0.8), roofMat);
    roofBase.position.set(x, y + h + 0.16, z);
    parent.add(roofBase);
    const roofSnow = new T.Mesh(new T.BoxGeometry(w + 0.65, 0.24, d + 0.65), mSnow);
    roofSnow.position.set(x, y + h + 0.40, z);
    roofSnow.receiveShadow = true;
    parent.add(roofSnow);

    // Chimney / roof exhaust vent
    const vent = new T.Mesh(new T.CylinderGeometry(0.24, 0.28, 1.35, 8), mFrame);
    vent.position.set(x + w * 0.28, y + h + 0.95, z - d * 0.22);
    parent.add(vent);

    // Recessed windows along front (+z) and back (-z), some warmly lit in the night!
    const winCount = Math.max(2, Math.floor(w / 3.4));
    for (let i = 0; i < winCount; i++) {
      const wx = x - w * 0.36 + (winCount > 1 ? (i / (winCount - 1)) * w * 0.72 : 0);
      const isLit = ((i + Math.round(x)) % 2 === 0) && !opts.allDark;
      const wm = isLit ? mWinLit : mWinDark;
      const wf = new T.Mesh(new T.BoxGeometry(1.15, 0.92, 0.14), mFrame);
      wf.position.set(wx, y + h * 0.56, z + d * 0.5 + 0.04);
      const wp = new T.Mesh(new T.BoxGeometry(0.96, 0.74, 0.18), wm);
      wp.position.set(wx, y + h * 0.56, z + d * 0.5 + 0.05);
      parent.add(wf, wp);
    }
    // Recessed heavy steel door
    const door = new T.Mesh(new T.BoxGeometry(1.18, 2.15, 0.16), mFrame);
    door.position.set(x, y + 1.08, z + d * 0.5 + 0.05);
    parent.add(door);
  }

  function _buildFloodlightPole(parent, x, y, z, aimX, aimZ, withLight = false) {
    const mPole = getMat('base_frame', () => new T.MeshStandardMaterial({ color: 0x262b30, roughness: 0.65, metalness: 0.55 }));
    const mBulb = new T.MeshBasicMaterial({ color: 0xffe8b8 });
    const pole = new T.Mesh(new T.CylinderGeometry(0.08, 0.12, 6.2, 7), mPole);
    pole.position.set(x, y + 3.1, z);
    parent.add(pole);
    const arm = new T.Mesh(new T.BoxGeometry(0.85, 0.10, 0.12), mPole);
    arm.position.set(x, y + 6.1, z);
    const lamp = new T.Mesh(new T.BoxGeometry(0.42, 0.24, 0.34), mBulb);
    lamp.position.set(x, y + 5.98, z);
    parent.add(arm, lamp);
    // Volumetric downward night floodlight cone
    const cGeo = new T.ConeGeometry(4.4, 7.6, 10, 1, true);
    cGeo.translate(0, -3.8, 0);
    const cone = new T.Mesh(cGeo, new T.MeshBasicMaterial({
      color: 0xffe4ad, transparent: true, opacity: 0.085, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending,
    }));
    cone.position.set(x, y + 5.95, z);
    parent.add(cone);
    if (withLight) {
      if (typeof BlackRainPerf !== 'undefined') BlackRainPerf.registerWorldLight(0xffdca0, 4.2, 24, 1.45, x, y + 5.5, z);
      else { const pl = new T.PointLight(0xffdca0, 4.2, 24, 1.45); pl.position.set(x, y + 5.5, z); parent.add(pl); }
    }
  }

  function _buildMilitaryBase(parent) {
    const by = NW_BASE.y;
    const x0 = NW_BASE.x0, x1 = NW_BASE.x1, z0 = NW_BASE.z0, z1 = NW_BASE.z1;

    const mConc  = getMat('base_conc', () => new T.MeshStandardMaterial({ map: _makeBunkerWallTex(), color: 0x86909a, roughness: 0.88 }));
    const mBrick = getMat('base_brick', () => new T.MeshStandardMaterial({ map: _makeLogWallTex(), color: 0x7b6355, roughness: 0.88 }));
    const mMetal = getMat('base_metal', () => new T.MeshStandardMaterial({ map: _makeCorrugatedTex(), color: 0x72808d, roughness: 0.52, metalness: 0.45 }));
    const mWire  = getMat('base_wire', () => new T.MeshStandardMaterial({ color: 0x3b4248, metalness: 0.72, roughness: 0.48 }));
    const mPole  = getMat('base_frame', () => new T.MeshStandardMaterial({ color: 0x262b30, roughness: 0.65, metalness: 0.55 }));

    // Fortified concrete perimeter walls + barbed-wire coils along top
    addSolidWall(parent, -3, by, z1, 30, 2.35, 0.48, mConc, 'concrete');
    addSolidWall(parent, 30, by, z1, 20, 2.35, 0.48, mConc, 'concrete');
    addSolidWall(parent, x0, by, (z0 + z1) * 0.5, 0.48, 2.35, z1 - z0, mConc, 'concrete');
    addSolidWall(parent, x1, by, (z0 + z1) * 0.5, 0.48, 2.35, z1 - z0, mConc, 'concrete');
    addSolidWall(parent, -5.5, by, z0, 25, 2.15, 0.48, mConc, 'concrete');
    addSolidWall(parent, 27.5, by, z0, 25, 2.15, 0.48, mConc, 'concrete');

    // Barbed-wire coils along south perimeter wall
    const coilGeo = new T.TorusGeometry(0.32, 0.025, 5, 10);
    for (let cx = -16; cx <= 38; cx += 2.2) {
      if (cx > 11 && cx < 21) continue; // gate opening
      const cl = new T.Mesh(coilGeo, mWire);
      cl.position.set(cx, by + 2.65, z1);
      cl.rotation.y = 0.45;
      parent.add(cl);
    }

    // Main Gate Guardhouse + Red/White Striped Barrier Arm + Gate Floodlight Pole
    _buildBaseBuilding(parent, 22, by, -31, 4.4, 3.0, 3.8, mBrick, mMetal, { kind: 'brick' });
    const barPost = new T.Mesh(new T.BoxGeometry(0.35, 1.25, 0.35), mPole);
    barPost.position.set(19.6, by + 0.62, z1);
    const barArm = new T.Mesh(new T.BoxGeometry(7.2, 0.14, 0.14), new T.MeshStandardMaterial({ color: 0xcc3328, roughness: 0.55 }));
    barArm.position.set(16.0, by + 1.15, z1);
    barArm.rotation.z = 0.22; // half-raised barrier
    parent.add(barPost, barArm);
    _buildFloodlightPole(parent, 12.2, by, z1 - 1.2, 16, z1, true);
    _buildFloodlightPole(parent, 4.0, by, -48.0, 10, -52, true);
    _buildFloodlightPole(parent, 25.0, by, -50.0, 18, -56, false);

    // Base Buildings (Barracks, Warehouse, Command/Radio HQ with blinking red antenna beacon)
    _buildBaseBuilding(parent, -8, by, -56, 13.0, 4.2, 7.6, mBrick, mMetal, { kind: 'brick' });
    _buildBaseBuilding(parent, -6, by, -68, 12.0, 4.8, 7.0, mMetal, mMetal, { kind: 'metal' });
    _buildBaseBuilding(parent, 30, by, -66, 11.0, 4.5, 8.5, mConc, mMetal, { kind: 'concrete' });

    // Radio Mast + Blinking Red Aircraft-Warning Beacon on Command HQ
    const mast = new T.Mesh(new T.CylinderGeometry(0.06, 0.20, 9.5, 6), mPole);
    mast.position.set(32, by + 9.4, -66);
    parent.add(mast);
    for (let hM = 0; hM < 3; hM++) {
      const bar = new T.Mesh(new T.BoxGeometry(1.8 - hM * 0.4, 0.06, 0.06), mPole);
      bar.position.set(32, by + 7.2 + hM * 2.4, -66);
      parent.add(bar);
    }
    _hqBeaconMesh = new T.Mesh(new T.SphereGeometry(0.24, 8, 6), new T.MeshBasicMaterial({ color: 0xff2222 }));
    _hqBeaconMesh.position.set(32, by + 14.25, -66);
    parent.add(_hqBeaconMesh);

    // Bunker Entrance House (#4 on H&D2 map, x: 18, z: -56)
    const bx = NW_BUNKER_ENTRY.x, bz = NW_BUNKER_ENTRY.z;
    addSolidWall(parent, bx - 2.6, by, bz, 0.45, 3.3, 5.4, mConc, 'concrete');
    addSolidWall(parent, bx + 2.6, by, bz, 0.45, 3.3, 5.4, mConc, 'concrete');
    addSolidWall(parent, bx, by, bz - 2.6, 5.65, 3.3, 0.45, mConc, 'concrete');
    addSolidWall(parent, bx, by + 3.3, bz, 6.0, 0.40, 5.8, mMetal, 'concrete', true);
    if (typeof BlackRainPerf !== 'undefined') BlackRainPerf.registerWorldLight(0xff9f2e, 4.2, 16, 1.5, bx, by + 2.75, bz + 1.45);
    else { const bLight = new T.PointLight(0xff9f2e, 4.2, 16, 1.5); bLight.position.set(bx, by + 2.75, bz + 1.45); parent.add(bLight); }
    const signM = new T.Mesh(new T.BoxGeometry(1.9, 0.44, 0.14), new T.MeshBasicMaterial({ color: 0xffaa22 }));
    signM.position.set(bx, by + 2.9, bz + 2.72);
    parent.add(signM);

    // ── Detailed Cross-Braced MG Watchtower with Mounted MG-42 & Spotlight ───
    const tx = NW_TOWER.x, tz = NW_TOWER.z, deckY = NW_TOWER.deckY;
    const postH = deckY - by;
    const mTowerWood = getMat('tower_wood', () => new T.MeshStandardMaterial({ map: _makePlankTex(), color: 0x5c4430, roughness: 0.88 }));
    const mSnow = getMat('nw_snow_cap', () => new T.MeshStandardMaterial({ map: _makeSnowTexture(), color: 0xd8e8f8, roughness: 0.84 }));
    for (const [px, pz] of [[-1.55, -1.55], [1.55, -1.55], [-1.55, 1.55], [1.55, 1.55]]) {
      addSolidWall(parent, tx + px, by, tz + pz, 0.28, postH + 2.5, 0.28, mTowerWood, 'wood');
    }
    // Diagonal X-bracing & horizontal ties
    for (const side of [-1.55, 1.55]) {
      const b1 = new T.Mesh(new T.BoxGeometry(3.4, 0.14, 0.14), mTowerWood);
      b1.position.set(tx, by + postH * 0.5, tz + side); b1.rotation.z = 0.72; parent.add(b1);
      const b2 = new T.Mesh(new T.BoxGeometry(3.4, 0.14, 0.14), mTowerWood);
      b2.position.set(tx, by + postH * 0.5, tz + side); b2.rotation.z = -0.72; parent.add(b2);
    }
    // Climbable ladder with rungs
    for (const lx of [-0.32, 0.32]) {
      const rail = new T.Mesh(new T.CylinderGeometry(0.04, 0.04, postH + 0.3, 6), mPole);
      rail.position.set(tx + lx, by + postH * 0.5, tz - 1.72); parent.add(rail);
    }
    for (let r = 0; r < 14; r++) {
      const rung = new T.Mesh(new T.CylinderGeometry(0.025, 0.025, 0.66, 5), mPole);
      rung.rotation.z = PI / 2;
      rung.position.set(tx, by + 0.35 + r * (postH / 14), tz - 1.72); parent.add(rung);
    }
    // Elevated deck + pitched snow roof + waist-high sandbag/wood parapet
    addSolidWall(parent, tx, deckY - 0.24, tz, 3.7, 0.24, 3.7, mTowerWood, 'wood');
    addSolidWall(parent, tx, deckY + 2.42, tz, 4.3, 0.26, 4.3, mSnow, 'wood', true);
    addSolidWall(parent, tx, deckY, tz + 1.68, 3.5, 1.05, 0.26, mTowerWood, 'wood');
    addSolidWall(parent, tx - 1.68, deckY, tz, 0.26, 1.05, 3.5, mTowerWood, 'wood');
    addSolidWall(parent, tx + 1.68, deckY, tz, 0.26, 1.05, 3.5, mTowerWood, 'wood');
    addSolidWall(parent, tx, deckY, tz - 1.68, 3.5, 1.05, 0.26, mTowerWood, 'wood');

    // Detailed Mounted MG-42 on Tripod + Watchtower Spotlight
    const mGun = new T.MeshStandardMaterial({ color: 0x1e2226, metalness: 0.8, roughness: 0.34 });
    const mgGrp = new T.Group();
    mgGrp.position.set(tx, deckY + 1.12, tz + 1.55);
    const mgTripod = new T.Mesh(new T.CylinderGeometry(0.05, 0.14, 0.35, 6), mGun); mgTripod.position.y = -0.14;
    const mgBody = new T.Mesh(new T.BoxGeometry(0.14, 0.18, 0.65), mGun);
    const mgBarrel = new T.Mesh(new T.CylinderGeometry(0.032, 0.042, 1.12, 8), mGun);
    mgBarrel.rotation.x = PI / 2; mgBarrel.position.z = 0.72;
    const mgAmmo = new T.Mesh(new T.BoxGeometry(0.24, 0.22, 0.16), new T.MeshStandardMaterial({ color: 0x4b5542, roughness: 0.7 }));
    mgAmmo.position.set(0.20, -0.02, 0.05);
    mgGrp.add(mgTripod, mgBody, mgBarrel, mgAmmo);
    parent.add(mgGrp);

    // Watchtower Spotlight with volumetric beam
    const twLamp = new T.Mesh(new T.CylinderGeometry(0.20, 0.24, 0.26, 10), new T.MeshBasicMaterial({ color: 0xfff0c8 }));
    twLamp.rotation.x = PI * 0.62;
    twLamp.position.set(tx + 1.35, deckY + 2.1, tz + 1.65);
    parent.add(twLamp);
    const twBeamGeo = new T.ConeGeometry(4.2, 26, 12, 1, true);
    twBeamGeo.translate(0, -13, 0);
    const twBeam = new T.Mesh(twBeamGeo, new T.MeshBasicMaterial({
      color: 0xffeec0, transparent: true, opacity: 0.095, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending,
    }));
    twBeam.position.set(tx + 1.35, deckY + 2.05, tz + 1.75);
    twBeam.rotation.set(0.55, 0.18, 0);
    parent.add(twBeam);

    // ── High-Detail Working Flak 38 AA Gun + WWII Parabolic Searchlight ──────
    _buildAAGun(parent, NW_AA_POS.x, by, NW_AA_POS.z);

    // Destructible cover props around base courtyard
    if (typeof BlackRainModels !== 'undefined') {
      const baseProps = [
        ['sandbag', 9, -31, 0.05], ['sandbag', 23, -36, -0.2],
        ['sandbag', 4, -46, 0.4],  ['sandbag', 18, -46, -0.35],
        ['sandbag', -2, -62, 0.2], ['sandbag', 24, -60, 0.1],
        ['crate', 14, -42, 0.3],   ['crate', -1, -50, 0.7],
        ['crate', 22, -52, -0.4],  ['barrel', 15.5, -42, 0],
        ['barrel', -1.5, -60, 0],  ['barrel', 26, -58, 0],
      ];
      for (const [kind, px, pz, ry] of baseProps) {
        if (kind === 'sandbag') placeProp(parent, BlackRainModels.buildSandbagWall(), px, by, pz, ry, { destructible: true, kind: 'concrete', hp: 110 });
        else if (kind === 'crate') placeProp(parent, BlackRainModels.buildAmmoCrate(), px, by, pz, ry, { destructible: true, kind: 'wood', hp: 45 });
        else placeProp(parent, BlackRainModels.buildBarrelDrum(true), px, by, pz, ry, { destructible: true, kind: 'metal', hp: 40, explosive: true });
      }
    }
  }

  function _buildAAGun(parent, x, y, z) {
    const grp = new T.Group();
    grp.position.set(x, y, z);

    const mSteel = new T.MeshStandardMaterial({ color: 0x3b444c, roughness: 0.42, metalness: 0.72 });
    const mDark  = new T.MeshStandardMaterial({ color: 0x1e2328, roughness: 0.35, metalness: 0.82 });
    const mBag   = new T.MeshStandardMaterial({ color: 0x7a6f5a, roughness: 0.92 });
    const mBrass = new T.MeshStandardMaterial({ color: 0xc29e46, roughness: 0.38, metalness: 0.78 });

    // Sandbagged circular emplacement pit
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * TAU;
      const bag = new T.Mesh(new T.BoxGeometry(1.05, 0.92, 0.56), mBag);
      bag.position.set(cos(a) * 3.15, 0.46, sin(a) * 3.15);
      bag.rotation.y = -a + PI / 2;
      grp.add(bag);
    }

    // Cruciform steel outrigger base + leveling jacks
    const arm1 = new T.Mesh(new T.BoxGeometry(3.5, 0.24, 0.48), mSteel); arm1.position.y = 0.14;
    const arm2 = new T.Mesh(new T.BoxGeometry(0.48, 0.24, 3.5), mSteel); arm2.position.y = 0.14;
    grp.add(arm1, arm2);
    for (const [jx, jz] of [[-1.65, 0], [1.65, 0], [0, -1.65], [0, 1.65]]) {
      const jack = new T.Mesh(new T.CylinderGeometry(0.14, 0.18, 0.42, 8), mDark);
      jack.position.set(jx, 0.21, jz); grp.add(jack);
    }
    const base = new T.Mesh(new T.CylinderGeometry(1.05, 1.32, 0.48, 12), mSteel);
    base.position.y = 0.42; grp.add(base);

    // Rotating turret carriage (yawPivot)
    const yawPivot = new T.Group();
    yawPivot.position.y = 0.78;
    grp.add(yawPivot);

    const cradle = new T.Mesh(new T.BoxGeometry(1.38, 0.78, 1.68), mSteel);
    cradle.position.y = 0.42; yawPivot.add(cradle);
    // Angled armored gun shield with vision slit
    const shield = new T.Mesh(new T.BoxGeometry(1.88, 1.36, 0.10), mSteel);
    shield.position.set(0, 0.92, 0.68);
    shield.rotation.x = -0.18;
    yawPivot.add(shield);
    // Twin elevation handwheels + gunner seat + side ammo magazine rack
    for (const sx of [-0.78, 0.78]) {
      const wheel = new T.Mesh(new T.TorusGeometry(0.20, 0.028, 6, 12), mDark);
      wheel.rotation.y = PI / 2;
      wheel.position.set(sx, 0.75, 0.05);
      yawPivot.add(wheel);
    }
    const mag = new T.Mesh(new T.BoxGeometry(0.55, 0.26, 0.36), mBrass);
    mag.position.set(0.86, 1.02, 0.22);
    yawPivot.add(mag);

    // Elevating twin 20mm Flak barrels with perforated muzzle brakes
    const pitchPivot = new T.Group();
    pitchPivot.position.set(0, 0.98, 0.18);
    yawPivot.add(pitchPivot);

    for (const bx of [-0.24, 0.24]) {
      const breech = new T.Mesh(new T.BoxGeometry(0.18, 0.20, 0.85), mDark);
      breech.position.set(bx, 0.02, 0.18); pitchPivot.add(breech);
      const barrel = new T.Mesh(new T.CylinderGeometry(0.05, 0.09, 3.25, 10), mDark);
      barrel.rotation.x = PI / 2;
      barrel.position.set(bx, 0.02, 1.72);
      barrel.castShadow = true;
      pitchPivot.add(barrel);
      const brake = new T.Mesh(new T.ConeGeometry(0.12, 0.36, 8), mDark);
      brake.rotation.x = -PI / 2;
      brake.position.set(bx, 0.02, 3.38);
      pitchPivot.add(brake);
    }
    const barrelTip = new T.Object3D();
    barrelTip.position.set(0, 0.02, 3.55);
    pitchPivot.add(barrelTip);

    // Coupled WWII Parabolic Searchlight Projector Drum + Dramatic Sweeping Volumetric Night Beam
    const slStand = new T.Mesh(new T.CylinderGeometry(0.32, 0.48, 1.1, 10), mSteel);
    slStand.position.set(2.55, 0.55, -1.85);
    grp.add(slStand);

    const coneGeo = new T.ConeGeometry(7.2, 76, 14, 1, true);
    coneGeo.translate(0, -38, 0);
    coneGeo.rotateX(-PI / 2);
    const coneMat = new T.MeshBasicMaterial({
      color: 0xd8eeff,
      transparent: true,
      opacity: 0.16,
      side: T.DoubleSide,
      depthWrite: false,
      blending: T.AdditiveBlending,
    });
    const lightCone = new T.Mesh(coneGeo, coneMat);
    lightCone.position.set(2.55, 1.48, -1.85);
    // Searchlight drum housing & glowing lens attached to lightCone so it rotates with the beam!
    const slDrum = new T.Mesh(new T.CylinderGeometry(0.54, 0.48, 0.68, 14), mSteel);
    slDrum.rotation.x = PI / 2;
    slDrum.position.z = -0.22;
    const slLens = new T.Mesh(new T.CircleGeometry(0.49, 14), new T.MeshBasicMaterial({ color: 0xf4faff }));
    slLens.position.z = 0.14;
    lightCone.add(slDrum, slLens);
    grp.add(lightCone);

    parent.add(grp);
    grp.updateMatrixWorld(true);

    let aaOwnerId = null;
    if (typeof BlackRainDestructible !== 'undefined' && BlackRainDestructible.register) {
      aaOwnerId = BlackRainDestructible.register(grp, {
        kind: 'metal',
        hp: 200,
        explosive: true,
        floor: 0,
        onDestroy: () => {
          if (_aaGun) {
            _aaGun.alive = false;
            if (_aaGun.lightCone) _aaGun.lightCone.visible = false;
            if (typeof say === 'function') say('Зенитное орудие уничтожено!', 4);
          }
        },
      });
    }
    if (typeof addMeshHitbox === 'function') addMeshHitbox(grp, 'metal', 0, aaOwnerId);

    _aaGun = {
      x, y, z,
      group: grp,
      yawPivot,
      pitchPivot,
      barrelTip,
      lightCone,
      alive: true,
      ownerId: aaOwnerId,
      fireCd: 0.6,
      detected: false,
      detectRolled: false,
      crew: [],
      tracers: [],
      flaks: [],
      sweepAng: 0,
    };
  }

  // ── 7. Realistic 2-Floor Underground WWII Research Bunker (56m x 46m) ──────
  function _buildUndergroundBunker(parent) {
    _c4Spots = [];
    _researchModels = [];
    _bunkerLights = [];
    _bunkerRotors = [];

    const bx0 = NW_BUNKER_BOX.x0, bx1 = NW_BUNKER_BOX.x1;
    const bz0 = NW_BUNKER_BOX.z0, bz1 = NW_BUNKER_BOX.z1;
    const cx = (bx0 + bx1) * 0.5, cz = (bz0 + bz1) * 0.5;
    const W = bx1 - bx0, D = bz1 - bz0;
    const H = 3.6;

    const mFloor = getMat('bk_floor', () => new T.MeshStandardMaterial({ map: _makeGraniteTex(), color: 0x4b525a, roughness: 0.82, metalness: 0.12 }));
    const mCeil  = getMat('bk_ceil',  () => new T.MeshStandardMaterial({ map: _makeCorrugatedTex(), color: 0x353b42, roughness: 0.88 }));
    const mWall  = getMat('bk_wall',  () => new T.MeshStandardMaterial({ map: _makeBunkerWallTex(), roughness: 0.84, metalness: 0.08 }));
    const mSteel = getMat('bk_steel', () => new T.MeshStandardMaterial({ color: 0x2e363e, roughness: 0.44, metalness: 0.72 }));
    const mPipe  = getMat('bk_pipe',  () => new T.MeshStandardMaterial({ color: 0x5c4738, roughness: 0.52, metalness: 0.62 }));
    const mTrim  = getMat('bk_trim',  () => new T.MeshStandardMaterial({ color: 0x5d564c, roughness: 0.78, metalness: 0.25 }));

    for (const fy of [NW_BUNKER_F1_Y, NW_BUNKER_F2_Y]) {
      const fl = new T.Mesh(new T.BoxGeometry(W, 0.3, D), mFloor);
      fl.position.set(cx, fy - 0.15, cz); fl.receiveShadow = true; parent.add(fl);
      const cl = new T.Mesh(new T.BoxGeometry(W, 0.3, D), mCeil);
      cl.position.set(cx, fy + H + 0.15, cz); parent.add(cl);

      // Perimeter reinforced concrete walls
      addSolidWall(parent, cx, fy, bz0, W, H, 0.6, mWall, 'concrete');
      addSolidWall(parent, cx, fy, bz1, W, H, 0.6, mWall, 'concrete');
      addSolidWall(parent, bx0, fy, cz, 0.6, H, D, mWall, 'concrete');
      addSolidWall(parent, bx1, fy, cz, 0.6, H, D, mWall, 'concrete');

      // Interior room partitions with wide doorways
      addSolidWall(parent, -11, fy, -44, 12, H, 0.45, mWall, 'concrete');
      addSolidWall(parent, 5,   fy, -44, 8,  H, 0.45, mWall, 'concrete');
      addSolidWall(parent, 20,  fy, -44, 10, H, 0.45, mWall, 'concrete');

      addSolidWall(parent, -11, fy, -60, 12, H, 0.45, mWall, 'concrete');
      addSolidWall(parent, 5,   fy, -60, 8,  H, 0.45, mWall, 'concrete');
      addSolidWall(parent, 20,  fy, -60, 10, H, 0.45, mWall, 'concrete');

      addSolidWall(parent, 2, fy, -36, 0.45, H, 13, mWall, 'concrete');
      addSolidWall(parent, 2, fy, -67, 0.45, H, 11, mWall, 'concrete');
      addSolidWall(parent, 22, fy, -67, 0.45, H, 11, mWall, 'concrete');

      // Ribbed concrete ceiling support beams + overhead ventilation duct & pipes along central corridor
      for (let bx = -14; bx <= 32; bx += 7.5) {
        const beam = new T.Mesh(new T.BoxGeometry(0.48, 0.34, 15.6), mSteel);
        beam.position.set(bx, fy + H - 0.17, -52);
        parent.add(beam);
      }
      const ventDuct = new T.Mesh(new T.BoxGeometry(W - 4, 0.38, 0.68), mSteel);
      ventDuct.position.set(cx, fy + H - 0.24, -49.2);
      parent.add(ventDuct);
      const pipeRun = new T.Mesh(new T.CylinderGeometry(0.11, 0.11, W - 4, 8), mPipe);
      pipeRun.rotation.z = PI / 2;
      pipeRun.position.set(cx, fy + H - 0.32, -55.0);
      parent.add(pipeRun);

      // Heavy riveted steel blast-door frames at main corridor doorways
      for (const [dx, dz] of [[-2, -44], [12, -44], [-2, -60], [12, -60]]) {
        const topF = new T.Mesh(new T.BoxGeometry(4.2, 0.32, 0.62), mSteel);
        topF.position.set(dx, fy + 2.85, dz);
        parent.add(topF);
      }

      // Caged industrial bulkhead lamps (emissive + 2 balanced point lights per floor)
      for (const [lx, lz, col] of [[2, -52, 0xd8ecff], [20, -52, 0xffd8a4], [-8, -66, 0xc8e4ff], [26, -36, 0xffd298], [-8, -36, 0xd8ecff], [26, -66, 0xffd8a4]]) {
        const cage = new T.Mesh(new T.BoxGeometry(1.45, 0.12, 0.42), mSteel);
        cage.position.set(lx, fy + H - 0.08, lz);
        const bulb = new T.Mesh(new T.BoxGeometry(1.22, 0.14, 0.26), new T.MeshBasicMaterial({ color: col }));
        bulb.position.set(lx, fy + H - 0.18, lz);
        parent.add(cage, bulb);
      }
      const pl1 = (typeof BlackRainPerf !== 'undefined')
        ? BlackRainPerf.registerWorldLight(0xd8ecff, 5.4, 44, 1.25, 2, fy + H - 0.45, -52)
        : (() => { const l = new T.PointLight(0xd8ecff, 5.4, 44, 1.25); l.position.set(2, fy + H - 0.45, -52); parent.add(l); return l; })();
      const pl2 = (typeof BlackRainPerf !== 'undefined')
        ? BlackRainPerf.registerWorldLight(0xffdea8, 5.2, 44, 1.25, 22, fy + H - 0.45, -52)
        : (() => { const l = new T.PointLight(0xffdea8, 5.2, 44, 1.25); l.position.set(22, fy + H - 0.45, -52); parent.add(l); return l; })();
      _bunkerLights.push(pl1, pl2);

      // Metal lockers & lab cabinets
      for (const [kx, kz] of [[-15.5, -52], [35.5, -52], [10, -45.2]]) {
        const loc = new T.Mesh(new T.BoxGeometry(0.85, 2.05, 0.55), mSteel);
        loc.position.set(kx, fy + 1.02, kz);
        parent.add(loc);
      }

      // Destructible props inside bunker
      if (typeof BlackRainModels !== 'undefined') {
        placeProp(parent, BlackRainModels.buildAmmoCrate(), -6, fy, -50, 0.2, { destructible: true, kind: 'wood', hp: 45 });
        placeProp(parent, BlackRainModels.buildTable(), 12, fy, -66, 0, { destructible: true, kind: 'wood', hp: 45 });
        placeProp(parent, BlackRainModels.buildChair(), 12, fy, -64.8, PI, { destructible: true, kind: 'wood', hp: 30 });
        placeProp(parent, BlackRainModels.buildBarrelDrum(true), 24, fy, -35, 0, { destructible: true, kind: 'metal', hp: 40, explosive: true });
      }
    }

    // Two wide walkable concrete stairwells with steel handrails between Floor -1 and Floor -2
    for (const st of BUNKER_STAIRS) {
      const steps = 16;
      const sx = (st.x0 + st.x1) * 0.5;
      const sw = st.x1 - st.x0;
      const dz = (st.zTop - st.zBot) / steps;
      const dy = (NW_BUNKER_F1_Y - NW_BUNKER_F2_Y) / steps;
      for (let i = 0; i < steps; i++) {
        const stepM = new T.Mesh(new T.BoxGeometry(sw - 0.2, dy + 0.12, dz + 0.08), mTrim);
        stepM.position.set(sx, NW_BUNKER_F2_Y + (i + 0.5) * dy, st.zBot + (i + 0.5) * dz);
        parent.add(stepM);
      }
      // Steel handrails on both sides of stairwell
      const railLen = hypot(st.zTop - st.zBot, NW_BUNKER_F1_Y - NW_BUNKER_F2_Y);
      const railPitch = Math.atan2(NW_BUNKER_F1_Y - NW_BUNKER_F2_Y, st.zTop - st.zBot);
      for (const rx of [st.x0 + 0.16, st.x1 - 0.16]) {
        const rail = new T.Mesh(new T.BoxGeometry(0.08, 0.08, railLen), mSteel);
        rail.position.set(rx, (NW_BUNKER_F1_Y + NW_BUNKER_F2_Y) * 0.5 + 0.95, (st.zTop + st.zBot) * 0.5);
        rail.rotation.x = -railPitch;
        parent.add(rail);
      }
      const sLight = new T.Mesh(new T.BoxGeometry(1.4, 0.32, 0.1), new T.MeshBasicMaterial({ color: 0x44ffaa }));
      sLight.position.set(sx, NW_BUNKER_F1_Y + 2.8, st.zTop + 0.1);
      parent.add(sLight);
    }

    // Heavy Riveted Exit Blast Door on Floor -1 back to Surface
    const exitFrame = new T.Mesh(new T.BoxGeometry(2.3, 2.55, 0.32), mSteel);
    exitFrame.position.set(NW_BUNKER_ENTRY.x, NW_BUNKER_F1_Y + 1.28, NW_BUNKER_ENTRY.z - 0.8);
    const exitWheel = new T.Mesh(new T.TorusGeometry(0.28, 0.04, 6, 12), mPipe);
    exitWheel.position.set(NW_BUNKER_ENTRY.x + 0.45, NW_BUNKER_F1_Y + 1.25, NW_BUNKER_ENTRY.z - 0.6);
    const exitBeacon = new T.Mesh(new T.BoxGeometry(1.2, 0.28, 0.1), new T.MeshBasicMaterial({ color: 0x44e0ff }));
    exitBeacon.position.set(NW_BUNKER_ENTRY.x, NW_BUNKER_F1_Y + 2.75, NW_BUNKER_ENTRY.z - 0.7);
    parent.add(exitFrame, exitWheel, exitBeacon);

    // ── 5 Distinct High-Detail Explosive Sabotage Targets ────────────────────
    const mRedTank = new T.MeshStandardMaterial({ color: 0x992a22, roughness: 0.45, metalness: 0.45 });
    const mCopper  = new T.MeshStandardMaterial({ color: 0xb86d32, roughness: 0.32, metalness: 0.82 });
    const mCyanGlow = new T.MeshStandardMaterial({ color: 0x55eeff, emissive: 0x1699cc, emissiveIntensity: 1.8, roughness: 0.18 });
    const mGreenScr = new T.MeshBasicMaterial({ color: 0x44ff88 });

    const c4Defs = [
      { id: 0, floor: -1, x: -10, y: NW_BUNKER_F1_Y, z: -36, name: 'Узел связи и радиоперехвата', kind: 'radio' },
      { id: 1, floor: -1, x: 28,  y: NW_BUNKER_F1_Y, z: -67, name: 'Топливная подстанция (1 эт.)', kind: 'fuel' },
      { id: 2, floor: -2, x: -10, y: NW_BUNKER_F2_Y, z: -67, name: 'Главный генератор бункера', kind: 'turbine' },
      { id: 3, floor: -2, x: 12,  y: NW_BUNKER_F2_Y, z: -36, name: 'Склад боеприпасов и торпед', kind: 'torpedo' },
      { id: 4, floor: -2, x: 28,  y: NW_BUNKER_F2_Y, z: -67, name: 'Охлаждающее ядро комплекса', kind: 'reactor' },
    ];
    for (const def of c4Defs) {
      const tg = new T.Group();
      tg.position.set(def.x, def.y, def.z);

      if (def.kind === 'radio') {
        for (const rx of [-0.95, 0, 0.95]) {
          const rack = new T.Mesh(new T.BoxGeometry(0.84, 2.25, 0.92), mSteel);
          rack.position.set(rx, 1.12, 0); tg.add(rack);
          const scr = new T.Mesh(new T.BoxGeometry(0.56, 0.34, 0.06), mGreenScr);
          scr.position.set(rx, 1.65, 0.48); tg.add(scr);
        }
      } else if (def.kind === 'fuel') {
        for (const tx of [-0.75, 0.75]) {
          const tank = new T.Mesh(new T.CylinderGeometry(0.58, 0.58, 2.2, 14), mRedTank);
          tank.position.set(tx, 1.18, 0); tg.add(tank);
        }
        const manif = new T.Mesh(new T.CylinderGeometry(0.14, 0.14, 2.1, 8), mSteel);
        manif.rotation.z = PI / 2; manif.position.set(0, 1.95, 0.58); tg.add(manif);
      } else if (def.kind === 'turbine') {
        const baseG = new T.Mesh(new T.BoxGeometry(2.8, 0.72, 1.6), mSteel); baseG.position.y = 0.36; tg.add(baseG);
        const stator = new T.Mesh(new T.CylinderGeometry(0.76, 0.76, 1.9, 14), mCopper);
        stator.rotation.z = PI / 2; stator.position.set(0, 1.28, 0); tg.add(stator);
        const rotor = new T.Mesh(new T.TorusGeometry(0.68, 0.12, 8, 16), mSteel);
        rotor.rotation.y = PI / 2; rotor.position.set(1.12, 1.28, 0); tg.add(rotor);
        _bunkerRotors.push(rotor);
      } else if (def.kind === 'torpedo') {
        const frame = new T.Mesh(new T.BoxGeometry(2.8, 2.1, 1.3), mSteel); frame.position.y = 1.05; tg.add(frame);
        for (const ty of [0.68, 1.48]) {
          const torp = new T.Mesh(new T.CylinderGeometry(0.24, 0.24, 2.95, 12), mRedTank);
          torp.rotation.z = PI / 2; torp.position.set(0, ty, 0.65); tg.add(torp);
          const tip = new T.Mesh(new T.ConeGeometry(0.24, 0.45, 12), mCopper);
          tip.rotation.z = -PI / 2; tip.position.set(1.68, ty, 0.65); tg.add(tip);
        }
      } else {
        const cage = new T.Mesh(new T.CylinderGeometry(1.05, 1.15, 2.35, 12, 1, true), mSteel);
        cage.position.y = 1.18; tg.add(cage);
        const core = new T.Mesh(new T.CylinderGeometry(0.58, 0.58, 2.15, 14), mCyanGlow);
        core.position.y = 1.18; tg.add(core);
        for (const ry of [0.55, 1.18, 1.82]) {
          const ring = new T.Mesh(new T.TorusGeometry(0.86, 0.08, 8, 18), mCopper);
          ring.rotation.x = PI / 2; ring.position.y = ry; tg.add(ring);
        }
      }

      // Pulsing tactical C4 placement marker
      const marker = new T.Mesh(new T.OctahedronGeometry(0.28, 0), new T.MeshBasicMaterial({ color: 0xff5522 }));
      marker.position.set(0, 2.68, 0);
      tg.add(marker);

      // Hidden C4 satchel charge (shown when planted)
      const chargeMesh = new T.Group();
      const pack = new T.Mesh(new T.BoxGeometry(0.36, 0.24, 0.16), new T.MeshStandardMaterial({ color: 0x4b5336, roughness: 0.85 }));
      const led = new T.Mesh(new T.SphereGeometry(0.05, 8, 6), new T.MeshBasicMaterial({ color: 0xff1111 }));
      led.position.set(0.08, 0.04, 0.09);
      chargeMesh.add(pack, led);
      chargeMesh.position.set(0, 1.25, 0.92);
      chargeMesh.visible = false;
      tg.add(chargeMesh);

      parent.add(tg);
      _c4Spots.push({
        ...def,
        planted: false,
        detonated: false,
        timer: 0,
        targetGroup: tg,
        marker,
        chargeMesh,
        led,
      });
    }

    // ── 3 High-Detail Stealable Research Models on Illuminated Lab Pedestals ─
    const modelDefs = [
      { id: 0, floor: -1, x: -6, y: NW_BUNKER_F1_Y, z: -67, name: 'Макет экспериментального крыла', kind: 'wing' },
      { id: 1, floor: -1, x: 26, y: NW_BUNKER_F1_Y, z: -36, name: 'Шифровальный модуль «Норд»', kind: 'enigma' },
      { id: 2, floor: -2, x: -4, y: NW_BUNKER_F2_Y, z: -36, name: 'Прототип энергетического ядра', kind: 'core' },
    ];
    for (const def of modelDefs) {
      const ped = new T.Group();
      ped.position.set(def.x, def.y, def.z);
      const table = new T.Mesh(new T.BoxGeometry(1.5, 0.96, 1.05), mSteel);
      table.position.y = 0.48; ped.add(table);
      const topGlass = new T.Mesh(new T.BoxGeometry(1.36, 0.06, 0.92), new T.MeshStandardMaterial({ color: 0x3b6c88, emissive: 0x0d364d, roughness: 0.2 }));
      topGlass.position.y = 0.98; ped.add(topGlass);

      const mdl = new T.Group();
      mdl.position.set(0, 1.26, 0);
      if (def.kind === 'wing') {
        const mAlu = new T.MeshStandardMaterial({ color: 0xd4dde6, metalness: 0.78, roughness: 0.22 });
        const mAccent = new T.MeshStandardMaterial({ color: 0x3a6a94, metalness: 0.65, roughness: 0.28 });
        const fus = new T.Mesh(new T.CylinderGeometry(0.06, 0.13, 1.05, 10), mAlu); fus.rotation.x = PI / 2;
        const nose = new T.Mesh(new T.ConeGeometry(0.06, 0.24, 10), mAccent); nose.rotation.x = -PI / 2; nose.position.z = -0.64;
        const wL = new T.Mesh(new T.BoxGeometry(0.68, 0.03, 0.32), mAccent); wL.position.set(-0.34, 0, 0.08); wL.rotation.y = 0.42;
        const wR = new T.Mesh(new T.BoxGeometry(0.68, 0.03, 0.32), mAccent); wR.position.set(0.34, 0, 0.08); wR.rotation.y = -0.42;
        const fin = new T.Mesh(new T.BoxGeometry(0.03, 0.26, 0.22), mAlu); fin.position.set(0, 0.15, 0.42);
        mdl.add(fus, nose, wL, wR, fin);
      } else if (def.kind === 'enigma') {
        const caseBox = new T.Mesh(new T.BoxGeometry(0.64, 0.28, 0.48), new T.MeshStandardMaterial({ color: 0x5c3e20, roughness: 0.65 }));
        mdl.add(caseBox);
        for (let r = -1; r <= 1; r++) {
          const rot = new T.Mesh(new T.CylinderGeometry(0.075, 0.075, 0.10, 12), mCopper);
          rot.rotation.z = PI / 2; rot.position.set(r * 0.14, 0.18, -0.10); mdl.add(rot);
        }
        const keys = new T.Mesh(new T.BoxGeometry(0.50, 0.05, 0.18), new T.MeshStandardMaterial({ color: 0x202428, roughness: 0.5 }));
        keys.position.set(0, 0.15, 0.12); mdl.add(keys);
      } else {
        const core = new T.Mesh(new T.OctahedronGeometry(0.24, 1), mCyanGlow);
        const r1 = new T.Mesh(new T.TorusGeometry(0.34, 0.036, 8, 20), mCopper);
        const r2 = new T.Mesh(new T.TorusGeometry(0.42, 0.028, 8, 20), mSteel);
        r2.rotation.x = PI / 2;
        mdl.add(core, r1, r2);
      }
      ped.add(mdl);

      const halo = new T.Mesh(
        new T.RingGeometry(0.46, 0.58, 20),
        new T.MeshBasicMaterial({ color: 0x4de2ff, side: T.DoubleSide, transparent: true, opacity: 0.72 })
      );
      halo.rotation.x = -PI / 2;
      halo.position.y = 1.02;
      ped.add(halo);

      parent.add(ped);
      _researchModels.push({
        ...def,
        stolen: false,
        mesh: mdl,
        halo,
      });
    }
  }

  // ── Deformable Snow Tracks (InstancedMesh ring buffer) & Snowfall ──────────
  function _buildSnowEffects(parent) {
    // 1. Pressed-snow footprint / crawl-trench decals (640 pooled instances)
    const trkGeo = new T.CircleGeometry(0.28, 10);
    trkGeo.rotateX(-PI / 2);
    const trkMat = new T.MeshStandardMaterial({
      color: 0x7b92ab,
      roughness: 0.95,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    _snowTrackMesh = new T.InstancedMesh(trkGeo, trkMat, MAX_SNOW_TRACKS);
    _snowTrackMesh.receiveShadow = true;
    _snowTrackMesh.frustumCulled = false;
    _trackDummy.position.set(0, -500, 0);
    _trackDummy.scale.set(0.001, 0.001, 0.001);
    _trackDummy.updateMatrix();
    for (let i = 0; i < MAX_SNOW_TRACKS; i++) _snowTrackMesh.setMatrixAt(i, _trackDummy.matrix);
    _snowTrackMesh.instanceMatrix.needsUpdate = true;
    _snowTrackIdx = 0;
    parent.add(_snowTrackMesh);

    // 2. Continuous Snowfall (1,600 snowflakes orbiting camera)
    const count = 1600;
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      arr[i * 3]     = (Math.random() - 0.5) * 64;
      arr[i * 3 + 1] = Math.random() * 34;
      arr[i * 3 + 2] = (Math.random() - 0.5) * 64;
    }
    _snowGeo = new T.BufferGeometry();
    _snowGeo.setAttribute('position', new T.BufferAttribute(arr, 3));
    const snowMat = new T.PointsMaterial({
      color: 0xf0f6ff,
      size: 0.19,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    _snowParticles = new T.Points(_snowGeo, snowMat);
    _snowParticles.frustumCulled = false;
    parent.add(_snowParticles);

    // 3. Snow spray puff pool
    _snowPuffs = [];
    _snowPuffGeo = new T.SphereGeometry(0.18, 6, 5);
    _snowPuffMat = new T.MeshBasicMaterial({ color: 0xe6f0fa, transparent: true, opacity: 0.65, depthWrite: false });
  }

  function stampSnowTrack(x, z, radius = 0.28, stretch = 1.35, yaw = 0) {
    if (!_snowTrackMesh) return;
    const sd = norwaySnowDepth(x, z);
    if (sd < 0.08) return;
    const y = norwaySurfaceTerrainY(x, z) + 0.025;
    _trackDummy.position.set(x, y, z);
    _trackDummy.rotation.set(0, yaw, 0);
    _trackDummy.scale.set(radius / 0.28, 1, (radius * stretch) / 0.28);
    _trackDummy.updateMatrix();
    _snowTrackMesh.setMatrixAt(_snowTrackIdx, _trackDummy.matrix);
    _snowTrackIdx = (_snowTrackIdx + 1) % MAX_SNOW_TRACKS;
    _snowTrackMesh.instanceMatrix.needsUpdate = true;
  }

  function spawnSnowPuff(x, y, z, scale = 1.0) {
    if (!_surfaceGroup || !_snowPuffGeo) return;
    if (_snowPuffs.length > 36) return;
    const m = new T.Mesh(_snowPuffGeo, _snowPuffMat);
    m.position.set(x, y + 0.12, z);
    m.scale.setScalar(scale * 0.6);
    _surfaceGroup.add(m);
    _snowPuffs.push({
      mesh: m,
      vx: (Math.random() - 0.5) * 1.4,
      vy: 0.8 + Math.random() * 1.1,
      vz: (Math.random() - 0.5) * 1.4,
      life: 0.55,
      maxLife: 0.55,
      scale,
    });
  }

  // ── 3D Transport Aircraft (C-47 Dakota style) & 3D Parachutes ──────────────
  function _createTransportPlaneMesh() {
    const g = new T.Group();
    const mOlive = new T.MeshStandardMaterial({ color: 0x3b4838, roughness: 0.6, metalness: 0.3 });
    const mSilver = new T.MeshStandardMaterial({ color: 0x8d9aa8, roughness: 0.4, metalness: 0.6 });
    const mDark = new T.MeshStandardMaterial({ color: 0x1e2226, roughness: 0.5, metalness: 0.7 });

    // Fuselage
    const fuse = new T.Mesh(new T.CylinderGeometry(1.15, 1.35, 15.5, 14), mOlive);
    fuse.rotation.x = PI / 2;
    g.add(fuse);
    const nose = new T.Mesh(new T.SphereGeometry(1.35, 12, 10), mOlive);
    nose.scale.set(1, 0.95, 1.55);
    nose.position.z = -7.8;
    g.add(nose);
    const tail = new T.Mesh(new T.ConeGeometry(1.15, 4.2, 12), mOlive);
    tail.rotation.x = PI / 2;
    tail.position.z = 9.8;
    g.add(tail);

    // Wings
    const wings = new T.Mesh(new T.BoxGeometry(22.5, 0.35, 3.2), mOlive);
    wings.position.set(0, -0.35, -1.6);
    g.add(wings);

    // Tail fin & stabilizers
    const fin = new T.Mesh(new T.BoxGeometry(0.24, 3.6, 2.4), mOlive);
    fin.position.set(0, 1.9, 9.6);
    g.add(fin);
    const stab = new T.Mesh(new T.BoxGeometry(7.2, 0.22, 1.5), mOlive);
    stab.position.set(0, 0.4, 9.8);
    g.add(stab);

    // Twin engine nacelles + spinning propellers
    const props = [];
    for (const ex of [-4.2, 4.2]) {
      const nac = new T.Mesh(new T.CylinderGeometry(0.55, 0.58, 2.4, 10), mSilver);
      nac.rotation.x = PI / 2;
      nac.position.set(ex, -0.35, -3.1);
      g.add(nac);
      const prop = new T.Group();
      prop.position.set(ex, -0.35, -4.45);
      for (let b = 0; b < 3; b++) {
        const bl = new T.Mesh(new T.BoxGeometry(0.18, 2.3, 0.05), mDark);
        bl.rotation.z = (b / 3) * TAU;
        prop.add(bl);
      }
      g.add(prop);
      props.push(prop);
    }

    // Open cargo door interior glow (red -> green jump light!)
    const lightMesh = new T.Mesh(
      new T.SphereGeometry(0.28, 8, 6),
      new T.MeshBasicMaterial({ color: 0xff2222 })
    );
    lightMesh.position.set(1.22, 0.4, 3.6);
    g.add(lightMesh);

    return { group: g, props, lightMesh };
  }

  function _createParachuteCanopy() {
    const g = new T.Group();
    const mCanopy = new T.MeshStandardMaterial({
      color: 0x5c6b52,
      roughness: 0.88,
      side: T.DoubleSide,
    });
    const canopy = new T.Mesh(new T.SphereGeometry(2.35, 14, 10, 0, TAU, 0, PI * 0.48), mCanopy);
    canopy.position.y = 3.25;
    canopy.castShadow = true;
    g.add(canopy);

    // Suspension shroud lines
    const lineMat = new T.LineBasicMaterial({ color: 0xc8d0d6, transparent: true, opacity: 0.72 });
    const pts = [];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      pts.push(new T.Vector3(0, 1.35, 0));
      pts.push(new T.Vector3(cos(a) * 2.25, 3.35, sin(a) * 2.25));
    }
    const lineGeo = new T.BufferGeometry().setFromPoints(pts);
    g.add(new T.LineSegments(lineGeo, lineMat));
    g.scale.set(0.15, 0.15, 0.15); // inflates smoothly!
    return g;
  }

  function attachParachute(actor, startX, startY, startZ, driftX = 0, driftZ = 0) {
    if (!actor || !_surfaceGroup) return;
    actor.x = startX;
    actor.y = startY;
    actor.z = startZ;
    actor.norwayZone = 'surface';
    actor.norwayParachute = true;
    actor.chuteDeadFall = false;
    actor.chuteVy = -4.2;
    const canopyGroup = _createParachuteCanopy();
    canopyGroup.position.set(startX, startY, startZ);
    _surfaceGroup.add(canopyGroup);
    _chutes.set(actor, {
      canopyGroup,
      active: true,
      deadFall: false,
      inflate: 0.15,
      driftX,
      driftZ,
      swayPh: Math.random() * TAU,
      fireCd: 1.2 + Math.random() * 1.4,
    });
  }

  function detachParachute(actor) {
    const ch = _chutes.get(actor);
    if (ch && ch.canopyGroup && ch.canopyGroup.parent) {
      ch.canopyGroup.parent.remove(ch.canopyGroup);
    }
    _chutes.delete(actor);
    if (actor) {
      actor.norwayParachute = false;
      actor.chuteDeadFall = false;
    }
  }

  // Spawn a clone ally airborne on a parachute
  function _spawnAirborneClone(x, y, z, idx) {
    if (typeof clones === 'undefined' || typeof person !== 'function') return null;
    if (typeof countAliveClones === 'function' && countAliveClones() >= (global.MAX_CLONES || 30)) return null;
    const model = person(true, 'soldier', true);
    if (typeof city !== 'undefined' && city) city.add(model.root);
    const knownEnemies = new Set();
    if (typeof enemy !== 'undefined') {
      for (let i = 0; i < enemy.length; i++) {
        const e = enemy[i];
        if (!e.dead && e.hp > 0 && e.uid && e.norwayZone !== 'bunker') knownEnemies.add(e.uid);
      }
    }
    const c = {
      isClone: true,
      uid: ((typeof p !== 'undefined' ? p : null) ? (typeof p !== 'undefined' ? p : null).nextUid++ : (1000 + idx)),
      seq: idx,
      x, y, z,
      yaw: 0, facing: 0, pitch: 0,
      hp: 95, maxHp: 95, dead: false,
      under: 0, norwayZone: 'surface',
      stance: 0, v: 0, step: 0, striding: 0, running: false,
      aim: false, trigger: 0, cooldown: 0.6,
      bleed: 0, bleedMinor: 0, bleedSerious: 0,
      fear: 0, panic: 0, pain: 0, injury: [0, 0, 0, 0, 0],
      bandage: 3, loss: 0, brush: [0, 0, 0],
      model, knownEnemies,
      mode: 'hunt', targetUid: 0,
      flankSide: (idx % 2 ? 1 : -1),
      flankRank: Math.floor(idx / 2) % 4,
      norwayParachute: true,
      chuteDeadFall: false,
    };
    if (typeof ensureHitZones === 'function') ensureHitZones(c);
    clones.push(c);
    attachParachute(c, x, y, z, (Math.random() - 0.5) * 1.4, (Math.random() - 0.5) * 1.4);
    if (typeof updateCloneButton === 'function') updateCloneButton();
    return c;
  }

  // ── Opening Airplane Cutscene & Repeatable No-Cutscene Clone Airdrop ───────
  function startOpeningCutscene() {
    if (!_surfaceGroup || !(typeof p !== 'undefined' ? p : null)) return;
    const pObj = (typeof p !== 'undefined' ? p : null);
    pObj.norwayZone = 'surface';
    pObj.norwayCutscene = true;
    pObj.norwayParachute = false;
    pObj.x = NW_DROP.x;
    pObj.z = NW_DROP.z;
    pObj.y = 60;

    const pm = _createTransportPlaneMesh();
    const plane = {
      ...pm,
      x: NW_DROP.x - 42,
      y: 62,
      z: NW_DROP.z + 24,
      vx: 13.5,
      vz: -7.2,
      life: 0,
      maxLife: 18,
      isCutscene: true,
      dropsPending: [],
      dropTimer: 0,
    };
    plane.group.position.set(plane.x, plane.y, plane.z);
    plane.group.rotation.y = atan2(-plane.vx, -plane.vz);
    _surfaceGroup.add(plane.group);
    _planes.push(plane);

    const selected = NORWAY_CLONE_ROSTER.filter(c => c.selected);
    _cutscene = {
      active: true,
      t: 0,
      dur: 6.2,
      jumpedPlayer: false,
      clonesRemaining: selected.length,
      clonesSpawned: 0,
      nextCloneAt: 2.3,
      plane,
    };

    if (_aaGun) {
      _aaGun.detected = false;
      _aaGun.detectRolled = false;
    }

    _showSkipButton(true);
    if (typeof say === 'function') say('Операция «Снежок» · Приготовиться к прыжку!', 4);
  }

  function skipOpeningCutscene() {
    if (!_cutscene || !_cutscene.active) return;
    const pObj = (typeof p !== 'undefined' ? p : null);
    const pl = _cutscene.plane;
    if (!_cutscene.jumpedPlayer && pObj) {
      _cutscene.jumpedPlayer = true;
      attachParachute(pObj, NW_DROP.x, 42, NW_DROP.z, 0, 0);
    }
    while (_cutscene.clonesSpawned < _cutscene.clonesRemaining) {
      const idx = _cutscene.clonesSpawned++;
      const ang = (idx / max(1, _cutscene.clonesRemaining)) * TAU;
      _spawnAirborneClone(
        NW_DROP.x + cos(ang) * (4.5 + (idx % 3) * 2.2),
        40 + (idx % 4) * 2.5,
        NW_DROP.z + sin(ang) * (4.5 + (idx % 3) * 2.2),
        idx
      );
    }
    _cutscene.active = false;
    if (pObj) pObj.norwayCutscene = false;
    _showSkipButton(false);
    if (typeof say === 'function') say('Парашют раскрыт! Можно вести огонь с воздуха!', 4);
  }

  // Repeatable NO-CUTSCENE clone reinforcement plane drop loop!
  function norwayCallCloneAirdrop() {
    if (!(typeof p !== 'undefined' ? p : null) || !_surfaceGroup) return false;
    if ((typeof p !== 'undefined' ? p : null).norwayCutscene) return false;
    if (_reinforceCooldown > 0) {
      if (typeof say === 'function') say('Самолёт подкрепления будет готов через ' + Math.ceil(_reinforceCooldown) + ' с', 2.5);
      return false;
    }
    const maxCl = global.MAX_CLONES || 30;
    const aliveNow = (typeof countAliveClones === 'function') ? countAliveClones() : 0;
    if (aliveNow >= maxCl) {
      if (typeof say === 'function') say('Достигнут лимит союзных клонов (' + maxCl + ')', 2.5);
      return false;
    }
    const want = max(2, getSelectedCloneCount() || 4);
    const dropCount = min(want, maxCl - aliveNow);
    const tx = clamp((typeof p !== 'undefined' ? p : null).x, -64, 52);
    const tz = clamp((typeof p !== 'undefined' ? p : null).z, -58, 72);

    const pm = _createTransportPlaneMesh();
    pm.lightMesh.material.color.setHex(0x33ff66);
    const plane = {
      ...pm,
      x: tx - 65,
      y: 54,
      z: tz + 30,
      vx: 16.5,
      vz: -7.5,
      life: 0,
      maxLife: 16,
      isCutscene: false,
      dropsPending: [],
      dropTimer: 2.2,
    };
    for (let i = 0; i < dropCount; i++) plane.dropsPending.push(i);
    plane.group.position.set(plane.x, plane.y, plane.z);
    plane.group.rotation.y = atan2(-plane.vx, -plane.vz);
    _surfaceGroup.add(plane.group);
    _planes.push(plane);

    _reinforceCooldown = 12.0;
    if (typeof say === 'function') say('✈ Самолёт подкрепления в воздухе — сброс ' + dropCount + ' клонов на парашютах!', 4);
    if (typeof updateCloneButton === 'function') updateCloneButton();
    return true;
  }

  // ── 50 Initial Enemies + Infinite 10-Man Commander Road Reinforcements ─────
  function spawnNorwayEnemies() {
    if (typeof spawn !== 'function') return;
    _commander = null;
    _cmdReinforceTimer = 26;
    _cmdWaveCount = 0;

    const addE = (kind, x, z, zone, extra = {}) => {
      const y = zone === 'bunker'
        ? (extra.bunkerFloor === -2 ? NW_BUNKER_F2_Y : NW_BUNKER_F1_Y)
        : (extra.forceY != null ? extra.forceY : norwaySurfaceTerrainY(x, z));
      const a = spawn(kind, x, z, y, extra);
      if (a) {
        a.norwayZone = zone;
        a.norwayFloor = zone === 'bunker' ? (extra.bunkerFloor || -1) : 0;
        if (extra.forceY != null) a.y = extra.forceY;
      }
      return a;
    };

    // 1. Forest, Wooden Cabin & Spitfire clearing (8 enemies)
    const forestPts = [
      [-50, 62], [-60, 52], [-44, 48], [-30, 58],
      [-14, 46], [-26, 40], [-38, 32], [-18, 30],
    ];
    for (const [x, z] of forestPts) addE('soldier', x, z, 'surface');

    // 2. Swamp edge & Crossroads stuck truck (7 enemies)
    const roadPts = [
      [40, 22], [47, 15], [42, 12], // around snow-stuck truck
      [34, 4], [28, -8], [18, 28], [-22, 18],
    ];
    for (const [x, z] of roadPts) addE('soldier', x, z, 'surface');

    // 3. Military Base Surface (19 enemies: 15 guards + 1 MG Watchtower + 2 AA Crew + 1 Base Commander)
    const baseGuards = [
      [14, -27], [20, -27], [8, -32], [24, -34], [4, -40],
      [-2, -46], [14, -46], [28, -42], [32, -52], [22, -58],
      [6, -58], [-4, -62], [14, -66], [24, -70], [11, -82], // pier guard
    ];
    for (const [x, z] of baseGuards) addE('soldier', x, z, 'surface');

    // Watchtower MG Gunner (working mounted MG!)
    addE('soldier', NW_TOWER.x, NW_TOWER.z + 0.5, 'surface', {
      forceY: NW_TOWER.deckY,
      mountedMg: { x: NW_TOWER.x, y: NW_TOWER.deckY + 1.08, z: NW_TOWER.z + 1.35, bearing: PI },
      bearing: PI,
      yaw: PI,
    });

    // AA Gun Crew (2 soldiers)
    const aa1 = addE('soldier', NW_AA_POS.x - 1.2, NW_AA_POS.z - 0.8, 'surface');
    const aa2 = addE('soldier', NW_AA_POS.x + 1.2, NW_AA_POS.z - 0.8, 'surface');
    if (_aaGun) {
      _aaGun.crew = [];
      if (aa1) _aaGun.crew.push(aa1);
      if (aa2) _aaGun.crew.push(aa2);
    }

    // Base Commander (calls infinite 10-man road reinforcements while alive!)
    _commander = addE('commander', 8, -50, 'surface');
    if (_commander) {
      _commander.isNorwayCommander = true;
      _commander.hp = 160;
      _commander.maxHp = 160;
    }

    // 4. 2-Floor Underground Bunker (16 enemies: 8 on Floor -1, 8 on Floor -2)
    const bF1 = [
      [12, -54], [4, -52], [-4, -52], [-10, -40],
      [-8, -64], [10, -66], [24, -64], [26, -38],
    ];
    for (const [x, z] of bF1) addE('soldier', x, z, 'bunker', { bunkerFloor: -1 });

    const bF2 = [
      [10, -52], [-2, -52], [-10, -40], [-8, -65],
      [8, -38], [16, -65], [26, -64], [24, -40],
    ];
    for (const [x, z] of bF2) addE('soldier', x, z, 'bunker', { bunkerFloor: -2 });
  }

  function _recycleOldDeadEnemiesIfNeeded() {
    if (typeof enemy === 'undefined') return;
    let deadCount = 0;
    for (let i = 0; i < enemy.length; i++) if (enemy[i].dead || enemy[i].hp <= 0) deadCount++;
    if (deadCount < 32) return;
    let removed = 0;
    for (let i = enemy.length - 1; i >= 0 && removed < 10; i--) {
      const e = enemy[i];
      if ((e.dead || e.hp <= 0) && !e.isNorwayCommander) {
        if (e.model?.root && typeof detachObj === 'function') detachObj(e.model.root);
        enemy.splice(i, 1);
        removed++;
      }
    }
  }

  function spawnCommanderRoadReinforcements() {
    if (typeof spawn !== 'function') return 0;
    _recycleOldDeadEnemiesIfNeeded();
    _cmdWaveCount++;
    const useEast = (_cmdWaveCount % 2 === 1);
    const route = useEast ? ROAD_WAYPOINTS_EAST : ROAD_WAYPOINTS_SOUTH;
    const start = route[0];
    let spawned = 0;
    for (let i = 0; i < 10; i++) {
      const col = (i % 2 === 0 ? -1.4 : 1.4);
      const row = Math.floor(i / 2) * 2.1;
      const sx = clamp(start.x + (useEast ? -row : col), -88, 88);
      const sz = clamp(start.z + (useEast ? col : -row), -88, 90);
      const sy = norwaySurfaceTerrainY(sx, sz);
      const a = spawn('soldier', sx, sz, sy, {});
      if (a) {
        a.norwayZone = 'surface';
        a.norwayFloor = 0;
        a.norwayRoadRoute = route;
        a.norwayRouteIdx = 1;
        a.alert = 4.0;
        spawned++;
      }
    }
    if (typeof say === 'function') {
      say('⚠ Командир базы вызвал подкрепление! По дороге идёт отряд из ' + spawned + ' солдат!', 5);
    }
    return spawned;
  }

  // ── AA Gun & Flak VFX ──────────────────────────────────────────────────────
  function _aaGunOperational() {
    if (!_aaGun || !_aaGun.alive) return false;
    // Operational if at least one AA crew member is alive (or no crew spawned yet)
    if (_aaGun.crew && _aaGun.crew.length > 0) {
      return _aaGun.crew.some(c => c && !c.dead && c.hp > 0);
    }
    return true;
  }

  let _aaTracerGeo = null, _aaTracerMat = null, _flakPuffGeo = null, _flakFlashGeo = null, _flakPuffMat = null, _flakFlashMat = null;
  const _aaTracerPool = [], _flakPool = [];
  function _ensureAAVFXRes() {
    if (!_aaTracerGeo) _aaTracerGeo = new T.BoxGeometry(0.14, 0.14, 4.2);
    if (!_aaTracerMat) _aaTracerMat = new T.MeshBasicMaterial({ color: 0xffd855 });
    if (!_flakPuffGeo) _flakPuffGeo = new T.SphereGeometry(1.4, 8, 6);
    if (!_flakFlashGeo) _flakFlashGeo = new T.SphereGeometry(1.18, 8, 6);
    if (!_flakPuffMat) _flakPuffMat = new T.MeshBasicMaterial({ color: 0x1e2024, transparent: true, opacity: 0.78, depthWrite: false });
    if (!_flakFlashMat) _flakFlashMat = new T.MeshBasicMaterial({ color: 0xffaa33, transparent: true, opacity: 0.98, blending: T.AdditiveBlending, depthWrite: false });
  }
  window.prewarmNorwayVFX = function () {
    _ensureAAVFXRes();
    return [new T.Mesh(_aaTracerGeo, _aaTracerMat), new T.Mesh(_flakPuffGeo, _flakPuffMat), new T.Mesh(_flakFlashGeo, _flakFlashMat)];
  };

  function _spawnAATracerAndFlak(fromPt, toPt) {
    if (!_surfaceGroup || !_aaGun) return;
    _ensureAAVFXRes();
    const dir = toPt.clone().sub(fromPt).normalize();
    const bolt = _aaTracerPool.pop() || new T.Mesh(_aaTracerGeo, _aaTracerMat);
    bolt.visible = true;
    bolt.position.copy(fromPt);
    bolt.lookAt(toPt);
    _surfaceGroup.add(bolt);
    _aaGun.tracers.push({
      mesh: bolt,
      vel: dir.multiplyScalar(78),
      targetPt: toPt.clone(),
      life: 1.4,
    });
  }

  function _spawnFlakBurst(pt) {
    if (!_surfaceGroup || !_aaGun) return;
    _ensureAAVFXRes();
    let entry = _flakPool.pop();
    if (!entry) {
      const g = new T.Group();
      const puff = new T.Mesh(_flakPuffGeo, _flakPuffMat);
      const flash = new T.Mesh(_flakFlashGeo, _flakFlashMat);
      g.add(puff, flash);
      entry = { group: g, puff, flash };
    }
    entry.group.position.copy(pt);
    entry.puff.scale.setScalar(1);
    entry.flash.visible = true;
    entry.group.visible = true;
    _surfaceGroup.add(entry.group);
    _aaGun.flaks.push({ group: entry.group, puff: entry.puff, flash: entry.flash, life: 0.95, maxLife: 0.95 });
    if (typeof sound === 'function') sound('blast', 0.45, null, 1.35);
  }

  function norwayOnAirborneShot() {
    if (_aaGun && _aaGunOperational()) {
      if (!_aaGun.detected) {
        _aaGun.detected = true;
        if (typeof say === 'function') say('⚠ Зенитка обнаружила десант в воздухе!', 4);
      }
    }
  }

  // ── Parachute Physics (Living Descent + Dead-in-Parachute Fall!) ───────────
  function _tickParachutes(dt) {
    const pObj = (typeof p !== 'undefined' ? p : null);
    for (const [actor, ch] of _chutes.entries()) {
      if (!actor) { _chutes.delete(actor); continue; }
      const isDead = (actor === pObj) ? (actor.hp <= 0 || actor.out > 0) : (actor.dead || actor.hp <= 0);

      // If someone dies while in parachute -> they keep falling dead to the ground!
      if (isDead && !ch.deadFall) {
        ch.deadFall = true;
        actor.chuteDeadFall = true;
        actor.chuteVy = min(actor.chuteVy || -4.2, -5.0);
        // Trigger ragdoll/limp state on death
        if (actor === pObj) {
          if (typeof startRag === 'function' && typeof player !== 'undefined') startRag(pObj, player);
        } else {
          actor.dead = true;
          if (typeof startRag === 'function' && actor.model) startRag(actor, actor.model);
        }
        if (typeof say === 'function' && actor === pObj) say('Вы погибли в воздухе — падение на землю…', 3.5);
      }

      const groundY = norwaySurfaceTerrainY(actor.x, actor.z);

      if (ch.deadFall) {
        // Accelerating dead fall under gravity until slamming into the snow!
        actor.chuteVy = max(-24, (actor.chuteVy || -5.0) - 9.8 * dt);
        actor.y += actor.chuteVy * dt;
        actor.x = clamp(actor.x + ch.driftX * 0.4 * dt, -NW_BOUNDS.x + 2, NW_BOUNDS.x - 2);
        actor.z = clamp(actor.z + ch.driftZ * 0.4 * dt, -NW_BOUNDS.z + 2, NW_BOUNDS.z - 2);

        // Canopy drifts away & collapses above the falling corpse
        if (ch.canopyGroup) {
          ch.canopyGroup.position.set(actor.x, actor.y + 3.2, actor.z);
          ch.canopyGroup.scale.multiplyScalar(max(0.2, 1 - dt * 0.65));
          ch.canopyGroup.rotation.z += dt * 1.4;
        }
        // Keep ragdoll body synced with falling position
        const rig = (actor === pObj) ? (typeof player !== 'undefined' ? player : null) : actor.model;
        if (rig && rig.root) {
          rig.root.position.set(actor.x, actor.y, actor.z);
        }
        if (rig && rig.rag && rig.rag.n) {
          for (let k = 0; k < rig.rag.n.length; k++) {
            rig.rag.n[k].y += actor.chuteVy * dt;
          }
        }

        if (actor.y <= groundY + 0.05) {
          actor.y = groundY;
          stampSnowTrack(actor.x, actor.z, 0.85, 1.4, actor.yaw || 0);
          for (let k = 0; k < 5; k++) spawnSnowPuff(actor.x, groundY, actor.z, 1.6);
          if (typeof sound === 'function') sound('mud0', 0.85, actor);
          detachParachute(actor);
        }
        continue;
      }

      // Living parachute descent
      ch.inflate = min(1, ch.inflate + dt * 1.45);
      ch.swayPh += dt * 1.7;
      actor.chuteVy = -4.2;
      actor.y += actor.chuteVy * dt;

      if (actor === pObj) {
        // Player steers parachute drift with joystick / WASD
        const dx = clamp(((typeof stick !== 'undefined' ? stick : null) ? (typeof stick !== 'undefined' ? stick : null).x : 0) + ((typeof keys !== 'undefined' ? keys : null)?.KeyD ? 1 : 0) - ((typeof keys !== 'undefined' ? keys : null)?.KeyA ? 1 : 0), -1, 1);
        const dz = clamp(((typeof stick !== 'undefined' ? stick : null) ? (typeof stick !== 'undefined' ? stick : null).z : 0) + ((typeof keys !== 'undefined' ? keys : null)?.KeyW ? 1 : 0) - ((typeof keys !== 'undefined' ? keys : null)?.KeyS ? 1 : 0), -1, 1);
        const spd = 6.2;
        const mx = (dx * cos(pObj.yaw) + dz * sin(pObj.yaw)) * spd * dt;
        const mz = (dx * sin(pObj.yaw) - dz * cos(pObj.yaw)) * spd * dt;
        pObj.x = clamp(pObj.x + mx, -NW_BOUNDS.x + 3, NW_BOUNDS.x - 3);
        pObj.z = clamp(pObj.z + mz, -NW_BOUNDS.z + 3, NW_BOUNDS.z - 3);
        pObj.facing = pObj.yaw;
        pObj.v = 0;
        pObj.striding = 0;
      } else {
        // Clone gently drifts toward drop zone / player & fires from the air!
        actor.x = clamp(actor.x + ch.driftX * dt, -NW_BOUNDS.x + 3, NW_BOUNDS.x - 3);
        actor.z = clamp(actor.z + ch.driftZ * dt, -NW_BOUNDS.z + 3, NW_BOUNDS.z - 3);
        ch.fireCd -= dt;
        if (ch.fireCd <= 0 && typeof enemy !== 'undefined') {
          ch.fireCd = 1.6 + Math.random() * 1.4;
          // Find nearest surface enemy within 65m and shoot from the air!
          let bestE = null, bestD = 65;
          for (let i = 0; i < enemy.length; i++) {
            const e = enemy[i];
            if (!e || e.dead || e.hp <= 0 || e.norwayZone === 'bunker') continue;
            const d = hypot(e.x - actor.x, e.z - actor.z);
            if (d < bestD) { bestD = d; bestE = e; }
          }
          if (bestE) {
            actor.yaw = atan2(bestE.x - actor.x, actor.z - bestE.z);
            actor.facing = actor.yaw;
            actor.trigger = 0.25;
            if (typeof hit === 'function' && Math.random() < 0.35) {
              hit(bestE, 1, 22, false);
            }
            if (typeof sound === 'function') sound('22', 0.45, actor);
            norwayOnAirborneShot();
          }
        }
      }

      if (ch.canopyGroup) {
        ch.canopyGroup.position.set(actor.x, actor.y, actor.z);
        ch.canopyGroup.scale.setScalar(ch.inflate);
        ch.canopyGroup.rotation.z = sin(ch.swayPh) * 0.08;
        ch.canopyGroup.rotation.x = cos(ch.swayPh * 0.7) * 0.06;
      }

      // Touchdown on snowy terrain!
      if (actor.y <= groundY + 0.08) {
        actor.y = groundY;
        stampSnowTrack(actor.x, actor.z, 0.55, 1.2, actor.yaw || 0);
        for (let k = 0; k < 4; k++) spawnSnowPuff(actor.x, groundY, actor.z, 1.2);
        if (typeof sound === 'function') sound('mud0', 0.7, actor);
        detachParachute(actor);
        if (actor === pObj && typeof say === 'function') {
          say('Приземление! Проберитесь на базу и проникните в подземный бункер.', 5);
        }
      }
    }
  }

  // ── Main Per-Frame Tick ────────────────────────────────────────────────────
  function _getDt() { return (typeof dt !== 'undefined' && dt > 0) ? dt : 0.016; }
  function tickNorway() {
    if (!_root || !(typeof p !== 'undefined' ? p : null)) return;
    const pObj = (typeof p !== 'undefined' ? p : null);
    const dt = min(0.05, _getDt());
    const t = (typeof now !== 'undefined' ? now : 0) || (performance.now() * 0.001);

    // 1. Surface <-> Underground Bunker visibility & atmosphere culling
    const inBunker = pObj.norwayZone === 'bunker';
    if (_surfaceGroup) _surfaceGroup.visible = !inBunker;
    if (_bunkerGroup) _bunkerGroup.visible = inBunker;
    if (typeof enemy !== 'undefined') {
      for (let i = 0; i < enemy.length; i++) {
        const e = enemy[i];
        if (!e || !e.model) continue;
        const sameZone = (e.norwayZone === 'bunker') === inBunker;
        if (!sameZone) e.model.root.visible = false;
      }
    }
    if (typeof clones !== 'undefined') {
      for (let i = 0; i < clones.length; i++) {
        const c = clones[i];
        if (!c || !c.model) continue;
        const sameZone = (c.norwayZone === 'bunker') === inBunker;
        if (!sameZone) c.model.root.visible = false;
      }
    }

    // 2. Cooldowns
    if (_reinforceCooldown > 0) {
      _reinforceCooldown = max(0, _reinforceCooldown - dt);
      if (typeof updateCloneButton === 'function') updateCloneButton();
    }

    // 3. Opening Airplane Cutscene
    if (_cutscene && _cutscene.active) {
      _cutscene.t += dt;
      const pl = _cutscene.plane;
      if (_cutscene.t > 1.3 && pl && pl.lightMesh) {
        pl.lightMesh.material.color.setHex(0x33ff66); // GREEN JUMP LIGHT!
      }
      if (!_cutscene.jumpedPlayer && _cutscene.t >= 2.0) {
        _cutscene.jumpedPlayer = true;
        attachParachute(pObj, pl.x + 1.5, pl.y - 2.0, pl.z + 3.2, 0.3, -0.3);
        if (typeof say === 'function') say('ПРЫЖОК! Раскрываем парашюты!', 3);
      }
      if (_cutscene.clonesSpawned < _cutscene.clonesRemaining && _cutscene.t >= _cutscene.nextCloneAt) {
        const idx = _cutscene.clonesSpawned++;
        _cutscene.nextCloneAt = _cutscene.t + 0.38;
        _spawnAirborneClone(
          pl.x + (Math.random() - 0.5) * 3.5,
          pl.y - 2.2,
          pl.z + 3.5 + (Math.random() - 0.5) * 3.5,
          idx
        );
      }
      if (_cutscene.t >= _cutscene.dur) {
        _cutscene.active = false;
        pObj.norwayCutscene = false;
        _showSkipButton(false);
        if (typeof say === 'function') say('Управление передано в воздухе — стреляйте и маневрируйте к земле!', 4.5);
      }
    }

    // 4. Transport Planes (cutscene + repeatable no-cutscene clone airdrops)
    for (let i = _planes.length - 1; i >= 0; i--) {
      const pl = _planes[i];
      pl.life += dt;
      pl.x += pl.vx * dt;
      pl.z += pl.vz * dt;
      pl.group.position.set(pl.x, pl.y, pl.z);
      for (let k = 0; k < pl.props.length; k++) pl.props[k].rotation.z += dt * 36;

      if (!pl.isCutscene && pl.dropsPending.length > 0) {
        pl.dropTimer -= dt;
        if (pl.dropTimer <= 0) {
          pl.dropTimer = 0.42;
          const idx = pl.dropsPending.shift();
          _spawnAirborneClone(
            pl.x + (Math.random() - 0.5) * 3.0,
            pl.y - 2.5,
            pl.z + 2.5 + (Math.random() - 0.5) * 3.0,
            100 + idx + Math.floor(t * 10)
          );
        }
      }
      if (pl.life >= pl.maxLife) {
        if (pl.group.parent) pl.group.parent.remove(pl.group);
        _planes.splice(i, 1);
      }
    }

    // 5. Parachute physics (player + clones, living & dead-fall)
    _tickParachutes(dt);

    // 6. Surface-only systems: Snowfall, Snow tracks, Snow puffs, Campfire, Spitfire smoke, Swamp, AA Gun
    if (!inBunker) {
      // Continuous snowfall following camera
      if (_snowParticles && _snowGeo && (typeof camera !== 'undefined' ? camera : null)) {
        const cx = (typeof camera !== 'undefined' ? camera : null).position.x, cy = (typeof camera !== 'undefined' ? camera : null).position.y, cz = (typeof camera !== 'undefined' ? camera : null).position.z;
        const pos = _snowGeo.attributes.position.array;
        for (let i = 0; i < pos.length; i += 3) {
          pos[i]     += (0.85 + 0.35 * sin(t + i)) * dt;
          pos[i + 1] -= 3.6 * dt;
          pos[i + 2] += 0.45 * dt;
          if (pos[i + 1] < cy - 10) pos[i + 1] = cy + 22;
          if (pos[i] - cx > 32) pos[i] -= 64;
          else if (pos[i] - cx < -32) pos[i] += 64;
          if (pos[i + 2] - cz > 32) pos[i + 2] -= 64;
          else if (pos[i + 2] - cz < -32) pos[i + 2] += 64;
        }
        _snowGeo.attributes.position.needsUpdate = true;
      }

      // Snow puffs update
      for (let i = _snowPuffs.length - 1; i >= 0; i--) {
        const pf = _snowPuffs[i];
        pf.life -= dt;
        pf.mesh.position.x += pf.vx * dt;
        pf.mesh.position.y += pf.vy * dt;
        pf.mesh.position.z += pf.vz * dt;
        pf.vy -= 2.8 * dt;
        const u = clamp(pf.life / pf.maxLife, 0, 1);
        pf.mesh.scale.setScalar(pf.scale * (0.4 + 0.9 * (1 - u)));
        if (pf.life <= 0) {
          if (pf.mesh.parent) pf.mesh.parent.remove(pf.mesh);
          _snowPuffs.splice(i, 1);
        }
      }

      // Campfire flicker, rising ember sparks, chimney smoke, aurora & HQ beacon
      if (_campfireLight) {
        _campfireLight.intensity = 5.4 + 1.2 * sin(t * 11.3) + 0.7 * cos(t * 19.7);
      }
      for (let i = 0; i < _campfireSparks.length; i++) {
        const sp = _campfireSparks[i];
        sp.userData.phase = (sp.userData.phase + dt * 0.55) % 1;
        const u = sp.userData.phase;
        sp.position.set(cos(sp.userData.ang + t * 2.2) * (0.14 + u * 0.42), 0.35 + u * 2.6, sin(sp.userData.ang + t * 1.9) * (0.14 + u * 0.42));
        sp.scale.setScalar(1 - u * 0.8);
      }
      for (let i = 0; i < _chimneySmoke.length; i++) {
        const cs = _chimneySmoke[i];
        cs.userData.phase = (cs.userData.phase + dt * 0.16) % 1;
        const u = cs.userData.phase;
        cs.position.set(cs.userData.bx + u * 2.0, cs.userData.by + u * 4.2, cs.userData.bz + u * 1.1);
        cs.scale.setScalar(0.55 + u * 1.6);
        cs.material.opacity = (1 - u) * 0.24;
      }
      for (let i = 0; i < _auroraRibbons.length; i++) {
        const ar = _auroraRibbons[i];
        ar.material.opacity = ar.userData.baseOp * (0.78 + 0.24 * sin(t * 0.55 + ar.userData.idx * 2.1));
      }
      if (_hqBeaconMesh) {
        _hqBeaconMesh.visible = (Math.floor(t * 1.8) % 2) === 0;
      }
      for (let i = 0; i < _campfireFlames.length; i++) {
        const fm = _campfireFlames[i];
        const s = 0.8 + 0.35 * sin(t * 12 + i * 2.1);
        fm.scale.set(0.85 + 0.2 * cos(t * 9 + i), s, 0.85 + 0.2 * sin(t * 9 + i));
      }
      for (let i = 0; i < _spitSmokePuffs.length; i++) {
        const sm = _spitSmokePuffs[i];
        sm.userData.phase = (sm.userData.phase + dt * 0.22) % 1;
        const u = sm.userData.phase;
        const sy = norwaySurfaceTerrainY(NW_SPITFIRE.x, NW_SPITFIRE.z);
        sm.position.set(NW_SPITFIRE.x - 1.1 + u * 2.2, sy + 0.8 + u * 5.2, NW_SPITFIRE.z - 1.1 + u * 1.4);
        sm.scale.setScalar(0.5 + u * 1.8);
        sm.material.opacity = (1 - u) * 0.38;
      }

      // Stamp knee-deep snow tracks for player, clones & enemies moving on snow
      _tickSnowFootprints(pObj);
      if (typeof clones !== 'undefined') {
        for (let i = 0; i < clones.length; i++) {
          if (clones[i] && !clones[i].dead && !clones[i].norwayParachute) _tickSnowFootprints(clones[i]);
        }
      }
      if (typeof enemy !== 'undefined') {
        for (let i = 0; i < enemy.length; i++) {
          const e = enemy[i];
          if (e && !e.dead && e.norwayZone !== 'bunker') _tickSnowFootprints(e);
        }
      }

      // Deep swamp hazard
      if (!pObj.norwayParachute && !pObj.norwayCutscene && norwayIsDeepSwamp(pObj.x, pObj.z)) {
        _swampDmgAcc += dt;
        if (_swampDmgAcc > 1.2) {
          _swampDmgAcc = 0;
          pObj.cold = min(100, (pObj.cold || 0) + 4);
          pObj.hp = max(1, pObj.hp - 6);
          if (typeof say === 'function') say('Трясина! Выбирайтесь на кочки или дорогу!', 2.2);
        }
      } else {
        _swampDmgAcc = 0;
      }

      // Working AA Flak Gun tracking & firing at airborne parachutists / planes
      _tickAAGun(dt, t);
    }

    // 7. Commander Infinite 10-Man Road Reinforcements
    _tickCommanderReinforcements(dt);

    // 8. Underground Bunker C4 Timers, Turbine Rotor & Research Model Animations
    if (inBunker) {
      for (let i = 0; i < _bunkerRotors.length; i++) _bunkerRotors[i].rotation.x += dt * 3.8;
    }
    _tickBunkerObjectives(dt, t);

    // 9. Update Mission HUD Objective Banner
    _updateObjectiveHud();
  }

  function _tickSnowFootprints(actor) {
    if (!actor || actor.norwayZone === 'bunker' || actor.norwayParachute) return;
    const prev = _stepTrackAcc.get(actor);
    if (!prev) {
      _stepTrackAcc.set(actor, { x: actor.x, z: actor.z, side: 1 });
      return;
    }
    const d = hypot(actor.x - prev.x, actor.z - prev.z);
    if (d >= 0.68) {
      prev.x = actor.x;
      prev.z = actor.z;
      prev.side = -prev.side;
      const yaw = actor.facing || actor.yaw || 0;
      const sx = actor.x + cos(yaw) * 0.14 * prev.side;
      const sz = actor.z + sin(yaw) * 0.14 * prev.side;
      const rad = actor.stance === 2 ? 0.42 : 0.26;
      stampSnowTrack(sx, sz, rad, actor.stance === 2 ? 1.8 : 1.35, yaw);
      if (actor === (typeof p !== 'undefined' ? p : null) && norwaySnowDepth(sx, sz) > 0.25) {
        spawnSnowPuff(sx, norwaySurfaceTerrainY(sx, sz), sz, 0.75);
      }
    }
  }

  function _tickAAGun(dt, t) {
    if (!_aaGun) return;
    // Update existing AA tracers
    for (let i = _aaGun.tracers.length - 1; i >= 0; i--) {
      const tr = _aaGun.tracers[i];
      tr.life -= dt;
      tr.mesh.position.addScaledVector(tr.vel, dt);
      if (tr.life <= 0 || tr.mesh.position.distanceTo(tr.targetPt) < 3.5) {
        _spawnFlakBurst(tr.mesh.position);
        if (tr.mesh.parent) tr.mesh.parent.remove(tr.mesh);
        if (_aaTracerPool.length < 16) _aaTracerPool.push(tr.mesh);
        _aaGun.tracers.splice(i, 1);
      }
    }
    // Update existing Flak puffs
    for (let i = _aaGun.flaks.length - 1; i >= 0; i--) {
      const fl = _aaGun.flaks[i];
      fl.life -= dt;
      const u = clamp(fl.life / fl.maxLife, 0, 1);
      fl.puff.scale.setScalar(1 + (1 - u) * 1.9);
      fl.flash.visible = u > 0.72;
      if (fl.life <= 0) {
        if (fl.group.parent) fl.group.parent.remove(fl.group);
        if (_flakPool.length < 16) _flakPool.push({ group: fl.group, puff: fl.puff, flash: fl.flash });
        _aaGun.flaks.splice(i, 1);
      }
    }

    if (!_aaGunOperational()) {
      if (_aaGun.lightCone) _aaGun.lightCone.visible = false;
      return;
    }

    // Collect airborne parachutists (player + clones)
    const airborne = [];
    for (const [act, ch] of _chutes.entries()) {
      if (act && !ch.deadFall && act.hp > 0 && !act.dead) airborne.push(act);
    }

    if (airborne.length > 0) {
      // Roll detection chance once per drop (55% base chance, or guaranteed if closer than 65m to base!)
      if (!_aaGun.detectRolled) {
        _aaGun.detectRolled = true;
        if (Math.random() < 0.60) {
          _aaGun.detected = true;
          if (typeof say === 'function') say('⚠ Прожектор и зенитка заметили десант в воздухе!', 4);
        }
      }
      if (!_aaGun.detected) {
        for (const a of airborne) {
          if (hypot(a.x - _aaGun.x, a.z - _aaGun.z) < 68) {
            _aaGun.detected = true;
            if (typeof say === 'function') say('⚠ Зенитка открыла огонь по парашютистам!', 4);
            break;
          }
        }
      }

      if (_aaGun.detected) {
        const tgt = airborne[Math.floor(t) % airborne.length];
        const dx = tgt.x - _aaGun.x, dy = (tgt.y + 1.2) - (_aaGun.y + 1.7), dz = tgt.z - _aaGun.z;
        const hd = hypot(dx, dz) || 1;
        _aaGun.yawPivot.rotation.y = atan2(dx, dz);
        _aaGun.pitchPivot.rotation.x = -atan2(dy, hd);
        if (_aaGun.lightCone) {
          _aaGun.lightCone.visible = true;
          _aaGun.lightCone.lookAt(tgt.x, tgt.y + 1.0, tgt.z);
        }
        _aaGun.fireCd -= dt;
        if (_aaGun.fireCd <= 0) {
          _aaGun.fireCd = 0.55 + Math.random() * 0.35;
          const tip = new T.Vector3();
          _aaGun.barrelTip.getWorldPosition(tip);
          const aimPt = new T.Vector3(
            tgt.x + (Math.random() - 0.5) * 6.5,
            tgt.y + 1.0 + (Math.random() - 0.5) * 4.5,
            tgt.z + (Math.random() - 0.5) * 6.5
          );
          _spawnAATracerAndFlak(tip, aimPt);
          // Chance for flak shrapnel to wound/kill airborne parachutist!
          if (aimPt.distanceTo(new T.Vector3(tgt.x, tgt.y + 1, tgt.z)) < 3.4) {
            if (tgt === (typeof p !== 'undefined' ? p : null)) {
              (typeof p !== 'undefined' ? p : null).hp = max(0, (typeof p !== 'undefined' ? p : null).hp - 28);
            } else if (typeof hit === 'function') {
              hit(tgt, 1, 55, false);
            }
          }
        }
        return;
      }
    } else {
      _aaGun.detectRolled = false;
      _aaGun.detected = false;
    }

    // Idle searchlight sweep over the snowy sky
    _aaGun.sweepAng += dt * 0.45;
    _aaGun.yawPivot.rotation.y = sin(_aaGun.sweepAng) * 1.1 + PI;
    _aaGun.pitchPivot.rotation.x = -0.55;
    if (_aaGun.lightCone) {
      _aaGun.lightCone.visible = true;
      _aaGun.lightCone.lookAt(
        _aaGun.x + sin(_aaGun.sweepAng) * 40,
        36,
        _aaGun.z + 35
      );
    }
  }

  function _tickCommanderReinforcements(dt) {
    // Advance any road-marching reinforcement soldiers along their waypoints into the base
    if (typeof enemy !== 'undefined') {
      for (let i = 0; i < enemy.length; i++) {
        const e = enemy[i];
        if (!e || e.dead || e.hp <= 0 || !e.norwayRoadRoute) continue;
        const wp = e.norwayRoadRoute[e.norwayRouteIdx];
        if (!wp) { e.norwayRoadRoute = null; continue; }
        const dx = wp.x - e.x, dz = wp.z - e.z, d = hypot(dx, dz);
        if (d < 3.5) {
          e.norwayRouteIdx++;
        } else if (!e.seen) {
          const spd = 2.6 * dt;
          e.x += (dx / d) * spd;
          e.z += (dz / d) * spd;
          e.y = norwaySurfaceTerrainY(e.x, e.z);
          e.yaw = atan2(dx, -dz);
          e.facing = e.yaw;
          e.striding = 0.85;
        }
      }
    }

    // Commander calls infinite reinforcements every 32 s while alive & base alerted
    if (!_commander || _commander.dead || _commander.hp <= 0) return;
    const pObj = (typeof p !== 'undefined' ? p : null);
    if (!pObj || pObj.norwayCutscene) return;
    const nearBase = hypot(pObj.x - 10, pObj.z + 50) < 92 || _commander.alert > 0.2;
    if (!nearBase) return;
    _cmdReinforceTimer -= dt;
    if (_cmdReinforceTimer <= 0) {
      _cmdReinforceTimer = 32.0;
      spawnCommanderRoadReinforcements();
    }
  }

  function _tickBunkerObjectives(dt, t) {
    for (let i = 0; i < _c4Spots.length; i++) {
      const sp = _c4Spots[i];
      if (!sp.detonated && sp.marker) {
        sp.marker.rotation.y = t * 2.2 + i;
        sp.marker.position.y = 2.55 + 0.12 * sin(t * 4 + i);
      }
      if (sp.planted && !sp.detonated) {
        sp.timer -= dt;
        if (sp.led) sp.led.visible = Math.floor(sp.timer * 8) % 2 === 0;
        if (sp.timer <= 0) {
          sp.detonated = true;
          if (sp.marker) sp.marker.visible = false;
          if (sp.chargeMesh) sp.chargeMesh.visible = false;
          // Shatter equipment visually
          sp.targetGroup.scale.set(1.0, 0.22, 1.0);
          if (typeof sound === 'function') sound('blast', 1.0);
          if (typeof say === 'function') {
            const done = _c4Spots.filter(s => s.detonated).length;
            say('💥 ВЗРЫВ! ' + sp.name + ' уничтожен (' + done + '/5)', 4);
          }
        }
      }
    }
    for (let i = 0; i < _researchModels.length; i++) {
      const rm = _researchModels[i];
      if (!rm.stolen && rm.mesh) {
        rm.mesh.rotation.y = t * 1.1 + i;
      }
    }
  }

  // ── Interactions (Bunker Entrance/Exit, Plant C4, Steal Research Models) ───
  function norwayNearestAction() {
    const pObj = (typeof p !== 'undefined' ? p : null);
    if (!pObj || pObj.norwayCutscene || pObj.norwayParachute) return null;

    if (pObj.norwayZone !== 'bunker') {
      // Bunker entrance in military base courtyard
      const d = hypot(pObj.x - NW_BUNKER_ENTRY.x, pObj.z - NW_BUNKER_ENTRY.z);
      if (d < 4.2) {
        return { kind: 'nw_enter_bunker', label: 'В БУНКЕР (−1 ЭТАЖ)' };
      }
      return null;
    }

    // Inside bunker: Exit to surface (on Floor -1 near entrance)
    if (pObj.y > -16.5 && hypot(pObj.x - NW_BUNKER_ENTRY.x, pObj.z - NW_BUNKER_ENTRY.z) < 4.0) {
      return { kind: 'nw_exit_bunker', label: 'НА ПОВЕРХНОСТЬ' };
    }

    // 5 Explosive plant spots
    for (let i = 0; i < _c4Spots.length; i++) {
      const sp = _c4Spots[i];
      if (sp.planted || sp.detonated) continue;
      if (abs(pObj.y - sp.y) < 2.2 && hypot(pObj.x - sp.x, pObj.z - sp.z) < 3.4) {
        return { kind: 'nw_plant_c4', id: sp.id, label: 'ЗАЛОЖИТЬ ВЗРЫВЧАТКУ (' + (sp.id + 1) + '/5)' };
      }
    }

    // 3 Stealable research models
    for (let i = 0; i < _researchModels.length; i++) {
      const rm = _researchModels[i];
      if (rm.stolen) continue;
      if (abs(pObj.y - rm.y) < 2.2 && hypot(pObj.x - rm.x, pObj.z - rm.z) < 3.0) {
        return { kind: 'nw_steal_model', id: rm.id, label: 'УКРАСТЬ: ' + rm.name.toUpperCase() };
      }
    }
    return null;
  }

  function norwayDoUse(act) {
    if (!act || !(typeof p !== 'undefined' ? p : null)) return false;
    const pObj = (typeof p !== 'undefined' ? p : null);
    if (act.kind === 'nw_enter_bunker') {
      pObj.norwayZone = 'bunker';
      pObj.x = NW_BUNKER_ENTRY.x;
      pObj.z = NW_BUNKER_ENTRY.z + 1.4;
      pObj.y = NW_BUNKER_F1_Y;
      pObj.v = 0;
      if (typeof say === 'function') say('Подземный бункер · Этаж −1 (5 точек подрыва и 3 модели исследований)', 4.5);
      return true;
    }
    if (act.kind === 'nw_exit_bunker') {
      pObj.norwayZone = 'surface';
      pObj.x = NW_BUNKER_ENTRY.x;
      pObj.z = NW_BUNKER_ENTRY.z + 3.2;
      pObj.y = norwaySurfaceTerrainY(pObj.x, pObj.z);
      pObj.v = 0;
      if (typeof say === 'function') say('Выход на поверхность военной базы', 3);
      return true;
    }
    if (act.kind === 'nw_plant_c4') {
      const sp = _c4Spots[act.id];
      if (!sp || sp.planted || sp.detonated) return false;
      sp.planted = true;
      sp.timer = 3.5;
      if (sp.chargeMesh) sp.chargeMesh.visible = true;
      if (typeof say === 'function') say('Взрывчатка заложена (' + sp.name + ') — подрыв через 3.5 с!', 3.5);
      return true;
    }
    if (act.kind === 'nw_steal_model') {
      const rm = _researchModels[act.id];
      if (!rm || rm.stolen) return false;
      rm.stolen = true;
      if (rm.mesh) rm.mesh.visible = false;
      if (rm.halo) rm.halo.visible = false;
      const done = _researchModels.filter(r => r.stolen).length;
      if (typeof say === 'function') say('Украдена модель исследования: ' + rm.name + ' (' + done + '/3)', 4);
      return true;
    }
    return false;
  }

  // ── Cutscene Camera Override ───────────────────────────────────────────────
  function applyNorwayCamera() {
    if (!_cutscene || !_cutscene.active || !_cutscene.plane || !(typeof camera !== 'undefined' ? camera : null)) return false;
    const pl = _cutscene.plane;
    const u = clamp(_cutscene.t / _cutscene.dur, 0, 1);
    if (!_cutscene.jumpedPlayer) {
      // Dramatic camera beside open cargo door of the transport plane
      (typeof camera !== 'undefined' ? camera : null).position.set(pl.x + 8.5, pl.y + 1.8, pl.z + 9.5);
      (typeof camera !== 'undefined' ? camera : null).lookAt(pl.x, pl.y - 0.5, pl.z + 2.5);
    } else if ((typeof p !== 'undefined' ? p : null)) {
      // Follow player leaping out & canopy deploying
      (typeof camera !== 'undefined' ? camera : null).position.set((typeof p !== 'undefined' ? p : null).x + 6.0, (typeof p !== 'undefined' ? p : null).y + 3.2, (typeof p !== 'undefined' ? p : null).z + 7.5);
      (typeof camera !== 'undefined' ? camera : null).lookAt((typeof p !== 'undefined' ? p : null).x, (typeof p !== 'undefined' ? p : null).y + 1.5, (typeof p !== 'undefined' ? p : null).z);
    }
    return true;
  }

  // ── HUD & Tactical Minimap ─────────────────────────────────────────────────
  function _showSkipButton(show) {
    if (!_skipBtn && typeof document !== 'undefined') {
      _skipBtn = document.createElement('button');
      _skipBtn.id = 'norwaySkipCutscene';
      _skipBtn.type = 'button';
      _skipBtn.textContent = 'ПРОПУСТИТЬ КАТСЦЕНУ ⏭';
      _skipBtn.style.cssText = 'position:fixed;top:16px;left:50%;transform:translateX(-50%);z-index:120;padding:10px 18px;border:1px solid rgba(255,255,255,.35);background:rgba(12,18,26,.82);color:#eef6ff;font:700 13px/1 Oswald,sans-serif;letter-spacing:.12em;border-radius:6px;cursor:pointer;';
      _skipBtn.onclick = skipOpeningCutscene;
      document.body.appendChild(_skipBtn);
    }
    if (_skipBtn) _skipBtn.hidden = !show;
  }

  function _updateObjectiveHud() {
    const el = (typeof $ === 'function') ? $('missionObj') : null;
    if (!el || !(typeof p !== 'undefined' ? p : null)) return;
    const c4Done = _c4Spots.filter(s => s.detonated).length;
    const resDone = _researchModels.filter(r => r.stolen).length;
    const aliveE = (typeof enemy !== 'undefined') ? enemy.filter(e => e && !e.dead && e.hp > 0).length : 0;
    const zoneTag = (typeof p !== 'undefined' ? p : null).norwayZone === 'bunker'
      ? ((typeof p !== 'undefined' ? p : null).y < -16.5 ? 'БУНКЕР · −2 ЭТ.' : 'БУНКЕР · −1 ЭТ.')
      : ((typeof p !== 'undefined' ? p : null).norwayParachute ? 'ДЕСАНТ НА ПАРАШЮТЕ' : 'НОРВЕГИЯ · ПОВЕРХНОСТЬ');
    const txt = zoneTag + '  ·  ВЗРЫВЧАТКА ' + c4Done + '/5  ·  МОДЕЛИ ' + resDone + '/3  ·  ВРАГИ ' + aliveE;
    el.hidden = false;
    if (el.textContent !== txt) el.textContent = txt;
  }

  function drawNorwayMap(canvas) {
    if (!canvas || !(typeof p !== 'undefined' ? p : null)) return;
    const c = canvas.getContext('2d');
    const W = canvas.width, H = canvas.height;
    const mx = x => ((x + 92) / 184) * W;
    const mz = z => ((z + 96) / 192) * H;

    c.fillStyle = '#18222c';
    c.fillRect(0, 0, W, H);
    // Fjord water
    c.fillStyle = '#0e283b';
    c.fillRect(0, 0, W, mz(-76));
    // Swamp
    c.save();
    c.translate(mx(-5), mz(12));
    c.rotate(0.36);
    c.fillStyle = '#1f2d22';
    c.beginPath(); c.ellipse(0, 0, W * 0.21, H * 0.07, 0, 0, TAU); c.fill();
    c.restore();
    // Military base red outline (matching H&D2 map #3)
    c.strokeStyle = '#ff4444';
    c.lineWidth = 2.5;
    c.strokeRect(mx(NW_BASE.x0), mz(NW_BASE.z0), mx(NW_BASE.x1) - mx(NW_BASE.x0), mz(NW_BASE.z1) - mz(NW_BASE.z0));
    // Bunker entry (#4)
    c.fillStyle = '#ffaa22';
    c.beginPath(); c.arc(mx(NW_BUNKER_ENTRY.x), mz(NW_BUNKER_ENTRY.z), 5, 0, TAU); c.fill();
    // Cabin, Spitfire, Stuck Truck
    c.fillStyle = '#c89b6b'; c.fillRect(mx(NW_CABIN.x) - 3, mz(NW_CABIN.z) - 3, 6, 6);
    c.fillStyle = '#ff6a22'; c.beginPath(); c.arc(mx(NW_SPITFIRE.x), mz(NW_SPITFIRE.z), 4, 0, TAU); c.fill();
    c.fillStyle = '#8aa882'; c.fillRect(mx(NW_TRUCK.x) - 3, mz(NW_TRUCK.z) - 3, 6, 6);
    // Enemies
    if (typeof enemy !== 'undefined') {
      c.fillStyle = '#ff5252';
      for (let i = 0; i < enemy.length; i++) {
        const e = enemy[i];
        if (!e || e.dead || e.hp <= 0) continue;
        c.fillRect(mx(e.x) - 2, mz(e.z) - 2, 4, 4);
      }
    }
    // Player
    c.fillStyle = '#55e8ff';
    c.beginPath(); c.arc(mx((typeof p !== 'undefined' ? p : null).x), mz((typeof p !== 'undefined' ? p : null).z), 5, 0, TAU); c.fill();
  }

  // ── Build & Cleanup ────────────────────────────────────────────────────────
  function buildNorwaySnowball(parent) {
    clearNorwaySnowball();
    _root = new T.Group();
    _surfaceGroup = new T.Group();
    _bunkerGroup = new T.Group();
    _bunkerGroup.visible = false;
    _root.add(_surfaceGroup, _bunkerGroup);
    parent.add(_root);

    _buildNightSky(_surfaceGroup);
    _buildSurfaceTerrain(_surfaceGroup);
    _buildSnowyForest(_surfaceGroup);
    _buildWoodenCabin(_surfaceGroup);
    _buildSpitfireAndCampfire(_surfaceGroup);
    _buildStuckTruck(_surfaceGroup);
    _buildMilitaryBase(_surfaceGroup);
    _buildSnowEffects(_surfaceGroup);
    _buildUndergroundBunker(_bunkerGroup);
    if (typeof BlackRainPerf !== 'undefined') {
      const surfSkip = [
        _aaGun?.group, _hqBeaconMesh, _snowParticles, _snowTrackMesh,
        ..._campfireFlames, ..._campfireSparks, ..._spitSmokePuffs, ..._chimneySmoke, ..._auroraRibbons,
      ].filter(Boolean);
      const bnkSkip = [
        ..._bunkerRotors,
        ..._researchModels.map(r => r?.mesh || r),
        ..._c4Spots.flatMap(sp => [sp?.marker, sp?.chargeMesh, sp?.targetGroup]),
      ].filter(Boolean);
      BlackRainPerf.optimizeStaticWorld(_surfaceGroup, { cellSize: 48, skip: surfSkip });
      BlackRainPerf.optimizeStaticWorld(_bunkerGroup, { cellSize: 40, skip: bnkSkip });
    }
  }

  function clearNorwaySnowball() {
    if (typeof BlackRainPerf !== 'undefined') BlackRainPerf.clearWorldLights();
    for (const [act, ch] of _chutes.entries()) {
      if (ch.canopyGroup && ch.canopyGroup.parent) ch.canopyGroup.parent.remove(ch.canopyGroup);
    }
    _chutes.clear();
    _planes = [];
    _cutscene = null;
    _aaGun = null;
    _commander = null;
    _c4Spots = [];
    _researchModels = [];
    _snowPuffs = [];
    _campfireFlames = [];
    _campfireSparks = [];
    _spitSmokePuffs = [];
    _chimneySmoke = [];
    _auroraRibbons = [];
    _hqBeaconMesh = null;
    _bunkerRotors = [];
    _showSkipButton(false);
    if (_root && _root.parent) _root.parent.remove(_root);
    _root = null;
    _surfaceGroup = null;
    _bunkerGroup = null;
    _snowParticles = null;
    _snowTrackMesh = null;
  }

  // ── Pre-mission Clone Selector HTML for Mission Modal ──────────────────────
  function renderNorwayCloneSelectorHtml() {
    const cnt = getSelectedCloneCount();
    const chips = NORWAY_CLONE_ROSTER.map(c =>
      '<button type="button" class="nwCloneChip' + (c.selected ? ' sel' : '') + '" data-nw-clone="' + c.id + '">' +
      '#' + (c.id + 1) + ' ' + c.role + '</button>'
    ).join('');
    return '<div class="nwSquadBox">' +
      '<div class="nwSquadHead"><b>СОЮЗНЫЕ КЛОНЫ НА ПАРАШЮТАХ (' + cnt + '/' + NORWAY_CLONE_ROSTER.length + ')</b>' +
      '<span class="nwSquadBtns"><button type="button" data-nw-all="1">ВЫБРАТЬ ВСЕХ</button>' +
      '<button type="button" data-nw-all="0">СНЯТЬ</button></span></div>' +
      '<div class="nwCloneGrid">' + chips + '</div></div>';
  }

  function wireNorwayCloneSelector(container, onUpdate) {
    if (!container) return;
    container.querySelectorAll('[data-nw-clone]').forEach(btn => {
      btn.onclick = (ev) => {
        ev.stopPropagation();
        const id = Number(btn.dataset.nwClone);
        if (NORWAY_CLONE_ROSTER[id]) {
          NORWAY_CLONE_ROSTER[id].selected = !NORWAY_CLONE_ROSTER[id].selected;
          saveCloneSelection();
          if (onUpdate) onUpdate();
        }
      };
    });
    container.querySelectorAll('[data-nw-all]').forEach(btn => {
      btn.onclick = (ev) => {
        ev.stopPropagation();
        const on = btn.dataset.nwAll === '1';
        for (let i = 0; i < NORWAY_CLONE_ROSTER.length; i++) NORWAY_CLONE_ROSTER[i].selected = on;
        saveCloneSelection();
        if (onUpdate) onUpdate();
      };
    });
  }

  // ── Public Global API ──────────────────────────────────────────────────────
  global.NORWAY_CLONE_ROSTER = NORWAY_CLONE_ROSTER;
  global.NW_DROP = NW_DROP;
  global.NW_CABIN = NW_CABIN;
  global.NW_SPITFIRE = NW_SPITFIRE;
  global.NW_CAMPFIRE = NW_CAMPFIRE;
  global.NW_TRUCK = NW_TRUCK;
  global.NW_TOWER = NW_TOWER;
  global.NW_AA_POS = NW_AA_POS;
  global.NW_BUNKER_ENTRY = NW_BUNKER_ENTRY;
  global.NW_BUNKER_F1_Y = NW_BUNKER_F1_Y;
  global.NW_BUNKER_F2_Y = NW_BUNKER_F2_Y;

  global.buildNorwaySnowball = buildNorwaySnowball;
  global.clearNorwaySnowball = clearNorwaySnowball;
  global.spawnNorwayEnemies = spawnNorwayEnemies;
  global.tickNorway = tickNorway;
  global.norwayTerrainY = norwayTerrainY;
  global.norwaySurfaceTerrainY = norwaySurfaceTerrainY;
  global.norwayBunkerFloorY = norwayBunkerFloorY;
  global.norwaySnowDepth = norwaySnowDepth;
  global.norwayIsDeepSwamp = norwayIsDeepSwamp;
  global.startNorwayOpeningCutscene = startOpeningCutscene;
  global.skipNorwayOpeningCutscene = skipOpeningCutscene;
  global.norwayCallCloneAirdrop = norwayCallCloneAirdrop;
  global.norwayOnAirborneShot = norwayOnAirborneShot;
  global.norwayNearestAction = norwayNearestAction;
  global.norwayDoUse = norwayDoUse;
  global.applyNorwayCamera = applyNorwayCamera;
  global.drawNorwayMap = drawNorwayMap;
  global.renderNorwayCloneSelectorHtml = renderNorwayCloneSelectorHtml;
  global.wireNorwayCloneSelector = wireNorwayCloneSelector;
  global.getNorwaySelectedCloneCount = getSelectedCloneCount;
  global.norwaySpawnCommanderReinforcements = spawnCommanderRoadReinforcements;
  global.isNorwayAirborne = function () {
    return !!((typeof p !== 'undefined' ? p : null) && ((typeof p !== 'undefined' ? p : null).norwayCutscene || (typeof p !== 'undefined' ? p : null).norwayParachute));
  };
  global.getNorwayState = function () {
    return {
      zone: (typeof p !== 'undefined' ? p : null) ? (typeof p !== 'undefined' ? p : null).norwayZone : null,
      cutscene: !!(_cutscene && _cutscene.active),
      playerParachute: !!((typeof p !== 'undefined' ? p : null) && (typeof p !== 'undefined' ? p : null).norwayParachute),
      playerDeadFall: !!((typeof p !== 'undefined' ? p : null) && (typeof p !== 'undefined' ? p : null).chuteDeadFall),
      activeChutes: _chutes.size,
      activePlanes: _planes.length,
      aaAlive: _aaGunOperational(),
      aaDetected: !!(_aaGun && _aaGun.detected),
      c4Planted: _c4Spots.filter(s => s.planted).length,
      c4Detonated: _c4Spots.filter(s => s.detonated).length,
      modelsStolen: _researchModels.filter(r => r.stolen).length,
      commanderAlive: !!(_commander && !_commander.dead && _commander.hp > 0),
      commanderWaves: _cmdWaveCount,
      snowTracks: _snowTrackIdx,
      reinforceCooldown: _reinforceCooldown,
      selectedClones: getSelectedCloneCount(),
    };
  };
})(typeof window !== 'undefined' ? window : globalThis);
