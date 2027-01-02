'use strict';
// BlackRain v0.19 — Weak, Cautious, Cowardly Summonable Ethan Clones with Self-Healing:
// - Up to 30 ALIVE clones at once; dead corpses stay permanently and can be shot/wounded
// - Spawn in Left-Center L-shaped Alley (near Ethan start & evacuation)
// - Fragile (50 HP), cautious, cowardly: keep safe distance, hug cover, crouch/prone under fire,
//   panic/retreat from advancing enemies or grenades, and bandage/heal themselves when wounded
// - Known-enemy snapshot at spawn + street patrol across Sector 1 & Sector 2 when known enemies are cleared

const MAX_CLONES = 30;
let clones = [];
window.clones = clones;
let _cloneSpawnSeq = 0;
let _cloneRouteBudget = 0, _cloneTracerGeo = null, _cloneTracerMat = null, _cloneTracerPool = [];

let _streetPatrolNodes = null;
function _getStreetPatrolNodes() {
 if (_streetPatrolNodes) return _streetPatrolNodes;
 const xs = [-21, -12, 0, 12, 21];
 const zs = [-18, -10, 0, 10, 18];
 const pts = [];
 for (let x of xs) {
  for (let z of zs) {
   if (!collides(x, z, 0, 1.64, 0.42, 0)) pts.push({ x, z });
  }
 }
 if (!pts.length) pts.push({ x: 0, z: 18 }, { x: 0, z: -18 }, { x: -12, z: 0 }, { x: 12, z: 0 });
 _streetPatrolNodes = pts;
 return pts;
}

function _pickPatrolGoal(c) {
 const nodes = _getStreetPatrolNodes();
 let best = nodes[Math.floor(rand() * nodes.length)];
 for (let tries = 0; tries < 6; tries++) {
  const cand = nodes[Math.floor(rand() * nodes.length)];
  const d = hypot(cand.x - c.x, cand.z - c.z);
  if (d > 14 && d < 58) { best = cand; break; }
 }
 return { x: best.x + ran(-1.4, 1.4), z: best.z + ran(-1.4, 1.4) };
}

function countAliveClones() {
 let n = 0;
 for (let i = 0; i < clones.length; i++) {
  const c = clones[i];
  if (!c.dead && c.hp > 0) n++;
 }
 return n;
}

function updateCloneButton() {
 const btn = $('cloneBtn');
 if (!btn) return;
 const alive = countAliveClones();
 const dead = clones.length - alive;
 const deadTag = dead > 0 ? (' · ☠' + dead) : '';
 const isNw = typeof isNorway === 'function' && isNorway();
 const nwCd = (isNw && typeof getNorwayState === 'function') ? Math.ceil(getNorwayState().reinforceCooldown || 0) : 0;
 const label = isNw
  ? (nwCd > 0 ? ('✈ ПОДМОГА ' + nwCd + 'с · ' + alive + '/' + MAX_CLONES) : ('✈ ПОДМОГА ' + alive + '/' + MAX_CLONES + deadTag))
  : (alive >= MAX_CLONES ? ('КЛОНЫ ' + alive + '/' + MAX_CLONES + deadTag) : ('+ КЛОН ' + alive + '/' + MAX_CLONES + deadTag));
 if (btn.textContent !== label) btn.textContent = label;
 btn.disabled = alive >= MAX_CLONES;
 btn.classList.toggle('full', alive >= MAX_CLONES);
}

function clearClones() {
 for (let i = 0; i < clones.length; i++) {
  const c = clones[i];
  if (c.model?.root) detachObj(c.model.root);
 }
 clones.length = 0;
 _cloneSpawnSeq = 0;
 _streetPatrolNodes = null;
 updateCloneButton();
}
window.clearClones = clearClones;

function registerCloneAttacker(c, attacker) {
 if (!c || !c.isClone || c.dead || !attacker || attacker === p || attacker.isClone) return;
 if (attacker.uid && c.knownEnemies) c.knownEnemies.add(attacker.uid);
 c.fear = clamp((c.fear || 0) + 28, 0, 100);
 c.panic = clamp((c.panic || 0) + 32, 0, 100);
 c.cowerTimer = max(c.cowerTimer || 0, 1.8);
}
window.registerCloneAttacker = registerCloneAttacker;

