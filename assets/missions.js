'use strict';
// BlackRain v0.24 — Mission Selection, Per-Mission Saves & Mission 02: "Царь горы" (Mountain King)

const MISSIONS = [
 {
  id: 'city',
  num: '01',
  name: 'ГОРОД',
  sector: 'СЕКТОР 07',
  sub: 'СЕВЕРНЫЙ РАЙОН',
  weather: '−2 °C  /  ЛИВЕНЬ',
  shot: 'mission_city.jpg',
  desc: 'Ночной проливной дождь, разрушенный северный квартал, жилые дома, коллектор и блокпосты противника. Зажгите три сигнальных маяка, прорвитесь через патрули и выведите конвой через южные ворота.',
  startBtn: 'ВОЙТИ В ГОРОД'
 },
 {
  id: 'mountain_king',
  num: '02',
  name: 'ЦАРЬ ГОРЫ',
  sector: 'ВЫСОТА 142',
  sub: 'ХОЛМ ТАКАВИ · АРТОБСТРЕЛ',
  weather: '+7 °C  /  ТУМАН · АРТОБСТРЕЛ',
  shot: 'mission_mountain_king.jpg',
  desc: 'Холмистая высота в тумане, высокая трава, окопы, валуны и непрерывный артобстрел. Штурмуйте укреплённый ДОТ с пулемётными гнёздами, ликвидируйте всех командиров и выйдите к точке эвакуации.',
  startBtn: 'НАЧАТЬ ШТУРМ'
 },
 {
  id: 'test_lab',
  num: '03',
  name: 'ТЕСТ-ПОЛИГОН',
  sector: 'ЛАБОРАТОРИЯ 00',
  sub: 'БЕЛЫЙ ПОЛИГОН · 6 КОМНАТ',
  weather: '+20 °C  /  СТУДИЯ',
  shot: 'mission_test_lab.jpg',
  desc: 'Светлый студийный полигон с 6 интерактивными комнатами: все объекты игры в масштабе солдата с фигурными хитбоксами и разрушаемостью, эффекты, спавн НПС, краш-тест урона, РП и плен, проверка анимаций.',
  startBtn: 'ВОЙТИ НА ПОЛИГОН'
 },
 {
  id: 'norway_snowball',
  num: '04',
  name: 'СНЕЖОК: ПЕРВЫЙ УДАР',
  sector: 'НОРВЕГИЯ',
  sub: 'ЛОФОТЕНЫ · ДЕСАНТ И БУНКЕР',
  weather: '−14 °C  /  НОЧЬ · СНЕГОПАД',
  shot: 'mission_norway.jpg',
  desc: 'Арктическая лунная ночь: заснеженный норвежский лес со снегом по колено, болото, домик в лесу, сбитый «Спитфайр» с костром, застрявший грузовик, база с пулемётной вышкой и зениткой, 2-этажный подземный бункер (5 точек подрыва и 3 модели исследований), десант на парашютах с клонами, ~50 врагов и подкрепления командира.',
  startBtn: 'НАЧАТЬ ВЫСАДКУ'
 }
];

let currentMission = 'city';
let activeWorldId = null;
let missionWorldGroup = null;

function isMountainKing() {
 return currentMission === 'mountain_king';
}

function isTestLab() {
 return currentMission === 'test_lab';
}

function isNorway() {
 return currentMission === 'norway_snowball';
}

function getMissionDef(id = currentMission) {
 return MISSIONS.find(m => m.id === id) || MISSIONS[0];
}

// Per-mission localStorage slots (completely independent per mission)
function missionSlot(id = currentMission) {
 return 'blackrain01_' + (id || 'city');
}

function readMissionSave(id = currentMission) {
 try {
  let raw = localStorage.getItem(missionSlot(id));
  if (!raw && id === 'city') raw = localStorage.getItem('blackrain01');
  if (!raw) return null;
  const d = JSON.parse(raw);
  if (!d || !d.p || d.p.finished) return null;
  return d;
 } catch (e) {
  return null;
 }
}

function hasMissionSave(id = currentMission) {
 return !!readMissionSave(id);
}

function clearMissionSave(id = currentMission) {
 try {
  localStorage.removeItem(missionSlot(id));
  if (id === 'city') localStorage.removeItem('blackrain01');
 } catch (e) {}
}

// Continuous hilly heightfield for Mountain King (0 in City)
const MK_DOT_X = 0, MK_DOT_Z = -38, MK_DOT_Y = 13.0;
const MK_RALLY = { x: 24, z: -58 };
const MK_SPAWN = { x: 0, z: 62 };

function mkTerrainY(x, z) {
 const dTop = hypot(x * 0.88, z - MK_DOT_Z);
 // Smooth flat-topped plateau at y=13.0 inside r <= 16.5 for the enterable ДОТ
 const u = clamp((dTop - 16.5) / 78, 0, 1);
 const bell = 1 - u * u * (3 - 2 * u);
 let h = MK_DOT_Y * bell;
 // Rolling hills, ridges and gullies on the approaches (faded to 0 on the ДОТ plateau)
 const flatMask = clamp((dTop - 15.5) / 10, 0, 1);
 const rolls =
  1.55 * sin(x * 0.085 + 0.4) * cos(z * 0.075 - 0.3) +
  0.95 * sin(x * 0.14 - z * 0.11) +
  0.55 * cos(x * 0.21 + z * 0.19);
 h += rolls * flatMask * (0.35 + 0.65 * clamp((65 - z) / 80, 0.15, 1));
 // Gentle start valley depression
 const dStart = hypot(x - MK_SPAWN.x, z - MK_SPAWN.z);
 if (dStart < 14) {
  const su = 1 - dStart / 14;
  h = mix(h, 0.6, su * su * 0.5);
 }
 // Flat shelf around Rally Point
 const dRally = hypot(x - MK_RALLY.x, z - MK_RALLY.z);
 if (dRally < 8) {
  const ru = 1 - dRally / 8;
  h = mix(h, 9.4, ru * ru * 0.75);
 }
 return max(0, h);
}

function terrainY(x, z) {
 if (currentMission === 'norway_snowball' && typeof norwayTerrainY === 'function') return norwayTerrainY(x, z);
 return currentMission === 'mountain_king' ? mkTerrainY(x, z) : 0;
}

// Mountain King runtime state
let mkGrassMat = null;
let mkGrassMesh = null;
let mkTerrainMesh = null;
let mkRallyGroup = null;
let mkRallySmoke = null;
let mkMistGroup = null;
let mkMistWisps = [];
let _mkGrassTex = null;
let _mkDryGroundTex = null;
let _mkMistTex = null;
let mkMgNests = [];
let mkMgMounts = [];
let mkTrenches = [];
let mkArtillery = {
 timer: 3.2,
 shells: [],
 craters: [],
 craterIdx: 0,
 warn: 0,
 count: 0
};
const _mkShellPool = [];
const _mkRingPool = [];
const MK_MAX_CRATERS = 10;
let _mkCraterTex = null;

function mkCraterTexture() {
 if (_mkCraterTex) return _mkCraterTex;
 _mkCraterTex = canvasTex(128, 128, (c, w, h) => {
  const g = c.createRadialGradient(64, 64, 4, 64, 64, 60);
  g.addColorStop(0, 'rgba(10,8,6,0.95)');
  g.addColorStop(0.35, 'rgba(26,20,15,0.88)');
  g.addColorStop(0.65, 'rgba(48,38,28,0.55)');
  g.addColorStop(0.85, 'rgba(65,55,42,0.22)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
  c.strokeStyle = 'rgba(18,14,10,0.45)';
  c.lineWidth = 2;
  for (let i = 0; i < 14; i++) {
   const a = (i / 14) * TAU + (i % 3) * 0.17;
   c.beginPath();
   c.moveTo(64 + cos(a) * 10, 64 + sin(a) * 10);
   c.lineTo(64 + cos(a) * 52, 64 + sin(a) * 52);
   c.stroke();
  }
 });
 return _mkCraterTex;
}

function resetMountainKingRuntime() {
 mkArtillery.timer = 3.2;
 mkArtillery.warn = 0;
 mkArtillery.count = 0;
 for (const s of mkArtillery.shells) {
  if (s.streak) { s.streak.visible = false; _mkShellPool.push(s.streak); }
  if (s.ring) { s.ring.visible = false; _mkRingPool.push(s.ring); }
 }
 mkArtillery.shells.length = 0;
 for (const c of mkArtillery.craters) {
  if (c) detachObj(c);
 }
 mkArtillery.craters.length = 0;
 mkArtillery.craterIdx = 0;
}

function mkGrassTexture() {
 if (_mkGrassTex) return _mkGrassTex;
 _mkGrassTex = canvasTex(256, 256, (ctx, w, h) => {
  ctx.clearRect(0, 0, w, h);
  let seed = 918273;
  const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < 22; i++) {
   const bx = 22 + (i / 21) * (w - 44) + (rnd() - 0.5) * 18;
   const bh = h * (0.48 + rnd() * 0.48);
   const bw = 6 + rnd() * 8;
   const bend = (rnd() - 0.5) * 76 + (bx < w * 0.5 ? -14 : 14);
   const dry = rnd() < 0.28;
   const grad = ctx.createLinearGradient(bx, h, bx + bend, h - bh);
   if (dry) {
    grad.addColorStop(0.0, '#2a2816');
    grad.addColorStop(0.35, '#5d5c32');
    grad.addColorStop(0.75, '#8a854b');
    grad.addColorStop(1.0, '#aba164');
   } else {
    const shade = 0.85 + rnd() * 0.3;
    grad.addColorStop(0.0, 'rgb(' + Math.round(28 * shade) + ',' + Math.round(40 * shade) + ',' + Math.round(18 * shade) + ')');
    grad.addColorStop(0.38, 'rgb(' + Math.round(68 * shade) + ',' + Math.round(92 * shade) + ',' + Math.round(38 * shade) + ')');
    grad.addColorStop(0.78, 'rgb(' + Math.round(108 * shade) + ',' + Math.round(126 * shade) + ',' + Math.round(54 * shade) + ')');
    grad.addColorStop(1.0, 'rgb(' + Math.round(138 * shade) + ',' + Math.round(142 * shade) + ',' + Math.round(72 * shade) + ')');
   }
   ctx.fillStyle = grad;
   ctx.beginPath();
   ctx.moveTo(bx - bw * 0.5, h);
   ctx.quadraticCurveTo(bx - bw * 0.32 + bend * 0.36, h - bh * 0.52, bx + bend, h - bh);
   ctx.quadraticCurveTo(bx + bw * 0.36 + bend * 0.38, h - bh * 0.50, bx + bw * 0.5, h);
   ctx.closePath();
   ctx.fill();
   ctx.strokeStyle = dry ? 'rgba(205,196,130,0.34)' : 'rgba(175,192,102,0.28)';
   ctx.lineWidth = 1.2;
   ctx.beginPath();
   ctx.moveTo(bx, h - 4);
   ctx.quadraticCurveTo(bx + bend * 0.37, h - bh * 0.51, bx + bend * 0.92, h - bh * 0.92);
   ctx.stroke();
  }
  for (let i = 0; i < 4; i++) {
   const bx = 46 + i * 52 + (rnd() - 0.5) * 16;
   const bh = h * (0.76 + rnd() * 0.20);
   const bend = (rnd() - 0.5) * 55;
   ctx.strokeStyle = '#7e7d47';
   ctx.lineWidth = 2.0;
   ctx.beginPath();
   ctx.moveTo(bx, h);
   ctx.quadraticCurveTo(bx + bend * 0.4, h - bh * 0.55, bx + bend, h - bh);
   ctx.stroke();
   ctx.fillStyle = '#9e975c';
   for (let k = 0; k < 5; k++) {
    const t = 0.80 + k * 0.045;
    ctx.beginPath();
    ctx.ellipse(bx + bend * t + (k % 2 ? 2.2 : -2.2), h - bh * t, 1.8, 3.8, (k % 2 ? 0.32 : -0.32), 0, TAU);
    ctx.fill();
   }
  }
 });
 _mkGrassTex.colorSpace = T.SRGBColorSpace;
 _mkGrassTex.anisotropy = 4;
 return _mkGrassTex;
}

