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
const _bloodyBarePools = [[null, null], [null, null]];
const _bloodyBootPools = [null, null];
const _bloodSmearPools = [null, null];
const _impColor = new T.Color();
const _savedHoles = [];
const _savedTracks = [];
const _savedBloodyTracks = [];
const _savedSmears = [];
const _savedCasings = [];
let _restoringImpacts = false;

const _impactTex = {};
const _impactVfx = [];

// Deterministic PRNG for crisp multi-variant procedural bullet hole textures
function _holeRng(seed) {
 let s = seed >>> 0;
 return () => {
  s = (s * 1664525 + 1013904223) >>> 0;
  return s / 4294967296;
 };
}

function _makeHoleTex(kind, variant = 0) {
 const key = 'hole_' + kind + '_' + variant;
 if (_impactTex[key]) return _impactTex[key];
 const R = _holeRng((kind.charCodeAt(0) * 9973) ^ ((variant + 1) * 2654435761));
 const t = canvasTex(256, 256, c => {
  c.clearRect(0, 0, 256, 256);
  const cx = 128, cy = 128;

  // Helper: draw irregular jagged polygon
  const poly = (pts, fill, stroke, lw = 2) => {
   c.beginPath();
   for (let i = 0; i < pts.length; i++) {
    if (i === 0) c.moveTo(pts[i][0], pts[i][1]);
    else c.lineTo(pts[i][0], pts[i][1]);
   }
   c.closePath();
   if (fill) { c.fillStyle = fill; c.fill(); }
   if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw; c.stroke(); }
  };

  if (kind === 'metal') {
   // 1. Irregular blackened scorch / soot halo (non-circular lobes)
   for (let k = 0; k < 5; k++) {
    const ox = (R() - 0.5) * 24, oy = (R() - 0.5) * 24, rad = 68 + R() * 34;
    const g = c.createRadialGradient(cx + ox, cy + oy, 10, cx + ox, cy + oy, rad);
    g.addColorStop(0, 'rgba(8,9,11,0.55)');
    g.addColorStop(0.55, 'rgba(26,24,22,0.28)');
    g.addColorStop(1, 'rgba(18,18,20,0)');
    c.fillStyle = g;
    c.beginPath(); c.arc(cx + ox, cy + oy, rad, 0, TAU); c.fill();
   }
   // 2. Micro-scratches radiating outward
   c.lineCap = 'round';
   for (let i = 0; i < 16; i++) {
    const a = R() * TAU, r0 = 32 + R() * 14, r1 = r0 + 22 + R() * 44;
    c.strokeStyle = R() > 0.45 ? 'rgba(210,224,238,0.42)' : 'rgba(28,32,36,0.55)';
    c.lineWidth = 0.9 + R() * 1.6;
    c.beginPath();
    c.moveTo(cx + cos(a) * r0, cy + sin(a) * r0);
    c.lineTo(cx + cos(a + (R() - 0.5) * 0.14) * r1, cy + sin(a + (R() - 0.5) * 0.14) * r1);
    c.stroke();
   }
   // 3. Torn/sheared metallic petals bent outward with bright specular steel rim
   const petals = 7 + Math.floor(R() * 4);
   for (let i = 0; i < petals; i++) {
    const a = (i / petals) * TAU + (R() - 0.5) * 0.35;
    const tipR = 48 + R() * 24;
    const w = 0.24 + R() * 0.14;
    const pts = [
     [cx + cos(a - w) * 26, cy + sin(a - w) * 26],
     [cx + cos(a - w * 0.45) * (tipR * 0.85), cy + sin(a - w * 0.45) * (tipR * 0.85)],
     [cx + cos(a) * tipR, cy + sin(a) * tipR],
     [cx + cos(a + w * 0.45) * (tipR * 0.82), cy + sin(a + w * 0.45) * (tipR * 0.82)],
     [cx + cos(a + w) * 26, cy + sin(a + w) * 26]
    ];
    const lit = cos(a + 0.8) > 0;
    poly(pts, lit ? 'rgba(182,196,210,0.88)' : 'rgba(72,78,86,0.88)', lit ? 'rgba(246,252,255,0.92)' : 'rgba(24,26,30,0.9)', 2.1);
   }
   // 4. Jagged torn puncture core with depth shadow
   const corePts = [];
   const nCore = 15;
   for (let i = 0; i < nCore; i++) {
    const a = (i / nCore) * TAU;
    const r = 24 + (i % 2 ? 9 : -4) + (R() - 0.5) * 9;
    corePts.push([cx + cos(a) * r, cy + sin(a) * r]);
   }
   poly(corePts, '#050608', 'rgba(225,238,250,0.72)', 2.4);
  } else if (kind === 'wood') {
   // Anisotropic torn wood splinters & fibrous cracks elongated along grain (horizontal X axis)
   const grainAng = (R() - 0.5) * 0.25;
   c.save();
   c.translate(cx, cy);
   c.rotate(grainAng);
   // 1. Subtle darkened impact bruise elongated along grain
   c.scale(1.45, 0.78);
   const g = c.createRadialGradient(0, 0, 12, 0, 0, 74);
   g.addColorStop(0, 'rgba(24,14,7,0.88)');
   g.addColorStop(0.55, 'rgba(76,46,22,0.44)');
   g.addColorStop(1, 'rgba(54,34,16,0)');
   c.fillStyle = g;
   c.beginPath(); c.arc(0, 0, 74, 0, TAU); c.fill();
   c.restore();

   // 2. Exposed pale inner wood splinters torn outward along grain
   c.save();
   c.translate(cx, cy);
   c.rotate(grainAng);
   for (let i = 0; i < 24; i++) {
    const side = i % 2 ? 1 : -1;
    const yOff = (R() - 0.5) * 56;
    const len = 38 + R() * 72 * (1 - abs(yOff) / 70);
    const thick = 2.5 + R() * 5.5;
    const pale = R() > 0.35;
    c.fillStyle = pale ? 'rgba(214,174,122,0.88)' : 'rgba(156,112,68,0.85)';
    c.beginPath();
    c.moveTo(side * 12, yOff - thick);
    c.lineTo(side * (16 + len), yOff + (R() - 0.5) * 6);
    c.lineTo(side * 12, yOff + thick);
    c.closePath();
    c.fill();
   }
   // 3. Long dark fibrous split cracks along wood grain
   c.strokeStyle = 'rgba(20,11,5,0.92)';
   for (let i = 0; i < 8; i++) {
    const side = i % 2 ? 1 : -1;
    const y0 = (R() - 0.5) * 32;
    const len = 52 + R() * 64;
    c.lineWidth = 1.6 + R() * 2.2;
    c.beginPath();
    c.moveTo(side * 14, y0);
    c.lineTo(side * (14 + len * 0.55), y0 + (R() - 0.5) * 8);
    c.lineTo(side * (14 + len), y0 + (R() - 0.5) * 12);
    c.stroke();
   }
   // 4. Jagged splintered dark cavity
   const cavity = [];
   for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU;
    const rx = (34 + (i % 2 ? 10 : -5) + (R() - 0.5) * 10);
    const ry = (20 + (i % 2 ? 6 : -4) + (R() - 0.5) * 7);
    cavity.push([cos(a) * rx, sin(a) * ry]);
   }
   poly(cavity, '#130b06', 'rgba(228,192,140,0.68)', 2.2);
   c.restore();
  } else if (kind === 'dirt') {
   // Rough crumbled asphalt / earth crater with jagged dark chunks & radial fracture cracks
   // 1. Irregular disturbed earth/dust blotches
   for (let k = 0; k < 6; k++) {
    const ox = (R() - 0.5) * 36, oy = (R() - 0.5) * 36, rad = 52 + R() * 44;
    const g = c.createRadialGradient(cx + ox, cy + oy, 6, cx + ox, cy + oy, rad);
    g.addColorStop(0, 'rgba(30,26,22,0.52)');
    g.addColorStop(0.6, 'rgba(66,58,48,0.28)');
    g.addColorStop(1, 'rgba(42,38,32,0)');
    c.fillStyle = g;
    c.beginPath(); c.arc(cx + ox, cy + oy, rad, 0, TAU); c.fill();
   }
   // 2. Jagged asphalt/earth radial fracture cracks
   c.strokeStyle = 'rgba(12,11,10,0.88)';
   c.lineCap = 'round';
   for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU + (R() - 0.5) * 0.45;
    let x = cx + cos(a) * 24, y = cy + sin(a) * 24;
    c.lineWidth = 2.6 + R() * 1.8;
    c.beginPath(); c.moveTo(x, y);
    const segs = 3 + Math.floor(R() * 2);
    for (let s = 1; s <= segs; s++) {
     const r = 24 + s * (16 + R() * 14);
     const aa = a + (R() - 0.5) * 0.28;
     x = cx + cos(aa) * r; y = cy + sin(aa) * r;
     c.lineTo(x, y);
    }
    c.stroke();
   }
   // 3. Crumbled outer rim & irregular chunks
   const outerPts = [];
   for (let i = 0; i < 18; i++) {
    const a = (i / 18) * TAU;
    const r = 46 + (R() - 0.5) * 22;
    outerPts.push([cx + cos(a) * r, cy + sin(a) * r]);
   }
   poly(outerPts, 'rgba(54,48,40,0.78)', 'rgba(98,90,78,0.52)', 2.5);
   // Scattered angular rubble chunks around crater
   for (let i = 0; i < 28; i++) {
    const a = R() * TAU, r = 38 + R() * 68;
    const bx = cx + cos(a) * r, by = cy + sin(a) * r;
    const sz = 2.5 + R() * 5.5;
    c.fillStyle = R() > 0.45 ? 'rgba(32,29,26,0.86)' : 'rgba(96,88,78,0.75)';
    c.beginPath();
    c.moveTo(bx - sz, by - sz * 0.4);
    c.lineTo(bx + sz * 0.8, by - sz * 0.7);
    c.lineTo(bx + sz, by + sz * 0.6);
    c.lineTo(bx - sz * 0.5, by + sz * 0.8);
    c.closePath(); c.fill();
   }
   // 4. Deep irregular crater pit
   const pit = [];
   for (let i = 0; i < 14; i++) {
    const a = (i / 14) * TAU;
    const r = 24 + (R() - 0.5) * 12;
    pit.push([cx + cos(a) * r, cy + sin(a) * r]);
   }
   poly(pit, '#0c0b0a', 'rgba(20,18,16,0.9)', 2);
  } else {
   // Concrete / Brick: jagged spalled crater, directional recessed shadow, branching radial cracks & pulverized dust
   const isBrick = kind === 'brick';
   // 1. Irregular pulverized dust halo (non-circular multi-lobe)
   for (let k = 0; k < 6; k++) {
    const ox = (R() - 0.5) * 32, oy = (R() - 0.5) * 32, rad = 58 + R() * 44;
    const g = c.createRadialGradient(cx + ox, cy + oy, 8, cx + ox, cy + oy, rad);
    g.addColorStop(0, isBrick ? 'rgba(182,110,88,0.36)' : 'rgba(186,184,178,0.38)');
    g.addColorStop(0.65, isBrick ? 'rgba(136,78,62,0.16)' : 'rgba(140,140,136,0.15)');
    g.addColorStop(1, 'rgba(100,100,100,0)');
    c.fillStyle = g;
    c.beginPath(); c.arc(cx + ox, cy + oy, rad, 0, TAU); c.fill();
   }
   // 2. Branching sharp radial fracture cracks extending unevenly
   c.lineCap = 'round';
   const nCracks = 7 + Math.floor(R() * 4);
   for (let i = 0; i < nCracks; i++) {
    const a = (i / nCracks) * TAU + (R() - 0.5) * 0.45;
    let x = cx + cos(a) * 22, y = cy + sin(a) * 22;
    const segs = 3 + Math.floor(R() * 3);
    for (let s = 1; s <= segs; s++) {
     const r = 22 + s * (16 + R() * 18);
     const aa = a + (R() - 0.5) * 0.28;
     const nx = cx + cos(aa) * r, ny = cy + sin(aa) * r;
     // Light edge highlight beside crack for crisp 3D depth
     c.strokeStyle = isBrick ? 'rgba(218,154,132,0.45)' : 'rgba(225,224,218,0.48)';
     c.lineWidth = max(1, 3.8 - s * 0.7);
     c.beginPath(); c.moveTo(x + 1.5, y + 1.5); c.lineTo(nx + 1.5, ny + 1.5); c.stroke();
     // Dark crack core
     c.strokeStyle = 'rgba(16,15,16,0.92)';
     c.lineWidth = max(0.9, 3.2 - s * 0.65);
     c.beginPath(); c.moveTo(x, y); c.lineTo(nx, ny); c.stroke();
     // Secondary fork branch
     if (s === 2 && R() > 0.45) {
      const ba = aa + (R() > 0.5 ? 0.52 : -0.52);
      const bx = nx + cos(ba) * (18 + R() * 20), by = ny + sin(ba) * (18 + R() * 20);
      c.lineWidth = 1.3;
      c.beginPath(); c.moveTo(nx, ny); c.lineTo(bx, by); c.stroke();
     }
     x = nx; y = ny;
    }
   }
   // 3. Irregular chipped/spalled outer crater rim
   const spallPts = [];
   const nSpall = 18;
   for (let i = 0; i < nSpall; i++) {
    const a = (i / nSpall) * TAU;
    const r = 46 + (i % 2 ? 11 : -7) + (R() - 0.5) * 18;
    spallPts.push([cx + cos(a) * r, cy + sin(a) * r]);
   }
   poly(
    spallPts,
    isBrick ? 'rgba(164,92,74,0.88)' : 'rgba(156,154,148,0.88)',
    isBrick ? 'rgba(218,148,128,0.75)' : 'rgba(214,212,206,0.75)',
    2.4
   );
   // 4. Inner stepped bevel (recessed directional shadow)
   const innerPts = [];
   for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU;
    const r = 32 + (R() - 0.5) * 12;
    innerPts.push([cx + cos(a) * r - 2, cy + sin(a) * r - 2]);
   }
   poly(innerPts, isBrick ? 'rgba(72,34,28,0.92)' : 'rgba(54,54,56,0.92)', null);
   // 5. Deep jagged dark bullet core
   const corePts = [];
   for (let i = 0; i < 14; i++) {
    const a = (i / 14) * TAU;
    const r = 19 + (i % 2 ? 5 : -3) + (R() - 0.5) * 8;
    corePts.push([cx + cos(a) * r - 1.5, cy + sin(a) * r - 1.5]);
   }
   poly(corePts, '#08080a', 'rgba(24,22,22,0.95)', 1.8);
   // 6. Micro-debris chips scattered around impact
   for (let i = 0; i < 24; i++) {
    const a = R() * TAU, r = 46 + R() * 62;
    const dx = cx + cos(a) * r, dy = cy + sin(a) * r;
    const sz = 1.6 + R() * 3.8;
    c.fillStyle = isBrick
     ? (R() > 0.4 ? 'rgba(184,104,84,0.82)' : 'rgba(42,24,20,0.8)')
     : (R() > 0.4 ? 'rgba(196,194,188,0.82)' : 'rgba(40,40,42,0.8)');
    c.fillRect(dx, dy, sz, sz * (0.6 + R() * 0.8));
   }
  }
 });
 _impactTex[key] = t;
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
  // Combat boot sole silhouette with tread bars (soldiers ONLY)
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
function _makeBarefootTex(isRight) {
 const key = isRight ? 'bareR' : 'bareL';
 if (_impactTex[key]) return _impactTex[key];
 _impactTex[key] = canvasTex(64, 128, c => {
  c.clearRect(0, 0, 64, 128);
  c.save();
  if (isRight) { c.translate(64, 0); c.scale(-1, 1); }
  c.fillStyle = 'rgba(255,255,255,0.86)';
  // Heel
  c.beginPath(); c.ellipse(33, 98, 12.5, 16, 0.06, 0, TAU); c.fill();
  // Lateral arch connecting heel to ball
  c.beginPath();
  c.moveTo(21, 94); c.quadraticCurveTo(17, 70, 19, 48);
  c.lineTo(35, 52); c.quadraticCurveTo(33, 74, 41, 92);
  c.closePath(); c.fill();
  // Forefoot / ball of foot
  c.beginPath(); c.ellipse(31, 48, 16.5, 14, -0.14, 0, TAU); c.fill();
  // 5 distinct toes (big toe on medial/right side for left foot, mirrored for right foot)
  const toes = [
   [43, 21, 6.2, 8.2, -0.12],
   [33, 19, 4.1, 6.0, -0.05],
   [25, 22, 3.6, 5.4, 0.04],
   [18, 27, 3.2, 4.8, 0.12],
   [12, 34, 2.8, 4.1, 0.22]
  ];
  for (const [tx, ty, rx, ry, rot] of toes) {
   c.beginPath(); c.ellipse(tx, ty, rx, ry, rot, 0, TAU); c.fill();
  }
  c.restore();
 });
 return _impactTex[key];
}
const _barePools = [[null, null], [null, null]];
function _getBarePool(u, isRight) {
 const floor = u ? 1 : 0, side = isRight ? 1 : 0;
 if (!_barePools[floor][side]) {
  const mat = new T.MeshBasicMaterial({
   map: _makeBarefootTex(isRight),
   color: 0x261d17,
   transparent: true,
   opacity: 0.56,
   depthWrite: false,
   polygonOffset: true,
   polygonOffsetFactor: -1
  });
  const mesh = new T.InstancedMesh(quad, mat, PERSISTENT_CAPS.track);
  mesh.count = 0;
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  (u ? cellar : city).add(mesh);
  _barePools[floor][side] = { mesh, count: 0 };
 }
 return _barePools[floor][side];
}

