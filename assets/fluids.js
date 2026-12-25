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

function attachFluidOverlays(f) {
 if (!f.hero || f.fluidOverlays || !f.skin?.skeleton) return;
 if (!urineOverlayGeo) urineOverlayGeo = buildFluidOverlayGeo(mainSuit, 'urine');
 if (!diarrheaOverlayGeo) diarrheaOverlayGeo = buildFluidOverlayGeo(mainSuit, 'diarrhea');

 const uMat = new T.MeshPhongMaterial({
  color: 0xffffff,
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
 const dMat = new T.MeshPhongMaterial({
  color: 0xffffff,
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

 const uMesh = new T.SkinnedMesh(urineOverlayGeo, uMat);
 uMesh.frustumCulled = false;
 uMesh.visible = false;
 uMesh.renderOrder = 2;
 uMesh.bind(f.skin.skeleton, f.skin.bindMatrix);
 f.root.add(uMesh);

 const dMesh = new T.SkinnedMesh(diarrheaOverlayGeo, dMat);
 dMesh.frustumCulled = false;
 dMesh.visible = false;
 dMesh.renderOrder = 3;
 dMesh.bind(f.skin.skeleton, f.skin.bindMatrix);
 f.root.add(dMesh);

 f.fluidOverlays = { uMesh, dMesh, uDeg: 0, dDeg: 0, dripTimer: 0 };
}

function updateFluidOverlays(a, f) {
 if (!f.hero) return;
 if (!f.fluidOverlays) attachFluidOverlays(f);
 const ov = f.fluidOverlays;
 if (!ov) return;
 const bisected = !!(a.loss & bodyBits);
 const uDeg = clamp(Math.round(a.urine || 0), 0, 3);
 const dDeg = clamp(Math.round(a.diarrhea || 0), 0, 3);

 ov.uMesh.visible = !prefs.less && !bisected && uDeg > 0;
 if (ov.uMesh.visible && ov.uDeg !== uDeg) {
  ov.uMesh.material.map = makeUrineTexture(uDeg);
  ov.uMesh.material.needsUpdate = true;
  ov.uDeg = uDeg;
 }
 ov.dMesh.visible = !prefs.less && !bisected && dDeg > 0;
 if (ov.dMesh.visible && ov.dDeg !== dDeg) {
  ov.dMesh.material.map = makeDiarrheaTexture(dDeg);
  ov.dMesh.material.needsUpdate = true;
  ov.dDeg = dDeg;
 }

 // Ground wet drips/spatter beneath Ethan during live gameplay
 if (a === p && playing && !prefs.less && !bisected && (uDeg > 0 || dDeg > 0)) {
  ov.dripTimer -= dt;
  if (ov.dripTimer <= 0) {
   const maxDeg = max(uDeg, dDeg);
   ov.dripTimer = maxDeg === 3 ? ran(0.55, 1.05) : maxDeg === 2 ? ran(1.1, 1.9) : ran(2.0, 3.4);
   const pel = f.r[0].getWorldPosition(V());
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

// Natural trauma/shock escalation of urine & diarrhea
function tickFluidTrauma(a) {
 if (!a || a !== p || a.captive) return;
 let autoU = 0, autoD = 0;
 const hasPelvisEvisc = (a.holes || []).some(h => h.evisc === 'pelvis' || h.evisc === 'abdomen_lower' || h.evisc === 'abdomen_mid');
 const hasDeepBelly = (a.holes || []).some(h => (h.deep || h.open) && h.y > 0.72 && h.y < 1.12);
 if (hasPelvisEvisc) { autoU = 3; autoD = 3; }
 else if (hasDeepBelly) { autoU = max(autoU, 2); autoD = max(autoD, 2); }
 if ((a.panic || 0) > 85 || (a.pain || 0) > 82) { autoU = max(autoU, 2); autoD = max(autoD, 1); }
 else if ((a.panic || 0) > 62 || (a.fear || 0) > 78) { autoU = max(autoU, 1); }
 if ((a.belly || 0) > 58 && (a.pain || 0) > 55) autoD = max(autoD, 2);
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
// FLAT TEXTURED FLOWING BLOOD LIQUID STREAM SYSTEM (smoke-card style billboards)
// ============================================================================
const bloodCards = [];
const MAX_BLOOD_CARDS = 420;
let bloodSheetTex = null;
let bloodCardGeo = null;
const bloodCardMats = [];
const _bCamPos = V(), _bToCam = V(), _bUp = V(), _bRight = V(), _bFwd = V(), _bMat = new T.Matrix4();

function getBloodSheetTextures() {
 if (bloodSheetTex) return bloodSheetTex;
 bloodSheetTex = [];
 // 4 distinct flat alpha-textured liquid flow/sheet cards (like smoke puffs, but wet flowing crimson liquid)
 for (let v = 0; v < 4; v++) {
  let s = 7711 + v * 3571;
  const rnd = () => ((s = Math.imul(s, 1664525) + 1013904223 >>> 0) / 4294967296);
  const t = canvasTex(256, 256, (ctx, w, h) => {
   ctx.clearRect(0, 0, w, h);
   const cx = w * 0.5;
   if (v === 0 || v === 2) {
    // Flowing tapered liquid ribbon / vertical falling sheet with wet specular spine
    const grad = ctx.createLinearGradient(cx, 18, cx, h - 14);
    grad.addColorStop(0, 'rgba(92,4,10,0)');
    grad.addColorStop(0.18, 'rgba(138,7,14,0.92)');
    grad.addColorStop(0.58, 'rgba(116,5,12,0.88)');
    grad.addColorStop(0.86, 'rgba(84,3,9,0.58)');
    grad.addColorStop(1, 'rgba(60,2,6,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(cx, 16);
    ctx.bezierCurveTo(cx + 38, 66, cx + 48, 148, cx + 22, 224);
    ctx.quadraticCurveTo(cx, 246, cx - 24, 222);
    ctx.bezierCurveTo(cx - 50, 144, cx - 36, 68, cx, 16);
    ctx.fill();

    // Soft feathered liquid wisps along edges (smoke-like organic silhouette)
    for (let i = 0; i < 20; i++) {
     const py = 36 + rnd() * 184;
     const spread = (1 - Math.abs(py - 128) / 118) * 34;
     const px = cx + (rnd() - 0.5) * spread * 2.1;
     const r = 10 + rnd() * 24;
     const g = ctx.createRadialGradient(px, py, 2, px, py, r);
     g.addColorStop(0, 'rgba(144,8,16,0.72)');
     g.addColorStop(0.6, 'rgba(96,4,10,0.34)');
     g.addColorStop(1, 'rgba(64,2,7,0)');
     ctx.fillStyle = g;
     ctx.beginPath(); ctx.ellipse(px, py, r * 0.72, r * 1.35, 0, 0, TAU); ctx.fill();
    }
    // Wet glossy highlight streak
    ctx.fillStyle = 'rgba(232,96,102,0.30)';
    ctx.beginPath();
    ctx.ellipse(cx - 6, 118, 6, 48, 0.08, 0, TAU);
    ctx.fill();
   } else {
    // Splashing liquid veil / flat pouring fan (v=1, 3)
    const g0 = ctx.createRadialGradient(cx, 128, 10, cx, 128, 106);
    g0.addColorStop(0, 'rgba(146,8,15,0.90)');
    g0.addColorStop(0.45, 'rgba(112,5,11,0.74)');
    g0.addColorStop(0.78, 'rgba(78,3,8,0.32)');
    g0.addColorStop(1, 'rgba(54,2,6,0)');
    ctx.fillStyle = g0;
    ctx.beginPath(); ctx.ellipse(cx, 128, 76, 108, 0, 0, TAU); ctx.fill();

    for (let i = 0; i < 28; i++) {
     const a = rnd() * TAU;
     const d = Math.pow(rnd(), 0.7) * 86;
     const px = cx + Math.cos(a) * d * 0.85;
     const py = 128 + Math.sin(a) * d * 1.05;
     const r = 6 + rnd() * 22;
     const g = ctx.createRadialGradient(px, py, 1, px, py, r);
     g.addColorStop(0, 'rgba(156,10,18,0.78)');
     g.addColorStop(0.65, 'rgba(92,4,10,0.28)');
     g.addColorStop(1, 'rgba(58,2,6,0)');
     ctx.fillStyle = g;
     ctx.beginPath(); ctx.ellipse(px, py, r * 0.8, r * 1.25, a * 0.25, 0, TAU); ctx.fill();
    }
    ctx.fillStyle = 'rgba(240,110,114,0.24)';
    ctx.beginPath(); ctx.ellipse(cx - 10, 104, 10, 32, -0.18, 0, TAU); ctx.fill();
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
    opacity: 0.92,
    depthWrite: false,
    side: T.DoubleSide,
   }));
  }
 }
 return bloodCardMats[variant % bloodCardMats.length];
}

// Compute exact world position of any specific wound h on actor a
function woundWorldPos(a, f, h) {
 if (!h) return null;
 if (h.edge) {
  const cap = f.caps?.find(m => m.userData.region === h.edge);
  if (cap) {
   const center = V().fromBufferAttribute(cap.geometry.attributes.position, 2);
   if (center.lengthSq() > 0.0001) return cap.localToWorld(center);
  }
  return f.r[h.bone]?.getWorldPosition(V()) || null;
 }
 if (h.face) return f.head.localToWorld(V(...h.face));
 if (h.ids) {
  const s = h.uv ? f.head.userData.face?.mesh : f.skin;
  if (s) {
   const q = V();
   for (let j = 0; j < 3; j++) q.addScaledVector(s.getVertexPosition(h.ids[j], V()), h.weights[j]);
   return s.localToWorld(q);
  }
 }
 if (f.rag && f.rag.n[h.bone]) return f.rag.n[h.bone].clone().add(V(0, 0.03, 0));
 if (f.r[h.bone]) return f.r[h.bone].localToWorld(V(h.x, h.y, h.z).sub(rest[h.bone]));
 return null;
}

function spawnBloodCard(pos, vel, u, width, height, life, splash = false, kind = null) {
 if (prefs.less) return;
 if (bloodCards.length >= MAX_BLOOD_CARDS) {
  const old = bloodCards.shift();
  old.mesh.removeFromParent();
 }
 if (!bloodCardGeo) bloodCardGeo = new T.PlaneGeometry(1, 1);
 const k = kind || (splash ? 'impact' : 'drop');
 const variant = k === 'impact' ? (rand() < 0.5 ? 1 : 3) : (rand() < 0.5 ? 0 : 2);
 const mat = getBloodCardMat(variant);
 const mesh = new T.Mesh(bloodCardGeo, mat);
 mesh.frustumCulled = false;
 mesh.renderOrder = 4;
 mesh.scale.set(width, height, 1);
 mesh.position.copy(pos);
 (u ? cellar : city).add(mesh);
 bloodCards.push({
  mesh, u,
  pos: pos.clone(),
  vel: vel.clone(),
  w0: width, h0: height,
  age: 0, life,
  splash: k === 'impact',
  kind: k,
  grow: k === 'impact' ? 1.45 : 1.0,
 });
}

// v0.14 — impact burst ONLY: brief (~0.22–0.34 s) fine flat textured spray at the moment of a hit.
function bloodStreamBurst(pos, u, count = 10, arterial = true) {
 if (prefs.less || !pos) return;
 const n = prefs.low ? Math.ceil(count * 0.55) : count;
 for (let j = 0; j < n; j++) {
  const sp = arterial ? ran(0.55, 1.7) : ran(0.25, 0.9);
  const ang = ran(0, TAU);
  const vel = V(cos(ang) * sp, ran(0.05, arterial ? 1.05 : 0.5), sin(ang) * sp);
  const w = arterial ? ran(0.016, 0.034) : ran(0.012, 0.024);
  const h = arterial ? ran(0.022, 0.046) : ran(0.016, 0.032);
  spawnBloodCard(pos, vel, u, w, h, ran(0.22, 0.34), true, 'impact');
 }
}

// v0.14 — continuous bleeding is a fine vertical drop / thin trickle falling straight down
// from the point where the body rivulet leaves the skin (or from a severed stump).
function spawnBloodDrip(pos, u, sev, stream) {
 if (prefs.less || !pos) return;
 const w = stream ? clamp(0.022 + sev * 0.005, 0.024, 0.038) : clamp(0.016 + sev * 0.004, 0.018, 0.030);
 const h = stream ? clamp(0.06 + sev * 0.02, 0.07, 0.13) : clamp(0.028 + sev * 0.006, 0.03, 0.05);
 const vel = V(ran(-0.035, 0.035), stream ? ran(-0.45, -0.22) : ran(-0.18, -0.05), ran(-0.035, 0.035));
 const o = pos.clone();
 o.y -= 0.012;
 // step the drop slightly off the suit so the falling streak stays visible beside the rivulet
 const away = Math.hypot(o.x - (p?.x||0), o.z - (p?.z||0));
 if (away > 0.01) { o.x += (o.x - p.x) / away * 0.035; o.z += (o.z - p.z) / away * 0.035; }
 spawnBloodCard(o, vel, u, w, h, stream ? 1.15 : 1.45, false, stream ? 'stream' : 'drop');
}

function woundSeverityOf(h, ser, minB) {
 const hard = !!(h && (h.deep || h.open || h.evisc || h.fractured || h.edge));
 const art = !!(h && (h.edge || h.open || h.evisc || (ser >= 1.1 && hard)));
 if (art) return { sev: clamp(1.2 + ser * 0.45, 1.2, 3.0), art: true, hard };
 if (hard || ser > 0) return { sev: clamp(0.8 + ser * 0.35, 0.8, 2.0), art: false, hard };
 return { sev: clamp(0.25 + minB * 0.45, 0.2, 0.85), art: false, hard };
}

function tickBloodStreams() {
 // 1. Grow glossy rivulets down the body, then drip from their actual runoff tips.
 const _bActors = typeof clones !== 'undefined' ? [p, ...enemy, ...clones] : [p, ...enemy];
 for (const a of _bActors) {
  const f = a === p ? player : a.model;
  if (!f || a.captive || prefs.less || !a.holes?.length) continue;
  if (dist(a, p) > 26) continue;
  const ser = a.bleedSerious || 0, minB = a.bleedMinor || 0, totB = a.bleed || 0;
  // Pressing a minor wound stops its drips. A serious wound keeps bleeding until bandaged.
  const pressedMinor = a === p && p.press > 0 && !(ser > 0);
  let bleeding = totB > 0 && !pressedMinor;
  if (a.hp <= 0 && bleeding) {
   if (a.deadBleed == null) a.deadBleed = 8;
   else a.deadBleed -= dt;
   if (a.deadBleed <= 0) bleeding = false;
  }
  if (bleeding && !f.isFuse && !f.isClone) {
   if (!f._nextFlow || now >= f._nextFlow) {
    f._nextFlow = now + 0.16;
    f.root.updateMatrixWorld(true);
    bloodFlow(a, f);
   }
  } else if (f.runoffTips && f.runoffTips.length && !pressedMinor && totB > 0) {
   // keep last tips
  }
  if (!bleeding) continue;

  const tips = (f.runoffTips || []).slice();
  if (!tips.length) {
   const o = bleedPos(a, f);
   if (o) tips.push({ pos: o, h: a.holes[0], edge: false, len: 0 });
  }
  if (!tips.length) continue;

  const pulse = 0.5 + 0.5 * sin(now * (7.8 + ser * 1.4));
  let rate;
  if (ser > 0) {
   const arterial = tips.some(t => t.edge || t.h?.open || t.h?.evisc);
   rate = arterial ? clamp(12 + ser * 4.5 + pulse * 3, 12, 28) : clamp(4 + ser * 2.4, 4, 14);
  } else {
   rate = clamp(0.55 + minB * 1.3, 0.55, 2.4);
  }
  if (prefs.low) rate *= 0.6;
  const interval = 1 / rate;
  f.dripAcc = (f.dripAcc || 0) + dt;
  let emitted = 0;
  while (f.dripAcc >= interval && emitted < 3) {
   f.dripAcc -= interval;
   emitted++;
   const t = tips[Math.floor(rand() * tips.length)];
   const sv = woundSeverityOf(t.h, ser, minB);
   const stream = sv.art || t.edge || (ser >= 1.4 && rand() < 0.55);
   spawnBloodDrip(t.pos, a.under || 0, sv.sev, stream);
  }
  if (f.dripAcc > 0.35) f.dripAcc = 0;
 }

 // 2. Integrate cards under gravity. Impact spray is short-lived and never becomes a slab.
 if (camera) camera.getWorldPosition(_bCamPos);
 for (let i = bloodCards.length - 1; i >= 0; i--) {
  const c = bloodCards[i];
  c.age += dt;
  const u01 = c.age / c.life;
  const kill = () => { c.mesh.removeFromParent(); bloodCards.splice(i, 1); };
  if (prefs.less || u01 >= 1) { kill(); continue; }
  if (c.kind === 'impact') {
   c.pos.addScaledVector(c.vel, dt);
   c.vel.y -= 6.2 * dt;
   c.vel.multiplyScalar(1 - 3.4 * dt);
  } else {
   const next = c.pos.clone().addScaledVector(c.vel, dt);
   c.vel.y -= 9.81 * dt;
   c.vel.x *= 1 - 3.2 * dt;
   c.vel.z *= 1 - 3.2 * dt;
   const floorY = levelAt(next.x, next.z, c.pos.y, c.u);
   const hitT = trace(c.pos, next, c.u);
   if (hitT < 1 || next.y <= floorY + 0.008) {
    const contact = c.pos.clone().lerp(next, min(1, hitT));
    if (hitT < 1 && contact.y > floorY + 0.025) {
     wallTrace({ u: c.u, velocity: c.vel }, contact);
    } else if (rand() < (c.kind === 'stream' ? 0.5 : 0.75)) {
     const spSize = c.kind === 'stream' ? ran(0.018, 0.036) : ran(0.012, 0.026);
     stain(contact.x, contact.z, spSize, c.u, false, floorY);
    }
    kill();
    continue;
   }
   c.pos.copy(next);
  }

  c.mesh.position.copy(c.pos);
  _bToCam.subVectors(_bCamPos, c.pos);
  if (_bToCam.lengthSq() < 1e-5) _bToCam.set(0, 0, 1);
  else _bToCam.normalize();

  if (c.kind !== 'impact' && c.vel.lengthSq() > 0.01) {
   _bUp.copy(c.vel).normalize();
   _bUp.addScaledVector(_bToCam, -_bUp.dot(_bToCam));
   if (_bUp.lengthSq() < 1e-4) _bUp.set(0, 1, 0);
   else _bUp.normalize();
  } else {
   _bUp.set(0, 1, 0);
  }
  _bRight.crossVectors(_bUp, _bToCam);
  if (_bRight.lengthSq() < 1e-4) _bRight.set(1, 0, 0);
  else _bRight.normalize();
  _bFwd.crossVectors(_bRight, _bUp).normalize();
  _bMat.makeBasis(_bRight, _bUp, _bFwd);
  c.mesh.quaternion.setFromRotationMatrix(_bMat);

  if (c.kind === 'impact') {
   const expand = 1 + u01 * (c.grow - 1);
   c.mesh.scale.set(c.w0 * expand, c.h0 * expand * (1 + u01 * 0.25), 1);
   const fade = u01 < 0.12 ? u01 / 0.12 : 1 - Math.pow((u01 - 0.12) / 0.88, 1.25);
   
  } else {
   const spd = c.vel.length();
   const stretch = c.kind === 'stream' ? clamp(0.9 + spd * 0.1, 0.9, 1.4) : clamp(0.9 + spd * 0.16, 0.9, 1.5);
   c.mesh.scale.set(c.w0, c.h0 * stretch, 1);
   
   c.mesh.material.color.setHex(0xff2a32);
  }
 }
}
