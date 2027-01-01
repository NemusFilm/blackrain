'use strict';
// ============================================================================
// BlackRain v0.13 — Multi-stage Urine & Diarrhea Textures + Flat Textured
// Flowing Blood Liquid Stream System (replaces giant blood pools)
// ============================================================================

const FLUID_LABELS = ['0', '1 (слаб.)', '2 (сред.)', '3 (сильн.)'];
const urineTexCache = {};
const diarrheaTexCache = {};
let urineDropTex, diarrheaDropTex;


function featherEdges(ctx, w, h) {
 ctx.save();
 ctx.globalCompositeOperation = 'destination-in';
 const g = ctx.createLinearGradient(0, 0, 0, h);
 g.addColorStop(0, 'rgba(255,255,255,0)');
 g.addColorStop(0.10, 'rgba(255,255,255,1)');
 g.addColorStop(0.82, 'rgba(255,255,255,1)');
 g.addColorStop(0.98, 'rgba(255,255,255,0)');
 ctx.fillStyle = g;
 ctx.fillRect(0, 0, w, h);
 ctx.restore();
}

function makeUrineTexture(deg) {
 if (urineTexCache[deg]) return urineTexCache[deg];
 const tex = canvasTex(512, 512, (ctx, w, h) => {
  ctx.clearRect(0, 0, w, h);
  if (deg <= 0) return;
  const cx = w * 0.5, cy = h * (deg === 1 ? 0.34 : deg === 2 ? 0.42 : 0.48);
  const rx = w * (deg === 1 ? 0.16 : deg === 2 ? 0.28 : 0.42);
  const ry = h * (deg === 1 ? 0.18 : deg === 2 ? 0.32 : 0.46);
  const alphaCore = deg === 1 ? 0.62 : deg === 2 ? 0.78 : 0.90;

  // Deterministic pseudo-random for crisp repeatable procedural fabric saturation
  let s = 9187 + deg * 1337;
  const rnd = () => ((s = Math.imul(s, 1664525) + 1013904223 >>> 0) / 4294967296);

  // Outer damp capillary halo (warm translucent yellow-amber darkening)
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1, ry / rx);
  const gOuter = ctx.createRadialGradient(0, 0, rx * 0.12, 0, 0, rx * 1.15);
  gOuter.addColorStop(0, `rgba(196,154,28,${alphaCore})`);
  gOuter.addColorStop(0.42, `rgba(168,128,20,${alphaCore * 0.85})`);
  gOuter.addColorStop(0.76, `rgba(118,88,16,${alphaCore * 0.52})`);
  gOuter.addColorStop(1, 'rgba(84,64,12,0)');
  ctx.fillStyle = gOuter;
  ctx.beginPath();
  ctx.arc(0, 0, rx * 1.15, 0, TAU);
  ctx.fill();
  ctx.restore();

  // Organic soaked cloth blotches around crotch and inner thighs
  const blotches = deg === 1 ? 14 : deg === 2 ? 28 : 48;
  for (let i = 0; i < blotches; i++) {
   const ang = rnd() * TAU;
   const distR = Math.pow(rnd(), 0.72);
   const bx = cx + Math.cos(ang) * rx * 0.82 * distR;
   const by = cy + Math.sin(ang) * ry * 0.85 * distR + (deg >= 2 ? rnd() * h * 0.12 : 0);
   const br = (16 + rnd() * (deg === 1 ? 26 : deg === 2 ? 42 : 56));
   const gb = ctx.createRadialGradient(bx, by, 2, bx, by, br);
   const warm = rnd() > 0.45;
   gb.addColorStop(0, warm ? `rgba(218,176,36,${0.28 + deg * 0.08})` : `rgba(132,96,14,${0.32 + deg * 0.08})`);
   gb.addColorStop(0.65, `rgba(164,122,22,${0.16 + deg * 0.05})`);
   gb.addColorStop(1, 'rgba(120,90,14,0)');
   ctx.fillStyle = gb;
   ctx.beginPath();
   ctx.arc(bx, by, br, 0, TAU);
   ctx.fill();
  }

  // Downward wet seepage rivulets along inner thighs (degrees 2 and 3)
  if (deg >= 2) {
   const streams = deg === 2 ? 6 : 14;
   for (let i = 0; i < streams; i++) {
    const sx = cx + (rnd() - 0.5) * rx * 1.15;
    const sy = cy - ry * 0.1 + rnd() * ry * 0.35;
    const len = h * (deg === 2 ? 0.22 + rnd() * 0.18 : 0.34 + rnd() * 0.28);
    const sw = deg === 2 ? 5 + rnd() * 8 : 7 + rnd() * 12;
    const gs = ctx.createLinearGradient(sx, sy, sx, sy + len);
    gs.addColorStop(0, `rgba(204,162,32,${0.45 + deg * 0.09})`);
    gs.addColorStop(0.7, `rgba(176,136,24,${0.32 + deg * 0.07})`);
    gs.addColorStop(1, 'rgba(140,104,18,0)');
    ctx.strokeStyle = gs;
    ctx.lineWidth = sw;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    let px = sx, py = sy;
    for (let k = 1; k <= 5; k++) {
     px += (rnd() - 0.5) * 14;
     py = sy + (len * k) / 5;
     ctx.lineTo(px, py);
    }
    ctx.stroke();
   }
  }

  // Wet glistening micro-highlights
  const glints = deg * 24;
  for (let i = 0; i < glints; i++) {
   const gx = cx + (rnd() - 0.5) * rx * 1.25;
   const gy = cy + (rnd() - 0.4) * ry * 1.3;
   const gr = 2 + rnd() * 5;
   ctx.fillStyle = `rgba(246,222,118,${0.12 + deg * 0.04})`;
   ctx.beginPath();
   ctx.ellipse(gx, gy, gr, gr * 1.8, 0, 0, TAU);
   ctx.fill();
  }
  featherEdges(ctx, w, h);
 });
 tex.wrapS = tex.wrapT = T.ClampToEdgeWrapping;
 return (urineTexCache[deg] = tex);
}

function makeDiarrheaTexture(deg) {
 if (diarrheaTexCache[deg]) return diarrheaTexCache[deg];
 const tex = canvasTex(512, 512, (ctx, w, h) => {
  ctx.clearRect(0, 0, w, h);
  if (deg <= 0) return;
  const cx = w * 0.5, cy = h * (deg === 1 ? 0.34 : deg === 2 ? 0.42 : 0.49);
  const rx = w * (deg === 1 ? 0.17 : deg === 2 ? 0.29 : 0.43);
  const ry = h * (deg === 1 ? 0.18 : deg === 2 ? 0.33 : 0.47);
  const alphaCore = deg === 1 ? 0.76 : deg === 2 ? 0.88 : 0.96;

  let s = 4421 + deg * 2719;
  const rnd = () => ((s = Math.imul(s, 1664525) + 1013904223 >>> 0) / 4294967296);

  // Core dark brown-ochre wet stain
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1, ry / rx);
  const gCore = ctx.createRadialGradient(0, 0, rx * 0.08, 0, 0, rx * 1.12);
  gCore.addColorStop(0, `rgba(52,29,11,${alphaCore})`);
  gCore.addColorStop(0.45, `rgba(84,48,16,${alphaCore * 0.92})`);
  gCore.addColorStop(0.76, `rgba(116,74,24,${alphaCore * 0.62})`);
  gCore.addColorStop(1, 'rgba(72,44,14,0)');
  ctx.fillStyle = gCore;
  ctx.beginPath();
  ctx.arc(0, 0, rx * 1.12, 0, TAU);
  ctx.fill();
  ctx.restore();

  // Irregular textured dark umber & ochre-olive smears
  const blobs = deg === 1 ? 18 : deg === 2 ? 36 : 62;
  for (let i = 0; i < blobs; i++) {
   const ang = rnd() * TAU;
   const distR = Math.pow(rnd(), 0.68);
   const bx = cx + Math.cos(ang) * rx * 0.86 * distR;
   const by = cy + Math.sin(ang) * ry * 0.88 * distR + (deg >= 2 ? rnd() * h * 0.14 : 0);
   const br = 12 + rnd() * (deg === 1 ? 22 : deg === 2 ? 36 : 50);
   const gb = ctx.createRadialGradient(bx, by, 1, bx, by, br);
   const tone = rnd();
   if (tone < 0.45) {
    gb.addColorStop(0, `rgba(42,22,8,${0.52 + deg * 0.11})`);
    gb.addColorStop(0.65, `rgba(76,42,14,${0.28 + deg * 0.07})`);
   } else if (tone < 0.82) {
    gb.addColorStop(0, `rgba(104,64,20,${0.48 + deg * 0.10})`);
    gb.addColorStop(0.65, `rgba(128,86,28,${0.24 + deg * 0.06})`);
   } else {
    gb.addColorStop(0, `rgba(92,72,22,${0.42 + deg * 0.09})`);
    gb.addColorStop(0.65, `rgba(112,84,28,${0.20 + deg * 0.05})`);
   }
   gb.addColorStop(1, 'rgba(54,32,10,0)');
   ctx.fillStyle = gb;
   ctx.beginPath();
   ctx.ellipse(bx, by, br * (0.7 + rnd() * 0.6), br * (0.9 + rnd() * 0.8), (rnd() - 0.5) * 0.7, 0, TAU);
   ctx.fill();
  }

  // Thick liquid runoff streaks running down rear & inner thighs
  const streaks = deg === 1 ? 3 : deg === 2 ? 9 : 18;
  for (let i = 0; i < streaks; i++) {
   const sx = cx + (rnd() - 0.5) * rx * 1.12;
   const sy = cy - ry * 0.15 + rnd() * ry * 0.35;
   const len = h * (deg === 1 ? 0.12 + rnd() * 0.09 : deg === 2 ? 0.26 + rnd() * 0.18 : 0.38 + rnd() * 0.30);
   const sw = deg === 1 ? 4 + rnd() * 5 : deg === 2 ? 6 + rnd() * 9 : 9 + rnd() * 14;
   const gs = ctx.createLinearGradient(sx, sy, sx, sy + len);
   gs.addColorStop(0, `rgba(56,31,11,${0.72 + deg * 0.08})`);
   gs.addColorStop(0.55, `rgba(98,58,18,${0.58 + deg * 0.08})`);
   gs.addColorStop(1, 'rgba(84,52,16,0)');
   ctx.strokeStyle = gs;
   ctx.lineWidth = sw;
   ctx.lineCap = 'round';
   ctx.beginPath();
   ctx.moveTo(sx, sy);
   let px = sx, py = sy;
   for (let k = 1; k <= 6; k++) {
    px += (rnd() - 0.5) * 18;
    py = sy + (len * k) / 6;
    ctx.lineTo(px, py);
   }
   ctx.stroke();
  }

  // Spatter droplets & wet sheen specks
  const specks = deg * 36;
  for (let i = 0; i < specks; i++) {
   const sx = cx + (rnd() - 0.5) * rx * 1.55;
   const sy = cy + (rnd() - 0.35) * ry * 1.55;
   const sr = 1.5 + rnd() * (deg * 2.2);
   ctx.fillStyle = rnd() > 0.28 ? `rgba(62,35,12,${0.45 + rnd() * 0.35})` : `rgba(164,122,58,${0.22 + rnd() * 0.18})`;
   ctx.beginPath();
   ctx.arc(sx, sy, sr, 0, TAU);
   ctx.fill();
  }
  featherEdges(ctx, w, h);
 });
 tex.wrapS = tex.wrapT = T.ClampToEdgeWrapping;
 return (diarrheaTexCache[deg] = tex);
}

