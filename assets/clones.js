'use strict';
// BlackRain v0.15 — Summonable Ethan Clones (up to 30, spawning at start, autonomous hunter AI).

const MAX_CLONES = 30;
let clones = [];
window.clones = clones;

function updateCloneButton() {
 const btn = $('cloneBtn');
 if (!btn) return;
 const total = clones.length;
 const alive = clones.filter(c => !c.dead && c.hp > 0).length;
 const label = total >= MAX_CLONES
  ? ('КЛОНЫ ' + alive + '/' + MAX_CLONES)
  : ('+ КЛОН ' + total + '/' + MAX_CLONES);
 if (btn.textContent !== label) btn.textContent = label;
 btn.disabled = total >= MAX_CLONES;
 btn.classList.toggle('full', total >= MAX_CLONES);
}

function summonClone() {
 if (!p || !loaded) return null;
 if (clones.length >= MAX_CLONES) {
  say('Лимит клонов достигнут · 30 / 30', 1.8);
  updateCloneButton();
  return null;
 }
 const idx = clones.length;
 // Spawn at level start coordinates (0, 0, 38.1) with slight non-overlapping ring jitter
 const baseX = 0, baseZ = 38.1;
 let sx = baseX, sz = baseZ;
 if (idx > 0) {
  const ring = Math.floor((idx - 1) / 8);
  const ang = idx * 2.39996;
  const rad = 0.62 + ring * 0.42;
  const tx = baseX + cos(ang) * rad;
  const tz = baseZ + sin(ang) * rad;
  if (!collides(tx, tz, 0, 1.64, 0.27, 0)) { sx = tx; sz = tz; }
 }
 const model = person(true);
 city.add(model.root);
 const c = {
  isClone: true,
  uid: p.nextUid++,
  x: sx, y: 0, z: sz,
  vx: 0, vz: 0,
  yaw: 0.026, facing: 0.026, pitch: 0,
  under: 0, v: 0, step: 0, striding: 0,
  running: false, strafe: 0, forward: 1,
  // Exact same core stats as Ethan
  hp: 100, stamina: 100,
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
  // Hunter AI state
  path: [], replan: (idx % 6) * 0.14, targetUid: 0,
  losCache: false, losTimer: (idx % 5) * 0.06,
  patrolGoal: { x: ran(-3.2, 3.2), z: ran(-24, 18) },
  model
 };
 model.root.position.set(sx, 0, sz);
 clones.push(c);
 updateCloneButton();
 say('Призван клон Итана (' + clones.length + '/' + MAX_CLONES + ')', 1.7);
 return c;
}
window.summonClone = summonClone;

