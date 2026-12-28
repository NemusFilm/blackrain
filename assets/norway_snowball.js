'use strict';
// BlackRain v0.33 — Mission 04: «СНЕЖОК: ПЕРВЫЙ УДАР» (Норвегия)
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
  let _spitSmokePuffs = [];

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

  // Shared materials cache for Norway
  const _mats = {};
  function getMat(key, factory) {
    if (!_mats[key]) _mats[key] = factory();
    return _mats[key];
  }

  function _makeSnowTexture() {
    if (typeof canvasTex !== 'function') return null;
    return canvasTex(256, 256, (ctx) => {
      ctx.fillStyle = '#dde7f2';
      ctx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 1800; i++) {
        const x = (i * 73) % 256, y = (i * 137) % 256;
        const r = 1 + (i % 4);
        ctx.fillStyle = (i % 3 === 0) ? 'rgba(255,255,255,0.45)' : 'rgba(165,186,210,0.28)';
        ctx.fillRect(x, y, r, r);
      }
    });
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

  // ── Build Terrain Mesh + Swamp Water + Fjord Water ─────────────────────────
  function _buildSurfaceTerrain(parent) {
    const segs = 112;
    const W = 192, H = 196;
    const geo = new T.PlaneGeometry(W, H, segs, segs);
    geo.rotateX(-PI / 2);
    const pos = geo.attributes.position;
    const cols = new Float32Array(pos.count * 3);
    const cSnow = new T.Color(0xdbe6f2);
    const cShadowSnow = new T.Color(0xb8cade);
    const cRoad = new T.Color(0x8a95a2);
    const cBase = new T.Color(0x7c8690);
    const cBog = new T.Color(0x283229);
    const cMoss = new T.Color(0x4b5b44);
    const cRock = new T.Color(0x5a636d);
    const tmp = new T.Color();

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      const y = norwaySurfaceTerrainY(x, z);
      pos.setY(i, y);

      tmp.copy(cSnow);
      // Subtle snow shading
      const n = 0.5 + 0.5 * sin(x * 0.19 + z * 0.13);
      tmp.lerp(cShadowSnow, n * 0.25);

      // Rocky ridges
      if (y > 4.2) {
        tmp.lerp(cRock, clamp((y - 4.2) / 3.5, 0, 0.78));
      }
      // Snowy road
      const rd = _roadDist(x, z);
      if (rd < 3.6) {
        tmp.lerp(cRoad, clamp(1 - rd / 3.6, 0, 1) * 0.72);
      }
      // Base concrete courtyard
      if (x >= NW_BASE.x0 && x <= NW_BASE.x1 && z >= NW_BASE.z0 && z <= NW_BASE.z1) {
        tmp.lerp(cBase, 0.65);
      }
      // Swamp & mossy islets
      const sw = norwaySwampFactor(x, z);
      if (sw > 0.05) {
        tmp.lerp(cBog, clamp(sw * 1.15, 0, 1));
      } else {
        for (let k = 0; k < SWAMP_ISLETS.length; k++) {
          const isl = SWAMP_ISLETS[k];
          if (hypot((x - isl.x) / (isl.rx + 1.2), (z - isl.z) / (isl.rz + 1.2)) < 1) {
            tmp.lerp(cMoss, 0.55);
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
    if (snowTex) { snowTex.wrapS = snowTex.wrapT = T.RepeatWrapping; snowTex.repeat.set(28, 28); }
    const mat = new T.MeshStandardMaterial({
      vertexColors: true,
      map: snowTex || null,
      roughness: 0.88,
      metalness: 0.04,
    });
    const mesh = new T.Mesh(geo, mat);
    mesh.receiveShadow = true;
    parent.add(mesh);

    // Unfrozen dark swamp bog water surface
    const bogGeo = new T.PlaneGeometry(82, 34);
    bogGeo.rotateX(-PI / 2);
    const bogMat = new T.MeshStandardMaterial({
      color: 0x16221c,
      roughness: 0.16,
      metalness: 0.35,
      transparent: true,
      opacity: 0.9,
    });
    const bog = new T.Mesh(bogGeo, bogMat);
    bog.position.set(-5, -0.22, 12);
    bog.rotation.y = -0.36;
    parent.add(bog);

    // Arctic Fjord water in the north
    const fjordGeo = new T.PlaneGeometry(210, 40);
    fjordGeo.rotateX(-PI / 2);
    const fjordMat = new T.MeshStandardMaterial({
      color: 0x102230,
      roughness: 0.18,
      metalness: 0.45,
    });
    const fjord = new T.Mesh(fjordGeo, fjordMat);
    fjord.position.set(0, -0.32, -94);
    parent.add(fjord);

    // T-shaped Fjord Pier (matching top of H&D2 map)
    addSolidWall(parent, 11, -0.3, -84.5, 5.6, 1.2, 17.0, 0x4b4238, 'wood');
    addSolidWall(parent, 7.5, -0.3, -88.8, 13.0, 1.2, 4.4, 0x4b4238, 'wood');
  }

  // ── Snowy Norwegian Pine Forest (InstancedBatcher -> 3 draw calls!) ────────
  function _buildSnowyForest(parent) {
    const trunkGeo = new T.CylinderGeometry(0.16, 0.28, 3.6, 7);
    trunkGeo.translate(0, 1.8, 0);
    const cone1Geo = new T.ConeGeometry(2.1, 3.4, 7);
    cone1Geo.translate(0, 4.2, 0);
    const cone2Geo = new T.ConeGeometry(1.55, 2.8, 7);
    cone2Geo.translate(0, 6.2, 0);
    const snowCapGeo = new T.ConeGeometry(1.15, 1.8, 7);
    snowCapGeo.translate(0, 7.7, 0);

    const trunkMat = new T.MeshStandardMaterial({ color: 0x4a3728, roughness: 0.92 });
    const pineMat = new T.MeshStandardMaterial({ color: 0x243b2c, roughness: 0.88 });
    const capMat = new T.MeshStandardMaterial({ color: 0xdce8f4, roughness: 0.85 });

    const treeSpots = [];
    // Deterministic seeded forest placement avoiding swamp, road, base, cabin, Spitfire
    let s = 48271;
    const rnd = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
    for (let i = 0; i < 420 && treeSpots.length < 135; i++) {
      const x = (rnd() * 2 - 1) * 84;
      const z = (rnd() * 2 - 1) * 86;
      if (z < -70) continue; // fjord
      if (x > NW_BASE.x0 - 5 && x < NW_BASE.x1 + 5 && z > NW_BASE.z0 - 5 && z < NW_BASE.z1 + 6) continue;
      if (norwaySwampFactor(x, z) > 0.15) continue;
      if (_roadDist(x, z) < 5.2) continue;
      if (hypot(x - NW_CABIN.x, z - NW_CABIN.z) < 9.5) continue;
      if (hypot(x - NW_SPITFIRE.x, z - NW_SPITFIRE.z) < 10.5) continue;
      if (hypot(x - NW_TRUCK.x, z - NW_TRUCK.z) < 8.0) continue;
      if (hypot(x - NW_DROP.x, z - NW_DROP.z) < 7.5) continue;
      let tooClose = false;
      for (let j = 0; j < treeSpots.length; j++) {
        if (hypot(x - treeSpots[j].x, z - treeSpots[j].z) < 5.2) { tooClose = true; break; }
      }
      if (tooClose) continue;
      const sc = 0.85 + rnd() * 0.55;
      treeSpots.push({ x, z, y: norwaySurfaceTerrainY(x, z), sc, ry: rnd() * TAU });
    }

    const n = treeSpots.length;
    const mTrunk = new T.InstancedMesh(trunkGeo, trunkMat, n);
    const mCone1 = new T.InstancedMesh(cone1Geo, pineMat, n);
    const mCone2 = new T.InstancedMesh(cone2Geo, pineMat, n);
    const mCap   = new T.InstancedMesh(snowCapGeo, capMat, n);
    mTrunk.castShadow = true; mTrunk.receiveShadow = true;
    mCone1.castShadow = true; mCone2.castShadow = true; mCap.receiveShadow = true;

    const d = new T.Object3D();
    for (let i = 0; i < n; i++) {
      const t = treeSpots[i];
      d.position.set(t.x, t.y - 0.15, t.z);
      d.rotation.set(0, t.ry, 0);
      d.scale.set(t.sc, t.sc, t.sc);
      d.updateMatrix();
      mTrunk.setMatrixAt(i, d.matrix);
      mCone1.setMatrixAt(i, d.matrix);
      mCone2.setMatrixAt(i, d.matrix);
      mCap.setMatrixAt(i, d.matrix);
      // Trunk collider
      if (typeof solids !== 'undefined' && solids[0]) {
        const r = 0.34 * t.sc;
        solids[0].push({ l: t.x - r, r: t.x + r, n: t.z - r, s: t.z + r, base: t.y, top: t.y + 4.2 * t.sc, kind: 'wood' });
      }
    }
    mTrunk.instanceMatrix.needsUpdate = true;
    mCone1.instanceMatrix.needsUpdate = true;
    mCone2.instanceMatrix.needsUpdate = true;
    mCap.instanceMatrix.needsUpdate = true;
    parent.add(mTrunk, mCone1, mCone2, mCap);
  }

  // ── Wooden Cabin in the Forest (Enterable, 1.80m soldier scale) ────────────
  function _buildWoodenCabin(parent) {
    const cx = NW_CABIN.x, cz = NW_CABIN.z, cy = norwaySurfaceTerrainY(cx, cz);
    const w = 6.4, d = 5.2, h = 3.1;
    // Floor slab
    addSolidWall(parent, cx, cy - 0.1, cz, w, 0.2, d, 0x5c432d, 'wood', true);
    // Back wall (-z)
    addSolidWall(parent, cx, cy, cz - d / 2, w, h, 0.28, 0x62442c, 'wood');
    // Left wall (-x)
    addSolidWall(parent, cx - w / 2, cy, cz, 0.28, h, d, 0x5d4029, 'wood');
    // Right wall (+x)
    addSolidWall(parent, cx + w / 2, cy, cz, 0.28, h, d, 0x5d4029, 'wood');
    // Front wall (+z) with 1.1m wide doorway (2.2m tall)
    addSolidWall(parent, cx - 1.9, cy, cz + d / 2, 2.6, h, 0.28, 0x62442c, 'wood');
    addSolidWall(parent, cx + 1.9, cy, cz + d / 2, 2.6, h, 0.28, 0x62442c, 'wood');
    addSolidWall(parent, cx, cy + 2.25, cz + d / 2, 1.4, h - 2.25, 0.28, 0x62442c, 'wood');
    // Snow-laden pitched roof
    const roofL = addSolidWall(parent, cx, cy + h + 0.18, cz - 1.35, w + 0.9, 0.22, 3.4, 0xd8e4f0, 'wood', true);
    roofL.rotation.x = -0.34;
    const roofR = addSolidWall(parent, cx, cy + h + 0.18, cz + 1.35, w + 0.9, 0.22, 3.4, 0xd8e4f0, 'wood', true);
    roofR.rotation.x = 0.34;
    // Chimney
    addSolidWall(parent, cx - 2.1, cy + h, cz - 1.5, 0.65, 1.8, 0.65, 0x6b564a, 'brick', true);

    // Interior furniture (soldier-scale + trimesh hitboxes + GMod destructible!)
    if (typeof BlackRainModels !== 'undefined') {
      placeProp(parent, BlackRainModels.buildTable(), cx + 1.2, cy + 0.1, cz - 1.0, 0.1, { destructible: true, kind: 'wood', hp: 45 });
      placeProp(parent, BlackRainModels.buildChair(), cx + 0.2, cy + 0.1, cz - 1.0, 1.4, { destructible: true, kind: 'wood', hp: 30 });
      placeProp(parent, BlackRainModels.buildCot(), cx - 1.8, cy + 0.1, cz - 1.4, 0, { destructible: true, kind: 'wood', hp: 50 });
      placeProp(parent, BlackRainModels.buildAmmoCrate(), cx - 2.2, cy + 0.1, cz + 1.2, 0.3, { destructible: true, kind: 'wood', hp: 40 });
      placeProp(parent, BlackRainModels.buildWorkLamp(), cx + 2.3, cy + 0.1, cz + 1.5, -0.8, { destructible: true, kind: 'metal', hp: 35 });
    }
    const warm = new T.PointLight(0xffb466, 2.2, 10, 1.6);
    warm.position.set(cx, cy + 2.3, cz);
    parent.add(warm);
  }

  // ── Crashed WWII Spitfire + Burning Campfire ───────────────────────────────
  function _buildSpitfireAndCampfire(parent) {
    const sx = NW_SPITFIRE.x, sz = NW_SPITFIRE.z, sy = norwaySurfaceTerrainY(sx, sz);
    const spit = new T.Group();
    spit.position.set(sx, sy + 0.52, sz);
    spit.rotation.set(0.14, 0.65, -0.22); // nose buried slightly in snow, tilted wing

    const mOlive = new T.MeshStandardMaterial({ color: 0x3f4c36, roughness: 0.62, metalness: 0.25 });
    const mDark  = new T.MeshStandardMaterial({ color: 0x262b26, roughness: 0.55, metalness: 0.45 });
    const mGlass = new T.MeshStandardMaterial({ color: 0x7da4be, roughness: 0.18, metalness: 0.4, transparent: true, opacity: 0.65 });
    const mRed   = new T.MeshStandardMaterial({ color: 0x9c2824, roughness: 0.55 });
    const mBlue  = new T.MeshStandardMaterial({ color: 0x1d3f73, roughness: 0.55 });
    const mWhite = new T.MeshStandardMaterial({ color: 0xe6e8ec, roughness: 0.6 });

    // Fuselage (length ~9.1 m scaled to 1.80m human!)
    const fuse = new T.Mesh(new T.CylinderGeometry(0.42, 0.62, 6.2, 12), mOlive);
    fuse.rotation.x = PI / 2;
    fuse.castShadow = true;
    spit.add(fuse);
    const nose = new T.Mesh(new T.ConeGeometry(0.62, 2.2, 12), mOlive);
    nose.rotation.x = -PI / 2;
    nose.position.z = -4.2;
    spit.add(nose);
    const tail = new T.Mesh(new T.ConeGeometry(0.42, 2.4, 10), mOlive);
    tail.rotation.x = PI / 2;
    tail.position.z = 4.3;
    spit.add(tail);

    // Spinner & 3 bent propeller blades
    const spin = new T.Mesh(new T.ConeGeometry(0.28, 0.72, 10), mWhite);
    spin.rotation.x = -PI / 2;
    spin.position.z = -5.45;
    spit.add(spin);
    for (let i = 0; i < 3; i++) {
      const blade = new T.Mesh(new T.BoxGeometry(0.16, 1.35, 0.04), mDark);
      const a = (i / 3) * TAU + 0.4;
      blade.position.set(cos(a) * 0.68, sin(a) * 0.68, -5.25);
      blade.rotation.z = a - PI / 2;
      blade.rotation.x = i === 1 ? 0.45 : 0.15; // bent from crash
      spit.add(blade);
    }

    // Elliptical Spitfire wings (left intact, right cracked/tilted)
    const wingL = new T.Mesh(new T.BoxGeometry(4.8, 0.16, 1.85), mOlive);
    wingL.position.set(-2.55, -0.15, -1.0);
    wingL.rotation.z = 0.08;
    wingL.castShadow = true;
    spit.add(wingL);

    const wingR = new T.Mesh(new T.BoxGeometry(4.4, 0.16, 1.75), mOlive);
    wingR.position.set(2.35, -0.32, -0.85);
    wingR.rotation.set(0.12, -0.14, -0.26); // broken on impact
    wingR.castShadow = true;
    spit.add(wingR);

    // RAF Roundels on wings
    for (const wx of [-3.2, 2.9]) {
      const rB = new T.Mesh(new T.CylinderGeometry(0.58, 0.58, 0.03, 14), mBlue);
      rB.position.set(wx, -0.05, -1.0); spit.add(rB);
      const rW = new T.Mesh(new T.CylinderGeometry(0.38, 0.38, 0.04, 14), mWhite);
      rW.position.set(wx, -0.045, -1.0); spit.add(rW);
      const rR = new T.Mesh(new T.CylinderGeometry(0.19, 0.19, 0.05, 14), mRed);
      rR.position.set(wx, -0.04, -1.0); spit.add(rR);
    }

    // Cockpit canopy
    const canopy = new T.Mesh(new T.SphereGeometry(0.52, 12, 8, 0, TAU, 0, PI * 0.55), mGlass);
    canopy.scale.set(0.85, 0.9, 1.85);
    canopy.position.set(0, 0.42, -0.1);
    spit.add(canopy);

    // Tail fin & horizontal stabilizers
    const fin = new T.Mesh(new T.BoxGeometry(0.12, 1.55, 1.25), mOlive);
    fin.position.set(0, 0.88, 4.4);
    spit.add(fin);
    const stab = new T.Mesh(new T.BoxGeometry(3.0, 0.10, 0.82), mOlive);
    stab.position.set(0, 0.25, 4.5);
    spit.add(stab);

    parent.add(spit);
    spit.updateMatrixWorld(true);
    if (typeof addMeshHitbox === 'function') addMeshHitbox(spit, 'metal', 0, null);

    // Rising crash smoke puffs (pooled)
    _spitSmokePuffs = [];
    const smGeo = new T.SphereGeometry(0.55, 8, 6);
    for (let i = 0; i < 8; i++) {
      const smMat = new T.MeshBasicMaterial({ color: 0x2a2e33, transparent: true, opacity: 0.42, depthWrite: false });
      const sm = new T.Mesh(smGeo, smMat);
      sm.position.set(sx - 1.2, sy + 1.0 + i * 0.7, sz - 1.2);
      sm.userData.phase = i / 8;
      parent.add(sm);
      _spitSmokePuffs.push(sm);
    }

    // Burning Campfire beside the Spitfire
    const fx = NW_CAMPFIRE.x, fz = NW_CAMPFIRE.z, fy = norwaySurfaceTerrainY(fx, fz);
    const fireGrp = new T.Group();
    fireGrp.position.set(fx, fy, fz);
    const mStone = new T.MeshStandardMaterial({ color: 0x5c6168, roughness: 0.92 });
    const mLog   = new T.MeshStandardMaterial({ color: 0x3b281c, roughness: 0.95 });
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU;
      const st = new T.Mesh(new T.DodecahedronGeometry(0.18, 0), mStone);
      st.position.set(cos(a) * 0.62, 0.1, sin(a) * 0.62);
      fireGrp.add(st);
    }
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU;
      const lg = new T.Mesh(new T.CylinderGeometry(0.07, 0.08, 0.92, 6), mLog);
      lg.position.set(cos(a) * 0.15, 0.18, sin(a) * 0.15);
      lg.rotation.set(sin(a) * 0.8, a, cos(a) * 0.8);
      fireGrp.add(lg);
    }
    _campfireFlames = [];
    const flGeo = new T.ConeGeometry(0.24, 0.82, 7);
    const flColors = [0xff6a14, 0xffaa22, 0xffe466];
    for (let i = 0; i < 5; i++) {
      const fm = new T.Mesh(flGeo, new T.MeshBasicMaterial({ color: flColors[i % 3], transparent: true, opacity: 0.88 }));
      fm.position.set(cos(i * 1.3) * 0.14, 0.42, sin(i * 1.3) * 0.14);
      fm.userData.idx = i;
      fireGrp.add(fm);
      _campfireFlames.push(fm);
    }
    _campfireLight = new T.PointLight(0xff8a30, 4.2, 18, 1.5);
    _campfireLight.position.set(0, 1.15, 0);
    fireGrp.add(_campfireLight);
    parent.add(fireGrp);
  }

  // ── Snow-Stuck Military Truck at the Crossroads ────────────────────────────
  function _buildStuckTruck(parent) {
    const tx = NW_TRUCK.x, tz = NW_TRUCK.z, ty = norwaySurfaceTerrainY(tx, tz);
    const truck = new T.Group();
    truck.position.set(tx, ty + 0.12, tz);
    truck.rotation.set(0.07, -0.55, 0.13); // tilted & stuck in deep snowbank!

    const mBody   = new T.MeshStandardMaterial({ color: 0x454f44, roughness: 0.68, metalness: 0.25 });
    const mCanvas = new T.MeshStandardMaterial({ color: 0x6c6e5c, roughness: 0.9 });
    const mTire   = new T.MeshStandardMaterial({ color: 0x1b1e21, roughness: 0.92 });
    const mGlass  = new T.MeshStandardMaterial({ color: 0x6f8fa3, roughness: 0.2, metalness: 0.3 });

    // Chassis + Hood + Cab (realistic WWII Opel Blitz / supply truck ~6.0m x 2.2m x 2.6m)
    const chassis = new T.Mesh(new T.BoxGeometry(2.15, 0.35, 5.8), mTire);
    chassis.position.set(0, 0.68, 0); truck.add(chassis);
    const hood = new T.Mesh(new T.BoxGeometry(1.75, 0.95, 1.55), mBody);
    hood.position.set(0, 1.32, -2.05); hood.castShadow = true; truck.add(hood);
    const cab = new T.Mesh(new T.BoxGeometry(2.05, 1.55, 1.35), mBody);
    cab.position.set(0, 1.62, -0.72); cab.castShadow = true; truck.add(cab);
    const wind = new T.Mesh(new T.BoxGeometry(1.82, 0.56, 0.08), mGlass);
    wind.position.set(0, 1.92, -1.40); truck.add(wind);

    // Cargo bed + canvas cover
    const bed = new T.Mesh(new T.BoxGeometry(2.22, 0.72, 3.45), mBody);
    bed.position.set(0, 1.24, 1.35); bed.castShadow = true; truck.add(bed);
    const canopy = new T.Mesh(new T.CylinderGeometry(1.12, 1.12, 3.35, 10, 1, false, 0, PI), mCanvas);
    canopy.rotation.z = PI / 2;
    canopy.rotation.y = PI / 2;
    canopy.position.set(0, 1.72, 1.35);
    canopy.castShadow = true;
    truck.add(canopy);

    // 4 wheels half-buried in snow
    const wheelGeo = new T.CylinderGeometry(0.48, 0.48, 0.32, 12);
    wheelGeo.rotateZ(PI / 2);
    for (const [wx, wz] of [[-1.02, -1.95], [1.02, -1.95], [-1.02, 1.45], [1.02, 1.45]]) {
      const wh = new T.Mesh(wheelGeo, mTire);
      wh.position.set(wx, 0.46, wz);
      truck.add(wh);
    }

    // Snowbank piled against the stuck front wheels
    const mSnow = new T.MeshStandardMaterial({ color: 0xdbe6f2, roughness: 0.9 });
    const bank = new T.Mesh(new T.SphereGeometry(1.5, 10, 8), mSnow);
    bank.scale.set(1.4, 0.55, 1.2);
    bank.position.set(-0.9, 0.25, -2.1);
    truck.add(bank);

    parent.add(truck);
    truck.updateMatrixWorld(true);
    let truckOwner = null;
    if (typeof BlackRainDestructible !== 'undefined' && BlackRainDestructible.register) {
      truckOwner = BlackRainDestructible.register(truck, { kind: 'metal', hp: 160, explosive: true, floor: 0 });
    }
    if (typeof addMeshHitbox === 'function') addMeshHitbox(truck, 'metal', 0, truckOwner);

    // Wooden crossroads signpost & sandbag cover
    addSolidWall(parent, tx - 5.2, ty, tz + 4.0, 0.18, 2.4, 0.18, 0x5c422c, 'wood');
    if (typeof BlackRainModels !== 'undefined') {
      placeProp(parent, BlackRainModels.buildSandbagWall(), tx + 3.8, ty, tz - 3.2, 0.7, { destructible: true, kind: 'concrete', hp: 110 });
      placeProp(parent, BlackRainModels.buildBarrelDrum(true), tx - 2.6, ty, tz + 2.4, 0, { destructible: true, kind: 'metal', hp: 40, explosive: true });
    }
  }

  // ── Fortified Military Base + MG Watchtower + Working AA Flak Gun ──────────
  function _buildMilitaryBase(parent) {
    const by = NW_BASE.y;
    const x0 = NW_BASE.x0, x1 = NW_BASE.x1, z0 = NW_BASE.z0, z1 = NW_BASE.z1;

    // Perimeter fortified walls/fences with main gate gap at x: 12..20, z = z1 (-28)
    addSolidWall(parent, -3, by, z1, 30, 2.3, 0.45, 0x565d64, 'concrete'); // South-West perimeter
    addSolidWall(parent, 30, by, z1, 20, 2.3, 0.45, 0x565d64, 'concrete'); // South-East perimeter
    addSolidWall(parent, x0, by, (z0 + z1) * 0.5, 0.45, 2.3, z1 - z0, 0x565d64, 'concrete'); // West
    addSolidWall(parent, x1, by, (z0 + z1) * 0.5, 0.45, 2.3, z1 - z0, 0x565d64, 'concrete'); // East
    // North fjord seawall with pier gate opening at x: 7..15
    addSolidWall(parent, -5.5, by, z0, 25, 2.1, 0.45, 0x565d64, 'concrete');
    addSolidWall(parent, 27.5, by, z0, 25, 2.1, 0.45, 0x565d64, 'concrete');

    // Main Gate guardhouse (x: 22, z: -31)
    addSolidWall(parent, 22, by, -31, 4.2, 2.9, 3.6, 0x6c655c, 'brick');

    // Barracks building (West side, x: -8, z: -56)
    addSolidWall(parent, -8, by, -56, 13.0, 4.2, 7.6, 0x695a4f, 'brick');
    addSolidWall(parent, -8, by + 4.2, -56, 13.6, 0.35, 8.2, 0xd4e0ec, 'concrete', true);

    // Warehouse (North-West, x: -6, z: -68)
    addSolidWall(parent, -6, by, -68, 12.0, 4.8, 7.0, 0x4f5963, 'metal');

    // Command / Radio HQ (North-East, x: 30, z: -66)
    addSolidWall(parent, 30, by, -66, 11.0, 4.4, 8.5, 0x635c55, 'concrete');

    // Bunker Entrance House (#4 on H&D2 map, x: 18, z: -56)
    const bx = NW_BUNKER_ENTRY.x, bz = NW_BUNKER_ENTRY.z;
    addSolidWall(parent, bx - 2.6, by, bz, 0.4, 3.2, 5.2, 0x4c535a, 'concrete');
    addSolidWall(parent, bx + 2.6, by, bz, 0.4, 3.2, 5.2, 0x4c535a, 'concrete');
    addSolidWall(parent, bx, by, bz - 2.6, 5.6, 3.2, 0.4, 0x4c535a, 'concrete');
    addSolidWall(parent, bx, by + 3.2, bz, 5.8, 0.35, 5.6, 0x3f464d, 'concrete', true);
    // Glowing bunker entrance beacon light
    const bLight = new T.PointLight(0xffaa33, 3.0, 14, 1.5);
    bLight.position.set(bx, by + 2.7, bz + 1.4);
    parent.add(bLight);
    const signM = new T.Mesh(new T.BoxGeometry(1.8, 0.42, 0.12), new T.MeshBasicMaterial({ color: 0xffaa22 }));
    signM.position.set(bx, by + 2.85, bz + 2.65);
    parent.add(signM);

    // ── Watchtower with Working Machine-Gun Nest (x: -12, z: -34) ────────────
    const tx = NW_TOWER.x, tz = NW_TOWER.z, deckY = NW_TOWER.deckY;
    const postH = deckY - by;
    for (const [px, pz] of [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]]) {
      addSolidWall(parent, tx + px, by, tz + pz, 0.28, postH + 2.4, 0.28, 0x563f2c, 'wood');
    }
    // Elevated deck + roof + waist-high parapet
    addSolidWall(parent, tx, deckY - 0.24, tz, 3.6, 0.24, 3.6, 0x5c4430, 'wood');
    addSolidWall(parent, tx, deckY + 2.35, tz, 4.0, 0.22, 4.0, 0xd8e4f0, 'wood', true);
    addSolidWall(parent, tx, deckY, tz + 1.65, 3.4, 1.05, 0.25, 0x6e6456, 'concrete', true);
    addSolidWall(parent, tx - 1.65, deckY, tz, 0.25, 1.05, 3.4, 0x6e6456, 'concrete', true);
    addSolidWall(parent, tx + 1.65, deckY, tz, 0.25, 1.05, 3.4, 0x6e6456, 'concrete', true);
    // Mounted MG model on the watchtower facing South/SW
    if (typeof BlackRainModels !== 'undefined' && BlackRainModels.buildMountedMg) {
      placeProp(parent, BlackRainModels.buildMountedMg(), tx, deckY + 1.08, tz + 1.35, 0, { hitbox: false });
    }

    // ── Working Anti-Aircraft Gun (Flak 38) + Searchlight (x: 24, z: -48) ────
    _buildAAGun(parent, NW_AA_POS.x, by, NW_AA_POS.z);

    // Base props: explosive fuel barrels, sandbags, ammo crates, work lamps
    if (typeof BlackRainModels !== 'undefined') {
      const barrelPts = [[2, -36], [3.1, -36.4], [14, -42], [26, -38], [8, -64], [10, -72]];
      for (const [bxp, bzp] of barrelPts) {
        placeProp(parent, BlackRainModels.buildBarrelDrum(true), bxp, by, bzp, 0, { destructible: true, kind: 'metal', hp: 40, explosive: true });
      }
      const cratePts = [[6, -40], [20, -44], [12, -60], [11, -84]];
      for (const [cxp, czp] of cratePts) {
        placeProp(parent, BlackRainModels.buildAmmoCrate(), cxp, by, czp, 0.4, { destructible: true, kind: 'wood', hp: 45 });
      }
      placeProp(parent, BlackRainModels.buildSandbagWall(), 10, by, -30, 0.1, { destructible: true, kind: 'concrete', hp: 120 });
      placeProp(parent, BlackRainModels.buildSandbagWall(), 22, by, -35, -0.2, { destructible: true, kind: 'concrete', hp: 120 });
      placeProp(parent, BlackRainModels.buildWorkLamp(), 15, by, -32, 0.6, { destructible: true, kind: 'metal', hp: 35 });
    }
  }

  function _buildAAGun(parent, x, y, z) {
    const grp = new T.Group();
    grp.position.set(x, y, z);

    const mSteel = new T.MeshStandardMaterial({ color: 0x3b444b, roughness: 0.45, metalness: 0.65 });
    const mDark  = new T.MeshStandardMaterial({ color: 0x22262a, roughness: 0.4, metalness: 0.78 });
    const mSand  = new T.MeshStandardMaterial({ color: 0x6b6758, roughness: 0.92 });

    // Sandbag revetment ring around AA pit
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU;
      const sb = new T.Mesh(new T.BoxGeometry(1.15, 0.95, 0.42), mSand);
      sb.position.set(cos(a) * 2.55, 0.47, sin(a) * 2.55);
      sb.rotation.y = -a + PI / 2;
      grp.add(sb);
    }

    // Cruciform outrigger base
    const base1 = new T.Mesh(new T.BoxGeometry(3.2, 0.24, 0.48), mSteel);
    base1.position.y = 0.12; grp.add(base1);
    const base2 = new T.Mesh(new T.BoxGeometry(0.48, 0.24, 3.2), mSteel);
    base2.position.y = 0.12; grp.add(base2);
    const ped = new T.Mesh(new T.CylinderGeometry(0.55, 0.72, 0.95, 10), mSteel);
    ped.position.y = 0.65; grp.add(ped);

    // Rotating yaw turret
    const yawPivot = new T.Group();
    yawPivot.position.y = 1.15;
    grp.add(yawPivot);

    const shield = new T.Mesh(new T.BoxGeometry(1.65, 1.25, 0.12), mSteel);
    shield.position.set(0, 0.45, 0.55);
    shield.castShadow = true;
    yawPivot.add(shield);

    const seat = new T.Mesh(new T.BoxGeometry(0.48, 0.12, 0.48), mDark);
    seat.position.set(-0.55, 0.15, -0.55);
    yawPivot.add(seat);

    // Elevating twin Flak barrels
    const pitchPivot = new T.Group();
    pitchPivot.position.set(0, 0.55, 0.15);
    yawPivot.add(pitchPivot);

    for (const bx of [-0.18, 0.18]) {
      const breech = new T.Mesh(new T.BoxGeometry(0.22, 0.26, 0.95), mDark);
      breech.position.set(bx, 0, 0.1);
      pitchPivot.add(breech);
      const barrel = new T.Mesh(new T.CylinderGeometry(0.045, 0.068, 2.85, 8), mDark);
      barrel.rotation.x = PI / 2;
      barrel.position.set(bx, 0.02, 1.85);
      barrel.castShadow = true;
      pitchPivot.add(barrel);
      const flash = new T.Mesh(new T.ConeGeometry(0.09, 0.24, 8), mSteel);
      flash.rotation.x = -PI / 2;
      flash.position.set(bx, 0.02, 3.32);
      pitchPivot.add(flash);
    }
    const barrelTip = new T.Object3D();
    barrelTip.position.set(0, 0.02, 3.4);
    pitchPivot.add(barrelTip);

    // Sweeping Searchlight cone mounted beside AA pit
    const coneGeo = new T.ConeGeometry(6.5, 68, 12, 1, true);
    coneGeo.translate(0, -34, 0);
    coneGeo.rotateX(-PI / 2);
    const coneMat = new T.MeshBasicMaterial({
      color: 0xdff0ff,
      transparent: true,
      opacity: 0.11,
      side: T.DoubleSide,
      depthWrite: false,
      blending: T.AdditiveBlending,
    });
    const lightCone = new T.Mesh(coneGeo, coneMat);
    lightCone.position.set(2.4, 1.4, -1.8);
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

  // ── 2-Floor Underground Bunker (56m x 46m, matching the Base!) ─────────────
  function _buildUndergroundBunker(parent) {
    _c4Spots = [];
    _researchModels = [];
    _bunkerLights = [];

    const bx0 = NW_BUNKER_BOX.x0, bx1 = NW_BUNKER_BOX.x1;
    const bz0 = NW_BUNKER_BOX.z0, bz1 = NW_BUNKER_BOX.z1;
    const cx = (bx0 + bx1) * 0.5, cz = (bz0 + bz1) * 0.5;
    const W = bx1 - bx0, D = bz1 - bz0;
    const H = 3.6;

    const mFloor = new T.MeshStandardMaterial({ color: 0x3b4046, roughness: 0.85, metalness: 0.08 });
    const mCeil  = new T.MeshStandardMaterial({ color: 0x2c3035, roughness: 0.9 });
    const mWall  = new T.MeshStandardMaterial({ color: 0x4b5158, roughness: 0.86 });
    const mTrim  = new T.MeshStandardMaterial({ color: 0x6e5538, roughness: 0.72, metalness: 0.25 });

    // Build both floors (-1 at y=-14, -2 at y=-19)
    for (const fy of [NW_BUNKER_F1_Y, NW_BUNKER_F2_Y]) {
      // Floor slab (visual; collision handled by norwayBunkerFloorY)
      const fl = new T.Mesh(new T.BoxGeometry(W, 0.3, D), mFloor);
      fl.position.set(cx, fy - 0.15, cz);
      fl.receiveShadow = true;
      parent.add(fl);
      // Ceiling slab
      const cl = new T.Mesh(new T.BoxGeometry(W, 0.3, D), mCeil);
      cl.position.set(cx, fy + H + 0.15, cz);
      parent.add(cl);

      // Perimeter concrete walls
      addSolidWall(parent, cx, fy, bz0, W, H, 0.6, mWall, 'concrete');
      addSolidWall(parent, cx, fy, bz1, W, H, 0.6, mWall, 'concrete');
      addSolidWall(parent, bx0, fy, cz, 0.6, H, D, mWall, 'concrete');
      addSolidWall(parent, bx1, fy, cz, 0.6, H, D, mWall, 'concrete');

      // Interior room partitions with wide doorways (creating corridors, labs, generator & vault rooms)
      // Central corridor walls at z = -44 and z = -60 with doorways at x = -2, 10, 24
      addSolidWall(parent, -11, fy, -44, 12, H, 0.45, mWall, 'concrete');
      addSolidWall(parent, 5,   fy, -44, 8,  H, 0.45, mWall, 'concrete');
      addSolidWall(parent, 20,  fy, -44, 10, H, 0.45, mWall, 'concrete');

      addSolidWall(parent, -11, fy, -60, 12, H, 0.45, mWall, 'concrete');
      addSolidWall(parent, 5,   fy, -60, 8,  H, 0.45, mWall, 'concrete');
      addSolidWall(parent, 20,  fy, -60, 10, H, 0.45, mWall, 'concrete');

      // Cross dividers separating side chambers
      addSolidWall(parent, 2, fy, -36, 0.45, H, 13, mWall, 'concrete');
      addSolidWall(parent, 2, fy, -67, 0.45, H, 11, mWall, 'concrete');
      addSolidWall(parent, 22, fy, -67, 0.45, H, 11, mWall, 'concrete');

      // Overhead industrial lights (2 point lights per floor for crisp lighting + low GPU cost)
      for (const [lx, lz, col] of [[2, -52, 0xd8ecff], [20, -52, 0xffe0b2], [-6, -66, 0xc8e4ff], [26, -36, 0xffd8a8]]) {
        const fix = new T.Mesh(new T.BoxGeometry(1.4, 0.14, 0.35), new T.MeshBasicMaterial({ color: col }));
        fix.position.set(lx, fy + H - 0.1, lz);
        parent.add(fix);
      }
      const pl1 = new T.PointLight(0xd6e8ff, 3.2, 34, 1.3);
      pl1.position.set(2, fy + H - 0.4, -52);
      parent.add(pl1);
      const pl2 = new T.PointLight(0xffe0b8, 3.0, 34, 1.3);
      pl2.position.set(22, fy + H - 0.4, -52);
      parent.add(pl2);
      _bunkerLights.push(pl1, pl2);

      // Destructible props inside bunker
      if (typeof BlackRainModels !== 'undefined') {
        placeProp(parent, BlackRainModels.buildAmmoCrate(), -6, fy, -50, 0.2, { destructible: true, kind: 'wood', hp: 45 });
        placeProp(parent, BlackRainModels.buildTable(), 12, fy, -66, 0, { destructible: true, kind: 'wood', hp: 45 });
        placeProp(parent, BlackRainModels.buildChair(), 12, fy, -64.8, PI, { destructible: true, kind: 'wood', hp: 30 });
        placeProp(parent, BlackRainModels.buildBarrelDrum(true), 24, fy, -35, 0, { destructible: true, kind: 'metal', hp: 40, explosive: true });
      }
    }

    // Two wide walkable concrete stairwells between Floor -1 (-14) and Floor -2 (-19)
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
      // Stairwell sign
      const sLight = new T.Mesh(new T.BoxGeometry(1.4, 0.32, 0.1), new T.MeshBasicMaterial({ color: 0x44ffaa }));
      sLight.position.set(sx, NW_BUNKER_F1_Y + 2.8, st.zTop + 0.1);
      parent.add(sLight);
    }

    // Exit door visual on Floor -1 back to Surface (at NW_BUNKER_ENTRY x:18, z:-56)
    const exitFrame = new T.Mesh(new T.BoxGeometry(2.2, 2.5, 0.25), new T.MeshStandardMaterial({ color: 0x2f3b44, metalness: 0.6, roughness: 0.4 }));
    exitFrame.position.set(NW_BUNKER_ENTRY.x, NW_BUNKER_F1_Y + 1.25, NW_BUNKER_ENTRY.z - 0.8);
    parent.add(exitFrame);
    const exitBeacon = new T.Mesh(new T.BoxGeometry(1.2, 0.28, 0.1), new T.MeshBasicMaterial({ color: 0x44e0ff }));
    exitBeacon.position.set(NW_BUNKER_ENTRY.x, NW_BUNKER_F1_Y + 2.75, NW_BUNKER_ENTRY.z - 0.7);
    parent.add(exitBeacon);

    // ── 5 Explosive Sabotage Points (2 on Floor -1, 3 on Floor -2) ───────────
    const c4Defs = [
      { id: 0, floor: -1, x: -10, y: NW_BUNKER_F1_Y, z: -36, name: 'Узел связи и радиоперехвата' },
      { id: 1, floor: -1, x: 28,  y: NW_BUNKER_F1_Y, z: -67, name: 'Топливная подстанция (1 эт.)' },
      { id: 2, floor: -2, x: -10, y: NW_BUNKER_F2_Y, z: -67, name: 'Главный генератор бункера' },
      { id: 3, floor: -2, x: 12,  y: NW_BUNKER_F2_Y, z: -36, name: 'Склад боеприпасов и торпед' },
      { id: 4, floor: -2, x: 28,  y: NW_BUNKER_F2_Y, z: -67, name: 'Охлаждающее ядро комплекса' },
    ];
    for (const def of c4Defs) {
      const tg = new T.Group();
      tg.position.set(def.x, def.y, def.z);
      // Industrial sabotage target machinery
      const body = new T.Mesh(
        new T.BoxGeometry(2.4, 2.1, 1.5),
        new T.MeshStandardMaterial({ color: 0x38464f, roughness: 0.48, metalness: 0.55 })
      );
      body.position.y = 1.05;
      tg.add(body);
      const cyl = new T.Mesh(
        new T.CylinderGeometry(0.42, 0.42, 1.8, 12),
        new T.MeshStandardMaterial({ color: 0x8c3028, roughness: 0.5, metalness: 0.4 })
      );
      cyl.position.set(-0.7, 1.15, 0.85);
      tg.add(cyl);

      // Pulsing orange/red tactical C4 placement marker
      const marker = new T.Mesh(
        new T.OctahedronGeometry(0.28, 0),
        new T.MeshBasicMaterial({ color: 0xff5522, wireframe: false })
      );
      marker.position.set(0, 2.55, 0);
      tg.add(marker);

      // Hidden C4 satchel charge (shown when planted)
      const chargeMesh = new T.Group();
      const pack = new T.Mesh(new T.BoxGeometry(0.34, 0.22, 0.14), new T.MeshStandardMaterial({ color: 0x4b5336, roughness: 0.85 }));
      const led = new T.Mesh(new T.SphereGeometry(0.045, 8, 6), new T.MeshBasicMaterial({ color: 0xff1111 }));
      led.position.set(0.08, 0.04, 0.09);
      chargeMesh.add(pack, led);
      chargeMesh.position.set(0, 1.25, 0.82);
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

    // ── 3 Stealable Research Models (1 on Floor -1, 2 on Floor -2) ───────────
    const resDefs = [
      { id: 0, floor: -1, x: -10, y: NW_BUNKER_F1_Y, z: -67, name: 'Прототип реактивного крыла', kind: 'wing' },
      { id: 1, floor: -2, x: -10, y: NW_BUNKER_F2_Y, z: -36, name: 'Секретный шифратор «Норд»',  kind: 'enigma' },
      { id: 2, floor: -2, x: 12,  y: NW_BUNKER_F2_Y, z: -67, name: 'Экспериментальный энергоблок', kind: 'core' },
    ];
    for (const def of resDefs) {
      const ped = new T.Group();
      ped.position.set(def.x, def.y, def.z);
      // Lab pedestal table (1.0 m tall)
      const tbl = new T.Mesh(
        new T.BoxGeometry(1.4, 0.95, 0.95),
        new T.MeshStandardMaterial({ color: 0x5c646d, roughness: 0.6, metalness: 0.35 })
      );
      tbl.position.y = 0.475;
      ped.add(tbl);

      // Distinct 3D research prototype model
      const mdl = new T.Group();
      mdl.position.set(0, 1.18, 0);
      if (def.kind === 'wing') {
        const fus = new T.Mesh(new T.ConeGeometry(0.14, 0.95, 10), new T.MeshStandardMaterial({ color: 0xcfd8e2, metalness: 0.7, roughness: 0.25 }));
        fus.rotation.x = PI / 2;
        const wng = new T.Mesh(new T.BoxGeometry(1.15, 0.04, 0.38), new T.MeshStandardMaterial({ color: 0x4b7499, metalness: 0.65, roughness: 0.3 }));
        mdl.add(fus, wng);
      } else if (def.kind === 'enigma') {
        const box = new T.Mesh(new T.BoxGeometry(0.55, 0.32, 0.42), new T.MeshStandardMaterial({ color: 0x6b4f2b, roughness: 0.6, metalness: 0.2 }));
        const dial = new T.Mesh(new T.CylinderGeometry(0.11, 0.11, 0.12, 12), new T.MeshStandardMaterial({ color: 0xd9b85c, metalness: 0.85, roughness: 0.2 }));
        dial.position.set(0, 0.2, 0);
        mdl.add(box, dial);
      } else {
        const core = new T.Mesh(new T.OctahedronGeometry(0.26, 1), new T.MeshStandardMaterial({ color: 0x44e2ff, emissive: 0x116688, metalness: 0.5, roughness: 0.15 }));
        const ring = new T.Mesh(new T.TorusGeometry(0.34, 0.04, 8, 20), new T.MeshStandardMaterial({ color: 0xc98842, metalness: 0.85, roughness: 0.25 }));
        mdl.add(core, ring);
      }
      ped.add(mdl);

      const halo = new T.Mesh(
        new T.RingGeometry(0.45, 0.56, 18),
        new T.MeshBasicMaterial({ color: 0x4de2ff, side: T.DoubleSide, transparent: true, opacity: 0.7 })
      );
      halo.rotation.x = -PI / 2;
      halo.position.y = 0.97;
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

  function _spawnAATracerAndFlak(fromPt, toPt) {
    if (!_surfaceGroup || !_aaGun) return;
    // Bright AA tracer bolt
    const dir = toPt.clone().sub(fromPt).normalize();
    const tGeo = new T.BoxGeometry(0.10, 0.10, 3.2);
    const tMat = new T.MeshBasicMaterial({ color: 0xffc844 });
    const bolt = new T.Mesh(tGeo, tMat);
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
    const g = new T.Group();
    g.position.copy(pt);
    const puff = new T.Mesh(
      new T.SphereGeometry(1.4, 8, 6),
      new T.MeshBasicMaterial({ color: 0x1e2024, transparent: true, opacity: 0.78, depthWrite: false })
    );
    const flash = new T.Mesh(
      new T.SphereGeometry(0.85, 7, 5),
      new T.MeshBasicMaterial({ color: 0xff8822, transparent: true, opacity: 0.95 })
    );
    g.add(puff, flash);
    _surfaceGroup.add(g);
    _aaGun.flaks.push({ group: g, puff, flash, life: 0.95, maxLife: 0.95 });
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

      // Campfire flicker & Spitfire smoke
      if (_campfireLight) {
        _campfireLight.intensity = 3.8 + 0.9 * sin(t * 11.3) + 0.5 * cos(t * 19.7);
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

    // 8. Underground Bunker C4 Timers & Research Model Animations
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
        _aaGun.tracers.splice(i, 1);
      }
    }
    // Update existing Flak puffs
    for (let i = _aaGun.flaks.length - 1; i >= 0; i--) {
      const fl = _aaGun.flaks[i];
      fl.life -= dt;
      const u = clamp(fl.life / fl.maxLife, 0, 1);
      fl.puff.scale.setScalar(1 + (1 - u) * 1.9);
      fl.puff.material.opacity = u * 0.72;
      fl.flash.visible = u > 0.72;
      if (fl.life <= 0) {
        if (fl.group.parent) fl.group.parent.remove(fl.group);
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

    _buildSurfaceTerrain(_surfaceGroup);
    _buildSnowyForest(_surfaceGroup);
    _buildWoodenCabin(_surfaceGroup);
    _buildSpitfireAndCampfire(_surfaceGroup);
    _buildStuckTruck(_surfaceGroup);
    _buildMilitaryBase(_surfaceGroup);
    _buildSnowEffects(_surfaceGroup);
    _buildUndergroundBunker(_bunkerGroup);
  }

  function clearNorwaySnowball() {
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
    _spitSmokePuffs = [];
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