function getFluidGroundTex(kind) {
 if (kind === 'urine') {
  if (!urineDropTex) {
   urineDropTex = canvasTex(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 4, 64, 64, 58);
    g.addColorStop(0, 'rgba(214,172,38,0.86)');
    g.addColorStop(0.55, 'rgba(182,140,26,0.58)');
    g.addColorStop(0.85, 'rgba(142,106,18,0.22)');
    g.addColorStop(1, 'rgba(120,90,14,0)');
    c.fillStyle = g;
    c.beginPath(); c.arc(64, 64, 58, 0, TAU); c.fill();
    for (let i = 0; i < 16; i++) {
     const a = i * 2.399, r = 18 + (i % 5) * 9;
     c.fillStyle = 'rgba(228,190,62,0.52)';
     c.beginPath(); c.arc(64 + Math.cos(a) * r, 64 + Math.sin(a) * r, 4 + (i % 3) * 3, 0, TAU); c.fill();
    }
   });
  }
  return urineDropTex;
 }
 if (!diarrheaDropTex) {
  diarrheaDropTex = canvasTex(128, 128, (c) => {
   const g = c.createRadialGradient(64, 64, 4, 64, 64, 54);
   g.addColorStop(0, 'rgba(54,30,11,0.95)');
   g.addColorStop(0.5, 'rgba(88,52,18,0.78)');
   g.addColorStop(0.82, 'rgba(114,72,24,0.34)');
   g.addColorStop(1, 'rgba(72,44,14,0)');
   c.fillStyle = g;
   c.beginPath(); c.arc(64, 64, 54, 0, TAU); c.fill();
   for (let i = 0; i < 28; i++) {
    const a = i * 2.399, r = 14 + (i % 7) * 7.2;
    c.fillStyle = i % 3 === 0 ? 'rgba(46,24,8,0.82)' : 'rgba(108,68,22,0.68)';
    c.beginPath(); c.arc(64 + Math.cos(a) * r, 64 + Math.sin(a) * r, 2.5 + (i % 4) * 2.4, 0, TAU); c.fill();
   }
  });
 }
 return diarrheaDropTex;
}

// Build conforming pelvis/crotch/inner-thigh/seat SkinnedMesh overlays from Ethan's suit
function buildFluidOverlayGeo(baseGeo, kind) {
 const src = baseGeo.attributes;
 const idx = baseGeo.index.array;
 const offset = kind === 'urine' ? 0.0032 : 0.0050;
 const remap = new Map();
 const pos = [], nrm = [], uv = [], si = [], sw = [], tri = [];
 const p0 = V(), n0 = V();

 const inRegion = (i) => {
  const x = src.position.getX(i), y = src.position.getY(i), z = src.position.getZ(i);
  if (y < 0.49 || y > 0.96 || Math.abs(x) > 0.23) return false;
  if (kind === 'urine') return z < 0.085; // front crotch, pelvis, inner thighs
  return z > -0.075; // rear seat, back pelvis, back & inner thighs
 };

 const addVert = (i) => {
  let id = remap.get(i);
  if (id !== undefined) return id;
  id = pos.length / 3;
  remap.set(i, id);
  p0.fromBufferAttribute(src.position, i);
  n0.fromBufferAttribute(src.normal, i).normalize();
  p0.addScaledVector(n0, offset);
  pos.push(p0.x, p0.y, p0.z);
  nrm.push(n0.x, n0.y, n0.z);
  // Map U across pelvis/thigh width, V top-to-bottom (0.95 -> 0.50)
  const u = clamp(0.5 + (kind === 'urine' ? p0.x : -p0.x) / 0.44, 0.02, 0.98);
  const v = clamp(1 - (0.95 - p0.y) / 0.46, 0.02, 0.98);
  uv.push(u, v);
  for (let k = 0; k < 4; k++) {
   si.push(src.skinIndex.array[i * 4 + k]);
   sw.push(src.skinWeight.array[i * 4 + k]);
  }
  return id;
 };

 for (let j = 0; j < idx.length; j += 3) {
  const a = idx[j], b = idx[j + 1], c = idx[j + 2];
  if (!inRegion(a) && !inRegion(b) && !inRegion(c)) continue;
  tri.push(addVert(a), addVert(b), addVert(c));
 }
 const geo = new T.BufferGeometry();
 geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
 geo.setAttribute('normal', new T.Float32BufferAttribute(nrm, 3));
 geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
 geo.setAttribute('skinIndex', new T.Uint16BufferAttribute(si, 4));
 geo.setAttribute('skinWeight', new T.Float32BufferAttribute(sw, 4));
 geo.setIndex(tri);
 geo.computeBoundingSphere();
 return geo;
}

let urineOverlayGeo = null, diarrheaOverlayGeo = null;
const _urineOverlayMats = [null, null, null, null];
const _diarrheaOverlayMats = [null, null, null, null];

function _getUrineOverlayMat(deg) {
 const d = clamp(deg | 0, 1, 3);
 if (!_urineOverlayMats[d]) {
  _urineOverlayMats[d] = new T.MeshPhongMaterial({
   color: 0xffffff,
   map: makeUrineTexture(d),
   specular: 0xffe896,
   shininess: 112,
   transparent: true,
   opacity: 0.94,
   depthWrite: false,
   polygonOffset: true,
   polygonOffsetFactor: -2,
   polygonOffsetUnits: -2,
   side: T.DoubleSide,
  });
 }
 return _urineOverlayMats[d];
}

function _getDiarrheaOverlayMat(deg) {
 const d = clamp(deg | 0, 1, 3);
 if (!_diarrheaOverlayMats[d]) {
  _diarrheaOverlayMats[d] = new T.MeshPhongMaterial({
   color: 0xffffff,
   map: makeDiarrheaTexture(d),
   specular: 0x6e5032,
   shininess: 76,
   transparent: true,
   opacity: 0.97,
   depthWrite: false,
   polygonOffset: true,
   polygonOffsetFactor: -3,
   polygonOffsetUnits: -3,
   side: T.DoubleSide,
  });
 }
 return _diarrheaOverlayMats[d];
}

function attachFluidOverlays(f) {
 if ((!f.hero && !f.isClone) || f.fluidOverlays || !f.skin?.skeleton) return;
 if (!urineOverlayGeo) urineOverlayGeo = buildFluidOverlayGeo(mainSuit, 'urine');
 if (!diarrheaOverlayGeo) diarrheaOverlayGeo = buildFluidOverlayGeo(mainSuit, 'diarrhea');

 const uMesh = new T.SkinnedMesh(urineOverlayGeo, _getUrineOverlayMat(1));
 uMesh.frustumCulled = false;
 uMesh.visible = false;
 uMesh.renderOrder = 2;
 uMesh.bind(f.skin.skeleton, f.skin.bindMatrix);
 f.root.add(uMesh);

 const dMesh = new T.SkinnedMesh(diarrheaOverlayGeo, _getDiarrheaOverlayMat(1));
 dMesh.frustumCulled = false;
 dMesh.visible = false;
 dMesh.renderOrder = 3;
 dMesh.bind(f.skin.skeleton, f.skin.bindMatrix);
 f.root.add(dMesh);

 f.fluidOverlays = { uMesh, dMesh, uDeg: 0, dDeg: 0, dripTimer: ran(0.4, 1.4) };
}

function updateFluidOverlays(a, f) {
 if (!f || (!f.hero && !f.isClone)) return;
 if (!f.fluidOverlays) attachFluidOverlays(f);
 const ov = f.fluidOverlays;
 if (!ov) return;
 const bisected = !!(a.loss & bodyBits);
 const uDeg = clamp(Math.round(a.urine || 0), 0, 3);
 const dDeg = clamp(Math.round(a.diarrhea || 0), 0, 3);

 ov.uMesh.visible = !f.isIshimura && !prefs.less && !bisected && uDeg > 0;
 if (ov.uMesh.visible && ov.uDeg !== uDeg) {
  ov.uMesh.material = _getUrineOverlayMat(uDeg);
  ov.uDeg = uDeg;
 }
 ov.dMesh.visible = !f.isIshimura && !prefs.less && !bisected && dDeg > 0;
 if (ov.dMesh.visible && ov.dDeg !== dDeg) {
  ov.dMesh.material = _getDiarrheaOverlayMat(dDeg);
  ov.dDeg = dDeg;
 }

 // Ground wet drips/spatter beneath Ethan AND nearby clones during live gameplay
 const isHeroOrClone = a === p || !!a.isClone;
 if (isHeroOrClone && playing && !prefs.less && !bisected && (uDeg > 0 || dDeg > 0)) {
  if (a !== p && dist(a, p) > 16) return;
  ov.dripTimer -= dt;
  if (ov.dripTimer <= 0) {
   const maxDeg = max(uDeg, dDeg);
   const baseRate = maxDeg === 3 ? ran(0.65, 1.25) : maxDeg === 2 ? ran(1.3, 2.2) : ran(2.4, 4.0);
   ov.dripTimer = a === p ? baseRate : baseRate * 1.65;
   const pel = f.r?.[0]?.getWorldPosition ? f.r[0].getWorldPosition(V()) : V(a.x, (a.y || 0) + 0.85, a.z);
   const u = a.under || 0;
   const gy = levelAt(pel.x, pel.z, pel.y, u) + 0.015;
   if (uDeg > 0 && (dDeg === 0 || rand() < 0.55)) {
    const sz = (0.14 + uDeg * 0.11) * ran(0.85, 1.2);
    const m = decal(u ? cellar : city, pel.x + ran(-0.07, 0.07), gy, pel.z + ran(-0.07, 0.07), sz, sz * 0.9, 0xd8b030, 0.52 + uDeg * 0.11, getFluidGroundTex('urine'));
    m.rotation.z = ran(0, TAU);
    addMark(m, [pel.x, pel.z, sz, u, false, gy]);
   }
   if (dDeg > 0 && (uDeg === 0 || rand() < 0.65)) {
    const sz = (0.15 + dDeg * 0.12) * ran(0.82, 1.25);
    const m = decal(u ? cellar : city, pel.x + ran(-0.08, 0.08), gy + 0.002, pel.z + ran(-0.08, 0.08), sz, sz * 0.85, 0x583412, 0.68 + dDeg * 0.09, getFluidGroundTex('diarrhea'));
    m.rotation.z = ran(0, TAU);
    addMark(m, [pel.x, pel.z, sz, u, false, gy]);
   }
  }
 }
}

