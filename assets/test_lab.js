'use strict';
// BlackRain v0.32 — White Test Location ("ТЕСТ-ПОЛИГОН") with 6 Interactive Functional Rooms
// Flat asset in assets/ root for Android WebView compatibility.

(function (global) {
  const T = global.THREE;
  const PI = Math.PI;
  const TAU = PI * 2;

  const LAB_CEIL_Y = 8.8;
  const LAB_WALL_T = 0.6;
  const LAB_DOOR_W = 4.6;
  const LAB_DOOR_H = 3.5;

  const LAB_ROOMS = [
    { id: 'hub',   num: '00', name: 'ЦЕНТРАЛЬНЫЙ ХАБ',     short: 'ХАБ',        accent: '#3b82f6', x0: -7,  x1: 7,   z0: -28, z1: 28,  spawn: [0, 0, 0],       yaw: 0 },
    { id: 'room1', num: '01', name: '01 · ОБЪЕКТЫ',        short: '1 ОБЪЕКТЫ',  accent: '#0ea5e9', x0: -29, x1: -7,  z0: -27, z1: -9,  spawn: [-10.0, 0, -18], yaw: -PI * 0.5 },
    { id: 'room2', num: '02', name: '02 · ЭФФЕКТЫ',        short: '2 ЭФФЕКТЫ',  accent: '#f97316', x0: -29, x1: -7,  z0: -9,  z1: 9,   spawn: [-11.0, 0, 0],   yaw: -PI * 0.5 },
    { id: 'room3', num: '03', name: '03 · СПАВН НПС',      short: '3 НПС',      accent: '#ef4444', x0: -29, x1: -7,  z0: 9,   z1: 27,  spawn: [-10.5, 0, 18],  yaw: -PI * 0.5 },
    { id: 'room4', num: '04', name: '04 · КРАШ-ТЕСТ',      short: '4 УРОН',     accent: '#dc2626', x0: 7,   x1: 29,  z0: -27, z1: -9,  spawn: [18.0, 0, -18],  yaw: PI * 0.5 },
    { id: 'room5', num: '05', name: '05 · РП И ПЛЕН',      short: '5 РП',       accent: '#10b981', x0: 7,   x1: 29,  z0: -9,  z1: 9,   spawn: [12.0, 0, 0],    yaw: PI * 0.5 },
    { id: 'room6', num: '06', name: '06 · АНИМАЦИИ',       short: '6 АНИМ.',    accent: '#8b5cf6', x0: 7,   x1: 29,  z0: 9,   z1: 27,  spawn: [18.0, 0, 18],   yaw: -PI * 0.5 },
  ];

  // Runtime state
  let _labGroup = null;
  let _room1Group = null;
  let _hitboxOverlayGroup = null;
  let _hitboxOverlayOn = false;
  let _room2FireEmitter = null;
  let _room2SmokeEmitter = null;
  let _room2Pads = [];
  let _skelDebugLine = null;
  let _skelDebugOn = false;

  let _currentRoomId = 'hub';
  let _panelOpen = true;
  let _needsInitUi = true;

  // Room 3 state
  let _npcType = 'soldier';
  let _npcCount = 1;
  let _npcAiMode = 'stand';

  // Room 4 state
  let _crashZone = 'chest';
  let _bleedLoopOn = false;

  // Room 5 RP state
  let _rpMission = null; // { id, title, step, targetNpc, intelPicked, done }
  let _rpSelectedNpc = null;
  let _rpRestIdx = 0;
  let _rpBeaconMesh = null;

  // Room 6 Animation Studio state
  let _animMode = 'none';
  let _animTimer = 0;
  let _camMode = 'normal';
  let _orbitYaw = 0;

  // Cached shared studio textures & materials (zero per-frame allocations / zero shader recompiles)
  let _mats = null;

  function _getStudioMats() {
    if (_mats) return _mats;

    // 1. Floor texture: matte cool off-white (#e8ecf0) with crisp 1m & 2m grid
    const floorTex = canvasTex(512, 512, (c, w, h) => {
      c.fillStyle = '#e8ecf0';
      c.fillRect(0, 0, w, h);
      // Subtle architectural micro-grain
      c.fillStyle = 'rgba(175,186,198,0.12)';
      for (let i = 0; i < 650; i++) {
        c.fillRect((i * 73) % w, (i * 131) % h, 2, 2);
      }
      // 1m minor grid (tile = 4m x 4m)
      c.strokeStyle = '#cfd7e0';
      c.lineWidth = 2;
      for (let i = 1; i < 4; i++) {
        const p = (i * w) / 4;
        c.beginPath(); c.moveTo(p, 0); c.lineTo(p, h); c.stroke();
        c.beginPath(); c.moveTo(0, p); c.lineTo(w, p); c.stroke();
      }
      // 2m major grid
      c.strokeStyle = '#b4bfcc';
      c.lineWidth = 3;
      c.strokeRect(1.5, 1.5, w - 3, h - 3);
      c.beginPath(); c.moveTo(w * 0.5, 0); c.lineTo(w * 0.5, h); c.stroke();
      c.beginPath(); c.moveTo(0, h * 0.5); c.lineTo(w, h * 0.5); c.stroke();
    });
    floorTex.wrapS = floorTex.wrapT = T.RepeatWrapping;
    floorTex.repeat.set(16, 16);

    // 2. Wall texture: pure matte white (#fafbfc) with vertical panel seams & dado line
    const wallTex = canvasTex(512, 512, (c, w, h) => {
      c.fillStyle = '#f9fafc';
      c.fillRect(0, 0, w, h);
      // Subtle vertical architectural seams
      c.strokeStyle = '#dde3ea';
      c.lineWidth = 2;
      for (let x = 128; x < w; x += 128) {
        c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke();
      }
      // Subtle lower dado band (slightly cooler white so bottom of wall separates from middle)
      c.fillStyle = '#f1f4f8';
      c.fillRect(0, Math.floor(h * 0.76), w, h - Math.floor(h * 0.76));
      c.fillStyle = '#cfd7e0';
      c.fillRect(0, Math.floor(h * 0.76), w, 4);
      // Top shadow reveal near cornice
      c.fillStyle = '#e3e8ee';
      c.fillRect(0, 0, w, 12);
    });
    wallTex.wrapS = wallTex.wrapT = T.RepeatWrapping;
    wallTex.repeat.set(2, 1);

    // 3. Ceiling texture: warm soft white (#eff1f4) with recessed coffer grid & LED light panels
    const ceilTex = canvasTex(512, 512, (c, w, h) => {
      c.fillStyle = '#eceff3';
      c.fillRect(0, 0, w, h);
      c.strokeStyle = '#cbd3dc';
      c.lineWidth = 4;
      for (let i = 0; i <= 2; i++) {
        const p = i * 256;
        c.beginPath(); c.moveTo(p, 0); c.lineTo(p, h); c.stroke();
        c.beginPath(); c.moveTo(0, p); c.lineTo(w, p); c.stroke();
      }
      // Recessed white LED light panel inside each coffer
      for (let gx = 0; gx < 2; gx++) {
        for (let gy = 0; gy < 2; gy++) {
          const x = gx * 256 + 44, y = gy * 256 + 44, s = 168;
          c.fillStyle = '#dce2ea';
          c.fillRect(x - 6, y - 6, s + 12, s + 12);
          c.fillStyle = '#ffffff';
          c.fillRect(x, y, s, s);
        }
      }
    });
    ceilTex.wrapS = ceilTex.wrapT = T.RepeatWrapping;
    ceilTex.repeat.set(14, 14);

    // 4. Reference height grid wall texture for Room 6 (Animations)
    const refGridTex = canvasTex(1024, 512, (c, w, h) => {
      c.fillStyle = '#f8f9fb';
      c.fillRect(0, 0, w, h);
      // 0.25m minor lines
      c.strokeStyle = '#dde3eb';
      c.lineWidth = 1.5;
      for (let x = 0; x <= w; x += 32) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
      for (let y = 0; y <= h; y += 32) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
      // Major height lines (4.0m total height mapped to 512px -> 128px per meter)
      const marks = [0.5, 1.0, 1.5, 1.75, 2.0, 2.5, 3.0];
      c.font = 'bold 20px Arial, sans-serif';
      c.textBaseline = 'bottom';
      for (const m of marks) {
        const py = h - Math.round(m * 128);
        c.strokeStyle = m === 1.75 ? '#ef4444' : '#8b99ab';
        c.lineWidth = m === 1.75 ? 3 : 2.5;
        c.beginPath(); c.moveTo(0, py); c.lineTo(w, py); c.stroke();
        c.fillStyle = m === 1.75 ? '#b91c1c' : '#334155';
        c.fillText(m.toFixed(2) + ' м', 16, py - 4);
        c.fillText(m.toFixed(2) + ' м', w - 92, py - 4);
      }
      c.fillStyle = '#1e293b';
      c.font = 'bold 28px Arial, sans-serif';
      c.fillText('ШКАЛА РОСТА И ПОЗ · ПРОВЕРКА АНИМАЦИЙ', 220, 42);
    });

    _mats = {
      floor: new T.MeshStandardMaterial({ map: floorTex, roughness: 0.88, metalness: 0.02 }),
      wall: new T.MeshStandardMaterial({ map: wallTex, roughness: 0.90, metalness: 0.0 }),
      wallPlain: new T.MeshStandardMaterial({ color: 0xf9fafc, roughness: 0.90, metalness: 0.0 }),
      ceil: new T.MeshStandardMaterial({ map: ceilTex, roughness: 0.78, metalness: 0.0 }),
      baseboard: new T.MeshStandardMaterial({ color: 0xa5b0bc, roughness: 0.75, metalness: 0.08 }),
      cornice: new T.MeshStandardMaterial({ color: 0xc2cbd6, roughness: 0.80, metalness: 0.04 }),
      doorFrame: new T.MeshStandardMaterial({ color: 0x334155, roughness: 0.60, metalness: 0.25 }),
      pedestal: new T.MeshStandardMaterial({ color: 0xf1f4f8, roughness: 0.75, metalness: 0.05 }),
      pedestalTop: new T.MeshStandardMaterial({ color: 0xdbe2ea, roughness: 0.65, metalness: 0.08 }),
      cover: new T.MeshStandardMaterial({ color: 0xe6ebf0, roughness: 0.85, metalness: 0.04 }),
      refGrid: new T.MeshStandardMaterial({ map: refGridTex, roughness: 0.85, metalness: 0.0 }),
      turntable: new T.MeshStandardMaterial({ color: 0xdce3ec, roughness: 0.70, metalness: 0.12 }),
      ledStrip: new T.MeshBasicMaterial({ color: 0xffffff }),
      accentBlue: new T.MeshBasicMaterial({ color: 0x3b82f6 }),
      accentGreen: new T.MeshBasicMaterial({ color: 0x10b981 }),
      accentRed: new T.MeshBasicMaterial({ color: 0xef4444 }),
      hitboxWire: new T.MeshBasicMaterial({ color: 0x0284c7, wireframe: true, transparent: true, opacity: 0.7 }),
      hitboxEdge: new T.LineBasicMaterial({ color: 0x00b4ff, transparent: true, opacity: 0.92 }),
    };
    return _mats;
  }

  function _makeSignMesh(title, subtitle, accentHex, width, height) {
    const tex = canvasTex(512, 128, (c, w, h) => {
      c.fillStyle = '#1e293b';
      c.fillRect(0, 0, w, h);
      c.fillStyle = accentHex || '#38bdf8';
      c.fillRect(0, h - 12, w, 12);
      c.fillStyle = '#ffffff';
      c.font = 'bold 42px Arial, sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(title, w * 0.5, subtitle ? 46 : 58);
      if (subtitle) {
        c.fillStyle = '#cbd5e1';
        c.font = '600 22px Arial, sans-serif';
        c.fillText(subtitle, w * 0.5, 92);
      }
    });
    const mat = new T.MeshBasicMaterial({ map: tex });
    const mesh = new T.Mesh(new T.PlaneGeometry(width || 4.2, height || 1.05), mat);
    return mesh;
  }

  function _makeFloorLabel(text, width, height, bg, fg) {
    const tex = canvasTex(256, 64, (c, w, h) => {
      c.fillStyle = bg || '#e2e8f0';
      c.fillRect(0, 0, w, h);
      c.strokeStyle = '#94a3b8';
      c.lineWidth = 4;
      c.strokeRect(2, 2, w - 4, h - 4);
      c.fillStyle = fg || '#0f172a';
      c.font = 'bold 26px Arial, sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(text, w * 0.5, h * 0.5);
    });
    const mesh = new T.Mesh(new T.PlaneGeometry(width || 1.8, height || 0.45), new T.MeshBasicMaterial({ map: tex }));
    mesh.rotation.x = -PI / 2;
    return mesh;
  }

  function _addWall(parent, cx, cz, w, d, h, yBase, matKind, addTrim) {
    const m = _getStudioMats();
    const cy = yBase + h * 0.5;
    const mesh = new T.Mesh(new T.BoxGeometry(w, h, d), m.wall);
    mesh.position.set(cx, cy, cz);
    mesh.receiveShadow = true;
    parent.add(mesh);

    if (addTrim !== false && yBase < 0.05) {
      // Baseboard skirting (distinct slate trim at bottom)
      const bb = new T.Mesh(new T.BoxGeometry(w + 0.06, 0.18, d + 0.06), m.baseboard);
      bb.position.set(cx, 0.09, cz);
      parent.add(bb);
      // Upper cornice trim (distinct light-grey trim where wall meets ceiling)
      if (h >= LAB_CEIL_Y - 0.1) {
        const cr = new T.Mesh(new T.BoxGeometry(w + 0.08, 0.16, d + 0.08), m.cornice);
        cr.position.set(cx, LAB_CEIL_Y - 0.08, cz);
        parent.add(cr);
      }
    }

    // Solid collider + compound hitbox
    solid(cx, cz, w, d, yBase + h, yBase, 'wall', 0, matKind || 'concrete');
    if (global.BlackRainHitboxes && typeof global.BlackRainHitboxes.addOBB === 'function') {
      global.BlackRainHitboxes.addOBB({
        x: cx, y: cy, z: cz, w, h, d, yaw: 0, kind: 'wall', mat: matKind || 'concrete', tag: 'lab_wall',
      });
    }
    return mesh;
  }

  function _addWallWithDoor(parent, xPos, zStart, zEnd, doorZ, roomDef, faceDir) {
    // Wall running along Z at fixed X = xPos, with doorway centered at doorZ
    const halfD = LAB_DOOR_W * 0.5;
    const seg1Len = (doorZ - halfD) - zStart;
    const seg2Len = zEnd - (doorZ + halfD);
    if (seg1Len > 0.1) {
      _addWall(parent, xPos, zStart + seg1Len * 0.5, LAB_WALL_T, seg1Len, LAB_CEIL_Y, 0, 'concrete', true);
    }
    if (seg2Len > 0.1) {
      _addWall(parent, xPos, (doorZ + halfD) + seg2Len * 0.5, LAB_WALL_T, seg2Len, LAB_CEIL_Y, 0, 'concrete', true);
    }
    // Header lintel above doorway
    const lintelH = LAB_CEIL_Y - LAB_DOOR_H;
    _addWall(parent, xPos, doorZ, LAB_WALL_T, LAB_DOOR_W, lintelH, LAB_DOOR_H, 'concrete', false);

    // Architectural dark-slate door jambs
    const m = _getStudioMats();
    for (const s of [-1, 1]) {
      const jamb = new T.Mesh(new T.BoxGeometry(LAB_WALL_T + 0.08, LAB_DOOR_H, 0.16), m.doorFrame);
      jamb.position.set(xPos, LAB_DOOR_H * 0.5, doorZ + s * (halfD - 0.04));
      parent.add(jamb);
    }
    const topBar = new T.Mesh(new T.BoxGeometry(LAB_WALL_T + 0.08, 0.16, LAB_DOOR_W + 0.16), m.doorFrame);
    topBar.position.set(xPos, LAB_DOOR_H + 0.04, doorZ);
    parent.add(topBar);

    // Signage on Hub side and Room side
    const signHub = _makeSignMesh(roomDef.name, 'ВОЙТИ В КОМНАТУ', roomDef.accent, 4.0, 1.0);
    signHub.position.set(xPos + faceDir * (LAB_WALL_T * 0.5 + 0.05), LAB_DOOR_H + 0.85, doorZ);
    signHub.rotation.y = faceDir > 0 ? PI / 2 : -PI / 2;
    parent.add(signHub);

    const signIn = _makeSignMesh(roomDef.name, 'ВЫХОД В ХАБ', roomDef.accent, 4.0, 1.0);
    signIn.position.set(xPos - faceDir * (LAB_WALL_T * 0.5 + 0.05), LAB_DOOR_H + 0.85, doorZ);
    signIn.rotation.y = faceDir > 0 ? -PI / 2 : PI / 2;
    parent.add(signIn);
  }

  // =========================================================================
  // ROOM 1: ALL GAME OBJECTS SHOWROOM (v0.32: Soldier-Scaled, Contoured Hitboxes & GMod Destructibility)
  // =========================================================================
  let _room1OwnerIds = [];

  function _clearRoom1Hitboxes() {
    if (global.BlackRainHitboxes && typeof global.BlackRainHitboxes.removeByOwner === 'function') {
      for (let i = 0; i < _room1OwnerIds.length; i++) {
        global.BlackRainHitboxes.removeByOwner(_room1OwnerIds[i], 0);
      }
    }
    _room1OwnerIds = [];
    if (global.BlackRainDestructible && typeof global.BlackRainDestructible.clearAll === 'function') {
      global.BlackRainDestructible.clearAll();
    }
  }

  function _buildRoom1Objects(parent) {
    _clearRoom1Hitboxes();
    if (_room1Group && _room1Group.parent) _room1Group.parent.remove(_room1Group);
    _room1Group = new T.Group();
    parent.add(_room1Group);

    const M = global.BlackRainModels;
    const HB = global.BlackRainHitboxes;
    const DEST = global.BlackRainDestructible;
    const sm = _getStudioMats();
    if (!M || typeof partsToGroup !== 'function') return;

    // Auto-refresh hitbox wireframe overlay whenever a destructible prop shatters
    if (HB && typeof HB.setOnChange === 'function') {
      HB.setOnChange(() => { if (_hitboxOverlayOn) _rebuildHitboxOverlay(); });
    }

    function placeObj(label, parts, x, z, y, ry, scale, opts) {
      if (!parts) return;
      const cfg = opts || {};
      const withPedestal = !!cfg.pedestal;
      const sc = scale != null ? scale : 1.0;
      let baseY = y || 0;

      if (withPedestal) {
        const pedH = 0.88;
        const ped = new T.Mesh(new T.BoxGeometry(1.05, pedH, 0.85), sm.pedestal);
        ped.position.set(x, pedH * 0.5, z);
        ped.receiveShadow = true;
        _room1Group.add(ped);
        const top = new T.Mesh(new T.BoxGeometry(1.11, 0.06, 0.91), sm.pedestalTop);
        top.position.set(x, pedH + 0.03, z);
        _room1Group.add(top);
        const pedOwner = 'lab_ped_' + label;
        _room1OwnerIds.push(pedOwner);
        if (HB) HB.addOBB({ x, y: pedH * 0.5, z, w: 1.05, h: pedH, d: 0.85, yaw: 0, kind: 'cover', mat: 'concrete', tag: 'lab_obj_ped', ownerId: pedOwner });
        baseY = pedH + 0.14;
      }

      const grp = partsToGroup(parts, false, true);
      grp.position.set(x, baseY, z);
      if (ry) grp.rotation.y = ry;
      if (sc !== 1) grp.scale.setScalar(sc);
      _room1Group.add(grp);

      let labelOffsetZ = 1.1;
      if (!withPedestal && cfg.noHitbox !== true) {
        if (DEST && cfg.destructible !== false) {
          const prop = DEST.registerProp({
            mesh: grp,
            parts,
            x, y: baseY, z,
            yaw: ry || 0,
            scale: sc,
            material: cfg.mat || 'wood',
            hp: cfg.hp,
            floor: 0,
            tag: 'lab_obj_' + label,
            excludeMats: cfg.excludeMats || ['foliage'],
          });
          if (prop) {
            _room1OwnerIds.push(prop.id);
            if (prop.shape) labelOffsetZ = Math.max(1.0, (prop.shape.maxZ - prop.shape.minZ) * 0.5 + 0.45);
          }
        } else if (HB && typeof HB.addMeshHitbox === 'function') {
          const oid = 'lab_stat_' + label;
          _room1OwnerIds.push(oid);
          const sh = HB.addMeshHitbox({
            parts, x, y: baseY, z, yaw: ry || 0, scale: sc,
            kind: 'vault', mat: cfg.mat || 'concrete', floor: 0,
            tag: 'lab_obj_' + label, ownerId: oid,
            excludeMats: cfg.excludeMats || ['foliage'],
          });
          if (sh) labelOffsetZ = Math.max(1.0, (sh.maxZ - sh.minZ) * 0.5 + 0.45);
        }
      } else if (withPedestal) {
        labelOffsetZ = 0.78;
      }

      const lbl = _makeFloorLabel(label, 1.8, 0.36, '#f1f5f9', '#0f172a');
      lbl.position.set(x, 0.018, z + labelOffsetZ);
      _room1Group.add(lbl);
    }

    // Row A (z = -25.6): Weapons & Pickups on white studio pedestals (v0.38: 4 new realistic WWII guns!)
    const rowA = [
      ['DE LISLE (ИТАН)', null, 1.4, 'delisle'],
      ['MP40', null, 1.4, 'mp40'],
      ['KAR98K (1 ПАТР.)', null, 1.3, 'kar98k'],
      ['MG 42 (СОШКИ)', null, 1.2, 'mg42'],
      ['ГРАНАТА', M.buildStickGrenade(), 2.2],
      ['НОЖ', M.buildCombatBlade(), 2.2],
      ['АПТЕЧКА', M.buildMedkit(), 1.8],
      ['ПАТРОНЫ', M.buildAmmoBoxPickup(), 1.8],
    ];
    rowA.forEach(([lbl, parts, sc, wKey], idx) => {
      const x = -27.2 + idx * 2.15, z = -25.6;
      if (wKey && typeof WW2Weapons !== 'undefined') {
        const ped = new T.Mesh(new T.CylinderGeometry(0.55, 0.62, 0.92, 16), new T.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.45 }));
        ped.position.set(x, 0.46, z); ped.castShadow = true; ped.receiveShadow = true; _room1Group.add(ped);
        const w = WW2Weapons.buildWeapon(wKey, { deployedBipod: wKey === 'mg42' });
        w.position.set(x, 1.15, z); w.rotation.set(0, PI * 0.5, 0); w.scale.setScalar(sc);
        _room1Group.add(w);
        const fl = _makeFloorLabel(lbl, 1.8, 0.36, '#f1f5f9', '#0f172a');
        fl.position.set(x, 0.018, z + 0.95); _room1Group.add(fl);
      } else {
        placeObj(lbl, parts, x, z, 0, PI * 0.15, sc, { pedestal: true });
      }
    });
    window._testLabTriggerReloads = () => {
      if (typeof enemy === 'undefined' || typeof WW2Weapons === 'undefined') return 0;
      let n = 0;
      for (const e of enemy) {
        if (e.hp > 0 && !e.dead) { e.mag = 0; if (WW2Weapons.startNpcReload(e, false)) n++; }
      }
      return n;
    };

    // Row B (z = -22.0): Full-scale Fortifications, Cover & Nature (1.0x soldier scale!)
    placeObj('ДЕРЕВО (5.8 М)', M.buildTree(7, 5.8), -26.8, -21.8, 0, 0, 1.0, { mat: 'wood', hp: 260, excludeMats: ['foliage'] });
    placeObj('МЕШКИ', M.buildSandbagWall(), -23.4, -22.0, 0, 0, 1.0, { mat: 'sandbag', hp: 110 });
    placeObj('БЛОК ДЖЕРСИ', M.buildJerseyBarrier(), -19.8, -22.0, 0, 0, 1.0, { mat: 'concrete', hp: 220 });
    placeObj('БАРРИКАДА', M.buildBarricade(2.4, 1.22), -16.0, -22.0, 0, 0, 1.0, { mat: 'concrete', hp: 190 });
    placeObj('СИГН. МАЯК', M.buildBeacon(), -12.2, -22.0, 0, 0, 0.85, { mat: 'metal', hp: 140 });
    placeObj('ЛАМПА', M.buildWorkLamp(2.05), -8.8, -22.2, 0, 0, 1.0, { mat: 'metal', hp: 45 });

    // Row C (z = -16.8): Full-scale Sedan Car, Kiosk, Barrels (incl. Explosive!), Crates, Pallet, Boulder
    placeObj('ВАЛУН', M.buildBoulder(1, 1.18, 0.92, 1.06), -26.8, -16.6, 0, 0.2, 1.0, { mat: 'concrete', hp: 260 });
    placeObj('АВТО (ОСТОВ)', M.buildWreckCar(), -22.6, -16.8, 0, PI * 0.45, 1.0, { mat: 'vehicle', hp: 220 });
    placeObj('КИОСК', M.buildKiosk(), -17.4, -16.8, 0, 0, 1.0, { mat: 'metal', hp: 190 });
    placeObj('БОЧКА', M.buildBarrelDrum(false, false), -14.6, -16.8, 0, 0, 1.0, { mat: 'metal', hp: 95 });
    placeObj('ВЗРЫВ. БОЧКА', M.buildBarrelDrum(false, true), -13.2, -16.8, 0, 0.3, 1.0, { mat: 'explosive_barrel', hp: 40 });
    placeObj('ЯЩИК БОЕПР.', M.buildAmmoCrate(), -11.4, -16.8, 0, 0, 1.0, { mat: 'wood', hp: 55 });
    placeObj('ПОДДОН', M.buildPallet(), -9.4, -16.8, 0, 0, 1.0, { mat: 'wood', hp: 45 });

    // Row D (z = -11.2): Full-scale Furniture, Door, Window, Log & Crater (1.0x soldier scale!)
    placeObj('БРЕВНО', M.buildFelledLog(3.0, 0.28, 3), -26.6, -11.4, 0, PI * 0.5, 1.0, { mat: 'wood', hp: 120 });
    placeObj('СТОЛ', M.buildTable(), -23.8, -11.2, 0, 0, 1.0, { mat: 'wood', hp: 55 });
    placeObj('СТУЛ', M.buildChair(), -21.9, -11.2, 0, 0.3, 1.0, { mat: 'wood', hp: 35 });
    placeObj('ШКАФ', M.buildBookshelf(), -20.0, -11.2, 0, 0, 1.0, { mat: 'wood', hp: 70 });
    placeObj('ДИВАН', M.buildSofa(), -17.4, -11.2, 0, 0, 1.0, { mat: 'wood', hp: 75 });
    placeObj('КОЙКА', M.buildCot(), -14.6, -11.2, 0, 0, 1.0, { mat: 'wood', hp: 60 });
    placeObj('КУХНЯ', M.buildKitchenCounter(), -12.0, -11.2, 0, 0, 1.0, { mat: 'metal', hp: 110 });
    placeObj('ДВЕРЬ', M.buildDoorLeaf(), -9.2, -13.6, 0, PI * 0.5, 1.0, { mat: 'wood', hp: 65 });
    placeObj('ОКНО', M.buildWindowFrame(1.4, 1.45, 0.42), -9.2, -10.8, 1.0, PI * 0.5, 1.0, { mat: 'glass', hp: 25 });

    // Frozen Enemy Military Soldier Scale-Reference Mannequin (exact 1.785m / ~1.80m standing height!)
    try {
      if (typeof person === 'function') {
        const refRig = person(false, 'soldier');
        if (refRig && refRig.root) {
          refRig.root.position.set(-20.2, 0, -14.0);
          refRig.root.rotation.y = 0;
          refRig.root.scale.setScalar(1.074);
          _room1Group.add(refRig.root);
          const refPad = new T.Mesh(
            new T.RingGeometry(0.45, 0.56, 28),
            new T.MeshBasicMaterial({ color: 0x0ea5e9, side: T.DoubleSide })
          );
          refPad.rotation.x = -PI / 2;
          refPad.position.set(-20.2, 0.016, -14.0);
          _room1Group.add(refPad);
          const refLbl = _makeFloorLabel('ЭТАЛОН: СОЛДАТ 1.80 М', 2.4, 0.42, '#0284c7', '#ffffff');
          refLbl.position.set(-20.2, 0.019, -13.1);
          _room1Group.add(refLbl);
        }
      }
    } catch (e) {}

    if (_hitboxOverlayOn) _rebuildHitboxOverlay();
  }

  function _rebuildHitboxOverlay() {
    if (global.BlackRainHitboxes && typeof global.BlackRainHitboxes.setDebugOverlay === 'function') {
      global.BlackRainHitboxes.setDebugOverlay(_hitboxOverlayOn, _labGroup);
      return;
    }
    if (_hitboxOverlayGroup && _hitboxOverlayGroup.parent) {
      _hitboxOverlayGroup.parent.remove(_hitboxOverlayGroup);
    }
    _hitboxOverlayGroup = new T.Group();
    if (!_hitboxOverlayOn || !_labGroup || !global.BlackRainHitboxes) return;

    const sm = _getStudioMats();
    const shapes = global.BlackRainHitboxes.getShapes ? global.BlackRainHitboxes.getShapes(0) : [];
    for (const s of shapes) {
      if (!s || s.disabled || s.tag === 'lab_wall') continue;
      if (s.type === 'trimesh' && s.tris && s.tris.length >= 9) {
        // True contoured 3D hitbox wireframe via EdgesGeometry on the actual collision mesh!
        const geo = new T.BufferGeometry();
        geo.setAttribute('position', new T.BufferAttribute(s.tris, 3));
        const edges = new T.EdgesGeometry(geo, 16);
        const line = new T.LineSegments(edges, sm.hitboxEdge);
        _hitboxOverlayGroup.add(line);
        geo.dispose();
      } else if (s.type === 'obb') {
        const bgeo = new T.BoxGeometry(s.hx * 2, s.hy * 2, s.hz * 2);
        const edges = new T.EdgesGeometry(bgeo);
        const line = new T.LineSegments(edges, sm.hitboxEdge);
        line.position.set(s.x, s.y, s.z);
        line.rotation.y = s.yaw || 0;
        _hitboxOverlayGroup.add(line);
        bgeo.dispose();
      } else if (s.type === 'cyl') {
        const cgeo = new T.CylinderGeometry(s.r, s.r, s.hy * 2, 16);
        const edges = new T.EdgesGeometry(cgeo, 16);
        const line = new T.LineSegments(edges, sm.hitboxEdge);
        line.position.set(s.x, s.y, s.z);
        _hitboxOverlayGroup.add(line);
        cgeo.dispose();
      }
    }
    _labGroup.add(_hitboxOverlayGroup);
  }

  // =========================================================================
  // ROOM 2: ALL VFX & MATERIAL IMPACTS CHAMBER
  // =========================================================================
  function _buildRoom2Effects(parent) {
    _room2Pads = [];
    const pads = [
      { kind: 'metal',    label: 'МЕТАЛЛ',  col: 0x64748b, rough: 0.35, metal: 0.82, z: -6.2 },
      { kind: 'wood',     label: 'ДЕРЕВО',  col: 0x8b623e, rough: 0.82, metal: 0.04, z: -3.7 },
      { kind: 'concrete', label: 'БЕТОН',   col: 0x9ca3af, rough: 0.90, metal: 0.02, z: -1.2 },
      { kind: 'brick',    label: 'КИРПИЧ',  col: 0x9a4a3a, rough: 0.88, metal: 0.02, z: 1.3 },
      { kind: 'dirt',     label: 'ЗЕМЛЯ',   col: 0x5c4b3a, rough: 0.95, metal: 0.0,  z: 3.8 },
      { kind: 'water',    label: 'ВОДА',    col: 0x38bdf8, rough: 0.10, metal: 0.15, z: 6.3 },
    ];
    for (const pd of pads) {
      const px = -26.2;
      const isWater = pd.kind === 'water';
      const mesh = new T.Mesh(
        new T.BoxGeometry(isWater ? 2.2 : 0.45, isWater ? 0.08 : 2.1, 2.0),
        new T.MeshStandardMaterial({ color: pd.col, roughness: pd.rough, metalness: pd.metal, transparent: isWater, opacity: isWater ? 0.72 : 1 })
      );
      mesh.position.set(isWater ? -25.4 : px, isWater ? 0.04 : 1.05, pd.z);
      parent.add(mesh);

      if (!isWater) {
        solid(px, pd.z, 0.45, 2.0, 2.1, 0, 'wall', 0, pd.kind);
        if (global.BlackRainHitboxes) {
          global.BlackRainHitboxes.addOBB({ x: px, y: 1.05, z: pd.z, w: 0.45, h: 2.1, d: 2.0, yaw: 0, kind: 'wall', mat: pd.kind, tag: 'vfx_pad_' + pd.kind });
        }
      }
      const lbl = _makeFloorLabel(pd.label, 1.8, 0.42, '#1e293b', '#f8fafc');
      lbl.position.set(-23.6, 0.02, pd.z);
      parent.add(lbl);
      _room2Pads.push({
        kind: pd.kind,
        point: new T.Vector3(isWater ? -25.4 : px + 0.25, isWater ? 0.1 : 1.2, pd.z),
        normal: new T.Vector3(isWater ? 0 : 1, isWater ? 1 : 0, 0),
      });
    }

    // Central blast pad marker
    const ring = new T.Mesh(
      new T.RingGeometry(2.6, 2.85, 36),
      new T.MeshBasicMaterial({ color: 0xf97316, side: T.DoubleSide })
    );
    ring.rotation.x = -PI / 2;
    ring.position.set(-18.5, 0.016, 0);
    parent.add(ring);

    const cLbl = _makeFloorLabel('ЗОНА ВЗРЫВОВ И VFX', 3.4, 0.55, '#fff7ed', '#c2410c');
    cLbl.position.set(-18.5, 0.02, 3.3);
    parent.add(cLbl);
  }

  // =========================================================================
  // ROOM 3: NPC SPAWN BAY
  // =========================================================================
  function _buildRoom3NpcBay(parent) {
    const sm = _getStudioMats();
    // 4 clean white tactical low cover blocks for testing AI cover/patrol/combat
    const covers = [
      [-17, 14.2, 2.8, 1.15, 0.65],
      [-17, 21.8, 2.8, 1.15, 0.65],
      [-23, 18.0, 0.65, 1.15, 3.2],
      [-13, 18.0, 0.65, 1.05, 2.6],
    ];
    for (const [cx, cz, w, h, d] of covers) {
      const m = new T.Mesh(new T.BoxGeometry(w, h, d), sm.cover);
      m.position.set(cx, h * 0.5, cz);
      m.receiveShadow = true;
      parent.add(m);
      const cap = new T.Mesh(new T.BoxGeometry(w + 0.06, 0.08, d + 0.06), sm.baseboard);
      cap.position.set(cx, h + 0.04, cz);
      parent.add(cap);
      solid(cx, cz, w, d, h, 0, 'cover', 0, 'concrete');
      if (global.BlackRainHitboxes) {
        global.BlackRainHitboxes.addOBB({ x: cx, y: h * 0.5, z: cz, w, h, d, yaw: 0, kind: 'cover', mat: 'concrete', tag: 'lab_npc_cover' });
      }
    }
    const lbl = _makeFloorLabel('ПОЛИГОН СПАВНА НПС', 3.6, 0.55, '#fef2f2', '#991b1b');
    lbl.position.set(-19.5, 0.02, 18.0);
    parent.add(lbl);
  }

  // =========================================================================
  // ROOM 4: CRASH-TEST / DAMAGE CHAMBER
  // =========================================================================
  function _buildRoom4CrashTest(parent) {
    const ring = new T.Mesh(
      new T.RingGeometry(2.2, 2.45, 36),
      new T.MeshBasicMaterial({ color: 0xdc2626, side: T.DoubleSide })
    );
    ring.rotation.x = -PI / 2;
    ring.position.set(18, 0.016, -18);
    parent.add(ring);

    const dirs = [
      ['СПЕРЕДИ', 18, -21.2],
      ['СЗАДИ',   18, -14.8],
      ['СЛЕВА',   14.4, -18],
      ['СПРАВА',  21.6, -18],
    ];
    for (const [txt, x, z] of dirs) {
      const l = _makeFloorLabel(txt, 1.9, 0.44, '#fef2f2', '#991b1b');
      l.position.set(x, 0.02, z);
      parent.add(l);
    }
  }

  // =========================================================================
  // ROOM 5: RP, CAPTIVE, MISSIONS & NPC MOTIVES
  // =========================================================================
  function _buildRoom5Rp(parent) {
    const M = global.BlackRainModels;
    const sm = _getStudioMats();

    // 1. Rest zone (North-East corner: x=23, z=-5.5)
    const restRing = new T.Mesh(new T.RingGeometry(2.5, 2.7, 32), new T.MeshBasicMaterial({ color: 0x10b981, side: T.DoubleSide }));
    restRing.rotation.x = -PI / 2;
    restRing.position.set(23, 0.016, -5.2);
    parent.add(restRing);
    const l1 = _makeFloorLabel('ЗОНА РП-ОТДЫХА', 2.8, 0.48, '#ecfdf5', '#065f46');
    l1.position.set(23, 0.02, -2.0);
    parent.add(l1);

    if (M && typeof partsToGroup === 'function') {
      const tbl = partsToGroup(M.buildTable(), false, true);
      tbl.position.set(23, 0, -5.4);
      parent.add(tbl);
      const ch1 = partsToGroup(M.buildChair(), false, true);
      ch1.position.set(21.7, 0, -5.4); ch1.rotation.y = PI * 0.5;
      parent.add(ch1);
      const ch2 = partsToGroup(M.buildChair(), false, true);
      ch2.position.set(24.3, 0, -5.4); ch2.rotation.y = -PI * 0.5;
      parent.add(ch2);
      const cot = partsToGroup(M.buildCot(), false, true);
      cot.position.set(26.5, 0, -5.8); cot.rotation.y = PI * 0.5;
      parent.add(cot);

      // 2. Interrogation / Captive zone (Center: x=18, z=1.5)
      const capRing = new T.Mesh(new T.RingGeometry(2.1, 2.3, 32), new T.MeshBasicMaterial({ color: 0xf59e0b, side: T.DoubleSide }));
      capRing.rotation.x = -PI / 2;
      capRing.position.set(18, 0.016, 1.5);
      parent.add(capRing);
      const l2 = _makeFloorLabel('ЗОНА ПЛЕНА И ДОПРОСА', 3.4, 0.48, '#fffbeb', '#92400e');
      l2.position.set(18, 0.02, 4.3);
      parent.add(l2);
      const ich = partsToGroup(M.buildChair(), false, true);
      ich.position.set(18, 0, 1.5); ich.rotation.y = -PI * 0.5;
      parent.add(ich);

      // 3. Mission / Intel zone (South-East: x=24.5, z=5.2)
      const misRing = new T.Mesh(new T.RingGeometry(1.9, 2.1, 32), new T.MeshBasicMaterial({ color: 0x3b82f6, side: T.DoubleSide }));
      misRing.rotation.x = -PI / 2;
      misRing.position.set(24.5, 0.016, 5.2);
      parent.add(misRing);
      const l3 = _makeFloorLabel('ТОЧКА МИССИИ / ДАННЫЕ', 3.4, 0.48, '#eff6ff', '#1e40af');
      l3.position.set(24.5, 0.02, 7.6);
      parent.add(l3);
      const mTbl = partsToGroup(M.buildTable(), false, true);
      mTbl.position.set(24.5, 0, 5.2);
      parent.add(mTbl);
      _rpBeaconMesh = partsToGroup(M.buildBeacon(), false, true);
      _rpBeaconMesh.position.set(24.5, 0.78, 5.2);
      _rpBeaconMesh.scale.setScalar(0.45);
      parent.add(_rpBeaconMesh);
    }
  }

  // =========================================================================
  // ROOM 6: ANIMATION INSPECTION STUDIO
  // =========================================================================
  function _buildRoom6AnimStudio(parent) {
    const sm = _getStudioMats();
    // Circular studio turntable platform
    const plat = new T.Mesh(new T.CylinderGeometry(3.2, 3.35, 0.06, 40), sm.turntable);
    plat.position.set(18, 0.03, 18);
    plat.receiveShadow = true;
    parent.add(plat);

    const ring = new T.Mesh(new T.RingGeometry(3.15, 3.3, 40), new T.MeshBasicMaterial({ color: 0x8b5cf6, side: T.DoubleSide }));
    ring.rotation.x = -PI / 2;
    ring.position.set(18, 0.065, 18);
    parent.add(ring);

    // Full-length reference height grid wall flush on East wall (x = 28.98)
    const refWall = new T.Mesh(new T.PlaneGeometry(11.0, 4.0), sm.refGrid);
    refWall.position.set(28.98, 2.0, 18);
    refWall.rotation.y = -PI / 2;
    parent.add(refWall);

    const lbl = _makeFloorLabel('ПОДИУМ ПРОВЕРКИ АНИМАЦИЙ', 3.8, 0.52, '#f5f3ff', '#5b21b6');
    lbl.position.set(18, 0.07, 21.8);
    parent.add(lbl);
  }

  // =========================================================================
  // MAIN WORLD BUILDER
  // =========================================================================
  function buildTestLab(parent) {
    clearTestLab();
    _labGroup = new T.Group();
    parent.add(_labGroup);

    const sm = _getStudioMats();

    // 1. Floor slab (62m x 60m)
    const floor = new T.Mesh(new T.PlaneGeometry(62, 60), sm.floor);
    floor.rotation.x = -PI / 2;
    floor.position.set(0, 0, 0);
    floor.receiveShadow = true;
    _labGroup.add(floor);

    // 2. Ceiling slab (y = 5.2m) — visually distinct warm white with recessed coffers
    const ceil = new T.Mesh(new T.PlaneGeometry(62, 60), sm.ceil);
    ceil.rotation.x = PI / 2;
    ceil.position.set(0, LAB_CEIL_Y, 0);
    _labGroup.add(ceil);

    // Subtle crisp ceiling light strips along Hub & each Room (shared MeshBasicMaterial)
    const stripGeo = new T.PlaneGeometry(0.42, 10.0);
    for (const sx of [-2.4, 2.4]) {
      for (const sz of [-18, 0, 18]) {
        const st = new T.Mesh(stripGeo, sm.ledStrip);
        st.rotation.x = PI / 2;
        st.position.set(sx, LAB_CEIL_Y - 0.02, sz);
        _labGroup.add(st);
      }
    }
    for (const rx of [-18, 18]) {
      for (const rz of [-18, 0, 18]) {
        for (const ox of [-4.5, 4.5]) {
          const st = new T.Mesh(stripGeo, sm.ledStrip);
          st.rotation.x = PI / 2;
          st.position.set(rx + ox, LAB_CEIL_Y - 0.02, rz);
          _labGroup.add(st);
        }
      }
    }

    // 3. Outer perimeter walls
    _addWall(_labGroup, -29.3, 0, LAB_WALL_T, 56.6, LAB_CEIL_Y, 0); // West outer
    _addWall(_labGroup,  29.3, 0, LAB_WALL_T, 56.6, LAB_CEIL_Y, 0); // East outer
    _addWall(_labGroup, 0, -27.3, 59.2, LAB_WALL_T, LAB_CEIL_Y, 0); // North outer
    _addWall(_labGroup, 0,  27.3, 59.2, LAB_WALL_T, LAB_CEIL_Y, 0); // South outer

    // 4. Hub-to-West-Wing wall (x = -7) with 3 wide doorways at z = -18, 0, +18
    _addWallWithDoor(_labGroup, -7, -27, -9,  -18, LAB_ROOMS[1],  1);
    _addWallWithDoor(_labGroup, -7, -9,   9,    0, LAB_ROOMS[2],  1);
    _addWallWithDoor(_labGroup, -7,  9,  27,   18, LAB_ROOMS[3],  1);

    // 5. Hub-to-East-Wing wall (x = +7) with 3 wide doorways at z = -18, 0, +18
    _addWallWithDoor(_labGroup,  7, -27, -9,  -18, LAB_ROOMS[4], -1);
    _addWallWithDoor(_labGroup,  7, -9,   9,    0, LAB_ROOMS[5], -1);
    _addWallWithDoor(_labGroup,  7,  9,  27,   18, LAB_ROOMS[6], -1);

    // 6. Partition walls separating rooms along Z = -9 and Z = +9 in West & East wings
    _addWall(_labGroup, -18, -9, 22, LAB_WALL_T, LAB_CEIL_Y, 0);
    _addWall(_labGroup, -18,  9, 22, LAB_WALL_T, LAB_CEIL_Y, 0);
    _addWall(_labGroup,  18, -9, 22, LAB_WALL_T, LAB_CEIL_Y, 0);
    _addWall(_labGroup,  18,  9, 22, LAB_WALL_T, LAB_CEIL_Y, 0);

    // 7. Hub Center Directory Sign & Floor Compass
    const hubSign = _makeSignMesh('ТЕСТ-ПОЛИГОН · 6 КОМНАТ', '01 ОБЪЕКТЫ · 02 ЭФФЕКТЫ · 03 НПС · 04 УРОН · 05 РП · 06 АНИМАЦИИ', '#3b82f6', 7.2, 1.35);
    hubSign.position.set(0, 3.85, -26.85);
    _labGroup.add(hubSign);

    const hubFloor = _makeFloorLabel('ЦЕНТРАЛЬНЫЙ ХАБ', 3.6, 0.62, '#eff6ff', '#1e3a8a');
    hubFloor.position.set(0, 0.018, -2.5);
    _labGroup.add(hubFloor);

    // 8. Build all 6 functional rooms
    _buildRoom1Objects(_labGroup);
    _buildRoom2Effects(_labGroup);
    _buildRoom3NpcBay(_labGroup);
    _buildRoom4CrashTest(_labGroup);
    _buildRoom5Rp(_labGroup);
    _buildRoom6AnimStudio(_labGroup);

    // Reset runtime switches
    global._labGodMode = false;
    global._labRainOn = false;
    global._labTimeScale = 1.0;
    global._labPaused = false;
    global._labFaceOverride = null;
    _animMode = 'none';
    _camMode = 'normal';
    _bleedLoopOn = false;
    _rpMission = null;
    _rpSelectedNpc = null;
    _hitboxOverlayOn = false;
    _skelDebugOn = false;

    _needsInitUi = true;
    _ensureLabUi();
    _detectRoomAndSyncUi(true);
  }

  function clearTestLab() {
    if (_labGroup && _labGroup.parent) _labGroup.parent.remove(_labGroup);
    _labGroup = null;
    _room1Group = null;
    _hitboxOverlayGroup = null;
    _room2FireEmitter = null;
    _room2SmokeEmitter = null;
    _room2Pads = [];
    if (_skelDebugLine && _skelDebugLine.parent) _skelDebugLine.parent.remove(_skelDebugLine);
    _skelDebugLine = null;
    _skelDebugOn = false;
    global._labGodMode = false;
    global._labRainOn = false;
    global._labTimeScale = 1.0;
    global._labPaused = false;
    global._labFaceOverride = null;
    _animMode = 'none';
    _camMode = 'normal';
    _hideLabUi();
  }

  // =========================================================================
  // TELEPORT & ROOM DETECTION
  // =========================================================================
  function teleportToRoom(roomId) {
    const r = LAB_ROOMS.find(x => x.id === roomId) || LAB_ROOMS[0];
    if (!p) return;
    if (p.out) {
      if (typeof awake === 'function') awake();
      p.out = 0; p.captive = null; p.lostGun = null;
      if (player && player.rag) player.rag = null;
      if (typeof recoverBody === 'function') recoverBody();
    }
    p.x = r.spawn[0];
    p.y = r.spawn[1];
    p.z = r.spawn[2];
    p.vx = 0; p.vz = 0;
    p.yaw = r.yaw;
    p.facing = r.yaw;
    p.pitch = 0;
    p.under = 0;
    if (r.id !== 'room6') {
      _animMode = 'none';
      _camMode = 'normal';
      global._labPaused = false;
      global._labTimeScale = 1.0;
      global._labFaceOverride = null;
    }
    _detectRoomAndSyncUi(true);
    if (typeof say === 'function') say('Переход: ' + r.name, 2.2);
  }

  function _getRoomAt(x, z) {
    for (let i = 1; i < LAB_ROOMS.length; i++) {
      const r = LAB_ROOMS[i];
      if (x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1) return r;
    }
    return LAB_ROOMS[0];
  }

  // =========================================================================
  // ROOM 2 ACTIONS: VFX & EFFECTS
  // =========================================================================
  function triggerMaterialImpact(kind) {
    const pad = _room2Pads.find(x => x.kind === kind) || _room2Pads[0];
    if (!pad) return;
    for (let k = 0; k < 3; k++) {
      const pt = pad.point.clone().add(new T.Vector3(0, (k - 1) * 0.22, (k - 1) * 0.18));
      if (typeof spawnMaterialImpact === 'function') {
        spawnMaterialImpact(pt, pad.normal, kind, 0, false, kind === 'water');
      }
    }
    if (typeof sound === 'function') sound(kind === 'water' ? 'splash1' : 'hit0', 0.65, pad.point, 1.0);
    if (typeof say === 'function') say('Эффект попадания: ' + kind.toUpperCase(), 1.8);
  }

  function triggerLabExplosion(isArtillery) {
    const cx = -18.5, cz = 0;
    const pos = new T.Vector3(cx, 0.35, cz);
    if (typeof shockWave === 'function') shockWave(pos);
    if (typeof fragments === 'function') fragments(pos);
    if (global._cinemaVfx && typeof global._cinemaVfx.spawnArtilleryBlast === 'function') {
      global._cinemaVfx.spawnArtilleryBlast(pos, isArtillery ? 6.5 : 4.2);
    }
    if (isArtillery && typeof mkAddCrater === 'function') {
      try { mkAddCrater(cx + (Math.random() - 0.5) * 2.5, cz + (Math.random() - 0.5) * 2.5); } catch (e) {}
    }
    if (typeof sound === 'function') sound('blast', isArtillery ? 0.95 : 0.72, pos, isArtillery ? 0.82 : 1.0);
    if (p) p.kick = Math.max(p.kick || 0, isArtillery ? 0.9 : 0.5);
    if (typeof say === 'function') say(isArtillery ? 'Артудар + осколки + воронка' : 'Взрыв гранаты + ударная волна', 2.0);
  }

  function triggerMuzzleTracerCasing() {
    const orig = new T.Vector3(-14.5, 1.45, 0);
    const dest = new T.Vector3(-25.8, 1.25, -1.2);
    if (typeof spark === 'function') spark(orig, dest, false);
    if (typeof spawnMaterialImpact === 'function') spawnMaterialImpact(dest, new T.Vector3(1, 0, 0), 'concrete', 0, false, false);
    if (global._cinemaVfx && global._cinemaVfx.lights) {
      global._cinemaVfx.lights.trigger(orig.x, orig.y, orig.z, 0xffd27a, 9, 10, 0.08);
    }
    if (typeof commitPersistentCasing === 'function') {
      commitPersistentCasing(new T.Vector3(-14.3, 0.04, 0.35 + (Math.random() - 0.5) * 0.4), new T.Quaternion(), 0);
    }
    if (typeof sound === 'function') sound('bolt', 0.7, orig, 1.0);
    if (typeof say === 'function') say('Вспышка выстрела + трассер + гильза', 1.8);
  }

  function triggerBloodVfx(mode) {
    const cx = -18.5, cz = 0;
    if (mode === 'spray') {
      if (typeof spawnBloodSpray === 'function') {
        spawnBloodSpray(new T.Vector3(cx, 1.2, cz), new T.Vector3(1, 0.25, 0), 1.0, 0);
      } else if (typeof spawnMaterialImpact === 'function') {
        spawnMaterialImpact(new T.Vector3(cx, 1.2, cz), new T.Vector3(1, 0, 0), 'flesh', 0, false, true);
      }
      if (typeof sound === 'function') sound('wet0', 0.55, null, 1.0);
      if (typeof say === 'function') say('Брызги крови', 1.8);
    } else if (mode === 'pool') {
      if (typeof addPersistentBlood === 'function') {
        addPersistentBlood(cx + (Math.random() - 0.5) * 2.0, 0.015, cz + (Math.random() - 0.5) * 2.0, 0.75, 0);
      }
      if (typeof addBloodSmear === 'function') {
        addBloodSmear(cx + 0.6, 0.016, cz, 0.4, 0.3, 0.7, 0.9, 0);
      }
      if (typeof say === 'function') say('Лужа и след крови на полу', 1.8);
    } else if (mode === 'bandage') {
      if (p) {
        p.blood = Math.min(1, (p.blood || 0) + 0.45);
        p.bandage = Math.max(p.bandage || 0, 5);
        if (typeof applyBandageToZone === 'function') {
          try { applyBandageToZone(p, player, 'chest'); } catch (e) {}
        }
        if (typeof suitCondition === 'function') suitCondition(p, player);
      }
      if (typeof say === 'function') say('Потёки крови и визуал бинта на модели', 2.0);
    }
  }

  function clearRoom2Effects() {
    if (typeof clearPersistentImpacts === 'function') clearPersistentImpacts();
    if (typeof clearBloodState === 'function') clearBloodState();
    if (typeof clearTissueFrags === 'function') clearTissueFrags();
    _room2FireEmitter = null;
    _room2SmokeEmitter = null;
    global._labRainOn = false;
    if (typeof say === 'function') say('Все эффекты очищены', 1.8);
  }

  // =========================================================================
  // ROOM 3 ACTIONS: NPC SPAWNING & AI CONTROL
  // =========================================================================
  function spawnLabNpcs(type, count) {
    const t = type || _npcType;
    const n = (t === 'patrol_squad') ? (1 + Math.floor(Math.random() * 4)) : (count || _npcCount || 1);
    let spawned = 0;

    for (let i = 0; i < n; i++) {
      const sx = -20.5 + ((i % 3) - 1) * 2.4;
      const sz = 15.5 + Math.floor(i / 3) * 2.8 + (Math.random() - 0.5) * 0.6;
      if (t === 'ally') {
        if (typeof summonClone === 'function') {
          const before = (typeof clones !== 'undefined') ? clones.length : 0;
          summonClone();
          if (typeof clones !== 'undefined' && clones.length > before) {
            const c = clones[clones.length - 1];
            c.x = sx; c.z = sz; c.y = 0;
            if (c.model && c.model.root) c.model.root.position.set(sx, 0, sz);
            spawned++;
          }
        }
        continue;
      }
      const kind = (t === 'wounded' || t === 'patrol_squad') ? 'soldier' : t;
      const a = typeof spawn === 'function' ? spawn(kind, sx, sz, 0, {
        yaw: PI * 0.5,
        _labRoom: 'room3',
        _labAiMode: _npcAiMode,
        alert: _npcAiMode === 'aggressive' ? 60 : 0,
      }) : null;
      if (a) {
        if (a.model && a.model.root) a.model.root.position.set(a.x, a.y || 0, a.z);
        if (t === 'patrol_squad') {
          a.patrolSquad = true;
          a.patrolSlot = i;
          a._labAiMode = _npcAiMode === 'stand' ? 'patrol' : _npcAiMode;
        }
        if (t === 'wounded') {
          a.hp = 35;
          a._minHp = 35;
          a.stance = 2;
          a.bleed = 0.2;
          a.injury = [0.2, 0.5, 0.6, 0.4, 0.9];
        }
        spawned++;
      }
    }
    if (typeof say === 'function') say('Заспавнено НПС: ' + spawned + ' (' + t + ')', 2.0);
    _renderLabPanelBody();
  }

  function setRoom3AiMode(mode) {
    _npcAiMode = mode;
    if (typeof enemy !== 'undefined') {
      for (const a of enemy) {
        if (a._labRoom === 'room3' && !a.dead && a.hp > 0) {
          a._labAiMode = mode;
          a.alert = mode === 'aggressive' ? 60 : 0;
          a.see = mode === 'aggressive';
          if (mode === 'stand' || mode === 'frozen' || mode === 'peaceful') {
            a.striding = 0;
            a.path = [];
          }
        }
      }
    }
    if (typeof say === 'function') say('Режим ИИ НПС: ' + mode.toUpperCase(), 1.8);
    _renderLabPanelBody();
  }

  function healAllLabNpcs() {
    if (typeof enemy !== 'undefined') {
      for (const a of enemy) {
        if (!a.dead) {
          a.hp = a.kind === 'commander' ? 145 : 85;
          a._minHp = a.hp;
          a.bleed = 0;
          a.injury = [0, 0, 0, 0, 0];
          a.stance = 0;
        }
      }
    }
    if (typeof say === 'function') say('Все живые НПС вылечены', 1.8);
  }

  function clearLabNpcs(roomFilter) {
    if (typeof enemy !== 'undefined') {
      for (let i = enemy.length - 1; i >= 0; i--) {
        const a = enemy[i];
        if (roomFilter && a._labRoom !== roomFilter) continue;
        if (a.model?.root) detachObj(a.model.root);
        if (a.model?._glintMesh) detachObj(a.model._glintMesh);
        if (a.model?._sniperLaser) detachObj(a.model._sniperLaser);
        enemy.splice(i, 1);
      }
    }
    if (!roomFilter && typeof clearClones === 'function') clearClones();
    if (!roomFilter || roomFilter === 'room5') _rpSelectedNpc = null;
    if (typeof say === 'function') say('НПС убраны', 1.8);
    _renderLabPanelBody();
  }

  // =========================================================================
  // ROOM 4 ACTIONS: CRASH-TEST / DAMAGE / DISMEMBERMENT / RAGDOLL
  // =========================================================================
  const CRASH_ZONES = {
    head:  { label: 'Голова',  region: 0, mark: { x: 0, y: 1.62, z: 0.08, face: true, part: 'head' } },
    chest: { label: 'Грудь',   region: 1, mark: { x: 0.05, y: 1.32, z: 0.12, part: 'chest' } },
    back:  { label: 'Спина',   region: 1, mark: { x: -0.04, y: 1.30, z: -0.12, part: 'back' } },
    larm:  { label: 'Л. рука', region: 3, mark: { x: -0.26, y: 1.24, z: 0.04, part: 'larm' } },
    rarm:  { label: 'П. рука', region: 3, mark: { x: 0.26, y: 1.24, z: 0.04, part: 'rarm' } },
    lleg:  { label: 'Л. нога', region: 4, mark: { x: -0.11, y: 0.62, z: 0.06, part: 'lleg' } },
    rleg:  { label: 'П. нога', region: 4, mark: { x: 0.11, y: 0.62, z: 0.06, part: 'rleg' } },
  };

  function crashSmallWound() {
    if (!p) return;
    const prevGod = global._labGodMode;
    global._labGodMode = false;
    p.guard = 0;
    const z = CRASH_ZONES[_crashZone] || CRASH_ZONES.chest;
    if (typeof hit === 'function') {
      hit(p, z.region, 20, true, false, { ...z.mark });
    }
    global._labGodMode = prevGod;
    if (typeof say === 'function') say('Малая рана: ' + z.label, 2.0);
  }

  function crashDismember(bitMask, label) {
    if (!p) return;
    if (typeof prefs !== 'undefined' && prefs.dismember === false) { if (typeof say === 'function') say('Расчленёнка выключена в настройках', 2.2); return; }
    p.guard = 0;
    p.loss = (p.loss || 0) | bitMask;
    if (typeof applyLoss === 'function') applyLoss(player, p.loss);
    if (typeof addBleed === 'function') addBleed(p, 0, 1.4);
    if (bitMask === 1 && typeof knockOut === 'function') {
      // Vital head loss triggers exact «СРАСТИСЬ» rule
      p.hp = 0;
      knockOut();
    } else if (typeof goneLegs === 'function' && goneLegs(p)) {
      p.stance = 2;
    }
    if (typeof say === 'function') say('Отрыв / травма: ' + label, 2.2);
  }

  function crashDirectionalBlast(dirKey) {
    if (!p) return;
    const prevGod = global._labGodMode;
    global._labGodMode = false;
    p.guard = 0;
    const dist = 3.2;
    const dirs = {
      front: [0, -dist],
      back:  [0,  dist],
      left:  [-dist, 0],
      right: [ dist, 0],
    };
    const [dx, dz] = dirs[dirKey] || dirs.front;
    const bx = p.x + dx, bz = p.z + dz;
    const origin = new T.Vector3(bx, 0.45, bz);
    if (typeof shockWave === 'function') shockWave(origin);
    if (typeof fragments === 'function') fragments(origin);
    if (global._cinemaVfx && typeof global._cinemaVfx.spawnArtilleryBlast === 'function') {
      global._cinemaVfx.spawnArtilleryBlast(origin, 4.6);
    }
    if (typeof sound === 'function') sound('blast', 0.85, origin, 0.95);
    if (typeof knockOut === 'function' && !p.out) {
      p.hp = Math.max(40, p.hp - 35);
      knockOut();
    }
    if (typeof blastImpulse === 'function') {
      blastImpulse(player, origin, 14, 0);
    }
    global._labGodMode = prevGod;
    if (typeof say === 'function') say('Взрыв + осколки + рэгдолл (' + dirKey + ')', 2.2);
  }

  function crashRagdollKnockdown() {
    if (!p) return;
    p.guard = 0;
    if (!p.out && typeof knockOut === 'function') {
      knockOut();
    }
    const pushOrigin = new T.Vector3(p.x - Math.sin(p.yaw) * 1.5, 1.0, p.z + Math.cos(p.yaw) * 1.5);
    if (typeof blastImpulse === 'function') blastImpulse(player, pushOrigin, 8.5, 0);
    if (typeof say === 'function') say('Физический рэгдолл (падение от импульса)', 2.0);
  }

  function crashFullRestore() {
    if (!p) return;
    _bleedLoopOn = false;
    p.loss = 0;
    p.hp = p.maxHp || 250;
    p.bleed = 0; p.bleedMinor = 0; p.bleedSerious = 0;
    p.injury = [0, 0, 0, 0, 0];
    p.holes = [];
    p.bandagedZones = [];
    p.blood = 0; p.dirt = 0; p.pain = 0; p.fear = 0; p.panic = 0; p.stress = 0; p.cold = 0;
    p.stamina = 100;
    p.bandage = 10;
    p.shots = 0;
    if (typeof releaseWounds === 'function') releaseWounds(player);
    if (typeof applyLoss === 'function') applyLoss(player, 0);
    if (p.out) {
      if (typeof awake === 'function') awake();
      p.out = 0; p.captive = null; p.lostGun = null;
      if (player && player.rag) player.rag = null;
    }
    if (typeof recoverBody === 'function') recoverBody();
    p.out = 0; p.lostGun = null; p.hands = false;
    p.stance = 0;
    if (typeof suitCondition === 'function') suitCondition(p, player);
    if (typeof say === 'function') say('Полное восстановление тела и конечностей', 2.0);
    _renderLabPanelBody();
  }

  // =========================================================================
  // ROOM 5 ACTIONS: RP, CAPTIVE, MISSIONS, REST & NPC MOTIVES / GOALS
  // =========================================================================
  const RP_MOTIVES = ['Страх', 'Долг', 'Выживание', 'Месть', 'Приказ', 'Усталость'];
  const RP_DIALOGUES = {
    'Страх':     ['Пожалуйста, не стреляй! Я всё расскажу!', 'Я просто хочу уйти отсюда живым…', 'У них склад на севере, клянусь, я ничего не скрываю!'],
    'Долг':      ['Я солдат, а не предатель. Вы ничего не добьётесь.', 'Мой отряд держит периметр, я не сдам своих.', 'Если отпустишь — вернусь к своим, как положено.'],
    'Выживание': ['Давай договоримся: я отдаю частоты, ты меня не трогаешь.', 'Мне плевать на их приказы, лишь бы пережить эту ночь.', 'Вода и бинты важнее любой войны.'],
    'Месть':     ['Ты пожалеешь, что взял меня в плен…', 'Развяжи меня — поговорим на равных!', 'За моих ребят ты ответишь.'],
    'Приказ':    ['Приказ есть приказ: держать сектор 07 любой ценой.', 'Командир обещал подкрепление через десять минут.', 'Без разрешения штаба я никуда не уйду.'],
    'Усталость': ['Я двое суток не спал… просто дай посидеть.', 'Сил больше нет воевать. Хоть бы передышку…', 'Ноги не держат. Можешь даже не связывать.'],
  };

  function _computeGoalFromPsychology(a) {
    if (!a || !a._rp) return 'Охранять';
    const rp = a._rp;
    if (rp.captive === 'bound') return 'В плену (связан)';
    if (rp.captive === 'escort') return 'В плену (следует за игроком)';
    if (rp.captive === 'sit') return 'В плену (сидит / ждёт)';
    if (rp.resting) return 'Отдохнуть';
    if (rp.fear >= 75 || rp.morale <= 20) return rp.motive === 'Выживание' ? 'Сбежать' : 'Сдаться';
    if (rp.motive === 'Страх') return rp.fear > 45 ? 'Сбежать' : 'Укрыться';
    if (rp.motive === 'Усталость') return 'Отдохнуть';
    if (rp.motive === 'Месть') return rp.morale > 30 ? 'Атаковать' : 'Укрыться';
    if (rp.motive === 'Долг') return rp.trust >= 65 ? 'Помочь союзнику' : 'Охранять';
    if (rp.motive === 'Приказ') return rp.morale > 50 ? 'Охранять' : 'Укрыться';
    return rp.trust >= 60 ? 'Помочь союзнику' : 'Укрыться';
  }

  function _applyPsychologyBehavior(a) {
    if (!a || !a._rp || a.dead || a.hp <= 0) return;
    const rp = a._rp;
    rp.goal = _computeGoalFromPsychology(a);

    if (rp.captive === 'bound') {
      a._labAiMode = 'rp_captive';
      a.alert = 0; a.see = false; a.striding = 0;
      if (typeof setRpAnim === 'function') setRpAnim('panic_surrender', a);
    } else if (rp.captive === 'sit') {
      a._labAiMode = 'rp_captive';
      a.alert = 0; a.see = false; a.striding = 0;
      if (typeof setRpAnim === 'function') setRpAnim('chair_relaxed', a);
    } else if (rp.captive === 'escort') {
      a._labAiMode = 'rp_escort';
      a.alert = 0; a.see = false;
      if (typeof clearRpAnim === 'function') clearRpAnim(a);
    } else if (rp.goal === 'Отдохнуть') {
      a._labAiMode = 'rp_rest';
      a.alert = 0; a.see = false; a.striding = 0;
      if (typeof setRpAnim === 'function') setRpAnim('lotus_calm', a);
    } else if (rp.goal === 'Сдаться') {
      a._labAiMode = 'rp_captive';
      a.alert = 0; a.see = false; a.striding = 0;
      if (typeof setRpAnim === 'function') setRpAnim('panic_surrender', a);
    } else if (rp.goal === 'Сбежать') {
      a._labAiMode = 'rp_flee';
      a.alert = 0; a.see = false;
      if (typeof clearRpAnim === 'function') clearRpAnim(a);
    } else if (rp.goal === 'Атаковать') {
      a._labAiMode = 'aggressive';
      a.alert = 60;
      if (typeof clearRpAnim === 'function') clearRpAnim(a);
    } else {
      a._labAiMode = 'peaceful';
      a.alert = 0; a.see = false;
      if (typeof clearRpAnim === 'function') clearRpAnim(a);
    }
  }

  function spawnRpNpc(preset) {
    const idx = (typeof enemy !== 'undefined' ? enemy.filter(e => e._labRoom === 'room5' && !e.dead).length : 0);
    const sx = preset?.x ?? (18 + (idx % 3 - 1) * 2.1);
    const sz = preset?.z ?? (1.5 + Math.floor(idx / 3) * 2.0);
    const a = typeof spawn === 'function' ? spawn(preset?.kind || 'soldier', sx, sz, 0, {
      yaw: -PI * 0.5,
      _labRoom: 'room5',
      _labAiMode: 'peaceful',
      alert: 0,
    }) : null;
    if (!a) return null;
    const names = ['Сержант Волков', 'Рядовой Орлов', 'Разведчик Крот', 'Капитан Соколов'];
    a._rp = {
      name: preset?.name || names[idx % names.length],
      motive: preset?.motive || RP_MOTIVES[idx % RP_MOTIVES.length],
      morale: preset?.morale ?? 62,
      fear: preset?.fear ?? 28,
      trust: preset?.trust ?? 40,
      captive: preset?.captive || null,
      resting: false,
      line: 'Готов к взаимодействию. Проверьте мотив и цель.',
      goal: 'Охранять',
    };
    _applyPsychologyBehavior(a);
    _rpSelectedNpc = a;
    _updateRpHud();
    if (typeof say === 'function') say('РП-НПС: ' + a._rp.name + ' (' + a._rp.motive + ')', 2.0);
    return a;
  }

  function _getActiveRpNpc() {
    if (_rpSelectedNpc && !_rpSelectedNpc.dead && _rpSelectedNpc.hp > 0) return _rpSelectedNpc;
    if (typeof enemy !== 'undefined') {
      const found = enemy.find(e => e._labRoom === 'room5' && !e.dead && e.hp > 0);
      if (found) { _rpSelectedNpc = found; return found; }
    }
    return spawnRpNpc();
  }

  function rpCaptiveAction(action) {
    const a = _getActiveRpNpc();
    if (!a || !a._rp) return;
    const rp = a._rp;
    rp.resting = false;
    if (action === 'capture') {
      rp.captive = 'bound';
      rp.fear = Math.min(100, rp.fear + 25);
      rp.morale = Math.max(0, rp.morale - 25);
      rp.line = 'Руки вверх! Я сдаюсь, не стреляй!';
    } else if (action === 'escort') {
      rp.captive = 'escort';
      rp.line = 'Иду за тобой, только без резких движений…';
    } else if (action === 'sit') {
      rp.captive = 'sit';
      rp.line = 'Сажусь и жду на месте.';
    } else if (action === 'interrogate') {
      rp.fear = Math.min(100, rp.fear + 12);
      const pool = RP_DIALOGUES[rp.motive] || RP_DIALOGUES['Страх'];
      rp.line = pool[Math.floor(Math.random() * pool.length)];
      if (_rpMission && _rpMission.id === 'negotiate' && !rp.captive) {
        rp.trust = Math.min(100, rp.trust + 25);
        rp.fear = Math.max(0, rp.fear - 15);
        if (rp.trust >= 70) {
          _rpMission.done = true;
          rp.line = 'Хорошо, мы договорились. Оружие опускаю.';
          if (typeof say === 'function') say('Миссия «Переговоры» выполнена!', 3.2);
        }
      }
    } else if (action === 'release') {
      rp.captive = null;
      rp.trust = Math.min(100, rp.trust + 18);
      rp.line = rp.motive === 'Месть' ? 'Зря ты меня отпустил!' : rp.motive === 'Страх' ? 'Спасибо! Ухожу!' : 'Свободен… я это запомню.';
    }
    _applyPsychologyBehavior(a);
    _updateRpHud();
  }

  function rpSetMotive(motive) {
    const a = _getActiveRpNpc();
    if (!a || !a._rp) return;
    a._rp.motive = motive;
    a._rp.resting = (motive === 'Усталость');
    a._rp.line = 'Мотив изменён на «' + motive + '».';
    _applyPsychologyBehavior(a);
    _updateRpHud();
  }

  function rpShiftMorale(delta) {
    const a = _getActiveRpNpc();
    if (!a || !a._rp) return;
    a._rp.morale = Math.max(0, Math.min(100, a._rp.morale + delta));
    a._rp.fear = Math.max(0, Math.min(100, a._rp.fear - delta * 0.7));
    a._rp.line = delta > 0 ? 'Боевой дух вырос!' : 'Боевой дух падает…';
    _applyPsychologyBehavior(a);
    _updateRpHud();
  }

  function rpStartMission(id) {
    clearLabNpcs('room5');
    if (id === 'rescue') {
      const cap = spawnRpNpc({ name: 'Пленный разведчик', motive: 'Страх', fear: 70, trust: 75, captive: 'bound', x: 18, z: 1.5 });
      _rpMission = { id: 'rescue', title: 'Спасти пленного', desc: 'Нажмите «Вести за собой» и доведите пленного в зелёную Зону отдыха.', targetNpc: cap, done: false };
    } else if (id === 'intel') {
      _rpMission = { id: 'intel', title: 'Доставить данные', desc: 'Подойдите к синему маяку на столе (x=24.5, z=5.2), затем вернитесь к двери в Хаб (x=9).', intelPicked: false, done: false };
    } else if (id === 'clear') {
      spawnRpNpc({ name: 'Охранник Альфа', motive: 'Месть', morale: 85, fear: 10, x: 23.5, z: 4.5 });
      spawnRpNpc({ name: 'Охранник Бета', motive: 'Месть', morale: 85, fear: 10, x: 25.0, z: 6.2 });
      _rpMission = { id: 'clear', title: 'Зачистить точку', desc: 'Нейтрализуйте обоих враждебных охранников в зоне миссии.', done: false };
    } else if (id === 'negotiate') {
      const cmd = spawnRpNpc({ kind: 'commander', name: 'Командир переговоров', motive: 'Долг', morale: 75, fear: 20, trust: 35, x: 20.5, z: 0 });
      _rpMission = { id: 'negotiate', title: 'Переговоры', desc: 'Проведите «Допрос» / диалог 2 раза, чтобы поднять доверие командира до 70%.', targetNpc: cmd, done: false };
    }
    _updateRpHud();
    if (typeof say === 'function') say('РП-миссия: ' + _rpMission.title, 2.8);
  }

  function rpRestAction(who) {
    if (who === 'player') {
      const poses = ['chair_relaxed', 'lotus_calm', 'lie_back_flat', 'clear'];
      const pose = poses[_rpRestIdx % poses.length];
      _rpRestIdx++;
      if (pose === 'clear') {
        if (typeof clearRpAnim === 'function') clearRpAnim(p);
        if (typeof say === 'function') say('Игрок встал', 1.6);
      } else {
        if (typeof setRpAnim === 'function') setRpAnim(pose, p);
        if (p) { p.stamina = 100; p.hp = Math.min(p.maxHp || 250, p.hp + 45); p.stress = Math.max(0, p.stress - 25); }
        if (typeof say === 'function') say('РП-отдых игрока: ' + pose + ' (+HP / силы)', 2.0);
      }
    } else {
      const a = _getActiveRpNpc();
      if (a && a._rp) {
        a._rp.captive = null;
        a._rp.resting = !a._rp.resting;
        a._rp.line = a._rp.resting ? 'Перевожу дух и отдыхаю…' : 'Снова на ногах.';
        _applyPsychologyBehavior(a);
        _updateRpHud();
      }
    }
  }

  // =========================================================================
  // ROOM 6 ACTIONS: ANIMATION & FACIAL STUDIO
  // =========================================================================
  async function labSwitchHeroModel(modelName) {
    if (typeof prefs === 'undefined') return;
    prefs.ethanModel = modelName;
    if (typeof preferences === 'function') preferences();
    if (typeof rebuildHeroModel === 'function') {
      await rebuildHeroModel();
      if (typeof renderer !== 'undefined' && renderer && city && camera) {
        try { renderer.compile(city, camera); } catch (e) {}
      }
    }
    _renderLabPanelBody();
    if (typeof say === 'function') say('Модель: ' + (modelName === 'ishimura' ? 'Итан Ишимура' : 'Классический Итан'), 2.0);
  }

  // v0.41 Room 6 Reload Preview (De Lisle, Kar98k, MP40 empty/tactical, MG 42 standing/prone)
  let _reloadPreviewMode = 'none';
  let _reloadPreviewTimer = 0;
  let _origHeroGunType = 'delisle';

  function _swapHeroPreviewGun(wType, deployedBipod) {
    if (typeof player === 'undefined' || !player || !player.gun || typeof WW2Weapons === 'undefined') return;
    const curType = player.gun.userData?.weaponType;
    if (curType === wType && !!player.gun.userData?._bipod === !!deployedBipod) return;
    const parent = player.gun.parent;
    if (!parent) return;
    const oldPos = player.gun.position.clone(), oldQuat = player.gun.quaternion.clone();
    parent.remove(player.gun);
    const ng = WW2Weapons.buildWeapon(wType, { isHero: true, deployedBipod: !!deployedBipod });
    ng.userData._bipod = !!deployedBipod;
    ng.position.copy(oldPos); ng.quaternion.copy(oldQuat);
    parent.add(ng);
    player.gun = ng;
  }

  function setLabReloadPreview(mode) {
    _reloadPreviewMode = mode || 'none';
    _reloadPreviewTimer = 0;
    if (typeof p === 'undefined' || !p || typeof WW2Weapons === 'undefined') return;
    if (_reloadPreviewMode === 'none') {
      p._labReloadPreview = null;
      p.rActive = false; p.rBlend = 0; p.reload = 0; p.round = 1;
      _swapHeroPreviewGun(_origHeroGunType || 'delisle', false);
      _renderLabPanelBody();
      return;
    }
    const cfgMap = {
      delisle:     { wType: 'delisle', partial: false, stance: 0, bipod: false, label: 'Перезарядка: De Lisle (1 патр.)' },
      kar98k:      { wType: 'kar98k',  partial: false, stance: 0, bipod: false, label: 'Перезарядка: Kar98k (1 патр.)' },
      mp40:        { wType: 'mp40',    partial: false, stance: 0, bipod: false, label: 'Перезарядка: MP40 (полная)' },
      mp40_tac:    { wType: 'mp40',    partial: true,  stance: 0, bipod: false, label: 'Перезарядка: MP40 (тактич.)' },
      mg42:        { wType: 'mg42',    partial: false, stance: 0, bipod: false, label: 'Перезарядка: MG 42 (стоя)' },
      mg42_prone:  { wType: 'mg42',    partial: false, stance: 2, bipod: true,  label: 'Перезарядка: MG 42 (лёжа/сошки)' },
      delisle_crouch: { wType: 'delisle', partial: false, stance: 1, bipod: false, label: 'Перезарядка: De Lisle (присед)' },
      delisle_prone:  { wType: 'delisle', partial: false, stance: 2, bipod: false, label: 'Перезарядка: De Lisle (лёжа)' }
    };
    const cfg = cfgMap[_reloadPreviewMode];
    if (!cfg) return;
    if (typeof setIdlePreview === 'function') setIdlePreview('auto'); if (typeof setLocoPreview === 'function') setLocoPreview('auto');
    _animMode = 'none';
    p.hands = false; p.aim = false; p.lostGun = null; p.running = false; p.striding = 0;
    p.stance = cfg.stance;
    _swapHeroPreviewGun(cfg.wType, cfg.bipod);
    const spec = WW2Weapons.SPECS[cfg.wType];
    p.weaponType = cfg.wType;
    p.magMax = spec.magMax;
    p.mag = cfg.partial ? Math.max(1, Math.floor(spec.magMax * 0.5)) : 0;
    p.rActive = false;
    p._labReloadPreview = cfg;
    WW2Weapons.startNpcReload(p, cfg.partial);
    if (typeof say === 'function') say(cfg.label, 2.2);
    _renderLabPanelBody();
  }
  global.setLabReloadPreview = setLabReloadPreview;

  function setLabAnimMode(mode) {
    _animMode = mode;
    _animTimer = 0;
    if (!p) return;
    if (mode === 'none') {
      if (typeof clearRpAnim === 'function') clearRpAnim(p);
      p.stance = 0; p.aim = false; p.striding = 0; p.v = 0; p.running = false; p.reload = 0; p.swing = 0;
      global._labPaused = false;
      global._labTimeScale = 1.0;
    } else {
      // Snap player onto studio turntable when testing in Room 6
      if (_currentRoomId === 'room6') {
        p.x = 18; p.z = 18; p.y = 0;
        p.vx = 0; p.vz = 0;
      }
      if (typeof clearRpAnim === 'function') clearRpAnim(p);
      if (mode === 'reload' && typeof reload === 'function') { p.round = 0; reload(); }
      if (mode === 'bandage' && typeof startHealAnim === 'function') { try { startHealAnim(p, 'bandage'); } catch (e) {} }
      if (mode === 'fall_rise' && typeof knockOut === 'function') { knockOut(); }
    }
    _renderLabPanelBody();
  }

  function setLabFaceMode(mode) {
    global._labFaceOverride = mode === 'auto' ? null : mode;
    if (p && mode === 'talk') { p._vocalSpeakUntil = (typeof now !== 'undefined' ? now : 0) + 5.0; p._vocalKind = 'talk'; }
    _renderLabPanelBody();
  }

  function toggleSkeletonDebug() {
    _skelDebugOn = !_skelDebugOn;
    if (!_skelDebugOn && _skelDebugLine && _skelDebugLine.parent) {
      _skelDebugLine.parent.remove(_skelDebugLine);
      _skelDebugLine = null;
    }
    _renderLabPanelBody();
  }

  function _updateSkeletonDebug() {
    if (!_skelDebugOn || !player || !player.r || !city) return;
    const pairs = [
      [0,1],[1,2],[2,3],[3,4], // spine -> head
      [2,5],[5,6],[6,7],[7,8],[8,9],[9,10], // left arm
      [2,11],[11,12],[12,13],[13,14],[14,15],[15,16], // right arm
      [0,17],[17,18],[18,19],[19,20], // left leg
      [0,21],[21,22],[22,23],[23,24], // right leg
    ];
    if (!_skelDebugLine) {
      const pos = new Float32Array(pairs.length * 6);
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.BufferAttribute(pos, 3));
      const mat = new T.LineBasicMaterial({ color: 0x06b6d4, depthTest: false, transparent: true, opacity: 0.92 });
      _skelDebugLine = new T.LineSegments(geo, mat);
      _skelDebugLine.renderOrder = 999;
      _skelDebugLine.frustumCulled = false;
      city.add(_skelDebugLine);
    }
    player.root.updateMatrixWorld(true);
    const arr = _skelDebugLine.geometry.attributes.position.array;
    const vA = new T.Vector3(), vB = new T.Vector3();
    let k = 0;
    for (const [a, b] of pairs) {
      const ba = player.r[a], bb = player.r[b];
      if (ba && bb) {
        ba.getWorldPosition(vA); bb.getWorldPosition(vB);
        arr[k++] = vA.x; arr[k++] = vA.y; arr[k++] = vA.z;
        arr[k++] = vB.x; arr[k++] = vB.y; arr[k++] = vB.z;
      } else {
        k += 6;
      }
    }
    _skelDebugLine.geometry.attributes.position.needsUpdate = true;
  }

  function applyTestLabCamera() {
    if (!p || !camera || _currentRoomId !== 'room6' || _camMode === 'normal') return;
    const cx = p.x, cy = p.y + (p.stance === 2 ? 0.5 : p.stance === 1 ? 0.95 : 1.18), cz = p.z;
    const fy = p.facing || 0;
    let ang = fy;
    let dist = 2.6;
    let hOff = 0.22;
    let targetY = cy;

    if (_camMode === 'front') { ang = fy + PI; dist = 2.5; }
    else if (_camMode === 'side') { ang = fy + PI * 0.5; dist = 2.7; }
    else if (_camMode === 'back') { ang = fy; dist = 2.5; }
    else if (_camMode === 'face') { ang = fy + PI; dist = 0.82; targetY = p.y + (p.stance === 2 ? 0.55 : p.stance === 1 ? 1.12 : 1.56); hOff = 0.04; }
    else if (_camMode === 'orbit') { ang = fy + _orbitYaw; dist = 2.65; hOff = 0.3; }

    camera.position.set(cx + Math.sin(ang) * dist, targetY + hOff, cz + Math.cos(ang) * dist);
    camera.lookAt(cx, targetY, cz);
    camera.updateMatrixWorld();
    if (player && player.head) player.head.visible = !(p.loss & 1);
  }

  // =========================================================================
  // PER-FRAME TICK
  // =========================================================================
  function tickTestLab() {
    if (!p) return;
    if (_needsInitUi) { _needsInitUi = false; _detectRoomAndSyncUi(true); }
    else _detectRoomAndSyncUi(false);

    // Room 2 continuous fire / smoke emitters
    if (_room2FireEmitter && global._cinemaVfx) {
      if (Math.random() < 0.45) {
        global._cinemaVfx.spawnImpactSparks({ x: -18.5 + (Math.random() - 0.5) * 0.6, y: 0.25, z: (Math.random() - 0.5) * 0.6 }, { x: 0, y: 1, z: 0 }, 3, 3.2);
      }
      global._cinemaVfx.lights.trigger(-18.5, 0.8, 0, 0xff7b22, 4.5, 8, 0.12);
    }
    if (_room2SmokeEmitter && global._cinemaVfx) {
      if (Math.random() < 0.22) {
        global._cinemaVfx.spawnSmokePlume({ x: -18.5 + (Math.random() - 0.5) * 0.8, y: 0.35, z: (Math.random() - 0.5) * 0.8 }, 0.8, 0x777e85, 2.2);
      }
    }

    // Room 4 bleeding loop
    if (_bleedLoopOn && !p.out) {
      p.bleedMinor = Math.max(p.bleedMinor || 0, 0.65);
      if (typeof syncBleed === 'function') syncBleed(p);
    }

    // Room 5 RP NPC escort/flee + Mission progress checks
    if (typeof enemy !== 'undefined') {
      for (const a of enemy) {
        if (a._labRoom !== 'room5' || a.dead || a.hp <= 0) continue;
        if (a._labAiMode === 'rp_escort') {
          const d = Math.hypot(p.x - a.x, p.z - a.z);
          if (d > 2.2) {
            const ang = Math.atan2(p.x - a.x, p.z - a.z);
            a.yaw = ang;
            const spd = d > 4.0 ? 2.8 : 1.7;
            const nx = a.x + Math.sin(ang) * spd * dt;
            const nz = a.z + Math.cos(ang) * spd * dt;
            if (typeof collides !== 'function' || !collides(nx, nz, a.y, 1.64, 0.32, 0)) {
              a.x = nx; a.z = nz; a.striding = Math.min(1, spd / 2.6);
            }
          } else {
            a.striding = 0;
          }
        } else if (a._labAiMode === 'rp_flee') {
          const ang = Math.atan2(a.x - p.x, a.z - p.z);
          a.yaw = ang;
          const nx = a.x + Math.sin(ang) * 2.6 * dt;
          const nz = a.z + Math.cos(ang) * 2.6 * dt;
          if (nx > 8.5 && nx < 27.5 && nz > -7.5 && nz < 7.5 && (typeof collides !== 'function' || !collides(nx, nz, a.y, 1.64, 0.32, 0))) {
            a.x = nx; a.z = nz; a.striding = 1;
          } else {
            a.striding = 0;
          }
        }
      }
    }

    if (_rpMission && !_rpMission.done) {
      if (_rpMission.id === 'rescue' && _rpMission.targetNpc) {
        const c = _rpMission.targetNpc;
        if (Math.hypot(c.x - 23, c.z - (-5.2)) < 3.2) {
          _rpMission.done = true;
          if (c._rp) { c._rp.captive = null; c._rp.resting = true; c._rp.line = 'Мы в безопасности! Спасибо за спасение!'; _applyPsychologyBehavior(c); }
          _updateRpHud();
          if (typeof say === 'function') say('Миссия «Спасти пленного» выполнена!', 3.2);
        }
      } else if (_rpMission.id === 'intel') {
        if (!_rpMission.intelPicked && Math.hypot(p.x - 24.5, p.z - 5.2) < 2.6) {
          _rpMission.intelPicked = true;
          _rpMission.desc = 'Данные получены! Вернитесь к двери в Хаб (x ≈ 9).';
          _updateRpHud();
          if (typeof say === 'function') say('Данные получены — несите к выходу в Хаб!', 2.6);
        } else if (_rpMission.intelPicked && p.x < 10.2) {
          _rpMission.done = true;
          _updateRpHud();
          if (typeof say === 'function') say('Миссия «Доставить данные» выполнена!', 3.2);
        }
      } else if (_rpMission.id === 'clear') {
        const alive = (typeof enemy !== 'undefined') ? enemy.filter(e => e._labRoom === 'room5' && !e.dead && e.hp > 0).length : 0;
        if (alive === 0) {
          _rpMission.done = true;
          _updateRpHud();
          if (typeof say === 'function') say('Миссия «Зачистить точку» выполнена!', 3.2);
        }
      }
    }

    // Room 6 Animation Studio playback driver
    if (_currentRoomId === 'room6') {
      if (_camMode === 'orbit') _orbitYaw += dt * 0.75;
      if (_reloadPreviewMode !== 'none' && !global._labPaused && typeof p !== 'undefined' && p && typeof WW2Weapons !== 'undefined') {
      const rDt = (typeof dt === 'number' ? dt : 0.016) * (global._labTimeScale || 1.0);
      WW2Weapons.tickNpcReload(p, rDt);
      if (!p.rActive) {
        _reloadPreviewTimer += rDt;
        if (_reloadPreviewTimer > 0.65) {
          _reloadPreviewTimer = 0;
          const cfg = p._labReloadPreview;
          if (cfg) {
            const spec = WW2Weapons.SPECS[cfg.wType];
            p.mag = cfg.partial ? Math.max(1, Math.floor(spec.magMax * 0.5)) : 0;
            WW2Weapons.startNpcReload(p, cfg.partial);
          }
        }
      }
    }
        if (_animMode !== 'none' && !global._labPaused) {
        const stepDt = dt * (global._labTimeScale || 1.0);
        _animTimer += stepDt;
        p.aim = false; p.running = false; p.hands = false;
        if (_animMode === 'idle') {
          p.stance = 0; p.striding = 0; p.v = 0;
        } else if (_animMode === 'walk') {
          p.stance = 0; p.striding = 0.65; p.v = 1.65; p.step += stepDt * 3.1;
        } else if (_animMode === 'run') {
          p.stance = 0; p.striding = 0.92; p.v = 3.2; p.step += stepDt * 5.2;
        } else if (_animMode === 'sprint') {
          p.stance = 0; p.running = true; p.striding = 1.0; p.v = 4.6; p.step += stepDt * 6.8;
        } else if (_animMode === 'crouch_idle') {
          p.stance = 1; p.striding = 0; p.v = 0;
        } else if (_animMode === 'crouch_walk') {
          p.stance = 1; p.striding = 0.65; p.v = 1.3; p.step += stepDt * 2.8;
        } else if (_animMode === 'crawl') {
          p.stance = 2; p.striding = 0.75; p.v = 0.85; p.step += stepDt * 2.5;
        } else if (_animMode === 'turn_mm') {
          p.stance = 0; p.striding = 0.45; p.v = 1.1; p.step += stepDt * 2.6;
          p.yaw = Math.sin(_animTimer * 1.1) * PI * 0.85;
          p.facing = p.facing + (p.yaw - p.facing) * Math.min(1, stepDt * 3.5);
        } else if (_animMode === 'aim') {
          p.stance = 0; p.aim = true; p.striding = 0;
        } else if (_animMode === 'shoot') {
          p.stance = 0; p.aim = true; p.kick = Math.abs(Math.sin(_animTimer * 9)) * 0.55;
        } else if (_animMode === 'throw') {
          p.stance = 0; p.throwTime = Math.max(0.05, 0.7 - (_animTimer % 1.4));
        } else if (_animMode === 'melee') {
          p.stance = 0; p.hands = true; p.swing = Math.max(0.05, 0.45 - (_animTimer % 0.9));
        } else if (_animMode === 'fall_rise') {
          if (_animTimer > 2.4 && p.out && typeof recoverBody === 'function') {
            recoverBody();
            _animTimer = 0;
          }
        }
      }
      _updateSkeletonDebug();
    } else if (_skelDebugLine) {
      _skelDebugLine.visible = false;
    }
  }

  // =========================================================================
  // MINIMAP FOR PAUSE MENU
  // =========================================================================
  function drawTestLabMap(map) {
    const c = map.getContext('2d');
    const W = map.width, H = map.height;
    const sc = Math.min((W - 40) / 64, (H - 40) / 60);
    const ox = W * 0.5, oy = H * 0.5;
    const X = x => ox + x * sc;
    const Y = z => oy + z * sc;

    c.fillStyle = '#f1f5f9';
    c.fillRect(0, 0, W, H);

    for (const r of LAB_ROOMS) {
      const rx = X(r.x0), ry = Y(r.z0), rw = (r.x1 - r.x0) * sc, rh = (r.z1 - r.z0) * sc;
      c.fillStyle = r.id === _currentRoomId ? '#dbeafe' : '#ffffff';
      c.strokeStyle = r.accent;
      c.lineWidth = r.id === _currentRoomId ? 3 : 1.5;
      c.fillRect(rx, ry, rw, rh);
      c.strokeRect(rx, ry, rw, rh);
      c.fillStyle = '#0f172a';
      c.font = 'bold 12px sans-serif';
      c.textAlign = 'center';
      c.fillText(r.short, rx + rw * 0.5, ry + rh * 0.5 + 4);
    }

    if (typeof enemy !== 'undefined') {
      for (const e of enemy) {
        if (e.dead || e.hp <= 0) continue;
        c.fillStyle = e._labRoom === 'room5' ? '#10b981' : '#ef4444';
        c.beginPath(); c.arc(X(e.x), Y(e.z), 4, 0, TAU); c.fill();
      }
    }
    if (p) {
      c.fillStyle = '#2563eb';
      c.beginPath(); c.arc(X(p.x), Y(p.z), 5.5, 0, TAU); c.fill();
    }
  }

  // =========================================================================
  // TOUCH-FRIENDLY ON-SCREEN CONTROL PANEL UI
  // =========================================================================
  function _ensureLabUi() {
    if (document.getElementById('testLabRoot')) {
      document.getElementById('testLabRoot').hidden = false;
      return;
    }
    const root = document.createElement('div');
    root.id = 'testLabRoot';
    root.innerHTML =
      '<div id="testLabBar">' +
        '<span id="testLabRoomBadge">ХАБ</span>' +
        '<div id="testLabTp">' +
          LAB_ROOMS.map(r => '<button type="button" data-tp="' + r.id + '">' + r.num + '</button>').join('') +
        '</div>' +
        '<button type="button" id="testLabToggle">ПУЛЬТ</button>' +
      '</div>' +
      '<div id="testLabRpHud" hidden></div>' +
      '<div id="testLabPanel"><div id="testLabBody"></div></div>';

    const hud = document.getElementById('hud') || document.body;
    hud.appendChild(root);

    root.querySelectorAll('[data-tp]').forEach(btn => {
      btn.addEventListener('pointerdown', e => { e.stopPropagation(); });
      btn.onclick = e => { e.stopPropagation(); teleportToRoom(btn.dataset.tp); };
    });
    const tog = document.getElementById('testLabToggle');
    tog.addEventListener('pointerdown', e => e.stopPropagation());
    tog.onclick = e => {
      e.stopPropagation();
      _panelOpen = !_panelOpen;
      document.getElementById('testLabPanel').hidden = !_panelOpen;
      tog.classList.toggle('active', _panelOpen);
    };
    const pnl = document.getElementById('testLabPanel');
    pnl.addEventListener('pointerdown', e => e.stopPropagation());
  }

  function _hideLabUi() {
    const el = document.getElementById('testLabRoot');
    if (el) el.hidden = true;
  }

  function _detectRoomAndSyncUi(force) {
    if (!p) return;
    const r = _getRoomAt(p.x, p.z);
    if (!force && r.id === _currentRoomId) return;
    _currentRoomId = r.id;
    const badge = document.getElementById('testLabRoomBadge');
    if (badge) {
      badge.textContent = r.name;
      badge.style.borderColor = r.accent;
    }
    document.querySelectorAll('#testLabTp button').forEach(b => {
      b.classList.toggle('active', b.dataset.tp === r.id);
    });
    const rpHud = document.getElementById('testLabRpHud');
    if (rpHud) rpHud.hidden = (r.id !== 'room5');
    if (r.id === 'room5') _updateRpHud();
    _renderLabPanelBody();
  }

  function _updateRpHud() {
    const el = document.getElementById('testLabRpHud');
    if (!el || _currentRoomId !== 'room5') return;
    const a = (_rpSelectedNpc && !_rpSelectedNpc.dead) ? _rpSelectedNpc : (typeof enemy !== 'undefined' ? enemy.find(e => e._labRoom === 'room5' && !e.dead) : null);
    let html = '';
    if (_rpMission) {
      html += '<div class="rpMis' + (_rpMission.done ? ' done' : '') + '"><b>МИССИЯ: ' + _rpMission.title + (_rpMission.done ? ' ✓' : '') + '</b><span>' + _rpMission.desc + '</span></div>';
    }
    if (a && a._rp) {
      const rp = a._rp;
      html +=
        '<div class="rpCard">' +
          '<div class="rpHead"><b>' + rp.name + '</b><span>Мотив: <em>' + rp.motive + '</em> · Цель: <em>' + rp.goal + '</em></span></div>' +
          '<div class="rpBars">' +
            '<span>Дух ' + Math.round(rp.morale) + '%</span>' +
            '<span>Страх ' + Math.round(rp.fear) + '%</span>' +
            '<span>Доверие ' + Math.round(rp.trust) + '%</span>' +
          '</div>' +
          '<div class="rpLine">«' + rp.line + '»</div>' +
        '</div>';
    } else {
      html += '<div class="rpCard"><div class="rpLine">Нажмите «Спавн РП-НПС» или выберите миссию в пульте.</div></div>';
    }
    el.innerHTML = html;
  }

  function _renderLabPanelBody() {
    const body = document.getElementById('testLabBody');
    const pnl = document.getElementById('testLabPanel');
    if (!body || !pnl) return;
    pnl.hidden = !_panelOpen;

    let html = '';
    if (_currentRoomId === 'hub') {
      const isIshi = (typeof prefs !== 'undefined' && prefs.ethanModel === 'ishimura');
      html =
        '<div class="labRow">' +
          '<button data-act="tp_room1">1. Объекты</button>' +
          '<button data-act="tp_room2">2. Эффекты</button>' +
          '<button data-act="tp_room3">3. Спавн НПС</button>' +
          '<button data-act="tp_room4">4. Краш-тест</button>' +
          '<button data-act="tp_room5">5. РП и плен</button>' +
          '<button data-act="tp_room6">6. Анимации</button>' +
        '</div>' +
        '<div class="labRow">' +
          '<button data-act="full_restore">Восстановить игрока</button>' +
          '<button data-act="model_classic" class="' + (!isIshi ? 'on' : '') + '">Классич. Итан</button>' +
          '<button data-act="model_ishimura" class="' + (isIshi ? 'on' : '') + '">Итан Ишимура</button>' +
          '<button data-act="clear_all">Сбросить НПС/VFX</button>' +
        '</div>';
    } else if (_currentRoomId === 'room1') {
      html =
        '<div class="labRow">' +
          '<button data-act="r1_respawn">Переспавнить объекты</button>' +
          '<button data-act="r1_hitbox" class="' + (_hitboxOverlayOn ? 'on' : '') + '">Хитбоксы (каркас)</button>' +
          '<button data-act="r1_ammo">Пополнить боезапас</button>' +
        '</div>';
    } else if (_currentRoomId === 'room2') {
      html =
        '<div class="labRow">' +
          '<button data-act="vfx_metal">Металл</button>' +
          '<button data-act="vfx_wood">Дерево</button>' +
          '<button data-act="vfx_concrete">Бетон</button>' +
          '<button data-act="vfx_brick">Кирпич</button>' +
          '<button data-act="vfx_dirt">Земля</button>' +
          '<button data-act="vfx_water">Вода</button>' +
        '</div>' +
        '<div class="labRow">' +
          '<button data-act="vfx_blast">Граната / взрыв</button>' +
          '<button data-act="vfx_arty">Артудар</button>' +
          '<button data-act="vfx_shot">Вспышка/гильза</button>' +
          '<button data-act="vfx_bspray">Брызги крови</button>' +
          '<button data-act="vfx_bpool">Лужа крови</button>' +
          '<button data-act="vfx_bandage">Потёки/бинт</button>' +
        '</div>' +
        '<div class="labRow">' +
          '<button data-act="vfx_rain" class="' + (global._labRainOn ? 'on' : '') + '">Дождь</button>' +
          '<button data-act="vfx_lightning">Молния</button>' +
          '<button data-act="vfx_fire" class="' + (_room2FireEmitter ? 'on' : '') + '">Огонь</button>' +
          '<button data-act="vfx_smoke" class="' + (_room2SmokeEmitter ? 'on' : '') + '">Дым</button>' +
          '<button data-act="vfx_clear">Очистить эффекты</button>' +
        '</div>';
    } else if (_currentRoomId === 'room3') {
      const types = [['soldier','Солдат'],['patrol_squad','Патруль (1–4)'],['sniper','Снайпер'],['mg','Пулемётчик'],['commander','Командир'],['ally','Союзник'],['wounded','Раненый']];
      const modes = [['stand','Стоит'],['patrol','Патруль'],['aggressive','Агрессивн.'],['peaceful','Мирный'],['frozen','Заморожен']];
      html =
        '<div class="labRow">' +
          types.map(([k, l]) => '<button data-act="r3_type_' + k + '" class="' + (_npcType === k ? 'on' : '') + '">' + l + '</button>').join('') +
        '</div>' +
        '<div class="labRow">' +
          [1, 3, 5].map(n => '<button data-act="r3_cnt_' + n + '" class="' + (_npcCount === n ? 'on' : '') + '">×' + n + '</button>').join('') +
          '<button data-act="r3_spawn" class="pri">СПАВН</button>' +
          '<button data-act="r3_god" class="' + (global._labGodMode ? 'on' : '') + '">Бессмертие</button>' +
          '<button data-act="r3_heal">Вылечить всех</button>' +
          '<button data-act="r3_clear">Убрать НПС</button>' +
        '</div>' +
        '<div class="labRow">' +
          modes.map(([k, l]) => '<button data-act="r3_ai_' + k + '" class="' + (_npcAiMode === k ? 'on' : '') + '">' + l + '</button>').join('') +
        '</div>';
    } else if (_currentRoomId === 'room4') {
      html =
        '<div class="labRow">' +
          Object.keys(CRASH_ZONES).map(k => '<button data-act="r4_z_' + k + '" class="' + (_crashZone === k ? 'on' : '') + '">' + CRASH_ZONES[k].label + '</button>').join('') +
          '<button data-act="r4_small" class="pri">Малая рана</button>' +
        '</div>' +
        '<div class="labRow">' +
          '<button data-act="r4_loss_larm">Отрыв Л.руки</button>' +
          '<button data-act="r4_loss_rarm">Отрыв П.руки</button>' +
          '<button data-act="r4_loss_lleg">Отрыв Л.ноги</button>' +
          '<button data-act="r4_loss_rleg">Отрыв П.ноги</button>' +
          '<button data-act="r4_loss_head">Голова (СРАСТИСЬ)</button>' +
        '</div>' +
        '<div class="labRow">' +
          '<button data-act="r4_bf">Взрыв: Спереди</button>' +
          '<button data-act="r4_bb">Сзади</button>' +
          '<button data-act="r4_bl">Слева</button>' +
          '<button data-act="r4_br">Справа</button>' +
          '<button data-act="r4_rag">Рэгдолл</button>' +
          '<button data-act="r4_bleed" class="' + (_bleedLoopOn ? 'on' : '') + '">Кровотечение</button>' +
          '<button data-act="r4_band">Бинт</button>' +
          '<button data-act="full_restore" class="pri">Восстановить</button>' +
        '</div>';
    } else if (_currentRoomId === 'room5') {
      html =
        '<div class="labRow">' +
          '<button data-act="r5_spawn" class="pri">+ РП-НПС</button>' +
          '<button data-act="r5_cap">Взять в плен</button>' +
          '<button data-act="r5_escort">Вести за собой</button>' +
          '<button data-act="r5_sit">Посадить/Ждать</button>' +
          '<button data-act="r5_ask">Допрос</button>' +
          '<button data-act="r5_free">Отпустить</button>' +
        '</div>' +
        '<div class="labRow">' +
          '<button data-act="r5_m_rescue">Спасти пленного</button>' +
          '<button data-act="r5_m_intel">Доставить данные</button>' +
          '<button data-act="r5_m_clear">Зачистить точку</button>' +
          '<button data-act="r5_m_neg">Переговоры</button>' +
          '<button data-act="r5_rest_p">Отдых игрока</button>' +
          '<button data-act="r5_rest_n">Отдых НПС</button>' +
        '</div>' +
        '<div class="labRow">' +
          RP_MOTIVES.map(m => '<button data-act="r5_mot_' + m + '">' + m + '</button>').join('') +
          '<button data-act="r5_mor_dn">Дух −30</button>' +
          '<button data-act="r5_mor_up">Дух +30</button>' +
        '</div>';
    } else if (_currentRoomId === 'room6') {
      const isIshi = (typeof prefs !== 'undefined' && prefs.ethanModel === 'ishimura');
      const cams = [['normal','Обычн.'],['front','Спереди'],['side','Сбоку'],['back','Сзади'],['face','Лицо'],['orbit','Орбита']];
      const anims = [
        ['idle','Стояние'],['walk','Ходьба'],['run','Бег'],['sprint','Спринт'],
        ['crouch_idle','Присед'],['crouch_walk','Присед шаг'],['crawl','Ползанье'],['turn_mm','Разворот MM'],
        ['aim','Прицел'],['shoot','Стрельба'],['reload','Перезарядка'],['throw','Бросок'],
        ['bandage','Перевязка'],['melee','Удар'],['fall_rise','Падение/Подъём']
      ];
      const faces = [['auto','Авто'],['neutral','Нейтр.'],['focused','Фокус'],['pain','Боль'],['fear','Страх'],['anger','Злость'],['exhaustion','Усталость'],['death','Смерть'],['talk','Речь/Рот'],['blink','Моргание']];
      html =
        '<div class="labRow">' +
          '<button data-act="model_classic" class="' + (!isIshi ? 'on' : '') + '">Классический Итан</button>' +
          '<button data-act="model_ishimura" class="' + (isIshi ? 'on' : '') + '">Итан Ишимура</button>' +
          cams.map(([k, l]) => '<button data-act="r6_cam_' + k + '" class="' + (_camMode === k ? 'on' : '') + '">' + l + '</button>').join('') +
        '</div>' +
        '<div class="labRow">' +
          anims.map(([k, l]) => '<button data-act="r6_a_' + k + '" class="' + (_animMode === k ? 'on' : '') + '">' + l + '</button>').join('') +
        '</div>' +
        '<div class="labRow">' +
          faces.map(([k, l]) => '<button data-act="r6_f_' + k + '" class="' + ((global._labFaceOverride || 'auto') === k ? 'on' : '') + '">' + l + '</button>').join('') +
        '</div>' +
        '<div class="labRow">' +
          [['auto','Idle: Авто'],['stand_unarmed_relaxed','Стоя спок.'],['stand_unarmed_alert','Стоя настор.'],['stand_fists','Кулаки'],['stand_knife','Нож'],
           ['stand_rifle_low_ready','De Lisle низ'],['stand_rifle_high_ready','De Lisle прицел'],['stand_rifle_slung','De Lisle опущ.'],
           ['crouch_unarmed','Присед без ор.'],['crouch_fists','Присед кулаки'],['crouch_rifle','Присед винт.'],
           ['sit_ground_unarmed','Сидя земля'],['sit_ground_rifle','Сидя зем.+винт.'],['sit_chair_unarmed','Сидя стул'],['sit_chair_rifle','Сидя ст.+винт.'],
           ['prone_unarmed','Лёжа живот'],['prone_rifle','Лёжа винт.'],['supine_unarmed','Лёжа спина']
          ].map(([k, l]) => '<button data-act="r6_idle_' + k + '" class="' + (((global._idlePreview && global._idlePreview.id) || 'auto') === k ? 'on' : '') + '">' + l + '</button>').join('') +
        '</div>' +
        '<div class="labRow">' +
          [['none','Сост: Нет'],['wounded','Ранен'],['exhausted','Усталость'],['cold','Холод'],['cover','Укрытие'],['scope_breath','Задерж. дых.'],['post_reload','После перез.']
          ].map(([k, l]) => '<button data-act="r6_ic_' + k + '" class="' + (((global._idlePreview && global._idlePreview.combo) || 'none') === k ? 'on' : '') + '">' + l + '</button>').join('') +
          [['look_around','Осмотр'],['adjust_grip','Перехват'],['check_mag','Магазин'],['roll_shoulders','Плечи'],['rub_hands','Потер. рук']
          ].map(([k, l]) => '<button data-act="r6_if_' + k + '" class="' + ((global._idlePreview && global._idlePreview.fidget) === k ? 'on' : '') + '">' + l + '</button>').join('') +
          '<button data-act="r6_ivar">Вариант +</button>' +
          '<button data-act="r6_iturn90">Поворот 90°</button>' +
          '<button data-act="r6_iturn180">Поворот 180°</button>' +
        '</div>' +
        '<div class="labRow">' +
          [['ethan','Цель: Итан'],['npc','Цель: НПС'],['both','Итан + НПС']].map(([k, l]) =>
            '<button data-act="r6_lt_' + k + '" class="' + (((global._locoPreview && global._locoPreview.target) || 'ethan') === k ? 'on' : '') + '">' + l + '</button>'
          ).join('') +
          [['auto','Loco: Авто'],['walk','Ходьба'],['run','Бег'],['sprint','Спринт'],['crouch_walk','Присед шаг'],['crouch_run','Присед бег'],
           ['aim_walk','Прицел ADS'],['strafe_l','Стрейф Л'],['strafe_r','Стрейф П'],['backpedal','Спиной'],['pivot_90','Пивот 90°'],['pivot_180','Пивот 180°'],['start_stop','Старт/Стоп']
          ].map(([k, l]) =>
            '<button data-act="r6_lg_' + k + '" class="' + (((global._locoPreview && global._locoPreview.gait) || 'auto') === k ? 'on' : '') + '">' + l + '</button>'
          ).join('') +
        '</div>' +
        '<div class="labRow">' +
          [['strafe_l','Боком влево'],['strafe_r','Боком вправо'],['strafe_run','Боком бег'],['strafe_crouch','Боком присед'],['strafe_alt','Боком Л/П']
          ].map(([k, l]) =>
            '<button data-act="r6_lg_' + k + '" class="' + (((global._locoPreview && global._locoPreview.gait) || 'auto') === k ? 'on' : '') + '">' + l + '</button>'
          ).join('') +
        '</div>' +
        '<div class="labRow">' +
          [['auto','Нош: Авто'],['rifle_low_ready','De Lisle низ'],['rifle_high_ready','De Lisle приц.'],['rifle_slung','De Lisle опущ.'],
           ['mp40','MP40'],['mg42','MG 42 (тяж.)'],['kar98k','Kar98k'],['unarmed','Без оружия'],['fists','Кулаки'],['knife','Нож']
          ].map(([k, l]) =>
            '<button data-act="r6_lc_' + k + '" class="' + (((global._locoPreview && global._locoPreview.carry) || 'auto') === k ? 'on' : '') + '">' + l + '</button>'
          ).join('') +
          [['none','Комбо: Нет'],['wounded','Ранен/Хром.'],['exhausted','Усталость'],['cold','Холод'],['deep_snow','Снег'],['slope_up','Склон'],['reload','Перез.+ходьба']
          ].map(([k, l]) =>
            '<button data-act="r6_lm_' + k + '" class="' + (((global._locoPreview && global._locoPreview.combo) || 'none') === k ? 'on' : '') + '">' + l + '</button>'
          ).join('') +
        '</div>' +
        '<div class="labRow">' +
          [['delisle','Перез: De Lisle'],['kar98k','Перез: Kar98k'],['mp40','Перез: MP40'],['mp40_tac','MP40 такт.'],
           ['mg42','Перез: MG 42'],['mg42_prone','MG 42 лёжа'],['delisle_crouch','Присед'],['delisle_prone','Лёжа'],['none','Стоп перез.']
          ].map(([k, l]) => '<button data-act="r6_rel_' + k + '" class="' + (_reloadPreviewMode === k ? 'on' : '') + '">' + l + '</button>').join('') +
        '</div>' +
        '<div class="labRow">' +
          '<button data-act="r6_pause" class="' + (global._labPaused ? 'on' : '') + '">' + (global._labPaused ? 'Плей' : 'Пауза') + '</button>' +
          '<button data-act="r6_spd_025" class="' + (global._labTimeScale === 0.25 ? 'on' : '') + '">0.25×</button>' +
          '<button data-act="r6_spd_05" class="' + (global._labTimeScale === 0.5 ? 'on' : '') + '">0.5×</button>' +
          '<button data-act="r6_spd_1" class="' + ((global._labTimeScale || 1) === 1 ? 'on' : '') + '">1×</button>' +
          '<button data-act="r6_reset">Сброс позы</button>' +
          '<button data-act="r6_skel" class="' + (_skelDebugOn ? 'on' : '') + '">Скелет</button>' +
        '</div>';
    }

    body.innerHTML = html;
    body.querySelectorAll('button[data-act]').forEach(btn => {
      btn.addEventListener('pointerdown', e => e.stopPropagation());
      btn.onclick = e => { e.stopPropagation(); _handlePanelAction(btn.dataset.act); };
    });
  }

  function _handlePanelAction(act) {
    if (act.startsWith('tp_')) return teleportToRoom(act.slice(3));
    if (act === 'full_restore') return crashFullRestore();
    if (act === 'model_classic') return labSwitchHeroModel('classic');
    if (act === 'model_ishimura') return labSwitchHeroModel('ishimura');
    if (act === 'clear_all') { clearLabNpcs(); clearRoom2Effects(); return; }

    // Room 1
    if (act === 'r1_respawn') { if (_labGroup) _buildRoom1Objects(_labGroup); if (typeof say === 'function') say('Объекты переспавнены', 1.8); return; }
    if (act === 'r1_hitbox') { _hitboxOverlayOn = !_hitboxOverlayOn; _rebuildHitboxOverlay(); _renderLabPanelBody(); return; }
    if (act === 'r1_ammo') { if (p) { p.round = 1; p.bandage = 10; p.hands = false; p.lostGun = null; } if (typeof say === 'function') say('Боезапас и бинты пополнены', 1.8); return; }

    // Room 2
    if (act.startsWith('vfx_') && ['metal','wood','concrete','brick','dirt','water'].includes(act.slice(4))) return triggerMaterialImpact(act.slice(4));
    if (act === 'vfx_blast') return triggerLabExplosion(false);
    if (act === 'vfx_arty') return triggerLabExplosion(true);
    if (act === 'vfx_shot') return triggerMuzzleTracerCasing();
    if (act === 'vfx_bspray') return triggerBloodVfx('spray');
    if (act === 'vfx_bpool') return triggerBloodVfx('pool');
    if (act === 'vfx_bandage') return triggerBloodVfx('bandage');
    if (act === 'vfx_rain') { global._labRainOn = !global._labRainOn; _renderLabPanelBody(); return; }
    if (act === 'vfx_lightning') { if (typeof lightning !== 'undefined') lightning = 1.0; if (typeof sound === 'function') sound('sky', 0.7, null, 0.95); return; }
    if (act === 'vfx_fire') { _room2FireEmitter = !_room2FireEmitter; _renderLabPanelBody(); return; }
    if (act === 'vfx_smoke') { _room2SmokeEmitter = !_room2SmokeEmitter; _renderLabPanelBody(); return; }
    if (act === 'vfx_clear') { clearRoom2Effects(); _renderLabPanelBody(); return; }

    // Room 3
    if (act.startsWith('r3_type_')) { _npcType = act.slice(8); _renderLabPanelBody(); return; }
    if (act.startsWith('r3_cnt_')) { _npcCount = Number(act.slice(7)) || 1; _renderLabPanelBody(); return; }
    if (act === 'r3_spawn') return spawnLabNpcs(_npcType, _npcCount);
    if (act === 'r3_god') { global._labGodMode = !global._labGodMode; _renderLabPanelBody(); return; }
    if (act === 'r3_heal') return healAllLabNpcs();
    if (act === 'r3_clear') return clearLabNpcs('room3');
    if (act.startsWith('r3_ai_')) return setRoom3AiMode(act.slice(6));

    // Room 4
    if (act.startsWith('r4_z_')) { _crashZone = act.slice(5); _renderLabPanelBody(); return; }
    if (act === 'r4_small') return crashSmallWound();
    if (act === 'r4_loss_larm') return crashDismember(2, 'Левая рука');
    if (act === 'r4_loss_rarm') return crashDismember(4, 'Правая рука');
    if (act === 'r4_loss_lleg') return crashDismember(8, 'Левая нога');
    if (act === 'r4_loss_rleg') return crashDismember(16, 'Правая нога');
    if (act === 'r4_loss_head') return crashDismember(1, 'Голова (СРАСТИСЬ)');
    if (act === 'r4_bf') return crashDirectionalBlast('front');
    if (act === 'r4_bb') return crashDirectionalBlast('back');
    if (act === 'r4_bl') return crashDirectionalBlast('left');
    if (act === 'r4_br') return crashDirectionalBlast('right');
    if (act === 'r4_rag') return crashRagdollKnockdown();
    if (act === 'r4_bleed') { _bleedLoopOn = !_bleedLoopOn; if (!_bleedLoopOn && p) { p.bleed = 0; p.bleedMinor = 0; p.bleedSerious = 0; } _renderLabPanelBody(); return; }
    if (act === 'r4_band') { if (p) { p.bandage = Math.max(p.bandage || 0, 5); if (typeof quickBandage === 'function') quickBandage(); } return; }

    // Room 5
    if (act === 'r5_spawn') return spawnRpNpc();
    if (act === 'r5_cap') return rpCaptiveAction('capture');
    if (act === 'r5_escort') return rpCaptiveAction('escort');
    if (act === 'r5_sit') return rpCaptiveAction('sit');
    if (act === 'r5_ask') return rpCaptiveAction('interrogate');
    if (act === 'r5_free') return rpCaptiveAction('release');
    if (act === 'r5_m_rescue') return rpStartMission('rescue');
    if (act === 'r5_m_intel') return rpStartMission('intel');
    if (act === 'r5_m_clear') return rpStartMission('clear');
    if (act === 'r5_m_neg') return rpStartMission('negotiate');
    if (act === 'r5_rest_p') return rpRestAction('player');
    if (act === 'r5_rest_n') return rpRestAction('npc');
    if (act.startsWith('r5_mot_')) return rpSetMotive(act.slice(7));
    if (act === 'r5_mor_dn') return rpShiftMorale(-30);
    if (act === 'r5_mor_up') return rpShiftMorale(30);

    // Room 6
    if (act.startsWith('r6_cam_')) { _camMode = act.slice(7); _renderLabPanelBody(); return; }
    if (act.startsWith('r6_a_')) return setLabAnimMode(act.slice(5));
    if (act.startsWith('r6_f_')) return setLabFaceMode(act.slice(5));
    if (act.startsWith('r6_idle_')) {
      const k = act.slice(8);
      if (typeof setIdlePreview === 'function') setIdlePreview(k === 'auto' ? 'auto' : { id: k });
      if (k !== 'auto') _animMode = 'idle';
      _renderLabPanelBody();
      return;
    }
    if (act.startsWith('r6_ic_')) {
      const k = act.slice(6);
      if (typeof setIdlePreview === 'function') setIdlePreview({ combo: k === 'none' ? null : k });
      _renderLabPanelBody();
      return;
    }
    if (act.startsWith('r6_if_')) {
      const k = act.slice(6);
      const cur = global._idlePreview && global._idlePreview.fidget;
      if (typeof setIdlePreview === 'function') setIdlePreview({ fidget: cur === k ? null : k });
      _renderLabPanelBody();
      return;
    }
    if (act === 'r6_ivar') {
      const cur = (global._idlePreview && global._idlePreview.variant >= 0) ? global._idlePreview.variant : 0;
      if (typeof setIdlePreview === 'function') setIdlePreview({ variant: (cur + 1) % 3 });
      _renderLabPanelBody();
      return;
    }
    if (act === 'r6_iturn90') { if (typeof setIdlePreview === 'function') setIdlePreview({ turnReq: 90 }); return; }
    if (act === 'r6_iturn180') { if (typeof setIdlePreview === 'function') setIdlePreview({ turnReq: 180 }); return; }
    if (act.startsWith('r6_lt_')) {
      const k = act.slice(6);
      if (typeof setLocoPreview === 'function') setLocoPreview({ target: k });
      if ((k === 'npc' || k === 'both') && typeof spawn === 'function' && typeof enemy !== 'undefined') {
        let pvNpc = enemy.find(e => e && e._labLocoPreview && !e.dead && e.hp > 0);
        if (!pvNpc && p) {
          pvNpc = spawn('soldier', p.x + 1.5, p.z, p.y || 0, { alert: 0, _labLocoPreview: true });
          if (pvNpc) { pvNpc.yaw = p.yaw; pvNpc.facing = p.yaw; }
        }
      }
      _renderLabPanelBody();
      return;
    }
    if (act.startsWith('r6_lg_')) {
      const k = act.slice(6);
      if (typeof setIdlePreview === 'function') setIdlePreview('auto');
      if (typeof setLocoPreview === 'function') setLocoPreview(k === 'auto' ? 'auto' : { gait: k });
      _renderLabPanelBody();
      return;
    }
    if (act.startsWith('r6_lc_')) {
      const k = act.slice(6);
      if (typeof setLocoPreview === 'function') setLocoPreview({ carry: k });
      _renderLabPanelBody();
      return;
    }
    if (act.startsWith('r6_lm_')) {
      const k = act.slice(6);
      if (typeof setLocoPreview === 'function') setLocoPreview({ combo: k });
      if (k === 'reload' && typeof startStroke === 'function' && p && !p.reload) { p.round = 0; startStroke(); }
      _renderLabPanelBody();
      return;
    }
    if (act === 'r6_pause') { global._labPaused = !global._labPaused; _renderLabPanelBody(); return; }
    if (act === 'r6_spd_025') { global._labTimeScale = 0.25; _renderLabPanelBody(); return; }
    if (act === 'r6_spd_05') { global._labTimeScale = 0.5; _renderLabPanelBody(); return; }
    if (act === 'r6_spd_1') { global._labTimeScale = 1.0; _renderLabPanelBody(); return; }
    if (act.startsWith('r6_rel_')) return setLabReloadPreview(act.slice(7));
    if (act === 'r6_reset') { setLabReloadPreview('none'); if (typeof setIdlePreview === 'function') setIdlePreview('auto'); return setLabAnimMode('none'); }
    if (act === 'r6_skel') return toggleSkeletonDebug();
  }

  // Expose API globally
  global.LAB_ROOMS = LAB_ROOMS;
  global.buildTestLab = buildTestLab;
  global.clearTestLab = clearTestLab;
  global.tickTestLab = tickTestLab;
  global.drawTestLabMap = drawTestLabMap;
  global.applyTestLabCamera = applyTestLabCamera;
  global.teleportToRoom = teleportToRoom;
  global.hideTestLabUi = _hideLabUi;
  global.testLabAction = _handlePanelAction;
  global.getTestLabState = function () {
    return {
      room: _currentRoomId,
      panelOpen: _panelOpen,
      hitboxOverlay: _hitboxOverlayOn,
      godMode: !!global._labGodMode,
      rainOn: !!global._labRainOn,
      animMode: _animMode,
      camMode: _camMode,
      faceOverride: global._labFaceOverride,
      rpMission: _rpMission ? { id: _rpMission.id, done: _rpMission.done } : null,
    };
  };
})(typeof window !== 'undefined' ? window : globalThis);
