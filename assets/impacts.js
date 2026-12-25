'use strict';
// BlackRain v0.15 — Persistent bullet holes, casings, blood, tracks & material-specific impact VFX.

const PERSISTENT_CAPS = {
 hole: 8192,
 casing: 8192,
 blood: 12000,
 wallBlood: 4096,
 track: 10000
};

const _impMat4 = new T.Matrix4();
const _impPos = new T.Vector3();
const _impQuat = new T.Quaternion();
const _impScale = new T.Vector3();
const _impRoll = new T.Quaternion();
const _impZ = new T.Vector3(0, 0, 1);
const _impY = new T.Vector3(0, 1, 0);

const _holePools = [{}, {}]; // per floor u=0 (city), u=1 (cellar)
const _casingPools = [null, null];
const _bloodPools = [null, null];
const _wallBloodPools = [null, null];
const _wallStreakPools = [null, null];
const _trackPools = [null, null];

const _impactTex = {};
const _impactVfx = [];

function _makeHoleTex(kind) {
 if (_impactTex['hole_' + kind]) return _impactTex['hole_' + kind];
 const t = canvasTex(128, 128, c => {
  c.clearRect(0, 0, 128, 128);
  const cx = 64, cy = 64;
  if (kind === 'metal') {
   // Scorched halo
   const g = c.createRadialGradient(cx, cy, 10, cx, cy, 56);
   g.addColorStop(0, 'rgba(6,6,8,0.98)');
   g.addColorStop(0.36, 'rgba(20,18,16,0.92)');
   g.addColorStop(0.55, 'rgba(195,205,215,0.88)');
   g.addColorStop(0.68, 'rgba(110,115,120,0.45)');
   g.addColorStop(1, 'rgba(15,15,18,0)');
   c.fillStyle = g;
   c.beginPath(); c.arc(cx, cy, 56, 0, TAU); c.fill();
   // Bright bent metallic rim highlights
   c.strokeStyle = 'rgba(235,244,255,0.85)';
   c.lineWidth = 3.2;
   c.beginPath();
   for (let i = 0; i <= 18; i++) {
    const a = (i / 18) * TAU, r = 24 + Math.sin(i * 3.7) * 4.5;
    const x = cx + cos(a) * r, y = cy + sin(a) * r;
    i === 0 ? c.moveTo(x, y) : c.lineTo(x, y);
   }
   c.closePath(); c.stroke();
   // Dark inner puncture
   c.fillStyle = '#050507';
   c.beginPath();
   for (let i = 0; i <= 14; i++) {
    const a = (i / 14) * TAU, r = 17 + Math.sin(i * 5.1) * 3.2;
    const x = cx + cos(a) * r, y = cy + sin(a) * r;
    i === 0 ? c.moveTo(x, y) : c.lineTo(x, y);
   }
   c.closePath(); c.fill();
  } else if (kind === 'wood') {
   // Splintered wood hole
   c.fillStyle = 'rgba(198,154,104,0.72)';
   for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU + (i % 3) * 0.08;
    const len = 34 + (i * 19 % 22);
    c.save(); c.translate(cx, cy); c.rotate(a);
    c.beginPath(); c.moveTo(10, -4); c.lineTo(len, 0); c.lineTo(10, 4); c.closePath(); c.fill();
    c.restore();
   }
   c.fillStyle = '#18100a';
   c.beginPath();
   for (let i = 0; i <= 14; i++) {
    const a = (i / 14) * TAU, r = 18 + (i % 2 ? 5 : -3);
    const x = cx + cos(a) * r, y = cy + sin(a) * r;
    i === 0 ? c.moveTo(x, y) : c.lineTo(x, y);
   }
   c.closePath(); c.fill();
  } else if (kind === 'dirt') {
   // Dark pockmark with gravel rim
   const g = c.createRadialGradient(cx, cy, 8, cx, cy, 56);
   g.addColorStop(0, 'rgba(10,9,8,0.96)');
   g.addColorStop(0.45, 'rgba(38,32,26,0.84)');
   g.addColorStop(0.75, 'rgba(72,64,54,0.42)');
   g.addColorStop(1, 'rgba(40,36,30,0)');
   c.fillStyle = g;
   c.beginPath(); c.arc(cx, cy, 56, 0, TAU); c.fill();
   c.fillStyle = 'rgba(92,84,74,0.7)';
   for (let i = 0; i < 20; i++) {
    const a = i * 2.39996, r = 24 + (i * 7 % 26);
    c.beginPath(); c.arc(cx + cos(a) * r, cy + sin(a) * r, 2.2 + (i % 3), 0, TAU); c.fill();
   }
  } else {
   // Concrete / brick jagged crater with radial cracks & chipped dust ring
   const isBrick = kind === 'brick';
   const g = c.createRadialGradient(cx, cy, 8, cx, cy, 58);
   g.addColorStop(0, 'rgba(10,10,12,0.98)');
   g.addColorStop(0.35, 'rgba(26,24,24,0.94)');
   g.addColorStop(0.58, isBrick ? 'rgba(176,102,82,0.76)' : 'rgba(168,166,160,0.78)');
   g.addColorStop(0.82, isBrick ? 'rgba(128,74,60,0.34)' : 'rgba(115,115,112,0.32)');
   g.addColorStop(1, 'rgba(80,80,80,0)');
   c.fillStyle = g;
   c.beginPath(); c.arc(cx, cy, 58, 0, TAU); c.fill();
   // Radial cracks
   c.strokeStyle = 'rgba(18,16,16,0.88)';
   c.lineWidth = 2.4;
   for (let i = 0; i < 7; i++) {
    const a = i * 0.91 + 0.2;
    c.beginPath(); c.moveTo(cx + cos(a) * 14, cy + sin(a) * 14);
    c.lineTo(cx + cos(a + 0.08) * 34, cy + sin(a + 0.08) * 34);
    c.lineTo(cx + cos(a - 0.06) * (46 + (i % 3) * 5), cy + sin(a - 0.06) * (46 + (i % 3) * 5));
    c.stroke();
   }
   // Deep dark crater center
   c.fillStyle = '#09090b';
   c.beginPath();
   for (let i = 0; i <= 12; i++) {
    const a = (i / 12) * TAU, r = 18 + (i % 2 ? 5.5 : -2.5);
    const x = cx + cos(a) * r, y = cy + sin(a) * r;
    i === 0 ? c.moveTo(x, y) : c.lineTo(x, y);
   }
   c.closePath(); c.fill();
  }
 });
 _impactTex['hole_' + kind] = t;
 return t;
}