function mkDryGroundTexture() {
 if (_mkDryGroundTex) return _mkDryGroundTex;
 _mkDryGroundTex = canvasTex(512, 512, (ctx, w, h) => {
  ctx.fillStyle = '#7b745d';
  ctx.fillRect(0, 0, w, h);
  let seed = 441923;
  const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < 420; i++) {
   const x = rnd() * w, y = rnd() * h, r = 10 + rnd() * 34, pickC = rnd();
   ctx.fillStyle = pickC < 0.35 ? 'rgba(104,96,72,0.22)' : pickC < 0.70 ? 'rgba(132,123,94,0.20)' : 'rgba(84,92,58,0.18)';
   ctx.beginPath();
   ctx.ellipse(x, y, r, r * (0.65 + rnd() * 0.5), rnd() * PI, 0, TAU);
   ctx.fill();
  }
  for (let i = 0; i < 7500; i++) {
   const x = rnd() * w, y = rnd() * h, sz = 1 + rnd() * 2.6, v = rnd();
   ctx.fillStyle = v < 0.33 ? 'rgba(66,58,44,0.28)' : v < 0.66 ? 'rgba(154,145,116,0.24)' : 'rgba(92,98,62,0.24)';
   ctx.fillRect(x, y, sz, sz);
  }
  ctx.lineWidth = 1;
  for (let i = 0; i < 240; i++) {
   const x = rnd() * w, y = rnd() * h, a = rnd() * TAU, l = 4 + rnd() * 10;
   ctx.strokeStyle = rnd() < 0.5 ? 'rgba(148,138,92,0.32)' : 'rgba(72,64,48,0.28)';
   ctx.beginPath();
   ctx.moveTo(x, y);
   ctx.lineTo(x + cos(a) * l, y + sin(a) * l);
   ctx.stroke();
  }
 });
 _mkDryGroundTex.wrapS = _mkDryGroundTex.wrapT = T.RepeatWrapping;
 _mkDryGroundTex.colorSpace = T.SRGBColorSpace;
 _mkDryGroundTex.anisotropy = 4;
 return _mkDryGroundTex;
}

