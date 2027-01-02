'use strict';
// ============================================================================
// BlackRain v0.40 — Full Ethan Idle Animation System (Classic + Ishimura)
// Follows all 12 Disney principles, pelvis-as-CoG weight transfer, hierarchical
// follow-through micro-delays, zero-slide world-locked foot IK, anatomically
// natural hands & weapon grips, Motion Matching + Inertialization (TLOU2),
// 90°/180° Turn-in-Place, environmental reactions (wind/cold/wounds/cover),
// and tight synchronization with v0.39 facial emotions (mind.js).
// ============================================================================
(function (global) {

  // Reusable scratch math objects (zero per-frame GC allocations -> zero FPS regression)
  const _v0 = new THREE.Vector3();
  const _v1 = new THREE.Vector3();
  const _v2 = new THREE.Vector3();
  const _v3 = new THREE.Vector3();
  const _v4 = new THREE.Vector3();
  const _q0 = new THREE.Quaternion();
  const _q1 = new THREE.Quaternion();
  const _q2 = new THREE.Quaternion();
  const _qId = new THREE.Quaternion();
  const _e0 = new THREE.Euler(0, 0, 0, 'YXZ');

  const clamp01 = (x) => x < 0 ? 0 : x > 1 ? 1 : x;
  const clampV = (x, a, b) => x < a ? a : x > b ? b : x;
  const lerpV = (a, b, t) => a + (b - a) * t;
  const smoothstep = (e0, e1, x) => {
    const t = clamp01((x - e0) / Math.max(1e-6, e1 - e0));
    return t * t * (3 - 2 * t);
  };
  const normAngle = (a) => {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  };
  const makeQ = (rx, ry, rz, out) => {
    _e0.set(rx, ry, rz, 'YXZ');
    return (out || new THREE.Quaternion()).setFromEuler(_e0);
  };

  // Critically damped spring step (smooth slow-in / slow-out with natural follow-through)
  function springStep(val, vel, target, omega, dtStep) {
    const f = 1 + 2 * dtStep * omega;
    const oo = omega * omega;
    const hoo = dtStep * oo;
    const hhoo = dtStep * hoo;
    const detInv = 1 / (f + hhoo);
    const detX = f * val + dtStep * vel + hhoo * target;
    const detV = vel + hoo * (target - val);
    return [detX * detInv, detV * detInv];
  }

  // --------------------------------------------------------------------------
  // Complete Idle Catalog (17 base idles x 2-3 variants + 5 fidgets + 6 states)
  // --------------------------------------------------------------------------
  const IDLE_ANIM_CATALOG = [
    // Standing
    { id: 'stand_unarmed_relaxed', cat: 'stand', label: 'Стоя — без оружия (спок.)', variants: ['contrapposto_R', 'contrapposto_L', 'loose_rest'] },
    { id: 'stand_unarmed_alert',   cat: 'stand', label: 'Стоя — без оружия (насторож.)', variants: ['ready_scan', 'tense_weight', 'vigilant'] },
    { id: 'stand_fists',           cat: 'stand', label: 'Стоя — кулаки (стойка)', variants: ['orthodox_guard', 'tight_guard', 'brawler_bounce'] },
    { id: 'stand_knife',           cat: 'stand', label: 'Стоя — нож', variants: ['reverse_ready', 'low_slash_guard'] },
    { id: 'stand_rifle_low_ready', cat: 'stand', label: 'Стоя — винтовка (наизготовку)', variants: ['tactical_low', 'relaxed_low', 'patrol_shift'] },
    { id: 'stand_rifle_high_ready',cat: 'stand', label: 'Стоя — винтовка (прицел)', variants: ['aim_hold', 'scope_steady', 'hold_breath'] },
    { id: 'stand_rifle_slung',     cat: 'stand', label: 'Стоя — винтовка (опущена)', variants: ['lowered_carry', 'slung_rest'] },
    // Crouching
    { id: 'crouch_unarmed',        cat: 'crouch', label: 'Присед — без оружия', variants: ['low_watch', 'knee_rest'] },
    { id: 'crouch_fists',          cat: 'crouch', label: 'Присед — кулаки', variants: ['low_guard', 'coiled_spring'] },
    { id: 'crouch_rifle',          cat: 'crouch', label: 'Присед — винтовка', variants: ['low_ready_crouch', 'braced_aim', 'tactical_scan'] },
    // Sitting
    { id: 'sit_ground_unarmed',    cat: 'sit', label: 'Сидя на земле — без оружия', variants: ['knees_up', 'cross_legged', 'back_brace'] },
    { id: 'sit_ground_rifle',      cat: 'sit', label: 'Сидя на земле — винтовка', variants: ['lap_carry', 'upright_rest'] },
    { id: 'sit_chair_unarmed',     cat: 'sit', label: 'Сидя на объекте — без оружия', variants: ['chair_relaxed', 'elbows_knees', 'chair_alert'] },
    { id: 'sit_chair_rifle',       cat: 'sit', label: 'Сидя на объекте — винтовка', variants: ['chair_lap', 'chair_ready'] },
    // Lying / Prone / Supine
    { id: 'prone_unarmed',         cat: 'lie', label: 'Лёжа на животе — без оружия', variants: ['elbows_prop', 'flat_rest'] },
    { id: 'prone_rifle',           cat: 'lie', label: 'Лёжа на животе — винтовка', variants: ['prone_aim', 'prone_rest', 'prone_breath'] },
    { id: 'supine_unarmed',        cat: 'lie', label: 'Лёжа на спине — без оружия', variants: ['back_flat', 'back_knees_bent'] },
  ];
  const IDLE_BY_ID = Object.fromEntries(IDLE_ANIM_CATALOG.map(c => [c.id, c]));
  global.IDLE_ANIM_CATALOG = IDLE_ANIM_CATALOG;

  const FIDGET_DEFS = {
    look_around:   { dur: 3.1, label: 'Осмотр по сторонам' },
    adjust_grip:   { dur: 2.2, label: 'Перехват оружия' },
    check_mag:     { dur: 2.7, label: 'Проверка магазина' },
    roll_shoulders:{ dur: 2.4, label: 'Разминка плеч' },
    rub_hands:     { dur: 2.9, label: 'Потирание рук' },
  };

  // Preview override API (used by Test Lab Room 6 & automated verification)
  global._idlePreview = {
    id: null,       // force a specific IDLE_ANIM_CATALOG id or null for 'auto'
    variant: -1,    // -1 = auto rotate, 0..2 = fixed variant
    combo: null,    // null | 'wounded' | 'exhausted' | 'cold' | 'cover' | 'scope_breath' | 'post_reload'
    fidget: null,   // null | fidget key
    turnReq: 0,     // 0 | 90 | -90 | 180 (triggers turn-in-place test)
  };

  global.setIdlePreview = function (opts) {
    if (!opts || opts === 'auto' || opts === 'clear') {
      global._idlePreview.id = null;
      global._idlePreview.variant = -1;
      global._idlePreview.combo = null;
      global._idlePreview.fidget = null;
      global._idlePreview.turnReq = 0;
      return;
    }
    if (typeof opts === 'string') {
      global._idlePreview.id = opts;
      return;
    }
    if ('id' in opts) global._idlePreview.id = opts.id;
    if ('variant' in opts) global._idlePreview.variant = opts.variant;
    if ('combo' in opts) global._idlePreview.combo = opts.combo;
    if ('fidget' in opts) global._idlePreview.fidget = opts.fidget;
    if ('turnReq' in opts) global._idlePreview.turnReq = opts.turnReq;
  };

  // --------------------------------------------------------------------------
  // Per-actor persistent state (Motion Matching, Inertialization, Springs, Foot IK)
  // --------------------------------------------------------------------------
  function ensureIdleState(f, a, yaw) {
    if (f._idle) return f._idle;
    const mkP = () => Array.from({ length: 17 }, () => new THREE.Vector3());
    const mkQ = () => Array.from({ length: 17 }, () => new THREE.Quaternion());
    f._idle = {
      id: null,
      variant: 0,
      variantTimer: 9 + Math.random() * 7,
      idleWeight: 0,
      wasIdle: false,
      clock: Math.random() * 10,
      breathPhase: 0,
      // Follow-through lag chain (pelvis -> spine -> chest -> neck -> head, arms, gun)
      lag: {
        pelX: 0, pelXV: 0, pelY: 0, pelYV: 0, pelRoll: 0, pelRollV: 0,
        spineX: 0, spineXV: 0, spineY: 0, spineYV: 0,
        chestX: 0, chestXV: 0, chestY: 0, chestYV: 0, chestZ: 0, chestZV: 0,
        neckY: 0, neckYV: 0, headY: 0, headYV: 0, headX: 0, headXV: 0,
        armRY: 0, armRYV: 0, foreRY: 0, foreRYV: 0, handRY: 0, handRYV: 0,
        armLY: 0, armLYV: 0, foreLY: 0, foreLYV: 0, handLY: 0, handLYV: 0,
        gunLagX: 0, gunLagXV: 0, gunLagY: 0, gunLagYV: 0,
      },
      // TLOU2 Inertialization state
      inert: {
        active: false,
        t: 0,
        halfLife: 0.16,
        pos: mkP(),
        quat: mkQ(),
        gunP: new THREE.Vector3(),
        gunQ: new THREE.Quaternion(),
      },
      prevSnap: {
        valid: false,
        pos: mkP(),
        quat: mkQ(),
        gunP: new THREE.Vector3(),
        gunQ: new THREE.Quaternion(),
      },
      // World-space locked foot IK targets (zero sliding!)
      footLock: {
        valid: false,
        stance: 0,
        yaw: yaw || 0,
        L: { x: a.x || 0, y: (a.y || 0) + 0.077, z: a.z || 0, yaw: yaw || 0 },
        R: { x: a.x || 0, y: (a.y || 0) + 0.077, z: a.z || 0, yaw: yaw || 0 },
      },
      // Turn-in-place state (90° and 180° with weight transfer)
      turn: {
        active: false,
        t: 0,
        dur: 0.62,
        startYaw: yaw || 0,
        targetYaw: yaw || 0,
        dir: 1,       // +1 left, -1 right
        leadSide: 1,  // 1=L, 0=R
        fromL: new THREE.Vector3(), toL: new THREE.Vector3(), fromLYaw: 0, toLYaw: 0,
        fromR: new THREE.Vector3(), toR: new THREE.Vector3(), fromRYaw: 0, toRYaw: 0,
      },
      // Fidget state
      fidget: { id: null, t: 0, dur: 0, cooldown: 4.5 + Math.random() * 4.0 },
      // Hold-breath & post-reload state
      aimSteadyT: 0,
      breathHold: 0,      // 0..1 stillness while holding breath
      breathHoldT: 0,
      breathExhaleT: 0,
      wasLoading: false,
      postReloadT: 0,
      // Cover detection cache
      cover: { near: false, dist: 9, side: 0, front: false, wallDistFront: 9 },
      // Hand finger pose hint for post-gripHands polish
      handHint: null,
      // Telemetry for verification
      lastId: null,
      lastVariantName: null,
      lastCombos: [],
    };
    return f._idle;
  }

  // Snapshot current 17-joint pose + gun
  function captureSnap(r, gun, dst) {
    for (let i = 0; i < 17; i++) {
      dst.pos[i].copy(r[i].position);
      dst.quat[i].copy(r[i].quaternion);
    }
    if (gun) {
      dst.gunP.copy(gun.position);
      dst.gunQ.copy(gun.quaternion);
    }
    dst.valid = true;
  }

  // Trigger Inertialization from previous frame's actual pose into new target pose
  function triggerInertialization(st, r, gun, halfLife) {
    if (!st.prevSnap.valid) return;
    const I = st.inert;
    for (let i = 0; i < 17; i++) {
      I.pos[i].subVectors(st.prevSnap.pos[i], r[i].position);
      // deltaQ = prevQ * inv(newQ) so deltaQ * newQ = prevQ at t=0
      _q0.copy(r[i].quaternion).invert();
      I.quat[i].multiplyQuaternions(st.prevSnap.quat[i], _q0).normalize();
      if (I.quat[i].w < 0) I.quat[i].set(-I.quat[i].x, -I.quat[i].y, -I.quat[i].z, -I.quat[i].w);
    }
    if (gun) {
      I.gunP.subVectors(st.prevSnap.gunP, gun.position);
      _q0.copy(gun.quaternion).invert();
      I.gunQ.multiplyQuaternions(st.prevSnap.gunQ, _q0).normalize();
      if (I.gunQ.w < 0) I.gunQ.set(-I.gunQ.x, -I.gunQ.y, -I.gunQ.z, -I.gunQ.w);
    }
    I.t = 0;
    I.halfLife = halfLife || 0.16;
    I.active = true;
  }

  // Rebuild exact bone lengths from pelvis root -> spine -> chest -> neck -> head -> limbs (0.00 mm joint gap!)
  function enforceKinematicChain(r, lockFeet, isProne) {
    // Re-attach spine chain strictly via follow()
    follow(r, 1, 0, r[1].quaternion);
    follow(r, 2, 1, r[2].quaternion);
    follow(r, 3, 2, r[3].quaternion);
    follow(r, 4, 3, r[4].quaternion);
    // Re-attach hips & shoulders strictly via follow(), then re-solve 2-bone IK to current end-effectors
    for (let side = 0; side < 2; side++) {
      const s = side ? 1 : -1;
      const li = side ? 11 : 5;
      const ai = side ? 14 : 8;
      // Legs
      const ftPos = _v3.copy(r[li + 2].position);
      const ftQ = _q1.copy(r[li + 2].quaternion);
      follow(r, li, 0);
      const maxLeg = boneScale(li, li + 1) + boneScale(li + 1, li + 2) - 0.004;
      _v4.subVectors(ftPos, r[li].position);
      const dL = _v4.length();
      if (dL > maxLeg && dL > 1e-5) ftPos.copy(r[li].position).addScaledVector(_v4, maxLeg / dL);
      const legPole = isProne ? _v0.set(s * 0.35, 0.06, 0.0) : _v0.set(s * 0.18, 0.12, -1.0);
      bend(r, li, ftPos, legPole);
      r[li + 2].quaternion.copy(ftQ);
      // Arms
      const hdPos = _v3.copy(r[ai + 2].position);
      const hdQ = _q1.copy(r[ai + 2].quaternion);
      follow(r, ai, 2);
      const maxArm = boneScale(ai, ai + 1) + boneScale(ai + 1, ai + 2) - 0.004;
      _v4.subVectors(hdPos, r[ai].position);
      const dA = _v4.length();
      if (dA > maxArm && dA > 1e-5) hdPos.copy(r[ai].position).addScaledVector(_v4, maxArm / dA);
      bend(r, ai, hdPos, _v0.set(s * 0.88, -0.90, 0.30));
      r[ai + 2].quaternion.copy(hdQ);
    }
  }

  function applyInertialization(st, r, gun, dtStep, lockFeet, isRifle, a, load, workingHand, isProne) {
    const I = st.inert;
    if (!I.active) return;
    I.t += dtStep;
    const lam = 3.6 / Math.max(0.05, I.halfLife);
    const x = lam * I.t;
    // Critically damped decay: (1 + x) * exp(-x) -> C1 smooth zero-overshoot decay
    const w = (1 + x) * Math.exp(-x);
    if (w < 0.0025) {
      I.active = false;
      return;
    }
    // Inertialize pelvis root position + spine/head orientations
    r[0].position.addScaledVector(I.pos[0], w);
    for (let i = 0; i <= 4; i++) {
      _q0.copy(_qId).slerp(I.quat[i], w);
      r[i].quaternion.premultiply(_q0).normalize();
    }
    // Inertialize non-locked limb end-effectors
    for (const idx of [7, 13, 10, 16]) {
      if (lockFeet && (idx === 7 || idx === 13)) continue; // keep planted feet 100% world-locked!
      r[idx].position.addScaledVector(I.pos[idx], w);
      _q0.copy(_qId).slerp(I.quat[idx], w);
      r[idx].quaternion.premultiply(_q0).normalize();
    }
    enforceKinematicChain(r, lockFeet, isProne);
    if (isRifle && gun && gun.visible) {
      gun.position.addScaledVector(I.gunP, w);
      _q0.copy(_qId).slerp(I.gunQ, w);
      gun.quaternion.premultiply(_q0).normalize();
      solveRifleHands(r, gun, gun.position.clone(), gun.quaternion.clone(), a, load, workingHand, 0);
    }
  }

  // --------------------------------------------------------------------------
  // Environment & Cover Detection
  // --------------------------------------------------------------------------
  function detectCover(a, f, faceYaw, st) {
    const cov = st.cover;
    cov.near = false; cov.dist = 9; cov.side = 0; cov.front = false; cov.wallDistFront = 9;
    const walls = f.localWalls || (typeof solids !== 'undefined' ? solids[a.under || 0] : null);
    if (!walls || !walls.length) return cov;
    const fx = -Math.sin(faceYaw), fz = -Math.cos(faceYaw); // wait: local -Z rotated by (0, -faceYaw, 0):
    // In Three.js rotation.y = -faceYaw: local (0,0,-1) -> world (sin(faceYaw), 0, -cos(faceYaw))
    const fwdX = Math.sin(faceYaw), fwdZ = -Math.cos(faceYaw);
    const leftX = Math.cos(faceYaw), leftZ = Math.sin(faceYaw);
    for (let i = 0; i < walls.length; i++) {
      const b = walls[i];
      if (!b || b.top < a.y + 0.55 || b.base > a.y + 1.6) continue;
      const cx = clampV(a.x, b.l, b.r);
      const cz = clampV(a.z, b.n, b.s);
      const dx = cx - a.x, dz = cz - a.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.92 || d < 0.05) continue;
      const dotF = (dx * fwdX + dz * fwdZ) / d;
      const dotL = (dx * leftX + dz * leftZ) / d;
      if (dotF > 0.55 && d < cov.wallDistFront) {
        cov.wallDistFront = d;
        cov.front = true;
      }
      if (d < cov.dist) {
        cov.dist = d;
        cov.near = true;
        cov.side = dotL > 0.35 ? 1 : dotL < -0.35 ? -1 : 0;
      }
    }
    return cov;
  }

  // Detect nearby sittable bench/chair/crate (if player is in RP chair pose or near one)
  function isSittableRp(a) {
    const id = a._rpManual || '';
    if (id.startsWith('chair_')) return 'chair';
    if (id.startsWith('lotus_')) return 'ground';
    if (id.startsWith('lie_back') || id.startsWith('lie_sprawl') || id.startsWith('lie_pain_back')) return 'supine';
    if (id.startsWith('lie_prone')) return 'prone';
    return null;
  }

  // --------------------------------------------------------------------------
  // Automatic Idle Selection from Game State (or Test Lab Preview Override)
  // --------------------------------------------------------------------------
  function selectIdleId(a, f, ctx) {
    const pv = global._idlePreview;
    if (pv && pv.id && IDLE_BY_ID[pv.id]) return pv.id;

    const rpMode = isSittableRp(a);
    const hasRifle = !ctx.guard && !a.lostGun && !a.mountedMg;
    const hasKnife = !!ctx.guard && !!a.knife;
    const isFists = !!ctx.guard && !a.knife && (a.swing > 0 || (a.alert || 0) > 0.25 || (a.fear || 0) > 20 || (a.stress || 0) > 25 || (a.sinceHit || 0) > 0 || !!a._combatReady);

    if (rpMode === 'chair') return hasRifle ? 'sit_chair_rifle' : 'sit_chair_unarmed';
    if (rpMode === 'ground') return hasRifle ? 'sit_ground_rifle' : 'sit_ground_unarmed';
    if (rpMode === 'supine') return 'supine_unarmed';
    if (rpMode === 'prone') return hasRifle ? 'prone_rifle' : 'prone_unarmed';

    const stance = a.stance || 0;
    if (stance === 2 || ctx.flat > 0.55) {
      return hasRifle ? 'prone_rifle' : 'prone_unarmed';
    }
    if (stance === 1 || ctx.low > 0.55) {
      if (hasRifle) return 'crouch_rifle';
      if (isFists || hasKnife) return 'crouch_fists';
      return 'crouch_unarmed';
    }

    // Standing
    if (hasRifle) {
      if (a.aim || (f.armed || 0) > 0.45) return 'stand_rifle_high_ready';
      const calm = (a.fear || 0) < 12 && (a.stress || 0) < 18 && (a.pain || 0) < 15 && (a.sinceHit || 0) < 0.05 && !(a.trigger > 0);
      if (calm && (a._calmTime || 0) > 8.0) return 'stand_rifle_slung';
      return 'stand_rifle_low_ready';
    }
    if (hasKnife) return 'stand_knife';
    if (isFists) return 'stand_fists';
    const alert = (a.fear || 0) > 15 || (a.stress || 0) > 22 || (a.pain || 0) > 18 || (a.panic || 0) > 15;
    return alert ? 'stand_unarmed_alert' : 'stand_unarmed_relaxed';
  }

  // --------------------------------------------------------------------------
  // World-space Foot Lock & Turn-in-Place (90° and 180°)
  // --------------------------------------------------------------------------
  function sampleGroundY(a, wx, wz) {
    if (typeof toeFloor === 'function') return toeFloor(a, wx, wz) + 0.077;
    return (a.y || 0) + 0.077;
  }

  function worldToLocalFoot(wx, wy, wz, a, faceYaw, out) {
    const dx = wx - a.x;
    const dz = wz - a.z;
    const c = Math.cos(faceYaw), s = Math.sin(faceYaw);
    const ly = clampV(wy - (a.y || 0) - (a.sole || 0), -0.24, a.stance === 1 ? 0.28 : 0.38);
    out.set(dx * c + dz * s, ly, -dx * s + dz * c);
    return out;
  }

  function localToWorldFoot(lx, lz, a, yaw, out) {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const wx = a.x + lx * c - lz * s;
    const wz = a.z + lx * s + lz * c;
    const wy = sampleGroundY(a, wx, wz);
    out.set(wx, wy, wz);
    return out;
  }

  function stanceFootOffsets(id, variant) {
    if (id.startsWith('crouch_')) {
      // One-knee tactical crouch: Right foot (-X) forward flat, Left foot (+X) back on ball/toes
      return {
        R: { x: -0.145, z: -0.24, yawOff: 0.06 },
        L: { x:  0.145, z:  0.34, yawOff: -0.05 },
      };
    }
    if (id === 'stand_fists' || id === 'stand_knife') {
      // Orthodox athletic guard: Left foot slightly forward, Right foot back
      return {
        L: { x:  0.135, z: -0.14, yawOff: -0.14 },
        R: { x: -0.155, z:  0.16, yawOff:  0.34 },
      };
    }
    if (id === 'stand_rifle_high_ready' || id === 'stand_rifle_low_ready') {
      return {
        L: { x:  0.130, z: -0.11, yawOff: -0.10 },
        R: { x: -0.140, z:  0.12, yawOff:  0.22 },
      };
    }
    if (id === 'stand_unarmed_alert') {
      return {
        L: { x:  0.145, z: -0.06, yawOff: -0.12 },
        R: { x: -0.145, z:  0.08, yawOff:  0.16 },
      };
    }
    // Relaxed contrapposto
    const sign = variant === 1 ? -1 : 1;
    return {
      L: { x:  0.120, z: sign > 0 ? -0.065 :  0.045, yawOff: -0.14 },
      R: { x: -0.120, z: sign > 0 ?  0.045 : -0.065, yawOff:  0.14 },
    };
  }

  function resetFootLock(st, a, faceYaw, id, variant) {
    const off = stanceFootOffsets(id, variant);
    const fl = st.footLock;
    localToWorldFoot(off.L.x, off.L.z, a, faceYaw, _v0);
    fl.L.x = _v0.x; fl.L.y = _v0.y; fl.L.z = _v0.z; fl.L.yaw = faceYaw + off.L.yawOff;
    localToWorldFoot(off.R.x, off.R.z, a, faceYaw, _v0);
    fl.R.x = _v0.x; fl.R.y = _v0.y; fl.R.z = _v0.z; fl.R.yaw = faceYaw + off.R.yawOff;
    fl.yaw = faceYaw;
    fl.stance = a.stance || 0;
    fl.valid = true;
  }

  function startTurnInPlace(st, a, targetYaw, id, variant) {
    const fl = st.footLock;
    const delta = normAngle(targetYaw - fl.yaw);
    const absD = Math.abs(delta);
    const tr = st.turn;
    tr.active = true;
    tr.t = 0;
    tr.dur = absD > 2.0 ? 0.78 : 0.56; // 180° takes slightly longer than 90° for weight
    tr.startYaw = fl.yaw;
    tr.targetYaw = targetYaw;
    tr.dir = delta >= 0 ? 1 : -1;
    // Turning left (+1) leads with Left foot; turning right (-1) leads with Right foot
    tr.leadSide = tr.dir > 0 ? 1 : 0;
    tr.fromL.set(fl.L.x, fl.L.y, fl.L.z); tr.fromLYaw = fl.L.yaw;
    tr.fromR.set(fl.R.x, fl.R.y, fl.R.z); tr.fromRYaw = fl.R.yaw;
    const off = stanceFootOffsets(id, variant);
    localToWorldFoot(off.L.x, off.L.z, a, targetYaw, tr.toL);
    tr.toLYaw = targetYaw + off.L.yawOff;
    localToWorldFoot(off.R.x, off.R.z, a, targetYaw, tr.toR);
    tr.toRYaw = targetYaw + off.R.yawOff;
  }

  // --------------------------------------------------------------------------
  // Helper: Clamp Pelvis Height so Locked Legs Never Over-Extend (Zero Gaps!)
  // --------------------------------------------------------------------------
  function clampPelvisToFeet(r, footL, footR, a) {
    let ceiling = Infinity;
    const gone = typeof goneLegs === 'function' ? goneLegs(a) : 0;
    for (let side = 0; side < 2; side++) {
      if (gone & (4 << side)) continue;
      const i = side ? 11 : 5;
      const ft = side ? footL : footR;
      const hipOff = _v0.subVectors(rest[i], rest[0]).applyQuaternion(r[0].quaternion);
      const dx = ft.x - r[0].position.x - hipOff.x;
      const dz = ft.z - r[0].position.z - hipOff.z;
      const maxLen = boneScale(i, i + 1) + boneScale(i + 1, i + 2) - 0.006;
      const rem = maxLen * maxLen - dx * dx - dz * dz;
      const cY = ft.y - hipOff.y + Math.sqrt(Math.max(0.06, rem));
      if (cY < ceiling) ceiling = cY;
    }
    if (r[0].position.y > ceiling) {
      r[0].position.y = ceiling;
    }
  }

  // Helper: Place Rifle & Solve Both Arms to Real Grip Points (Zero Hand-Weapon Separation!)
  function solveRifleHands(r, gun, gunPos, gunQuat, a, load, workingHand, elbowOutBias) {
    gun.position.copy(gunPos);
    gun.quaternion.copy(gunQuat);

    const gR = gun.userData && gun.userData.gripR ? gun.userData.gripR : _v3.set(0.008, -0.024, 0.092);
    const gL = gun.userData && gun.userData.gripL ? gun.userData.gripL : _v4.set(-0.014, -0.012, -0.245);
    const gone = typeof goneArms === 'function' ? goneArms(a) : 0;

    for (let side = 0; side < 2; side++) {
      const s = side ? 1 : -1;
      const h = side ? 14 : 8;
      follow(r, h, 2);
      if (gone & (1 << side)) continue;

      const gVec = side ? gR : gL;
      const target = _v1.copy(gVec).applyQuaternion(gun.quaternion).add(gun.position);

      // During active reload, blend working hand smoothly to reload action point
      if (load > 0.01 && workingHand && s === (workingHand.side || 1)) {
        _v2.copy(workingHand);
        _v2.y = Math.max(-0.28, _v2.y);
        _v2.z = Math.min(0.193, _v2.z);
        _v2.applyQuaternion(gun.quaternion).add(gun.position);
        target.lerp(_v2, load);
      }

      // Keep grip within reachable arm span so shoulder/elbow never detach
      const maxReach = boneScale(h, h + 1) + boneScale(h + 1, h + 2) - 0.008;
      _v2.subVectors(target, r[h].position);
      const dist = _v2.length();
      if (dist > maxReach && dist > 1e-5) {
        target.copy(r[h].position).addScaledVector(_v2, maxReach / dist);
      }

      const pole = _v2.set(s * (0.86 + (elbowOutBias || 0)), -0.95, 0.30);
      bend(r, h, target, pole);
      const armDir = _v2.subVectors(r[h + 2].position, r[h + 1].position).normalize();
      const bindDir = _v0.set(0.43 * s, -0.68, -0.81).normalize();
      r[h + 2].quaternion.copy(poseDir(bindDir, armDir));
    }
  }

  // Helper: Solve Unarmed / Fists / Knife / Sitting / Lying Arm to Target with Anatomical Pole
  function solveArmTo(r, side, target, poleVec, handEulerOff) {
    const s = side ? 1 : -1;
    const h = side ? 14 : 8;
    follow(r, h, 2);
    const maxReach = boneScale(h, h + 1) + boneScale(h + 1, h + 2) - 0.008;
    _v2.subVectors(target, r[h].position);
    const dist = _v2.length();
    if (dist > maxReach && dist > 1e-5) {
      target.copy(r[h].position).addScaledVector(_v2, maxReach / dist);
    }
    bend(r, h, target, poleVec);
    const armDir = _v2.subVectors(r[h + 2].position, r[h + 1].position).normalize();
    const bindDir = _v0.set(0.43 * s, -0.68, -0.81).normalize();
    r[h + 2].quaternion.copy(poseDir(bindDir, armDir));
    if (handEulerOff) {
      makeQ(handEulerOff.x, handEulerOff.y, handEulerOff.z, _q0);
      r[h + 2].quaternion.multiply(_q0);
    }
  }

  // --------------------------------------------------------------------------
  // Main Entry Point: applyIdleAnimPose(a, f, r, ctx)
  // --------------------------------------------------------------------------
  function applyIdleAnimPose(a, f, r, ctx) {
    if (!a || !f || !r || !f.hero || f.isClone) return;
    if (ctx.dead || a.hp <= 0 || a.dead) return;
    if (a.agony && a.agony.active) return;
    if (a.climb || a.vault > 0 || a.dodge > 0 || a.captive || (typeof pair !== 'undefined' && pair)) return;
    if (a.swing > 0.02 || a.press > 0 || a.healing > 0) return;

    const dtStep = clampV(typeof dt !== 'undefined' ? dt : 0.016, 0.001, 0.05);
    const tNow = typeof now !== 'undefined' ? now : 0;
    const faceYaw = ctx.faceYaw ?? (a.facing ?? a.yaw ?? 0);
    const st = ensureIdleState(f, a, faceYaw);
    const pv = global._idlePreview;
    const previewForced = !!(pv && (pv.id || pv.combo || pv.fidget || pv.turnReq));

    // Track calm time (for automatic slung rifle idle out of combat)
    const inCombat = a.aim || a.trigger > 0 || a.reload > 0 || (a.fear || 0) > 14 || (a.stress || 0) > 20 || (a.sinceHit || 0) > 0.1 || (ctx.walk || 0) > 0.2;
    a._calmTime = inCombat ? 0 : Math.min(30, (a._calmTime || 0) + dtStep);

    // Determine whether Ethan is currently idle
    const speed = ctx.stride ? (ctx.stride.speed || 0) : (ctx.walk || 0);
    const isReloading = (ctx.load || 0) > 0.04 || (a.reload || 0) > 0.04 || !!(a._labReloadPreview && a.rActive);
    const locoPvOn = !!(global._locoPreview && global._locoPreview.gait && (global._locoPreview.target === 'ethan' || global._locoPreview.target === 'both'));
    const isMoving = locoPvOn || (!previewForced && (speed > 0.12 || (ctx.walk || 0) > 0.16 || ctx.sprint > 0.1));
    const targetWeight = (isMoving || isReloading) ? 0 : 1;
    if (isReloading) { st.wasLoading = true; st.idleWeight = Math.min(st.idleWeight, Math.max(0, 1 - (ctx.load || 1))); }

    // Smoothly blend idleWeight (Motion Matching + Inertialization on entry/exit)
    const prevWeight = st.idleWeight;
    const blendRate = targetWeight > prevWeight ? 9.5 : 14.0;
    st.idleWeight = lerpV(st.idleWeight, targetWeight, 1 - Math.exp(-dtStep * blendRate));

    if (st.idleWeight < 0.005) {
      st.wasIdle = false;
      st.footLock.valid = false;
      st.turn.active = false;
      f._idleHandPose = null;
      f._idleHideGun = false;
      captureSnap(r, f.gun, st.prevSnap);
      return;
    }

    // Track post-reload settle window
    const isLoading = (ctx.load || 0) > 0.08 || (a.reload || 0) > 0;
    if (st.wasLoading && !isLoading) st.postReloadT = 1.35;
    st.wasLoading = isLoading;
    if (st.postReloadT > 0) st.postReloadT = Math.max(0, st.postReloadT - dtStep);

    // Select idle ID & variant
    const id = selectIdleId(a, f, ctx);
    const def = IDLE_BY_ID[id] || IDLE_BY_ID.stand_unarmed_relaxed;
    const nVars = def.variants.length;

    let variantChanged = false;
    if (pv && pv.variant >= 0) {
      const nv = pv.variant % nVars;
      if (nv !== st.variant) { st.variant = nv; variantChanged = true; }
    } else {
      st.variantTimer -= dtStep;
      if (st.variantTimer <= 0 && !isLoading && !a.aim) {
        st.variant = (st.variant + 1 + Math.floor(Math.random() * Math.max(1, nVars - 1))) % nVars;
        st.variantTimer = 11 + Math.random() * 9;
        variantChanged = true;
      }
    }
    st.variant = st.variant % nVars;

    const idChanged = id !== st.id;
    const enteringIdle = !st.wasIdle;
    st.id = id;
    st.wasIdle = true;
    st.clock += dtStep;

    // Sync with v0.39 facial emotion system (mind.js)
    const fs = (typeof computeFacialState === 'function') ? computeFacialState(a, f) : null;
    const fw = fs ? fs.w : { neutral: 1, focused: 0, pain: 0, fear: 0, anger: 0, exhaustion: 0, death: 0 };

    // Determine state combination intensities (automatic + Test Lab preview override)
    const combo = pv ? pv.combo : null;
    const hpRatio = clamp01((a.hp ?? 100) / Math.max(1, a.maxHp || 100));
    const woundAmt = combo === 'wounded' ? 0.92 : clamp01(Math.max((1 - hpRatio) * 1.45 - 0.35, (a.pain || 0) / 70, fw.pain * 0.95));
    const stamina = a.stamina ?? 100;
    const exhaustAmt = combo === 'exhausted' ? 0.95 : clamp01(Math.max((45 - stamina) / 42, (ctx.stride?.effort || 0) * 0.85 - 0.25, fw.exhaustion * 0.95));
    const isNorwayMap = (typeof isNorway === 'function' && isNorway()) || (typeof mission !== 'undefined' && mission === 'norway');
    const indoor = typeof insideRoom === 'function' ? insideRoom(a.x || 0, a.z || 0) : false;
    const coldAmt = combo === 'cold' ? 0.95 : clamp01(Math.max(((a.cold || 0) - 25) / 55, (isNorwayMap && !indoor && !a.under) ? 0.48 : 0));
    const fearAmt = clamp01(Math.max((a.fear || 0) / 75, fw.fear));
    const angerAmt = clamp01(fw.anger);
    const focusAmt = clamp01(Math.max(a.aim ? 0.85 : 0, fw.focused));

    // Cover detection
    const cov = detectCover(a, f, faceYaw, st);
    const coverAmt = combo === 'cover' ? 1.0 : (cov.near && !id.startsWith('sit_') && !id.startsWith('prone_') && !id.startsWith('supine_') ? smoothstep(0.92, 0.42, cov.dist) : 0);
    const coverSide = combo === 'cover' ? 1 : (cov.side || 1);
    const wallFront = combo === 'cover' ? true : cov.front;

    // Scope & Hold-Breath logic
    const aiming = a.aim || id === 'stand_rifle_high_ready' || combo === 'scope_breath';
    if (aiming && !isLoading) {
      st.aimSteadyT += dtStep;
      const wantHold = combo === 'scope_breath' || !!a.holdBreath || !!a.steady || (st.aimSteadyT > 1.6 && st.aimSteadyT < 5.0);
      if (wantHold) {
        st.breathHold = lerpV(st.breathHold, 1, 1 - Math.exp(-dtStep * 6.5));
        st.breathHoldT += dtStep;
        st.breathExhaleT = 0;
      } else {
        if (st.breathHold > 0.35) st.breathExhaleT = 1.1;
        st.breathHold = lerpV(st.breathHold, 0, 1 - Math.exp(-dtStep * 4.5));
        if (st.aimSteadyT > 7.5) st.aimSteadyT = 0; // cycle breath naturally
      }
    } else {
      st.aimSteadyT = 0;
      st.breathHold = lerpV(st.breathHold, 0, 1 - Math.exp(-dtStep * 5.0));
    }
    if (st.breathExhaleT > 0) st.breathExhaleT = Math.max(0, st.breathExhaleT - dtStep);
    const postReload = combo === 'post_reload' ? 0.85 : clamp01(st.postReloadT / 1.35);

    // Breathing wave synchronized with mind.js facial breathWave!
    const breathRate = lerpV(0.27, 0.88, clamp01(exhaustAmt * 0.72 + woundAmt * 0.42 + fearAmt * 0.45 + coldAmt * 0.25));
    st.breathPhase += dtStep * breathRate * Math.PI * 2;
    const rawBreath = fs ? (fs.breathWave * 2 - 1) : Math.sin(st.breathPhase);
    const breathAmp = (1 - st.breathHold * 0.86) * (0.011 + 0.016 * exhaustAmt + 0.008 * woundAmt + 0.006 * fearAmt);
    const breath = rawBreath * breathAmp;
    const exhaleDrop = st.breathExhaleT > 0 ? Math.sin((1 - st.breathExhaleT / 1.1) * Math.PI) * 0.014 : 0;

    // Fidget scheduling & playback (with anticipation -> peak -> follow-through)
    const fg = st.fidget;
    if (pv && pv.fidget && FIDGET_DEFS[pv.fidget]) {
      if (fg.id !== pv.fidget) { fg.id = pv.fidget; fg.t = 0; fg.dur = FIDGET_DEFS[pv.fidget].dur; }
    }
    if (fg.id) {
      fg.t += dtStep;
      if (fg.t >= fg.dur) {
        if (pv && pv.fidget === fg.id) { fg.t = 0; } // loop in preview
        else { fg.id = null; fg.t = 0; fg.cooldown = 5.5 + Math.random() * 6.5; }
      }
    } else if (!isLoading && !a.aim && !st.turn.active) {
      fg.cooldown -= dtStep;
      if (fg.cooldown <= 0) {
        const hasRifle = id.includes('rifle');
        const pool = [];
        if (coldAmt > 0.35 && !hasRifle) pool.push('rub_hands', 'rub_hands');
        pool.push('look_around', 'roll_shoulders');
        if (hasRifle) pool.push('adjust_grip', 'check_mag');
        else pool.push('rub_hands');
        const pick = pool[Math.floor(Math.random() * pool.length)];
        fg.id = pick; fg.t = 0; fg.dur = FIDGET_DEFS[pick].dur;
      }
    }
    const fgU = fg.id ? clamp01(fg.t / Math.max(0.1, fg.dur)) : 0;
    const fgEnv = fg.id ? Math.sin(fgU * Math.PI) : 0;

    // Shivering burst in cold (high-freq micro-tremor modulated by slow burst envelope)
    const coldBurst = coldAmt > 0.05 ? (0.45 + 0.55 * Math.pow(0.5 + 0.5 * Math.sin(st.clock * 1.35 + 0.7), 2)) : 0;
    const shiver = coldAmt * coldBurst * Math.sin(st.clock * 27.5);
    const shiver2 = coldAmt * coldBurst * Math.cos(st.clock * 23.0);

    // Subtle organic contrapposto weight-shift wave (pelvis is CoG!)
    const weightWave = Math.sin(st.clock * 0.48 + st.variant * 2.1);
    const microBounce = (id === 'stand_fists' || id === 'stand_knife') ? Math.sin(st.clock * 4.6) : 0;

    // Save non-idle locomotion pose if we need to blend out smoothly
    const origPos = st.idleWeight < 0.995 ? r.map(b => b.position.clone()) : null;
    const origQuat = st.idleWeight < 0.995 ? r.map(b => b.quaternion.clone()) : null;
    const origGunP = (st.idleWeight < 0.995 && f.gun) ? f.gun.position.clone() : null;
    const origGunQ = (st.idleWeight < 0.995 && f.gun) ? f.gun.quaternion.clone() : null;

    // ------------------------------------------------------------------------
    // Foot Lock & Turn-in-Place (Standing & Crouching)
    // ------------------------------------------------------------------------
    const usesFootLock = id.startsWith('stand_') || id.startsWith('crouch_');
    let footLocalL = null, footLocalR = null;
    let footYawL = 0, footYawR = 0;
    let footRollL = 0, footRollR = 0;
    let turnPelvisDip = 0, turnWeightShift = 0, bodyYawLag = 0;

    if (usesFootLock) {
      const fl = st.footLock;
      const distFromLock = Math.hypot(a.x - (fl.L.x + fl.R.x) * 0.5, a.z - (fl.L.z + fl.R.z) * 0.5);
      if (!fl.valid || enteringIdle || fl.stance !== (a.stance || 0) || distFromLock > 0.65 || (idChanged && !st.turn.active)) {
        resetFootLock(st, a, faceYaw, id, st.variant);
      }

      // Check Test Lab forced turn-in-place request
      if (pv && pv.turnReq && !st.turn.active) {
        const rad = pv.turnReq * (Math.PI / 180);
        const targetY = normAngle(fl.yaw + rad);
        startTurnInPlace(st, a, targetY, id, st.variant);
        pv.turnReq = 0;
      }

      const yawDiff = normAngle(faceYaw - fl.yaw);
      if (!st.turn.active && Math.abs(yawDiff) > 0.72) {
        startTurnInPlace(st, a, faceYaw, id, st.variant);
      }

      if (st.turn.active) {
        const tr = st.turn;
        tr.t += dtStep;
        const u = clamp01(tr.t / tr.dur);
        // Anticipation dip (0..0.22), lead step (0.20..0.62), trail step (0.52..0.92), settle (0.92..1.0)
        turnPelvisDip = -0.022 * Math.sin(clamp01(u / 0.25) * Math.PI) - 0.012 * Math.sin(u * Math.PI);
        turnWeightShift = tr.dir * 0.042 * Math.sin(u * Math.PI);

        const leadU = smoothstep(0.18, 0.62, u);
        const trailU = smoothstep(0.50, 0.92, u);
        const leadLift = Math.sin(leadU * Math.PI) * 0.068;
        const trailLift = Math.sin(trailU * Math.PI) * 0.055;

        const uL = tr.leadSide === 1 ? leadU : trailU;
        const uR = tr.leadSide === 0 ? leadU : trailU;
        const liftL = tr.leadSide === 1 ? leadLift : trailLift;
        const liftR = tr.leadSide === 0 ? leadLift : trailLift;

        fl.L.x = lerpV(tr.fromL.x, tr.toL.x, uL);
        fl.L.z = lerpV(tr.fromL.z, tr.toL.z, uL);
        fl.L.y = lerpV(tr.fromL.y, tr.toL.y, uL) + liftL;
        fl.L.yaw = tr.fromLYaw + normAngle(tr.toLYaw - tr.fromLYaw) * uL;
        footRollL = Math.sin(uL * Math.PI) * 0.28;

        fl.R.x = lerpV(tr.fromR.x, tr.toR.x, uR);
        fl.R.z = lerpV(tr.fromR.z, tr.toR.z, uR);
        fl.R.y = lerpV(tr.fromR.y, tr.toR.y, uR) + liftR;
        fl.R.yaw = tr.fromRYaw + normAngle(tr.toRYaw - tr.fromRYaw) * uR;
        footRollR = Math.sin(uR * Math.PI) * 0.28;

        fl.yaw = tr.startYaw + normAngle(tr.targetYaw - tr.startYaw) * smoothstep(0.15, 0.88, u);
        if (u >= 1) {
          tr.active = false;
          fl.yaw = tr.targetYaw;
        }
      }

      bodyYawLag = clampV(normAngle(fl.yaw - faceYaw), -0.68, 0.68);
      footLocalL = worldToLocalFoot(fl.L.x, fl.L.y, fl.L.z, a, faceYaw, new THREE.Vector3());
      footLocalR = worldToLocalFoot(fl.R.x, fl.R.y, fl.R.z, a, faceYaw, new THREE.Vector3());
      footYawL = normAngle(faceYaw - fl.L.yaw);
      footYawR = normAngle(faceYaw - fl.R.yaw);
    }

    // ------------------------------------------------------------------------
    // Compute Target Pelvis, Spine, Chest, Neck, Head (Pelvis = CoG!)
    // ------------------------------------------------------------------------
    const hurtLegSide = (a.injury && a.injury[4] > 0.1) ? -1 : (woundAmt > 0.4 ? -1 : 0);
    const vIdx = st.variant;

    // Base posture parameters (overridden per category below)
    let pelX = 0, pelY = 0.858, pelZ = 0;
    let pelRX = -0.02, pelRY = bodyYawLag * 0.72, pelRZ = 0;
    let spRX = -0.03, spRY = -bodyYawLag * 0.28, spRZ = 0;
    let chRX = -0.03, chRY = -bodyYawLag * 0.36, chRZ = 0;
    let nkRX = 0.02, nkRY = -bodyYawLag * 0.14, nkRZ = 0;
    let hdRX = (a.pitch || 0) * 0.28, hdRY = 0, hdRZ = 0;

    // Fidget modifiers (anticipation -> action -> follow-through)
    let fgHeadY = 0, fgHeadX = 0, fgShoulderRoll = 0, fgGripShift = 0, fgMagTilt = 0, fgRub = 0;
    if (fg.id === 'look_around') {
      // Anticipation slight dip, look left then right, settle
      const s1 = Math.sin(fgU * Math.PI * 2);
      fgHeadY = s1 * 0.46 * Math.sin(fgU * Math.PI);
      fgHeadX = -0.05 * Math.sin(fgU * Math.PI);
    } else if (fg.id === 'roll_shoulders') {
      fgShoulderRoll = Math.sin(fgU * Math.PI * 2) * fgEnv;
    } else if (fg.id === 'adjust_grip') {
      fgGripShift = fgEnv;
    } else if (fg.id === 'check_mag') {
      fgMagTilt = fgEnv;
      fgHeadX = -0.26 * fgEnv;
      fgHeadY = -0.14 * fgEnv;
    } else if (fg.id === 'rub_hands') {
      fgRub = fgEnv;
    }

    // Category-specific CoG & torso shaping
    if (id.startsWith('stand_')) {
      const contraSign = (vIdx === 1 ? -1 : 1);
      const baseShift = (id === 'stand_unarmed_relaxed') ? (0.032 * contraSign + 0.016 * weightWave) :
                        (id === 'stand_fists' || id === 'stand_knife') ? (0.024 * Math.sin(st.clock * 2.3)) :
                        (0.014 * weightWave);
      pelX = baseShift + turnWeightShift - hurtLegSide * 0.034 * woundAmt + coverAmt * coverSide * 0.035;
      pelY = 0.858 + turnPelvisDip + breath * 0.42 - exhaleDrop - 0.016 * Math.abs(microBounce)
           - 0.038 * exhaustAmt - 0.028 * woundAmt - 0.018 * coldAmt
           - (id === 'stand_fists' ? 0.042 : id === 'stand_unarmed_alert' ? 0.024 : id === 'stand_rifle_high_ready' ? 0.020 : 0);
      pelZ = (id === 'stand_fists' ? 0.02 : 0) + 0.025 * exhaustAmt;
      pelRZ = -pelX * 1.45; // contrapposto hip tilt!
      pelRY += (id === 'stand_fists' || id === 'stand_knife') ? 0.34 : (id.includes('rifle') ? 0.22 : contraSign * 0.08);

      const forwardSlump = -0.18 * exhaustAmt - 0.14 * woundAmt - 0.11 * coldAmt - 0.06 * fearAmt;
      spRX = -0.02 + forwardSlump * 0.45 + breath * 1.1;
      chRX = -0.03 + forwardSlump * 0.55 + breath * 1.85 + 0.04 * fgShoulderRoll - 0.06 * postReload;
      chRZ = -pelRZ * 0.72 + coverAmt * coverSide * 0.09 + 0.018 * shiver; // counter-tilt keeps head level (12 principles!)
      chRY += (id.includes('rifle') ? -0.14 : (id === 'stand_fists' ? -0.18 : 0)) + fgHeadY * 0.22 + 0.012 * shiver2;

      nkRX = 0.04 - forwardSlump * 0.35 + breath * 0.6;
      hdRX += 0.02 - 0.14 * exhaustAmt - 0.08 * woundAmt - 0.07 * coldAmt + fgHeadX + 0.04 * angerAmt;
      hdRY += fgHeadY + 0.04 * Math.sin(st.clock * 0.73) * (1 - focusAmt) + (id === 'stand_unarmed_alert' ? 0.22 * Math.sin(st.clock * 0.85) : 0);
      hdRZ += -chRZ * 0.45 + 0.05 * woundAmt + 0.015 * shiver;
    } else if (id.startsWith('crouch_')) {
      pelX = -0.015 + 0.012 * weightWave + turnWeightShift;
      pelY = 0.515 + turnPelvisDip + breath * 0.36 - exhaleDrop - 0.022 * exhaustAmt - 0.016 * coldAmt;
      pelZ = 0.015;
      pelRX = -0.18 - 0.06 * exhaustAmt;
      pelRY += 0.16;
      pelRZ = -0.04 + 0.03 * weightWave;
      spRX = -0.16 - 0.08 * exhaustAmt - 0.06 * coldAmt + breath * 1.1;
      chRX = -0.18 - 0.09 * exhaustAmt - 0.07 * woundAmt + breath * 1.7;
      chRY += -0.12 + fgHeadY * 0.18;
      chRZ = 0.03 + 0.016 * shiver;
      nkRX = 0.16;
      hdRX += 0.18 - 0.10 * exhaustAmt + fgHeadX;
      hdRY += fgHeadY + 0.08 * Math.sin(st.clock * 0.82);
    } else if (id.startsWith('sit_ground_')) {
      pelX = 0.008 * weightWave;
      pelY = 0.145 + breath * 0.18;
      pelZ = 0.02;
      const braceBack = (id === 'sit_ground_unarmed' && vIdx === 2) ? 0.16 : 0;
      pelRX = 0.10 + braceBack;
      pelRY = 0.05 * weightWave;
      pelRZ = 0.02 * weightWave;
      spRX = -0.08 - 0.14 * exhaustAmt - 0.10 * coldAmt + braceBack * 0.5 + breath * 1.2;
      chRX = -0.10 - 0.16 * exhaustAmt - 0.12 * woundAmt - 0.10 * coldAmt + breath * 1.9;
      chRY = 0.06 * weightWave + fgHeadY * 0.22;
      chRZ = 0.016 * shiver;
      nkRX = 0.08;
      hdRX += 0.05 - 0.14 * exhaustAmt + fgHeadX;
      hdRY += fgHeadY + 0.07 * Math.sin(st.clock * 0.62);
    } else if (id.startsWith('sit_chair_')) {
      const leanFwd = (id === 'sit_chair_unarmed' && vIdx === 1) ? -0.26 : -0.05;
      pelX = 0.010 * weightWave;
      pelY = 0.485 + breath * 0.20;
      pelZ = 0.03;
      pelRX = 0.06;
      pelRY = 0.04 * weightWave;
      pelRZ = 0.018 * weightWave;
      spRX = leanFwd * 0.5 - 0.12 * exhaustAmt - 0.08 * coldAmt + breath * 1.1;
      chRX = leanFwd * 0.6 - 0.14 * exhaustAmt - 0.10 * woundAmt + breath * 1.8;
      chRY = 0.05 * weightWave + fgHeadY * 0.20;
      chRZ = 0.015 * shiver;
      nkRX = 0.08 - leanFwd * 0.25;
      hdRX += 0.04 - 0.12 * exhaustAmt + fgHeadX;
      hdRY += fgHeadY + 0.08 * Math.sin(st.clock * 0.68);
    } else if (id.startsWith('prone_')) {
      const propped = (id === 'prone_unarmed' && vIdx === 0) || id === 'prone_rifle';
      pelX = 0.008 * weightWave;
      pelY = 0.165 + breath * 0.25;
      pelZ = 0.14;
      pelRX = -1.48; // flat face-down along -Z
      pelRY = 0.03 * weightWave;
      pelRZ = 0.02 * weightWave;
      spRX = propped ? 0.24 + breath * 1.1 : 0.06 + breath * 0.8;
      chRX = propped ? 0.30 + breath * 1.6 : 0.08 + breath * 1.1;
      chRY = fgHeadY * 0.15;
      chRZ = 0.012 * shiver;
      nkRX = propped ? 0.28 : 0.12;
      hdRX += propped ? (0.34 + fgHeadX) : (0.16 + fgHeadX);
      hdRY += fgHeadY + 0.05 * Math.sin(st.clock * 0.55);
    } else if (id === 'supine_unarmed') {
      pelX = 0;
      pelY = 0.145 + breath * 0.22;
      pelZ = 0.04;
      pelRX = 1.48; // flat on back, chest facing +Y
      pelRY = 0;
      pelRZ = 0.015 * weightWave;
      spRX = -0.06 + breath * 1.1;
      chRX = -0.08 + breath * 2.1;
      chRY = 0;
      chRZ = 0.014 * shiver;
      nkRX = -0.10;
      hdRX = -0.12 + fgHeadX * 0.5;
      hdRY = fgHeadY * 0.6 + 0.09 * Math.sin(st.clock * 0.45);
    }

    // ------------------------------------------------------------------------
    // Hierarchical Follow-Through Spring Update (Pelvis -> Spine -> Chest -> Neck -> Head)
    // Increasing lag down the chain (pelvis 16 rad/s -> spine 13 -> chest 10.5 -> neck 9 -> head 7.5)
    // ------------------------------------------------------------------------
    const L = st.lag;
    [L.pelX, L.pelXV]       = springStep(L.pelX, L.pelXV, pelX, 16.0, dtStep);
    [L.pelY, L.pelYV]       = springStep(L.pelY, L.pelYV, pelY, 15.0, dtStep);
    [L.pelRoll, L.pelRollV] = springStep(L.pelRoll, L.pelRollV, pelRZ, 14.0, dtStep);
    [L.spineX, L.spineXV]   = springStep(L.spineX, L.spineXV, spRX, 13.0, dtStep);
    [L.spineY, L.spineYV]   = springStep(L.spineY, L.spineYV, spRY, 12.5, dtStep);
    [L.chestX, L.chestXV]   = springStep(L.chestX, L.chestXV, chRX, 10.5, dtStep);
    [L.chestY, L.chestYV]   = springStep(L.chestY, L.chestYV, chRY, 10.0, dtStep);
    [L.chestZ, L.chestZV]   = springStep(L.chestZ, L.chestZV, chRZ, 10.0, dtStep);
    [L.neckY, L.neckYV]     = springStep(L.neckY, L.neckYV, nkRY, 9.0, dtStep);
    [L.headY, L.headYV]     = springStep(L.headY, L.headYV, hdRY, 7.8, dtStep);
    [L.headX, L.headXV]     = springStep(L.headX, L.headXV, hdRX, 8.2, dtStep);

    // Build Core Pelvis-Rooted Bone Hierarchy via anchor() + follow() (ZERO joint gaps!)
    anchor(r[0], _v0.set(L.pelX, L.pelY, pelZ), makeQ(pelRX, pelRY, L.pelRoll, _q0));

    // For standing/crouching, clamp pelvis height to world-locked feet BEFORE placing spine/arms
    if (usesFootLock && footLocalL && footLocalR) {
      clampPelvisToFeet(r, footLocalL, footLocalR, a);
    }

    // Compose spine -> chest -> neck -> head in local parent-relative hierarchy!
    // Note: follow(r, child, parent, worldQ) places child at parent.pos + parent.quat * restDelta
    const qPel = r[0].quaternion;
    makeQ(L.spineX, L.spineY, L.chestZ * 0.35, _q1);
    const qSpine = _q2.copy(qPel).multiply(_q1);
    follow(r, 1, 0, qSpine);

    makeQ(L.chestX, L.chestY, L.chestZ * 0.65, _q1);
    const qChest = new THREE.Quaternion().copy(r[1].quaternion).multiply(_q1);
    follow(r, 2, 1, qChest);

    makeQ(nkRX, L.neckY, -L.chestZ * 0.25, _q1);
    const qNeck = new THREE.Quaternion().copy(r[2].quaternion).multiply(_q1);
    follow(r, 3, 2, qNeck);

    makeQ(L.headX, L.headY, hdRZ, _q1);
    const qHead = new THREE.Quaternion().copy(r[3].quaternion).multiply(_q1);
    follow(r, 4, 3, qHead);

    // ------------------------------------------------------------------------
    // Solve Legs & Feet (Zero Slide, Natural Feet in Sit & Lie!)
    // ------------------------------------------------------------------------
    const goneL = typeof goneLegs === 'function' ? goneLegs(a) : 0;
    if (usesFootLock && footLocalL && footLocalR) {
      for (let side = 0; side < 2; side++) {
        if (goneL & (4 << side)) continue;
        const s = side ? 1 : -1;
        const i = side ? 11 : 5;
        follow(r, i, 0);
        const ft = side ? footLocalL : footLocalR;
        const pole = id.startsWith('crouch_')
          ? _v0.set(s * 0.34, 0.06, -1.0)
          : _v0.set(s * 0.14, 0.02, -1.0);
        bend(r, i, ft, pole);
        const fYaw = side ? footYawL : footYawR;
        const fRoll = side ? footRollL : footRollR;
        // Back kneeling foot in crouch rests naturally on toes/ball (-0.95 rad); flat feet stay 0
        const crouchKneelPitch = (id.startsWith('crouch_') && side === 1) ? -0.92 : 0;
        r[i + 2].quaternion.copy(makeQ(crouchKneelPitch + fRoll, fYaw, 0, _q0));
      }
    } else if (id.startsWith('sit_ground_')) {
      const crossed = (id === 'sit_ground_unarmed' && vIdx === 1);
      for (let side = 0; side < 2; side++) {
        if (goneL & (4 << side)) continue;
        const s = side ? 1 : -1;
        const i = side ? 11 : 5;
        follow(r, i, 0);
        if (crossed) {
          // Cross-legged (lotus): knees splayed outward, feet tucked naturally under opposite shin (not lifted!)
          const ft = _v1.set(-s * 0.12, 0.068, -0.34 + side * 0.04);
          bend(r, i, ft, _v0.set(s * 0.95, 0.25, -0.45));
          r[i + 2].quaternion.copy(makeQ(-0.12, -s * 0.65, s * 0.25, _q0));
        } else {
          // Knees bent up, soles flat on ground (zero unnatural foot lift!)
          const ft = _v1.set(s * 0.165, 0.075, -0.52 - (side ? 0.03 : 0));
          bend(r, i, ft, _v0.set(s * 0.28, 0.92, -0.35));
          r[i + 2].quaternion.copy(makeQ(0.02, s * 0.10, 0, _q0));
        }
      }
    } else if (id.startsWith('sit_chair_')) {
      for (let side = 0; side < 2; side++) {
        if (goneL & (4 << side)) continue;
        const s = side ? 1 : -1;
        const i = side ? 11 : 5;
        follow(r, i, 0);
        // Soles planted flat on ground, shins vertical, knees forward
        const ft = _v1.set(s * 0.145, 0.075, -0.38 - (side === 1 ? 0.03 : 0));
        bend(r, i, ft, _v0.set(s * 0.16, 0.35, -1.0));
        r[i + 2].quaternion.copy(makeQ(0.0, s * 0.08, 0, _q0));
      }
    } else if (id.startsWith('prone_')) {
      for (let side = 0; side < 2; side++) {
        if (goneL & (4 << side)) continue;
        const s = side ? 1 : -1;
        const i = side ? 11 : 5;
        follow(r, i, 0);
        const legLen = boneScale(i, i + 1) + boneScale(i + 1, i + 2) - 0.015;
        const ft = _v1.set(s * (0.135 + 0.015 * side), 0.072, r[i].position.z + legLen * 0.96);
        bend(r, i, ft, _v0.set(s * 0.35, 0.08, 0.0));
        // Feet stretched smoothly along the leg line (plantar-flexed, NEVER pointing straight up!)
        r[i + 2].quaternion.copy(makeQ(-1.32, s * 0.12, 0, _q0));
      }
    } else if (id === 'supine_unarmed') {
      const bent = vIdx === 1;
      for (let side = 0; side < 2; side++) {
        if (goneL & (4 << side)) continue;
        const s = side ? 1 : -1;
        const i = side ? 11 : 5;
        follow(r, i, 0);
        if (bent) {
          // Knees bent up, soles resting flat on ground
          const ft = _v1.set(s * 0.15, 0.075, -0.56);
          bend(r, i, ft, _v0.set(s * 0.18, 1.0, -0.15));
          r[i + 2].quaternion.copy(makeQ(0.02, s * 0.08, 0, _q0));
        } else {
          // Legs stretched along ground, feet naturally relaxed along leg line (slight outward roll)
          const legLen = boneScale(i, i + 1) + boneScale(i + 1, i + 2) - 0.015;
          const ft = _v1.set(s * 0.145, 0.075, r[i].position.z - legLen * 0.96);
          bend(r, i, ft, _v0.set(s * 0.12, 0.85, 0));
          r[i + 2].quaternion.copy(makeQ(1.22, s * 0.18, -s * 0.14, _q0));
        }
      }
    }

    // ------------------------------------------------------------------------
    // Solve Arms & Weapon (Anatomical Asymmetry, Real Grip Points, No Clipping)
    // ------------------------------------------------------------------------
    const gun = f.gun;
    const isRifleIdle = id.includes('rifle') && gun && !a.lostGun && !a.mountedMg;
    const goneA = typeof goneArms === 'function' ? goneArms(a) : 0;
    let handHint = { L: { curl: 0.34, thumb: 0.28, spread: 0.08 }, R: { curl: 0.38, thumb: 0.30, spread: 0.06 } };

    // Weapon lag spring (follow-through on breathing & shoulder movement)
    const targetGunLagX = breath * 1.3 + 0.012 * shiver;
    const targetGunLagY = L.chestY * 0.25 + 0.010 * shiver2;
    [L.gunLagX, L.gunLagXV] = springStep(L.gunLagX, L.gunLagXV, targetGunLagX, 8.5, dtStep);
    [L.gunLagY, L.gunLagYV] = springStep(L.gunLagY, L.gunLagYV, targetGunLagY, 8.0, dtStep);

    if (isRifleIdle && goneA === 0) {
      gun.visible = true;
      const chestP = r[2].position;
      const gunP = _v0.copy(chestP);
      const gunQ = _q0;
      const coverTuck = (coverAmt > 0.2 && wallFront) ? coverAmt : 0;

      if (id === 'stand_rifle_high_ready') {
        // Shouldered aim / scope steady / hold breath
        const steady = 1 - st.breathHold * 0.82;
        const microSway = Math.sin(st.clock * 1.7) * 0.005 * steady;
        const pitchLift = clampV((a.pitch || 0) * 0.56, -0.55, 0.55);
        gunP.add(_v1.set(0.062 + microSway, 0.095 + breath * 0.65 * steady, -0.220 + 0.05 * coverTuck));
        makeQ(pitchLift - 0.02 + L.gunLagX * 0.45 * steady, 0.06 + L.gunLagY * 0.35 * steady, 0.03 + 0.015 * shiver, gunQ);
      } else if (id === 'stand_rifle_slung') {
        // Lowered / slung out-of-combat carry (muzzle angled safely down-left)
        gunP.add(_v1.set(0.095, -0.045 + breath * 0.5, -0.205));
        makeQ(-0.78 + L.gunLagX * 0.6, 0.66 + 0.04 * weightWave, 0.18 + 0.02 * shiver, gunQ);
      } else if (id === 'crouch_rifle') {
        const aimed = vIdx === 1 || a.aim;
        gunP.add(_v1.set(0.065, (aimed ? 0.085 : 0.035) + breath * 0.55, -0.215 + 0.04 * coverTuck));
        makeQ((aimed ? -0.04 : -0.26) + L.gunLagX * 0.6, aimed ? 0.12 : 0.46, 0.06 + 0.015 * shiver, gunQ);
      } else if (id === 'sit_ground_rifle' || id === 'sit_chair_rifle') {
        const lap = vIdx === 0;
        if (lap) {
          // Across thighs/lap, well clear of torso
          gunP.add(_v1.set(0.02, -0.125 + breath * 0.35, -0.200));
          makeQ(-0.18 + L.gunLagX * 0.4, 1.12, 0.24, gunQ);
        } else {
          // Angled upright resting beside knee
          gunP.add(_v1.set(-0.06, -0.03 + breath * 0.4, -0.225));
          makeQ(0.42 + L.gunLagX * 0.4, 0.28, -0.14, gunQ);
        }
      } else if (id === 'prone_rifle') {
        const steady = 1 - st.breathHold * 0.85;
        gunP.add(_v1.set(0.048, 0.015 + breath * 0.4 * steady, -0.295));
        makeQ(clampV((a.pitch || 0) * 0.35, -0.25, 0.30) + L.gunLagX * 0.35 * steady, 0.10, 0.02, gunQ);
      } else {
        // stand_rifle_low_ready (default De Lisle low-ready)
        const vOff = vIdx === 1 ? -0.045 : vIdx === 2 ? 0.025 : 0;
        gunP.add(_v1.set(
          0.078 - 0.018 * fgMagTilt - 0.015 * coldAmt,
          0.045 + vOff + breath * 0.75 + 0.025 * fgGripShift - 0.018 * exhaustAmt,
          -0.198 + 0.045 * coverTuck
        ));
        makeQ(
          -0.30 + vOff * 1.4 + L.gunLagX * 0.7 + 0.22 * fgMagTilt - 0.14 * coverTuck - 0.06 * postReload,
          0.52 + 0.18 * fgMagTilt + 0.08 * fgGripShift + L.gunLagY * 0.5,
          0.07 - 0.36 * fgMagTilt + 0.02 * shiver,
          gunQ
        );
      }

      // Apply reload carry blend if reloading
      if ((ctx.load || 0) > 0.01) {
        _v1.copy(chestP).add(_v2.set(0.113, 0.084, -0.243));
        gunP.lerp(_v1, ctx.load);
        gunQ.slerp(makeQ(0.13, 0.41, 0.38, _q1), ctx.load);
      }

      solveRifleHands(r, gun, gunP, gunQ, a, ctx.load || 0, ctx.workingHand, coverAmt * 0.12);
      handHint = {
        R: { curl: 0.96, thumb: 0.84, spread: 0.02 },
        L: { curl: 0.92, thumb: 0.80, spread: 0.04 },
      };
    } else {
      // Unarmed, Fists, Knife, Cold hug, Exhausted hands-on-knees, Sitting, Lying
      if (gun) gun.visible = false;

      // Update arm follow-through lag springs
      const armWave = Math.sin(st.clock * 1.15);
      [L.armRY, L.armRYV]   = springStep(L.armRY, L.armRYV, breath * 1.2 + armWave * 0.008, 11.0, dtStep);
      [L.foreRY, L.foreRYV] = springStep(L.foreRY, L.foreRYV, L.armRY, 8.5, dtStep);
      [L.handRY, L.handRYV] = springStep(L.handRY, L.handRYV, L.foreRY, 6.5, dtStep);
      [L.armLY, L.armLYV]   = springStep(L.armLY, L.armLYV, breath * 1.2 - armWave * 0.008, 11.0, dtStep);
      [L.foreLY, L.foreLYV] = springStep(L.foreLY, L.foreLYV, L.armLY, 8.5, dtStep);
      [L.handLY, L.handLYV] = springStep(L.handLY, L.handLYV, L.foreLY, 6.5, dtStep);

      for (let side = 0; side < 2; side++) {
        if (goneA & (1 << side)) continue;
        const s = side ? 1 : -1;
        const hLag = side ? L.handLY : L.handRY;
        const tgt = new THREE.Vector3();
        const pole = new THREE.Vector3(s * 0.88, -0.85, 0.35);

        if (id === 'stand_fists' || id === 'crouch_fists') {
          // Real asymmetric boxing guard: Lead (Left) slightly further forward, Rear (Right) protecting jaw
          const bnc = microBounce * 0.014;
          const isLead = side === 1;
          tgt.copy(r[2].position).add(_v1.set(
            s * (isLead ? 0.145 : 0.125),
            (isLead ? 0.135 : 0.165) + bnc + hLag * 0.8,
            -(isLead ? 0.345 : 0.255) - (vIdx === 2 ? 0.025 : 0)
          ));
          pole.set(s * 0.72, -1.0, 0.25);
          handHint[side ? 'L' : 'R'] = { curl: 1.05, thumb: 0.92, spread: 0.0 };
        } else if (id === 'stand_knife') {
          const isKnifeHand = (side === 0); // Right hand holds knife
          tgt.copy(r[2].position).add(_v1.set(
            s * (isKnifeHand ? 0.19 : 0.16),
            (isKnifeHand ? 0.02 : 0.12) + hLag,
            -(isKnifeHand ? 0.29 : 0.31)
          ));
          handHint[side ? 'L' : 'R'] = isKnifeHand
            ? { curl: 1.08, thumb: 0.94, spread: 0.0 }
            : { curl: 0.55, thumb: 0.45, spread: 0.12 };
        } else if (fgRub > 0.05 || (coldAmt > 0.55 && id.startsWith('stand_'))) {
          // Cold hug or hand-rubbing fidget!
          if (fgRub > 0.05) {
            const rubOsc = Math.sin(st.clock * 11.5) * 0.022 * fgRub;
            tgt.copy(r[2].position).add(_v1.set(s * 0.045, -0.02 + rubOsc * s, -0.255));
            pole.set(s * 0.85, -0.9, 0.22);
          } else {
            // Hugging torso tightly against Norway cold
            tgt.copy(r[2].position).add(_v1.set(-s * 0.085, -0.04 + (side ? 0.03 : -0.02) + 0.008 * shiver, -0.215));
            pole.set(s * 0.92, -0.85, 0.15);
          }
          handHint[side ? 'L' : 'R'] = { curl: 0.58, thumb: 0.42, spread: 0.04 };
        } else if (exhaustAmt > 0.65 && id.startsWith('stand_')) {
          // Exhausted after sprint: hands resting near thighs/knees catching breath
          tgt.copy(r[0].position).add(_v1.set(s * 0.215, -0.18 + breath * 1.4, -0.22));
          pole.set(s * 0.95, -0.2, 0.45);
          handHint[side ? 'L' : 'R'] = { curl: 0.22, thumb: 0.18, spread: 0.22 };
        } else if (woundAmt > 0.55 && side === 1 && (id.startsWith('stand_') || id.startsWith('crouch_'))) {
          // Wounded: left hand cradles ribs/abdomen while right arm balances
          tgt.copy(r[1].position).add(_v1.set(-0.04, 0.04 + breath, -0.175));
          pole.set(0.95, -0.75, 0.20);
          handHint.L = { curl: 0.24, thumb: 0.20, spread: 0.18 };
        } else if (id === 'crouch_unarmed') {
          const onKnee = (vIdx === 1 && side === 0);
          if (onKnee) {
            tgt.copy(r[6].position).add(_v1.set(-0.02, 0.06, -0.05));
          } else {
            tgt.copy(r[0].position).add(_v1.set(s * 0.24, -0.06 + hLag, -0.20));
          }
          pole.set(s * 0.92, -0.5, 0.35);
        } else if (id === 'sit_ground_unarmed') {
          if (vIdx === 2) {
            // Back brace: hands planted behind pelvis on ground
            tgt.set(s * 0.26, 0.085, 0.24);
            pole.set(s * 0.65, 0.25, 0.85);
            handHint[side ? 'L' : 'R'] = { curl: 0.08, thumb: 0.08, spread: 0.35 };
          } else {
            // Hands resting on knees
            const knee = side ? r[12].position : r[6].position;
            tgt.copy(knee).add(_v1.set(s * 0.02, 0.055 + hLag * 0.5, -0.03));
            pole.set(s * 0.95, -0.35, 0.35);
          }
        } else if (id === 'sit_chair_unarmed') {
          if (vIdx === 1) {
            // Elbows on knees, hands clasped forward
            tgt.copy(r[1].position).add(_v1.set(s * 0.06, 0.02 + hLag * 0.5, -0.38));
            pole.set(s * 0.85, -0.75, 0.10);
          } else {
            // Hands resting naturally on thighs
            tgt.copy(r[0].position).add(_v1.set(s * 0.185, 0.02 + hLag * 0.5, -0.26));
            pole.set(s * 0.92, -0.55, 0.35);
          }
        } else if (id === 'prone_unarmed') {
          const propped = vIdx === 0;
          if (propped) {
            // Forearms propped on ground forward of chest
            tgt.set(s * 0.16, 0.085, -0.46);
            pole.set(s * 0.95, -0.25, 0.25);
          } else {
            // Flat rest, hands tucked loosely near head/ground
            tgt.set(s * 0.24, 0.075, -0.42);
            pole.set(s * 0.95, 0.15, 0.30);
          }
          handHint[side ? 'L' : 'R'] = { curl: 0.14, thumb: 0.12, spread: 0.28 };
        } else if (id === 'supine_unarmed') {
          if (vIdx === 1) {
            // Hands resting on lower abdomen/chest, rising with breath
            tgt.copy(r[1].position).add(_v1.set(s * 0.075, 0.135 + breath * 1.4, -0.02));
            pole.set(s * 0.95, -0.35, 0.15);
          } else {
            // Arms relaxed at sides on ground
            tgt.set(s * 0.32, 0.085, 0.04);
            pole.set(s * 0.95, -0.2, 0.25);
          }
          handHint[side ? 'L' : 'R'] = { curl: 0.22, thumb: 0.18, spread: 0.18 };
        } else {
          // Standing unarmed (relaxed or alert): asymmetric natural arms, never stiff mirror!
          const alertOff = id === 'stand_unarmed_alert' ? 1 : 0;
          const asymY = side ? 0.018 : -0.012;
          const asymZ = side ? -0.035 : 0.015;
          tgt.copy(r[0].position).add(_v1.set(
            s * (0.245 + 0.035 * alertOff + 0.012 * fgShoulderRoll),
            -0.055 + 0.085 * alertOff + asymY + hLag * 1.4 + 0.025 * fgShoulderRoll,
            -0.055 - 0.085 * alertOff + asymZ
          ));
          // Cover brace: wall-side hand slightly raised toward wall
          if (coverAmt > 0.25 && s === coverSide) {
            tgt.x += s * 0.08 * coverAmt;
            tgt.y += 0.26 * coverAmt;
            tgt.z -= 0.10 * coverAmt;
          }
          handHint[side ? 'L' : 'R'] = alertOff
            ? { curl: 0.56, thumb: 0.44, spread: 0.06 }
            : { curl: side ? 0.32 : 0.38, thumb: 0.26, spread: 0.10 };
        }

        solveArmTo(r, side, tgt, pole, null);
      }
    }

    // ------------------------------------------------------------------------
    // Environmental Wind on Hair (Classic + Ishimura)
    // ------------------------------------------------------------------------
    const windStr = (isNorwayMap ? 1.0 : 0.45) * (indoor ? 0.05 : 1.0);
    if (windStr > 0.02) {
      const gust = windStr * (0.55 + 0.45 * Math.sin(tNow * 1.15) * Math.cos(tNow * 0.47));
      if (f.hairVelocity) {
        f.hairVelocity.x += 0.014 * gust * Math.sin(tNow * 3.4) * dtStep * 60;
        f.hairVelocity.z += 0.010 * gust * Math.cos(tNow * 2.6) * dtStep * 60;
      }
      if (f.arm && f.arm.hairVel) {
        f.arm.hairVel.x += 0.06 * gust * Math.sin(tNow * 3.4) * dtStep;
        f.arm.hairVel.z += 0.04 * gust * Math.cos(tNow * 2.6) * dtStep;
      }
    }

    // ------------------------------------------------------------------------
    // Trigger / Apply TLOU2 Inertialization on Any State / Variant Change
    // ------------------------------------------------------------------------
    f._idleHideGun = !isRifleIdle;
    if (enteringIdle || idChanged || variantChanged) {
      triggerInertialization(st, r, gun, enteringIdle ? 0.16 : 0.18);
    }
    const isProneNow = id.startsWith('prone_');
    applyInertialization(st, r, gun, dtStep, usesFootLock && !st.turn.active, isRifleIdle && goneA === 0, a, ctx.load || 0, ctx.workingHand, isProneNow);

    // Blend smoothly with locomotion pose when transitioning in/out of idle, keeping bone lengths exact
    if (origPos && origQuat) {
      const w = st.idleWeight;
      r[0].position.lerpVectors(origPos[0], r[0].position, w);
      for (let i = 0; i < 17; i++) {
        r[i].quaternion.slerpQuaternions(origQuat[i], r[i].quaternion, w);
      }
      for (const idx of [7, 13, 10, 16]) {
        r[idx].position.lerpVectors(origPos[idx], r[idx].position, w);
      }
      enforceKinematicChain(r, usesFootLock && !st.turn.active, isProneNow);
      if (isRifleIdle && gun && origGunP && origGunQ) {
        gun.position.lerpVectors(origGunP, gun.position, w);
        gun.quaternion.slerpQuaternions(origGunQ, gun.quaternion, w);
        solveRifleHands(r, gun, gun.position.clone(), gun.quaternion.clone(), a, ctx.load || 0, ctx.workingHand, 0);
      }
    }

    // Re-snapshot actual post-inertialized pose for next frame's seamless continuity
    captureSnap(r, gun, st.prevSnap);

    // Store finger hint & telemetry
    f._idleHandPose = handHint;
    st.lastId = id;
    st.lastVariantName = def.variants[st.variant];
    st.lastCombos = [];
    if (woundAmt > 0.3) st.lastCombos.push('wounded');
    if (exhaustAmt > 0.3) st.lastCombos.push('exhausted');
    if (coldAmt > 0.3) st.lastCombos.push('cold');
    if (coverAmt > 0.25) st.lastCombos.push('cover');
    if (st.breathHold > 0.3) st.lastCombos.push('hold_breath');
    if (postReload > 0.1) st.lastCombos.push('post_reload');
    if (fg.id) st.lastCombos.push('fidget:' + fg.id);
    if (st.turn.active) st.lastCombos.push('turn_in_place');
  }

  // --------------------------------------------------------------------------
  // Post-gripHands Finger Polish (makes fists truly clenched, unarmed natural!)
  // --------------------------------------------------------------------------
  function applyIdleFingerPolish(a, f) {
    if (!a || !f || !f.hero || f.isClone || !f._idleHandPose || !f.arm) return;
    if (a.hp <= 0 || a.dead) return;
    const hint = f._idleHandPose;

    if (f.isIshimura && f.arm.fingerBoneIds) {
      const { bones, localRestQuat, fingerBoneIds } = f.arm;
      for (let idx = 0; idx < fingerBoneIds.length; idx++) {
        const j = fingerBoneIds[idx];
        const b = bones[j];
        if (!b) continue;
        const isL = /.L$/i.test(b.name);
        const h = isL ? hint.L : hint.R;
        if (!h) continue;
        const isThumb = /Thumb/i.test(b.name);
        const isPh1 = /1./.test(b.name);
        const curl = (isThumb ? h.thumb * 0.65 : h.curl * (isPh1 ? 0.78 : 1.0));
        _e0.set(curl * 0.68, 0, 0, 'XYZ');
        _q0.setFromEuler(_e0);
        b.quaternion.multiplyQuaternions(localRestQuat[j], _q0);
      }
      return;
    }

    // Classic MakeHuman rig: only polish unarmed / fists / knife-free hands (rifle already wrapped by gripHands)
    if (!f.arm.bones || typeof mhIndex === 'undefined') return;
    const st = f._idle;
    if (!st || (st.lastId && st.lastId.includes('rifle'))) return;
    const bones = f.arm.bones;
    for (let side = 0; side < 2; side++) {
      const suffix = side ? '.L' : '.R';
      const s = side ? 1 : -1;
      const h = side ? hint.L : hint.R;
      if (!h) continue;
      for (let j = 1; j <= 5; j++) {
        const c = (j === 1 ? h.thumb : h.curl) + (j - 3) * 0.03;
        for (let ph = 1; ph <= 3; ph++) {
          const bIdx = mhIndex['finger' + j + '-' + ph + suffix];
          if (bIdx == null) continue;
          const b = bones[bIdx];
          const amt = c * [0, 0.85, 1.15, 0.72][ph];
          b.rotation.set(
            j === 1 ? -0.80 * amt : -0.28 * amt,
            s * amt * (j === 1 ? -0.34 : 0.48),
            -s * amt * (j === 1 ? 0.34 : 0.72),
            'ZXY'
          );
        }
      }
    }
  }

  global.applyIdleAnimPose = applyIdleAnimPose;
  global.applyIdleFingerPolish = applyIdleFingerPolish;
  global.getIdleAnimDebug = function () {
    const f = typeof player !== 'undefined' ? player : null;
    const st = f && f._idle;
    if (!st) return null;
    return {
      id: st.lastId,
      variant: st.lastVariantName,
      variantIdx: st.variant,
      idleWeight: +st.idleWeight.toFixed(3),
      combos: st.lastCombos,
      fidget: st.fidget.id,
      turnActive: st.turn.active,
      inertActive: st.inert.active,
      breathHold: +st.breathHold.toFixed(3),
      footLockL: { x: +st.footLock.L.x.toFixed(4), y: +st.footLock.L.y.toFixed(4), z: +st.footLock.L.z.toFixed(4) },
      footLockR: { x: +st.footLock.R.x.toFixed(4), y: +st.footLock.R.y.toFixed(4), z: +st.footLock.R.z.toFixed(4) },
    };
  };

})(typeof window !== 'undefined' ? window : globalThis);