function _makeDustTex() {
 if (_impactTex.dust) return _impactTex.dust;
 _impactTex.dust = canvasTex(64, 64, c => {
  const g = c.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0, 'rgba(255,255,255,0.92)');
  g.addColorStop(0.52, 'rgba(235,235,235,0.52)');
  g.addColorStop(1, 'rgba(200,200,200,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, 64, 64);
 });
 return _impactTex.dust;
}

function _makeTrackTex() {
 if (_impactTex.track) return _impactTex.track;
 _impactTex.track = canvasTex(64, 128, c => {
  c.clearRect(0, 0, 64, 128);
  // Boot sole silhouette with tread bars
  c.fillStyle = 'rgba(255,255,255,0.85)';
  c.beginPath();
  c.ellipse(32, 38, 19, 30, 0, 0, TAU);
  c.fill();
  c.beginPath();
  c.ellipse(32, 96, 15, 20, 0, 0, TAU);
  c.fill();
  c.globalCompositeOperation = 'destination-out';
  for (let y = 16; y < 114; y += 10) c.fillRect(10, y, 44, 3);
  c.globalCompositeOperation = 'source-over';
 });
 return _impactTex.track;
}

function _getHolePool(kind, u) {
 const normKind = (kind === 'metal' || kind === 'wood' || kind === 'dirt' || kind === 'brick') ? kind : 'concrete';
 const floor = u ? 1 : 0;
 if (!_holePools[floor][normKind]) {
  const mat = new T.MeshBasicMaterial({
   map: _makeHoleTex(normKind),
   transparent: true,
   opacity: 0.96,
   depthWrite: false,
   polygonOffset: true,
   polygonOffsetFactor: -2,
   polygonOffsetUnits: -2
  });
  const mesh = new T.InstancedMesh(quad, mat, PERSISTENT_CAPS.hole);
  mesh.count = 0;
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  (floor ? cellar : city).add(mesh);
  _holePools[floor][normKind] = { mesh, count: 0 };
 }
 return _holePools[floor][normKind];
}

