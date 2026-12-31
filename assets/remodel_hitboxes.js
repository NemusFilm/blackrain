'use strict';
// BlackRain v0.29 — Shape-Accurate Compound Hitbox & Spatial-Hash Raycast System
// Supports Oriented Bounding Boxes (OBB), Cylinders, and Capsules aligned 1-to-1 with remodeled meshes.
// Bullets & character movement pass cleanly through car windows, under chassis, through window frames,
// DOT embrasures, stair balusters, and under tables/chairs/cots.

(function(global) {
  const CELL_SIZE = 4.0;

  function makeFloorStore() {
    return { shapes: [], grid: new Map(), nextId: 1 };
  }

  const floors = [makeFloorStore(), makeFloorStore()];

  function getStore(floor) {
    return floors[floor ? 1 : 0];
  }

  function cellKey(cx, cz) { return cx + ',' + cz; }

  let _onChangeCb = null;
  function setOnChange(cb) { _onChangeCb = typeof cb === 'function' ? cb : null; }
  function _notifyChange() { if (_onChangeCb) { try { _onChangeCb(); } catch (e) {} } }

  function removeFromGrid(store, shape) {
    const x0 = Math.floor(shape.minX / CELL_SIZE);
    const x1 = Math.floor(shape.maxX / CELL_SIZE);
    const z0 = Math.floor(shape.minZ / CELL_SIZE);
    const z1 = Math.floor(shape.maxZ / CELL_SIZE);
    for (let cx = x0; cx <= x1; cx++) {
      for (let cz = z0; cz <= z1; cz++) {
        const key = cellKey(cx, cz);
        const bucket = store.grid.get(key);
        if (!bucket) continue;
        const idx = bucket.indexOf(shape);
        if (idx >= 0) bucket.splice(idx, 1);
        if (bucket.length === 0) store.grid.delete(key);
      }
    }
  }

  function removeShape(shape) {
    if (!shape || shape.disabled) return false;
    shape.disabled = true;
    const store = getStore(shape.floor || 0);
    const idx = store.shapes.indexOf(shape);
    if (idx >= 0) store.shapes.splice(idx, 1);
    removeFromGrid(store, shape);
    _notifyChange();
    return true;
  }

  function removeByOwner(ownerId, floor) {
    if (ownerId == null) return 0;
    let removed = 0;
    const floorList = floor != null ? [floor] : [0, 1];
    for (const fl of floorList) {
      const store = getStore(fl);
      for (let i = store.shapes.length - 1; i >= 0; i--) {
        const s = store.shapes[i];
        if (s && s.ownerId === ownerId) {
          s.disabled = true;
          store.shapes.splice(i, 1);
          removeFromGrid(store, s);
          removed++;
        }
      }
    }
    if (removed > 0) _notifyChange();
    return removed;
  }

  function insertIntoGrid(store, shape) {
    const x0 = Math.floor(shape.minX / CELL_SIZE), x1 = Math.floor(shape.maxX / CELL_SIZE);
    const z0 = Math.floor(shape.minZ / CELL_SIZE), z1 = Math.floor(shape.maxZ / CELL_SIZE);
    for (let cx = x0; cx <= x1; cx++) {
      for (let cz = z0; cz <= z1; cz++) {
        const k = cellKey(cx, cz);
        let bucket = store.grid.get(k);
        if (!bucket) { bucket = []; store.grid.set(k, bucket); }
        bucket.push(shape);
      }
    }
  }

  // ---- Primitive Constructors ----

  function addOBB(opts) {
    const store = getStore(opts.floor || 0);
    const yaw = opts.yaw || 0;
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const hx = opts.w != null ? opts.w * 0.5 : (opts.hx != null ? opts.hx : 0.5);
    const hy = opts.h != null ? opts.h * 0.5 : (opts.hy != null ? opts.hy : 0.5);
    const hz = opts.d != null ? opts.d * 0.5 : (opts.hz != null ? opts.hz : 0.5);
    const ex = Math.abs(c) * hx + Math.abs(s) * hz;
    const ez = Math.abs(s) * hx + Math.abs(c) * hz;
    const shape = {
      id: store.nextId++,
      type: 'obb',
      x: opts.x, y: opts.y, z: opts.z,
      hx, hy, hz,
      yaw, cos: c, sin: s,
      minX: opts.x - ex, maxX: opts.x + ex,
      minY: opts.y - hy, maxY: opts.y + hy,
      minZ: opts.z - ez, maxZ: opts.z + ez,
      kind: opts.kind || 'wall',
      mat: opts.mat || 'concrete',
      tag: opts.tag || '',
      floor: opts.floor || 0,
      ownerId: opts.ownerId != null ? opts.ownerId : null,
    };
    store.shapes.push(shape);
    insertIntoGrid(store, shape);
    return shape;
  }

  function addCylinder(opts) {
    const store = getStore(opts.floor || 0);
    const r = opts.r || 0.3, hy = (opts.h || 1) * 0.5;
    const shape = {
      id: store.nextId++,
      type: 'cyl',
      x: opts.x, y: opts.y, z: opts.z,
      r, hy,
      minX: opts.x - r, maxX: opts.x + r,
      minY: opts.y - hy, maxY: opts.y + hy,
      minZ: opts.z - r, maxZ: opts.z + r,
      kind: opts.kind || 'vault',
      mat: opts.mat || 'metal',
      tag: opts.tag || '',
    };
    store.shapes.push(shape);
    insertIntoGrid(store, shape);
    return shape;
  }

  function addCapsuleH(opts) {
    // Horizontal capsule (for felled logs, fallen poles, pipes)
    const store = getStore(opts.floor || 0);
    const yaw = opts.yaw || 0;
    const hl = Math.max(0.01, (opts.len || 2) * 0.5 - (opts.r || 0.2));
    const dx = Math.cos(yaw) * hl, dz = Math.sin(yaw) * hl;
    const r = opts.r || 0.2;
    const shape = {
      id: store.nextId++,
      type: 'capsuleH',
      x: opts.x, y: opts.y, z: opts.z,
      ax: opts.x - dx, az: opts.z - dz,
      bx: opts.x + dx, bz: opts.z + dz,
      r,
      minX: Math.min(opts.x - dx, opts.x + dx) - r,
      maxX: Math.max(opts.x - dx, opts.x + dx) + r,
      minY: opts.y - r, maxY: opts.y + r,
      minZ: Math.min(opts.z - dz, opts.z + dz) - r,
      maxZ: Math.max(opts.z - dz, opts.z + dz) + r,
      kind: opts.kind || 'vault',
      mat: opts.mat || 'wood',
      tag: opts.tag || '',
    };
    store.shapes.push(shape);
    insertIntoGrid(store, shape);
    return shape;
  }

  // ---- True Contoured 3D Triangle-Mesh Hitbox ----
  function addMeshHitbox(opts) {
    const store = getStore(opts.floor || 0);
    const ox = opts.x || 0, oy = opts.y || 0, oz = opts.z || 0;
    const yaw = opts.yaw || 0;
    const sc = opts.scale != null ? opts.scale : 1;
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const exclude = opts.excludeMats || ['foliage'];
    const parts = opts.parts || {};

    let totalTris = 0;
    const geoList = [];
    for (const [matKey, geo] of Object.entries(parts)) {
      if (!geo || !geo.attributes || !geo.attributes.position) continue;
      if (exclude.indexOf(matKey) >= 0) continue;
      const idx = geo.index;
      const triCount = idx ? Math.floor(idx.count / 3) : Math.floor(geo.attributes.position.count / 3);
      if (triCount > 0) {
        geoList.push({ geo, matKey, triCount });
        totalTris += triCount;
      }
    }
    if (totalTris === 0) return null;

    const tris = new Float32Array(totalTris * 9);
    const norms = new Float32Array(totalTris * 3);
    const triBounds = new Float32Array(totalTris * 6);
    let minX = Infinity, maxX = -Infinity;
    let minY = Infinity, maxY = -Infinity;
    let minZ = Infinity, maxZ = -Infinity;
    let ti = 0;

    for (let g = 0; g < geoList.length; g++) {
      const { geo } = geoList[g];
      const pos = geo.attributes.position;
      const idx = geo.index;
      const nTri = geoList[g].triCount;

      for (let t = 0; t < nTri; t++) {
        const i0 = idx ? idx.getX(t * 3) : t * 3;
        const i1 = idx ? idx.getX(t * 3 + 1) : t * 3 + 1;
        const i2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;

        const lx0 = pos.getX(i0) * sc, ly0 = pos.getY(i0) * sc, lz0 = pos.getZ(i0) * sc;
        const lx1 = pos.getX(i1) * sc, ly1 = pos.getY(i1) * sc, lz1 = pos.getZ(i1) * sc;
        const lx2 = pos.getX(i2) * sc, ly2 = pos.getY(i2) * sc, lz2 = pos.getZ(i2) * sc;

        const ax = ox + lx0 * c + lz0 * s, ay = oy + ly0, az = oz - lx0 * s + lz0 * c;
        const bx = ox + lx1 * c + lz1 * s, by = oy + ly1, bz = oz - lx1 * s + lz1 * c;
        const cx = ox + lx2 * c + lz2 * s, cy = oy + ly2, cz = oz - lx2 * s + lz2 * c;

        const e1x = bx - ax, e1y = by - ay, e1z = bz - az;
        const e2x = cx - ax, e2y = cy - ay, e2z = cz - az;
        let nx = e1y * e2z - e1z * e2y;
        let ny = e1z * e2x - e1x * e2z;
        let nz = e1x * e2y - e1y * e2x;
        const nLen = Math.hypot(nx, ny, nz);
        if (nLen < 1e-7) continue;
        nx /= nLen; ny /= nLen; nz /= nLen;

        const o9 = ti * 9;
        tris[o9] = ax; tris[o9 + 1] = ay; tris[o9 + 2] = az;
        tris[o9 + 3] = bx; tris[o9 + 4] = by; tris[o9 + 5] = bz;
        tris[o9 + 6] = cx; tris[o9 + 7] = cy; tris[o9 + 8] = cz;

        const o3 = ti * 3;
        norms[o3] = nx; norms[o3 + 1] = ny; norms[o3 + 2] = nz;

        const tMinX = ax < bx ? (ax < cx ? ax : cx) : (bx < cx ? bx : cx);
        const tMaxX = ax > bx ? (ax > cx ? ax : cx) : (bx > cx ? bx : cx);
        const tMinY = ay < by ? (ay < cy ? ay : cy) : (by < cy ? by : cy);
        const tMaxY = ay > by ? (ay > cy ? ay : cy) : (by > cy ? by : cy);
        const tMinZ = az < bz ? (az < cz ? az : cz) : (bz < cz ? bz : cz);
        const tMaxZ = az > bz ? (az > cz ? az : cz) : (bz > cz ? bz : cz);

        const o6 = ti * 6;
        triBounds[o6] = tMinX; triBounds[o6 + 1] = tMaxX;
        triBounds[o6 + 2] = tMinY; triBounds[o6 + 3] = tMaxY;
        triBounds[o6 + 4] = tMinZ; triBounds[o6 + 5] = tMaxZ;

        if (tMinX < minX) minX = tMinX; if (tMaxX > maxX) maxX = tMaxX;
        if (tMinY < minY) minY = tMinY; if (tMaxY > maxY) maxY = tMaxY;
        if (tMinZ < minZ) minZ = tMinZ; if (tMaxZ > maxZ) maxZ = tMaxZ;
        ti++;
      }
    }

    if (ti === 0) return null;
    const finalTris = ti === totalTris ? tris : tris.subarray(0, ti * 9);
    const finalNorms = ti === totalTris ? norms : norms.subarray(0, ti * 3);
    const finalBounds = ti === totalTris ? triBounds : triBounds.subarray(0, ti * 6);

    const shape = {
      id: store.nextId++,
      type: 'trimesh',
      x: ox, y: oy, z: oz,
      yaw, scale: sc,
      triCount: ti,
      tris: finalTris,
      norms: finalNorms,
      triBounds: finalBounds,
      minX, maxX, minY, maxY, minZ, maxZ,
      kind: opts.kind || 'vault',
      mat: opts.mat || 'concrete',
      tag: opts.tag || '',
      floor: opts.floor || 0,
      ownerId: opts.ownerId != null ? opts.ownerId : null,
    };
    store.shapes.push(shape);
    insertIntoGrid(store, shape);
    return shape;
  }

  // Transform local offset (lx, ly, lz) by object world pos + yaw
  function localToWorld(ox, oy, oz, yaw, lx, ly, lz) {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    return {
      x: ox + lx * c + lz * s,
      y: oy + ly,
      z: oz - lx * s + lz * c,
    };
  }

  // ---- Compound Shape-Accurate Object Hitbox Builders ----

  let _cachedCarParts = null;
  function addWreckCarHitbox(x, y, z, yaw, floor, ownerId) {
    if (global.BlackRainModels && typeof global.BlackRainModels.buildWreckCar === 'function') {
      if (!_cachedCarParts) _cachedCarParts = global.BlackRainModels.buildWreckCar();
      const sh = addMeshHitbox({ parts: _cachedCarParts, x, y, z, yaw, scale: 1, kind: 'vault', mat: 'metal', floor, tag: 'wreck_car', ownerId });
      if (sh) return [sh];
    }
    return _addWreckCarHitboxFallback(x, y, z, yaw, floor);
  }
  function _addWreckCarHitboxFallback(x, y, z, yaw, floor) {
    const out = [];
    const part = (lx, ly, lz, w, h, d, kind, tag) => {
      const p = localToWorld(x, y, z, yaw, lx, ly, lz);
      out.push(addOBB({ x: p.x, y: p.y, z: p.z, w, h, d, yaw, kind: kind || 'vault', mat: 'metal', floor, tag }));
    };
    // Lower chassis & wheel wells (y = 0.22..0.70 -> leaves under-chassis gap!)
    part(0, 0.46, 0, 1.88, 0.48, 4.28, 'vault', 'car_chassis');
    // Front hood / engine block
    part(0, 0.78, 1.42, 1.74, 0.24, 1.38, 'vault', 'car_hood');
    // Rear trunk deck
    part(0, 0.78, -1.48, 1.76, 0.24, 1.12, 'vault', 'car_trunk');
    // Roof panel (y = 1.31..1.42 -> cabin y = 0.70..1.31 is OPEN for bullets!)
    part(0, 1.36, -0.18, 1.62, 0.11, 1.98, 'wall', 'car_roof');
    // 6 thin A/B/C pillars
    for (const s of [-1, 1]) {
      for (const [pz, nm] of [[0.72, 'A'], [-0.16, 'B'], [-1.04, 'C']]) {
        part(s * 0.78, 1.04, pz, 0.09, 0.62, 0.10, 'wall', 'car_pillar_' + nm);
      }
    }
    return out;
  }

  function addWindowWallHitbox(x, y, z, wallW, wallH, wallD, winW, winH, sillH, yaw, floor, mat) {
    const out = [];
    const m = mat || 'concrete';
    const part = (lx, ly, lz, w, h, d, kind, tag) => {
      if (w <= 0.02 || h <= 0.02) return;
      const p = localToWorld(x, y, z, yaw, lx, ly, lz);
      out.push(addOBB({ x: p.x, y: p.y, z: p.z, w, h, d, yaw, kind, mat: m, floor, tag }));
    };
    const sideW = Math.max(0.05, (wallW - winW) * 0.5);
    const lintelH = Math.max(0.05, wallH - sillH - winH);
    // Sill below window
    part(0, sillH * 0.5, 0, wallW, sillH, wallD, 'vault', 'win_sill');
    // Lintel above window
    part(0, sillH + winH + lintelH * 0.5, 0, wallW, lintelH, wallD, 'wall', 'win_lintel');
    // Left & right jambs (center window area is completely open!)
    part(-(winW * 0.5 + sideW * 0.5), sillH + winH * 0.5, 0, sideW, winH, wallD, 'wall', 'win_jamb_L');
    part(+(winW * 0.5 + sideW * 0.5), sillH + winH * 0.5, 0, sideW, winH, wallD, 'wall', 'win_jamb_R');
    return out;
  }

  function addDotEmbrasureHitbox(x, y, z, w, wallH, d, slitW, slitH, sillH, yaw, floor) {
    // Concrete bunker wall with open stepped anti-ricochet firing slit
    return addWindowWallHitbox(x, y, z, w, wallH, d, slitW, slitH, sillH, yaw, floor, 'concrete');
  }

  function addJerseyBarrierHitbox(x, y, z, yaw, floor) {
    // 3-tier tapered OBB matching exact 55°/10° sloped New Jersey profile
    return [
      addOBB({ x, y: y + 0.14, z, w: 2.44, h: 0.28, d: 0.64, yaw, kind: 'vault', mat: 'concrete', floor, tag: 'jersey_base' }),
      addOBB({ x, y: y + 0.48, z, w: 2.42, h: 0.40, d: 0.34, yaw, kind: 'vault', mat: 'concrete', floor, tag: 'jersey_mid' }),
      addOBB({ x, y: y + 0.79, z, w: 2.40, h: 0.22, d: 0.22, yaw, kind: 'vault', mat: 'concrete', floor, tag: 'jersey_top' }),
    ];
  }

  function addSandbagWallHitbox(x, y, z, len, yaw, rows, floor) {
    const h = (rows || 3) * 0.25 + 0.06;
    return [
      addOBB({ x, y: y + h * 0.5, z, w: len, h, d: 0.56, yaw, kind: 'vault', mat: 'dirt', floor, tag: 'sandbag_wall' }),
    ];
  }

  function addSandbagArcHitbox(x, y, z, yaw, radius, segs, height, floor) {
    const out = [];
    const N = segs || 3;
    const R = radius || 1.15;
    const H = height || 1.02;
    for (let i = 0; i < N; i++) {
      const a = yaw + (i - (N - 1) * 0.5) * 0.58;
      const sx = x + Math.sin(a) * R;
      const sz = z + Math.cos(a) * R;
      out.push(addOBB({ x: sx, y: y + H * 0.5, z: sz, w: 1.25, h: H, d: 0.54, yaw: a, kind: 'vault', mat: 'dirt', floor, tag: 'sandbag_nest' }));
    }
    return out;
  }

  function addStairFlightHitbox(x, y, z, steps, w, h, d, yaw, floor) {
    const out = [];
    const N = steps || 18, stepH = h / N, stepD = d / N;
    for (let k = 0; k < N; k++) {
      const ly = (k + 1) * stepH * 0.5;
      const lz = (d * 0.5) - (k + 0.5) * stepD;
      const p = localToWorld(x, y, z, yaw, 0, ly, lz);
      out.push(addOBB({ x: p.x, y: p.y, z: p.z, w, h: (k + 1) * stepH, d: stepD, yaw, kind: 'stair', mat: 'concrete', floor, tag: 'stair_step' }));
      if (k % 3 === 0) {
        for (const s of [-1, 1]) {
          const bp = localToWorld(x, y, z, yaw, s * (w * 0.47), (k + 1) * stepH + 0.45, lz);
          out.push(addCylinder({ x: bp.x, y: bp.y, z: bp.z, r: 0.03, h: 0.90, kind: 'rail', mat: 'metal', floor, tag: 'baluster' }));
        }
      }
    }
    return out;
  }

  function addBarrelClusterHitbox(drums, floor) {
    // drums: Array<{ x, y, z, r?, h?, horizontal?, yaw? }>
    const out = [];
    for (const d of drums) {
      if (d.horizontal || d.fallen) {
        out.push(addCapsuleH({ x: d.x, y: d.y + (d.r || 0.28), z: d.z, len: d.h || 0.88, r: d.r || 0.28, yaw: d.yaw || 0, kind: 'vault', mat: 'metal', floor, tag: 'drum_h' }));
      } else {
        out.push(addCylinder({ x: d.x, y: d.y + (d.h || 0.89) * 0.5, z: d.z, r: d.r || 0.29, h: d.h || 0.89, kind: 'vault', mat: 'metal', floor, tag: 'drum' }));
      }
    }
    return out;
  }

  function addBoulderHitbox(x, y, z, rx, ry, rz, yaw, floor) {
    // Layered cylinder/OBB profile matching rounded rock base + narrower crown
    const rBase = Math.max(rx, rz) * 0.88;
    const rTop = Math.max(rx, rz) * 0.58;
    return [
      addCylinder({ x, y: y + ry * 0.35, z, r: rBase, h: ry * 0.70, kind: 'vault', mat: 'concrete', floor, tag: 'boulder_base' }),
      addCylinder({ x, y: y + ry * 0.82, z, r: rTop, h: ry * 0.36, kind: 'vault', mat: 'concrete', floor, tag: 'boulder_top' }),
    ];
  }

  function addFelledLogHitbox(x, y, z, len, radius, yaw, floor) {
    return [addCapsuleH({ x, y: y + radius, z, len, r: radius, yaw, kind: 'vault', mat: 'wood', floor, tag: 'felled_log' })];
  }

  function addTableHitbox(x, y, z, yaw, floor) {
    // Tabletop + 4 legs (space underneath is open for bullets!)
    const out = [];
    const top = localToWorld(x, y, z, yaw, 0, 0.74, 0);
    out.push(addOBB({ x: top.x, y: top.y, z: top.z, w: 1.30, h: 0.08, d: 0.76, yaw, kind: 'vault', mat: 'wood', floor, tag: 'table_top' }));
    for (const sx of [-0.56, 0.56]) for (const sz of [-0.30, 0.30]) {
      const lp = localToWorld(x, y, z, yaw, sx, 0.36, sz);
      out.push(addCylinder({ x: lp.x, y: lp.y, z: lp.z, r: 0.035, h: 0.72, kind: 'wall', mat: 'wood', floor, tag: 'table_leg' }));
    }
    return out;
  }

  function addCotHitbox(x, y, z, yaw, floor) {
    // Mattress slab at y=0.28..0.44 (under-cot space open!)
    const p = localToWorld(x, y, z, yaw, 0, 0.36, 0);
    return [addOBB({ x: p.x, y: p.y, z: p.z, w: 0.90, h: 0.16, d: 1.90, yaw, kind: 'vault', mat: 'wood', floor, tag: 'cot' })];
  }

  function addAmmoCrateHitbox(x, y, z, yaw, floor) {
    return [addOBB({ x, y: y + 0.26, z, w: 0.82, h: 0.52, d: 0.52, yaw, kind: 'vault', mat: 'wood', floor, tag: 'ammo_crate' })];
  }

  function addKioskHitbox(x, y, z, yaw, floor) {
    return [
      addOBB({ x, y: y + 1.28, z, w: 2.54, h: 2.56, d: 1.68, yaw, kind: 'wall', mat: 'metal', floor, tag: 'kiosk_body' }),
      addOBB({ x, y: y + 2.64, z, w: 2.92, h: 0.16, d: 2.16, yaw, kind: 'wall', mat: 'metal', floor, tag: 'kiosk_roof' }),
    ];
  }

  function addBarricadeHitbox(x, y, z, w, h, yaw, floor) {
    return [
      addOBB({ x, y: y + h * 0.28, z, w, h: h * 0.56, d: 0.70, yaw, kind: 'vault', mat: 'concrete', floor, tag: 'barricade_base' }),
      addOBB({ x, y: y + h * 0.78, z, w, h: h * 0.44, d: 0.52, yaw, kind: 'vault', mat: 'concrete', floor, tag: 'barricade_top' }),
    ];
  }

  // ---- Exact Raycast Intersectors ----

  function rayOBB(ax, ay, az, dx, dy, dz, s) {
    // Transform ray into OBB local space
    const rx = ax - s.x, ry = ay - s.y, rz = az - s.z;
    const ox = rx * s.cos - rz * s.sin;
    const oz = rx * s.sin + rz * s.cos;
    const ldx = dx * s.cos - dz * s.sin;
    const ldz = dx * s.sin + dz * s.cos;

    let tMin = 0, tMax = 1;
    let nx = 0, ny = 0, nz = 0;

    // X slab
    if (Math.abs(ldx) < 1e-8) {
      if (ox < -s.hx || ox > s.hx) return null;
    } else {
      let t1 = (-s.hx - ox) / ldx, t2 = (s.hx - ox) / ldx, sign = -1;
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; sign = 1; }
      if (t1 > tMin) { tMin = t1; nx = sign; ny = 0; nz = 0; }
      if (t2 < tMax) tMax = t2;
      if (tMin > tMax) return null;
    }
    // Y slab
    if (Math.abs(dy) < 1e-8) {
      if (ry < -s.hy || ry > s.hy) return null;
    } else {
      let t1 = (-s.hy - ry) / dy, t2 = (s.hy - ry) / dy, sign = -1;
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; sign = 1; }
      if (t1 > tMin) { tMin = t1; nx = 0; ny = sign; nz = 0; }
      if (t2 < tMax) tMax = t2;
      if (tMin > tMax) return null;
    }
    // Z slab
    if (Math.abs(ldz) < 1e-8) {
      if (oz < -s.hz || oz > s.hz) return null;
    } else {
      let t1 = (-s.hz - oz) / ldz, t2 = (s.hz - oz) / ldz, sign = -1;
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; sign = 1; }
      if (t1 > tMin) { tMin = t1; nx = 0; ny = 0; nz = sign; }
      if (t2 < tMax) tMax = t2;
      if (tMin > tMax) return null;
    }
    if (tMin < 0 || tMin > 1) return null;
    // Rotate normal back to world space
    const wnx = nx * s.cos + nz * s.sin;
    const wnz = -nx * s.sin + nz * s.cos;
    return { t: tMin, nx: wnx, ny, nz: wnz };
  }

  function rayCylinder(ax, ay, az, dx, dy, dz, s) {
    const ox = ax - s.x, oy = ay - s.y, oz = az - s.z;
    let bestT = 2, nx = 0, ny = 0, nz = 0;
    // Side surface: (ox + t*dx)^2 + (oz + t*dz)^2 = r^2
    const a = dx * dx + dz * dz;
    if (a > 1e-9) {
      const b = 2 * (ox * dx + oz * dz);
      const c = ox * ox + oz * oz - s.r * s.r;
      const disc = b * b - 4 * a * c;
      if (disc >= 0) {
        const sq = Math.sqrt(disc);
        const t = (-b - sq) / (2 * a);
        if (t >= 0 && t <= 1) {
          const py = oy + t * dy;
          if (py >= -s.hy && py <= s.hy) {
            bestT = t;
            const px = ox + t * dx, pz = oz + t * dz;
            const inv = 1 / (Math.hypot(px, pz) || 1);
            nx = px * inv; ny = 0; nz = pz * inv;
          }
        }
      }
    }
    // Top & bottom caps
    if (Math.abs(dy) > 1e-8) {
      for (const cap of [-1, 1]) {
        const t = (cap * s.hy - oy) / dy;
        if (t >= 0 && t < bestT && t <= 1) {
          const px = ox + t * dx, pz = oz + t * dz;
          if (px * px + pz * pz <= s.r * s.r) {
            bestT = t; nx = 0; ny = cap; nz = 0;
          }
        }
      }
    }
    return bestT <= 1 ? { t: bestT, nx, ny, nz } : null;
  }

  function rayCapsuleH(ax, ay, az, dx, dy, dz, s) {
    // Sample closest approach to horizontal segment AB (exact quadratic on segment + end spheres)
    const sx = s.bx - s.ax, sz = s.bz - s.az;
    const lenSq = sx * sx + sz * sz || 1;
    // Fast AABB reject first
    const r = s.r;
    // Iterative exact closest-point check along ray against capsule (3-step analytic + sphere caps)
    // Approximate via 2D/3D segment-ray distance: check 8 sample points along ray or solve quadratic in local frame
    const len = Math.sqrt(lenSq);
    const ux = sx / len, uz = sz / len; // capsule axis X
    const vx = -uz, vz = ux;            // perpendicular horizontal axis Z
    const ox = (ax - s.x) * ux + (az - s.z) * uz;
    const oz = (ax - s.x) * vx + (az - s.z) * vz;
    const oy = ay - s.y;
    const ldx = dx * ux + dz * uz;
    const ldz = dx * vx + dz * vz;
    const ldy = dy;
    const hl = len * 0.5;
    let bestT = 2, lnx = 0, lny = 0, lnz = 0;

    // Cylinder body along local X in [-hl, +hl]
    const qa = ldy * ldy + ldz * ldz;
    if (qa > 1e-9) {
      const qb = 2 * (oy * ldy + oz * ldz);
      const qc = oy * oy + oz * oz - r * r;
      const disc = qb * qb - 4 * qa * qc;
      if (disc >= 0) {
        const t = (-qb - Math.sqrt(disc)) / (2 * qa);
        if (t >= 0 && t <= 1) {
          const px = ox + t * ldx;
          if (px >= -hl && px <= hl) {
            bestT = t;
            const py = oy + t * ldy, pz = oz + t * ldz;
            const inv = 1 / (Math.hypot(py, pz) || 1);
            lnx = 0; lny = py * inv; lnz = pz * inv;
          }
        }
      }
    }
    // Two spherical end caps at local X = -hl, +hl
    const rayLenSq = ldx * ldx + ldy * ldy + ldz * ldz;
    if (rayLenSq > 1e-9) {
      for (const endX of [-hl, hl]) {
        const ex = ox - endX;
        const qb = 2 * (ex * ldx + oy * ldy + oz * ldz);
        const qc = ex * ex + oy * oy + oz * oz - r * r;
        const disc = qb * qb - 4 * rayLenSq * qc;
        if (disc >= 0) {
          const t = (-qb - Math.sqrt(disc)) / (2 * rayLenSq);
          if (t >= 0 && t < bestT && t <= 1) {
            bestT = t;
            const px = ex + t * ldx, py = oy + t * ldy, pz = oz + t * ldz;
            const inv = 1 / (Math.hypot(px, py, pz) || 1);
            lnx = px * inv; lny = py * inv; lnz = pz * inv;
          }
        }
      }
    }
    if (bestT > 1) return null;
    return { t: bestT, nx: lnx * ux + lnz * vx, ny: lny, nz: lnx * uz + lnz * vz };
  }

  // Exact Möller-Trumbore ray-segment vs contoured triangle mesh
  function rayTriMesh(ax, ay, az, dx, dy, dz, s, rMinX, rMaxX, rMinY, rMaxY, rMinZ, rMaxZ) {
    const tris = s.tris;
    const norms = s.norms;
    const tb = s.triBounds;
    const n = s.triCount;
    let bestT = 2.0;
    let bnx = 0, bny = 1, bnz = 0;

    for (let i = 0; i < n; i++) {
      const o6 = i * 6;
      if (tb[o6 + 1] < rMinX || tb[o6] > rMaxX ||
          tb[o6 + 3] < rMinY || tb[o6 + 2] > rMaxY ||
          tb[o6 + 5] < rMinZ || tb[o6 + 4] > rMaxZ) continue;

      const o9 = i * 9;
      const v0x = tris[o9],     v0y = tris[o9 + 1], v0z = tris[o9 + 2];
      const e1x = tris[o9 + 3] - v0x, e1y = tris[o9 + 4] - v0y, e1z = tris[o9 + 5] - v0z;
      const e2x = tris[o9 + 6] - v0x, e2y = tris[o9 + 7] - v0y, e2z = tris[o9 + 8] - v0z;

      const px = dy * e2z - dz * e2y;
      const py = dz * e2x - dx * e2z;
      const pz = dx * e2y - dy * e2x;
      const det = e1x * px + e1y * py + e1z * pz;
      if (det > -1e-8 && det < 1e-8) continue;

      const invDet = 1.0 / det;
      const tx = ax - v0x, ty = ay - v0y, tz = az - v0z;
      const u = (tx * px + ty * py + tz * pz) * invDet;
      if (u < -1e-5 || u > 1.00001) continue;

      const qx = ty * e1z - tz * e1y;
      const qy = tz * e1x - tx * e1z;
      const qz = tx * e1y - ty * e1x;
      const v = (dx * qx + dy * qy + dz * qz) * invDet;
      if (v < -1e-5 || u + v > 1.00001) continue;

      const t = (e2x * qx + e2y * qy + e2z * qz) * invDet;
      if (t >= 0 && t <= 1.0 && t < bestT) {
        bestT = t;
        const o3 = i * 3;
        bnx = norms[o3]; bny = norms[o3 + 1]; bnz = norms[o3 + 2];
      }
    }
    if (bestT > 1.0) return null;
    // Ensure normal faces against incoming ray so bullet decals sit flush outward
    if (bnx * dx + bny * dy + bnz * dz > 0) {
      bnx = -bnx; bny = -bny; bnz = -bnz;
    }
    return { t: bestT, nx: bnx, ny: bny, nz: bnz };
  }

  // Exact 2D closest-point-on-triangle distance squared in XZ plane
  function _ptTriDistSq2D(px, pz, ax, az, bx, bz, cx, cz) {
    // Check if point is inside triangle via barycentric / edge signs
    const d1 = (px - bx) * (az - bz) - (ax - bx) * (pz - bz);
    const d2 = (px - cx) * (bz - cz) - (bx - cx) * (pz - cz);
    const d3 = (px - ax) * (cz - az) - (cx - ax) * (pz - az);
    const hasNeg = (d1 < 0) || (d2 < 0) || (d3 < 0);
    const hasPos = (d1 > 0) || (d2 > 0) || (d3 > 0);
    if (!(hasNeg && hasPos)) return 0; // inside triangle!

    // Closest distance squared to the 3 edges
    let best = Infinity;
    const edges = [[ax, az, bx, bz], [bx, bz, cx, cz], [cx, cz, ax, az]];
    for (let k = 0; k < 3; k++) {
      const ex0 = edges[k][0], ez0 = edges[k][1], ex1 = edges[k][2], ez1 = edges[k][3];
      const sx = ex1 - ex0, sz = ez1 - ez0;
      const l2 = sx * sx + sz * sz;
      const t = l2 > 1e-9 ? Math.max(0, Math.min(1, ((px - ex0) * sx + (pz - ez0) * sz) / l2)) : 0;
      const dx = px - (ex0 + sx * t), dz = pz - (ez0 + sz * t);
      const d2e = dx * dx + dz * dz;
      if (d2e < best) best = d2e;
    }
    return best;
  }

  function collidesTriMesh(x, z, y, h, rad, s) {
    const y0 = y + 0.05;
    const y1 = y + h - 0.04;
    const x0 = x - rad, x1 = x + rad;
    const z0 = z - rad, z1 = z + rad;
    const radSq = rad * rad;
    const tris = s.tris;
    const tb = s.triBounds;
    const n = s.triCount;

    for (let i = 0; i < n; i++) {
      const o6 = i * 6;
      if (tb[o6 + 3] < y0 || tb[o6 + 2] > y1) continue;
      if (tb[o6 + 1] < x0 || tb[o6] > x1 || tb[o6 + 5] < z0 || tb[o6 + 4] > z1) continue;
      const o9 = i * 9;
      if (_ptTriDistSq2D(x, z, tris[o9], tris[o9 + 2], tris[o9 + 3], tris[o9 + 5], tris[o9 + 6], tris[o9 + 8]) < radSq) {
        return true;
      }
    }
    return false;
  }

  function queryCandidates(store, minX, maxX, minZ, maxZ) {
    const x0 = Math.floor(minX / CELL_SIZE), x1 = Math.floor(maxX / CELL_SIZE);
    const z0 = Math.floor(minZ / CELL_SIZE), z1 = Math.floor(maxZ / CELL_SIZE);
    const seen = new Set();
    const list = [];
    for (let cx = x0; cx <= x1; cx++) {
      for (let cz = z0; cz <= z1; cz++) {
        const bucket = store.grid.get(cellKey(cx, cz));
        if (!bucket) continue;
        for (let i = 0; i < bucket.length; i++) {
          const s = bucket[i];
          if (!seen.has(s.id)) { seen.add(s.id); list.push(s); }
        }
      }
    }
    return list;
  }

  function traceHitExact(A, B, floor) {
    const store = getStore(floor || 0);
    const dx = B.x - A.x, dy = B.y - A.y, dz = B.z - A.z;
    const minX = Math.min(A.x, B.x), maxX = Math.max(A.x, B.x);
    const minY = Math.min(A.y, B.y), maxY = Math.max(A.y, B.y);
    const minZ = Math.min(A.z, B.z), maxZ = Math.max(A.z, B.z);
    const candidates = queryCandidates(store, minX, maxX, minZ, maxZ);

    let bestT = 1.0, best = null, hitShape = null;
    for (let i = 0; i < candidates.length; i++) {
      const s = candidates[i];
      if (s.disabled || maxY < s.minY || minY > s.maxY || maxX < s.minX || minX > s.maxX || maxZ < s.minZ || minZ > s.maxZ) continue;
      let res = null;
      if (s.type === 'obb') res = rayOBB(A.x, A.y, A.z, dx, dy, dz, s);
      else if (s.type === 'cyl') res = rayCylinder(A.x, A.y, A.z, dx, dy, dz, s);
      else if (s.type === 'capsuleH') res = rayCapsuleH(A.x, A.y, A.z, dx, dy, dz, s);
      else if (s.type === 'trimesh') res = rayTriMesh(A.x, A.y, A.z, dx, dy, dz, s, minX, maxX, minY, maxY, minZ, maxZ);
      if (res && res.t < bestT) {
        bestT = res.t;
        best = res;
        hitShape = s;
      }
    }
    if (!best) return null;
    return {
      t: best.t,
      point: { x: A.x + dx * best.t, y: A.y + dy * best.t, z: A.z + dz * best.t },
      normal: { x: best.nx, y: best.ny, z: best.nz },
      shape: hitShape,
      matKind: hitShape.mat || 'concrete',
    };
  }

  function collidesExact(x, z, y, h, r, floor) {
    const store = getStore(floor || 0);
    const rad = r !== undefined ? r : 0.28;
    const candidates = queryCandidates(store, x - rad, x + rad, z - rad, z + rad);
    for (let i = 0; i < candidates.length; i++) {
      const s = candidates[i];
      if (s.disabled || y + h <= s.minY + 0.02 || y >= s.maxY - 0.02) continue;
      if (s.kind === 'stair' && typeof global.ramp === 'function') { const ry = global.ramp(x, z, 0.06, y); if (ry >= 0 && Math.abs(ry - y) < 0.36) continue; }
      if (s.type === 'obb') {
        const rx = x - s.x, rz = z - s.z;
        const lx = rx * s.cos - rz * s.sin;
        const lz = rx * s.sin + rz * s.cos;
        const cx = Math.max(-s.hx, Math.min(s.hx, lx));
        const cz = Math.max(-s.hz, Math.min(s.hz, lz));
        const d2 = (lx - cx) * (lx - cx) + (lz - cz) * (lz - cz);
        if (d2 < rad * rad) return s;
      } else if (s.type === 'cyl') {
        const d2 = (x - s.x) * (x - s.x) + (z - s.z) * (z - s.z);
        if (d2 < (s.r + rad) * (s.r + rad)) return s;
      } else if (s.type === 'capsuleH') {
        const sx = s.bx - s.ax, sz = s.bz - s.az;
        const l2 = sx * sx + sz * sz || 1;
        const t = Math.max(0, Math.min(1, ((x - s.ax) * sx + (z - s.az) * sz) / l2));
        const px = s.ax + sx * t, pz = s.az + sz * t;
        const d2 = (x - px) * (x - px) + (z - pz) * (z - pz);
        if (d2 < (s.r + rad) * (s.r + rad)) return s;
      } else if (s.type === 'trimesh') {
        if (collidesTriMesh(x, z, y, h, rad, s)) return s;
      }
    }
    return null;
  }

  // ---- True World-Space Contoured Triangle-Mesh Hitbox from THREE.Object3D / Group / Mesh ----
  function addObjectHitbox(rootObj, opts) {
    if (!rootObj || typeof THREE === 'undefined') return null;
    opts = opts || {};
    const store = getStore(opts.floor || 0);
    rootObj.updateMatrixWorld(true);

    const meshList = [];
    let totalTris = 0;
    rootObj.traverse(function(o) {
      if (!o || !o.isMesh || !o.geometry || !o.geometry.attributes || !o.geometry.attributes.position) return;
      if (o.userData && o.userData.noHitbox) return;
      let vis = true, cur = o;
      while (cur) { if (!cur.visible) { vis = false; break; } cur = cur.parent; }
      if (!vis) return;
      const mat = o.material;
      if (mat && !Array.isArray(mat)) {
        if (mat.transparent && mat.opacity < 0.35) return;
        if (mat.alphaTest && mat.alphaTest > 0.3) return;
      }
      const g = o.geometry;
      const idx = g.index;
      const nTri = idx ? Math.floor(idx.count / 3) : Math.floor(g.attributes.position.count / 3);
      if (nTri > 0) {
        meshList.push({ mesh: o, geo: g, nTri });
        totalTris += nTri;
      }
    });
    if (totalTris === 0) return null;

    const tris = new Float32Array(totalTris * 9);
    const norms = new Float32Array(totalTris * 3);
    const triBounds = new Float32Array(totalTris * 6);
    let minX = Infinity, maxX = -Infinity;
    let minY = Infinity, maxY = -Infinity;
    let minZ = Infinity, maxZ = -Infinity;
    let ti = 0;

    for (let m = 0; m < meshList.length; m++) {
      const { mesh, geo, nTri } = meshList[m];
      const pos = geo.attributes.position;
      const idx = geo.index;
      const e = mesh.matrixWorld.elements;
      const m00 = e[0], m01 = e[4], m02 = e[8],  m03 = e[12];
      const m10 = e[1], m11 = e[5], m12 = e[9],  m13 = e[13];
      const m20 = e[2], m21 = e[6], m22 = e[10], m23 = e[14];

      for (let t = 0; t < nTri; t++) {
        const i0 = idx ? idx.getX(t * 3) : t * 3;
        const i1 = idx ? idx.getX(t * 3 + 1) : t * 3 + 1;
        const i2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;

        const x0 = pos.getX(i0), y0 = pos.getY(i0), z0 = pos.getZ(i0);
        const x1 = pos.getX(i1), y1 = pos.getY(i1), z1 = pos.getZ(i1);
        const x2 = pos.getX(i2), y2 = pos.getY(i2), z2 = pos.getZ(i2);

        const ax = m00 * x0 + m01 * y0 + m02 * z0 + m03;
        const ay = m10 * x0 + m11 * y0 + m12 * z0 + m13;
        const az = m20 * x0 + m21 * y0 + m22 * z0 + m23;
        const bx = m00 * x1 + m01 * y1 + m02 * z1 + m03;
        const by = m10 * x1 + m11 * y1 + m12 * z1 + m13;
        const bz = m20 * x1 + m21 * y1 + m22 * z1 + m23;
        const cx = m00 * x2 + m01 * y2 + m02 * z2 + m03;
        const cy = m10 * x2 + m11 * y2 + m12 * z2 + m13;
        const cz = m20 * x2 + m21 * y2 + m22 * z2 + m23;

        const e1x = bx - ax, e1y = by - ay, e1z = bz - az;
        const e2x = cx - ax, e2y = cy - ay, e2z = cz - az;
        let nx = e1y * e2z - e1z * e2y;
        let ny = e1z * e2x - e1x * e2z;
        let nz = e1x * e2y - e1y * e2x;
        const nLen = Math.hypot(nx, ny, nz);
        if (nLen < 1e-7) continue;
        nx /= nLen; ny /= nLen; nz /= nLen;

        const o9 = ti * 9;
        tris[o9] = ax; tris[o9 + 1] = ay; tris[o9 + 2] = az;
        tris[o9 + 3] = bx; tris[o9 + 4] = by; tris[o9 + 5] = bz;
        tris[o9 + 6] = cx; tris[o9 + 7] = cy; tris[o9 + 8] = cz;

        const o3 = ti * 3;
        norms[o3] = nx; norms[o3 + 1] = ny; norms[o3 + 2] = nz;

        const tMinX = ax < bx ? (ax < cx ? ax : cx) : (bx < cx ? bx : cx);
        const tMaxX = ax > bx ? (ax > cx ? ax : cx) : (bx > cx ? bx : cx);
        const tMinY = ay < by ? (ay < cy ? ay : cy) : (by < cy ? by : cy);
        const tMaxY = ay > by ? (ay > cy ? ay : cy) : (by > cy ? by : cy);
        const tMinZ = az < bz ? (az < cz ? az : cz) : (bz < cz ? bz : cz);
        const tMaxZ = az > bz ? (az > cz ? az : cz) : (bz > cz ? bz : cz);

        const o6 = ti * 6;
        triBounds[o6] = tMinX; triBounds[o6 + 1] = tMaxX;
        triBounds[o6 + 2] = tMinY; triBounds[o6 + 3] = tMaxY;
        triBounds[o6 + 4] = tMinZ; triBounds[o6 + 5] = tMaxZ;

        if (tMinX < minX) minX = tMinX; if (tMaxX > maxX) maxX = tMaxX;
        if (tMinY < minY) minY = tMinY; if (tMaxY > maxY) maxY = tMaxY;
        if (tMinZ < minZ) minZ = tMinZ; if (tMaxZ > maxZ) maxZ = tMaxZ;
        ti++;
      }
    }

    if (ti === 0) return null;
    const finalTris = ti === totalTris ? tris : tris.subarray(0, ti * 9);
    const finalNorms = ti === totalTris ? norms : norms.subarray(0, ti * 3);
    const finalBounds = ti === totalTris ? triBounds : triBounds.subarray(0, ti * 6);

    const shape = {
      id: store.nextId++,
      type: 'trimesh',
      x: (minX + maxX) * 0.5,
      y: (minY + maxY) * 0.5,
      z: (minZ + maxZ) * 0.5,
      yaw: 0, scale: 1,
      triCount: ti,
      tris: finalTris,
      norms: finalNorms,
      triBounds: finalBounds,
      minX, maxX, minY, maxY, minZ, maxZ,
      kind: opts.kind || 'wall',
      mat: opts.mat || 'concrete',
      tag: opts.tag || '',
      floor: opts.floor || 0,
      ownerId: opts.ownerId != null ? opts.ownerId : null,
    };
    store.shapes.push(shape);
    insertIntoGrid(store, shape);
    return shape;
  }

  // ---- Global Collider Wireframe Debug Overlay (off by default) ----
  let _debugOverlayOn = false;
  let _debugOverlayGroup = null;

  function _clearDebugOverlayMesh() {
    if (_debugOverlayGroup) {
      _debugOverlayGroup.traverse(function(o) {
        if (o.geometry) o.geometry.dispose();
        if (o.material) o.material.dispose();
      });
      if (_debugOverlayGroup.parent) _debugOverlayGroup.parent.remove(_debugOverlayGroup);
      _debugOverlayGroup = null;
    }
  }

  function refreshDebugOverlay(parentGroup) {
    _clearDebugOverlayMesh();
    if (!_debugOverlayOn || typeof THREE === 'undefined') return null;
    const parent = parentGroup || global.missionWorldGroup || global.worldRoot || global.city;
    if (!parent) return null;

    const grp = new THREE.Group();
    grp.name = 'BlackRainHitboxDebugOverlay';

    // 1. Batch all AABB solids[0] into a single cyan LineSegments draw call
    const solidVerts = [];
    const pushBoxEdges = function(arr, x0, y0, z0, x1, y1, z1) {
      arr.push(
        x0,y0,z0, x1,y0,z0,  x1,y0,z0, x1,y0,z1,  x1,y0,z1, x0,y0,z1,  x0,y0,z1, x0,y0,z0,
        x0,y1,z0, x1,y1,z0,  x1,y1,z0, x1,y1,z1,  x1,y1,z1, x0,y1,z1,  x0,y1,z1, x0,y1,z0,
        x0,y0,z0, x0,y1,z0,  x1,y0,z0, x1,y1,z0,  x1,y0,z1, x1,y1,z1,  x0,y0,z1, x0,y1,z1
      );
    };
    const _solidsArr = (typeof solids !== 'undefined') ? solids : global.solids;
    if (_solidsArr && Array.isArray(_solidsArr[0])) {
      for (let i = 0; i < _solidsArr[0].length; i++) {
        const b = _solidsArr[0][i];
        if (!b) continue;
        pushBoxEdges(solidVerts, b.l, b.base, b.n, b.r, b.top, b.s);
      }
    }
    if (solidVerts.length > 0) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(solidVerts, 3));
      const mat = new THREE.LineBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0.78 });
      const lines = new THREE.LineSegments(geo, mat);
      lines.renderOrder = 998;
      grp.add(lines);
    }

    // 2. Draw BlackRainHitboxes shapes (trimesh in orange, obb/cyl/capsuleH in lime)
    const triMat = new THREE.LineBasicMaterial({ color: 0xff9100, transparent: true, opacity: 0.88 });
    const primMat = new THREE.LineBasicMaterial({ color: 0x39ff14, transparent: true, opacity: 0.88 });
    const shapes = floors[0].shapes;
    for (let i = 0; i < shapes.length; i++) {
      const s = shapes[i];
      if (!s || s.disabled) continue;
      if (s.type === 'trimesh' && s.tris && s.tris.length >= 9) {
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(s.tris, 3));
        const edges = new THREE.EdgesGeometry(geo, 16);
        const line = new THREE.LineSegments(edges, triMat);
        line.renderOrder = 999;
        grp.add(line);
        geo.dispose();
      } else if (s.type === 'obb') {
        const bgeo = new THREE.BoxGeometry(s.hx * 2, s.hy * 2, s.hz * 2);
        const edges = new THREE.EdgesGeometry(bgeo);
        const line = new THREE.LineSegments(edges, primMat);
        line.position.set(s.x, s.y, s.z);
        line.rotation.y = s.yaw || 0;
        line.renderOrder = 999;
        grp.add(line);
        bgeo.dispose();
      } else if (s.type === 'cyl') {
        const cgeo = new THREE.CylinderGeometry(s.r, s.r, s.hy * 2, 12);
        const edges = new THREE.EdgesGeometry(cgeo, 16);
        const line = new THREE.LineSegments(edges, primMat);
        line.position.set(s.x, s.y, s.z);
        line.renderOrder = 999;
        grp.add(line);
        cgeo.dispose();
      } else if (s.type === 'capsuleH') {
        const len = Math.hypot(s.bx - s.ax, s.bz - s.az);
        const cgeo = new THREE.CylinderGeometry(s.r, s.r, len, 10);
        cgeo.rotateX(Math.PI * 0.5);
        const edges = new THREE.EdgesGeometry(cgeo, 16);
        const line = new THREE.LineSegments(edges, primMat);
        line.position.set((s.ax + s.bx) * 0.5, s.y, (s.az + s.bz) * 0.5);
        line.rotation.y = Math.atan2(s.bx - s.ax, s.bz - s.az);
        line.renderOrder = 999;
        grp.add(line);
        cgeo.dispose();
      }
    }

    parent.add(grp);
    _debugOverlayGroup = grp;
    return grp;
  }

  function setDebugOverlay(on, parentGroup) {
    _debugOverlayOn = !!on;
    if (_debugOverlayOn) refreshDebugOverlay(parentGroup);
    else _clearDebugOverlayMesh();
    return _debugOverlayOn;
  }

  function isDebugOverlayOn() {
    return _debugOverlayOn;
  }

  global.toggleHitboxOverlay = function(force) {
    const next = force != null ? !!force : !_debugOverlayOn;
    return setDebugOverlay(next);
  };

  function clearAll() {
    floors[0] = makeFloorStore();
    floors[1] = makeFloorStore();
    _clearDebugOverlayMesh();
  }

  function getStats() {
    return {
      floor0Shapes: floors[0].shapes.length,
      floor0Cells: floors[0].grid.size,
      floor1Shapes: floors[1].shapes.length,
      floor1Cells: floors[1].grid.size,
    };
  }

  global.BlackRainHitboxes = {
    addOBB,
    addCylinder,
    addCapsuleH,
    addMeshHitbox,
    addObjectHitbox,
    setDebugOverlay,
    isDebugOverlayOn,
    refreshDebugOverlay,
    removeShape,
    removeByOwner,
    setOnChange,
    addWreckCarHitbox,
    addWindowWallHitbox,
    addDotEmbrasureHitbox,
    addJerseyBarrierHitbox,
    addSandbagWallHitbox,
    addSandbagArcHitbox,
    addStairFlightHitbox,
    addBarrelClusterHitbox,
    addBoulderHitbox,
    addFelledLogHitbox,
    addTableHitbox,
    addCotHitbox,
    addAmmoCrateHitbox,
    addKioskHitbox,
    addBarricadeHitbox,
    traceHitExact,
    collidesExact,
    clearAll,
    getShapes: (floor) => getStore(floor || 0).shapes,
    getStats,
  };
})(typeof window !== 'undefined' ? window : globalThis);
