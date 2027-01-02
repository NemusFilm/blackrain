'use strict';
// BlackRain v0.22 — 100 Wide-Swinging Melee + 100 Paired Interrogation/Torture + 100 Lethal Execution Animations
// Built on the 12 Disney principles (anticipation, pelvis torque, shoulder lead, wide arc follow-through, weight shift)

const MELEE_ANIM_CATALOG = (() => {
 const archetypes = [
  ['haymaker', 'fist', 0.92, 0.78, 0.52],
  ['hook', 'fist', 0.84, 0.72, 0.44],
  ['cross', 'fist', 0.74, 0.62, 0.36],
  ['uppercut', 'fist', 0.86, 0.68, 0.46],
  ['backfist', 'fist', 0.88, 0.74, 0.48],
  ['elbow', 'elbow', 0.78, 0.66, 0.40],
  ['knee', 'knee', 0.82, 0.58, 0.38],
  ['front_kick', 'kick', 0.88, 0.64, 0.42],
  ['side_kick', 'kick', 0.94, 0.72, 0.48],
  ['low_kick', 'kick', 0.86, 0.66, 0.44],
  ['stomp_kick', 'kick', 0.90, 0.56, 0.46],
  ['rifle_swing', 'rifle', 0.96, 0.82, 0.54],
  ['rifle_jab', 'rifle', 0.78, 0.54, 0.34],
  ['knife_slash', 'knife', 0.90, 0.76, 0.48],
  ['knife_thrust', 'knife', 0.80, 0.62, 0.38],
  ['shoulder_tackle', 'tackle', 0.92, 0.68, 0.50]
 ];
 const list = [];
 for (let i = 0; i < 100; i++) {
  const [type, kind, arc, torque, dur] = archetypes[i % archetypes.length];
  const side = (i % 2 === 0) ? 1 : -1;
  const tier = Math.floor(i / archetypes.length);
  list.push({
   id: 'melee_' + type + '_' + (side > 0 ? 'R' : 'L') + '_' + i,
   type, kind, side,
   arc: +(arc + (tier % 3) * 0.08).toFixed(2),
   torque: +(torque + (tier % 4) * 0.07).toFixed(2),
   dur: +(dur + (tier % 3) * 0.06).toFixed(2),
   elev: ((i % 5) - 2) * 0.12,
   lunge: 0.10 + (i % 4) * 0.04
  });
 }
 return list;
})();
window.MELEE_ANIM_CATALOG = MELEE_ANIM_CATALOG;

const TORTURE_ANIM_CATALOG = (() => {
 const methods = ['fist', 'kick', 'stomp', 'grab_shove', 'rifle_butt', 'knife', 'fire', 'firearm'];
 const targets = ['face', 'jaw', 'ribs', 'gut', 'chest', 'shoulder', 'thigh', 'knee', 'back', 'neck'];
 const list = [];
 for (let i = 0; i < 100; i++) {
  const method = methods[i % methods.length];
  const target = targets[Math.floor(i / methods.length) % targets.length];
  list.push({
   id: 'torture_' + method + '_' + target + '_' + i,
   method, target,
   side: (i % 2 === 0) ? 1 : -1,
   dur: +(0.72 + (i % 5) * 0.14).toFixed(2),
   dmg: method === 'firearm' ? 16 : method === 'fire' ? 14 : method === 'knife' ? 13 : 9,
   burns: method === 'fire' ? 1.15 : 0,
   bleed: (method === 'knife' || method === 'firearm') ? 0.32 : 0.08
  });
 }
 return list;
})();
window.TORTURE_ANIM_CATALOG = TORTURE_ANIM_CATALOG;

const EXECUTION_ANIM_CATALOG = (() => {
 const methods = ['fist_beat', 'kick_crush', 'stomp_head', 'rifle_smash', 'knife_throat', 'knife_heart', 'fire_immolate', 'firearm_head', 'firearm_chest', 'neck_snap'];
 const postures = ['kneel', 'prone', 'supine', 'bound', 'cornered'];
 const list = [];
 for (let i = 0; i < 100; i++) {
  const method = methods[i % methods.length];
  const posture = postures[Math.floor(i / methods.length) % postures.length];
  list.push({
   id: 'exec_' + method + '_' + posture + '_' + i,
   method, posture,
   side: (i % 2 === 0) ? 1 : -1,
   dur: +(1.05 + (i % 4) * 0.22).toFixed(2),
   shatterHead: method === 'firearm_head' || method === 'stomp_head' || method === 'rifle_smash',
   burns: method === 'fire_immolate' ? 2.5 : 0
  });
 }
 return list;
})();
window.EXECUTION_ANIM_CATALOG = EXECUTION_ANIM_CATALOG;

function pickMeleeAnim(a) {
 const want = a.attack === 'kick' ? 'kick' : a.knife ? 'knife' : (!a.hands ? 'rifle' : 'fist');
 const pool = MELEE_ANIM_CATALOG.filter(m => m.kind === want || (want === 'fist' && (m.kind === 'elbow' || m.kind === 'knee' || m.kind === 'tackle')));
 const chosen = pool[Math.floor(Math.random() * pool.length)] || MELEE_ANIM_CATALOG[0];
 a._meleeProf = chosen;
 return chosen;
}
window.pickMeleeAnim = pickMeleeAnim;

