'use strict';
// BlackRain v0.36 — Free-Play Map Selection, Per-Map Saves, Commander Accents & City Artillery

const MISSIONS = [
 {
  id: 'city',
  num: '01',
  name: 'ГОРОД',
  sector: 'СЕКТОР 07',
  sub: 'СВОБОДНАЯ ИГРА · СЕВЕРНЫЙ РАЙОН',
  weather: '−2 °C  /  ЛИВЕНЬ',
  shot: 'mission_city.jpg',
  desc: 'Компактный ночной район под проливным дождём: главная улица, жилые дома, коллектор, блокпосты и южные ворота. По кварталу бродит патрульный отряд (1–4 бойца), а в разных зданиях каждый раз занимают позиции пулемётчик и снайпер, контролирующие всю улицу.',
  startBtn: 'ВОЙТИ В ГОРОД'
 },
 {
  id: 'test_lab',
  num: '02',
  name: 'ТЕСТ-ПОЛИГОН',
  sector: 'ЛАБОРАТОРИЯ 00',
  sub: 'БЕЛЫЙ ПОЛИГОН · 6 КОМНАТ',
  weather: '+20 °C  /  СТУДИЯ',
  shot: 'mission_test_lab.jpg',
  desc: 'Светлый студийный полигон с 6 интерактивными комнатами: объекты карт «Город» и «Норвегия» в масштабе солдата с фигурными хитбоксами и разрушаемостью, эффекты, спавн НПС (включая снайпера, пулемётчика и патрульный отряд), краш-тест урона, РП и плен, проверка анимаций.',
  startBtn: 'ВОЙТИ НА ПОЛИГОН'
 },
 {
  id: 'norway_snowball',
  num: '03',
  name: 'НОРВЕГИЯ',
  sector: 'ЛОФОТЕНЫ',
  sub: 'СВОБОДНАЯ ИГРА · СНЕЖНЫЙ ЛЕС',
  weather: '−14 °C  /  НОЧЬ · СНЕГОПАД',
  shot: 'mission_norway.jpg',
  desc: 'Арктическая лунная ночь и компактный заснеженный лес: глубокий деформируемый снег и снегопад, десант на парашютах с клонами, домик в лесу, сбитый «Спитфайр» с костром, застрявший грузовик, укреплённая база с пулемётной вышкой и зениткой Flak 38, а также 2-этажный подземный бункер.',
  startBtn: 'НАЧАТЬ ВЫСАДКУ'
 }
];

let currentMission = 'city';
let activeWorldId = null;
let missionWorldGroup = null;

function normalizeMissionId(id) {
 if (!id || id === 'mountain_king') return 'city';
 return MISSIONS.some(m => m.id === id) ? id : 'city';
}

function isTestLab() {
 return currentMission === 'test_lab';
}

function isNorway() {
 return currentMission === 'norway_snowball';
}

function getMissionDef(id = currentMission) {
 const norm = normalizeMissionId(id);
 return MISSIONS.find(m => m.id === norm) || MISSIONS[0];
}

// Per-map localStorage slots (completely independent per map)
function missionSlot(id = currentMission) {
 return 'blackrain01_' + normalizeMissionId(id);
}

function readMissionSave(id = currentMission) {
 try {
  const norm = normalizeMissionId(id);
  let raw = localStorage.getItem(missionSlot(norm));
  if (!raw && norm === 'city') raw = localStorage.getItem('blackrain01');
  if (!raw) return null;
  const d = JSON.parse(raw);
  if (!d || !d.p || d.p.finished) return null;
  if (d.p.mission === 'mountain_king') d.p.mission = 'city';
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
  const norm = normalizeMissionId(id);
  localStorage.removeItem(missionSlot(norm));
  if (norm === 'city') localStorage.removeItem('blackrain01');
 } catch (e) {}
}

// Clean up any legacy mountain_king save key silently
try { localStorage.removeItem('blackrain01_mountain_king'); } catch (e) {}

function terrainY(x, z) {
 if (currentMission === 'norway_snowball' && typeof norwayTerrainY === 'function') return norwayTerrainY(x, z);
 return 0;
}

