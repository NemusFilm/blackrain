'use strict';
// BlackRain v0.16 — Optimized Summonable Ethan Clones:
// - Up to 30 ALIVE clones at once; dead corpses stay permanently (re-summonable as slots free up)
// - Mortal, no healing / no HP regen / no auto-clotting bleeding
// - Skirmish formation ("врассыпную") with distributed target assignment
// - Known-enemy snapshot at spawn + street patrol when known enemies are cleared

const MAX_CLONES = 30;
let clones = [];
window.clones = clones;
let _cloneSpawnSeq = 0;
let _cloneRouteBudget = 0;

// Precomputed street patrol waypoints (lazily validated against collides)
let _streetPatrolNodes = null;
function _getStreetPatrolNodes() {
 if (_streetPatrolNodes) return _streetPatrolNodes;
 const xs = [-21, -12, 0, 12, 21];
 const zs = [-34, -22, -10, 4, 18, 32];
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
  if (d > 14 && d < 52) { best = cand; break; }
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
 const label = alive >= MAX_CLONES
  ? ('КЛОНЫ ' + alive + '/' + MAX_CLONES + deadTag)
  : ('+ КЛОН ' + alive + '/' + MAX_CLONES + deadTag);
 if (btn.textContent !== label) btn.textContent = label;
 btn.disabled = alive >= MAX_CLONES;
 btn.classList.toggle('full', alive >= MAX_CLONES);
}

