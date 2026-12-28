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
    const hx = (opts.w || 1) * 0.5, hy = (opts.h || 1) * 0.5, hz = (opts.d || 1) * 0.5;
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

  function addWreckCarHitbox(x, y, z, yaw, floor) {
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
      if (d.horizontal) {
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
      if (maxY < s.minY || minY > s.maxY || maxX < s.minX || minX > s.maxX || maxZ < s.minZ || minZ > s.maxZ) continue;
      let res = null;
      if (s.type === 'obb') res = rayOBB(A.x, A.y, A.z, dx, dy, dz, s);
      else if (s.type === 'cyl') res = rayCylinder(A.x, A.y, A.z, dx, dy, dz, s);
      else if (s.type === 'capsuleH') res = rayCapsuleH(A.x, A.y, A.z, dx, dy, dz, s);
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
      if (y + h <= s.minY + 0.02 || y >= s.maxY - 0.02) continue;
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
      }
    }
    return null;
  }

  function clearAll() {
    floors[0] = makeFloorStore();
    floors[1] = makeFloorStore();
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