// Shared commander uniform accents (Norway & Test Lab)
function attachCommanderAccents(model) {
 if (!model || !model.r) return;
 if (model.r[4]) {
  const cap = group(model.r[4], 0, 0.145, 0);
  rod(cap, 0x1d2220, 0, 0.03, 0, 0.125, 0.075);
  rod(cap, 0x9e1e1e, 0, -0.005, 0, 0.118, 0.022);
  cube(cap, 0x101214, 0, -0.015, -0.115, 0.17, 0.016, 0.09, 0.25);
  cube(cap, 0xf2c94c, 0, 0.035, -0.12, 0.036, 0.036, 0.015);
  combine(cap);
  model._cmdCap = cap;
 }
 if (model.r[8]) {
  const band = group(model.r[8], 0, -0.07, 0);
  rod(band, 0xb82020, 0, 0, 0, 0.068, 0.095);
  combine(band);
  model._cmdBand = band;
 }
 if (model.r[2]) {
  const ep = group(model.r[2], 0, 0.21, 0);
  cube(ep, 0xd8ad38, -0.17, 0, 0, 0.09, 0.025, 0.055);
  cube(ep, 0xd8ad38, 0.17, 0, 0, 0.09, 0.025, 0.055);
  combine(ep);
  model._cmdEp = ep;
 }
}

// Atmospheric City Artillery (pooled shells & craters)
const cityArtillery = {
 timer: 5.5,
 shells: [],
 craters: [],
 craterIdx: 0,
 warn: 0,
 count: 0
};
const _artShellPool = [];
const _artRingPool = [];
const ART_MAX_CRATERS = 8;
let _artCraterTex = null;