function addPersistentBulletHole(point, normal, kind, u = 0) {
 if (!point || !normal || kind === 'water') return;
 const pool = _getHolePool(kind, u);
 if (pool.count >= PERSISTENT_CAPS.hole) return;
 const sz = kind === 'metal' ? ran(0.085, 0.13) : kind === 'wood' ? ran(0.11, 0.165) : ran(0.12, 0.19);
 _impPos.copy(point).addScaledVector(normal, 0.007);
 _impQuat.copy(poseDir(_impZ, normal));
 _impRoll.setFromAxisAngle(_impZ, ran(0, TAU));
 _impQuat.multiply(_impRoll);
 _impScale.set(sz, sz * ran(0.86, 1.14), 1);
 _impMat4.compose(_impPos, _impQuat, _impScale);
 pool.mesh.setMatrixAt(pool.count, _impMat4);
 pool.count++;
 pool.mesh.count = pool.count;
 pool.mesh.instanceMatrix.needsUpdate = true;
}

function _getCasingPool(u) {
 const floor = u ? 1 : 0;
 if (!_casingPools[floor]) {
  const geo = new T.CylinderGeometry(0.0052, 0.0056, 0.042, 7);
  geo.rotateX(PI / 2);
  const mat = new T.MeshPhongMaterial({
   color: 0xd9ad4e,
   specular: 0xfff0b0,
   shininess: 115
  });
  const mesh = new T.InstancedMesh(geo, mat, PERSISTENT_CAPS.casing);
  mesh.count = 0;
  mesh.frustumCulled = false;
  (floor ? cellar : city).add(mesh);
  _casingPools[floor] = { mesh, count: 0 };
 }
 return _casingPools[floor];
}

function commitPersistentCasing(pos, quat, u = 0) {
 const pool = _getCasingPool(u);
 if (pool.count >= PERSISTENT_CAPS.casing) return;
 _impScale.set(1, 1, 1);
 _impMat4.compose(pos, quat, _impScale);
 pool.mesh.setMatrixAt(pool.count, _impMat4);
 pool.count++;
 pool.mesh.count = pool.count;
 pool.mesh.instanceMatrix.needsUpdate = true;
}

function _getBloodPool(u) {
 const floor = u ? 1 : 0;
 if (!_bloodPools[floor]) {
  if (!sprayTex) {
   sprayTex = canvasTex(128, 128, c => {
    c.fillStyle = '#fff';
    for (let i = 0; i < 72; i++) {
     const t = ran(0, TAU), d = rand() ** 1.4 * 57;
     c.beginPath(); c.arc(64 + cos(t) * d, 64 + sin(t) * d, max(0.9, 18 - d * 0.61) * ran(0.27, 1.3), 0, TAU); c.fill();
    }
   });
  }
  const mat = new T.MeshBasicMaterial({
   color: 0x6c0610,
   map: sprayTex,
   transparent: true,
   opacity: 0.94,
   depthWrite: false,
   polygonOffset: true,
   polygonOffsetFactor: -1,
   polygonOffsetUnits: -1
  });
  const mesh = new T.InstancedMesh(quad, mat, PERSISTENT_CAPS.blood);
  mesh.count = 0;
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  (floor ? cellar : city).add(mesh);
  _bloodPools[floor] = { mesh, count: 0 };
 }
 return _bloodPools[floor];
}

function addPersistentBlood(x, y, z, size, u = 0) {
 if (prefs.less) return;
 const pool = _getBloodPool(u);
 if (pool.count >= PERSISTENT_CAPS.blood) return;
 _impPos.set(x, y, z);
 _impQuat.setFromEuler(new T.Euler(-PI / 2, 0, ran(0, TAU), 'XYZ'));
 _impScale.set(size, size * ran(0.68, 0.94), 1);
 _impMat4.compose(_impPos, _impQuat, _impScale);
 pool.mesh.setMatrixAt(pool.count, _impMat4);
 pool.count++;
 pool.mesh.count = pool.count;
 pool.mesh.instanceMatrix.needsUpdate = true;
}