function summonClone() {
 if (!p || !loaded) return null;
 if (typeof isNorway === 'function' && isNorway() && typeof norwayCallCloneAirdrop === 'function') {
  return norwayCallCloneAirdrop();
 }
 const aliveNow = countAliveClones();
 if (aliveNow >= MAX_CLONES) {
  updateCloneButton();
  return null;
 }
 const seq = _cloneSpawnSeq++;
 // Spawn near Southern Gates checkpoint in compact City
 let sx = clamp((p ? p.x : -2.2) + ran(-3.2, 3.2), -6.5, 6.5);
 let sz = clamp((p ? p.z : 19.5) + ran(-1.8, 1.8), 16.5, 22.0);
 if (collides(sx, sz, 0, 1.64, 0.30, 0)) { sx = -2.0 + ran(-2.5, 2.5); sz = 19.5 + ran(-1.2, 1.2); }

 const model = person(true, 'soldier', true);
 city.add(model.root);

 const knownEnemies = new Set();
 for (let i = 0; i < enemy.length; i++) {
  const e = enemy[i];
  if (!e.dead && e.hp > 0 && e.uid) knownEnemies.add(e.uid);
 }

 const flankSide = (seq % 2 ? 1 : -1);
 const flankRank = Math.floor(seq / 2) % 4;
 const c = {
  isClone: true,
  uid: p.nextUid++,
  seq,
  x: sx, y: 0, z: sz,
  vx: 0, vz: 0,
  yaw: 0.026, facing: 0.026, pitch: 0,
  under: 0, v: 0, step: 0, striding: 0,
  running: false, strafe: 0, forward: 1,
  // Fragile & cowardly: 50 max HP (weaker than armored soldiers), carries 3 bandages for self-healing
  hp: 190, maxHp: 190, stamina: 100,
  reactDelay: ran(0.15, 1.1), decisionClock: ran(0, 0.8), temper: rand(),
  bandages: 3, healing: 0, healCooldown: 0,
  cold: 8, stress: 25, fear: 4, panic: 0, pain: 0, wet: 15,
  dirt: 0, smeared: 0, blood: 0,
  bleed: 0, bleedMinor: 0, bleedSerious: 0,
  urine: 0, diarrhea: 0,
  injury: [0, 0, 0, 0, 0],
  loss: 0, holes: [],
  stance: 1, round: 1, reload: 0, trigger: 0,
  aim: false, hands: false, knife: false,
  swing: 0, duration: 0.72, contact: false, attack: 'stock',
  dodge: 0, dodgeDir: 0, flinch: 0, kick: 0,
  out: 0, press: 0, dead: false,
  cowerTimer: 0, stanceTimer: 0,
  mode: knownEnemies.size > 0 ? 'hunt' : 'patrol',
  knownEnemies,
  flankSide,
  flankOffset: flankSide * (3.5 + flankRank * 1.8),
  standoff: 6.0 + (seq % 4) * 1.2, // Aggressive: close in to effective rifle range
  path: [],
  replan: (seq % 6) * 0.08,
  targetUid: 0,
  losCache: false,
  losTimer: (seq % 5) * 0.05,
  scanTimer: ran(0.15, 0.5),
  patrolGoal: null,
  model
 };
 c.patrolGoal = _pickPatrolGoal(c);
 model.root.position.set(sx, 0, sz);
 clones.push(c);
 updateCloneButton();
 return c;
}
window.summonClone = summonClone;

function killClone(c) {
 if (c.dead) return;
 c.hp = 0;
 c.dead = true;
 c.healing = 0;
 c.press = 0;
 c.targetUid = 0;
 c.mode = 'dead';
 c.aim = false;
 c.running = false;
 c.striding = 0;
 c.path = [];
 c.out = 1;
 startRag(c, c.model);
 sound('hit2', 0.42, c);
 updateCloneButton();
}
window.killClone = killClone;

function _cloneEnsureMag(c) {
 if (!c) return;
 c.weaponType = 'delisle';
 if (c.rBlend == null || !Number.isFinite(c.rBlend)) c.rBlend = 0;
 if (c.rStage == null) c.rStage = 0;
 if (c.rProg == null) c.rProg = 0;
 if (c.boltCycle == null) c.boltCycle = 0;
 if (c.magMax == null) c.magMax = 7;
 if (c.mag == null) c.mag = 7;
}