// Natural trauma/shock escalation of urine & diarrhea (Ethan + Clones)
function tickFluidTrauma(a) {
 if (!a || a.captive) return;
 if (a !== p && !a.isClone) return;
 if (a.isClone && (a.dead || a.hp <= 0)) return;
 let autoU = 0, autoD = 0;
 const hasPelvisEvisc = (a.holes || []).some(h => h.evisc === 'pelvis' || h.evisc === 'abdomen_lower' || h.evisc === 'abdomen_mid');
 const hasDeepBelly = (a.holes || []).some(h => (h.deep || h.open) && h.y > 0.72 && h.y < 1.12);
 if (hasPelvisEvisc) { autoU = 3; autoD = 3; }
 else if (hasDeepBelly) { autoU = max(autoU, 2); autoD = max(autoD, 2); }
 if (a.isClone) {
  const hpFrac = (a.hp || 0) / max(1, a.maxHp || 50);
  const panic = a.panic || 0, fear = a.fear || 0;
  if (panic > 78 || (fear > 84 && hpFrac < 0.55)) { autoU = max(autoU, 3); autoD = max(autoD, 3); }
  else if (panic > 56 || fear > 68 || hpFrac < 0.5) { autoU = max(autoU, 2); autoD = max(autoD, 2); }
  else if (panic > 34 || fear > 46 || hpFrac < 0.78 || (a.bleed || 0) > 0.3) { autoU = max(autoU, 1); autoD = max(autoD, 1); }
 } else {
  if ((a.panic || 0) > 85 || (a.pain || 0) > 82) { autoU = max(autoU, 2); autoD = max(autoD, 1); }
  else if ((a.panic || 0) > 62 || (a.fear || 0) > 78) { autoU = max(autoU, 1); }
  if ((a.belly || 0) > 58 && (a.pain || 0) > 55) autoD = max(autoD, 2);
 }
 if (autoU > (a.urine || 0)) a.urine = autoU;
 if (autoD > (a.diarrhea || 0)) a.diarrhea = autoD;
}

function setFluidStains(urineDeg, diarrheaDeg) {
 const u = clamp(Math.round(urineDeg || 0), 0, 3);
 const d = clamp(Math.round(diarrheaDeg || 0), 0, 3);
 if (typeof p !== 'undefined' && p) { p.urine = u; p.diarrhea = d; }
 if (typeof poseSample !== 'undefined' && poseSample) { poseSample.urine = u; poseSample.diarrhea = d; }
 if (typeof player !== 'undefined' && player && p) updateFluidOverlays(p, player);
 if (typeof standIn !== 'undefined' && standIn && poseSample) updateFluidOverlays(poseSample, standIn);
 if (typeof syncFluidButtons === 'function') syncFluidButtons();
}
window.setFluidStains = setFluidStains;

// ============================================================================
// v0.21 REALISTIC PHYSICALLY GROUNDED BLOOD LIQUID SYSTEM
// 1. 100% wound-originated surface flow -> lowest drip edge (ZERO mid-air drops)
// 2. Body-to-body & world-object liquid cascade (cheek->chin->hand->floor/object)
// 3. Accumulating, organically spreading puddles (1 draw call InstancedMesh)
// 4. Body smearing (crawling/prone/ragdoll) & fading bloody footsteps
// 5. Post-mortem corpse bleeding
// 6. Finite blood volume (4800 mL) & natural minor-wound clotting
// ============================================================================

const BLOOD_MAX_ML = 4800;
const MAX_BLOOD_DROPS = 260;
const MAX_BLOOD_PUDDLES = 140;
const MAX_BLOOD_RIVULETS = 180;
const MAX_BLOOD_CARDS = 160; // short-lived impact sprays only

const _bloodMetrics = {
 woundDrips: 0,
 maxOriginDist: 0,
 bodyCascades: 0,
 objectDrips: 0,
 puddleMerges: 0,
 smears: 0,
 bloodyFootsteps: 0,
 depletedBodies: 0,
 activeDrops: 0,
 activePuddles: 0,
};
window._bloodMetrics = _bloodMetrics;

function initBloodReserve(a) {
 if (!a) return;
 if (a.bloodMaxMl == null) a.bloodMaxMl = BLOOD_MAX_ML;
 if (a.bloodMl == null) a.bloodMl = a.bloodMaxMl;
}
window.initBloodReserve = initBloodReserve;

// --- Shared impact spray cards (brief 0.22-0.34s hit bursts ONLY, never lingering drops) ---
const bloodCards = [];
let bloodSheetTex = null;
let bloodCardGeo = null;
const bloodCardMats = [];
const _bCamPos = V(), _bToCam = V(), _bUp = V(), _bRight = V(), _bFwd = V(), _bMat = new T.Matrix4();

