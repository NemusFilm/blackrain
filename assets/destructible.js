'use strict';
// BlackRain v0.32 — Garry's Mod-Style Physical Object Destructibility System
// Flat asset in assets/ root for Android WebView compatibility.

(function (global) {
  const T = global.THREE;
  const PI = Math.PI;
  const TAU = PI * 2;

  const MAX_ACTIVE_GIBS = 120;
  const GRAVITY = -14.8;

  let _nextPropId = 1;
  const _propsById = new Map();
  const _activeProps = [];
  const _activeGibs = [];
  const _gibPool = [];
  let _gibRoot = null;
  let _sharedAssets = null;

  // Material HP & shatter presets
  const MAT_PRESETS = {
    wood:             { hp: 65,  gibCount: 10, bounce: 0.34, hitMat: 'wood',     explosive: false },
    metal:            { hp: 130, gibCount: 9,  bounce: 0.42, hitMat: 'metal',    explosive: false },
    explosive_barrel: { hp: 45,  gibCount: 12, bounce: 0.44, hitMat: 'metal',    explosive: true,  blastRadius: 6.2, blastDmg: 175 },
    glass:            { hp: 22,  gibCount: 12, bounce: 0.28, hitMat: 'metal',    explosive: false },
    concrete:         { hp: 210, gibCount: 11, bounce: 0.24, hitMat: 'concrete', explosive: false },
    sandbag:          { hp: 120, gibCount: 9,  bounce: 0.18, hitMat: 'dirt',     explosive: false },
    vehicle:          { hp: 240, gibCount: 16, bounce: 0.38, hitMat: 'metal',    explosive: true,  blastRadius: 7.8, blastDmg: 220 },
  };

  function _getShared() {
    if (_sharedAssets) return _sharedAssets;
    // Pre-built lightweight gib geometries (zero runtime shader compiles!)
    const woodPlank = new T.BoxGeometry(0.46, 0.045, 0.12);
    const woodSplinter = new T.BoxGeometry(0.32, 0.032, 0.065);
    const metalPlate = new T.BoxGeometry(0.34, 0.03, 0.26);
    const metalLid = new T.CylinderGeometry(0.24, 0.24, 0.035, 10);
    const wheelGeo = new T.CylinderGeometry(0.28, 0.28, 0.18, 12);
    wheelGeo.rotateZ(PI / 2);
    const rubbleGeo = new T.IcosahedronGeometry(0.16, 0);
    const glassShard = new T.ConeGeometry(0.11, 0.24, 3);
    const sandChunk = new T.DodecahedronGeometry(0.14, 0);

    const mats = {
      woodA:    new T.MeshLambertMaterial({ color: 0x6b533b }),
      woodB:    new T.MeshLambertMaterial({ color: 0x523f2c }),
      metalA:   new T.MeshLambertMaterial({ color: 0x525d62 }),
      metalB:   new T.MeshLambertMaterial({ color: 0x3b3530 }),
      metalRed: new T.MeshLambertMaterial({ color: 0x6e251e }),
      tire:     new T.MeshLambertMaterial({ color: 0x1e2022 }),
      concrete: new T.MeshLambertMaterial({ color: 0x868a8c }),
      sandbag:  new T.MeshLambertMaterial({ color: 0xb7ab8e }),
      glass:    new T.MeshBasicMaterial({ color: 0xa8d4e6, transparent: true, opacity: 0.65, side: T.DoubleSide }),
    };

    _sharedAssets = {
      geos: { woodPlank, woodSplinter, metalPlate, metalLid, wheelGeo, rubbleGeo, glassShard, sandChunk },
      mats,
    };
    return _sharedAssets;
  }

  function _ensureGibRoot() {
    const parent = (typeof city !== 'undefined' && city) ? city : null;
    if (!parent) return null;
    if (!_gibRoot || _gibRoot.parent !== parent) {
      if (_gibRoot && _gibRoot.parent) _gibRoot.parent.remove(_gibRoot);
      _gibRoot = new T.Group();
      _gibRoot.name = 'destructible_gibs';
      parent.add(_gibRoot);
    }
    return _gibRoot;
  }

  // Synthesize crisp procedural break/hit audio via game's fx() / sound()
  function _playHitAudio(matType, isBreak, pos) {
    try {
      if (typeof fx === 'function') {
        if (matType === 'glass') {
          fx(isBreak ? 3400 : 2800, isBreak ? 0.24 : 0.08, isBreak ? 0.26 : 0.12);
          if (isBreak) fx(4200, 0.18, 0.20);
        } else if (matType === 'wood') {
          fx(isBreak ? 210 : 340, isBreak ? 0.26 : 0.09, isBreak ? 0.28 : 0.12);
          if (isBreak) fx(520, 0.16, 0.18);
        } else if (matType === 'metal' || matType === 'explosive_barrel' || matType === 'vehicle') {
          fx(isBreak ? 620 : 1150, isBreak ? 0.28 : 0.10, isBreak ? 0.24 : 0.14);
        } else if (matType === 'concrete') {
          fx(isBreak ? 140 : 240, isBreak ? 0.30 : 0.10, isBreak ? 0.30 : 0.12);
        } else {
          fx(isBreak ? 190 : 290, 0.14, 0.16);
        }
      }
      if (isBreak && typeof sound === 'function') {
        if (matType === 'explosive_barrel' || matType === 'vehicle') {
          sound('blast', 0.95, pos, 0.65, 0, true);
        } else {
          sound('hit' + Math.floor(Math.random() * 3), 0.52, pos);
        }
      }
    } catch (e) {}
  }

  function _takeGibMesh(geo, mat) {
    let m = _gibPool.pop();
    if (!m) {
      m = new T.Mesh(geo, mat);
      m.castShadow = false;
      m.receiveShadow = true;
    } else {
      m.geometry = geo;
      m.material = mat;
      m.visible = true;
      m.matrixAutoUpdate = true;
    }
    return m;
  }

  function _recycleGib(idx) {
    const g = _activeGibs[idx];
    if (!g) return;
    if (g.mesh && g.mesh.parent) g.mesh.parent.remove(g.mesh);
    if (g.mesh && _gibPool.length < MAX_ACTIVE_GIBS) {
      g.mesh.visible = false;
      _gibPool.push(g.mesh);
    }
    _activeGibs.splice(idx, 1);
  }

  function _spawnGibs(prop, hitPoint, hitDir, isBlast) {
    const root = _ensureGibRoot();
    if (!root) return;
    const sh = _getShared();
    const preset = MAT_PRESETS[prop.material] || MAT_PRESETS.wood;
    const count = preset.gibCount || 10;

    // Enforce pool cap: recycle oldest gibs first
    while (_activeGibs.length + count > MAX_ACTIVE_GIBS && _activeGibs.length > 0) {
      _recycleGib(0);
    }

    const cx = prop.cx, cy = prop.cy, cz = prop.cz;
    const extX = Math.max(0.25, prop.extX);
    const extY = Math.max(0.25, prop.extY);
    const extZ = Math.max(0.25, prop.extZ);
    const dirX = hitDir ? hitDir.x : 0;
    const dirY = hitDir ? hitDir.y : 0.2;
    const dirZ = hitDir ? hitDir.z : 0;
    const force = isBlast ? 7.8 : (preset.explosive ? 8.5 : 3.6);

    for (let i = 0; i < count; i++) {
      let geo = sh.geos.woodPlank;
      let mat = sh.mats.woodA;
      let sx = 0.8 + Math.random() * 0.7;
      let sy = 0.8 + Math.random() * 0.6;
      let sz = 0.8 + Math.random() * 0.7;

      if (prop.material === 'wood') {
        geo = (i % 2 === 0) ? sh.geos.woodPlank : sh.geos.woodSplinter;
        mat = (i % 3 === 0) ? sh.mats.woodB : sh.mats.woodA;
      } else if (prop.material === 'metal') {
        geo = (i === 0) ? sh.geos.metalLid : sh.geos.metalPlate;
        mat = (i % 2 === 0) ? sh.mats.metalA : sh.mats.metalB;
      } else if (prop.material === 'explosive_barrel') {
        geo = (i < 2) ? sh.geos.metalLid : sh.geos.metalPlate;
        mat = (i % 2 === 0) ? sh.mats.metalRed : sh.mats.metalB;
      } else if (prop.material === 'glass') {
        geo = sh.geos.glassShard;
        mat = sh.mats.glass;
        sx = 0.6 + Math.random() * 0.8;
      } else if (prop.material === 'concrete') {
        geo = sh.geos.rubbleGeo;
        mat = sh.mats.concrete;
        sx = 0.7 + Math.random() * 1.1;
        sy = 0.6 + Math.random() * 0.9;
        sz = 0.7 + Math.random() * 1.1;
      } else if (prop.material === 'sandbag') {
        geo = sh.geos.sandChunk;
        mat = sh.mats.sandbag;
        sx = 0.9 + Math.random() * 0.8;
        sy = 0.5 + Math.random() * 0.5;
      } else if (prop.material === 'vehicle') {
        if (i < 4) {
          geo = sh.geos.wheelGeo;
          mat = sh.mats.tire;
          sx = sy = sz = 1.05;
        } else {
          geo = sh.geos.metalPlate;
          mat = (i % 2 === 0) ? sh.mats.metalB : sh.mats.metalA;
          sx = 1.3 + Math.random() * 1.2;
          sz = 1.2 + Math.random() * 1.1;
        }
      }

      const mesh = _takeGibMesh(geo, mat);
      const px = cx + (Math.random() - 0.5) * extX * 1.4;
      const py = Math.max(prop.y + 0.12, cy + (Math.random() - 0.4) * extY * 1.2);
      const pz = cz + (Math.random() - 0.5) * extZ * 1.4;
      mesh.position.set(px, py, pz);
      mesh.rotation.set(Math.random() * TAU, Math.random() * TAU, Math.random() * TAU);
      mesh.scale.set(sx, sy, sz);
      root.add(mesh);

      // Outward burst + directional shot/explosion impulse
      let ox = px - cx, oy = py - cy + 0.25, oz = pz - cz;
      const oLen = Math.hypot(ox, oy, oz) || 1;
      ox /= oLen; oy /= oLen; oz /= oLen;
      const burst = (1.6 + Math.random() * 2.8) * (preset.explosive ? 1.85 : 1.0);

      _activeGibs.push({
        mesh,
        vx: ox * burst + dirX * force * (0.5 + Math.random() * 0.6),
        vy: Math.max(1.8, oy * burst + dirY * force * 0.3 + 2.2 + Math.random() * (preset.explosive ? 5.2 : 2.6)),
        vz: oz * burst + dirZ * force * (0.5 + Math.random() * 0.6),
        avx: (Math.random() - 0.5) * 14,
        avy: (Math.random() - 0.5) * 14,
        avz: (Math.random() - 0.5) * 14,
        bounce: preset.bounce || 0.32,
        floor: prop.floor || 0,
        halfH: 0.06 * sy,
        life: 16.0 + Math.random() * 6.0,
        settled: false,
      });
    }
  }

  function _triggerExplosiveDetonation(prop, preset) {
    const pos = new T.Vector3(prop.cx, prop.cy, prop.cz);
    const rad = preset.blastRadius || 6.5;
    const dmg = preset.blastDmg || 180;
    try {
      if (typeof spill === 'function') spill(pos, rad * 0.58);
      if (typeof fragments === 'function') fragments(pos);
      if (typeof spark === 'function') spark(pos, null, true);
      if (typeof shockWave === 'function') shockWave(pos);
    } catch (e) {}

    // Damage nearby NPCs in blast radius
    try {
      const targets = [];
      if (typeof enemy !== 'undefined' && Array.isArray(enemy)) targets.push(...enemy);
      if (typeof clones !== 'undefined' && Array.isArray(clones)) targets.push(...clones);
      for (let i = 0; i < targets.length; i++) {
        const a = targets[i];
        if (!a || a.hp <= 0 || a.dead) continue;
        const d = Math.hypot(a.x - pos.x, a.z - pos.z);
        if (d < rad && typeof hit === 'function') {
          const falloff = 1 - d / rad;
          hit(a, 1, Math.round(dmg * falloff * 0.75), true, false);
        }
      }
    } catch (e) {}

    // Chain-react nearby destructible props (excluding self, already marked destroyed)
    blast(pos, rad, dmg * 0.85, prop.floor || 0);
  }

  function _destroyProp(prop, hitPoint, hitDir, isBlast) {
    if (!prop || prop.destroyed) return;
    prop.destroyed = true;
    prop.hp = 0;

    // 1. Remove contoured hitbox immediately so player & bullets pass straight through!
    if (global.BlackRainHitboxes && typeof global.BlackRainHitboxes.removeByOwner === 'function') {
      global.BlackRainHitboxes.removeByOwner(prop.id, prop.floor);
    }

    // 2. Hide / detach intact mesh OR zero out its InstancedBatcher slot
    if (prop.mesh) {
      prop.mesh.visible = false;
      if (prop.mesh.parent) prop.mesh.parent.remove(prop.mesh);
    }
    if (prop.instBatcher && prop.instKey != null && prop.instIdx >= 0) {
      prop.instBatcher.hideInstance(prop.instKey, prop.instIdx);
    }

    // 3. Impact puff + sound + physical gibs
    const preset = MAT_PRESETS[prop.material] || MAT_PRESETS.wood;
    const center = new T.Vector3(prop.cx, prop.cy, prop.cz);
    if (typeof spawnMaterialImpact === 'function') {
      spawnMaterialImpact(hitPoint || center, new T.Vector3(0, 1, 0), preset.hitMat || 'wood', prop.floor || 0, false);
    }
    _playHitAudio(prop.material, true, center);
    _spawnGibs(prop, hitPoint, hitDir, isBlast);

    // 4. Explosive barrel / vehicle GMod detonation
    if (preset.explosive) {
      _triggerExplosiveDetonation(prop, preset);
    }

    if (typeof prop.onDestroy === 'function') {
      try { prop.onDestroy(prop); } catch (e) {}
    }
  }

  function registerProp(opts) {
    const id = 'dprop_' + (_nextPropId++);
    const material = opts.material || 'wood';
    const preset = MAT_PRESETS[material] || MAT_PRESETS.wood;
    const maxHp = opts.hp != null ? opts.hp : preset.hp;
    const x = opts.x || 0, y = opts.y || 0, z = opts.z || 0;
    const yaw = opts.yaw || 0;
    const scale = opts.scale != null ? opts.scale : 1;
    const floor = opts.floor || 0;

    // Build true contoured 3D hitbox automatically from parts!
    let shape = null;
    if (opts.parts && global.BlackRainHitboxes && typeof global.BlackRainHitboxes.addMeshHitbox === 'function') {
      shape = global.BlackRainHitboxes.addMeshHitbox({
        parts: opts.parts,
        x, y, z, yaw, scale,
        kind: opts.kind || 'vault',
        mat: preset.hitMat || 'concrete',
        floor,
        tag: opts.tag || ('dest_' + material),
        ownerId: id,
        excludeMats: opts.excludeMats || ['foliage'],
      });
    }

    const cx = shape ? (shape.minX + shape.maxX) * 0.5 : x;
    const cy = shape ? (shape.minY + shape.maxY) * 0.5 : y + 0.5;
    const cz = shape ? (shape.minZ + shape.maxZ) * 0.5 : z;
    const extX = shape ? (shape.maxX - shape.minX) * 0.5 : 0.6;
    const extY = shape ? (shape.maxY - shape.minY) * 0.5 : 0.5;
    const extZ = shape ? (shape.maxZ - shape.minZ) * 0.5 : 0.6;

    const prop = {
      id,
      mesh: opts.mesh || null,
      instBatcher: opts.instBatcher || null,
      instKey: opts.instKey != null ? opts.instKey : null,
      instIdx: opts.instIdx != null ? opts.instIdx : -1,
      shape,
      material,
      hp: maxHp,
      maxHp,
      x, y, z, yaw, scale,
      cx, cy, cz, extX, extY, extZ,
      floor,
      tag: opts.tag || '',
      destroyed: false,
      shakeT: 0,
      shakeAmp: 0,
      shakeDirX: 0,
      shakeDirZ: 0,
      fireTimer: 0,
      onDestroy: opts.onDestroy || null,
    };
    _propsById.set(id, prop);
    _activeProps.push(prop);
    return prop;
  }

  function damageProp(prop, amount, hitPoint, hitDir, isBlast) {
    if (!prop || prop.destroyed || amount <= 0) return false;
    prop.hp -= amount;

    // Physical recoil / shake feedback on hit (GMod tactile feel)
    prop.shakeT = 0.22;
    prop.shakeAmp = Math.min(0.14, 0.04 + (amount / prop.maxHp) * 0.14);
    if (hitDir) {
      prop.shakeDirX = hitDir.x;
      prop.shakeDirZ = hitDir.z;
    }

    if (prop.hp <= 0) {
      _destroyProp(prop, hitPoint, hitDir, isBlast);
      return true;
    }

    _playHitAudio(prop.material, false, hitPoint || new T.Vector3(prop.cx, prop.cy, prop.cz));
    return false;
  }

  function damageByShape(shape, amount, hitPoint, hitDir, isBlast) {
    if (!shape || !shape.ownerId) return false;
    const prop = _propsById.get(shape.ownerId);
    if (!prop || prop.destroyed) return false;
    return damageProp(prop, amount, hitPoint, hitDir, isBlast);
  }

  function blast(origin, radius, maxDamage, floor) {
    if (!origin) return 0;
    const fl = floor || 0;
    const rad = radius || 5.5;
    const dmg = maxDamage || 160;
    let affected = 0;
    // Snapshot list because explosive barrels can chain-react
    const list = _activeProps.slice();
    for (let i = 0; i < list.length; i++) {
      const prop = list[i];
      if (!prop || prop.destroyed || prop.floor !== fl) continue;
      const dx = prop.cx - origin.x;
      const dy = prop.cy - origin.y;
      const dz = prop.cz - origin.z;
      const d = Math.hypot(dx, dy, dz);
      if (d > rad + Math.max(prop.extX, prop.extZ)) continue;
      const falloff = Math.max(0.15, 1 - d / (rad + 0.5));
      const inv = 1 / (d || 1);
      const dir = { x: dx * inv, y: Math.max(0.25, dy * inv), z: dz * inv };
      damageProp(prop, dmg * falloff, new T.Vector3(prop.cx, prop.cy, prop.cz), dir, true);
      affected++;
    }
    return affected;
  }

  function tick(dt) {
    if (!dt || dt <= 0) return;
    const step = Math.min(dt, 0.05);

    // 1. Update hit-shake recoils & damaged-vehicle fire
    for (let i = 0; i < _activeProps.length; i++) {
      const prop = _activeProps[i];
      if (!prop || prop.destroyed || !prop.mesh) continue;
      if (prop.shakeT > 0) {
        prop.shakeT = Math.max(0, prop.shakeT - step);
        const k = (prop.shakeT / 0.22);
        const osc = Math.sin(k * PI * 4.0) * k * prop.shakeAmp;
        prop.mesh.rotation.z = osc * (prop.shakeDirX || 0.7);
        prop.mesh.rotation.x = osc * (prop.shakeDirZ || 0.7);
        if (prop.shakeT === 0) {
          prop.mesh.rotation.x = 0;
          prop.mesh.rotation.z = 0;
        }
      }
      // Burning vehicle warning stage (< 45% HP)
      if (prop.material === 'vehicle' && prop.hp < prop.maxHp * 0.45 && prop.hp > 0) {
        prop.fireTimer -= step;
        if (prop.fireTimer <= 0) {
          prop.fireTimer = 0.16;
          if (typeof spark === 'function') {
            spark(new T.Vector3(prop.cx + (Math.random() - 0.5) * 0.8, prop.cy + 0.35, prop.cz + (Math.random() - 0.5) * 0.8), null, false);
          }
        }
      }
    }

    // 2. Update physical gibs (gravity, floor bounce, tumbling spin, fade/recycle)
    for (let i = _activeGibs.length - 1; i >= 0; i--) {
      const g = _activeGibs[i];
      g.life -= step;
      if (g.life <= 0) {
        _recycleGib(i);
        continue;
      }
      // Smooth sink during final 1.2 seconds
      if (g.life < 1.2) {
        g.mesh.position.y -= step * 0.22;
        continue;
      }
      if (g.settled) continue;

      g.vy += GRAVITY * step;
      const m = g.mesh;
      m.position.x += g.vx * step;
      m.position.y += g.vy * step;
      m.position.z += g.vz * step;

      m.rotation.x += g.avx * step;
      m.rotation.y += g.avy * step;
      m.rotation.z += g.avz * step;

      const groundY = (g.floor === 0 && typeof terrainY === 'function') ? terrainY(m.position.x, m.position.z) : 0;
      const minY = groundY + g.halfH;
      if (m.position.y <= minY) {
        m.position.y = minY;
        if (Math.abs(g.vy) > 0.75) {
          g.vy = -g.vy * g.bounce;
          g.vx *= 0.68;
          g.vz *= 0.68;
          g.avx *= 0.62;
          g.avy *= 0.62;
          g.avz *= 0.62;
        } else {
          g.vy = 0;
          g.vx *= 0.72;
          g.vz *= 0.72;
          g.avx *= 0.5;
          g.avy *= 0.5;
          g.avz *= 0.5;
          if (g.vx * g.vx + g.vz * g.vz < 0.015) {
            g.vx = g.vy = g.vz = 0;
            g.avx = g.avy = g.avz = 0;
            g.settled = true;
            if (g.mesh) { g.mesh.updateMatrixWorld(true); g.mesh.matrixAutoUpdate = false; }
          }
        }
      }
    }
  }

  function getPropMeshes() {
    const out = [];
    for (let i = 0; i < _activeProps.length; i++) {
      if (_activeProps[i] && _activeProps[i].mesh) out.push(_activeProps[i].mesh);
    }
    return out;
  }

  function prewarm() {
    const sh = _getShared();
    const matList = Object.values(sh.mats);
    const out = [];
    for (let i = 0; i < matList.length; i++) {
      const m = new T.Mesh(sh.geos.woodPlank, matList[i]);
      m.position.set(0, -50, 0);
      m.scale.setScalar(0.001);
      m.frustumCulled = false;
      out.push(m);
    }
    return out;
  }

  function clearAll() {
    for (let i = _activeGibs.length - 1; i >= 0; i--) {
      _recycleGib(i);
    }
    _propsById.clear();
    _activeProps.length = 0;
    if (_gibRoot && _gibRoot.parent) {
      _gibRoot.parent.remove(_gibRoot);
      _gibRoot = null;
    }
  }

  function getStats() {
    let intact = 0, destroyed = 0;
    for (let i = 0; i < _activeProps.length; i++) {
      if (_activeProps[i].destroyed) destroyed++;
      else intact++;
    }
    return { totalProps: _activeProps.length, intact, destroyed, activeGibs: _activeGibs.length, pooledGibs: _gibPool.length };
  }

  global.BlackRainDestructible = {
    registerProp,
    damageProp,
    damageByShape,
    blast,
    tick,
    prewarm,
    getPropMeshes,
    clearAll,
    getStats,
    MAT_PRESETS,
  };
})(typeof window !== 'undefined' ? window : globalThis);