const HOLE_VARIANTS = 3;
function _getHolePool(kind, u, variant = 0) {
 const normKind = (kind === 'metal' || kind === 'wood' || kind === 'dirt' || kind === 'brick') ? kind : 'concrete';
 const v = variant % HOLE_VARIANTS;
 const poolKey = normKind + '_' + v;
 const floor = u ? 1 : 0;
 if (!_holePools[floor][poolKey]) {
  const mat = new T.MeshBasicMaterial({
   map: _makeHoleTex(normKind, v),
   transparent: true,
   opacity: 0.98,
   alphaTest: 0.02,
   depthWrite: false,
   polygonOffset: true,
   polygonOffsetFactor: -2,
   polygonOffsetUnits: -2
  });
  const mesh = new T.InstancedMesh(quad, mat, Math.ceil(PERSISTENT_CAPS.hole / HOLE_VARIANTS));
  mesh.count = 0;
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  (floor ? cellar : city).add(mesh);
  _holePools[floor][poolKey] = { mesh, count: 0 };
 }
 return _holePools[floor][poolKey];
}

function addPersistentBulletHole(point, normal, kind, u = 0) {
 if (!point || !normal || kind === 'water') return;
 const variant = Math.floor(rand() * HOLE_VARIANTS);
 const pool = _getHolePool(kind, u, variant);
 const cap = Math.ceil(PERSISTENT_CAPS.hole / HOLE_VARIANTS);
 if (pool.count >= cap) return;
 const sz = kind === 'metal' ? ran(0.11, 0.165) : kind === 'wood' ? ran(0.145, 0.215) : ran(0.155, 0.235);
 _impPos.copy(point).addScaledVector(normal, 0.008);
 _impQuat.copy(poseDir(_impZ, normal));
 _impRoll.setFromAxisAngle(_impZ, ran(0, TAU));
 _impQuat.multiply(_impRoll);
 _impScale.set(sz, sz * ran(0.84, 1.16), 1);
 _impMat4.compose(_impPos, _impQuat, _impScale);
 pool.mesh.setMatrixAt(pool.count, _impMat4);
 pool.count++;
 pool.mesh.count = pool.count;
 pool.mesh.instanceMatrix.needsUpdate = true;
 if (!_restoringImpacts) {
  _savedHoles.push([+point.x.toFixed(2), +point.y.toFixed(2), +point.z.toFixed(2), +normal.x.toFixed(2), +normal.y.toFixed(2), +normal.z.toFixed(2), kind, u ? 1 : 0]);
  if (_savedHoles.length > 350) _savedHoles.shift();
 }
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
 if (!_restoringImpacts) {
  _savedCasings.push([+pos.x.toFixed(2), +pos.y.toFixed(2), +pos.z.toFixed(2), u ? 1 : 0]);
  if (_savedCasings.length > 220) _savedCasings.shift();
 }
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
   color: 0x5e080b,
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
  const sMat = new T.MeshBasicMaterial({ color: 0x5e080b, map: sprayTex, transparent: true, opacity: 0.95, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 });
  const kMat = new T.MeshBasicMaterial({ color: 0x4a0608, map: wallInk, transparent: true, opacity: 0.91, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 });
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

function addPersistentFootprint(x, y, z, angle, wide = false, u = 0, barefoot = false, isRight = false) {
 const pool = (barefoot && !wide) ? _getBarePool(u, isRight) : _getTrackPool(u);
 if (pool.count >= PERSISTENT_CAPS.track) return;
 _impPos.set(x, y + 0.011, z);
 _impQuat.setFromEuler(new T.Euler(-PI / 2, 0, -angle, 'YXZ'));
 _impScale.set(wide ? 0.34 : (barefoot ? 0.125 : 0.145), wide ? 0.48 : (barefoot ? 0.275 : 0.31), 1);
 _impMat4.compose(_impPos, _impQuat, _impScale);
 pool.mesh.setMatrixAt(pool.count, _impMat4);
 pool.count++;
 pool.mesh.count = pool.count;
 pool.mesh.instanceMatrix.needsUpdate = true;
 if (!_restoringImpacts) {
  _savedTracks.push([+x.toFixed(2), +y.toFixed(2), +z.toFixed(2), +angle.toFixed(2), wide ? 1 : 0, u ? 1 : 0, barefoot ? 1 : 0, isRight ? 1 : 0]);
  if (_savedTracks.length > 420) _savedTracks.shift();
 }
}

function _makeBloodSmearTex() {
 if (_impactTex.bloodSmear) return _impactTex.bloodSmear;
 const t = canvasTex(128, 256, c => {
  c.clearRect(0, 0, 128, 256);
  // Directional smeared liquid streaks (dragging/crawling/sliding through wet blood)
  const g = c.createLinearGradient(64, 12, 64, 246);
  g.addColorStop(0, 'rgba(255,255,255,0.0)');
  g.addColorStop(0.14, 'rgba(255,255,255,0.92)');
  g.addColorStop(0.55, 'rgba(255,255,255,0.68)');
  g.addColorStop(0.88, 'rgba(255,255,255,0.22)');
  g.addColorStop(1, 'rgba(255,255,255,0.0)');
  c.fillStyle = g;
  for (let i = 0; i < 9; i++) {
   const sx = 22 + i * 10 + Math.sin(i * 2.1) * 4;
   const w = 6 + (i % 3) * 4;
   const len = 175 + (i % 4) * 18;
   c.beginPath();
   c.ellipse(sx, 128 + (i % 2 ? -8 : 10), w, len * 0.48, 0, 0, TAU);
   c.fill();
  }
 });
 return _impactTex.bloodSmear = t;
}

function _getBloodyBarePool(u, isRight) {
 const floor = u ? 1 : 0, side = isRight ? 1 : 0;
 if (!_bloodyBarePools[floor][side]) {
  const mat = new T.MeshBasicMaterial({
   color: 0xffffff,
   map: _makeBarefootTex(isRight),
   transparent: true,
   opacity: 0.86,
   depthWrite: false,
   polygonOffset: true,
   polygonOffsetFactor: -2,
   polygonOffsetUnits: -2
  });
  const mesh = new T.InstancedMesh(quad, mat, 4096);
  mesh.count = 0;
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  (floor ? cellar : city).add(mesh);
  _bloodyBarePools[floor][side] = { mesh, count: 0 };
 }
 return _bloodyBarePools[floor][side];
}

function _getBloodyBootPool(u) {
 const floor = u ? 1 : 0;
 if (!_bloodyBootPools[floor]) {
  const mat = new T.MeshBasicMaterial({
   color: 0xffffff,
   map: _makeTrackTex(),
   transparent: true,
   opacity: 0.86,
   depthWrite: false,
   polygonOffset: true,
   polygonOffsetFactor: -2,
   polygonOffsetUnits: -2
  });
  const mesh = new T.InstancedMesh(quad, mat, 4096);
  mesh.count = 0;
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  (floor ? cellar : city).add(mesh);
  _bloodyBootPools[floor] = { mesh, count: 0 };
 }
 return _bloodyBootPools[floor];
}

function addBloodyFootprint(x, y, z, angle, u = 0, barefoot = false, isRight = false, strength = 0.85) {
 if (prefs.less) return;
 const pool = barefoot ? _getBloodyBarePool(u, isRight) : _getBloodyBootPool(u);
 const idx = pool.count % 4096;
 _impPos.set(x, y + 0.015, z);
 _impQuat.setFromEuler(new T.Euler(-PI / 2, 0, -angle, 'YXZ'));
 _impScale.set(barefoot ? 0.128 : 0.148, barefoot ? 0.28 : 0.315, 1);
 _impMat4.compose(_impPos, _impQuat, _impScale);
 pool.mesh.setMatrixAt(idx, _impMat4);
 const k = clamp(strength, 0.18, 1.0);
 _impColor.setRGB(0.11 * k, 0.0025 * k, 0.004 * k);
 pool.mesh.setColorAt(idx, _impColor);
 pool.count++;
 pool.mesh.count = min(pool.count, 4096);
 pool.mesh.instanceMatrix.needsUpdate = true;
 if (pool.mesh.instanceColor) pool.mesh.instanceColor.needsUpdate = true;
 if (!_restoringImpacts) {
  _savedBloodyTracks.push([+x.toFixed(2), +y.toFixed(2), +z.toFixed(2), +angle.toFixed(2), u ? 1 : 0, barefoot ? 1 : 0, isRight ? 1 : 0, +k.toFixed(2)]);
  if (_savedBloodyTracks.length > 260) _savedBloodyTracks.shift();
 }
}

function _getBloodSmearPool(u) {
 const floor = u ? 1 : 0;
 if (!_bloodSmearPools[floor]) {
  const mat = new T.MeshPhongMaterial({
   color: 0x4a0608,
   specular: 0x4a2224,
   shininess: 92,
   map: _makeBloodSmearTex(),
   transparent: true,
   opacity: 0.84,
   depthWrite: false,
   polygonOffset: true,
   polygonOffsetFactor: -2,
   polygonOffsetUnits: -2
  });
  const mesh = new T.InstancedMesh(quad, mat, 2048);
  mesh.count = 0;
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  (floor ? cellar : city).add(mesh);
  _bloodSmearPools[floor] = { mesh, count: 0 };
 }
 return _bloodSmearPools[floor];
}

function addBloodSmear(x, y, z, angle, width = 0.24, length = 0.42, strength = 0.85, u = 0) {
 if (prefs.less) return;
 const pool = _getBloodSmearPool(u);
 const idx = pool.count % 2048;
 _impPos.set(x, y + 0.016, z);
 _impQuat.setFromEuler(new T.Euler(-PI / 2, 0, -angle, 'YXZ'));
 _impScale.set(width, length, 1);
 _impMat4.compose(_impPos, _impQuat, _impScale);
 pool.mesh.setMatrixAt(idx, _impMat4);
 const k = clamp(strength, 0.2, 1.0);
 // hotfix: dark-crimson smear, not salmon-pink
 _impColor.setRGB(0.55 + 0.35 * k, 0.5 + 0.3 * k, 0.5 + 0.3 * k);
 pool.mesh.setColorAt(idx, _impColor);
 pool.count++;
 pool.mesh.count = min(pool.count, 2048);
 pool.mesh.instanceMatrix.needsUpdate = true;
 if (pool.mesh.instanceColor) pool.mesh.instanceColor.needsUpdate = true;
 if (!_restoringImpacts) {
  _savedSmears.push([+x.toFixed(2), +y.toFixed(2), +z.toFixed(2), +angle.toFixed(2), +width.toFixed(2), +length.toFixed(2), +k.toFixed(2), u ? 1 : 0]);
  if (_savedSmears.length > 220) _savedSmears.shift();
 }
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
 // Exact shape-accurate compound hitboxes (OBB/Cylinder/Capsule)
 let exactHit = null;
 if (typeof BlackRainHitboxes !== 'undefined') {
  const ex = BlackRainHitboxes.traceHitExact(A, B, floor);
  if (ex && ex.t < bestT) {
   bestT = ex.t;
   exactHit = ex;
   hitSolid = ex.shape;
   nx = ex.normal.x; ny = ex.normal.y; nz = ex.normal.z;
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
 if (exactHit) {
  matKind = exactHit.matKind || 'concrete';
 } else if (hitSolid) {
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

const _impactMeshPool = [];
const _impactSpritePool = [];
const _impactBasicPool = [];
const _impactLambertPool = [];
const _impactSpriteMatPool = [];
function _takeImpactBasic(opts){
 let mat = _impactBasicPool.pop();
 if(!mat) mat = new T.MeshBasicMaterial(opts);
 else {
  if(opts.color!=null) mat.color.setHex(opts.color);
  mat.transparent = !!opts.transparent;
  mat.opacity = opts.opacity!=null?opts.opacity:1;
  mat.blending = opts.blending!=null?opts.blending:T.NormalBlending;
  mat.depthWrite = opts.depthWrite!=null?opts.depthWrite:true;
  mat.side = opts.side!=null?opts.side:T.FrontSide;
 }
 return mat;
}
function _takeImpactLambert(color){
 let mat = _impactLambertPool.pop();
 if(!mat) mat = new T.MeshLambertMaterial({ color });
 else mat.color.setHex(color);
 return mat;
}
function _takeImpactMesh(geo, mat){
 let m = _impactMeshPool.pop();
 if(!m) m = new T.Mesh(geo, mat);
 else { m.geometry = geo; m.material = mat; }
 m.visible = true;
 m.castShadow = false;
 m.receiveShadow = false;
 m.rotation.set(0,0,0);
 return m;
}
function _takeImpactSprite(map, color, opacity){
 let sm = _impactSpritePool.pop();
 if(!sm){
  const mat = new T.SpriteMaterial({ map, color, transparent:true, opacity, depthWrite:false });
  sm = new T.Sprite(mat);
 } else {
  sm.material.map = map;
  sm.material.color.setHex(color);
  sm.material.opacity = opacity;
  sm.visible = true;
 }
 sm.castShadow = false;
 return sm;
}
function _recycleImpactMesh(m){
 if(!m) return;
 detachObj(m);
 if(m.isSprite){
  if(_impactSpritePool.length < 64) _impactSpritePool.push(m);
 } else if(_impactMeshPool.length < 96) {
  _impactMeshPool.push(m);
  const mat = m.material;
  if(mat && mat.isMeshLambertMaterial){ if(_impactLambertPool.length<96) _impactLambertPool.push(mat); }
  else if(mat && mat.isMeshBasicMaterial){ if(_impactBasicPool.length<96) _impactBasicPool.push(mat); }
 }
}

function spawnMaterialImpact(point, normal, matKind, u = 0, fragment = false, noDecal = false) {
 if (_impactVfx.length >= 24) return;
 const world = u ? cellar : city;
 // 1. Persistent bullet hole (except water)
 if (!noDecal && !fragment && matKind !== 'water') {
  addPersistentBulletHole(point, normal, matKind, u);
 }
 // Distance cull particles only if very far (> 55m)
 const dCam = typeof p !== 'undefined' && p ? hypot(point.x - p.x, point.z - p.z) : 0;
 if (dCam > 55) return;
 // Cinematic instanced VFX pool sparks & debris
 if (!u && window._cinemaVFX) {
  if (matKind === 'metal') window._cinemaVFX.spawnImpactSparks(point, normal, fragment ? 6 : 12, 8.5);
  window._cinemaVFX.spawnDebrisBurst(point, normal, matKind, fragment ? 4 : 8);
 }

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
   const mat = _takeImpactBasic({
    color: i % 3 === 0 ? 0xfff3c4 : 0xff9a2e,
    transparent: true,
    opacity: 0.96,
    blending: T.AdditiveBlending,
    depthWrite: false
   });
   const m = _takeImpactMesh(unit, mat);
   m.position.copy(point).addScaledVector(normal, 0.02);
   m.scale.set(0.014, 0.014, ran(0.11, 0.26));
   world.add(m);
   _impactVfx.push({ mesh: m, v: dir.multiplyScalar(spd), t: ran(0.22, 0.48), life: 0.48, grav: 11.5, streak: true, bounce: true, u });
  }
  // Faint metallic smoke wisp
  const sm = _takeImpactSprite(dustTex, 0x60666e, 0.42);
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
   const mat = _takeImpactLambert(i % 2 ? 0x9c6d42 : 0x6e4727);
   const m = _takeImpactMesh(unit, mat);
   m.position.copy(point).addScaledVector(normal, 0.02);
   m.scale.set(ran(0.012, 0.024), ran(0.01, 0.02), ran(0.075, 0.17));
   world.add(m);
   _impactVfx.push({ mesh: m, v: dir.multiplyScalar(ran(2.2, 6.2)), t: ran(0.38, 0.72), life: 0.72, grav: 9.81, spin: V(ran(-14, 14), ran(-14, 14), ran(-14, 14)), u });
  }
  // Warm sawdust puffs
  for (let i = 0; i < (low ? 2 : 3); i++) {
   const sm = _takeImpactSprite(dustTex, 0xb8936a, 0.62);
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
   const mat = _takeImpactBasic({ color: i % 2 ? 0xdcf4ff : 0x9ecce0, transparent: true, opacity: 0.78, depthWrite: false });
   const m = _takeImpactMesh(stone, mat);
   m.position.copy(point).add(V(cos(a) * 0.04, 0.04, sin(a) * 0.04));
   m.scale.set(ran(0.018, 0.04), ran(0.035, 0.085), ran(0.018, 0.04));
   world.add(m);
   _impactVfx.push({ mesh: m, v: V(cos(a) * rSpd, ran(2.2, 4.6), sin(a) * rSpd), t: ran(0.32, 0.62), life: 0.62, grav: 11.2, u });
  }
  // Vertical mist plume
  for (let i = 0; i < 2; i++) {
   const pl = _takeImpactSprite(dustTex, 0xe6f7ff, 0.68);
   pl.position.copy(point).add(V(ran(-0.04, 0.04), 0.14 + i * 0.12, ran(-0.04, 0.04)));
   pl.scale.set(0.28, 0.56, 1);
   world.add(pl);
   _impactVfx.push({ mesh: pl, v: V(ran(-0.2, 0.2), ran(1.1, 1.9), ran(-0.2, 0.2)), t: 0.42, life: 0.42, grav: 1.5, grow: 1.6, puff: true, u });
  }
  // Two expanding concentric ripple rings
  for (let i = 0; i < 2; i++) {
   const rMat = _takeImpactBasic({ color: 0xd8f1fa, transparent: true, opacity: 0.72 - i * 0.18, side: T.DoubleSide, depthWrite: false });
   const ring = _takeImpactMesh(ringMesh, rMat);
   ring.position.set(point.x, point.y + 0.012, point.z);
   ring.rotation.x = -PI / 2;
   ring.scale.setScalar(0.06 + i * 0.08);
   world.add(ring);
   effects.push({ mesh: ring, t: 0.62 + i * 0.16, ring: true, fade: true, pooledImpact: true });
  }
  if (!fragment && dCam < 24) sound(rand() > 0.5 ? 'splash1' : 'splash2', 0.32 / max(1, dCam * 0.25), point, ran(0.95, 1.25));

 } else if (matKind === 'dirt') {
  // Dirt/asphalt pockmark + dark dirt/gravel fountain
  const nChunks = fragment ? 4 : (low ? 6 : 11);
  for (let i = 0; i < nChunks; i++) {
   const dir = _coneDir(normal, 0.95);
   const mat = _takeImpactLambert(i % 2 ? 0x453a30 : 0x2c2825);
   const m = _takeImpactMesh(stone, mat);
   m.position.copy(point).addScaledVector(normal, 0.02);
   m.scale.setScalar(ran(0.016, 0.042));
   world.add(m);
   _impactVfx.push({ mesh: m, v: dir.multiplyScalar(ran(2.0, 5.4)), t: ran(0.35, 0.68), life: 0.68, grav: 10.5, spin: V(ran(-10, 10), ran(-10, 10), ran(-10, 10)), u });
  }
  for (let i = 0; i < (low ? 2 : 3); i++) {
   const sm = _takeImpactSprite(dustTex, 0x5c5349, 0.64);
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
   const mat = _takeImpactLambert(col);
   const m = _takeImpactMesh(stone, mat);
   m.position.copy(point).addScaledVector(normal, 0.025);
   m.scale.set(ran(0.016, 0.044), ran(0.012, 0.032), ran(0.016, 0.044));
   world.add(m);
   _impactVfx.push({ mesh: m, v: dir.multiplyScalar(ran(2.2, 6.4)), t: ran(0.36, 0.72), life: 0.72, grav: 10.2, spin: V(ran(-12, 12), ran(-12, 12), ran(-12, 12)), bounce: true, u });
  }
  // Billowing gray or brick-tinted dust puffs
  const nDust = low ? 2 : 4;
  for (let i = 0; i < nDust; i++) {
   const sm = _takeImpactSprite(dustTex, isBrick ? 0x945c4c : 0x7a8084, 0.46);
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
   _recycleImpactMesh(m);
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

function clearPersistentImpacts() {
 for (let f = 0; f < 2; f++) {
  for (const k in _holePools[f]) {
   _holePools[f][k].count = 0;
   _holePools[f][k].mesh.count = 0;
  }
  if (_casingPools[f]) { _casingPools[f].count = 0; _casingPools[f].mesh.count = 0; }
  if (_bloodPools[f]) { _bloodPools[f].count = 0; _bloodPools[f].mesh.count = 0; }
  if (_wallBloodPools[f]) { _wallBloodPools[f].count = 0; _wallBloodPools[f].mesh.count = 0; }
  if (_wallStreakPools[f]) { _wallStreakPools[f].count = 0; _wallStreakPools[f].mesh.count = 0; }
  if (_trackPools[f]) { _trackPools[f].count = 0; _trackPools[f].mesh.count = 0; }
 }
 for (let i = _impactVfx.length - 1; i >= 0; i--) {
  const m = _impactVfx[i].mesh;
  _recycleImpactMesh(m);
 }
 _impactVfx.length = 0;
 if (_bloodyBootPools[0]) { _bloodyBootPools[0].count = 0; _bloodyBootPools[0].mesh.count = 0; }
 if (_bloodyBootPools[1]) { _bloodyBootPools[1].count = 0; _bloodyBootPools[1].mesh.count = 0; }
 for (let f = 0; f < 2; f++) {
  for (let s = 0; s < 2; s++) if (_bloodyBarePools[f][s]) { _bloodyBarePools[f][s].count = 0; _bloodyBarePools[f][s].mesh.count = 0; }
  if (_bloodSmearPools[f]) { _bloodSmearPools[f].count = 0; _bloodSmearPools[f].mesh.count = 0; }
 }
 _savedHoles.length = 0;
 _savedTracks.length = 0;
 _savedBloodyTracks.length = 0;
 _savedSmears.length = 0;
 _savedCasings.length = 0;
}
window.clearPersistentImpacts = clearPersistentImpacts;

function saveImpactsState() {
 return {
  holes: _savedHoles.slice(-300),
  tracks: _savedTracks.slice(-350),
  bloodyTracks: _savedBloodyTracks.slice(-220),
  smears: _savedSmears.slice(-180),
  casings: _savedCasings.slice(-160)
 };
}
function restoreImpactsState(data) {
 if (!data) return;
 _restoringImpacts = true;
 try {
  for (const h of data.holes || []) {
   addPersistentBulletHole(V(h[0], h[1], h[2]), V(h[3], h[4], h[5]), h[6], h[7]);
   _savedHoles.push(h);
  }
  for (const t of data.tracks || []) {
   addPersistentFootprint(t[0], t[1], t[2], t[3], !!t[4], t[5], !!t[6], !!t[7]);
   _savedTracks.push(t);
  }
  for (const bt of data.bloodyTracks || []) {
   addBloodyFootprint(bt[0], bt[1], bt[2], bt[3], bt[4], !!bt[5], !!bt[6], bt[7]);
   _savedBloodyTracks.push(bt);
  }
  for (const sm of data.smears || []) {
   addBloodSmear(sm[0], sm[1], sm[2], sm[3], sm[4], sm[5], sm[6], sm[7]);
   _savedSmears.push(sm);
  }
  const q0 = new T.Quaternion();
  for (const c of data.casings || []) {
   commitPersistentCasing(V(c[0], c[1], c[2]), q0, c[3]);
   _savedCasings.push(c);
  }
 } finally {
  _restoringImpacts = false;
 }
}
window.saveImpactsState = saveImpactsState;
window.restoreImpactsState = restoreImpactsState;

function prewarmImpactPools() {
  const out = [];
  const z = _impMat4.makeScale(0, 0, 0);
  const touch = (m) => {
    if (m && m.count === 0) {
      m.setMatrixAt(0, z);
      m.count = 1;
      m.instanceMatrix.needsUpdate = true;
      out.push(m);
    }
  };
  try {
    const kinds = ['concrete', 'metal', 'wood', 'soil'];
    for (let ki = 0; ki < kinds.length; ki++) {
      for (let vi = 0; vi < HOLE_VARIANTS; vi++) touch(_getHolePool(kinds[ki], 0, vi)?.mesh);
    }
    touch(_getCasingPool(0)?.mesh);
    touch(_getBloodPool(0)?.mesh);
    const wb = _getWallBloodPool(0);
    if (wb) { touch(wb.spot?.mesh); touch(wb.streak?.mesh); }
    touch(_getTrackPool(0)?.mesh);
    touch(_getBarePool(0, false)?.mesh);
    touch(_getBarePool(0, true)?.mesh);
    touch(_getBloodyBootPool(0)?.mesh);
    touch(_getBloodyBarePool(0, false)?.mesh);
    touch(_getBloodyBarePool(0, true)?.mesh);
    touch(_getBloodSmearPool(0)?.mesh);
  } catch (e) {}
  return out;
}
window.prewarmImpactPools = prewarmImpactPools;