function clearClones() {
 for (let i = 0; i < clones.length; i++) {
  const c = clones[i];
  if (c.model?.root) c.model.root.removeFromParent();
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
}
window.registerCloneAttacker = registerCloneAttacker;

function summonClone() {
 if (!p || !loaded) return null;
 const aliveNow = countAliveClones();
 if (aliveNow >= MAX_CLONES) {
  say('Лимит живых клонов достигнут · 30 / 30', 1.8);
  updateCloneButton();
  return null;
 }
 const seq = _cloneSpawnSeq++;
 // Spawn near level start (0, 0, 38.1) fanned out laterally so clones don't stack
 const baseX = 0, baseZ = 38.1;
 const side = (seq % 2 ? 1 : -1);
 const band = Math.floor(seq / 2) % 5;
 let sx = baseX + side * (0.9 + band * 1.15);
 let sz = baseZ - Math.floor(seq / 10) * 1.1 + ran(-0.45, 0.45);
 if (collides(sx, sz, 0, 1.64, 0.30, 0)) {
  sx = baseX + ran(-1.8, 1.8);
  sz = baseZ + ran(-1.2, 0.6);
  if (collides(sx, sz, 0, 1.64, 0.27, 0)) { sx = baseX; sz = baseZ; }
 }

 const model = person(true, 'soldier', true);
 city.add(model.root);

 // Snapshot ONLY currently living enemies at spawn time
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
  // Exact same core stats as Ethan (mortal, no regen, monotonic _minHp)
  hp: 100, _minHp: 100, stamina: 100,
  cold: 8, stress: 10, fear: 0, panic: 0, pain: 0, wet: 15,
  dirt: 0, smeared: 0, blood: 0,
  bleed: 0, bleedMinor: 0, bleedSerious: 0,
  urine: 0, diarrhea: 0,
  injury: [0, 0, 0, 0, 0],
  loss: 0, holes: [],
  stance: 0, round: 1, reload: 0, trigger: 0,
  aim: false, hands: false, knife: false,
  swing: 0, duration: 0.72, contact: false, attack: 'stock',
  dodge: 0, dodgeDir: 0, flinch: 0, kick: 0,
  out: 0, press: 0, dead: false,
  // Tactical skirmish & patrol AI state
  mode: knownEnemies.size > 0 ? 'hunt' : 'patrol',
  knownEnemies,
  flankSide,
  flankOffset: flankSide * (2.8 + flankRank * 1.55),
  standoff: 8.5 + (seq % 5) * 2.1,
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
 say('Призван клон Итана (' + (aliveNow + 1) + '/' + MAX_CLONES + ')', 1.5);
 return c;
}
window.summonClone = summonClone;

function killClone(c) {
 if (c.dead) return;
 c.hp = 0;
 c._minHp = 0;
 c.dead = true;
 c.targetUid = 0;
 c.mode = 'dead';
 c.aim = false;
 c.running = false;
 c.striding = 0;
 c.swing = 0;
 c.reload = 0;
 startRag(c, c.model);
 updateCloneButton();
}
window.killClone = killClone;

function _cloneShoot(c, target) {
 const d = dist(c, target);
 c.model.root.updateMatrixWorld(true);
 const gun = c.model.gun;
 const start = gun.localToWorld(V(0, 0.039, -0.855));
 // Full-body aim distribution (head/face, chest, abdomen, pelvis/groin/buttocks, arms, legs)
 const rAim = rand();
 const aimBone = rAim < 0.16 ? 4 : rAim < 0.40 ? 2 : rAim < 0.54 ? 1 : rAim < 0.68 ? 0 : rAim < 0.78 ? pick([8, 9, 14, 15]) : pick([5, 6, 7, 11, 12, 13]);
 const aimNode = target.model.r[aimBone];
 const B = aimNode.getWorldPosition(V());
 const spread = 0.016 + c.injury[3] * 0.012 + (c.striding > 0.2 ? 0.018 : 0);
 B.x += ran(-spread * d, spread * d);
 B.y += ran(-spread * d * 0.65, spread * d * 0.65);
 B.z += ran(-spread * d, spread * d);
 const dir = delta(B, start).normalize();
 const dest = start.clone().addScaledVector(dir, 84);

 ordnance(placeAmmo(city, 'bullet', 1.72), c, start, dest, 0, 306);
 const flash = sprite(city, start.x, start.y, start.z, 0.54, 0xffcb82);
 effects.push({ mesh: flash, t: 0.069, fade: true });

 // Eject persistent brass casing from clone's rifle
 const caseModel = placeAmmo(city, 'case', 1.65);
 city.add(caseModel);
 caseModel.position.copy(gun.localToWorld(V(0.025, 0.055, -0.18)));
 caseModel.quaternion.copy(gun.getWorldQuaternion(new T.Quaternion()));
 const vel = V(ran(1.3, 2.3), ran(1.0, 2.0), 0.2).applyQuaternion(caseModel.quaternion);
 looseCases.push({ model: caseModel, velocity: vel, u: 0, spin: V(22, ran(-18, 18), ran(-22, 22)), age: 0, bounces: 0, resting: false });
 if (looseCases.length > 256) looseCases.shift().model.removeFromParent();

 c.round = 0;
 c.reload = 1.08;
 c.trigger = 0.36;
 c.kick = 1;
 const camDist = dist(c, p);
 if (camDist < 42) sound('22', clamp(3.8 / max(1, camDist), 0.08, 0.62), c, ran(0.96, 1.04), 0, true);
 // Alert nearby enemies to clone's shot
 for (let i = 0; i < enemy.length; i++) {
  const e = enemy[i];
  if (e.hp > 0 && !e.dead && hypot(e.x - c.x, e.z - c.z) < 28) {
   contact(e, { x: c.x, z: c.z, y: c.y }, 7, false);
  }
 }
}

function _cloneMelee(c, target) {
 c.attack = 'stock';
 c.duration = 0.78;
 c.swing = c.duration;
 c.contact = false;
 c.aim = false;
 c.stamina = max(0, c.stamina - 18);
 c._meleeTarget = target;
}

function _smoothTurn(cur, target, rate) {
 return turn(cur + turn(target - cur) * min(1, dt * rate));
}

// Compute a spread-out skirmish approach point offset laterally from the direct line to target
function _skirmishGoal(c, target) {
 const dx = target.x - c.x, dz = target.z - c.z;
 const d = hypot(dx, dz);
 if (d < 4.5) return target;
 // Unit perpendicular vector
 const px = -dz / d, pz = dx / d;
 const lat = c.flankOffset * clamp((d - 4.0) / 14.0, 0.35, 1.0);
 const gx = target.x + px * lat;
 const gz = target.z + pz * lat;
 if (!collides(gx, gz, 0, 1.64, 0.38, 0)) return { x: gx, z: gz };
 const gx2 = target.x - px * lat * 0.7;
 const gz2 = target.z - pz * lat * 0.7;
 if (!collides(gx2, gz2, 0, 1.64, 0.38, 0)) return { x: gx2, z: gz2 };
 return target;
}

function tickClones() {
 if (!clones.length) return;
 // Collect living enemies once per tick into both array & uid lookup
 const living = [];
 const livingByUid = new Map();
 for (let i = 0; i < enemy.length; i++) {
  const e = enemy[i];
  if (!e.dead && e.hp > 0) {
   living.push(e);
   if (e.uid) livingByUid.set(e.uid, e);
  }
 }

 // Distributed target assignment pass (only considers each clone's knownEnemies)
 const assignCounts = new Map();
 for (let i = 0; i < clones.length; i++) {
  const c = clones[i];
  if (c.dead || c.hp <= 0) continue;
  // Prune dead enemies from knownEnemies
  if (c.knownEnemies) {
   for (const uid of c.knownEnemies) {
    if (!livingByUid.has(uid)) c.knownEnemies.delete(uid);
   }
  }
  if (c.targetUid && (!livingByUid.has(c.targetUid) || (c.knownEnemies && !c.knownEnemies.has(c.targetUid)))) {
   c.targetUid = 0;
  }
 }

 // Assign targets greedily: every clone first grabs an UNASSIGNED known enemy;
 // only when ALL known enemies have >= 1 clone do extra clones double/triple up evenly.
 for (let i = 0; i < clones.length; i++) {
  const c = clones[i];
  if (c.dead || c.hp <= 0) continue;
  if (!c.knownEnemies || c.knownEnemies.size === 0) {
   c.targetUid = 0;
   c.mode = 'patrol';
   continue;
  }
  c.mode = 'hunt';
  // Find minimum assignment count among this clone's known living enemies
  let minCount = 1e9;
  for (const uid of c.knownEnemies) {
   const cnt = assignCounts.get(uid) || 0;
   if (cnt < minCount) minCount = cnt;
  }
  // Pick the nearest enemy tied at minCount (slight preference for current target if also at minCount)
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

 // Cap expensive A* route() calls to 4 clones per tick so 30 clones never stutter
 _cloneRouteBudget = 4;

 for (let i = 0; i < clones.length; i++) {
  const c = clones[i];
  if (c.dead || c.hp <= 0) {
   if (!c.dead) killClone(c);
   continue;
  }

  // Strict no-heal / monotonic HP (clones are mortal and never regenerate or auto-clot)
  c._minHp = min(c._minHp ?? 100, c.hp);
  c.hp = c._minHp;

  c.flinch = max(0, c.flinch - dt);
  c.kick = max(0, c.kick - dt * 4.6);
  c.trigger = max(0, c.trigger - dt);
  c.swing = max(0, c.swing - dt);
  if (c.reload > 0) {
   c.reload = max(0, c.reload - dt);
   if (c.reload <= 0) c.round = 1;
  }
  syncBleed(c);
  if (c.bleed > 0) {
   // Bleeding NEVER auto-clots on clones
   const drain = c.bleedMinor * 0.65 + c.bleedSerious * 1.35;
   c.hp = max(0, c.hp - drain * dt);
   c._minHp = min(c._minHp, c.hp);
   c.hp = c._minHp;
   if (c.hp <= 0) { killClone(c); continue; }
  }
  c.stamina = clamp(c.stamina + dt * (c.running ? -10 : 18), 0, 100);
  if (goneLegs(c)) c.stance = 2;

  // Execute melee hit mid-swing
  if (c.swing > 0 && !c.contact && c.swing <= c.duration * 0.48) {
   c.contact = true;
   const t = c._meleeTarget;
   if (t && !t.dead && t.hp > 0 && dist(c, t) < 2.25) {
    hit(t, 1, 28, true, false, null, c);
    move(t, sin(c.yaw) * 0.3, -cos(c.yaw) * 0.3, 1.78);
   }
  }

  const best = c.targetUid ? livingByUid.get(c.targetUid) : null;
  let moveX = 0, moveZ = 0, wantRun = false;
  c.aim = false;

  if (best) {
   const d = dist(c, best);
   const angToEnemy = atan2(best.x - c.x, -(best.z - c.z));

   // Throttled line-of-sight check
   c.losTimer -= dt;
   if (c.losTimer <= 0) {
    c.losTimer = d < 20 ? 0.18 : 0.36;
    c.losCache = d < 46 && safe(c, best, 1.32);
   }
   const hasLos = c.losCache;

   if (hasLos && d <= 2.05 && abs(c.y - best.y) < 1.3 && c.swing <= 0 && c.flinch <= 0.1) {
    c.yaw = _smoothTurn(c.yaw, angToEnemy, 10);
    c.facing = c.yaw;
    _cloneMelee(c, best);
   } else if (hasLos && d <= 28 && c.flinch <= 0.15) {
    c.aim = !c.reload;
    c.yaw = _smoothTurn(c.yaw, angToEnemy, 7.5);
    c.facing = c.yaw;
    const angErr = abs(turn(angToEnemy - c.yaw));
    if (c.round > 0 && c.trigger <= 0 && c.reload <= 0 && angErr < 0.18 && c.swing <= 0) {
     _cloneShoot(c, best);
    }
    // Fan out laterally while closing to preferred standoff distance
    if (d > c.standoff) {
     const fwdX = sin(angToEnemy), fwdZ = -cos(angToEnemy);
     const latX = cos(angToEnemy) * c.flankSide * 0.38;
     const latZ = sin(angToEnemy) * c.flankSide * 0.38;
     moveX = fwdX + latX;
     moveZ = fwdZ + latZ;
     wantRun = d > 18 && c.reload > 0;
    } else if (d < 5.0) {
     moveX = cos(angToEnemy) * c.flankSide * 0.65;
     moveZ = sin(angToEnemy) * c.flankSide * 0.65;
    }
   } else {
    // Advance via spread skirmish route toward target
    c.replan -= dt;
    if ((c.replan <= 0 || !c.path.length) && _cloneRouteBudget > 0) {
     _cloneRouteBudget--;
     c.replan = d < 12 ? ran(0.45, 0.72) : ran(0.75, 1.35);
     const goal = _skirmishGoal(c, best);
     c.path = route(c, goal);
    }
    const wp = c.path[0] || _skirmishGoal(c, best);
    const wdx = wp.x - c.x, wdz = wp.z - c.z, wd = hypot(wdx, wdz);
    if (c.path.length && wd < 0.85) c.path.shift();
    if (wd > 0.15) {
     moveX = wdx / wd;
     moveZ = wdz / wd;
     c.yaw = _smoothTurn(c.yaw, atan2(moveX, -moveZ), 6.5);
     c.facing = c.yaw;
     wantRun = d > 9.5 && c.stamina > 18 && !goneLegs(c);
    }
   }
  } else {
   // Street patrol mode: known enemies are cleared — patrol streets just like enemy patrols
   c.mode = 'patrol';
   // Passive close-range local visual contact ONLY (does NOT globally rush new waves)
   c.scanTimer -= dt;
   if (c.scanTimer <= 0 && living.length) {
    c.scanTimer = ran(0.4, 0.65);
    for (let j = 0; j < living.length; j++) {
     const e = living[j];
     const d = hypot(e.x - c.x, e.z - c.z);
     if (d < 15.5) {
      const ang = atan2(e.x - c.x, -(e.z - c.z));
      if (abs(turn(ang - c.yaw)) < 1.15 && safe(c, e, 1.32)) {
       if (e.uid) c.knownEnemies.add(e.uid);
       break;
      }
     }
    }
   }

   if (!c.patrolGoal) c.patrolGoal = _pickPatrolGoal(c);
   const gd = hypot(c.patrolGoal.x - c.x, c.patrolGoal.z - c.z);
   if (gd < 2.3) {
    c.patrolGoal = _pickPatrolGoal(c);
    c.path = [];
   }
   c.replan -= dt;
   if ((c.replan <= 0 || !c.path.length) && _cloneRouteBudget > 0) {
    _cloneRouteBudget--;
    c.replan = ran(1.2, 2.0);
    c.path = route(c, c.patrolGoal);
   }
   const wp = c.path[0] || c.patrolGoal;
   const wdx = wp.x - c.x, wdz = wp.z - c.z, wd = hypot(wdx, wdz);
   if (c.path.length && wd < 0.85) c.path.shift();
   if (wd > 0.15) {
    moveX = wdx / wd;
    moveZ = wdz / wd;
    c.yaw = _smoothTurn(c.yaw, atan2(moveX, -moveZ), 4.8);
    c.facing = c.yaw;
    wantRun = false; // calm street patrol pace
   }
  }

  // Strong boids-style ally separation ("врассыпную") so clones never bunch up or walk гуськом
  let sepX = 0, sepZ = 0;
  for (let j = 0; j < clones.length; j++) {
   if (j === i) continue;
   const o = clones[j];
   if (o.dead) continue;
   const sdx = c.x - o.x, sdz = c.z - o.z;
   if (abs(sdx) > 2.5 || abs(sdz) > 2.5) continue;
   const sd = hypot(sdx, sdz);
   if (sd > 0.001 && sd < 2.45) {
    const push = (2.45 - sd) / 2.45;
    sepX += (sdx / sd) * push * 1.15;
    sepZ += (sdz / sd) * push * 1.15;
   }
  }
  const pdx = c.x - p.x, pdz = c.z - p.z, pd = hypot(pdx, pdz);
  if (pd > 0.001 && pd < 1.55) {
   const push = (1.55 - pd) / 1.55;
   sepX += (pdx / pd) * push * 0.85;
   sepZ += (pdz / pd) * push * 0.85;
  }

  const rawX = moveX + sepX, rawZ = moveZ + sepZ;
  const rawLen = hypot(rawX, rawZ);
  if (rawLen > 0.08 && c.swing <= 0) {
   const nx = rawX / max(1, rawLen), nz = rawZ / max(1, rawLen);
   const speed = mudDrag(c) * [wantRun ? 3.91 : 2.38, 1.48, 0.82][c.stance] * (1 - c.injury[4] * 0.49) * (c.aim ? 0.62 : 1);
   const mx = nx * speed * dt, mz = nz * speed * dt;
   const oldX = c.x, oldZ = c.z;
   move(c, mx, mz, [1.64, 1.23, 0.65][c.stance]);
   const moved = hypot(c.x - oldX, c.z - oldZ);
   c.running = wantRun && moved > 0.001;
   c.striding = clamp(moved / max(0.001, speed * dt));
   c.step += dt * speed * 4.5 * c.striding;
   c.forward = 1; c.strafe = 0;
  } else {
   c.running = false;
   c.striding = 0;
  }

  dirtTick(c);
  advanceGait(c, c.model, dt);
 }
}