function _cloneShoot(c, target) {
 _cloneEnsureMag(c);
 if (c.rActive || c.mag <= 0 || c.trigger > 0 || c.flinch > 0.12 || c.healing > 0) return;
 if (c._acqReadyAt && typeof now !== 'undefined' && now < c._acqReadyAt) return;
 const gun = c.model.gun;
 if (!gun) return;
 // Keep the rendered rig at the simulated position (far/hidden rigs are not animated every frame).
 c.model.root.position.set(c.x, c.y || 0, c.z);
 c.model.root.updateMatrixWorld(true);
 // v0.22 hotfix: Ethan's rifle (used by clones) has no muzzle socket — use the barrel tip, like the player shot.
 let A = gun.userData?.muzzle ? gun.userData.muzzle.getWorldPosition(V()) : gun.localToWorld(V(0, .039, -.855));
 if (hypot(A.x - c.x, A.z - c.z) > 2.2 || A.y < (c.y || 0) + 0.3) {
  const fy = c.facing ?? c.yaw ?? 0;
  A = V(c.x + sin(fy) * 0.55, (c.y || 0) + (c.stance === 2 ? 0.5 : c.stance === 1 ? 1.0 : 1.35), c.z - cos(fy) * 0.55);
 }
 // Human accuracy: center mass by default, occasional head, spread grows with range, movement, stance and fear.
 const stanceK = target.stance === 2 ? 0.48 : target.stance === 1 ? 0.78 : 1;
 const dAim = Math.hypot(target.x - c.x, target.z - c.z);
 const headTry = rand() < 0.07;
 const aimH = (headTry ? 1.56 : 1.16) * stanceK;
 const B = V(target.x, (target.y || 0) + aimH, target.z);
 let sigma = 0.016 + dAim * 0.0032;
 if ((c.striding || 0) > 0.15 || c.running) sigma *= 1.65;
 if ((target.striding || 0) > 0.2) sigma *= 1.25;
 if (c.stance === 1) sigma *= 0.82;
 if (c.stance === 2) sigma *= 0.68;
 sigma *= 1 + (c.fear || 0) / 160 + (c.panic || 0) / 120;
 c._aimClimb = (c._aimClimb || 0) * 0.75;
 const climb = c._aimClimb;
 c._aimClimb += 0.012;
 const gauss = () => (rand() + rand() + rand() - 1.5) / 1.5;
 const sideX = -(target.z - c.z) / Math.max(0.001, dAim);
 const sideZ = (target.x - c.x) / Math.max(0.001, dAim);
 const lat = gauss() * sigma * Math.max(4, dAim);
 const vert = gauss() * sigma * Math.max(4, dAim) * 0.85 + climb;
 B.x += sideX * lat;
 B.z += sideZ * lat;
 B.y += vert;
 const dir = delta(B, A).normalize();
 const end = A.clone().addScaledVector(dir, 58);
 ordnance(patrolAmmo('22-bullet'), c, A, end, 0, 640);
 {
  const tl = end.clone().sub(A), len = tl.length();
  if (!_cloneTracerMat) _cloneTracerMat = new T.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: .85, blending: T.AdditiveBlending, depthWrite: false });
  const tm = _cloneTracerPool.pop() || new T.Mesh(_cloneTracerGeo || (_cloneTracerGeo = new T.CylinderGeometry(.018, .018, 1, 5, 1, true)), _cloneTracerMat);
  tm.visible = true;
  tm.position.copy(A).addScaledVector(tl, .5);
  tm.quaternion.setFromUnitVectors(V(0, 1, 0), tl.normalize());
  tm.scale.set(1, len, 1);
  city.add(tm);
  effects.push({ mesh: tm, t: .07, fade: true, tracer: true });
 }
 spark(A, null);
 if (typeof spawnCasing === 'function') spawnCasing(A, dir, 0);
 if (dist(c, p) < 28) sound('22', clamp(0.42 - dist(c, p) * 0.011, 0.1, 0.42), c, ran(0.95, 1.05));
 c.mag = Math.max(0, (c.mag == null ? 7 : c.mag) - 1);
 c.round = c.mag > 0 ? 1 : 0;
 c.boltCycle = 1;
 if (c.mag <= 0 && typeof WW2Weapons !== 'undefined') WW2Weapons.startNpcReload(c, false);
 c.trigger = 0.3;
 c.kick = 1.0;
}

function _smoothTurn(cur, target, rate) {
 const diff = turn(target - cur);
 return turn(cur + diff * min(1, dt * rate));
}

function _applyCloneSeparation(c, moveX, moveZ) {
 let sepX = 0, sepZ = 0;
 for (let j = 0; j < clones.length; j++) {
  const o = clones[j];
  if (o === c || o.dead || o.hp <= 0) continue;
  const dx = c.x - o.x, dz = c.z - o.z;
  const d2 = dx * dx + dz * dz;
  if (d2 > 0.0001 && d2 < 4.4) {
   const d = sqrt(d2);
   const push = (2.1 - d) / 2.1;
   sepX += (dx / d) * push * 1.45;
   sepZ += (dz / d) * push * 1.45;
  }
 }
 return [moveX + sepX, moveZ + sepZ];
}

function _findNearestThreat(c) {
 let nearE = null, nearD = 1e9;
 for (let i = 0; i < enemy.length; i++) {
  const e = enemy[i];
  if (e.dead || e.hp <= 0) continue;
  const d = dist(c, e);
  if (d < nearD) { nearD = d; nearE = e; }
 }
 return { e: nearE, d: nearD };
}