function _getWallBloodPool(u) {
 const floor = u ? 1 : 0;
 if (!_wallBloodPools[floor]) {
  _getBloodPool(u); // ensures sprayTex
  if (!wallInk) {
   wallInk = canvasTex(64, 256, c => {
    for (let j = 0; j < 256; j++) {
     const x = 28 + 5 * sin(j * 0.036) + 2 * cos(j * 0.16) + ran(-1.1, 1.1);
     c.fillStyle = 'rgba(255,255,255,.55)'; c.fillRect(x - 8, j, 18 + ran(-4, 3), 1);
     c.fillStyle = '#fff'; c.fillRect(x - 4, j, 8, 1);
    }
   });
  }
  const sMat = new T.MeshBasicMaterial({ color: 0x760813, map: sprayTex, transparent: true, opacity: 0.95, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 });
  const kMat = new T.MeshBasicMaterial({ color: 0x62080d, map: wallInk, transparent: true, opacity: 0.91, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 });
  const sMesh = new T.InstancedMesh(quad, sMat, PERSISTENT_CAPS.wallBlood);
  const kMesh = new T.InstancedMesh(quad, kMat, PERSISTENT_CAPS.wallBlood);
  sMesh.count = kMesh.count = 0;
  sMesh.frustumCulled = kMesh.frustumCulled = false;
  (floor ? cellar : city).add(sMesh, kMesh);
  _wallBloodPools[floor] = { mesh: sMesh, count: 0 };
  _wallStreakPools[floor] = { mesh: kMesh, count: 0 };
 }
 return { spot: _wallBloodPools[floor], streak: _wallStreakPools[floor] };
}

function commitPersistentWallBlood(spotMesh, streakMesh, u = 0) {
 if (prefs.less) return;
 const { spot, streak } = _getWallBloodPool(u);
 if (spot.count < PERSISTENT_CAPS.wallBlood) {
  spotMesh.updateMatrixWorld(true);
  spot.mesh.setMatrixAt(spot.count, spotMesh.matrixWorld);
  spot.count++;
  spot.mesh.count = spot.count;
  spot.mesh.instanceMatrix.needsUpdate = true;
 }
 if (streakMesh && streak.count < PERSISTENT_CAPS.wallBlood) {
  streakMesh.updateMatrixWorld(true);
  streak.mesh.setMatrixAt(streak.count, streakMesh.matrixWorld);
  streak.count++;
  streak.mesh.count = streak.count;
  streak.mesh.instanceMatrix.needsUpdate = true;
 }
}

function _getTrackPool(u) {
 const floor = u ? 1 : 0;
 if (!_trackPools[floor]) {
  const mat = new T.MeshBasicMaterial({
   color: 0x1e1a16,
   map: _makeTrackTex(),
   transparent: true,
   opacity: 0.56,
   depthWrite: false,
   polygonOffset: true,
   polygonOffsetFactor: -1
  });
  const mesh = new T.InstancedMesh(quad, mat, PERSISTENT_CAPS.track);
  mesh.count = 0;
  mesh.frustumCulled = false;
  (floor ? cellar : city).add(mesh);
  _trackPools[floor] = { mesh, count: 0 };
 }
 return _trackPools[floor];
}

function addPersistentFootprint(x, y, z, angle, wide = false, u = 0) {
 const pool = _getTrackPool(u);
 if (pool.count >= PERSISTENT_CAPS.track) return;
 _impPos.set(x, y + 0.011, z);
 _impQuat.setFromEuler(new T.Euler(-PI / 2, 0, -angle, 'YXZ'));
 _impScale.set(wide ? 0.34 : 0.145, wide ? 0.48 : 0.31, 1);
 _impMat4.compose(_impPos, _impQuat, _impScale);
 pool.mesh.setMatrixAt(pool.count, _impMat4);
 pool.count++;
 pool.mesh.count = pool.count;
 pool.mesh.instanceMatrix.needsUpdate = true;
}