function mkMistTexture() {
 if (_mkMistTex) return _mkMistTex;
 _mkMistTex = canvasTex(256, 256, (ctx, w, h) => {
  ctx.clearRect(0, 0, w, h);
  const g = ctx.createRadialGradient(128, 128, 6, 128, 128, 108);
  g.addColorStop(0.0, 'rgba(232,240,238,0.58)');
  g.addColorStop(0.38, 'rgba(222,232,230,0.30)');
  g.addColorStop(0.72, 'rgba(212,224,222,0.08)');
  g.addColorStop(1.0, 'rgba(205,218,216,0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
 });
 return _mkMistTex;
}
const _mistDummy = new T.Object3D();
function buildMountainKingMist(parent) {
 mkMistWisps.length = 0;
 const mistGeo = new T.PlaneGeometry(20, 9);
 const mistMat = new T.MeshBasicMaterial({
  map: mkMistTexture(),
  color: 0xd8e2e0,
  transparent: true,
  opacity: 0.16,
  depthWrite: false,
  side: T.DoubleSide
 });
 let seed = 314159;
 const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
 const count = prefs.low ? 20 : 34;
 mkMistGroup = new T.InstancedMesh(mistGeo, mistMat, count);
 mkMistGroup.frustumCulled = false;
 for (let i = 0; i < count; i++) {
  const mx = (rnd() * 2 - 1) * 52;
  const mz = -58 + rnd() * 124;
  const my = mkTerrainY(mx, mz) + 2.2 + rnd() * 3.4;
  const sc = 0.85 + rnd() * 1.15;
  const sy = sc * (0.72 + rnd() * 0.35);
  const ry = rnd() * TAU;
  _mistDummy.position.set(mx, my, mz);
  _mistDummy.rotation.set(0, ry, 0);
  _mistDummy.scale.set(sc, sy, 1);
  _mistDummy.updateMatrix();
  mkMistGroup.setMatrixAt(i, _mistDummy.matrix);
  mkMistWisps.push({ baseX: mx, baseY: my, baseZ: mz, ry, sx: sc, sy, speed: 0.35 + rnd() * 0.55, phase: rnd() * TAU, amp: 3.5 + rnd() * 5.0 });
 }
 mkMistGroup.instanceMatrix.needsUpdate = true;
 parent.add(mkMistGroup);
}

function buildTallGrass(parent) {
 // Single InstancedMesh for 18,000 realistic textured 3-plane crossed-card grass clumps (1 draw call, GPU wind sway!)
 const positions = [], uvs = [], indices = [];
 const angles = [0, PI / 3, (2 * PI) / 3];
 const halfW = 0.52, cardH = 1.0;
 let vi = 0;
 for (const ang of angles) {
  const ca = cos(ang), sa = sin(ang);
  const nx = -sa * 0.08, nz = ca * 0.08;
  positions.push(
   -halfW * ca, 0, -halfW * sa,
    halfW * ca, 0,  halfW * sa,
   -halfW * 1.08 * ca + nx, cardH, -halfW * 1.08 * sa + nz,
    halfW * 1.08 * ca + nx, cardH,  halfW * 1.08 * sa + nz
  );
  uvs.push(0, 0, 1, 0, 0, 1, 1, 1);
  indices.push(vi, vi + 1, vi + 2, vi + 1, vi + 3, vi + 2);
  vi += 4;
 }
 const geo = new T.BufferGeometry();
 geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
 geo.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
 geo.setIndex(indices);
 const grassVS = [
  'varying vec2 vUv;',
  'varying vec3 vTint;',
  'varying float vDist;',
  'uniform float uTime;',
  'void main() {',
  ' vUv = uv;',
  ' #ifdef USE_INSTANCING_COLOR',
  '  vTint = instanceColor;',
  ' #else',
  '  vTint = vec3(1.0);',
  ' #endif',
  ' vec4 wp = instanceMatrix * vec4(position, 1.0);',
  ' float sway = sin(uTime * 1.65 + wp.x * 0.31 + wp.z * 0.27) * 0.13 + cos(uTime * 2.85 + wp.x * 0.63 - wp.z * 0.49) * 0.045;',
  ' float bend = uv.y * uv.y;',
  ' wp.x += sway * bend;',
  ' wp.z += sway * 0.6 * bend;',
  ' vec4 mv = modelViewMatrix * wp;',
  ' vDist = -mv.z;',
  ' gl_Position = projectionMatrix * mv;',
  '}'
 ].join('\n');
 const grassFS = [
  'uniform sampler2D uMap;',
  'uniform vec3 uFogCol;',
  'uniform float uFogDensity;',
  'varying vec2 vUv;',
  'varying vec3 vTint;',
  'varying float vDist;',
  'void main() {',
  ' vec4 texel = texture2D(uMap, vUv);',
  ' if (texel.a < 0.36) discard;',
  ' float shade = mix(0.68, 1.14, vUv.y);',
  ' vec3 col = texel.rgb * vTint * shade;',
  ' float fog = 1.0 - exp(-uFogDensity * uFogDensity * vDist * vDist);',
  ' col = mix(col, uFogCol, clamp(fog, 0.0, 1.0));',
  ' gl_FragColor = vec4(col, 1.0);',
  ' #include <colorspace_fragment>',
  '}'
 ].join('\n');
 mkGrassMat = new T.ShaderMaterial({
  side: T.DoubleSide,
  uniforms: {
   uMap: { value: mkGrassTexture() },
   uTime: { value: 0 },
   uFogCol: { value: new T.Color(0x9aa6a4) },
   uFogDensity: { value: 0.0235 }
  },
  vertexShader: grassVS,
  fragmentShader: grassFS
 });
 const maxCount = prefs.low ? 11000 : 18000;
 const dummy = new T.Object3D();
 const tint = new T.Color();
 const transforms = [];
 let s = 48271;
 const r01 = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
 let tries = 0;
 while (transforms.length < maxCount && tries < maxCount * 4) {
  tries++;
  const gx = (r01() * 2 - 1) * 54;
  const gz = -67 + r01() * 135;
  if (abs(gx - MK_DOT_X) < 13.4 && abs(gz - MK_DOT_Z) < 11.4) continue;
  const trailX = sin(gz * 0.065) * 9;
  if (abs(gx - trailX) < 1.65 && r01() < 0.78) continue;
  if (abs(gx + 16) < 4.2 && abs(gz - 14) < 3.8) continue;
  if (hypot(gx - MK_SPAWN.x, gz - MK_SPAWN.z) < 1.8) continue;
  const gy = mkTerrainY(gx, gz);
  const patch = 0.5 + 0.5 * sin(gx * 0.14 + gz * 0.11) * cos(gx * 0.09 - gz * 0.16);
  const wScale = 0.70 + r01() * 0.65;
  const hScale = clamp((0.55 + r01() * 0.68) * (0.82 + patch * 0.36), 0.52, 1.38);
  transforms.push([gx, gy - 0.04, gz, r01() * TAU, wScale, hScale, patch]);
 }
 mkGrassMesh = new T.InstancedMesh(geo, mkGrassMat, transforms.length);
 mkGrassMesh.frustumCulled = false;
 for (let i = 0; i < transforms.length; i++) {
  const t = transforms[i];
  dummy.position.set(t[0], t[1], t[2]);
  dummy.rotation.set(0, t[3], 0);
  dummy.scale.set(t[4], t[5], t[4]);
  dummy.updateMatrix();
  mkGrassMesh.setMatrixAt(i, dummy.matrix);
  const v = r01(), patch = t[6];
  if (v < 0.25) tint.setRGB(1.06, 0.98, 0.78);
  else if (v < 0.65) tint.setRGB(0.88 + patch * 0.16, 0.96 + patch * 0.12, 0.80);
  else tint.setRGB(0.76, 0.86, 0.70);
  mkGrassMesh.setColorAt(i, tint);
 }
 mkGrassMesh.instanceMatrix.needsUpdate = true;
 if (mkGrassMesh.instanceColor) mkGrassMesh.instanceColor.needsUpdate = true;
 parent.add(mkGrassMesh);
}

function buildMountainKingTerrain(parent) {
 const W = 136, D = 164, segX = 72, segZ = 88;
 const geo = new T.PlaneGeometry(W, D, segX, segZ);
 geo.rotateX(-PI / 2);
 const pos = geo.attributes.position;
 const uv = geo.attributes.uv;
 const cols = new Float32Array(pos.count * 3);
 for (let i = 0; i < pos.count; i++) {
  const x = pos.getX(i), z = pos.getZ(i);
  const y = mkTerrainY(x, z);
  pos.setY(i, y);
  uv.setXY(i, x / 6.5, z / 6.5);
  const trailX = sin(z * 0.065) * 9;
  const onTrail = clamp(1 - abs(x - trailX) / 3.6, 0, 1);
  const dTop = hypot(x - MK_DOT_X, z - MK_DOT_Z);
  const onPlateau = clamp(1 - (dTop - 13) / 7, 0, 1);
  const dy = (mkTerrainY(x + 0.6, z) - mkTerrainY(x - 0.6, z)) * 0.5;
  const dz = (mkTerrainY(x, z + 0.6) - mkTerrainY(x, z - 0.6)) * 0.5;
  const slope = clamp(hypot(dy, dz) * 1.4, 0, 1);
  const shade = clamp(0.88 - dy * 0.28 + dz * 0.20, 0.62, 1.12);
  let r = 0.50, g = 0.52, b = 0.36;
  r = mix(r, 0.62, onTrail * 0.78); g = mix(g, 0.54, onTrail * 0.78); b = mix(b, 0.42, onTrail * 0.78);
  r = mix(r, 0.54, slope * 0.45); g = mix(g, 0.51, slope * 0.45); b = mix(b, 0.45, slope * 0.45);
  r = mix(r, 0.58, onPlateau * 0.80); g = mix(g, 0.55, onPlateau * 0.80); b = mix(b, 0.48, onPlateau * 0.80);
  const elev = clamp(y / MK_DOT_Y, 0, 1);
  cols[i * 3] = (r + elev * 0.04) * shade;
  cols[i * 3 + 1] = (g + elev * 0.03) * shade;
  cols[i * 3 + 2] = (b + elev * 0.03) * shade;
 }
 geo.setAttribute('color', new T.BufferAttribute(cols, 3));
 geo.computeVertexNormals();
 const _mudSet = (typeof BlackRainPBR !== 'undefined') ? BlackRainPBR.getTextureSet('mud', 909, 256) : null;
 const mat = new T.MeshStandardMaterial({
  map: mkDryGroundTexture(),
  normalMap: _mudSet ? _mudSet.normalMap : null,
  normalScale: new T.Vector2(0.85, 0.85),
  vertexColors: true,
  roughness: 0.92,
  metalness: 0.02
 });
 mkTerrainMesh = new T.Mesh(geo, mat);
 mkTerrainMesh.receiveShadow = true;
 parent.add(mkTerrainMesh);
 buildMountainKingMist(parent);
}

let _mkBatcher = null;
function addSandbagNest(x, z, yaw, label) {
 const y = mkTerrainY(x, z);
 if (_mkBatcher) {
  for (let row = 0; row < 4; row++) {
   for (let i = -2; i <= 2; i++) {
    const a = yaw + i * 0.34 + (row % 2) * 0.06;
    const sx = x + sin(a) * 1.15;
    const sz = z + cos(a) * 1.15;
    const sy = mkTerrainY(sx, sz);
    _mkBatcher.add('sandbag', { x: sx, y: sy + 0.13 + row * 0.24, z: sz, ry: a, sx: 1.05, sy: 1.02, sz: 1.05 });
   }
  }
  if (typeof BlackRainHitboxes !== 'undefined') {
   BlackRainHitboxes.addSandbagArcHitbox(x, y, z, yaw, 1.15, 3, 1.02, 0);
  }
  _mkBatcher.add('crate', { x: x - cos(yaw) * 0.75, y, z: z + sin(yaw) * 0.75, ry: yaw, sx: 0.9, sy: 0.85, sz: 0.9 });
 } else {
  for (let i = -1; i <= 1; i++) {
   const a = yaw + i * 0.58;
   const sx = x + sin(a) * 1.15;
   const sz = z + cos(a) * 1.15;
   const sy = mkTerrainY(sx, sz);
   box('mud', sx, sy + 0.52, sz, 1.35, 1.04, 0.55, 0x8b7e66, 0, a, 0);
  }
  const fx = x + sin(yaw) * 1.15, fz = z + cos(yaw) * 1.15;
  solid(fx, fz, 1.5, 1.5, y + 1.02, y - 0.5, 'vault', 0, 'concrete');
  box('wood', x - cos(yaw) * 0.75, y + 0.25, z + sin(yaw) * 0.75, 0.55, 0.42, 0.36, 0x5c5138, 0, yaw, 0);
 }
 const mx = x + sin(yaw) * 0.95, mz = z + cos(yaw) * 0.95;
 pole('rust', mx, y + 0.85, mz, 0.04, 0.85, 0x2c3032);
 mkMgMounts.push({ x: mx, y: y + 1.24, z: mz, yaw, kind: 'mk' });
 mkMgNests.push({ x, y, z, yaw, label });
}

function buildDotFortress(parent) {
 // Enterable fortified Hilltop ДОТ complex at (0, -38, y = 13.0)
 // Footprint: x in [-12, +12], z in [-48, -28], ceiling height 3.5m
 const Y = MK_DOT_Y;
 const H = 3.55;
 const T_WALL = 0.75;
 const colC = 0x7c807c;
 const colDark = 0x5e625e;

 // Concrete bunker floor slab (slightly raised 0.08m above plateau)
 box('grit', 0, Y + 0.04, MK_DOT_Z, 24.4, 0.12, 20.4, 0x6c706c);

 // --- SOUTH FRONT WALL (z = -28) with center 3.2m entrance & 2 wide firing embrasures ---
 // Far SW pillar & wall with embrasure slit (x: -12..-1.6)
 block('wall', -10.2, -28.0, 3.6, T_WALL, H, colC, Y);
 // SW embrasure sill (below 1.1m) + lintel (above 2.0m) -> open firing slit for MG nest!
 block('wall', -6.0, -28.0, 4.8, T_WALL, 1.1, colC, Y, 'vault');
 block('wall', -6.0, -28.0, 4.8, T_WALL, 1.55, colC, Y + 2.0);
 block('wall', -2.6, -28.0, 2.0, T_WALL, H, colC, Y);
 // Center south entrance gap: x in [-1.6, +1.6] (3.2m wide!) with overhead lintel
 block('wall', 0, -28.0, 3.4, T_WALL, 1.05, colDark, Y + 2.5);
 // SE embrasure & wall (x: +1.6..+12)
 block('wall', 2.6, -28.0, 2.0, T_WALL, H, colC, Y);
 block('wall', 6.0, -28.0, 4.8, T_WALL, 1.1, colC, Y, 'vault');
 block('wall', 6.0, -28.0, 4.8, T_WALL, 1.55, colC, Y + 2.0);
 block('wall', 10.2, -28.0, 3.6, T_WALL, H, colC, Y);

 // --- NORTH REAR WALL (z = -48) with center 3.0m rear exit toward Rally Point ---
 block('wall', -6.75, -48.0, 10.5, T_WALL, H, colC, Y);
 block('wall', 6.75, -48.0, 10.5, T_WALL, H, colC, Y);
 block('wall', 0, -48.0, 3.2, T_WALL, 1.05, colDark, Y + 2.5);

 // --- WEST FLANK WALL (x = -12) with 2.8m entrance at z=-38 & embrasures ---
 block('wall', -12.0, -31.8, T_WALL, 7.6, H, colC, Y);
 block('wall', -12.0, -38.0, T_WALL, 3.0, 1.05, colDark, Y + 2.5); // West doorway
 block('wall', -12.0, -44.2, T_WALL, 7.6, H, colC, Y);

 // --- EAST FLANK WALL (x = +12) with 2.8m entrance at z=-38 & embrasures ---
 block('wall', 12.0, -31.8, T_WALL, 7.6, H, colC, Y);
 block('wall', 12.0, -38.0, T_WALL, 3.0, 1.05, colDark, Y + 2.5); // East doorway
 block('wall', 12.0, -44.2, T_WALL, 7.6, H, colC, Y);

 // --- HEAVY BUNKER ROOF SLAB + EARTHWORK PARAPET ---
 block('grit', 0, MK_DOT_Z, 24.8, 20.8, 0.65, 0x626660, Y + H);
 // Sloped earth/timber bunker cap on roof
 box('mud', 0, Y + H + 0.85, MK_DOT_Z, 22.0, 0.8, 18.0, 0x4b4638);
 // Front blast-baffle wall just outside south entrance (leaves wide left/right entry paths)
 block('wall', 0, -25.2, 4.6, 0.65, 2.2, colDark, Y);

 // --- INTERIOR PARTITIONS & COMMAND ROOM ---
 // Inner corridor walls forming Central Command Room (x: -5.5..+5.5, z: -43..-34) with wide doorways
 block('wall', -5.5, -32.2, 0.5, 4.2, H, colDark, Y);
 block('wall', 5.5, -32.2, 0.5, 4.2, H, colDark, Y);
 block('wall', -5.5, -43.5, 0.5, 4.5, H, colDark, Y);
 block('wall', 5.5, -43.5, 0.5, 4.5, H, colDark, Y);
 // Rear command bulkhead with central opening
 block('wall', -3.6, -42.5, 3.4, 0.5, H, colDark, Y);
 block('wall', 3.6, -42.5, 3.4, 0.5, H, colDark, Y);

 // High-poly concrete firing embrasures at both front MG slits + volumetric doorway shafts
 if (typeof BlackRainModels !== 'undefined' && typeof partsToGroup === 'function') {
  for (const ex of [-6.0, 6.0]) {
   const emb = partsToGroup(BlackRainModels.buildDotEmbrasure(4.8, 1.1, T_WALL + 0.08));
   emb.position.set(ex, Y + 1.1, -28.0);
   parent.add(emb);
   if (typeof BlackRainHitboxes !== 'undefined') {
    BlackRainHitboxes.addDotEmbrasureHitbox(ex, Y, -28.0, 4.8, H, T_WALL, 3.4, 0.9, 1.1, 0, 0);
   }
  }
 }
 if (typeof BlackRainCinema !== 'undefined' && BlackRainCinema.createVolumetricShaft) {
  BlackRainCinema.createVolumetricShaft(parent, 0, Y + 3.1, -28.0, 3.3, 1.8, 0xffe4b2, 0.13);
  BlackRainCinema.createVolumetricShaft(parent, 0, Y + 3.1, -48.0, 3.3, 1.6, 0xffe4b2, 0.11);
  BlackRainCinema.createVolumetricShaft(parent, -12.0, Y + 3.1, -38.0, 3.3, 1.5, 0xdbeeff, 0.11);
  BlackRainCinema.createVolumetricShaft(parent, 12.0, Y + 3.1, -38.0, 3.3, 1.5, 0xdbeeff, 0.11);
 }

 // Command Room tactical table, radio crates, ammo stacks
 if (_mkBatcher) {
  _mkBatcher.add('table', { x: 0, y: Y, z: -38.5, sx: 1.9, sy: 1.15, sz: 1.8 });
  box('dry', 0, Y + 0.90, -38.5, 1.9, 0.025, 0.95, 0xc8be9e); // Map on command table
  if (typeof BlackRainHitboxes !== 'undefined') BlackRainHitboxes.addTableHitbox(0, Y, -38.5, 0, 0);
  for (const [cx, cz] of [[-8.8, -34.5], [8.8, -34.5], [-8.8, -42.5], [8.8, -42.5]]) {
   _mkBatcher.add('crate', { x: cx, y: Y, z: cz, sx: 1.6, sy: 1.7, sz: 1.5 });
   _mkBatcher.add('crate', { x: cx + 0.1, y: Y + 0.80, z: cz - 0.08, ry: 0.14, sx: 1.15, sy: 1.15, sz: 1.15 });
   if (typeof BlackRainHitboxes !== 'undefined') BlackRainHitboxes.addAmmoCrateHitbox(cx, Y, cz, 0, 0);
  }
 } else {
  block('wood', 0, -38.5, 2.8, 1.5, 0.92, 0x5c4632, Y, 'vault');
  box('dry', 0, Y + 0.96, -38.5, 2.1, 0.04, 1.1, 0xc8be9e);
  block('wood', -8.8, -34.5, 1.4, 1.2, 1.0, 0x4e4230, Y, 'vault');
  block('wood', 8.8, -34.5, 1.4, 1.2, 1.0, 0x4e4230, Y, 'vault');
  block('wood', -8.8, -42.5, 1.6, 1.2, 1.05, 0x4a402e, Y, 'vault');
  block('wood', 8.8, -42.5, 1.6, 1.2, 1.05, 0x4a402e, Y, 'vault');
 }

 // Warm bunker lanterns inside ДОТ
 lantern(parent, 0, Y + 3.1, -38.5, 0xffaa52, 5.5);
 lantern(parent, -8.5, Y + 3.1, -31.5, 0xff9844, 4.2);
 lantern(parent, 8.5, Y + 3.1, -31.5, 0xff9844, 4.2);
 lantern(parent, 0, Y + 3.1, -45.5, 0xff9844, 4.0);

 // --- 8 MACHINE-GUN NESTS STUDDING THE ДОТ PERIMETER & EMBRASURES ---
 // 2 inside the front concrete embrasures firing south down the hill
 addSandbagNest(-6.0, -29.2, 0, 'ДОТ-ЮЗ');
 addSandbagNest(6.0, -29.2, 0, 'ДОТ-ЮВ');
 // 2 outer corner sandbag MG bunkers flanking the ДОТ
 addSandbagNest(-14.2, -26.5, -0.35, 'Фланг-З');
 addSandbagNest(14.2, -26.5, 0.35, 'Фланг-В');
 // 2 flank perimeter nests covering western & eastern approaches
 addSandbagNest(-15.5, -35.0, -1.25, 'Запад-ДОТ');
 addSandbagNest(15.5, -35.0, 1.25, 'Восток-ДОТ');
 // 2 forward hillside MG nests covering the mid-slope ascent
 addSandbagNest(-11.5, -13.5, -0.15, 'Склон-З');
 addSandbagNest(12.5, -11.0, 0.22, 'Склон-В');
}

function buildHillDefenses(parent) {
 // Trenches, sandbag cover lines, ruined forward pillbox, and natural boulders/logs along the hill
 mkTrenches = [
  { x: -16, z: 14, w: 8, d: 6, kind: 'ruin' },
  { x: 14, z: 24, w: 12, d: 2, kind: 'trench' },
  { x: -4, z: 36, w: 10, d: 2, kind: 'trench' },
  { x: 0, z: 4, w: 14, d: 2, kind: 'trench' },
  { x: -18, z: -8, w: 10, d: 2, kind: 'trench' },
  { x: 20, z: -4, w: 10, d: 2, kind: 'trench' }
 ];

 // Ruined forward concrete bunker at (-16, +14) — echoes Takawi destroyed bunker
 const ry = mkTerrainY(-16, 14);
 block('wall', -19.5, 14, 0.65, 6.2, 2.3, 0x727570, ry - 0.3);
 block('wall', -16.0, 11.0, 7.2, 0.65, 2.1, 0x6c706b, ry - 0.3);
 block('wall', -12.5, 15.2, 0.65, 3.6, 1.4, 0x727570, ry - 0.3, 'vault');
 box('grit', -16.5, ry + 2.15, 12.6, 6.4, 0.35, 3.4, 0x5d615c, 0.08, 0.04, -0.14); // Collapsed roof slab
 // Forward MG nest at ruined bunker
 addSandbagNest(-15.5, 14.5, 0.12, 'Разрушенный ДОТ');

 // Sandbag breastworks & earthen cover along the ascent (low waist cover for firefights)
 const coverLines = [
  [-8, 44, 6.5, 0.7], [9, 41, 6.0, 0.7],
  [-3, 33, 7.0, 0.7], [14, 24, 8.0, 0.7],
  [-12, 26, 5.5, 0.7], [1, 12, 6.5, 0.7],
  [18, 6, 7.0, 0.7], [-6, -2, 6.0, 0.7],
  [8, -6, 6.5, 0.7], [-19, -8, 6.0, 0.7],
  [20, -14, 6.0, 0.7], [0, -18, 7.5, 0.7]
 ];
 for (const [cx, cz, cw, cd] of coverLines) {
  const cy = mkTerrainY(cx, cz);
  if (_mkBatcher) {
   const n = max(3, Math.round(cw / 0.78));
   for (let row = 0; row < 4; row++) {
    for (let i = 0; i < n; i++) {
     const u = (i - (n - 1) * 0.5) * 0.78 + (row % 2) * 0.14;
     const sx = cx + u;
     const sy = mkTerrainY(sx, cz);
     _mkBatcher.add('sandbag', { x: sx, y: sy + 0.12 + row * 0.23, z: cz, ry: (row % 2 ? 0.04 : -0.04), sx: 1.05, sy: 1.0, sz: 1.1 });
    }
   }
   if (typeof BlackRainHitboxes !== 'undefined') BlackRainHitboxes.addSandbagWallHitbox(cx, cy - 0.15, cz, cw, 0, 4, 0);
  } else {
   block('mud', cx, cz, cw, cd, 1.05, 0x82755d, cy - 0.35, 'vault');
  }
 }

 // High-poly boulders (3 seeded archetypes) & felled bark logs — ZERO box rocks or logs!
 let s = 918273;
 const r01 = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
 for (let i = 0; i < 42; i++) {
  const bx = (r01() * 2 - 1) * 48;
  const bz = -58 + r01() * 118;
  if (abs(bx - MK_DOT_X) < 15 && abs(bz - MK_DOT_Z) < 13) continue;
  if (hypot(bx - MK_SPAWN.x, bz - MK_SPAWN.z) < 8) continue;
  const by = mkTerrainY(bx, bz);
  if (i % 3 === 0) {
   const len = 2.6 + r01() * 2.2;
   const yaw = r01() * PI;
   if (_mkBatcher) {
    _mkBatcher.add('log', { x: bx, y: by + 0.18, z: bz, ry: yaw, sx: len / 3.4, sy: 1.0, sz: 1.0 });
    if (typeof BlackRainHitboxes !== 'undefined') BlackRainHitboxes.addFelledLogHitbox(bx, by + 0.18, bz, len, 0.24, yaw, 0);
   } else {
    box('wood', bx, by + 0.25, bz, len, 0.45, 0.45, 0x4b3c2d, 0, yaw, 0);
   }
  } else {
   const rw = 1.2 + r01() * 1.4, rh = 0.85 + r01() * 0.95;
   const yaw = r01() * TAU;
   if (_mkBatcher) {
    const bName = 'boulder' + (i % 3);
    _mkBatcher.add(bName, { x: bx, y: by + rh * 0.22, z: bz, ry: yaw, sx: rw * 0.55, sy: rh * 0.65, sz: rw * 0.48 });
    if (typeof BlackRainHitboxes !== 'undefined') BlackRainHitboxes.addBoulderHitbox(bx, by + rh * 0.22, bz, rw * 0.52, rh * 0.58, rw * 0.45, yaw, 0);
   } else {
    block('grit', bx, bz, rw, rw * 0.85, rh, 0x626561, by - 0.25, 'vault');
   }
  }
 }

 // Rally Point (Точка сбора) beacon at MK_RALLY (24, -58)
 const rallyY = mkTerrainY(MK_RALLY.x, MK_RALLY.z);
 mkRallyGroup = group(parent, MK_RALLY.x, rallyY, MK_RALLY.z);
 // Wooden signal post + radio crate + green flare canister
 pole('wood', MK_RALLY.x, rallyY + 1.3, MK_RALLY.z, 0.09, 2.6, 0x5c4734);
 box('wood', MK_RALLY.x + 0.85, rallyY + 0.3, MK_RALLY.z + 0.3, 0.9, 0.6, 0.6, 0x4d5940);
 const flareGlow = sprite(mkRallyGroup, 0, 2.75, 0, 3.2, 0x52ff9b, 0.92);
 flareGlow.userData.isRallyGlow = true;
 mkRallySmoke = sprite(mkRallyGroup, 0, 4.8, 0, 4.5, 0x7bffb5, 0.48);
 mkRallyGroup.visible = false; // Activated once all commanders are eliminated!

 // Add rally place for 'use' interaction
 addPlace('rally', MK_RALLY.x, MK_RALLY.z, 0, 0);
}

function buildMountainKing(parent) {
 mkMgNests = [];
 mkMgMounts = [];
 mkTrenches = [];
 resetMountainKingRuntime();
 if (typeof BlackRainModels !== 'undefined') {
  _mkBatcher = new BlackRainModels.InstancedBatcher();
  _mkBatcher.register('sandbag', BlackRainModels.buildSandbag());
  _mkBatcher.register('crate', BlackRainModels.buildAmmoCrate());
  _mkBatcher.register('table', BlackRainModels.buildTable());
  _mkBatcher.register('boulder0', BlackRainModels.buildBoulder(101, 1.0, 0.78, 0.88));
  _mkBatcher.register('boulder1', BlackRainModels.buildBoulder(202, 1.08, 0.72, 0.92));
  _mkBatcher.register('boulder2', BlackRainModels.buildBoulder(303, 0.94, 0.84, 0.86));
  _mkBatcher.register('log', BlackRainModels.buildFelledLog(3.4, 0.24, 404));
 } else {
  _mkBatcher = null;
 }
 buildMountainKingTerrain(parent);
 buildDotFortress(parent);
 buildHillDefenses(parent);
 bake(parent);
 if (_mkBatcher) { _mkBatcher.build(parent); _mkBatcher = null; }
 buildTallGrass(parent);
}

function attachCommanderAccents(model) {
 // Visually distinct officer cap with visor + red armband + gold epaulets
 if (!model || !model.r) return;
 if (model.r[4]) {
  const cap = group(model.r[4], 0, 0.145, 0);
  // Dark officer peaked cap crown
  rod(cap, 0x1d2220, 0, 0.03, 0, 0.125, 0.075);
  // Red cap band
  rod(cap, 0x9e1e1e, 0, -0.005, 0, 0.118, 0.022);
  // Front glossy visor
  cube(cap, 0x101214, 0, -0.015, -0.115, 0.17, 0.016, 0.09, 0.25);
  // Gold badge on front
  cube(cap, 0xf2c94c, 0, 0.035, -0.12, 0.036, 0.036, 0.015);
  combine(cap);
  model._cmdCap = cap;
 }
 if (model.r[8]) {
  // Red officer armband on left upper arm
  const band = group(model.r[8], 0, -0.07, 0);
  rod(band, 0xb82020, 0, 0, 0, 0.068, 0.095);
  combine(band);
  model._cmdBand = band;
 }
 if (model.r[2]) {
  // Gold shoulder epaulets
  const ep = group(model.r[2], 0, 0.21, 0);
  cube(ep, 0xd8ad38, -0.17, 0, 0, 0.09, 0.025, 0.055);
  cube(ep, 0xd8ad38, 0.17, 0, 0, 0.09, 0.025, 0.055);
  combine(ep);
  model._cmdEp = ep;
 }
}

function spawnMountainKingEnemies() {
 // 4 Commanders inside & guarding the ДОТ
 const commanders = [
  { x: 0.0, z: -36.5, yaw: 0 },      // Central Command Room
  { x: -3.2, z: -40.5, yaw: 0.4 },   // West Command Room
  { x: 3.4, z: -40.5, yaw: -0.4 },   // East Command Room
  { x: 0.0, z: -45.2, yaw: 0 }       // North Rear Bunker Hall
 ];
 for (let i = 0; i < commanders.length; i++) {
  const c = commanders[i];
  const cy = mkTerrainY(c.x, c.z);
  spawn('commander', c.x, c.z, cy, {
   isCommander: true,
   cmdId: i,
   hp: 145,
   bearing: c.yaw,
   yaw: c.yaw
  });
 }

 // Machine-Gunners at every MG nest (9 MG nests studding the ДОТ & hill!)
 for (const n of mkMgNests) {
  const mgB = turn(PI - n.yaw);
  spawn('mg', n.x, n.z, n.y, {
   hp: 110,
   bearing: mgB,
   mgBearing: mgB,
   yaw: mgB,
   mountedMg: true,
   mgPos: { x: n.x + sin(n.yaw) * 1.15, y: n.y + 1.24, z: n.z + cos(n.yaw) * 1.15 }
  });
 }

 // 2 Snipers overlooking the hill slopes
 const snipers = [
  { x: -19.5, z: -24.0, yaw: 0.2 },
  { x: 19.5, z: -23.0, yaw: -0.25 }
 ];
 for (const sn of snipers) {
  spawn('sniper', sn.x, sn.z, mkTerrainY(sn.x, sn.z), { bearing: sn.yaw, yaw: sn.yaw });
 }

 // 20 Soldiers along the hill approaches, trenches, ruined bunker, and inside the ДОТ
 const soldiers = [
  // Lower & mid hill approaches
  [-7, 42], [10, 39], [-2, 31], [15, 22], [-15, 16], [-18, 12],
  [2, 10], [17, 5], [-8, -1], [9, -5], [-18, -7], [19, -12],
  [0, -17], [-9, -22], [9, -22],
  // Inside ДОТ rooms & corridors
  [-8.5, -32.5], [8.5, -32.5], [-8.5, -40.5], [8.5, -40.5], [0, -31.5]
 ];
 for (const [sx, sz] of soldiers) {
  spawn('soldier', sx, sz, mkTerrainY(sx, sz));
 }
}

function spawnArtilleryShell(tx, tz, yOverride = null) {
 const isMK = typeof isMountainKing === 'function' && isMountainKing();
 const ty = yOverride !== null ? yOverride : (isMK ? mkTerrainY(tx, tz) : levelAt(tx, tz, 0, 0));
 // Pooled falling streak mesh
 let streak = _mkShellPool.pop();
 if (!streak) {
  const geo = new T.CylinderGeometry(0.05, 0.14, 3.2, 6);
  const mat = new T.MeshBasicMaterial({ color: 0xffc67a, transparent: true, opacity: 0.9 });
  streak = new T.Mesh(geo, mat);
  city.add(streak);
 }
 streak.visible = true;
 streak.position.set(tx - 4.5, ty + 38, tz - 3.5);
 streak.rotation.set(0.12, 0, -0.14);

 // Pooled ground telegraph dust ring
 let ring = _mkRingPool.pop();
 if (!ring) {
  const rgeo = new T.RingGeometry(0.6, 1.5, 18);
  rgeo.rotateX(-PI / 2);
  const rmat = new T.MeshBasicMaterial({ color: 0xd8a86a, transparent: true, opacity: 0.35, depthWrite: false, side: T.DoubleSide });
  ring = new T.Mesh(rgeo, rmat);
  city.add(ring);
 }
 ring.visible = false;
 ring.position.set(tx, ty + 0.08, tz);
 ring.scale.setScalar(1);

 // Incoming shell whistle audio telegraph (Doppler cinematic audio + fallback)
 const d = dist(p, { x: tx, z: tz });
 if (d < 65) {
  if (window._cinemaAudio) window._cinemaAudio.playArtilleryWhistle(1.25, { x: tx, y: ty, z: tz }, p, p.yaw);
  else {
   fx(920, 0.65, clamp(0.18 * (1 - d / 58), 0.03, 0.18), true);
   fx(540, 0.55, clamp(0.16 * (1 - d / 58), 0.03, 0.16), true, 0.45);
  }
 }

 mkArtillery.shells.push({
  tx, ty, tz,
  t: 1.35,
  dur: 1.35,
  streak,
  ring
 });
}

function addArtilleryCrater(tx, ty, tz) {
 const idx = mkArtillery.craterIdx % MK_MAX_CRATERS;
 mkArtillery.craterIdx++;
 let c = mkArtillery.craters[idx];
 if (!c) {
  c = decal(missionWorldGroup || city, tx, ty + 0.05, tz, 4.4, 4.4, 0xffffff, 0.88, mkCraterTexture());
  c.castShadow = false; c.receiveShadow = false;
  mkArtillery.craters[idx] = c;
 } else {
  c.position.set(tx, ty + 0.05, tz);
  c.rotation.z = rand() * TAU;
  c.visible = true;
 }
}

function detonateArtillery(s) {
 const pos = V(s.tx, s.ty + 0.15, s.tz);
 const d = dist(p, pos);
 mkArtillery.count++;

 // Pooled blast flash, shrapnel, volumetric smoke & dynamic light flash
 if (window._cinemaVFX) window._cinemaVFX.spawnArtilleryBlast(pos, 7.5);
 if (typeof fragments === 'function') fragments(pos);
 if (typeof spark === 'function') spark(pos, null, true);
 if (window._cinemaAudio) window._cinemaAudio.playExplosion(1.0, pos, p, p.yaw);
 sound('blast', clamp(15 / (d + 2), 0.16, 1.25), pos, 0.52, 0, true);
 fx(68, 1.5, clamp(0.55 * (1 - d / 60), 0.08, 0.55), true);

 // Camera shake proportional to distance
 if (d < 32 && !p.out) {
  const shake = clamp(1 - d / 32, 0, 1);
  p.kick = max(p.kick || 0, shake * 0.95);
  p.flinch = max(p.flinch || 0, shake * 0.42);
  p.stress = clamp((p.stress || 0) + shake * 8, 0, 100);
 }

 // Real blast damage to player, clones, and enemies caught in blast radius
 if (typeof shockWave === 'function') shockWave(pos);
 if (typeof BlackRainDestructible !== 'undefined') BlackRainDestructible.blast(pos, 8.5, 240, 0);

 // Scorched crater decal on the hill
 addArtilleryCrater(s.tx, s.ty, s.tz);
}

function tickArtillery() {
 mkArtillery.timer -= dt;
 mkArtillery.warn = max(0, mkArtillery.warn - dt);

 if (mkArtillery.timer <= 0) {
  mkArtillery.timer = ran(2.5, 4.6);
  // Pick artillery target on the hill slopes & approaches (avoid inside ДОТ roof & avoid instant spawn kill)
  let tx, tz, ok = false;
  for (let tries = 0; tries < 10; tries++) {
   // 55% weighted in broad combat corridor around player (10..34m away), 45% across hillside slopes
   tx = ran(-44, 44);
   tz = ran(-28, 52);
   if (p && hypot(tx - p.x, tz - p.z) < 9.0 && rand() < 0.7) continue;
   // Don't drop directly onto the concrete roof of the ДОТ interior
   if (abs(tx - MK_DOT_X) < 13 && abs(tz - MK_DOT_Z) < 11) continue;
   // Protect player from frame-0 spawn one-shot during first 6 seconds
   if (p && p.time < 6 && hypot(tx - p.x, tz - p.z) < 13) continue;
   ok = true;
   break;
  }
  if (ok) spawnArtilleryShell(tx, tz);
 }

 // Advance incoming shells
 let nearestWarn = Infinity;
 for (let i = mkArtillery.shells.length - 1; i >= 0; i--) {
  const s = mkArtillery.shells[i];
  s.t -= dt;
  const u = clamp(1 - s.t / s.dur, 0, 1);
  if (s.streak) {
   s.streak.position.set(
    mix(s.tx - 4.5, s.tx, u),
    mix(s.ty + 38, s.ty + 0.5, u * u),
    mix(s.tz - 3.5, s.tz, u)
   );
  }
  if (s.ring) s.ring.visible = false;
  const dp = dist(p, { x: s.tx, z: s.tz });
  if (dp < 12) nearestWarn = min(nearestWarn, dp);
  if (s.t <= 0) {
   if (s.streak) { s.streak.visible = false; _mkShellPool.push(s.streak); }
   if (s.ring) { s.ring.visible = false; _mkRingPool.push(s.ring); }
   mkArtillery.shells.splice(i, 1);
   detonateArtillery(s);
  }
 }
 if (nearestWarn < 12) mkArtillery.warn = 0.6;
}

function resetCityArtillery() {
 mkArtillery.timer = 5.5;
 mkArtillery.warn = 0;
 for (const s of mkArtillery.shells) {
  if (s.streak) { s.streak.visible = false; _mkShellPool.push(s.streak); }
  if (s.ring) { s.ring.visible = false; _mkRingPool.push(s.ring); }
 }
 mkArtillery.shells.length = 0;
 for (const c of mkArtillery.craters) {
  if (c) c.visible = false;
 }
}
window.resetCityArtillery = resetCityArtillery;

// v0.26: Atmospheric artillery bombardment in the City map («СЕВЕРНЫЙ РАЙОН / 07»)
function tickCityArtillery() {
 if (!playing || !p) return;
 mkArtillery.timer -= dt;
 mkArtillery.warn = max(0, mkArtillery.warn - dt);

 if (mkArtillery.timer <= 0) {
  mkArtillery.timer = ran(4.4, 7.2);
  let tx = 0, tz = 0, ty = 0, ok = false;
  for (let tries = 0; tries < 14; tries++) {
   // Barrage across outdoor streets and courtyards, not a ring locked to the player or a doorway.
   tx = ran(-24, 24);
   tz = ran(-58, 52);
   if (p && hypot(tx - p.x, tz - p.z) < 8.0 && rand() < 0.72) continue;
   if (p && p.time < 7.0 && hypot(tx - p.x, tz - p.z) < 16.0) continue;
   if (typeof insideRoom === 'function' && insideRoom(tx, tz)) continue;
   ty = levelAt(tx, tz, 0, 0);
   ok = true;
   break;
  }
  if (ok) spawnArtilleryShell(tx, tz, ty);
 }

 let nearestWarn = Infinity;
 for (let i = mkArtillery.shells.length - 1; i >= 0; i--) {
  const s = mkArtillery.shells[i];
  s.t -= dt;
  const u = clamp(1 - s.t / s.dur, 0, 1);
  if (s.streak) {
   s.streak.position.set(
    mix(s.tx - 4.5, s.tx, u),
    mix(s.ty + 38, s.ty + 0.5, u * u),
    mix(s.tz - 3.5, s.tz, u)
   );
  }
  if (s.ring) s.ring.visible = false;
  const dp = dist(p, { x: s.tx, z: s.tz });
  if (dp < 12 && !p.under) nearestWarn = min(nearestWarn, dp);
  if (s.t <= 0) {
   if (s.streak) { s.streak.visible = false; _mkShellPool.push(s.streak); }
   if (s.ring) { s.ring.visible = false; _mkRingPool.push(s.ring); }
   mkArtillery.shells.splice(i, 1);
   detonateArtillery(s);
  }
 }
 if (nearestWarn < 12 && !p.under) mkArtillery.warn = 0.65;
}
window.tickCityArtillery = tickCityArtillery;

function updateMountainKingObjectives() {
 if (!p) return;
 if (!p.mk) p.mk = { totalCmd: 4, killedCmd: 0, rallyUnlocked: false, rallyReached: false };
 const cmds = enemy.filter(e => e.isCommander || e.kind === 'commander');
 const total = cmds.length || p.mk.totalCmd || 4;
 const killed = cmds.filter(e => e.dead || e.hp <= 0).length;
 p.mk.totalCmd = total;
 p.mk.killedCmd = killed;

 const allDead = killed >= total && total > 0;
 if (allDead && !p.mk.rallyUnlocked) {
  p.mk.rallyUnlocked = true;
  if (mkRallyGroup) mkRallyGroup.visible = true;
  say('Все командиры уничтожены! Идите к точке сбора (С на карте)', 6);
  fx(880, 0.32, 0.16, true);
  fx(1180, 0.45, 0.14, true, 0.26);
 }
 if (mkRallyGroup) {
  mkRallyGroup.visible = !!p.mk.rallyUnlocked && !p.finished;
  if (mkRallyGroup.visible && mkRallySmoke) {
   mkRallySmoke.position.y = 4.2 + sin(now * 2.2) * 0.55;
   mkRallySmoke.scale.setScalar(4.0 + sin(now * 3.1) * 0.6);
  }
 }

 // Auto-complete mission when reaching the Rally Point after all commanders are dead
 if (p.mk.rallyUnlocked && !p.finished && !p.out) {
  if (dist(p, MK_RALLY) < 4.5) {
   finishMountainKing();
  }
 }

 // Update HUD objective pill
 const el = $('missionObj');
 if (el) {
  el.hidden = false;
  if (p.mk.rallyUnlocked) {
   const dRally = Math.round(dist(p, MK_RALLY));
   const txt = 'ТОЧКА СБОРА · ' + dRally + ' М';
   if (el.textContent !== txt) el.textContent = txt;
   el.classList.add('rally');
  } else {
   const txt = 'КОМАНДИРЫ: ' + killed + ' / ' + total + '  ·  ДОТ НА ВЕРШИНЕ';
   if (el.textContent !== txt) el.textContent = txt;
   el.classList.remove('rally');
  }
 }
}

function finishMountainKing() {
 if (!p || p.finished) return;
 p.finished = { time: p.time, falls: p.comeback, kills: p.kills, mission: 'mountain_king' };
 clearTouch();
 playing = false;
 controlMode = 'end';
 $('hud').hidden = true;
 const endEl = $('ending');
 if (endEl) {
  const h2 = endEl.querySelector('h2');
  const ep = endEl.querySelector('p');
  const tag = endEl.querySelector('.tagline');
  if (tag) tag.innerHTML = '<span class="mark"><i></i><i></i><i></i></span> ВЫСОТА 142 &nbsp; / &nbsp; ЦАРЬ ГОРЫ';
  if (h2) h2.innerHTML = 'ВЫСОТА<br>ВЗЯТА';
  if (ep) ep.textContent = 'Все командиры гарнизона ДОТа уничтожены под непрерывным артобстрелом. Итан вышел к точке сбора и закрепил высоту.';
  $('endingStats').textContent = Math.floor(p.time / 60) + ' МИН НА ВЫСОТЕ    /    УБИТО ' + p.kills + '    /    МИССИЯ «ЦАРЬ ГОРЫ» ВЫПОЛНЕНА';
  $('roam').innerHTML = 'ОСТАТЬСЯ НА ВЫСОТЕ <i data-i="arrow">' + icon('arrow') + '</i>';
  endEl.hidden = false;
  endEl.style.pointerEvents = 'none';
  setTimeout(() => endEl.style.pointerEvents = 'auto', 650);
 }
 sound('sky', 0.32, null, 0.67);
 fx(970, 0.35, 0.17, true);
 fx(1300, 0.51, 0.14, true, 0.32);
 clearMissionSave('mountain_king');
 saveData = null;
 saved = false;
}

function tickMountainKing() {
 if (mkGrassMat) mkGrassMat.uniforms.uTime.value = now;
 if (mkMistGroup && mkMistWisps.length) {
  for (let i = 0; i < mkMistWisps.length; i++) {
   const w = mkMistWisps[i];
   _mistDummy.position.set(w.baseX + sin(now * w.speed * 0.22 + w.phase) * w.amp, w.baseY + sin(now * 0.35 + w.phase) * 0.32, w.baseZ);
   _mistDummy.rotation.set(0, w.ry, 0);
   _mistDummy.scale.set(w.sx, w.sy, 1);
   _mistDummy.updateMatrix();
   mkMistGroup.setMatrixAt(i, _mistDummy.matrix);
  }
  mkMistGroup.instanceMatrix.needsUpdate = true;
 }
 tickArtillery();
 updateMountainKingObjectives();
}

function drawMountainKingMap(map) {
 const c = map.getContext('2d');
 const W = map.width, H = map.height;
 // Horizontal orientation: Left = South/Start (z=+72), Right = North/Hilltop ДОТ (z=-72)
 const sX = (W - 36) / 148, sY = (H - 28) / 116, sc = min(sX, sY);
 const ox = W * 0.5, oy = H * 0.5;
 const X = z => ox - z * sc;
 const Y = x => oy + x * sc;

 c.fillStyle = '#0d1a16';
 c.fillRect(0, 0, W, H);

 // Topographic elevation contour rings around Hilltop ДОТ
 const contours = [
  { r: 78, col: '#13241c' },
  { r: 60, col: '#182e23' },
  { r: 44, col: '#1f392b' },
  { r: 30, col: '#274634' },
  { r: 19, col: '#31543f' }
 ];
 for (const ct of contours) {
  c.beginPath();
  c.ellipse(X(MK_DOT_Z), Y(MK_DOT_X), ct.r * sc, ct.r * 1.12 * sc, 0, 0, TAU);
  c.fillStyle = ct.col;
  c.fill();
  c.strokeStyle = 'rgba(130,175,140,0.18)';
  c.lineWidth = 1;
  c.stroke();
 }

 // Subtle coordinate grid
 c.fillStyle = 'rgba(150,200,170,0.08)';
 for (let z = -70; z <= 70; z += 15) c.fillRect(X(z), 0, 1, H);
 for (let x = -50; x <= 50; x += 15) c.fillRect(0, Y(x), W, 1);

 // Ruined forward bunker
 c.fillStyle = '#3b4a42';
 c.strokeStyle = '#7b9485';
 c.lineWidth = 1.5;
 c.fillRect(X(17), Y(-20), 7 * sc, 7 * sc);
 c.strokeRect(X(17), Y(-20), 7 * sc, 7 * sc);

 // Fortified Hilltop ДОТ footprint
 c.fillStyle = '#25312c';
 c.strokeStyle = '#d4a359';
 c.lineWidth = 2.5;
 c.fillRect(X(-28), Y(-12), 20 * sc, 24 * sc);
 c.strokeRect(X(-28), Y(-12), 20 * sc, 24 * sc);
 c.fillStyle = '#ffcf86';
 c.font = 'bold 13px sans-serif';
 c.textAlign = 'center';
 c.fillText('ДОТ', X(MK_DOT_Z), Y(MK_DOT_X) + 4);

 // MG Nests (orange triangles)
 for (const n of mkMgNests) {
  const mx = X(n.z), my = Y(n.x);
  c.fillStyle = '#ff8a42';
  c.beginPath();
  c.moveTo(mx - 4, my - 4); c.lineTo(mx + 5, my); c.lineTo(mx - 4, my + 4); c.closePath();
  c.fill();
 }

 // Commanders (bold red stars if alive, dim X if killed)
 for (const e of enemy) {
  if (!e.isCommander && e.kind !== 'commander') continue;
  const ex = X(e.z), ey = Y(e.x);
  if (e.dead || e.hp <= 0) {
   c.strokeStyle = '#6d7a74'; c.lineWidth = 2;
   c.beginPath(); c.moveTo(ex - 4, ey - 4); c.lineTo(ex + 4, ey + 4); c.moveTo(ex + 4, ey - 4); c.lineTo(ex - 4, ey + 4); c.stroke();
  } else {
   c.fillStyle = '#ff4444';
   c.beginPath(); c.arc(ex, ey, 6.5, 0, TAU); c.fill();
   c.fillStyle = '#fff';
   c.font = 'bold 10px Arial'; c.textAlign = 'center';
   c.fillText('К', ex, ey + 3.5);
  }
 }

 // Rally Point (Точка сбора)
 const rx = X(MK_RALLY.z), ry = Y(MK_RALLY.x);
 const unlocked = !!p?.mk?.rallyUnlocked;
 c.beginPath(); c.arc(rx, ry, unlocked ? 10 : 7, 0, TAU);
 c.fillStyle = unlocked ? '#55ff9f' : 'rgba(85,255,159,0.28)';
 c.fill();
 c.strokeStyle = '#8affbe'; c.lineWidth = 2; c.stroke();
 c.fillStyle = '#092416'; c.font = 'bold 12px Arial'; c.textAlign = 'center';
 c.fillText('С', rx, ry + 4);

 // Clones
 if (typeof clones !== 'undefined') {
  for (const cl of clones) {
   const cx = X(cl.z), cy = Y(cl.x);
   if (cl.dead || cl.hp <= 0) {
    c.strokeStyle = '#7a9bb0'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(cx - 4, cy - 4); c.lineTo(cx + 4, cy + 4); c.moveTo(cx + 4, cy - 4); c.lineTo(cx - 4, cy + 4); c.stroke();
   } else {
    c.save(); c.translate(cx, cy); c.rotate(PI * 0.5 + (cl.yaw || 0));
    c.fillStyle = '#3ae4ff'; c.strokeStyle = '#061a24'; c.lineWidth = 1.6;
    c.beginPath(); c.moveTo(0, -7); c.lineTo(5, 5); c.lineTo(0, 3); c.lineTo(-5, 5); c.closePath(); c.fill(); c.stroke();
    c.restore();
   }
  }
 }

 // Ethan arrow
 c.save();
 c.translate(X(p.z), Y(p.x)); c.rotate(PI * 0.5 + p.yaw);
 c.strokeStyle = '#08111a'; c.lineWidth = 3;
 c.beginPath(); c.moveTo(0, -13); c.lineTo(8, 9); c.lineTo(0, 5.5); c.lineTo(-8, 9); c.closePath(); c.stroke();
 c.fillStyle = 'white'; c.fill();
 c.restore();

 // Legend & compass
 c.fillStyle = '#d9e8ec'; c.font = 'bold 13px sans-serif';
 c.textAlign = 'left'; c.fillText('← Ю (СТАРТ)', 12, 20);
 c.textAlign = 'right'; c.fillText('С (ДОТ И ТОЧКА СБОРА) →', W - 12, 20);
 c.textAlign = 'left'; c.font = '12px sans-serif'; c.fillStyle = '#b9d4c4';
 c.fillText('К — Командиры  ·  ▲ — Пулемёты  ·  С — Точка сбора', 12, H - 10);
}

// Clear & rebuild static world for the requested mission
function clearMissionWorldGroup() {
 if (typeof BlackRainHitboxes !== 'undefined') BlackRainHitboxes.clearAll();
 if (typeof BlackRainDestructible !== 'undefined') BlackRainDestructible.clearAll();
 if (!missionWorldGroup) return;
 missionWorldGroup.traverse(o => {
  if (o.isMesh && o.geometry && o.geometry !== unit && o.geometry !== ball && o.geometry !== pipe && o.geometry !== stone && o.geometry !== quad && !(o.geometry.userData && o.geometry.userData.shared)) {
   o.geometry.dispose();
  }
 });
 missionWorldGroup.clear();
 staticBins.clear();
 solids[0].length = 0;
 solids[1].length = 0;
 places.length = 0;
 rooms.length = 0;
 edgeRooms.length = 0;
 shelterRooms.length = 0;
 doors.length = 0;
 lights.length = 0;
 if (typeof fires !== 'undefined') fires.length = 0;
 if (typeof spikes !== 'undefined') spikes.length = 0;
 if (typeof nests !== 'undefined') nests.length = 0;
 if (typeof cityMgMounts !== 'undefined') cityMgMounts.length = 0;
 if (typeof clearMountedMgRigs === 'function') clearMountedMgRigs();
 if (typeof stairs !== 'undefined') stairs.length = 0;
 if (typeof vents !== 'undefined') vents.length = 0;
 if (typeof sewerBreaches !== 'undefined') sewerBreaches.length = 0;
 if (typeof cellar !== 'undefined' && cellar) {
  cellar.traverse(o => {
   if (o.isMesh && o.geometry && o.geometry !== unit && o.geometry !== ball && o.geometry !== pipe && o.geometry !== stone && o.geometry !== quad) {
    o.geometry.dispose();
   }
  });
  cellar.clear();
 }
 if (typeof evacuation !== 'undefined' && evacuation) { detachObj(evacuation); evacuation = null; }
 mkGrassMat = null;
 mkGrassMesh = null;
 mkTerrainMesh = null;
 mkRallyGroup = null;
 mkRallySmoke = null;
 mkMistGroup = null;
 mkMistWisps.length = 0;
 resetMountainKingRuntime();
 if (typeof clearTestLab === 'function') clearTestLab();
 if (typeof clearNorwaySnowball === 'function') clearNorwaySnowball();
}

function buildMissionWorld(missionId) {
 if (!missionWorldGroup) {
  missionWorldGroup = new T.Group();
  city.add(missionWorldGroup);
 }
 clearMissionWorldGroup();
 currentMission = missionId;
 activeWorldId = missionId;
 window.worldRoot = missionWorldGroup;

 if (typeof applyCinemaMissionPreset === 'function') applyCinemaMissionPreset(missionId === 'test_lab' ? 'test_lab' : (missionId === 'norway_snowball' ? 'norway_snowball' : (missionId === 'mountain_king')));
 if (missionId === 'test_lab') {
  if (road) road.visible = false;
  if (cellar) cellar.visible = false;
  if (typeof buildTestLab === 'function') buildTestLab(missionWorldGroup);
  if (typeof BlackRainPerf !== 'undefined') BlackRainPerf.optimizeStaticWorld(missionWorldGroup, { cellSize: 36 });
 } else if (missionId === 'norway_snowball') {
  if (road) road.visible = false;
  if (cellar) cellar.visible = false;
  if (typeof buildNorwaySnowball === 'function') buildNorwaySnowball(missionWorldGroup);
 } else if (missionId === 'mountain_king') {
  if (road) road.visible = false;
  if (cellar) cellar.visible = false;
  buildMountainKing(missionWorldGroup);
  if (typeof BlackRainPerf !== 'undefined') BlackRainPerf.optimizeStaticWorld(missionWorldGroup, { cellSize: 48 });
 } else {
  if (road) road.visible = true;
  buildDistrict(missionWorldGroup);
  buildTunnels();
  if (typeof BlackRainPerf !== 'undefined') BlackRainPerf.optimizeStaticWorld(missionWorldGroup, { cellSize: 48 });
 }
}

function renderMissionModal() {
 const grid = $('missionCardsGrid');
 if (!grid) return;
 const footPlay = $('missionPlay');
 if (footPlay) {
  const m = getMissionDef(currentMission);
  footPlay.textContent = (hasMissionSave(currentMission) ? 'ПРОДОЛЖИТЬ · ' : 'ИГРАТЬ · ') + (m ? m.name : '');
 }
 grid.innerHTML = MISSIONS.map(m => {
  const active = m.id === currentMission;
  const hasSave = hasMissionSave(m.id);
  return '<article class="mmCard' + (active ? ' active' : '') + '" data-mission="' + m.id + '">' +
   '<div class="mmShotWrap">' +
    '<img src="' + (m.shot || '') + '" alt="' + m.name + '" loading="eager">' +
    '<div class="mmShotTop">' +
     '<span class="mmNumTag">' + m.num + ' · ' + m.sector + '</span>' +
     '<span class="mcBadge' + (hasSave ? ' saved' : '') + '">' + (active ? 'ВЫБРАНА' : (hasSave ? 'СОХРАНЕНИЕ' : 'НОВАЯ')) + '</span>' +
    '</div>' +
   '</div>' +
   '<div class="mmBody">' +
    '<h3 class="mmTitle">' + m.name + '</h3>' +
    '<div class="mmMeta">' + m.sub + ' &nbsp;·&nbsp; ' + m.weather + '</div>' +
    '<p class="mmDesc">' + m.desc + '</p>' +
    (m.id === 'norway_snowball' && typeof renderNorwayCloneSelectorHtml === 'function' ? renderNorwayCloneSelectorHtml() : '') +
    '<div class="mmActions">' +
     '<button type="button" class="primary" data-mm-play="' + m.id + '">' + (hasSave ? 'ПРОДОЛЖИТЬ' : 'ИГРАТЬ') + '</button>' +
     '<button type="button" class="' + (active ? 'selActive' : '') + '" data-mm-pick="' + m.id + '">' + (active ? 'ВЫБРАНО' : 'ВЫБРАТЬ') + '</button>' +
     (hasSave ? '<button type="button" data-mm-fresh="' + m.id + '">ЗАНОВО</button>' : '') +
    '</div>' +
   '</div>' +
  '</article>';
 }).join('');

 if (typeof wireNorwayCloneSelector === 'function') wireNorwayCloneSelector(grid, renderMissionModal);
 // v0.35: tapping anywhere on a mission card selects that mission (buttons keep their own actions)
 grid.querySelectorAll('.mmCard').forEach(card => {
  card.onclick = e => {
   if (e.target.closest('button, input, a, .nwSquadBox')) return;
   const id = card.dataset.mission;
   if (!id) return;
   selectMission(id);
   renderMissionModal();
  };
 });
 grid.querySelectorAll('[data-mm-pick]').forEach(btn => {
  btn.onclick = () => {
   selectMission(btn.dataset.mmPick);
   renderMissionModal();
  };
 });
 grid.querySelectorAll('[data-mm-play]').forEach(btn => {
  btn.onclick = () => {
   const id = btn.dataset.mmPlay;
   selectMission(id);
   closeMissionMenu();
   if (typeof started !== 'undefined' && started) {
    if (typeof hide === 'function' && $('panel')) hide($('panel'), true);
    switchMissionInGame(id, false);
   } else if (typeof play === 'function') {
    play();
   }
  };
 });
 grid.querySelectorAll('[data-mm-fresh]').forEach(btn => {
  btn.onclick = () => {
   const id = btn.dataset.mmFresh;
   clearMissionSave(id);
   selectMission(id);
   closeMissionMenu();
   if (typeof started !== 'undefined' && started) {
    if (typeof hide === 'function' && $('panel')) hide($('panel'), true);
    switchMissionInGame(id, true);
   } else if (typeof play === 'function') {
    play();
   }
  };
 });
}

function openMissionMenu() {
 const modal = $('missionModal');
 if (!modal) return;
 renderMissionModal();
 modal.hidden = false;
}

function closeMissionMenu() {
 const modal = $('missionModal');
 if (modal) modal.hidden = true;
}

function _wireMissionMenuButtons() {
 const openBtn = $('openMissionMenu');
 if (openBtn && !openBtn._wired) {
  openBtn._wired = true;
  openBtn.onclick = openMissionMenu;
 }
 const closeBtn = $('missionClose');
 if (closeBtn && !closeBtn._wired) {
  closeBtn._wired = true;
  closeBtn.onclick = closeMissionMenu;
 }
 const backBtn = $('missionBack');
 if (backBtn && !backBtn._wired) {
  backBtn._wired = true;
  backBtn.onclick = closeMissionMenu;
 }
 // v0.35: footer play button starts the currently selected mission and is always visible
 const playBtn = $('missionPlay');
 if (playBtn && !playBtn._wired) {
  playBtn._wired = true;
  playBtn.onclick = () => {
   const id = currentMission;
   selectMission(id);
   closeMissionMenu();
   if (typeof started !== 'undefined' && started) {
    if (typeof hide === 'function' && $('panel')) hide($('panel'), true);
    switchMissionInGame(id, false);
   } else if (typeof play === 'function') {
    play();
   }
  };
 }
}

function renderTitleMissionSelector() {
 _wireMissionMenuButtons();
 const badge = $('currentMissionBadge');
 if (badge) {
  const m = getMissionDef(currentMission);
  badge.textContent = m.num + ' · ' + m.name;
 }
 const modal = $('missionModal');
 if (modal && !modal.hidden) renderMissionModal();
 updateTitleHeaderForMission();
}

function updateTitleHeaderForMission() {
 const m = getMissionDef(currentMission);
 const hdr = document.querySelector('#title header');
 if (hdr) hdr.innerHTML = '<span class="mark"><i></i><i></i><i></i></span> ' + m.sector + ' <b></b> ' + m.sub;
 const wx = $('weather');
 if (wx) wx.innerHTML = '<i data-i="rain">' + icon('rain') + '</i> ' + m.weather;
 const tr = $('titleRain');
 if (tr) tr.style.opacity = (currentMission === 'mountain_king' || currentMission === 'test_lab' || currentMission === 'norway_snowball') ? '0' : '';
 const playBtn = $('play');
 if (playBtn) {
  const hasSave = hasMissionSave(currentMission) || (started && activeWorldId === currentMission);
  playBtn.firstChild.textContent = hasSave ? ('ПРОДОЛЖИТЬ · ' + m.name) : m.startBtn;
 }
}

function selectMission(id) {
 if (!MISSIONS.some(m => m.id === id)) return;
 currentMission = id;
 saveData = readMissionSave(id);
 renderTitleMissionSelector();
}

function switchMissionInGame(targetId, forceFresh = false) {
 if (!MISSIONS.some(m => m.id === targetId)) return;
 if (window._missionSwitchBusy) return;
 window._missionSwitchBusy = true;
 try {
  _switchMissionInGame(targetId, forceFresh);
 } catch (e) {
  console.error(e);
  loading = false;
  if (window.__reportRuntimeError) window.__reportRuntimeError(e?.message || String(e), 'mission');
 } finally {
  window._missionSwitchBusy = false;
  loading = false;
 }
}
function _switchMissionInGame(targetId, forceFresh = false) {
 // 1. Always save current mission state independently before switching (unless forceFresh on same mission)
 if (p && activeWorldId && !(forceFresh && activeWorldId === targetId)) {
  saveGame();
 }
 if (forceFresh) {
  clearMissionSave(targetId);
 }
 currentMission = targetId;
 saveData = forceFresh ? null : readMissionSave(targetId);

 // 2. Clear dynamic entities WITHOUT wiping any mission's localStorage
 if (typeof resetWorldEntitiesOnly === 'function') resetWorldEntitiesOnly();

 // 3. Rebuild static world if mission changed (or always for clean state)
 if (activeWorldId !== targetId) {
  buildMissionWorld(targetId);
 } else if (targetId === 'mountain_king') {
  resetMountainKingRuntime();
 }

 // 4. Start simulation for target mission (restoring its independent save if present)
 startSim(saveData);
 restoreTracks(saveData?.tracks);
 if (renderer && city && camera) {
  if (typeof BlackRainPerf !== 'undefined') BlackRainPerf.prewarmAllPools(city, camera, renderer);
  else { try { renderer.compile(city, camera); } catch (e) {} }
 }
 draw();
 ui();
 renderTitleMissionSelector();
 resume();
 if (!saveData) {
  if (targetId === 'norway_snowball') {
   say('Операция «Снежок» · Высадка в Норвегии · 5 точек подрыва и 3 модели исследований в бункере', 6);
  } else if (targetId === 'test_lab') {
   say('Тест-полигон · 6 комнат: Объекты, Эффекты, Спавн НПС, Краш-тест, РП и плен, Анимации', 5);
  } else if (targetId === 'mountain_king') {
   say('Штурм высоты 142 · Убейте всех командиров в ДОТе и выйдите к точке сбора', 6);
  } else {
   voice(0);
  }
 }
}

window.MISSIONS = MISSIONS;
window.terrainY = terrainY;
window.mkTerrainY = mkTerrainY;
window.isMountainKing = isMountainKing;
window.isTestLab = isTestLab;
window.isNorway = isNorway;
window.selectMission = selectMission;
window.openMissionMenu = openMissionMenu;
window.closeMissionMenu = closeMissionMenu;
window.switchMissionInGame = switchMissionInGame;
window.hasMissionSave = hasMissionSave;
window.readMissionSave = readMissionSave;
window.clearMissionSave = clearMissionSave;
window.missionSlot = missionSlot;