function tickClones() {
 if (!clones.length) return;
 // v0.22 hotfix: hidden/far enemy rigs are not animated, so their meshes can stay at a stale spot and clone bullets pass through.
 for (let i = 0; i < enemy.length; i++) {
  const e = enemy[i], r = e.model && e.model.root;
  if (!r || e.dead || e.hp <= 0) continue;
  if (hypot(r.position.x - e.x, r.position.z - e.z) > 0.8) { r.position.set(e.x, e.y || 0, e.z); r.updateMatrixWorld(true); }
 }

 const living = [];
 const livingByUid = new Map();
 for (let i = 0; i < enemy.length; i++) {
  const e = enemy[i];
  if (!e.dead && e.hp > 0) {
   if (!e.uid) e.uid = p.nextUid++;
   living.push(e);
   livingByUid.set(e.uid, e);
  }
 }

 const assignCounts = new Map();
 for (let i = 0; i < clones.length; i++) {
  const c = clones[i];
  if (c.dead || c.hp <= 0) continue;
  if (c.knownEnemies) {
   for (const uid of c.knownEnemies) {
    if (!livingByUid.has(uid)) c.knownEnemies.delete(uid);
   }
  }
  if (c.targetUid && (!livingByUid.has(c.targetUid) || (c.knownEnemies && !c.knownEnemies.has(c.targetUid)))) {
   c.targetUid = 0;
  }
 }

 for (let i = 0; i < clones.length; i++) {
  const c = clones[i];
  if (c.dead || c.hp <= 0) continue;
  if (!c.knownEnemies) c.knownEnemies = new Set();
  c.scanTimer = (c.scanTimer || 0) - dt;
  if (c.knownEnemies.size === 0 || c.scanTimer <= 0) {
   c.scanTimer = ran(0.9, 1.8);
   for (let ei = 0; ei < living.length; ei++) {
    const e = living[ei];
    const ed = dist(c, e);
    if (ed < 95 || c.knownEnemies.size < 3 || e.alert > 0.2 || (ed < 46 && safe(c, e, 1.2))) {
     c.knownEnemies.add(e.uid);
    }
   }
  }
  if (c.knownEnemies.size === 0) {
   c.targetUid = 0;
   c.mode = 'patrol';
   continue;
  }
  c.mode = 'hunt';
  let minCount = 1e9;
  for (const uid of c.knownEnemies) {
   const cnt = assignCounts.get(uid) || 0;
   if (cnt < minCount) minCount = cnt;
  }
  let best = null, bestScore = 1e9;
  for (const uid of c.knownEnemies) {
   const cnt = assignCounts.get(uid) || 0;
   if (cnt !== minCount) continue;
   const e = livingByUid.get(uid);
   const d = dist(c, e);
   const score = d - (uid === c.targetUid ? 2.2 : 0);
   if (score < bestScore) { bestScore = score; best = e; }
  }
  if (best) {
   c.targetUid = best.uid;
   assignCounts.set(best.uid, (assignCounts.get(best.uid) || 0) + 1);
  } else {
   c.targetUid = 0;
   c.mode = 'patrol';
  }
 }

 _cloneRouteBudget = 4;

 for (let i = 0; i < clones.length; i++) {
  const c = clones[i];
  if (c.norwayParachute) continue;
  if (c.dead || c.hp <= 0) {
   if (!c.dead) killClone(c);
   if (typeof dirtTick === 'function') dirtTick(c);
   continue;
  }
  if (typeof dirtTick === 'function') dirtTick(c);

  c.flinch = max(0, c.flinch - dt);
  c.kick = max(0, c.kick - dt * 4.6);
  c.trigger = max(0, c.trigger - dt);
  c.swing = max(0, c.swing - dt);
  c.cowerTimer = max(0, (c.cowerTimer || 0) - dt);
  c.healCooldown = max(0, (c.healCooldown || 0) - dt);
  c.fear = clamp((c.fear || 0) - dt * 3.5, 0, 100);
  c.panic = clamp((c.panic || 0) - dt * 5.0, 0, 100);
  _cloneEnsureMag(c);
  if (typeof WW2Weapons !== 'undefined') WW2Weapons.tickNpcReload(c, dt);
  c.round = (!c.rActive && (c.mag == null || c.mag > 0)) ? 1 : 0;
  if (!c.rActive && c.mag <= 0 && typeof WW2Weapons !== 'undefined') WW2Weapons.startNpcReload(c, false);

  syncBleed(c);
  if (c.bleed > 0 && c.healing <= 0) {
   const drain = c.bleedMinor * 0.55 + c.bleedSerious * 1.15;
   c.hp = max(0, c.hp - drain * dt);
   if (c.hp <= 0) { killClone(c); continue; }
  }
  c.stamina = clamp(c.stamina + dt * (c.running ? -10 : 18), 0, 100);
  if (goneLegs(c)) c.stance = 2;

  // Check incoming grenades! Cowardly clones immediately panic & bolt away from grenades!
  let grenadeThreat = null;
  for (let gi = 0; gi < hazards.length; gi++) {
   const g = hazards[gi];
   if (dist(c, g.B) < 11.5 || dist(c, g.m.position) < 11.5) {
    grenadeThreat = g.B;
    c.panic = 100;
    c.fear = 100;
    break;
   }
  }

  const nearThreat = _findNearestThreat(c);
  const best = c.targetUid ? livingByUid.get(c.targetUid) : null;
  const activeThreat = (nearThreat.e && nearThreat.d < 12) ? nearThreat.e : best;
  const threatDist = activeThreat ? dist(c, activeThreat) : 999;

  // === SELF-HEALING / BANDAGING ===
  // When wounded (HP < 78% or bleeding) and carrying bandages, scramble to safety or crouch/prone and bandage!
  const needsHeal = (c.hp < c.maxHp * 0.4 || c.bleedSerious > 0) && c.bandages > 0 && c.healCooldown <= 0;
  if (c.healing > 0) {
   c.healing -= dt;
   c.press = 1;
   c.aim = false;
   c.running = false;
   c.striding = 0;
   c.stance = goneLegs(c) ? 2 : ((c.temper || 0) > 0.55 && threatDist < 10 ? 2 : 1); // Crouch or go prone while bandaging!
   if (grenadeThreat) {
    // Abort bandaging to flee a grenade
    c.healing = 0;
    c.press = 0;
   } else if (c.healing <= 0) {
    // Bandage finished! Stop bleeding and restore HP
    c.healing = 0;
    c.press = 0;
    c.bandages--;
    {
     const target = typeof pickWorstWound === 'function' ? pickWorstWound(c, true) : null;
     if (target) { target.bandaged = true; target.pressed = false; }
     if (typeof recomputeBleedFromWounds === 'function') recomputeBleedFromWounds(c);
     else { c.bleed = 0; c.bleedMinor = 0; c.bleedSerious = 0; }
    }
    if (typeof pickHealAnimProfile === 'function' && typeof attachBodyBandage === 'function' && c.model) { const pk = pickHealAnimProfile(c); attachBodyBandage(c, c.model, pk.zone.id, pk.severe); }
    c.hp = min(c.maxHp, c.hp + 26);
    c.injury = c.injury.map(v => max(0, v - 0.35));
    c.healCooldown = 3.5;
   } else {
    continue;
   }
  } else {
   c.press = 0;
  }

  // Start self-bandaging if wounded & either out of immediate point-blank range or taking cover
  if (needsHeal && !grenadeThreat && (threatDist > 14 || !c.losCache)) {
   c.healing = 2.4;
   c.press = 1;
   if (typeof startHealAnim === 'function' && c.model) startHealAnim(c, c.model);
   c.mode = 'heal';
   c.stance = goneLegs(c) ? 2 : 1;
   c.striding = 0;
   c.vx = 0; c.vz = 0;
   continue;
  }

  let moveX = 0, moveZ = 0, wantRun = false;
  c.aim = false;

  if (grenadeThreat) {
   // Flee straight away from incoming grenade!
   c.mode = 'flee';
   c.stance = goneLegs(c) ? 2 : 0;
   const away = atan2(c.x - grenadeThreat.x, -(c.z - grenadeThreat.z));
   moveX = sin(away); moveZ = -cos(away);
   wantRun = true;
  } else if (c.x < -5.2 && c.z > 57.6) {
   // Deep in the bent leg of the L-alley: walk east along the bent leg to the corner first
   c.mode = 'hunt';
   c.stance = goneLegs(c) ? 2 : 0;
   const ex = -1.5, ez = 64.0;
   const ed = max(0.1, hypot(ex - c.x, ez - c.z));
   moveX = (ex - c.x) / ed; moveZ = (ez - c.z) / ed;
   wantRun = true;
  } else if (c.z > 46.5 && abs(c.x) > 1.8) {
   // Exit Left-Center L-shaped Alley smoothly toward main street before flanking!
   c.mode = 'hunt';
   c.stance = goneLegs(c) ? 2 : 0;
   const ex = 0, ez = 44.0;
   const ed = max(0.1, hypot(ex - c.x, ez - c.z));
   moveX = (ex - c.x) / ed; moveZ = (ez - c.z) / ed;
   wantRun = true;
  } else if (activeThreat && (threatDist < 1.6 || (c.hp < c.maxHp * 0.08 && c.bleed > 0))) {
   // Only point-blank or nearly dead clones fall back: enemies are too close or clone is hurt/panicking — fall back & crouch/prone!
   c.mode = 'flee';
   const away = atan2(c.x - activeThreat.x, -(c.z - activeThreat.z));
   // Add lateral juke so they scatter away in cover instead of running in a straight line
   const juke = away + c.flankSide * 0.45;
   moveX = sin(juke); moveZ = -cos(juke);
   wantRun = threatDist < 11.5;
   c.stance = goneLegs(c) ? 2 : (wantRun ? 0 : (c.hp < 26 ? 2 : 1));
   // If cornered or wounded at medium range, drop prone to hide
   if (c.cowerTimer > 0.6 && threatDist > 9.5 && !wantRun && (c.temper || 0) > 0.72) {
    moveX = 0; moveZ = 0;
    c.stance = 2;
   }
  } else if (best) {
   const d = dist(c, best);
   const angToEnemy = atan2(best.x - c.x, -(best.z - c.z));

   c.losTimer -= dt;
   if (c.losTimer <= 0) {
    c.losTimer = d < 20 ? 0.20 : 0.40;
    c.losCache = d < 60 && safe(c, best, 1.15);
   }
   const hasLos = c.losCache;

   if (hasLos && d <= 56 && c.flinch <= 0.15) {
    // Aggressive: stand and shoot whenever an enemy is in sight
    c.aim = !c.rActive;
    if (c.targetUid && c._acqUid !== c.targetUid) {
     c._acqUid = c.targetUid;
     c._acqReadyAt = (typeof now !== 'undefined' ? now : 0) + ran(0.35, 0.9);
    }
    if (c.rActive) {
     c.stance = goneLegs(c) ? 2 : 1;
     c.aim = false;
    } else if ((c.magMax || 1) > 1 && c.mag > 0 && c.mag <= 2 && !c.losCache && typeof WW2Weapons !== 'undefined') {
     WW2Weapons.startNpcReload(c, true);
    }
    c.fear = min(c.fear || 0, 25); c.panic = min(c.panic || 0, 20);
    c.decisionClock = (c.decisionClock || 0) - dt;
    if (c.decisionClock <= 0) {
     c.decisionClock = 0.45 + (c.reactDelay || 0.4) + rand() * 0.9;
     c._stanceChoice = goneLegs(c) ? 2 : 0;
    }
    c.stance = c._stanceChoice ?? (goneLegs(c) ? 2 : 1);
    c.yaw = _smoothTurn(c.yaw, angToEnemy, 7.5);
    c.facing = c.yaw;
    if (d < c.standoff) {
     // Back off cautiously while strafing
     const back = angToEnemy + PI + c.flankSide * 0.55;
     moveX = sin(back) * 0.72; moveZ = -cos(back) * 0.72;
    } else if (d > c.standoff + 6) {
     // Creep forward cautiously while crouched
     const creep = angToEnemy + c.flankSide * 0.42;
     moveX = sin(creep) * 0.55; moveZ = -cos(creep) * 0.55;
    } else {
     // Nervous lateral weave (never stand completely still!)
     const strafeA = angToEnemy + c.flankSide * (PI * 0.5);
     moveX = sin(strafeA) * 0.42 * sin(now * 1.4 + c.seq);
     moveZ = -cos(strafeA) * 0.42 * sin(now * 1.4 + c.seq);
    }
    if (abs(turn(angToEnemy - c.yaw)) < 0.32 && !c.rActive && c.mag > 0) {
     _cloneShoot(c, best);
    }
   } else {
    // Cautiously navigate toward flanking standoff position
    c.stance = goneLegs(c) ? 2 : 0;
    c.replan -= dt;
    if (!Array.isArray(c.path)) c.path = [];
    if ((c.replan <= 0 || !c.path.length) && _cloneRouteBudget > 0) {
     _cloneRouteBudget--;
     c.replan = ran(1.1, 1.9);
     const perpX = -(best.z - c.z) / max(1, d);
     const perpZ = (best.x - c.x) / max(1, d);
     const gx = clamp(best.x + perpX * c.flankOffset * 1.35 - (best.x - c.x) / max(1, d) * c.standoff * 0.5, -34, 34);
     const gz = clamp(best.z + perpZ * c.flankOffset * 1.35 - (best.z - c.z) / max(1, d) * c.standoff * 0.5, -182, 54);
     c.path = route(c, { x: gx, z: gz }) || [];
    }
    if (c.path.length) {
     const wp = c.path[0];
     const wd = hypot(wp.x - c.x, wp.z - c.z);
     if (wd < 0.95) c.path.shift();
     else { moveX = (wp.x - c.x) / wd; moveZ = (wp.z - c.z) / wd; }
    } else {
     moveX = (best.x - c.x) / max(0.1, d);
     moveZ = (best.z - c.z) / max(0.1, d);
    }
    wantRun = d > 26 && c.stamina > 30;
   }
  } else {
   // Street patrol mode when all known enemies are eliminated
   c.mode = 'patrol';
   c.stance = goneLegs(c) ? 2 : 0; // Upright street patrol, rifle ready
   c.scanTimer -= dt;
   if (!c.patrolGoal || hypot(c.patrolGoal.x - c.x, c.patrolGoal.z - c.z) < 2.2) {
    c.patrolGoal = _pickPatrolGoal(c);
    c.path = [];
   }
   c.replan -= dt;
   if ((c.replan <= 0 || !c.path.length) && _cloneRouteBudget > 0) {
    _cloneRouteBudget--;
    c.replan = ran(1.4, 2.4);
    c.path = route(c, c.patrolGoal);
   }
   if (c.path.length) {
    const wp = c.path[0];
    const wd = hypot(wp.x - c.x, wp.z - c.z);
    if (wd < 0.95) c.path.shift();
    else { moveX = (wp.x - c.x) / wd; moveZ = (wp.z - c.z) / wd; }
   } else if (c.patrolGoal) {
    const gd = hypot(c.patrolGoal.x - c.x, c.patrolGoal.z - c.z);
    if (gd > 0.2) { moveX = (c.patrolGoal.x - c.x) / gd; moveZ = (c.patrolGoal.z - c.z) / gd; }
   }
  }

  [moveX, moveZ] = _applyCloneSeparation(c, moveX, moveZ);
  const mag = hypot(moveX, moveZ);
  c.running = wantRun && mag > 0.2 && c.stance === 0 && !goneLegs(c);

  if (mag > 0.05 && c.flinch <= 0.2) {
   const nx = moveX / mag, nz = moveZ / mag;
   const baseSpd = c.stance === 2 ? 0.92 : c.stance === 1 ? 1.65 : (c.running ? 3.55 : 2.15);
   const spd = baseSpd * (1 - 0.35 * (c.injury[4] || 0));
   const ox = c.x, oz = c.z;
   move(c, nx * spd * dt, nz * spd * dt, [1.64, 1.23, 0.65][c.stance || 0]);
   const moved = hypot(c.x - ox, c.z - oz);
   c.vx = (c.x - ox) / max(dt, 0.001);
   c.vz = (c.z - oz) / max(dt, 0.001);
   c.striding = clamp(moved / max(0.001, spd * dt));
   c.step += moved * 4.5;
   if (!c.aim) {
    const moveYaw = atan2(nx, -nz);
    c.yaw = _smoothTurn(c.yaw, moveYaw, 7.5);
    c.facing = c.yaw;
   }
   if (moved < spd * dt * 0.14) {
    c.path = [];
    c.replan = 0;
   }
  } else {
   c.vx = 0; c.vz = 0;
   c.striding = 0;
  }
 }
}
window.tickClones = tickClones;