function pickTortureAnim(method = null) {
 const pool = method ? TORTURE_ANIM_CATALOG.filter(t => t.method === method) : TORTURE_ANIM_CATALOG;
 return pool[Math.floor(Math.random() * pool.length)] || TORTURE_ANIM_CATALOG[0];
}
window.pickTortureAnim = pickTortureAnim;

function pickExecutionAnim(method = null) {
 const pool = method ? EXECUTION_ANIM_CATALOG.filter(e => e.method === method) : EXECUTION_ANIM_CATALOG;
 return pool[Math.floor(Math.random() * pool.length)] || EXECUTION_ANIM_CATALOG[0];
}
window.pickExecutionAnim = pickExecutionAnim;

// Full-skeleton wide-swinging melee strike animation (anticipation -> pelvis torque -> wide arc -> follow-through)
function applyCombatAnimPose(a, f, r) {
 if (!a || !f || !r || a.hp <= 0 || a.dead) return;
 if (!(a.swing > 0)) { a._meleeProf = null; return; }
 const prof = a._meleeProf || pickMeleeAnim(a);
 const dur = max(0.28, a.duration || prof.dur || 0.52);
 const u = clamp(1 - a.swing / dur, 0, 1); // 0=start windup -> 0.35=peak anticipation -> 0.62=impact -> 1.0=follow-through
 const s = prof.side || 1;
 // 3-phase Disney timing curve: windup coil [-1..0], explosive strike [0..+1], overshoot follow-through
 let swingCurve = 0;
 if (u < 0.34) swingCurve = -Math.sin((u / 0.34) * PI * 0.5);
 else if (u < 0.68) swingCurve = -Math.cos(((u - 0.34) / 0.34) * PI);
 else swingCurve = Math.cos(((u - 0.68) / 0.32) * PI * 0.5);
 const imp = Math.sin(clamp((u - 0.25) / 0.55, 0, 1) * PI);
 // Pelvis COG leads with hip torque & forward weight lunge!
 const yawPel = -s * prof.torque * 0.42 * swingCurve;
 const yawChest = -s * prof.torque * 0.68 * swingCurve;
 const savedFootR = r[7].position.clone(), savedFootL = r[13].position.clone();
 r[0].position.z -= prof.lunge * Math.max(0, swingCurve);
 r[0].position.y -= 0.055 * imp;
 r[0].quaternion.multiply(rotation(-0.08 * imp, yawPel, s * 0.08 * swingCurve));
 r[1].quaternion.multiply(rotation(-0.10 * imp, yawPel * 0.6, 0));
 r[2].quaternion.multiply(rotation(-0.14 * imp, yawChest, s * 0.10 * swingCurve));
 if (typeof syncTrunkFK === 'function') syncTrunkFK(r);
 else { follow(r, 1, 0, r[1].quaternion); follow(r, 2, 1, r[2].quaternion); follow(r, 3, 2); follow(r, 4, 3); }
 for (const li of [5, 11]) {
  follow(r, li, 0);
  bend(r, li, li === 5 ? savedFootR : savedFootL, V((li === 5 ? -1 : 1) * 0.16, 0.05, -1));
 }
 if (prof.kind === 'kick' || prof.kind === 'knee') {
  const leg = s < 0 ? 5 : 11;
  follow(r, leg, 0);
  const fTarget = prof.kind === 'knee'
   ? r[0].position.clone().add(V(s * 0.14, 0.28 * imp, -0.44 * imp))
   : r[0].position.clone().add(V(s * (0.16 + 0.18 * (prof.type === 'side_kick' ? 1 : 0)), (prof.type === 'low_kick' ? -0.32 : 0.18 + prof.elev) * imp, -(0.62 + 0.24 * prof.arc) * Math.max(0, swingCurve)));
  bend(r, leg, fTarget, V(s * 0.32, 0.45, -1));
  r[leg + 2].quaternion.copy(rotation(-0.25 * imp, 0, 0));
 } else {
  // Wide sweeping arm arc (shoulder leads -> elbow/forearm lags -> fist/knife/rifle follows through!)
  const arm = s < 0 ? 8 : 14;
  const offArm = s < 0 ? 14 : 8;
  follow(r, arm, 2); follow(r, offArm, 2);
  const sweepX = s * (0.38 * prof.arc * Math.cos(swingCurve * 1.45) - 0.18 * Math.max(0, swingCurve));
  const sweepY = 0.04 + prof.elev + (prof.type === 'uppercut' ? 0.34 * Math.max(0, swingCurve) : 0.10 * imp);
  const sweepZ = -0.22 - 0.46 * prof.arc * Math.max(0, swingCurve) + 0.18 * Math.max(0, -swingCurve);
  const target = r[2].position.clone().add(V(sweepX, sweepY, sweepZ));
  bend(r, arm, target, V(s * 0.92, -0.45, 0.25));
  r[arm + 2].quaternion.copy(poseDir(V(0.43 * s, -0.68, -0.81), delta(target, r[arm + 1].position).normalize()));
  // Counter-balance off-arm pulls back for realistic martial weight transfer
  const counter = r[2].position.clone().add(V(-s * 0.26, -0.02, -0.10 + 0.14 * Math.max(0, swingCurve)));
  bend(r, offArm, counter, V(-s * 0.85, -0.65, 0.35));
 }
}
window.applyCombatAnimPose = applyCombatAnimPose;