// Exact ray-vs-AABB hit returning { t, point, normal, solid, matKind }
function traceHit(A, B, floor = 0) {
 let bestT = 1, hitSolid = null, nx = 0, ny = 1, nz = 0;
 const dx = B.x - A.x, dy = B.y - A.y, dz = B.z - A.z;
 const ix = 1 / (dx || 1e-6), iy = 1 / (dy || 1e-6), iz = 1 / (dz || 1e-6);
 for (let v of solids[floor]) {
  const x1 = (v.l - A.x) * ix, x2 = (v.r - A.x) * ix;
  const z1 = (v.n - A.z) * iz, z2 = (v.s - A.z) * iz;
  const y1 = (v.base - A.y) * iy, y2 = (v.top - A.y) * iy;
  const txMin = min(x1, x2), txMax = max(x1, x2);
  const tyMin = min(y1, y2), tyMax = max(y1, y2);
  const tzMin = min(z1, z2), tzMax = max(z1, z2);
  const tEnter = max(0, txMin, tyMin, tzMin);
  const tExit = min(txMax, tyMax, tzMax);
  if (tEnter < bestT && tEnter <= tExit) {
   bestT = tEnter;
   hitSolid = v;
   if (tEnter === txMin) { nx = dx > 0 ? -1 : 1; ny = 0; nz = 0; }
   else if (tEnter === tyMin) { nx = 0; ny = dy > 0 ? -1 : 1; nz = 0; }
   else { nx = 0; ny = 0; nz = dz > 0 ? -1 : 1; }
  }
 }
 // Ground / mud / puddle intersection
 const groundY = floor ? 0 : (typeof bedY === 'function' ? bedY(B.x, B.z) : 0);
 if (dy < -1e-5 && B.y <= groundY && A.y >= groundY) {
  const tg = (groundY - A.y) / dy;
  if (tg >= 0 && tg < bestT) {
   bestT = tg;
   hitSolid = null;
   nx = 0; ny = 1; nz = 0;
  }
 }
 if (bestT >= 1) return null;
 const point = A.clone().lerp(B, bestT);
 const normal = V(nx, ny, nz);
 let matKind = 'concrete';
 if (hitSolid) {
  if (hitSolid.mat) matKind = hitSolid.mat;
  else if (hitSolid.kind === 'drum') matKind = 'metal';
  else matKind = 'concrete';
 } else {
  // Ground surface: check standing water puddle in soil map
  if (!floor && typeof atGround === 'function' && typeof soil !== 'undefined' && !insideRoom(point.x, point.z)) {
   const k = atGround(point.x, point.z);
   const waterDepth = soil[k + 1] - soil[k];
   matKind = waterDepth > 2 ? 'water' : 'dirt';
  } else {
   matKind = floor ? 'concrete' : 'dirt';
  }
 }
 return { t: bestT, point, normal, solid: hitSolid, matKind };
}

// Helper: random direction in hemisphere cone around normal
function _coneDir(normal, spread) {
 const u = V(ran(-1, 1), ran(-1, 1), ran(-1, 1));
 u.addScaledVector(normal, -u.dot(normal));
 if (u.lengthSq() < 1e-4) u.set(normal.y || 1, -normal.x, 0);
 u.normalize();
 return normal.clone().addScaledVector(u, ran(0.08, spread)).normalize();
}