function saveClonesState() {
 return clones.map(c => ({
  uid: c.uid, seq: c.seq,
  x: +c.x.toFixed(2), y: +(c.y || 0).toFixed(2), z: +c.z.toFixed(2),
  yaw: +(c.yaw || 0).toFixed(3), stance: c.stance || 0,
  hp: +(c.hp || 0).toFixed(1), maxHp: c.maxHp || 190,
  dead: !!c.dead, out: c.out ? 1 : 0,
  bandages: c.bandages ?? 3,
  fear: +(c.fear || 0).toFixed(1), panic: +(c.panic || 0).toFixed(1),
  urine: c.urine || 0, diarrhea: c.diarrhea || 0,
  mudLevel: +(c.mudLevel || 0).toFixed(2),
  blood: +(c.blood || 0).toFixed(2),
  bloodMl: c.bloodMl != null ? Math.round(c.bloodMl) : 4800,
  bleed: +(c.bleed || 0).toFixed(2), bleedMinor: +(c.bleedMinor || 0).toFixed(2), bleedSerious: +(c.bleedSerious || 0).toFixed(2),
  injury: c.injury || [0,0,0,0,0],
  loss: c.loss || 0,
  bandagedZones: c.bandagedZones || [],
  holes: (c.holes || []).slice(0, 14).map(h => ({
   x: +(h.x||0).toFixed(3), y: +(h.y||0).toFixed(3), z: +(h.z||0).toFixed(3),
   r: +(h.r||0.035).toFixed(3), bone: h.bone ?? 2,
   deep: !!h.deep, open: !!h.open, evisc: h.evisc || null,
   headHit: !!h.headHit, face: h.face || null, faceN: h.faceN || null,
   boneLocal: h.boneLocal || null, boneLocalN: h.boneLocalN || null,
   edge: h.edge || null, clotted: !!h.clotted, bandaged: !!h.bandaged
  })),
  pose: (c.dead || c.hp <= 0) && c.model ? savePose(c.model) : null
 }));
}