function getBloodSheetTextures() {
 if (bloodSheetTex) return bloodSheetTex;
 bloodSheetTex = [];
 for (let v = 0; v < 2; v++) {
  let s = 7711 + v * 3571;
  const rnd = () => ((s = Math.imul(s, 1664525) + 1013904223 >>> 0) / 4294967296);
  const t = canvasTex(128, 128, (ctx, w, h) => {
   ctx.clearRect(0, 0, w, h);
   const cx = w * 0.5, cy = h * 0.5;
   const g0 = ctx.createRadialGradient(cx, cy, 4, cx, cy, 52);
   g0.addColorStop(0, 'rgba(94,8,11,0.92)');
   g0.addColorStop(0.5, 'rgba(84,4,9,0.72)');
   g0.addColorStop(0.85, 'rgba(54,2,6,0.25)');
   g0.addColorStop(1, 'rgba(40,1,4,0)');
   ctx.fillStyle = g0;
   ctx.beginPath(); ctx.ellipse(cx, cy, 38, 52, 0, 0, TAU); ctx.fill();
   for (let i = 0; i < 18; i++) {
    const a = rnd() * TAU, d = Math.pow(rnd(), 0.7) * 42;
    const px = cx + Math.cos(a) * d * 0.85, py = cy + Math.sin(a) * d * 1.05, r = 3 + rnd() * 11;
    const g = ctx.createRadialGradient(px, py, 1, px, py, r);
    g.addColorStop(0, 'rgba(94,8,11,0.8)');
    g.addColorStop(1, 'rgba(48,2,6,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(px, py, r * 0.8, r * 1.2, a * 0.25, 0, TAU); ctx.fill();
   }
  });
  bloodSheetTex.push(t);
 }
 return bloodSheetTex;
}

function getBloodCardMat(variant) {
 if (!bloodCardMats.length) {
  const texs = getBloodSheetTextures();
  for (let i = 0; i < texs.length; i++) {
   bloodCardMats.push(new T.MeshBasicMaterial({
    map: texs[i],
    color: 0xffffff,
    transparent: true,
    opacity: 0.88,
    depthWrite: false,
    side: T.DoubleSide,
   }));
  }
 }
 return bloodCardMats[variant % bloodCardMats.length];
}

const _bloodCardMeshes = [null, null];
const _bcQuat = new T.Quaternion(), _bcScale = new T.Vector3(), _bcMat4 = new T.Matrix4();
function _getBloodCardInstMesh(u) {
 const fl = u ? 1 : 0;
 if (!_bloodCardMeshes[fl]) {
  if (!bloodCardGeo) bloodCardGeo = new T.PlaneGeometry(1, 1);
  const m = new T.InstancedMesh(bloodCardGeo, getBloodCardMat(0), MAX_BLOOD_CARDS);
  m.count = 0;
  m.frustumCulled = false;
  m.renderOrder = 4;
  (fl ? cellar : city).add(m);
  _bloodCardMeshes[fl] = m;
 }
 return _bloodCardMeshes[fl];
}
function spawnBloodCard(pos, vel, u, width, height, life) {
 if (prefs.less || !pos) return;
 if (bloodCards.length >= MAX_BLOOD_CARDS) bloodCards.shift();
 _getBloodCardInstMesh(u);
 bloodCards.push({ u: u ? 1 : 0, pos: pos.clone(), vel: vel.clone(), w0: width, h0: height, age: 0, life });
}

// Impact burst ONLY at moment of bullet/melee hit
function bloodStreamBurst(pos, u, count = 10, arterial = true) {
 if (prefs.less || !pos) return;
 const n = prefs.low ? Math.ceil(count * 0.5) : min(16, count);
 for (let j = 0; j < n; j++) {
  const sp = arterial ? ran(0.55, 1.65) : ran(0.25, 0.85);
  const ang = ran(0, TAU);
  const vel = V(cos(ang) * sp, ran(0.05, arterial ? 0.95 : 0.45), sin(ang) * sp);
  const w = arterial ? ran(0.015, 0.032) : ran(0.011, 0.022);
  const h = arterial ? ran(0.020, 0.044) : ran(0.015, 0.030);
  spawnBloodCard(pos, vel, u, w, h, ran(0.18, 0.30));
 }
}

// --- Safe, 100% guarded live wound 3D world position ---
function woundWorldPos(a, f, h) {
 if (!f || !h) return null;
 if (h.edge) {
  const cap = f.caps?.find(m => m.userData?.region === h.edge);
  if (cap?.geometry?.attributes?.position) {
   const center = V().fromBufferAttribute(cap.geometry.attributes.position, 2);
   if (center.lengthSq() > 0.0001) return cap.localToWorld(center);
  }
  const b0 = clamp(h.bone ?? 0, 0, (f.r?.length || 1) - 1);
  return f.r?.[b0]?.getWorldPosition ? f.r[b0].getWorldPosition(V()) : null;
 }
 if (h.face && f.head) {
  const hp = f.isFuse ? f.r?.[4] : f.head;
  if (hp?.localToWorld) return hp.localToWorld(V(h.face[0], h.face[1], h.face[2]));
 }
 if (h.ids && h.weights) {
  const s = h.uv ? f.head?.userData?.face?.mesh : f.skin;
  if (s?.getVertexPosition && s.localToWorld) {
   const q = V();
   for (let j = 0; j < 3; j++) q.addScaledVector(s.getVertexPosition(h.ids[j], V()), h.weights[j]);
   return s.localToWorld(q);
  }
 }
 const bIdx = clamp(h.bone ?? 0, 0, (f.r?.length || 1) - 1);
 if (f.rag?.n?.[bIdx]) {
  const base = f.rag.n[bIdx].clone();
  if (h.boneLocal) {
   base.x += clamp(h.boneLocal[0], -0.14, 0.14);
   base.y += clamp(h.boneLocal[1], -0.10, 0.10);
   base.z += clamp(h.boneLocal[2], -0.14, 0.14);
  }
  return base;
 }
 if (f.r?.[bIdx]?.localToWorld && rest?.[bIdx]) {
  const lp = h.boneLocal
   ? V(h.boneLocal[0], h.boneLocal[1], h.boneLocal[2])
   : V((h.x || 0) - rest[bIdx].x, (h.y ?? rest[bIdx].y) - rest[bIdx].y, (h.z || 0) - rest[bIdx].z);
  return f.r[bIdx].localToWorld(lp);
 }
 return V(a.x || 0, (a.y || 0) + 0.9, a.z || 0);
}

// Compute the exact lowest drip edge on the same body part along world gravity (-Y)
// hotfix: blood follows world gravity (0,-1,0) expressed in the wounded bone's live local space,
// projected onto the wound surface tangent plane.
function _gravityFlowDir(f, h, wPos) {
 const bIdx = clamp(h.bone ?? 0, 0, (f.r?.length || 1) - 1);
 const bone = f.r?.[bIdx] || f.root;
 const g = V(0, -1, 0);
 let n = null;
 if (bone?.getWorldQuaternion) {
  bone.updateWorldMatrix?.(true, false);
  const q = bone.getWorldQuaternion(new T.Quaternion());
  const localG = g.clone().applyQuaternion(q.clone().invert()); // gravity in bone local space
  // surface normal: outward from bone axis (radial XZ), or stored wound normal
  const nLocal = h.boneLocalN ? V(h.boneLocalN[0], h.boneLocalN[1], h.boneLocalN[2])
   : h.faceN ? V(h.faceN[0], h.faceN[1], h.faceN[2])
   : V(h.boneLocal ? h.boneLocal[0] : (h.x || 0), 0, h.boneLocal ? h.boneLocal[2] : (h.z || -1));
  if (nLocal.lengthSq() < 1e-6) nLocal.set(0, 0, -1);
  nLocal.normalize();
  localG.addScaledVector(nLocal, -localG.dot(nLocal)); // project onto tangent plane
  if (localG.lengthSq() < 1e-5) localG.set(0, -1, 0);
  g.copy(localG.applyQuaternion(q)); // back to world
 }
 if (g.lengthSq() < 1e-6) g.set(0, -1, 0);
 return g.normalize();
}
function _woundDripEdge(a, f, h, wPos) {
 {
  const dir = _gravityFlowDir(f, h, wPos);
  const u0 = a.under || 0;
  const floorY0 = levelAt(wPos.x, wPos.z, wPos.y, u0);
  const len = (h.deep || h.open || h.evisc) ? 0.20 : 0.11;
  const edge = wPos.clone().addScaledVector(dir, len);
  if (edge.y < floorY0 + 0.012) {
   // stop the rivulet where it reaches the floor plane
   const dy = wPos.y - (floorY0 + 0.012);
   if (dir.y < -1e-3 && dy > 0) edge.copy(wPos).addScaledVector(dir, min(len, dy / -dir.y));
   edge.y = max(edge.y, floorY0 + 0.012);
  }
  return edge;
 }

 const u = a.under || 0;
 const floorY = levelAt(wPos.x, wPos.z, wPos.y, u);
 const isLying = a.hp <= 0 || a.dead || a.out || a.stance === 2 || !!f.rag;
 if (isLying) {
  // Lying/corpse: blood flows down the side of the body to the lowest edge right above the floor
  const edge = wPos.clone();
  edge.y = max(floorY + 0.014, wPos.y - 0.048);
  return edge;
 }
 const bIdx = clamp(h.bone ?? 0, 0, (f.r?.length || 1) - 1);
 // Head / face wound: flows down cheek/forehead to chin/jawline!
 if (bIdx === 4 || h.headHit || h.face || h.uv) {
  const hp = f.isFuse ? f.r?.[4] : f.head;
  if (hp?.localToWorld) {
   const fx = h.face ? h.face[0] : clamp(h.x || 0, -0.07, 0.07);
   const fz = h.face ? h.face[2] : -0.075;
   const chin = hp.localToWorld(V(fx * 0.42, -0.092, clamp(fz * 0.85, -0.09, -0.045)));
   if (chin.y < wPos.y - 0.01) return chin;
  }
  const edge = wPos.clone();
  edge.y = max(floorY + 0.04, wPos.y - 0.11);
  return edge;
 }
 // Arm / forearm / hand: flow along limb toward lower joint (elbow -> wrist -> fingertips)
 const nextDown = { 8: 9, 9: 10, 14: 15, 15: 16, 5: 6, 6: 7, 11: 12, 12: 13, 3: 2, 2: 1, 1: 0 };
 const childIdx = nextDown[bIdx];
 if (childIdx != null && f.r?.[childIdx]?.getWorldPosition) {
  const cp = f.r[childIdx].getWorldPosition(V());
  if (cp.y < wPos.y - 0.02) {
   // Flow along surface toward the lower joint
   const dir = cp.clone().sub(wPos);
   const len = min(dir.length(), 0.24);
   if (len > 0.01) {
    const edge = wPos.clone().addScaledVector(dir.normalize(), len);
    edge.y = max(floorY + 0.03, edge.y);
    return edge;
   }
  }
 }
 // Default: flow straight down the surface of this body part
 const edge = wPos.clone();
 edge.y = max(floorY + 0.03, wPos.y - 0.14);
 return edge;
}

function woundSeverityOf(h, ser, minB) {
 const hard = !!(h && (h.deep || h.open || h.evisc || h.fractured || h.edge));
 const art = !!(h && (h.edge || h.open || h.evisc || (ser >= 1.1 && hard)));
 if (art) return { sev: clamp(1.2 + ser * 0.45, 1.2, 3.0), art: true, hard };
 if (hard || ser > 0) return { sev: clamp(0.8 + ser * 0.35, 0.8, 2.0), art: false, hard };
 return { sev: clamp(0.30 + minB * 0.45, 0.25, 0.90), art: false, hard };
}

// --- Pooled 3D Surface Rivulets (wet crimson liquid running along skin/cheek/hand) ---
const _rivuletMeshes = [null, null];
// v0.22: Thick viscous dark-brown fecal ooze rivulets from large pelvis/hip/thigh wounds when soiled (diarrhea >= 1)
const MAX_FECAL_RIVULETS = 32;
const _fecalRivMeshes = [null, null];
let _fecalRivGeo = null, _fecalRivMat = null;
function _getFecalRivuletMesh(u) {
 const fl = u ? 1 : 0;
 if (!_fecalRivMeshes[fl]) {
  if (!_fecalRivGeo) _fecalRivGeo = new T.CylinderGeometry(0.0085, 0.0115, 1.0, 6, 1);
  if (!_fecalRivMat) _fecalRivMat = new T.MeshPhongMaterial({ color: 0x3b220c, specular: 0x5c3c1e, shininess: 68, transparent: true, opacity: 0.96 });
  const m = new T.InstancedMesh(_fecalRivGeo, _fecalRivMat, MAX_FECAL_RIVULETS);
  m.instanceMatrix.setUsage(T.DynamicDrawUsage);
  m.frustumCulled = false; m.count = 0;
  (fl ? cellar : city).add(m);
  _fecalRivMeshes[fl] = m;
 }
 return _fecalRivMeshes[fl];
}
const _rivMat4 = new T.Matrix4();
const _rivQuat = new T.Quaternion();
const _rivPos = V(), _rivDir = V(), _rivScale = V();
const _rivY = V(0, 1, 0);

function _getRivuletMesh(u) {
 const fl = u ? 1 : 0;
 if (!_rivuletMeshes[fl]) {
  const geo = new T.CylinderGeometry(0.0042, 0.0062, 1.0, 5, 1);
  const mat = new T.MeshPhongMaterial({
   color: 0x4a0608,
   specular: 0x4a2224,
   shininess: 118,
   transparent: true,
   opacity: 0.92,
   depthWrite: false,
  });
  const m = new T.InstancedMesh(geo, mat, MAX_BLOOD_RIVULETS);
  m.count = 0;
  m.frustumCulled = false;
  m.renderOrder = 3;
  (fl ? cellar : city).add(m);
  _rivuletMeshes[fl] = m;
 }
 return _rivuletMeshes[fl];
}

// --- Pooled 3D Falling Blood Droplets (InstancedMesh, zero per-drop allocations) ---
const _bloodDrops = [];
for (let i = 0; i < MAX_BLOOD_DROPS; i++) {
 _bloodDrops.push({
  active: false, u: 0,
  pos: V(), vel: V(),
  vol: 0.04, age: 0, maxAge: 2.2,
  actor: null, sourceBone: -1, cascadeDepth: 0
 });
}
const _bloodDropMeshes = [null, null];
const _dropMat4 = new T.Matrix4();
const _dropScale = V();

function _getBloodDropMesh(u) {
 const fl = u ? 1 : 0;
 if (!_bloodDropMeshes[fl]) {
  const geo = new T.SphereGeometry(0.0085, 6, 6);
  const mat = new T.MeshPhongMaterial({
   color: 0x5e080b,
   specular: 0x4e2426,
   shininess: 122,
  });
  const m = new T.InstancedMesh(geo, mat, MAX_BLOOD_DROPS);
  m.count = 0;
  m.frustumCulled = false;
  m.renderOrder = 4;
  (fl ? cellar : city).add(m);
  _bloodDropMeshes[fl] = m;
 }
 return _bloodDropMeshes[fl];
}

function spawnBloodDrip(pos, u, sev, stream, actor = null, sourceBone = -1, cascadeDepth = 0) {
 if (prefs.less || !pos) return;
 let slot = null;
 for (let i = 0; i < MAX_BLOOD_DROPS; i++) {
  if (!_bloodDrops[i].active) { slot = _bloodDrops[i]; break; }
 }
 if (!slot) slot = _bloodDrops[Math.floor(rand() * MAX_BLOOD_DROPS)];
 slot.active = true;
 slot.u = u ? 1 : 0;
 // Spawn at the EXACT 3D drip edge (ZERO mid-air offset!)
 slot.pos.copy(pos);
 const vx = actor ? (actor.vx || 0) * 0.35 : 0;
 const vz = actor ? (actor.vz || 0) * 0.35 : 0;
 slot.vel.set(vx + ran(-0.015, 0.015), stream ? ran(-0.28, -0.12) : ran(-0.10, -0.03), vz + ran(-0.015, 0.015));
 slot.vol = stream ? clamp(0.045 + sev * 0.018, 0.045, 0.11) : clamp(0.024 + sev * 0.010, 0.022, 0.055);
 slot.age = 0;
 slot.maxAge = 2.4;
 slot.actor = actor;
 slot.sourceBone = sourceBone;
 slot.cascadeDepth = cascadeDepth;
 _bloodMetrics.woundDrips++;
}

// --- Pooled Accumulating, Organically Spreading Blood Puddles (1 InstancedMesh per floor) ---
const _bloodPuddles = [];
let _puddleTex = null;
const _puddleMeshes = [null, null];
const _puddleMat4 = new T.Matrix4();
const _puddleQuat = new T.Quaternion();
const _puddlePos = V(), _puddleScale = V();
const _puddleColor = new T.Color();
const _puddleEuler = new T.Euler();

function _getOrganicPuddleTex() {
 if (_puddleTex) return _puddleTex;
 _puddleTex = canvasTex(512, 512, (ctx, w, h) => {
  ctx.clearRect(0, 0, w, h);
  const cx = w * 0.5, cy = h * 0.5;
  // Build organic multi-lobed liquid puddle silhouette
  ctx.save();
  ctx.beginPath();
  const N = 72;
  for (let i = 0; i <= N; i++) {
   const a = (i / N) * TAU;
   const r = 178 + 26 * Math.sin(a * 3 + 0.7) + 18 * Math.cos(a * 5 - 1.1) + 11 * Math.sin(a * 7 + 2.3) + 6 * Math.cos(a * 11);
   const px = cx + Math.cos(a) * r;
   const py = cy + Math.sin(a) * r;
   if (i === 0) ctx.moveTo(px, py);
   else ctx.lineTo(px, py);
  }
  ctx.closePath();
  const g = ctx.createRadialGradient(cx - 14, cy - 12, 18, cx, cy, 224);
  g.addColorStop(0.0, 'rgba(210,200,200,0.96)');
  g.addColorStop(0.45, 'rgba(185,175,175,0.90)');
  g.addColorStop(0.75, 'rgba(145,138,138,0.68)');
  g.addColorStop(0.91, 'rgba(110,104,104,0.24)');
  g.addColorStop(1.0, 'rgba(90,85,85,0.0)');
  ctx.fillStyle = g;
  ctx.fill();
  // Subtle satellite micro-droplets around perimeter
  for (let i = 0; i < 16; i++) {
   const a = i * 2.39996 + 0.4;
   const d = 198 + (i % 5) * 11;
   const r = 4 + (i % 4) * 3.2;
   ctx.fillStyle = 'rgba(230,230,230,0.72)';
   ctx.beginPath(); ctx.ellipse(cx + Math.cos(a) * d, cy + Math.sin(a) * d, r, r * 0.78, a, 0, TAU); ctx.fill();
  }
  ctx.restore();
 });
 return _puddleTex;
}

function _getPuddleMesh(u) {
 const fl = u ? 1 : 0;
 if (!_puddleMeshes[fl]) {
  const mat = new T.MeshPhongMaterial({
   color: 0x4a0608,
   specular: 0x2c0e11,
   shininess: 82,
   map: _getOrganicPuddleTex(),
   transparent: true,
   opacity: 0.90,
   depthWrite: false,
   polygonOffset: true,
   polygonOffsetFactor: -2,
   polygonOffsetUnits: -4,
  });
  const m = new T.InstancedMesh(quad, mat, MAX_BLOOD_PUDDLES);
  m.count = 0;
  m.frustumCulled = false;
  m.renderOrder = 1;
  (fl ? cellar : city).add(m);
  _puddleMeshes[fl] = m;
 }
 return _puddleMeshes[fl];
}

function feedBloodPuddle(x, z, u = 0, vol = 0.04, y = 0, solid = null) {
 if (prefs.less) return null;
 const fl = u ? 1 : 0;
 const baseY = solid ? solid.top : levelAt(x, z, y, fl);
 // Try to merge into an existing nearby puddle on the same surface
 let target = null;
 let bestD = 1e9;
 for (let i = 0; i < _bloodPuddles.length; i++) {
  const pd = _bloodPuddles[i];
  if (pd.u !== fl || abs(pd.y - baseY) > 0.22) continue;
  const mergeR = max(0.42, pd.radius * 0.88);
  const d = hypot(pd.x - x, pd.z - z);
  if (d < mergeR && d < bestD) { bestD = d; target = pd; }
 }
 if (target) {
  target.volume = min(14.0, target.volume + vol);
  target.x += (x - target.x) * clamp(vol / max(0.25, target.volume), 0, 0.12);
  target.z += (z - target.z) * clamp(vol / max(0.25, target.volume), 0, 0.12);
  target.wetness = min(1.0, target.wetness + vol * 1.4);
  target.age = max(0, target.age - vol * 8);
  target.targetRadius = clamp(0.055 + Math.pow(target.volume, 0.46) * 0.44, 0.055, solid ? 0.55 : 1.38);
  if (solid && !target.solid) target.solid = solid;
  _bloodMetrics.puddleMerges++;
  return target;
 }
 // Allocate new puddle (evict oldest dried puddle if at cap)
 if (_bloodPuddles.length >= MAX_BLOOD_PUDDLES) {
  let evictIdx = 0, oldest = -1;
  for (let i = 0; i < _bloodPuddles.length; i++) {
   const score = _bloodPuddles[i].age - _bloodPuddles[i].wetness * 30;
   if (score > oldest) { oldest = score; evictIdx = i; }
  }
  _bloodPuddles.splice(evictIdx, 1);
 }
 const r0 = clamp(0.055 + Math.pow(vol, 0.46) * 0.44, 0.055, solid ? 0.55 : 1.38);
 const pd = {
  x, y: baseY, z, u: fl,
  volume: vol,
  radius: min(0.06, r0),
  targetRadius: r0,
  wetness: 1.0,
  age: 0,
  rot: ran(0, TAU),
  aspect: ran(0.84, 1.16),
  solid: solid || null,
  edgeDripAcc: 0,
 };
 _bloodPuddles.push(pd);
 return pd;
}
window.feedBloodPuddle = feedBloodPuddle;

function queryBloodPuddle(x, z, y = 0, u = 0) {
 const fl = u ? 1 : 0;
 let best = null;
 for (let i = 0; i < _bloodPuddles.length; i++) {
  const pd = _bloodPuddles[i];
  if (pd.u !== fl || pd.wetness < 0.12 || abs(pd.y - y) > 0.35) continue;
  const d = hypot(pd.x - x, pd.z - z);
  if (d <= pd.radius + 0.14) {
   if (!best || pd.wetness > best.wetness) best = pd;
  }
 }
 return best;
}
window.queryBloodPuddle = queryBloodPuddle;

// Body-to-body capsule intersection test for falling drops (e.g., chin -> raised hand / forearm / chest)
const _capA = V(), _capB = V(), _capAB = V(), _capAP = V(), _capClosest = V();
const _BODY_CAPSULES = [
 // [boneA, boneB, radius, targetBone]
 [9, 10, 0.068, 10],   // left forearm -> left hand
 [15, 16, 0.068, 16],  // right forearm -> right hand
 [8, 9, 0.072, 9],     // left upper arm -> elbow
 [14, 15, 0.072, 15],  // right upper arm -> elbow
 [1, 2, 0.135, 2],     // torso/chest
 [0, 1, 0.130, 0],     // pelvis
 [5, 6, 0.088, 6],     // left thigh
 [11, 12, 0.088, 12],  // right thigh
];

function _hitLowerBodyPart(drop, nextPos) {
 const a = drop.actor;
 if (!a || drop.cascadeDepth >= 3) return null;
 const f = a === p ? player : a.model;
 if (!f?.r || a.hp <= 0 || a.dead || f.rag) return null;
 const midX = (drop.pos.x + nextPos.x) * 0.5;
 const midY = (drop.pos.y + nextPos.y) * 0.5;
 const midZ = (drop.pos.z + nextPos.z) * 0.5;
 for (let ci = 0; ci < _BODY_CAPSULES.length; ci++) {
  const [bA, bB, rad, tBone] = _BODY_CAPSULES[ci];
  if (bA === drop.sourceBone || bB === drop.sourceBone || tBone === drop.sourceBone) continue;
  const rA = f.r[bA], rB = f.r[bB];
  if (!rA?.visible || !rB?.visible || !rA.getWorldPosition || !rB.getWorldPosition) continue;
  rA.getWorldPosition(_capA);
  rB.getWorldPosition(_capB);
  // Only catch drops falling ONTO a part that is below or at the drop's height
  if (min(_capA.y, _capB.y) - rad > drop.pos.y + 0.03) continue;
  _capAB.subVectors(_capB, _capA);
  const lenSq = _capAB.lengthSq();
  _capAP.set(midX - _capA.x, midY - _capA.y, midZ - _capA.z);
  const t = lenSq > 1e-5 ? clamp(_capAP.dot(_capAB) / lenSq, 0, 1) : 0;
  _capClosest.copy(_capA).addScaledVector(_capAB, t);
  const dx = midX - _capClosest.x, dy = midY - _capClosest.y, dz = midZ - _capClosest.z;
  if (dx * dx + dy * dy + dz * dz <= rad * rad) {
   return { bone: tBone, hitPos: _capClosest.clone() };
  }
 }
 return null;
}

// v0.27: active bleeding leaves blood on the floor directly under the body (outdoors and indoors)
function _floorBleedDrip(a, f, dt) {
 if (!a || !f || prefs.less) return;
 const bleeding = (a.bleed || 0) > 0.02 || (a.holes || []).some(h => h && (!h.bandaged || (h.bandageSoak || 0) > 0.55) && !h.clotted);
 if (!bleeding || (a.bloodMl != null && a.bloodMl <= 0)) return;
 if (a === p && p.press > 0 && !(p.bleedSerious > 0)) return;
 a._floorBleedAcc = (a._floorBleedAcc || 0) + dt * clamp(0.9 + (a.bleed || 0) * 1.6, 0.9, 4.0);
 if (a._floorBleedAcc < 1) return;
 a._floorBleedAcc = 0;
 const u = a.under || 0;
 const tips = (f.runoffTips || []).filter(t => t && t.pos && !(t.h && ((t.h.bandaged && !((t.h.bandageSoak || 0) > 0.55)) || t.h.clotted)));
 let x, z, fromY;
 if (tips.length) { const t = tips[Math.floor(rand() * tips.length)]; x = t.pos.x; z = t.pos.z; fromY = t.pos.y; }
 else { x = a.x + ran(-0.18, 0.18); z = a.z + ran(-0.18, 0.18); fromY = (a.y || 0) + 0.9; }
 const fy = levelAt(x, z, Math.max(fromY, (a.y || 0) + 0.05), u);
 feedBloodPuddle(x + ran(-0.04, 0.04), z + ran(-0.04, 0.04), u, 0.05 + 0.04 * clamp(a.bleed || 0.3, 0, 1.5), fy, null);
 _bloodMetrics.floorBleedStains = (_bloodMetrics.floorBleedStains || 0) + 1;
}
window._floorBleedDrip = _floorBleedDrip;

// Body smearing when crawling, prone-moving, or ragdoll sliding through a wet blood puddle
function _tickBodyBloodSmear(a, f) {
 if (!a || !f || prefs.less) return;
 const u = a.under || 0;
 let px = a.x, py = a.y || 0, pz = a.z;
 let isLowMove = false, moveAngle = a.yaw || 0, width = 0.28;
 if (f.rag && f.rag.age < 3.6 && f.rag.n?.[0] && f.rag.prev?.[0]) {
  const n0 = f.rag.n[0], p0 = f.rag.prev[0];
  px = n0.x; py = n0.y; pz = n0.z;
  const dx = n0.x - p0.x, dz = n0.z - p0.z;
  const spd = hypot(dx, dz) / max(dt, 0.001);
  if (spd > 0.14) { isLowMove = true; moveAngle = atan2(dx, -dz); width = 0.34; }
 } else if (a.hp > 0 && !a.dead && a.stance === 2) {
  const dx = (a.x || 0) - (a._prevSmearX ?? a.x), dz = (a.z || 0) - (a._prevSmearZ ?? a.z);
  if (hypot(dx, dz) > 0.008) { isLowMove = true; moveAngle = atan2(dx, -dz); width = 0.30; }
 }
 a._prevSmearX = px; a._prevSmearZ = pz;
 if (!isLowMove) return;

 const pd = queryBloodPuddle(px, pz, py, u);
 if (pd) {
  a._bloodSmearCoat = max(a._bloodSmearCoat || 0, pd.wetness);
  a.blood = clamp((a.blood || 0) + dt * 0.45, 0, 1);
 }
 // v0.27: crawling while bleeding leaves a smeared blood trail even without an existing puddle
 const bleedingNow = (a.bleed || 0) > 0.02 || (a.holes || []).some(h => h && !h.bandaged && !h.clotted);
 if (isLowMove && bleedingNow && (a.bloodMl == null || a.bloodMl > 0)) a._bloodSmearCoat = max(a._bloodSmearCoat || 0, 0.55);
 if ((a._bloodSmearCoat || 0) > 0.08) {
  const lastX = a._lastSmearStampX ?? px, lastZ = a._lastSmearStampZ ?? pz;
  const d = hypot(px - lastX, pz - lastZ);
  if (d >= 0.14 || (pd && a._lastSmearStampX == null)) {
   const floorY = levelAt(px, pz, py, u);
   if (typeof addBloodSmear === 'function') {
    addBloodSmear(px, floorY, pz, moveAngle, width, clamp(0.32 + d * 0.85, 0.32, 0.56), a._bloodSmearCoat, u);
   }
   a._lastSmearStampX = px;
   a._lastSmearStampZ = pz;
   a._bloodSmearCoat = max(0, a._bloodSmearCoat - 0.14);
   _bloodMetrics.smears++;
  }
 }
}

function tickBloodStreams() {
 const _bActors = typeof clones !== 'undefined' ? [p, ...enemy, ...clones] : [p, ...enemy];
 const rivCounts = [0, 0];
 const fecalCounts = [0, 0];

 // 1. Update finite blood reserve, surface rivulets, cascades, post-mortem bleeding, and body smearing
 for (const a of _bActors) {
  if (!a || a.captive) continue;
  const f = a === p ? player : a.model;
  if (!f) continue;
  initBloodReserve(a);

  // Clone trauma urine & diarrhea tick
  if (a.isClone && !a.dead && a.hp > 0) {
   tickFluidTrauma(a);
   if (f.hero || f.isClone) updateFluidOverlays(a, f);
  }

  // Body smearing through wet puddles
  if (dist(a, p) < 28) _tickBodyBloodSmear(a, f);
  if (dist(a, p) < 40) _floorBleedDrip(a, f, dt);

  if (prefs.less || !a.holes?.length) continue;
  if (dist(a, p) > 28) continue;

  const isDead = a.hp <= 0 || !!a.dead;
  const ser = a.bleedSerious || 0, minB = a.bleedMinor || 0, totB = a.bleed || 0;
  const pressedMinor = a === p && p.press > 0 && !(ser > 0);
  const u = a.under || 0;

  // Living actor bandaged -> mark all wounds bandaged so they stop dripping
  // hotfix: per-wound bandaging — do not mark every wound bandaged when total bleed hits zero


  // Finite blood check ("кровь не может течь вечно")
  if (a.bloodMl <= 0) {
   if (!a._bloodDepletedLogged) { a._bloodDepletedLogged = true; _bloodMetrics.depletedBodies++; }
   continue;
  }

  // Update Ethan's vertex runoff mesh occasionally (non-blocking)
  if (!pressedMinor && (totB > 0 || isDead || a.holes.length > 0)) {
   if (!f._nextFlow || now >= f._nextFlow) {
    f._nextFlow = now + 0.18;
    if (f.root?.updateMatrixWorld) f.root.updateMatrixWorld(true);
    if (typeof bloodFlow === 'function') bloodFlow(a, f);
    // v0.27: drops fall from the TIP of each 0.10-style vertex runoff trail onto floor pools / walls
    if (f.runoffTips?.length && typeof spawnBloodDrip === 'function') {
     for (const tp of f.runoffTips) {
      const h = tp.h;
      if (!h || (h.bandaged && !((h.bandageSoak || 0) > 0.55)) || h.clotted) continue;
      if (!tp.edge && tp.len < 3) continue;
      h._tipDrip = (h._tipDrip || 0) + 1;
      if (h._tipDrip % 2) continue;
      const sv = woundSeverityOf(h, ser, minB);
      spawnBloodDrip(tp.pos, u, sv.sev, sv.art, a, clamp(h.bone ?? 0, 0, 16), 0);
      const lastDrop = _bloodDrops.find(dd => dd.active && dd.actor === a && dd.pos.distanceToSquared(tp.pos) < 1e-6);
      if (lastDrop) lastDrop.fromTip = true;
      f.tipDrips = (f.tipDrips || 0) + 1;
     }
    }
   }
  } else if (f.root?.updateMatrixWorld) {
   f.root.updateMatrixWorld(true);
  }

  const bloodFrac = clamp(a.bloodMl / max(1, a.bloodMaxMl), 0, 1);
  // Post-mortem bleeding: dead bodies still drain remaining blood via gravity & residual pressure!
  const pressureFactor = isDead ? (0.18 + 0.82 * bloodFrac) : (0.35 + 0.65 * bloodFrac);

  let activeWoundCount = 0;
  const maxW = min(a.holes.length, 6);
  for (let hi = 0; hi < maxW; hi++) {
   const h = a.holes[hi];
   if (!h) continue;
   // v0.27: a soaked bandage bleeds through and drips again from the runoff tip
   const soakedThrough = h.bandaged && (h.bandageSoak || 0) > 0.55;
   if ((h.bandaged && !soakedThrough) || h.clotted) continue;
   if (!isDead && a.press > 0 && a._pressTarget && h !== a._pressTarget) { /* other wounds keep bleeding */ }
   if (!isDead && a.press > 0 && a._pressTarget && h === a._pressTarget && h.flowProg > 0.2) h.flowProg = max(0.2, h.flowProg - dt * 0.4);
   const sv = woundSeverityOf(h, ser, minB);

   // Minor wounds naturally clot after 14..24 seconds!
   if (!sv.hard && !isDead) {
    h.clotTimer = (h.clotTimer ?? ran(14, 24)) - dt;
    if (h.clotTimer <= 0) { h.clotted = true; continue; }
   } else if (isDead && !sv.hard) {
    h.clotTimer = (h.clotTimer ?? ran(10, 18)) - dt;
    if (h.clotTimer <= 0) { h.clotted = true; continue; }
   }

   if (!isDead && pressedMinor && !sv.hard) continue;
   if (!isDead && totB <= 0.001) continue;

   const wPos = woundWorldPos(a, f, h);
   if (!wPos) continue;
   const isHeadW = !!(h.headHit || h.face || h.uv || h.bone === 4);
   const dripEdge = (isHeadW && h.headTipWorld) ? h.headTipWorld.clone() : _woundDripEdge(a, f, h, wPos);

   // Advance surface rivulet flow from exact wound point down to drip edge
   const flowSpeed = sv.art ? 1.55 : sv.hard ? 0.95 : 0.48;
   h.flowProg = clamp((h.flowProg || 0) + dt * flowSpeed * pressureFactor, 0, 1);

   // Render visible wet crimson surface rivulet hugging the body from wPos -> currentTip
   // (On separate head meshes, real vertex-walked runoff renders the curved surface stream cleanly without chord clipping)
   const curTip = wPos.clone().lerp(dripEdge, h.flowProg);
   const rivLen = wPos.distanceTo(curTip);
   if (!(isHeadW && !f.isFuse && h.headPath?.length) && rivLen > 0.008 && rivCounts[u] < MAX_BLOOD_RIVULETS) {
    const rMesh = _getRivuletMesh(u);
    _rivPos.copy(wPos).add(curTip).multiplyScalar(0.5);
    _rivDir.subVectors(curTip, wPos).normalize();
    _rivQuat.setFromUnitVectors(_rivY, _rivDir);
    const thick = sv.art ? 1.35 : sv.hard ? 1.05 : 0.72;
    _rivScale.set(thick, rivLen, thick);
    _rivMat4.compose(_rivPos, _rivQuat, _rivScale);
    rMesh.setMatrixAt(rivCounts[u]++, _rivMat4);
   }

   // Drain finite blood reserve (mL/s): corpse with 2-3 wounds drains 4800 mL over ~22-45s
   const mlRate = (sv.art ? 155 : sv.hard ? 95 : 32) * pressureFactor * (isDead ? 1.15 : 0.45);
   a.bloodMl = max(0, a.bloodMl - mlRate * dt);
   activeWoundCount++;
   if (a.bloodMl <= 0) break;
   // v0.22: If Ethan or a clone has diarrhea >= 1 AND a large/deep pelvis/hip/thigh wound, emit slow thick viscous fecal ooze!
   if ((f.hero || f.isClone) && (a.diarrhea || 0) >= 1 && (h.bone === 0 || h.bone === 5 || h.bone === 11) && ((h.r || 0) >= 0.042 || h.deep || h.evisc || h.serious)) {
    h.fecalFlowProg = clamp((h.fecalFlowProg || 0) + dt * 0.18, 0, 1);
    const fTip = wPos.clone().lerp(dripEdge, h.fecalFlowProg);
    const fLen = wPos.distanceTo(fTip);
    if (fLen > 0.008 && fecalCounts[u] < MAX_FECAL_RIVULETS) {
     const fm = _getFecalRivuletMesh(u);
     _rivPos.copy(wPos).add(fTip).multiplyScalar(0.5);
     _rivDir.subVectors(fTip, wPos).normalize();
     _rivQuat.setFromUnitVectors(_rivY, _rivDir);
     _rivScale.set(1.35, fLen, 1.35);
     _rivMat4.compose(_rivPos, _rivQuat, _rivScale);
     fm.setMatrixAt(fecalCounts[u]++, _rivMat4);
     if (typeof _bloodMetrics !== 'undefined') _bloodMetrics.fecalOozeActive = (_bloodMetrics.fecalOozeActive || 0) + 1;
    }
    if (h.fecalFlowProg >= 0.96) {
     h._fecalDropAcc = (h._fecalDropAcc || 0) + dt * 0.35;
     if (h._fecalDropAcc >= 1) {
      h._fecalDropAcc = 0;
      const gy = levelAt(dripEdge.x, dripEdge.z, dripEdge.y, u);
      const dm = decal(u ? cellar : city, dripEdge.x + ran(-0.03, 0.03), gy + 0.004, dripEdge.z + ran(-0.03, 0.03), ran(0.055, 0.095), ran(0.05, 0.085), 0x3b220c, 0.88, getFluidGroundTex('diarrhea'));
      dm.rotation.z = ran(0, TAU); addMark(dm, [dripEdge.x, dripEdge.z, 0.07, u, false, gy]);
     }
    }
   }

   // Detach falling droplet ONLY once the surface stream reaches the drip edge!
   if (h.flowProg >= 0.99) {
    const baseRate = sv.art ? 4.8 : sv.hard ? 2.6 : 0.85;
    const rate = baseRate * pressureFactor * (prefs.low ? 0.6 : 1.0);
    h._dripAcc = (h._dripAcc || 0) + dt * rate;
    if (h._dripAcc >= 1) {
     h._dripAcc -= 1;
     if (h._dripAcc > 1) h._dripAcc = 0;
     const originDist = dripEdge.distanceTo(wPos);
     // Record max distance from body (drip edge is on the body surface!)
     const bodyRef = f.r?.[clamp(h.bone ?? 0, 0, (f.r?.length || 1) - 1)]?.getWorldPosition?.(V()) || dripEdge;
     const surfDist = min(originDist, dripEdge.distanceTo(bodyRef));
     if (surfDist > _bloodMetrics.maxOriginDist && surfDist < 0.35) _bloodMetrics.maxOriginDist = surfDist;
     spawnBloodDrip(dripEdge, u, sv.sev, sv.art, a, clamp(h.bone ?? 0, 0, 16), 0);
    }
   }
  }

  // Secondary body-to-body cascade rivulets (e.g., chin drop hit hand -> flows down hand -> drips off fingertips!)
  if (a._cascadeFlows?.length) {
   for (let ci = a._cascadeFlows.length - 1; ci >= 0; ci--) {
    const cf = a._cascadeFlows[ci];
    const bRef = f.r?.[cf.bone];
    if (!bRef?.localToWorld) { a._cascadeFlows.splice(ci, 1); continue; }
    const startW = bRef.localToWorld(cf.localStart.clone());
    const endW = startW.clone();
    endW.y = max(levelAt(startW.x, startW.z, startW.y, u) + 0.02, startW.y - 0.11);
    cf.prog = clamp(cf.prog + dt * 2.4, 0, 1);
    const tipW = startW.clone().lerp(endW, cf.prog);
    const rLen = startW.distanceTo(tipW);
    if (rLen > 0.006 && rivCounts[u] < MAX_BLOOD_RIVULETS) {
     const rMesh = _getRivuletMesh(u);
     _rivPos.copy(startW).add(tipW).multiplyScalar(0.5);
     _rivDir.subVectors(tipW, startW).normalize();
     _rivQuat.setFromUnitVectors(_rivY, _rivDir);
     _rivScale.set(0.85, rLen, 0.85);
     _rivMat4.compose(_rivPos, _rivQuat, _rivScale);
     rMesh.setMatrixAt(rivCounts[u]++, _rivMat4);
    }
    if (cf.prog >= 1) {
     spawnBloodDrip(endW, u, 0.8, false, a, cf.bone, cf.depth + 1);
     a._cascadeFlows.splice(ci, 1);
    }
   }
  }
 }

 // Flush surface rivulet InstancedMeshes
 for (let fl = 0; fl < 2; fl++) {
  if (_rivuletMeshes[fl]) {
   _rivuletMeshes[fl].count = rivCounts[fl];
   _rivuletMeshes[fl].instanceMatrix.needsUpdate = true;
  }
 }
 for (let fl = 0; fl < 2; fl++) {
  if (_fecalRivMeshes[fl]) {
   _fecalRivMeshes[fl].count = fecalCounts[fl];
   _fecalRivMeshes[fl].instanceMatrix.needsUpdate = true;
  }
 }

 // 2. Integrate falling 3D blood droplets (gravity + body-to-body cascade + world objects + puddles)
 const dropCounts = [0, 0];
 let activeDropsTotal = 0;
 for (let i = 0; i < MAX_BLOOD_DROPS; i++) {
  const d = _bloodDrops[i];
  if (!d.active) continue;
  d.age += dt;
  if (prefs.less || d.age >= d.maxAge) { d.active = false; continue; }

  const next = d.pos.clone().addScaledVector(d.vel, dt);
  d.vel.y -= 9.81 * dt;
  d.vel.x *= max(0, 1 - 1.2 * dt);
  d.vel.z *= max(0, 1 - 1.2 * dt);

  // (a) Test body-to-body cascade (e.g., chin -> raised hand / forearm / chest)
  const limbHit = _hitLowerBodyPart(d, next);
  if (limbHit && d.fromTip) {
   // v0.27: a drop from the end of a runoff trail keeps falling to the floor (lands as a floor stain)
  } else if (limbHit) {
   const a = d.actor;
   const f = a === p ? player : a.model;
   const bRef = f?.r?.[limbHit.bone];
   if (bRef?.worldToLocal) {
    if (!a._cascadeFlows) a._cascadeFlows = [];
    if (a._cascadeFlows.length < 6) {
     a._cascadeFlows.push({
      bone: limbHit.bone,
      localStart: bRef.worldToLocal(limbHit.hitPos.clone()),
      prog: 0,
      depth: d.cascadeDepth,
     });
     _bloodMetrics.bodyCascades++;
    }
   }
   d.active = false;
   continue;
  }

  // (b) Test world solids (objects, crates, walls) & ground floor
  const floorY = levelAt(next.x, next.z, d.pos.y, d.u);
  const hit = typeof traceHit === 'function' ? traceHit(d.pos, next, d.u) : null;
  if (hit && hit.solid) {
   if (hit.normal.y > 0.7) {
    // Landed on TOP of a world object (crate/table/barricade) -> grow stain & drip off edge!
    feedBloodPuddle(hit.point.x, hit.point.z, d.u, d.vol * 1.1, hit.point.y, hit.solid);
   } else {
    // Hit vertical wall/side -> dark wet crimson vertical trickle running down toward floor
    wallTrace({ u: d.u, velocity: d.vel }, hit.point);
   }
   d.active = false;
   continue;
  }
  if (next.y <= floorY + 0.012) {
   feedBloodPuddle(next.x, next.z, d.u, d.vol, floorY, null);
   d.active = false;
   continue;
  }

  d.pos.copy(next);
  activeDropsTotal++;
  const m = _getBloodDropMesh(d.u);
  const spd = d.vel.length();
  const stretch = clamp(1.0 + spd * 0.42, 1.0, 3.2);
  const radScale = clamp(0.75 + d.vol * 8.0, 0.75, 1.45);
  _dropScale.set(radScale, radScale * stretch, radScale);
  _dropMat4.compose(d.pos, poseDir(ey, d.vel.lengthSq() > 0.001 ? d.vel : V(0, -1, 0)), _dropScale);
  if (dropCounts[d.u] < MAX_BLOOD_DROPS) m.setMatrixAt(dropCounts[d.u]++, _dropMat4);
 }
 for (let fl = 0; fl < 2; fl++) {
  if (_bloodDropMeshes[fl]) {
   _bloodDropMeshes[fl].count = dropCounts[fl];
   _bloodDropMeshes[fl].instanceMatrix.needsUpdate = true;
  }
 }
 _bloodMetrics.activeDrops = activeDropsTotal;

 // 3. Update accumulating puddles (organic spreading, coagulation darkening, object-edge dripping)
 const pudCounts = [0, 0];
 for (let i = 0; i < _bloodPuddles.length; i++) {
  const pd = _bloodPuddles[i];
  pd.age += dt;
  pd.wetness = max(0, pd.wetness - dt * 0.010);
  pd.radius += (pd.targetRadius - pd.radius) * min(1, dt * 2.4);

  // If puddle is on top of a world object and has accumulated volume near an edge, drip off edge to floor!
  if (pd.solid && pd.volume > 0.09 && pd.wetness > 0.25) {
   const s = pd.solid;
   const dL = abs(pd.x - s.l), dR = abs(s.r - pd.x), dN = abs(pd.z - s.n), dS = abs(s.s - pd.z);
   const minEdge = min(dL, dR, dN, dS);
   if (minEdge < pd.radius + 0.22) {
    pd.edgeDripAcc += dt * 1.4;
    if (pd.edgeDripAcc >= 1) {
     pd.edgeDripAcc = 0;
     let ex = pd.x, ez = pd.z;
     if (minEdge === dL) ex = s.l - 0.02;
     else if (minEdge === dR) ex = s.r + 0.02;
     else if (minEdge === dN) ez = s.n - 0.02;
     else ez = s.s + 0.02;
     pd.volume = max(0.05, pd.volume - 0.025);
     spawnBloodDrip(V(ex, s.top - 0.01, ez), pd.u, 0.7, false, null, -1, 1);
     _bloodMetrics.objectDrips++;
    }
   }
  }

  const m = _getPuddleMesh(pd.u);
  const idx = pudCounts[pd.u];
  if (idx < MAX_BLOOD_PUDDLES) {
   _puddlePos.set(pd.x, pd.y + 0.014, pd.z);
   _puddleEuler.set(-PI / 2, 0, pd.rot, 'XYZ');
   _puddleQuat.setFromEuler(_puddleEuler);
   const d2 = pd.radius * 2.0;
   _puddleScale.set(d2, d2 * pd.aspect, 1);
   _puddleMat4.compose(_puddlePos, _puddleQuat, _puddleScale);
   m.setMatrixAt(idx, _puddleMat4);
   // Subtle coagulation darkening as blood ages (fresh dark crimson -> deeper coagulated maroon)
   const fresh = clamp(pd.wetness, 0.25, 1.0);
   // hotfix: rich dark wet crimson blood (never bright opaque red)
   // v0.35: dark red blood — fresh dark crimson, aging toward coagulated dark maroon (multiplier stays <= 1 so pools never brighten)
   _puddleColor.setRGB(0.62 + 0.38 * fresh, 0.42 + 0.58 * fresh, 0.46 + 0.54 * fresh);
   m.setColorAt(idx, _puddleColor);
   pudCounts[pd.u]++;
  }
 }
 for (let fl = 0; fl < 2; fl++) {
  if (_puddleMeshes[fl]) {
   _puddleMeshes[fl].count = pudCounts[fl];
   _puddleMeshes[fl].instanceMatrix.needsUpdate = true;
   if (_puddleMeshes[fl].instanceColor) _puddleMeshes[fl].instanceColor.needsUpdate = true;
  }
 }
 _bloodMetrics.activePuddles = _bloodPuddles.length;

 // 4. Integrate brief impact spray cards (single InstancedMesh per floor -> 1 draw call!)
 if (camera) camera.getWorldPosition(_bCamPos);
 const bcCounts = [0, 0];
 for (let i = bloodCards.length - 1; i >= 0; i--) {
  const c = bloodCards[i];
  c.age += dt;
  const u01 = c.age / c.life;
  if (prefs.less || u01 >= 1) {
   bloodCards.splice(i, 1);
   continue;
  }
  c.pos.addScaledVector(c.vel, dt);
  c.vel.y -= 6.8 * dt;
  c.vel.multiplyScalar(max(0, 1 - 3.6 * dt));
  const fl = c.u ? 1 : 0;
  const inst = _bloodCardMeshes[fl];
  if (inst && bcCounts[fl] < MAX_BLOOD_CARDS) {
   _bToCam.subVectors(_bCamPos, c.pos);
   if (_bToCam.lengthSq() < 1e-5) _bToCam.set(0, 0, 1);
   else _bToCam.normalize();
   _bUp.set(0, 1, 0);
   _bRight.crossVectors(_bUp, _bToCam);
   if (_bRight.lengthSq() < 1e-4) _bRight.set(1, 0, 0);
   else _bRight.normalize();
   _bFwd.crossVectors(_bRight, _bUp).normalize();
   _bMat.makeBasis(_bRight, _bUp, _bFwd);
   _bcQuat.setFromRotationMatrix(_bMat);
   const expand = 1 + u01 * 0.42;
   _bcScale.set(c.w0 * expand, c.h0 * expand * (1 + u01 * 0.25), 1);
   _bcMat4.compose(c.pos, _bcQuat, _bcScale);
   inst.setMatrixAt(bcCounts[fl]++, _bcMat4);
  }
 }
 for (let fl = 0; fl < 2; fl++) {
  if (_bloodCardMeshes[fl]) {
   _bloodCardMeshes[fl].count = bcCounts[fl];
   _bloodCardMeshes[fl].instanceMatrix.needsUpdate = true;
  }
 }
}

// Persistence & Reset for Blood State
function clearBloodState() {
 _bloodPuddles.length = 0;
 for (let i = 0; i < MAX_BLOOD_DROPS; i++) _bloodDrops[i].active = false;
 bloodCards.length = 0;
 for (let fl = 0; fl < 2; fl++) {
  if (_puddleMeshes[fl]) { _puddleMeshes[fl].count = 0; _puddleMeshes[fl].instanceMatrix.needsUpdate = true; }
  if (_bloodDropMeshes[fl]) { _bloodDropMeshes[fl].count = 0; _bloodDropMeshes[fl].instanceMatrix.needsUpdate = true; }
  if (_rivuletMeshes[fl]) { _rivuletMeshes[fl].count = 0; _rivuletMeshes[fl].instanceMatrix.needsUpdate = true; }
  if (_bloodCardMeshes[fl]) { _bloodCardMeshes[fl].count = 0; _bloodCardMeshes[fl].instanceMatrix.needsUpdate = true; }
 }
}
window.clearBloodState = clearBloodState;

function saveBloodState() {
 return _bloodPuddles.slice(-120).map(pd => [
  +pd.x.toFixed(2), +pd.y.toFixed(2), +pd.z.toFixed(2), pd.u ? 1 : 0,
  +pd.volume.toFixed(2), +pd.radius.toFixed(2), +pd.wetness.toFixed(2), +pd.rot.toFixed(2), +pd.aspect.toFixed(2)
 ]);
}
function restoreBloodState(data) {
 if (!Array.isArray(data)) return;
 for (const row of data) {
  if (!Array.isArray(row) || row.length < 7) continue;
  const pd = {
   x: row[0], y: row[1], z: row[2], u: row[3] ? 1 : 0,
   volume: row[4], radius: row[5], targetRadius: row[5],
   wetness: row[6], age: (1 - row[6]) * 60,
   rot: row[7] ?? ran(0, TAU), aspect: row[8] ?? 1.0,
   solid: null, edgeDripAcc: 0,
  };
  _bloodPuddles.push(pd);
 }
}
window.saveBloodState = saveBloodState;
function prewarmFluidResources() {
 const out = [];
 const mDrop = _getBloodDropMesh(0);
 const mPud = _getPuddleMesh(0);
 const mRiv = typeof _getFecalRivuletMesh === 'function' ? _getFecalRivuletMesh(0) : null;
 _puddlePos.set(0, -999, 0);
 _puddleScale.set(0.001, 0.001, 0.001);
 _puddleQuat.identity();
 _puddleMat4.compose(_puddlePos, _puddleQuat, _puddleScale);
 _puddleColor.setRGB(0.5, 0.4, 0.4);
 if (mDrop && mDrop.count === 0) { mDrop.setMatrixAt(0, _puddleMat4); mDrop.count = 1; mDrop.instanceMatrix.needsUpdate = true; out.push(mDrop); }
 if (mPud && mPud.count === 0) { mPud.setMatrixAt(0, _puddleMat4); mPud.setColorAt(0, _puddleColor); mPud.count = 1; mPud.instanceMatrix.needsUpdate = true; if (mPud.instanceColor) mPud.instanceColor.needsUpdate = true; out.push(mPud); }
 if (mRiv && mRiv.count === 0) { mRiv.setMatrixAt(0, _puddleMat4); mRiv.count = 1; mRiv.instanceMatrix.needsUpdate = true; out.push(mRiv); }
 return out;
}
function endPrewarmFluidResources(arr) {
 if (!arr) return;
 for (const m of arr) { if (m && m.isInstancedMesh) m.count = 0; }
}
window.prewarmFluidResources = prewarmFluidResources;
window.endPrewarmFluidResources = endPrewarmFluidResources;
window.restoreBloodState = restoreBloodState;