// Material-specific impact VFX + persistent bullet hole
function spawnMaterialImpact(point, normal, matKind, u = 0, fragment = false) {
 const world = u ? cellar : city;
 // 1. Persistent bullet hole (except water)
 if (!fragment && matKind !== 'water') {
  addPersistentBulletHole(point, normal, matKind, u);
 }
 // Distance cull particles only if very far (> 55m)
 const dCam = typeof p !== 'undefined' && p ? hypot(point.x - p.x, point.z - p.z) : 0;
 if (dCam > 55) return;

 const dustTex = _makeDustTex();
 const low = !!prefs.low;

 if (matKind === 'metal') {
  // Bright orange-white crisp additive impact flash
  const fl = sprite(world, point.x + normal.x * 0.03, point.y + normal.y * 0.03, point.z + normal.z * 0.03, fragment ? 0.28 : 0.62, 0xffe4a8);
  effects.push({ mesh: fl, t: 0.085, fade: true });
  // Golden-orange ricochet spark streaks shooting outward with gravity
  const nSparks = fragment ? 5 : (low ? 9 : 16);
  for (let i = 0; i < nSparks; i++) {
   const dir = _coneDir(normal, 1.35);
   const spd = ran(4.2, 11.5);
   const mat = new T.MeshBasicMaterial({
    color: i % 3 === 0 ? 0xfff3c4 : 0xff9a2e,
    transparent: true,
    opacity: 0.96,
    blending: T.AdditiveBlending,
    depthWrite: false
   });
   const m = new T.Mesh(unit, mat);
   m.position.copy(point).addScaledVector(normal, 0.02);
   m.scale.set(0.014, 0.014, ran(0.11, 0.26));
   world.add(m);
   _impactVfx.push({ mesh: m, v: dir.multiplyScalar(spd), t: ran(0.22, 0.48), life: 0.48, grav: 11.5, streak: true, bounce: true, u });
  }
  // Faint metallic smoke wisp
  const sm = new T.Sprite(new T.SpriteMaterial({ map: dustTex, color: 0x60666e, transparent: true, opacity: 0.42, depthWrite: false }));
  sm.position.copy(point).addScaledVector(normal, 0.05);
  sm.scale.setScalar(0.22);
  world.add(sm);
  _impactVfx.push({ mesh: sm, v: normal.clone().multiplyScalar(0.6).add(V(0, 0.5, 0)), t: 0.45, life: 0.45, grav: -0.3, grow: 1.9, puff: true, u });
  if (!fragment && dCam < 28) fx(3800, 0.08, 0.16 / max(1, dCam * 0.25), true);

 } else if (matKind === 'wood') {
  // Brief warm flash
  const fl = sprite(world, point.x + normal.x * 0.02, point.y + normal.y * 0.02, point.z + normal.z * 0.02, 0.26, 0xffd296);
  effects.push({ mesh: fl, t: 0.055, fade: true });
  // Flying tumbling wood splinters
  const nSpl = fragment ? 4 : (low ? 6 : 11);
  for (let i = 0; i < nSpl; i++) {
   const dir = _coneDir(normal, 1.1);
   const mat = new T.MeshLambertMaterial({ color: i % 2 ? 0x9c6d42 : 0x6e4727 });
   const m = new T.Mesh(unit, mat);
   m.position.copy(point).addScaledVector(normal, 0.02);
   m.scale.set(ran(0.012, 0.024), ran(0.01, 0.02), ran(0.075, 0.17));
   world.add(m);
   _impactVfx.push({ mesh: m, v: dir.multiplyScalar(ran(2.2, 6.2)), t: ran(0.38, 0.72), life: 0.72, grav: 9.81, spin: V(ran(-14, 14), ran(-14, 14), ran(-14, 14)), u });
  }
  // Warm sawdust puffs
  for (let i = 0; i < (low ? 2 : 3); i++) {
   const sm = new T.Sprite(new T.SpriteMaterial({ map: dustTex, color: 0xb8936a, transparent: true, opacity: 0.62, depthWrite: false }));
   sm.position.copy(point).addScaledVector(normal, 0.04);
   sm.scale.setScalar(ran(0.24, 0.38));
   world.add(sm);
   _impactVfx.push({ mesh: sm, v: _coneDir(normal, 0.7).multiplyScalar(ran(0.6, 1.5)).add(V(0, 0.3, 0)), t: ran(0.45, 0.75), life: 0.75, grav: 0.4, grow: 1.8, puff: true, u });
  }

 } else if (matKind === 'water') {
  // Translucent white water splash crown/plume
  const nDrop = fragment ? 5 : (low ? 8 : 14);
  for (let i = 0; i < nDrop; i++) {
   const a = (i / nDrop) * TAU + ran(-0.2, 0.2);
   const rSpd = ran(0.55, 1.85);
   const mat = new T.MeshBasicMaterial({ color: i % 2 ? 0xdcf4ff : 0x9ecce0, transparent: true, opacity: 0.78, depthWrite: false });
   const m = new T.Mesh(stone, mat);
   m.position.copy(point).add(V(cos(a) * 0.04, 0.04, sin(a) * 0.04));
   m.scale.set(ran(0.018, 0.04), ran(0.035, 0.085), ran(0.018, 0.04));
   world.add(m);
   _impactVfx.push({ mesh: m, v: V(cos(a) * rSpd, ran(2.2, 4.6), sin(a) * rSpd), t: ran(0.32, 0.62), life: 0.62, grav: 11.2, u });
  }
  // Vertical mist plume
  for (let i = 0; i < 2; i++) {
   const pl = new T.Sprite(new T.SpriteMaterial({ map: dustTex, color: 0xe6f7ff, transparent: true, opacity: 0.68, depthWrite: false }));
   pl.position.copy(point).add(V(ran(-0.04, 0.04), 0.14 + i * 0.12, ran(-0.04, 0.04)));
   pl.scale.set(0.28, 0.56, 1);
   world.add(pl);
   _impactVfx.push({ mesh: pl, v: V(ran(-0.2, 0.2), ran(1.1, 1.9), ran(-0.2, 0.2)), t: 0.42, life: 0.42, grav: 1.5, grow: 1.6, puff: true, u });
  }
  // Two expanding concentric ripple rings
  for (let i = 0; i < 2; i++) {
   const rMat = new T.MeshBasicMaterial({ color: 0xd8f1fa, transparent: true, opacity: 0.72 - i * 0.18, side: T.DoubleSide, depthWrite: false });
   const ring = new T.Mesh(ringMesh, rMat);
   ring.position.set(point.x, point.y + 0.012, point.z);
   ring.rotation.x = -PI / 2;
   ring.scale.setScalar(0.06 + i * 0.08);
   world.add(ring);
   effects.push({ mesh: ring, t: 0.62 + i * 0.16, ring: true, fade: true });
  }
  if (!fragment && dCam < 24) sound(rand() > 0.5 ? 'splash1' : 'splash2', 0.32 / max(1, dCam * 0.25), point, ran(0.95, 1.25));

 } else if (matKind === 'dirt') {
  // Dirt/asphalt pockmark + dark dirt/gravel fountain
  const nChunks = fragment ? 4 : (low ? 6 : 11);
  for (let i = 0; i < nChunks; i++) {
   const dir = _coneDir(normal, 0.95);
   const mat = new T.MeshLambertMaterial({ color: i % 2 ? 0x453a30 : 0x2c2825 });
   const m = new T.Mesh(stone, mat);
   m.position.copy(point).addScaledVector(normal, 0.02);
   m.scale.setScalar(ran(0.016, 0.042));
   world.add(m);
   _impactVfx.push({ mesh: m, v: dir.multiplyScalar(ran(2.0, 5.4)), t: ran(0.35, 0.68), life: 0.68, grav: 10.5, spin: V(ran(-10, 10), ran(-10, 10), ran(-10, 10)), u });
  }
  for (let i = 0; i < (low ? 2 : 3); i++) {
   const sm = new T.Sprite(new T.SpriteMaterial({ map: dustTex, color: 0x5c5349, transparent: true, opacity: 0.64, depthWrite: false }));
   sm.position.copy(point).addScaledVector(normal, 0.05);
   sm.scale.setScalar(ran(0.26, 0.44));
   world.add(sm);
   _impactVfx.push({ mesh: sm, v: _coneDir(normal, 0.65).multiplyScalar(ran(0.7, 1.8)).add(V(0, 0.45, 0)), t: ran(0.48, 0.85), life: 0.85, grav: 0.5, grow: 2.0, puff: true, u });
  }

 } else {
  // Concrete / brick / stone
  const isBrick = matKind === 'brick';
  const fl = sprite(world, point.x + normal.x * 0.025, point.y + normal.y * 0.025, point.z + normal.z * 0.025, fragment ? 0.2 : 0.34, 0xffd79e);
  effects.push({ mesh: fl, t: 0.06, fade: true });
  // Flying angular stone/brick debris chips
  const nChips = fragment ? 4 : (low ? 6 : 11);
  for (let i = 0; i < nChips; i++) {
   const dir = _coneDir(normal, 1.15);
   const col = isBrick ? (i % 2 ? 0x9c513e : 0x6b3a2e) : (i % 2 ? 0x9a9c98 : 0x5d6062);
   const mat = new T.MeshLambertMaterial({ color: col });
   const m = new T.Mesh(stone, mat);
   m.position.copy(point).addScaledVector(normal, 0.025);
   m.scale.set(ran(0.016, 0.044), ran(0.012, 0.032), ran(0.016, 0.044));
   world.add(m);
   _impactVfx.push({ mesh: m, v: dir.multiplyScalar(ran(2.2, 6.4)), t: ran(0.36, 0.72), life: 0.72, grav: 10.2, spin: V(ran(-12, 12), ran(-12, 12), ran(-12, 12)), bounce: true, u });
  }
  // Billowing gray or brick-tinted dust puffs
  const nDust = low ? 2 : 4;
  for (let i = 0; i < nDust; i++) {
   const sm = new T.Sprite(new T.SpriteMaterial({ map: dustTex, color: isBrick ? 0x945c4c : 0x7a8084, transparent: true, opacity: 0.46, depthWrite: false }));
   sm.position.copy(point).addScaledVector(normal, 0.05 + i * 0.03);
   sm.scale.setScalar(ran(0.28, 0.52));
   world.add(sm);
   _impactVfx.push({ mesh: sm, v: _coneDir(normal, 0.8).multiplyScalar(ran(0.7, 1.9)).add(V(0, 0.35, 0)), t: ran(0.55, 0.98), life: 0.98, grav: 0.15, grow: 2.2, puff: true, u });
  }
 }
}