function restoreClonesState(savedList) {
 if (!Array.isArray(savedList) || !savedList.length) return;
 clearClones();
 for (const sc of savedList) {
  const model = person(true, 'soldier', true);
  city.add(model.root);
  const seq = sc.seq ?? _cloneSpawnSeq++;
  if (seq >= _cloneSpawnSeq) _cloneSpawnSeq = seq + 1;
  const knownEnemies = new Set();
  for (let i = 0; i < enemy.length; i++) {
   const e = enemy[i];
   if (!e.dead && e.hp > 0) { if (!e.uid) e.uid = p.nextUid++; knownEnemies.add(e.uid); }
  }
  const flankSide = (seq % 2 ? 1 : -1);
  const flankRank = Math.floor(seq / 2) % 4;
  const c = {
   isClone: true,
   uid: sc.uid || p.nextUid++,
   seq,
   x: sc.x, y: sc.y || 0, z: sc.z,
   vx: 0, vz: 0,
   yaw: sc.yaw || 0, facing: sc.yaw || 0, pitch: 0,
   under: 0, v: 0, step: 0, striding: 0,
   running: false, strafe: 0, forward: 1,
   hp: (sc.maxHp || 92) < 190 ? (sc.hp || 0) * 190 / (sc.maxHp || 92) : sc.hp, maxHp: 190, stamina: 100,
   bandages: sc.bandages ?? 3, healing: 0, healCooldown: 0,
   cold: 8, stress: 25, fear: sc.fear || 0, panic: sc.panic || 0, pain: 0, wet: 15,
   dirt: sc.mudLevel || 0, mudLevel: sc.mudLevel || 0, smeared: 0, blood: sc.blood || 0,
   bloodMl: sc.bloodMl ?? 4800, bloodMaxMl: 4800,
   bleed: sc.bleed || 0, bleedMinor: sc.bleedMinor || 0, bleedSerious: sc.bleedSerious || 0,
   urine: sc.urine || 0, diarrhea: sc.diarrhea || 0,
   injury: sc.injury || [0,0,0,0,0],
   loss: sc.loss || 0, bandagedZones: sc.bandagedZones || [], holes: sc.holes || [],
   stance: sc.stance ?? 1, round: 1, reload: 0, trigger: 0,
   aim: false, hands: false, knife: false,
   swing: 0, duration: 0.72, contact: false, attack: 'stock',
   dodge: 0, dodgeDir: 0, flinch: 0, kick: 0,
   out: sc.out || 0, press: 0, dead: !!sc.dead,
   cowerTimer: 0, stanceTimer: 0,
   mode: sc.dead ? 'dead' : 'hunt',
   knownEnemies,
   flankSide, flankOffset: flankSide * (3.5 + flankRank * 1.8),
   standoff: 11.0 + (seq % 5) * 1.8,
   path: [], replan: 0, targetUid: 0,
   losCache: false, losTimer: 0, scanTimer: 0.2,
   patrolGoal: _pickPatrolGoal({ x: sc.x, z: sc.z }),
   model
  };
  model.root.position.set(c.x, c.y, c.z);
  if (c.mudLevel > 0.06 && typeof applyNpcMudTier === 'function') {
   applyNpcMudTier(c, model, typeof npcMudTierFor === 'function' ? npcMudTierFor(c.mudLevel) : 1);
  }
  if (c.loss) applyLoss(model, c.loss);
  if (c.holes?.length && typeof refreshDamage === 'function') refreshDamage(c, model);
  if (c.bandagedZones?.length && typeof restoreBodyBandages === 'function') restoreBodyBandages(c, model);
  if ((c.urine > 0 || c.diarrhea > 0) && typeof updateFluidOverlays === 'function') updateFluidOverlays(c, model);
  if (c.dead || c.hp <= 0) {
   c.dead = true; c.hp = 0; c.out = 1;
   startRag(c, model);
   if (sc.pose) loadPose(model, sc.pose, 0);
  }
  clones.push(c);
 }
 updateCloneButton();
}
window.saveClonesState = saveClonesState;
window.restoreClonesState = restoreClonesState;