function artCraterTexture() {
 if (_artCraterTex) return _artCraterTex;
 _artCraterTex = canvasTex(128, 128, (c, w, h) => {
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
 return _artCraterTex;
}

function spawnArtilleryShell(tx, tz, yOverride = null) {
 const ty = yOverride !== null ? yOverride : levelAt(tx, tz, 0, 0);
 let streak = _artShellPool.pop();
 if (!streak) {
  const geo = new T.CylinderGeometry(0.05, 0.14, 3.2, 6);
  const mat = new T.MeshBasicMaterial({ color: 0xffc67a, transparent: true, opacity: 0.9 });
  streak = new T.Mesh(geo, mat);
  city.add(streak);
 }
 streak.visible = true;
 streak.position.set(tx - 4.5, ty + 38, tz - 3.5);
 streak.rotation.set(0.12, 0, -0.14);

 let ring = _artRingPool.pop();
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

 const d = dist(p, { x: tx, z: tz });
 if (d < 65) {
  if (window._cinemaAudio) window._cinemaAudio.playArtilleryWhistle(1.25, { x: tx, y: ty, z: tz }, p, p.yaw);
  else {
   fx(920, 0.65, clamp(0.18 * (1 - d / 58), 0.03, 0.18), true);
   fx(540, 0.55, clamp(0.16 * (1 - d / 58), 0.03, 0.16), true, 0.45);
  }
 }

 cityArtillery.shells.push({ tx, ty, tz, t: 1.35, dur: 1.35, streak, ring });
}

function addArtilleryCrater(tx, ty, tz) {
 const idx = cityArtillery.craterIdx % ART_MAX_CRATERS;
 cityArtillery.craterIdx++;
 let c = cityArtillery.craters[idx];
 if (!c) {
  c = decal(missionWorldGroup || city, tx, ty + 0.05, tz, 4.4, 4.4, 0xffffff, 0.88, artCraterTexture());
  c.castShadow = false; c.receiveShadow = false;
  cityArtillery.craters[idx] = c;
 } else {
  c.position.set(tx, ty + 0.05, tz);
  c.rotation.z = rand() * TAU;
  c.visible = true;
 }
}

function detonateArtillery(s) {
 const pos = V(s.tx, s.ty + 0.15, s.tz);
 const d = dist(p, pos);
 cityArtillery.count++;
 if (window._cinemaVFX) window._cinemaVFX.spawnArtilleryBlast(pos, 7.5);
 if (typeof fragments === 'function') fragments(pos);
 if (typeof spark === 'function') spark(pos, null, true);
 if (window._cinemaAudio) window._cinemaAudio.playExplosion(1.0, pos, p, p.yaw);
 sound('blast', clamp(15 / (d + 2), 0.16, 1.25), pos, 0.52, 0, true);
 fx(68, 1.5, clamp(0.55 * (1 - d / 60), 0.08, 0.55), true);

 if (d < 32 && !p.out) {
  const shake = clamp(1 - d / 32, 0, 1);
  p.kick = max(p.kick || 0, shake * 0.95);
  p.flinch = max(p.flinch || 0, shake * 0.42);
  p.stress = clamp((p.stress || 0) + shake * 8, 0, 100);
 }
 if (typeof shockWave === 'function') shockWave(pos);
 if (typeof BlackRainDestructible !== 'undefined') BlackRainDestructible.blast(pos, 8.5, 240, 0);
 addArtilleryCrater(s.tx, s.ty, s.tz);
}

function resetCityArtillery() {
 cityArtillery.timer = 6.5;
 cityArtillery.warn = 0;
 for (const s of cityArtillery.shells) {
  if (s.streak) { s.streak.visible = false; _artShellPool.push(s.streak); }
  if (s.ring) { s.ring.visible = false; _artRingPool.push(s.ring); }
 }
 cityArtillery.shells.length = 0;
 for (const c of cityArtillery.craters) {
  if (c) c.visible = false;
 }
}
window.resetCityArtillery = resetCityArtillery;

// v0.36: Atmospheric artillery bombardment across the trimmed City map
function tickCityArtillery() {
 if (!playing || !p || typeof prefs === 'undefined' || prefs.artillery !== true) return;
 cityArtillery.timer -= dt;
 cityArtillery.warn = max(0, cityArtillery.warn - dt);

 if (cityArtillery.timer <= 0) {
  cityArtillery.timer = ran(5.5, 8.8);
  let tx = 0, tz = 0, ty = 0, ok = false;
  for (let tries = 0; tries < 14; tries++) {
   tx = ran(-22, 22);
   tz = ran(-22, 22);
   if (p && hypot(tx - p.x, tz - p.z) < 8.5 && rand() < 0.72) continue;
   if (p && p.time < 7.0 && hypot(tx - p.x, tz - p.z) < 16.0) continue;
   if (typeof insideRoom === 'function' && insideRoom(tx, tz)) continue;
   ty = levelAt(tx, tz, 0, 0);
   ok = true;
   break;
  }
  if (ok) spawnArtilleryShell(tx, tz, ty);
 }

 let nearestWarn = Infinity;
 for (let i = cityArtillery.shells.length - 1; i >= 0; i--) {
  const s = cityArtillery.shells[i];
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
   if (s.streak) { s.streak.visible = false; _artShellPool.push(s.streak); }
   if (s.ring) { s.ring.visible = false; _artRingPool.push(s.ring); }
   cityArtillery.shells.splice(i, 1);
   detonateArtillery(s);
  }
 }
 if (nearestWarn < 12 && !p.under) cityArtillery.warn = 0.65;
}
window.tickCityArtillery = tickCityArtillery;

function clearMissionWorldGroup() {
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
 if (typeof BlackRainHitboxes !== 'undefined' && BlackRainHitboxes.clearAll) BlackRainHitboxes.clearAll();
 if (typeof BlackRainDestructible !== 'undefined' && BlackRainDestructible.clearAll) BlackRainDestructible.clearAll();
 places.length = 0;
 rooms.length = 0;
 edgeRooms.length = 0;
 shelterRooms.length = 0;
 doors.length = 0;
 lights.length = 0;
 if (typeof fires !== 'undefined') fires.length = 0;
 if (typeof spikes !== 'undefined') spikes.length = 0;
 if (typeof nests !== 'undefined') nests.length = 0;
 if (typeof cityVantageSpots !== 'undefined') cityVantageSpots.length = 0;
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
 resetCityArtillery();
 if (typeof clearTestLab === 'function') clearTestLab();
 if (typeof clearNorwaySnowball === 'function') clearNorwaySnowball();
}

function buildMissionWorld(missionId) {
 missionId = normalizeMissionId(missionId);
 if (!missionWorldGroup) {
  missionWorldGroup = new T.Group();
  city.add(missionWorldGroup);
 }
 clearMissionWorldGroup();
 if (typeof BlackRainCullLOD !== 'undefined') BlackRainCullLOD.clearAll();
 currentMission = missionId;
 activeWorldId = missionId;
 window.worldRoot = missionWorldGroup;

 if (typeof applyCinemaMissionPreset === 'function') applyCinemaMissionPreset(missionId === 'test_lab' ? 'test_lab' : (missionId === 'norway_snowball' ? 'norway_snowball' : 'city'));
 if (missionId === 'test_lab') {
  if (road) road.visible = false;
  if (cellar) cellar.visible = false;
  if (typeof buildTestLab === 'function') buildTestLab(missionWorldGroup);
  if (typeof BlackRainPerf !== 'undefined') BlackRainPerf.optimizeStaticWorld(missionWorldGroup, { cellSize: 22, zoneClassifier: typeof BlackRainCullLOD !== 'undefined' ? BlackRainCullLOD.classifyLabZone : null });
  if (typeof BlackRainCullLOD !== 'undefined') BlackRainCullLOD.rebuildOccludersFromSolids();
 } else if (missionId === 'norway_snowball') {
  if (road) road.visible = false;
  if (cellar) cellar.visible = false;
  if (typeof buildNorwaySnowball === 'function') buildNorwaySnowball(missionWorldGroup);
 } else {
  if (road) road.visible = true;
  buildDistrict(missionWorldGroup);
  buildTunnels();
  if (typeof BlackRainPerf !== 'undefined') BlackRainPerf.optimizeStaticWorld(missionWorldGroup, { cellSize: 24 });
  if (typeof BlackRainCullLOD !== 'undefined') BlackRainCullLOD.rebuildOccludersFromSolids();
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
     '<span class="mcBadge' + (hasSave ? ' saved' : '') + '">' + (active ? 'ВЫБРАНА' : (hasSave ? 'СОХРАНЕНИЕ' : 'СВОБОДНАЯ')) + '</span>' +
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
 const playBtn = $('missionPlay');
 if (playBtn && !playBtn._wired) {
  playBtn._wired = true;
  playBtn.onclick = () => {
   const id = normalizeMissionId(currentMission);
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
 if (tr) tr.style.opacity = (currentMission === 'test_lab' || currentMission === 'norway_snowball') ? '0' : '';
 const playBtn = $('play');
 if (playBtn) {
  const hasSave = hasMissionSave(currentMission) || (started && activeWorldId === currentMission);
  playBtn.firstChild.textContent = hasSave ? ('ПРОДОЛЖИТЬ · ' + m.name) : m.startBtn;
 }
}

function selectMission(id) {
 currentMission = normalizeMissionId(id);
 saveData = readMissionSave(currentMission);
 renderTitleMissionSelector();
}

function switchMissionInGame(targetId, forceFresh = false) {
 targetId = normalizeMissionId(targetId);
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
 targetId = normalizeMissionId(targetId);
 if (p && activeWorldId && !(forceFresh && activeWorldId === targetId)) {
  saveGame();
 }
 if (forceFresh) {
  clearMissionSave(targetId);
 }
 currentMission = targetId;
 saveData = forceFresh ? null : readMissionSave(targetId);

 if (typeof resetWorldEntitiesOnly === 'function') resetWorldEntitiesOnly();

 if (activeWorldId !== targetId) {
  buildMissionWorld(targetId);
 }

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
   say('Норвегия · Свободная игра · Десант в заснеженном лесу', 5);
  } else if (targetId === 'test_lab') {
   say('Тест-полигон · 6 комнат: Объекты, Эффекты, Спавн НПС, Краш-тест, РП и плен, Анимации', 5);
  } else {
   voice(0);
  }
 }
}

window.MISSIONS = MISSIONS;
window.normalizeMissionId = normalizeMissionId;
window.terrainY = terrainY;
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