function tickImpactVFX() {
 for (let i = _impactVfx.length - 1; i >= 0; i--) {
  const o = _impactVfx[i], m = o.mesh;
  o.t -= dt;
  if (o.t <= 0) {
   m.removeFromParent();
   if (m.material) m.material.dispose();
   _impactVfx.splice(i, 1);
   continue;
  }
  if (o.puff) {
   m.position.addScaledVector(o.v, dt);
   o.v.multiplyScalar(max(0, 1 - dt * 2.4));
   o.v.y -= (o.grav || 0) * dt;
   m.scale.multiplyScalar(1 + dt * (o.grow || 1.5));
   m.material.opacity = clamp((o.t / o.life) * 0.46);
  } else {
   o.v.y -= (o.grav || 9.81) * dt;
   m.position.addScaledVector(o.v, dt);
   if (o.bounce && m.position.y < 0.02) {
    m.position.y = 0.02;
    o.v.y = abs(o.v.y) * 0.38;
    o.v.x *= 0.68; o.v.z *= 0.68;
   }
   if (o.streak) {
    if (o.v.lengthSq() > 0.01) m.quaternion.copy(poseDir(_impZ, o.v.clone().normalize()));
    m.material.opacity = clamp((o.t / o.life) * 1.15);
   } else if (o.spin) {
    m.rotation.x += o.spin.x * dt;
    m.rotation.y += o.spin.y * dt;
    m.rotation.z += o.spin.z * dt;
   }
  }
 }
}