function killClone(c) {
 if (c.dead) return;
 c.hp = 0;
 c.dead = true;
 c.aim = false;
 c.running = false;
 c.striding = 0;
 c.swing = 0;
 c.reload = 0;
 startRag(c, c.model);
 updateCloneButton();
}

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
 for (let e of enemy) {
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

function tickClones() {
 if (!clones.length) return;
 // Collect living enemies once per tick
 const living = [];
 for (let i = 0; i < enemy.length; i++) {
  const e = enemy[i];
  if (!e.dead && e.hp > 0) living.push(e);
 }

 for (let i = 0; i < clones.length; i++) {
  const c = clones[i];
  if (c.dead || c.hp <= 0) {
   if (!c.dead) killClone(c);
   continue;
  }

  // Timers & bleeding (exact same rules as Ethan)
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
   const drain = c.bleedMinor * 0.65 + c.bleedSerious * 1.35;
   c.hp = max(0, c.hp - drain * dt);
   if (c.bleedMinor > 0) {
    c.bleedMinor = max(0, c.bleedMinor - dt * 0.048);
    syncBleed(c);
   }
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

  // Pick nearest living enemy (with slight preference for current target to prevent jitter)
  let best = null, bestScore = 1e9;
  for (let j = 0; j < living.length; j++) {
   const e = living[j];
   const d = dist(c, e);
   const score = d - (e.uid === c.targetUid ? 2.5 : 0);
   if (score < bestScore) { bestScore = score; best = e; }
  }
  c.targetUid = best ? best.uid : 0;

  let moveX = 0, moveZ = 0, wantRun = false;
  c.aim = false;

  if (best) {
   const d = dist(c, best);
   const angToEnemy = atan2(best.x - c.x, -(best.z - c.z));

   // Throttled line-of-sight check
   c.losTimer -= dt;
   if (c.losTimer <= 0) {
    c.losTimer = d < 22 ? 0.14 : 0.32;
    c.losCache = d < 46 && safe(c, best, 1.32);
   }
   const hasLos = c.losCache;

   if (hasLos && d <= 2.05 && abs(c.y - best.y) < 1.3 && c.swing <= 0 && c.flinch <= 0.1) {
    // Close-quarters melee
    c.yaw = _smoothTurn(c.yaw, angToEnemy, 10);
    c.facing = c.yaw;
    _cloneMelee(c, best);
   } else if (hasLos && d <= 28 && c.flinch <= 0.15) {
    // Aim & fire at enemy
    c.aim = !c.reload;
    c.yaw = _smoothTurn(c.yaw, angToEnemy, 7.5);
    c.facing = c.yaw;
    const angErr = abs(turn(angToEnemy - c.yaw));
    if (c.round > 0 && c.trigger <= 0 && c.reload <= 0 && angErr < 0.18 && c.swing <= 0) {
     _cloneShoot(c, best);
    }
    // Tactical advance/strafe if enemy is medium-far (> 10m)
    if (d > 10.5) {
     moveX = sin(angToEnemy);
     moveZ = -cos(angToEnemy);
     wantRun = d > 17 && c.reload > 0;
    } else if (d < 4.5) {
     // Slight sidestep / hold spacing
     const side = (c.uid % 2 ? 1 : -1);
     moveX = cos(angToEnemy) * side * 0.55;
     moveZ = sin(angToEnemy) * side * 0.55;
    }
   } else {
    // Navigate around walls/obstacles toward enemy
    c.replan -= dt;
    if (c.replan <= 0 || !c.path.length) {
     c.replan = d > 25 ? ran(0.9, 1.4) : ran(0.55, 0.9);
     c.path = route(c, best);
    }
    const wp = c.path[0] || best;
    const wdx = wp.x - c.x, wdz = wp.z - c.z, wd = hypot(wdx, wdz);
    if (c.path.length && wd < 0.65) c.path.shift();
    if (wd > 0.1) {
     moveX = wdx / wd;
     moveZ = wdz / wd;
     const moveAng = atan2(moveX, -moveZ);
     c.yaw = _smoothTurn(c.yaw, moveAng, 6.5);
     c.facing = c.yaw;
     wantRun = d > 8 && c.stamina > 12 && !goneLegs(c);
    }
   }
  } else {
   // No living enemies: advance along the street searching for hostiles
   const g = c.patrolGoal;
   const gdx = g.x - c.x, gdz = g.z - c.z, gd = hypot(gdx, gdz);
   if (gd < 2.2) {
    c.patrolGoal = { x: pick([-21, 0, 21]) + ran(-2.5, 2.5), z: ran(-34, 30) };
    c.path = [];
   }
   c.replan -= dt;
   if (c.replan <= 0 || !c.path.length) {
    c.replan = ran(1.1, 1.8);
    c.path = route(c, c.patrolGoal);
   }
   const wp = c.path[0] || c.patrolGoal;
   const wdx = wp.x - c.x, wdz = wp.z - c.z, wd = hypot(wdx, wdz);
   if (c.path.length && wd < 0.7) c.path.shift();
   if (wd > 0.15) {
    moveX = wdx / wd;
    moveZ = wdz / wd;
    c.yaw = _smoothTurn(c.yaw, atan2(moveX, -moveZ), 5.5);
    c.facing = c.yaw;
    wantRun = gd > 10 && c.stamina > 20 && !goneLegs(c);
   }
  }

  // Soft separation from other clones & player so squad fans out cleanly
  let sepX = 0, sepZ = 0;
  for (let j = 0; j < clones.length; j++) {
   if (j === i) continue;
   const o = clones[j];
   if (o.dead) continue;
   const sdx = c.x - o.x, sdz = c.z - o.z, sd = hypot(sdx, sdz);
   if (sd > 0.001 && sd < 0.92) {
    const push = (0.92 - sd) / 0.92;
    sepX += (sdx / sd) * push * 0.7;
    sepZ += (sdz / sd) * push * 0.7;
   }
  }
  const pdx = c.x - p.x, pdz = c.z - p.z, pd = hypot(pdx, pdz);
  if (pd > 0.001 && pd < 0.85) {
   const push = (0.85 - pd) / 0.85;
   sepX += (pdx / pd) * push * 0.6;
   sepZ += (pdz / pd) * push * 0.6;
  }

  const rawX = moveX + sepX, rawZ = moveZ + sepZ;
  const rawLen = hypot(rawX, rawZ);
  if (rawLen > 0.08 && c.swing <= 0) {
   const nx = rawX / max(1, rawLen), nz = rawZ / max(1, rawLen);
   const speed = mudDrag(c) * [wantRun ? 3.91 : 2.41, 1.48, 0.82][c.stance] * (1 - c.injury[4] * 0.49) * (c.aim ? 0.62 : 1);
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