function v015Stats() {
 let holes = 0;
 for (let f = 0; f < 2; f++) {
  for (const k in _holePools[f]) holes += _holePools[f][k].count;
 }
 const casings = (_casingPools[0]?.count || 0) + (_casingPools[1]?.count || 0);
 const blood = (_bloodPools[0]?.count || 0) + (_bloodPools[1]?.count || 0);
 const wallBlood = (_wallBloodPools[0]?.count || 0) + (_wallBloodPools[1]?.count || 0);
 const tracks = (_trackPools[0]?.count || 0) + (_trackPools[1]?.count || 0);
 const deadEnemies = typeof enemy !== 'undefined' ? enemy.filter(a => a.dead || a.hp <= 0).length : 0;
 const liveEnemies = typeof enemy !== 'undefined' ? enemy.filter(a => !a.dead && a.hp > 0).length : 0;
 const clonesTotal = typeof clones !== 'undefined' ? clones.length : 0;
 const clonesAlive = typeof clones !== 'undefined' ? clones.filter(c => !c.dead && c.hp > 0).length : 0;
 return {
  holes,
  casings,
  activeCasings: typeof looseCases !== 'undefined' ? looseCases.length : 0,
  blood,
  wallBlood,
  tracks,
  deadEnemies,
  liveEnemies,
  clonesTotal,
  clonesAlive,
  activeVfx: _impactVfx.length
 };
}
window.v015Stats = v015Stats;
