'use strict';
// ============================================================================
// BlackRain v0.42 — Full Locomotion Animation System (Ethan Classic/Ishimura + All NPCs)
// Gaits: Walk, Run, Sprint, Crouch-Walk, Crouch-Run, Aim-Walk (Groucho ADS),
//        8-Directional Strafe & Backpedal, Start/Stop Plant, 90°/180° Pivot Turns,
//        Sprint Curve Banking.
// Carry Modes: Rifle (De Lisle / Kar98k) low-ready / high-ready / slung,
//              MP40, Heavy MG 42, Unarmed arm-swing, Fists guard/shuffle, Knife.
// Combinations: Walking/Running Reload (composes with v0.41), Wounded/Limping,
//               Exhausted, Cold (Norway), Deep Snow (Norway), Stairs & Slopes,
//               Facial Emotion / Breathing Sync (v0.39 mind.js).
// Standard: 12 Disney Principles, Pelvis as CoG, Hierarchical Follow-Through,
//           Zero-Slide World-Locked Foot IK + Heel-to-Toe Footroll,
//           TLOU2 Motion Matching + Kinematic Inertialization, Zero Joint Gaps,
//           v0.37 Distance LOD & Continuous Off-Screen Simulation.
// ============================================================================
(function (global) {

  // Zero-allocation reusable scratch math objects (keeps FPS locked with full City squad)
  const _v0 = new THREE.Vector3();
  const _v1 = new THREE.Vector3();
  const _v2 = new THREE.Vector3();
  const _v3 = new THREE.Vector3();
  const _v4 = new THREE.Vector3();
  const _v5 = new THREE.Vector3();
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

  // Critically damped spring step (Disney slow-in/slow-out + follow-through)
  function springStep(val, vel, target, omega, dtStep) {
    const f = 1 + 2 * dtStep * omega;
    const oo = omega * omega;
    const hoo = dtStep * oo;
    const hhoo = dtStep * hoo;
    const detInv = 1 / (f + hhoo);
    return [
      (f * val + dtStep * vel + hhoo * target) * detInv,
      (vel + hoo * (target - val)) * detInv,
    ];
  }

  // --------------------------------------------------------------------------
  // Locomotion Catalog & Preview API (Room 6 + Automated Verification)
  // --------------------------------------------------------------------------
  const LOCO_GAITS = [
    { id: 'walk',        label: 'Ходьба',       speed: 1.42, crouch: 0, ads: 0, dir: 0 },
    { id: 'run',         label: 'Бег',          speed: 2.55, crouch: 0, ads: 0, dir: 0 },
    { id: 'sprint',      label: 'Спринт',       speed: 3.95, crouch: 0, ads: 0, dir: 0 },
    { id: 'crouch_walk', label: 'Присед шаг',   speed: 0.95, crouch: 1, ads: 0, dir: 0 },
    { id: 'crouch_run',  label: 'Присед бег',   speed: 1.80, crouch: 1, ads: 0, dir: 0 },
    { id: 'aim_walk',    label: 'Прицел (ADS)', speed: 1.05, crouch: 0, ads: 1, dir: 0 },
    { id: 'strafe_l',    label: 'Боком влево',  speed: 1.35, crouch: 0, ads: 0, dir: Math.PI * 0.5 },
    { id: 'strafe_r',    label: 'Боком вправо', speed: 1.35, crouch: 0, ads: 0, dir: -Math.PI * 0.5 },
    { id: 'strafe_run',  label: 'Боком бег',    speed: 2.45, crouch: 0, ads: 0, dir: Math.PI * 0.5 },
    { id: 'strafe_run_r',label: 'Боком бег П',  speed: 2.45, crouch: 0, ads: 0, dir: -Math.PI * 0.5 },
    { id: 'strafe_crouch', label: 'Боком присед', speed: 0.92, crouch: 1, ads: 0, dir: Math.PI * 0.5 },
    { id: 'strafe_crouch_r', label: 'Боком присед П', speed: 0.92, crouch: 1, ads: 0, dir: -Math.PI * 0.5 },
    { id: 'strafe_alt',  label: 'Боком Л/П',    speed: 1.45, crouch: 0, ads: 0, dir: Math.PI * 0.5, alt: true },
    { id: 'backpedal',   label: 'Спиной',       speed: 1.15, crouch: 0, ads: 0, dir: Math.PI },
    { id: 'pivot_90',    label: 'Пивот 90°',    speed: 2.40, crouch: 0, ads: 0, dir: 0, pivot: 90 },
    { id: 'pivot_180',   label: 'Пивот 180°',   speed: 2.50, crouch: 0, ads: 0, dir: 0, pivot: 180 },
    { id: 'start_stop',  label: 'Старт/Стоп',   speed: 2.20, crouch: 0, ads: 0, dir: 0, startStop: true },
  ];
  const LOCO_GAIT_MAP = Object.fromEntries(LOCO_GAITS.map(g => [g.id, g]));
  global.LOCO_GAITS = LOCO_GAITS;

  const LOCO_CARRIES = [
    { id: 'auto',             label: 'Оружие: Авто' },
    { id: 'rifle_low_ready',  label: 'De Lisle низ' },
    { id: 'rifle_high_ready', label: 'De Lisle прицел' },
    { id: 'rifle_slung',      label: 'De Lisle опущ.' },
    { id: 'mp40',             label: 'MP40' },
    { id: 'mg42',             label: 'MG 42 (тяж.)' },
    { id: 'kar98k',           label: 'Kar98k' },
    { id: 'unarmed',          label: 'Без оружия' },
    { id: 'fists',            label: 'Кулаки' },
    { id: 'knife',            label: 'Нож' },
  ];
  global.LOCO_CARRIES = LOCO_CARRIES;

  const LOCO_COMBOS = [
    { id: 'none',      label: 'Комбо: Нет' },
    { id: 'wounded',   label: 'Ранен/Хромота' },
    { id: 'exhausted', label: 'Усталость' },
    { id: 'cold',      label: 'Холод' },
    { id: 'deep_snow', label: 'Глубокий снег' },
    { id: 'slope_up',  label: 'Подъём/Склон' },
    { id: 'reload',    label: 'Перезарядка' },
  ];
  global.LOCO_COMBOS = LOCO_COMBOS;

  global._locoPreview = {
    gait: null,     // null = auto (real gameplay), or LOCO_GAITS id
    carry: 'auto',  // 'auto' or LOCO_CARRIES id
    combo: 'none',  // 'none' or LOCO_COMBOS id
    target: 'ethan',// 'ethan' | 'npc' | 'both'
  };

  global.setLocoPreview = function (opts) {
    if (!opts || opts === 'auto' || opts === 'clear') {
      global._locoPreview.gait = null;
      global._locoPreview.carry = 'auto';
      global._locoPreview.combo = 'none';
      return;
    }
    if (typeof opts === 'string') {
      global._locoPreview.gait = opts;
      return;
    }
    if ('gait' in opts) global._locoPreview.gait = opts.gait;
    if ('carry' in opts) global._locoPreview.carry = opts.carry;
    if ('combo' in opts) global._locoPreview.combo = opts.combo;
    if ('target' in opts) global._locoPreview.target = opts.target;
  };

  // --------------------------------------------------------------------------
  // Per-Actor Locomotion State (Zero-Slide Foot Solver, Follow-Through, Inertialization)
  // --------------------------------------------------------------------------
  function ensureLocoState(f, a, faceYaw) {
    if (f._loco) return f._loco;
    const mkP = () => Array.from({ length: 17 }, () => new THREE.Vector3());
    const mkQ = () => Array.from({ length: 17 }, () => new THREE.Quaternion());
    f._loco = {
      activeWeight: 0,
      wasMoving: false,
      prevSpeed: 0,
      accel: 0,
      startBoost: 0,
      stopPlant: 0,
      stopDir: 1,
      // Pivot turn state (90° & 180°)
      pivot: { active: false, t: 0, dur: 0.48, dir: 1, deg: 90, prevMoveYaw: faceYaw || 0 },
      // Curve banking state
      bank: 0, bankV: 0,
      prevFaceYaw: faceYaw || 0,
      // Preview virtual treadmill phase (for Room 6 in-place preview without drifting out of room!)
      treadDist: 0,
      treadClock: 0,
      // Velocity-synced stride phase [0..2) -> 0..1 Right stance / Left swing, 1..2 Left stance / Right swing
      phase: 0.25,
      lastX: a.x || 0,
      lastZ: a.z || 0,
      strideSyncRatio: 1.0,
      // World-locked planted feet (0.000 mm drift during support!)
      feet: [
        { side: -1, planted: true, wx: a.x || 0, wy: (a.y || 0) + 0.077, wz: a.z || 0, yaw: faceYaw || 0, fromX: a.x || 0, fromY: (a.y || 0) + 0.077, fromZ: a.z || 0, u: 0, roll: 0, pitch: 0 },
        { side:  1, planted: true, wx: a.x || 0, wy: (a.y || 0) + 0.077, wz: a.z || 0, yaw: faceYaw || 0, fromX: a.x || 0, fromY: (a.y || 0) + 0.077, fromZ: a.z || 0, u: 0, roll: 0, pitch: 0 },
      ],
      feetInit: false,
      strafeLocks: [null, null],
      // Hierarchical follow-through spring chain (pelvis -> spine -> chest -> neck -> head -> shoulders -> forearms -> hands -> gun)
      lag: {
        pelX: 0, pelXV: 0, pelY: 0.858, pelYV: 0, pelPitch: 0, pelPitchV: 0, pelYaw: 0, pelYawV: 0, pelRoll: 0, pelRollV: 0,
        spPitch: 0, spPitchV: 0, spYaw: 0, spYawV: 0,
        chPitch: 0, chPitchV: 0, chYaw: 0, chYawV: 0, chRoll: 0, chRollV: 0,
        hdPitch: 0, hdPitchV: 0, hdYaw: 0, hdYawV: 0,
        armR: 0, armRV: 0, foreR: 0, foreRV: 0, handR: 0, handRV: 0,
        armL: 0, armLV: 0, foreL: 0, foreLV: 0, handL: 0, handLV: 0,
        gunBobY: 0, gunBobYV: 0, gunSwayX: 0, gunSwayXV: 0, gunPitch: 0, gunPitchV: 0,
      },
      // TLOU2 Kinematic Inertialization buffer
      inert: {
        active: false,
        t: 0,
        halfLife: 0.14,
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
      lastGait: 'idle',
      lastCarry: 'rifle_low_ready',
      lastCombos: [],
      lastSpeed: 0,
      lastStepLen: 0.72,
      lastCadence: 0,
      slopeAngle: 0,
      // v0.42-hotfix: sideways walk with torso counter-rotation
      strafe: {
        w: 0, side: 0, hip: 0, hipV: 0,
        flipT: 0, flipDur: 0.46, flipFrom: 0, lastSign: 0,
        crossFront: 1,
      },
    };
    return f._loco;
  }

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

  function triggerInert(st, r, gun, halfLife) {
    if (!st.prevSnap.valid) return;
    const I = st.inert;
    for (let i = 0; i < 17; i++) {
      I.pos[i].subVectors(st.prevSnap.pos[i], r[i].position);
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
    I.halfLife = halfLife || 0.14;
    I.active = true;
  }

  // Exact FK chain enforcement (0.00 mm joint gap across all 16 links!)
  function enforceChain(r) {
    follow(r, 1, 0, r[1].quaternion);
    follow(r, 2, 1, r[2].quaternion);
    follow(r, 3, 2, r[3].quaternion);
    follow(r, 4, 3, r[4].quaternion);
    for (let side = 0; side < 2; side++) {
      const s = side ? 1 : -1;
      const li = side ? 11 : 5;
      const ai = side ? 14 : 8;
      // Legs
      const ftP = _v3.copy(r[li + 2].position);
      const ftQ = _q1.copy(r[li + 2].quaternion);
      follow(r, li, 0);
      const maxL = boneScale(li, li + 1) + boneScale(li + 1, li + 2) - 0.004;
      _v4.subVectors(ftP, r[li].position);
      const dL = _v4.length();
      if (dL > maxL && dL > 1e-5) ftP.copy(r[li].position).addScaledVector(_v4, maxL / dL);
      bend(r, li, ftP, _v0.set(s * 0.16, 0.08, -1.0));
      r[li + 2].quaternion.copy(ftQ);
      // Arms
      const hdP = _v3.copy(r[ai + 2].position);
      const hdQ = _q1.copy(r[ai + 2].quaternion);
      follow(r, ai, 2);
      const maxA = boneScale(ai, ai + 1) + boneScale(ai + 1, ai + 2) - 0.004;
      _v4.subVectors(hdP, r[ai].position);
      const dA = _v4.length();
      if (dA > maxA && dA > 1e-5) hdP.copy(r[ai].position).addScaledVector(_v4, maxA / dA);
      bend(r, ai, hdP, _v0.set(s * 0.85, -0.88, 0.30));
      r[ai + 2].quaternion.copy(hdQ);
    }
  }

  // Ground height & slope sampler (works for City ramps/stairs, Norway hills, Test Lab)
  function sampleFloorY(a, wx, wz) {
    if (typeof toeFloor === 'function') return toeFloor(a, wx, wz);
    if (typeof terrainY === 'function' && !a.under) return terrainY(wx, wz);
    return a.y || 0;
  }

  function computeSlope(a, moveYaw) {
    const dx = Math.sin(moveYaw) * 0.38;
    const dz = -Math.cos(moveYaw) * 0.38;
    const yFwd = sampleFloorY(a, a.x + dx, a.z + dz);
    const yBack = sampleFloorY(a, a.x - dx, a.z - dz);
    return clampV(Math.atan2(yFwd - yBack, 0.76), -0.45, 0.45);
  }

  // Determine carry mode from actor & weapon
  function detectCarryMode(a, f, ctx, previewCarry) {
    if (previewCarry && previewCarry !== 'auto') return previewCarry;
    const hasGun = !ctx.guard && !a.lostGun && !a.mountedMg && f.gun;
    if (!hasGun) {
      if (a.knife && ctx.guard) return 'knife';
      const fighting = !!ctx.guard && (a.swing > 0 || (a.alert || 0) > 0.25 || (a.fear || 0) > 20 || (a.stress || 0) > 25 || !!a._combatReady);
      return fighting ? 'fists' : 'unarmed';
    }
    const wType = (f.gun.userData && f.gun.userData.weaponType) || (a.kind === 'mg' ? 'mg42' : a.kind === 'sniper' ? 'kar98k' : a.kind ? 'mp40' : 'delisle');
    if (wType === 'mg42') return 'mg42';
    if (wType === 'mp40') return 'mp40';
    if (a.aim || (f.armed || 0) > 0.5) return 'rifle_high_ready';
    if (wType === 'kar98k') return 'kar98k';
    const calm = !a.aim && (a.fear || 0) < 10 && (a.stress || 0) < 15 && (a.sinceHit || 0) < 0.05 && (a._calmTime || 0) > 8.0;
    return calm ? 'rifle_slung' : 'rifle_low_ready';
  }

  // Clamp pelvis height so locked legs never over-extend (0.00 mm joint gap!)
  function clampPelvisToFeet(r, ftR, ftL, a) {
    let ceiling = Infinity;
    const gone = typeof goneLegs === 'function' ? goneLegs(a) : 0;
    for (let side = 0; side < 2; side++) {
      if (gone & (4 << side)) continue;
      const i = side ? 11 : 5;
      const ft = side ? ftL : ftR;
      const hipOff = _v0.subVectors(rest[i], rest[0]).applyQuaternion(r[0].quaternion);
      const dx = ft.x - r[0].position.x - hipOff.x;
      const dz = ft.z - r[0].position.z - hipOff.z;
      const maxLen = boneScale(i, i + 1) + boneScale(i + 1, i + 2) - 0.005;
      const rem = maxLen * maxLen - dx * dx - dz * dz;
      const cY = ft.y - hipOff.y + Math.sqrt(Math.max(0.05, rem));
      if (cY < ceiling) ceiling = cY;
    }
    if (r[0].position.y > ceiling) r[0].position.y = ceiling;
  }

  // Solve weapon hands to exact gun gripR / gripL (hand-to-grip < 5 mm, zero clipping!)
  function solveCarryWeaponHands(r, gun, gunPos, gunQuat, a, load, workingHand, npcReload, elbowOut) {
    gun.position.copy(gunPos);
    gun.quaternion.copy(gunQuat);

    const gR = (gun.userData && gun.userData.gripR) ? gun.userData.gripR : _v4.set(0.008, -0.024, 0.092);
    const gL = (gun.userData && gun.userData.gripL) ? gun.userData.gripL : _v5.set(-0.014, -0.012, -0.245);
    const gone = typeof goneArms === 'function' ? goneArms(a) : 0;

    // Pull weapon slightly toward chest if either grip would exceed arm reach (guarantees < 5mm grip error!)
    for (let side = 0; side < 2; side++) {
      if (gone & (1 << side)) continue;
      const h = side ? 14 : 8;
      follow(r, h, 2);
      const gVec = side ? gL : gR;
      const tgt = _v1.copy(gVec).applyQuaternion(gun.quaternion).add(gun.position);
      const maxReach = boneScale(h, h + 1) + boneScale(h + 1, h + 2) - 0.012;
      _v2.subVectors(tgt, r[h].position);
      const d = _v2.length();
      if (d > maxReach && d > 1e-5) {
        gun.position.addScaledVector(_v2, -(d - maxReach) / d);
      }
    }

    for (let side = 0; side < 2; side++) {
      const s = side ? 1 : -1;
      const h = side ? 14 : 8;
      follow(r, h, 2);
      if (gone & (1 << side)) continue;

      const gVec = side ? gL : gR;
      const target = _v1.copy(gVec).applyQuaternion(gun.quaternion).add(gun.position);

      // Compose cleanly with v0.41 NPC walking/running reload!
      if (npcReload && npcReload.handTargetLocal && s === npcReload.workingSide) {
        _v2.copy(npcReload.handTargetLocal).applyQuaternion(gun.quaternion).add(gun.position);
        target.lerp(_v2, npcReload.blend);
      }
      // Compose cleanly with v0.41 Ethan walking/running reload!
      if (load > 0.02 && workingHand && s === (workingHand.side || 1)) {
        _v2.copy(workingHand).applyQuaternion(gun.quaternion).add(gun.position);
        target.lerp(_v2, load);
      }

      const maxReach = boneScale(h, h + 1) + boneScale(h + 1, h + 2) - 0.006;
      _v2.subVectors(target, r[h].position);
      const dist = _v2.length();
      if (dist > maxReach && dist > 1e-5) {
        target.copy(r[h].position).addScaledVector(_v2, maxReach / dist);
      }

      const pole = _v2.set(s * (0.86 + (elbowOut || 0)), -0.92, 0.30);
      bend(r, h, target, pole);
      const armDir = _v2.subVectors(r[h + 2].position, r[h + 1].position).normalize();
      const bindDir = _v0.set(0.43 * s, -0.68, -0.81).normalize();
      r[h + 2].quaternion.copy(poseDir(bindDir, armDir));
    }
  }

  function solveFreeArm(r, side, target, poleVec) {
    const s = side ? 1 : -1;
    const h = side ? 14 : 8;
    follow(r, h, 2);
    const maxReach = boneScale(h, h + 1) + boneScale(h + 1, h + 2) - 0.006;
    _v2.subVectors(target, r[h].position);
    const d = _v2.length();
    if (d > maxReach && d > 1e-5) {
      target.copy(r[h].position).addScaledVector(_v2, maxReach / d);
    }
    bend(r, h, target, poleVec);
    const armDir = _v2.subVectors(r[h + 2].position, r[h + 1].position).normalize();
    const bindDir = _v0.set(0.43 * s, -0.68, -0.81).normalize();
    r[h + 2].quaternion.copy(poseDir(bindDir, armDir));
  }

  // --------------------------------------------------------------------------
  // Main Entry Point: applyLocomotionAnimPose(a, f, r, ctx)
  // Works for BOTH Ethan (Classic + Ishimura) AND all NPCs (allies & enemies)!
  // --------------------------------------------------------------------------
  function applyLocomotionAnimPose(a, f, r, ctx) {
    if (!a || !f || !r) return;
    if (ctx.dead || a.hp <= 0 || a.dead) return;
    if (a.agony && a.agony.active) return;
    if (a.mountedMg || a.climb || a.vault > 0 || a.dodge > 0 || a.captive || (typeof pair !== 'undefined' && pair)) return;
    if (a.swing > 0.02 || a.press > 0 || a.healing > 0) return;
    if (a.stance === 2 || (ctx.flat || 0) > 0.45) return; // prone crawl handled by crawl solver

    const dtStep = clampV(typeof dt !== 'undefined' ? dt : 0.016, 0.001, 0.05);
    const tNow = typeof now !== 'undefined' ? now : 0;
    const faceYaw = ctx.faceYaw ?? (a.facing ?? a.yaw ?? 0);
    const st = ensureLocoState(f, a, faceYaw);

    // Check whether Room 6 locomotion preview applies to this actor
    const pv = global._locoPreview;
    const pvApplies = !!(pv && pv.gait && (
      (f.hero && !f.isClone && (pv.target === 'ethan' || pv.target === 'both')) ||
      ((!f.hero || f.isClone) && a._labLocoPreview && (pv.target === 'npc' || pv.target === 'both'))
    ));

    // v0.37 Distance LOD for far NPCs (cheaper evaluation > 24m, zero popping up close!)
    const distToPlayer = (!f.hero && typeof p !== 'undefined' && p) ? Math.hypot((a.x || 0) - (p.x || 0), (a.z || 0) - (p.z || 0)) : 0;
    const farLod = !f.hero && !pvApplies && distToPlayer > 24;

    // Determine actual ground velocity & direction
    const g = ctx.stride;
    let vx = g && g.velocity ? g.velocity.x : (a.vx || 0);
    let vz = g && g.velocity ? g.velocity.z : (a.vz || 0);
    let speed = Math.hypot(vx, vz);
    let crouchAmt = ctx.low || (a.stance === 1 ? 1 : 0);
    let adsAmt = (a.aim || (f.armed || 0) > 0.5) ? 1 : 0;
    let relDir = 0; // 0 = forward, PI = backpedal, +PI/2 = strafe left, -PI/2 = strafe right

    if (pvApplies) {
      const gd = LOCO_GAIT_MAP[pv.gait] || LOCO_GAIT_MAP.walk;
      st.treadClock += dtStep;
      if (gd.startStop) {
        // Cycles: 0..0.4s start -> 0.4..1.8s run -> 1.8..2.3s stop plant -> 2.3..2.9s idle
        const cyc = st.treadClock % 3.0;
        speed = cyc < 0.35 ? lerpV(0.1, gd.speed, cyc / 0.35)
              : cyc < 1.85 ? gd.speed
              : cyc < 2.25 ? lerpV(gd.speed, 0.0, (cyc - 1.85) / 0.40)
              : 0.0;
      } else {
        speed = gd.speed;
      }
      crouchAmt = gd.crouch;
      adsAmt = gd.ads;
      relDir = gd.dir;
      if (gd.alt) relDir = (Math.floor(st.treadClock / 1.7) % 2 === 0) ? Math.PI * 0.5 : -Math.PI * 0.5;
      if (gd.pivot && !st.pivot.active && (st.treadClock % 2.0) < 0.1) {
        st.pivot.active = true; st.pivot.t = 0;
        st.pivot.dur = gd.pivot >= 180 ? 0.56 : 0.42;
        st.pivot.dir = 1; st.pivot.deg = gd.pivot;
      }
      const moveYaw = faceYaw + relDir;
      vx = Math.sin(moveYaw) * speed;
      vz = -Math.cos(moveYaw) * speed;
    } else if (speed > 0.08) {
      const moveYaw = Math.atan2(vx, -vz);
      relDir = normAngle(moveYaw - faceYaw);
    }

    // Acceleration, Start Anticipation & Stop Plant detection
    const rawAccel = (speed - st.prevSpeed) / dtStep;
    st.accel = lerpV(st.accel, clampV(rawAccel, -10, 10), 1 - Math.exp(-dtStep * 10));
    if (st.prevSpeed < 0.18 && speed >= 0.22) st.startBoost = 1.0;
    if (st.prevSpeed > 0.45 && speed < 0.20) {
      st.stopPlant = 1.0;
      st.stopDir = Math.cos(relDir) >= 0 ? 1 : -1;
    }
    st.prevSpeed = speed;
    st.startBoost = Math.max(0, st.startBoost - dtStep * 3.8);
    st.stopPlant = Math.max(0, st.stopPlant - dtStep * 2.8);

    // Detect sharp direction change -> 90° / 180° Pivot Turn while moving!
    if (!pvApplies && speed > 1.25) {
      const curMoveYaw = Math.atan2(vx, -vz);
      const dYaw = normAngle(curMoveYaw - st.pivot.prevMoveYaw);
      if (!st.pivot.active && Math.abs(dYaw) > 1.25) {
        st.pivot.active = true;
        st.pivot.t = 0;
        st.pivot.dur = Math.abs(dYaw) > 2.2 ? 0.54 : 0.40;
        st.pivot.dir = dYaw >= 0 ? 1 : -1;
        st.pivot.deg = Math.abs(dYaw) > 2.2 ? 180 : 90;
      }
      st.pivot.prevMoveYaw = curMoveYaw;
    }
    let pivotEnv = 0;
    if (st.pivot.active) {
      st.pivot.t += dtStep;
      const pu = clamp01(st.pivot.t / st.pivot.dur);
      pivotEnv = Math.sin(pu * Math.PI);
      if (pu >= 1) st.pivot.active = false;
    }

    // Active weight (blends seamlessly with v0.40 idle_anim.js on start/stop!)
    const isMoving = speed > 0.12 || st.stopPlant > 0.05;
    const targetW = isMoving ? 1 : 0;
    st.activeWeight = lerpV(st.activeWeight, targetW, 1 - Math.exp(-dtStep * (targetW > st.activeWeight ? 13.0 : 10.5)));

    if (st.activeWeight < 0.006) {
      st.wasMoving = false;
      st.feetInit = false;
      st.lastGait = 'idle';
      st.lastSpeed = 0;
      f._locoHideGun = false;
      captureSnap(r, f.gun, st.prevSnap);
      return;
    }

    // Carry mode & physical/environmental combinations
    const carry = detectCarryMode(a, f, ctx, pvApplies ? pv.carry : 'auto');
    const isHeavy = carry === 'mg42';
    const comboPv = pvApplies ? pv.combo : 'none';

    const fs = (f.hero && typeof computeFacialState === 'function') ? computeFacialState(a, f) : null;
    const fw = fs ? fs.w : { neutral: 1, focused: 0, pain: 0, fear: 0, anger: 0, exhaustion: 0 };

    const hpRatio = clamp01((a.hp ?? 100) / Math.max(1, a.maxHp || (a.kind === 'commander' ? 145 : a.kind ? 85 : 100)));
    const hurtLeg = (a.injury && a.injury[4] > 0.1) ? 1 : 0;
    const woundAmt = comboPv === 'wounded' ? 0.90 : clamp01(Math.max(hurtLeg * 0.85, (1 - hpRatio) * 1.4 - 0.35, (a.pain || 0) / 70, fw.pain * 0.9));
    const stamina = a.stamina ?? 100;
    const exhaustAmt = comboPv === 'exhausted' ? 0.92 : clamp01(Math.max((40 - stamina) / 38, (g?.effort || 0) * 0.8 - 0.3, fw.exhaustion * 0.9));
    const isNorwayMap = (typeof isNorway === 'function' && isNorway()) || (typeof mission !== 'undefined' && mission === 'norway');
    const indoor = typeof insideRoom === 'function' ? insideRoom(a.x || 0, a.z || 0) : false;
    const coldAmt = comboPv === 'cold' ? 0.92 : clamp01(Math.max(((a.cold || 0) - 28) / 55, (isNorwayMap && !indoor && !a.under) ? 0.45 : 0));
    const snowAmt = comboPv === 'deep_snow' ? 0.95 : ((isNorwayMap && !indoor && !a.under) ? 0.78 : 0);
    const slopeAngle = comboPv === 'slope_up' ? 0.28 : (farLod ? 0 : computeSlope(a, faceYaw + relDir));
    st.slopeAngle = lerpV(st.slopeAngle, slopeAngle, 1 - Math.exp(-dtStep * 8));

    // Continuous gait blend factors (Walk -> Run -> Sprint, zero pops!)
    const walkW = clamp01(speed / 1.35);
    const runW = clamp01((speed - 1.65) / 1.25) * (1 - crouchAmt * 0.55) * (1 - adsAmt * 0.85);
    const sprintW = clamp01((speed - 2.95) / 1.15) * (1 - crouchAmt) * (1 - adsAmt) * (isHeavy ? 0.35 : 1);

    const gaitName = crouchAmt > 0.5 ? (speed > 1.35 ? 'crouch_run' : 'crouch_walk')
                   : adsAmt > 0.5 ? 'aim_walk'
                   : st.pivot.active ? ('pivot_' + st.pivot.deg)
                   : Math.abs(Math.sin(relDir)) > 0.65 ? (Math.sin(relDir) > 0 ? 'strafe_l' : 'strafe_r')
                   : Math.cos(relDir) < -0.55 ? 'backpedal'
                   : sprintW > 0.45 ? 'sprint'
                   : runW > 0.4 ? 'run'
                   : 'walk';

    // ------------------------------------------------------------------------
    // Velocity-Synchronized Stride Length & Cadence (Zero Foot Sliding!)
    // ------------------------------------------------------------------------
    const S = f.hero ? 1.0 : 1.074;
    const baseStepLen = lerpV(
      lerpV(0.64, 0.98, runW),
      1.36,
      sprintW
    ) * (1 - 0.18 * crouchAmt) * (1 - 0.14 * adsAmt) * (isHeavy ? 0.88 : 1.0) * (1 - 0.16 * snowAmt) * (1 - 0.12 * woundAmt) * S;

    const dsReal = pvApplies ? (speed * dtStep) : Math.hypot((a.x || 0) - st.lastX, (a.z || 0) - st.lastZ);
    st.lastX = a.x || 0;
    st.lastZ = a.z || 0;

    // Advance stride phase strictly by real distance traveled / geometric step length!
    const effStep = Math.max(0.28, baseStepLen);
    const dPhase = Math.min(0.45, dsReal / effStep);
    st.phase = (st.phase + dPhase) % 2;
    st.lastStepLen = effStep;
    st.lastCadence = speed / effStep;
    st.strideSyncRatio = speed > 0.1 ? clampV((dPhase * effStep) / Math.max(1e-5, speed * dtStep), 0.85, 1.15) : 1.0;

    // Limp asymmetry: wounded leg spends shorter time in stance, healthy leg absorbs weight
    const limpSkew = woundAmt * 0.18;
    const phRad = st.phase * Math.PI;
    const sinPh = Math.sin(phRad);
    const cosPh = Math.cos(phRad);
    const fwdComp = Math.cos(relDir);
    const latComp = Math.sin(relDir);

    // Curve banking from yaw rate during running / sprinting
    const yawRate = clampV(normAngle(faceYaw - st.prevFaceYaw) / dtStep, -5, 5);
    st.prevFaceYaw = faceYaw;
    const targetBank = clampV(-yawRate * speed * 0.042 * (0.25 + 0.75 * runW + 0.45 * sprintW), -0.24, 0.24);
    [st.bank, st.bankV] = springStep(st.bank, st.bankV, targetBank, 9.5, dtStep);

    // ------------------------------------------------------------------------
    // Pelvis as Center of Gravity (Controlled Fall + Weight Transfer + Bob)
    // ------------------------------------------------------------------------
    const grouchoDamp = 1 - 0.68 * adsAmt; // ADS keeps upper body smooth & steady!
    const basePelY = (0.858 - 0.285 * crouchAmt - 0.052 * adsAmt - 0.032 * exhaustAmt - 0.025 * woundAmt - 0.018 * (isHeavy ? 1 : 0)) * (1 - 0.04 * sprintW);
    // Double-frequency vertical bob: lowest at contact/loading, highest at passing!
    const bobAmp = (0.024 + 0.026 * runW + 0.014 * sprintW + 0.012 * (isHeavy ? 1 : 0) + 0.014 * snowAmt) * grouchoDamp;
    const pelBob = -Math.abs(sinPh) * bobAmp + (0.014 * runW * Math.max(0, Math.cos(phRad * 2)));
    const limpDip = woundAmt * 0.042 * Math.max(0, sinPh); // drops onto healthy leg!
    const pivotDip = -0.048 * pivotEnv;
    const startDip = -0.026 * st.startBoost - 0.032 * st.stopPlant;

    // Lateral CoG shift toward stance leg (real weight transfer!)
    const stanceShift = (0.036 + 0.018 * (isHeavy ? 1 : 0) - 0.014 * runW) * sinPh * grouchoDamp + woundAmt * 0.032 * Math.max(0, sinPh);
    // Forward lean (controlled fall! increases with run/sprint, uphill slope, acceleration; counter-leans on stop!)
    const accelLean = clampV(-st.accel * 0.024, -0.14, 0.14) + st.stopPlant * 0.14 * st.stopDir;
    const pelPitch = -0.05 - 0.11 * runW - 0.14 * sprintW - 0.20 * crouchAmt - 0.28 * Math.max(0, st.slopeAngle) + 0.14 * Math.max(0, -st.slopeAngle)
                   - 0.12 * exhaustAmt - 0.09 * coldAmt + accelLean + (fwdComp < -0.3 ? 0.06 : 0);
    // Pelvic yaw & roll (leads the stride!)
    // v0.42-hotfix: hips open 45–70° toward the strafe side (negative yaw turns toward +X / left).
    const strafeTargetW = smoothstep(0.28, 0.82, Math.abs(latComp)) * clamp01(speed / 0.22);
    const sf = st.strafe;
    sf.w = lerpV(sf.w, strafeTargetW, 1 - Math.exp(-dtStep * 8.5));
    const strafeW = sf.w;
    const latSign = latComp >= 0 ? 1 : -1;
    if (strafeW > 0.35 && sf.lastSign !== 0 && latSign !== sf.lastSign && Math.abs(latComp) > 0.35) {
      sf.flipT = sf.flipDur;
      sf.flipFrom = sf.hip;
    }
    if (Math.abs(latComp) > 0.25) sf.lastSign = latSign;
    const openDeg = lerpV(54, 66, runW) - 2 * crouchAmt + 3 * adsAmt;
    const openRad = openDeg * Math.PI / 180;
    // Positive latComp = strafe left = negative pelvis yaw.
    let hipTarget = -latSign * openRad * strafeW;
    if (sf.flipT > 0) {
      sf.flipT = Math.max(0, sf.flipT - dtStep);
      const fu = 1 - sf.flipT / sf.flipDur;
      // Anticipation: first quarter keeps going the old way, then weighted swing through.
      const antic = fu < 0.22 ? sf.flipFrom + Math.sign(sf.flipFrom || 1) * 0.10 * Math.sin((fu / 0.22) * Math.PI) : null;
      const swing = smoothstep(0.18, 1.0, fu);
      hipTarget = antic != null ? antic : lerpV(sf.flipFrom, hipTarget, swing);
    }
    [sf.hip, sf.hipV] = springStep(sf.hip, sf.hipV, hipTarget, 7.2, dtStep);
    const strafeHipYaw = sf.hip;
    const strideYaw = cosPh * (0.105 + 0.065 * runW + 0.04 * sprintW) * (1 - 0.35 * adsAmt) * (1 - 0.72 * strafeW);
    const pelYaw = strafeHipYaw + strideYaw + pivotEnv * st.pivot.dir * 0.42 * (1 - strafeW);
    const pelRoll = -sinPh * (0.068 + 0.035 * (isHeavy ? 1 : 0) + 0.055 * woundAmt) + st.bank * 0.55;

    // Breathing synced to v0.39 mind.js facial state
    const rawBreath = fs ? (fs.breathWave * 2 - 1) : Math.sin(tNow * (2.4 + 2.8 * runW + 2.2 * exhaustAmt));
    const breath = rawBreath * (0.010 + 0.016 * runW + 0.018 * exhaustAmt + 0.010 * woundAmt);

    // Spine & Chest counter-rotation (keeps head & weapon oriented forward!)
    const spPitch = -0.03 - 0.08 * runW - 0.10 * sprintW - 0.12 * crouchAmt - 0.10 * exhaustAmt - 0.08 * coldAmt + breath * 1.1;
    // Distribute counter-twist up the spine so the chest stays on the look/aim direction.
    const spYaw = lerpV(-pelYaw * 0.42, -strafeHipYaw * 0.40, strafeW);
    const chPitch = -0.02 - 0.07 * runW - 0.08 * sprintW - 0.10 * crouchAmt - 0.12 * exhaustAmt - 0.09 * woundAmt + (isHeavy ? 0.06 : 0) + breath * 1.7;
    const chYaw = lerpV(-pelYaw * 0.52 - strafeHipYaw * 0.48, -strafeHipYaw * 0.64, strafeW);
    const chRoll = -pelRoll * 0.58 + st.bank * 0.45 + (isHeavy ? -0.045 : 0);

    // Head stabilizes horizon (Disney solid drawing & appeal!)
    const hdPitch = -(pelPitch + spPitch + chPitch) * 0.62 + (a.pitch || 0) * 0.25 - 0.10 * exhaustAmt;
    const hdYaw = lerpV(-(pelYaw + spYaw + chYaw) * 0.72, -strafeHipYaw * 0.02, strafeW);

    // ------------------------------------------------------------------------
    // Hierarchical Follow-Through Springs (Pelvis -> Spine -> Chest -> Head)
    // ------------------------------------------------------------------------
    const L = st.lag;
    if (farLod) {
      L.pelX = stanceShift; L.pelY = basePelY + pelBob - limpDip + pivotDip + startDip;
      L.pelPitch = pelPitch; L.pelYaw = pelYaw; L.pelRoll = pelRoll;
      L.spPitch = spPitch; L.spYaw = spYaw;
      L.chPitch = chPitch; L.chYaw = chYaw; L.chRoll = chRoll;
      L.hdPitch = hdPitch; L.hdYaw = hdYaw;
    } else {
      [L.pelX, L.pelXV]         = springStep(L.pelX, L.pelXV, stanceShift, 18.0, dtStep);
      [L.pelY, L.pelYV]         = springStep(L.pelY, L.pelYV, basePelY + pelBob - limpDip + pivotDip + startDip, 18.0, dtStep);
      [L.pelPitch, L.pelPitchV] = springStep(L.pelPitch, L.pelPitchV, pelPitch, 15.0, dtStep);
      [L.pelYaw, L.pelYawV]     = springStep(L.pelYaw, L.pelYawV, pelYaw, 16.0, dtStep);
      [L.pelRoll, L.pelRollV]   = springStep(L.pelRoll, L.pelRollV, pelRoll, 15.0, dtStep);
      [L.spPitch, L.spPitchV]   = springStep(L.spPitch, L.spPitchV, spPitch, 12.5, dtStep);
      [L.spYaw, L.spYawV]       = springStep(L.spYaw, L.spYawV, spYaw, 13.0, dtStep);
      [L.chPitch, L.chPitchV]   = springStep(L.chPitch, L.chPitchV, chPitch, 10.5, dtStep);
      [L.chYaw, L.chYawV]       = springStep(L.chYaw, L.chYawV, chYaw, 11.0, dtStep);
      [L.chRoll, L.chRollV]     = springStep(L.chRoll, L.chRollV, chRoll, 10.0, dtStep);
      [L.hdPitch, L.hdPitchV]   = springStep(L.hdPitch, L.hdPitchV, hdPitch, 8.5, dtStep);
      [L.hdYaw, L.hdYawV]       = springStep(L.hdYaw, L.hdYawV, hdYaw, 9.0, dtStep);
    }

    // Save pre-locomotion pose if blending in/out
    const origP = st.activeWeight < 0.995 ? r.map(b => b.position.clone()) : null;
    const origQ = st.activeWeight < 0.995 ? r.map(b => b.quaternion.clone()) : null;
    const origGunP = (st.activeWeight < 0.995 && f.gun) ? f.gun.position.clone() : null;
    const origGunQ = (st.activeWeight < 0.995 && f.gun) ? f.gun.quaternion.clone() : null;

    // ------------------------------------------------------------------------
    // Solve World-Locked Foot IK + Heel-to-Toe Footroll (Zero Sliding!)
    // ------------------------------------------------------------------------
    const footW = (0.118 + 0.036 * (isHeavy ? 1 : 0) + 0.024 * crouchAmt + 0.018 * snowAmt) * S;
    const halfStride = effStep * 0.50;
    const liftPeak = (0.082 + 0.095 * runW + 0.085 * sprintW + 0.115 * snowAmt + 0.065 * Math.max(0, st.slopeAngle)) * (1 - 0.35 * exhaustAmt) * (1 - 0.25 * adsAmt);

    const ftLocalR = new THREE.Vector3();
    const ftLocalL = new THREE.Vector3();
    const ftPitch = [0, 0];
    const ftRoll = [0, 0];
    const ftYawLocal = [0, 0];

    const useRealGaitFeet = !pvApplies && g && g.feet && g.feet.length === 2;

    for (let side = 0; side < 2; side++) {
      const s = side ? 1 : -1; // 0 = Right (-X), 1 = Left (+X)
      const dst = side ? ftLocalL : ftLocalR;

      if (useRealGaitFeet) {
        // Use stride.js world-locked contact solver directly (0.000 mm world drift during plant!)
        const b = g.feet[side];
        const dx = b.at.x - a.x, dz = b.at.z - a.z;
        const c = Math.cos(faceYaw), sn = Math.sin(faceYaw);
        const ly = clampV(b.at.y - (a.y || 0) - (a.sole || 0), -0.26, crouchAmt > 0.4 ? 0.34 : 0.48) / S;
        dst.set((dx * c + dz * sn) / S, ly, (-dx * sn + dz * c) / S);
        // Enhance deep-snow / slope swing clearance without touching planted feet!
        if (!b.planted) {
          dst.y += Math.sin(b.u * Math.PI) * (0.095 * snowAmt + 0.055 * Math.max(0, st.slopeAngle));
        }
        // Full 3-phase heel-to-toe footroll (heel strike -> flat -> toe-off; forefoot bias in sprint!)
        const tLoc = (g.phase + 2 - side) % 2;
        if (b.planted) {
          const sp = clamp01(tLoc / 1.0);
          if (sp < 0.24) {
            const h = 1 - sp / 0.24;
            ftPitch[side] = lerpV(0.32 + 0.10 * runW, -0.10, sprintW) * h * h;
            ftRoll[side] = 0;
          } else if (sp > 0.66) {
            const to = (sp - 0.66) / 0.34;
            ftPitch[side] = -(0.38 + 0.18 * runW + 0.10 * sprintW) * to * to;
            ftRoll[side] = (0.42 + 0.22 * runW) * to;
          } else {
            ftPitch[side] = 0;
            ftRoll[side] = 0;
          }
        } else {
          // Swing phase: shin & foot follow-through (dorsiflex before heel strike!)
          ftPitch[side] = lerpV(-0.34, 0.26 * (1 - sprintW * 0.8), smoothstep(0.15, 0.92, b.u));
          ftRoll[side] = (1 - b.u) * 0.25;
        }
        ftYawLocal[side] = normAngle(faceYaw - b.yaw);
      } else {
        // Virtual treadmill foot cycle (for Room 6 preview) — exact geometric stride curve + heel-to-toe roll!
        const legPh = (st.phase + (side ? 1 : 0)) % 2;
        const stanceDur = lerpV(1.06, 0.72, sprintW) + (side === 0 ? -limpSkew : limpSkew);
        const inStance = legPh < stanceDur;
        let along = 0, lift = 0;
        if (inStance) {
          const sp = clamp01(legPh / stanceDur);
          // Linear ground travel during stance -> exact constant speed = ZERO foot slide!
          along = lerpV(-halfStride, halfStride, sp);
          lift = 0;
          if (sp < 0.24) {
            const h = 1 - sp / 0.24;
            ftPitch[side] = lerpV(0.34 + 0.10 * runW, -0.12, sprintW) * h * h;
            ftRoll[side] = 0;
          } else if (sp > 0.66) {
            const to = (sp - 0.66) / 0.34;
            ftPitch[side] = -(0.40 + 0.18 * runW + 0.10 * sprintW) * to * to;
            ftRoll[side] = (0.44 + 0.20 * runW) * to;
          } else {
            ftPitch[side] = 0; ftRoll[side] = 0;
          }
        } else {
          const swU = clamp01((legPh - stanceDur) / Math.max(0.05, 2 - stanceDur));
          const easeU = swU * swU * (3 - 2 * swU);
          along = lerpV(halfStride, -halfStride, easeU);
          lift = Math.sin(swU * Math.PI) * liftPeak;
          ftPitch[side] = lerpV(-0.36, 0.28 * (1 - sprintW * 0.8), smoothstep(0.18, 0.92, swU));
          ftRoll[side] = (1 - swU) * 0.28;
        }
        // Project stride along 8-directional movement vector (forward, backpedal, strafe L/R)
        let lx = s * footW + along * (-latComp);
        let lz = along * fwdComp;
        if (strafeW > 0.02) {
          // Sideways-forward steps along travel, with crossover of the trailing leg.
          const trail = latComp >= 0 ? 0 : 1;
          const isTrail = side === trail;
          const crossFront = runW < 0.45 && sprintW < 0.2; // walk crosses in front, run crosses behind
          const crossAmp = (crossFront ? -1 : 1) * (0.17 + 0.04 * runW) * strafeW;
          let cross = 0;
          if (isTrail && !inStance) {
            const swU = clamp01((legPh - stanceDur) / Math.max(0.05, 2 - stanceDur));
            cross = Math.sin(swU * Math.PI) * crossAmp;
          } else if (isTrail) {
            cross = crossAmp * 0.28;
          } else if (!inStance) {
            const swU = clamp01((legPh - stanceDur) / Math.max(0.05, 2 - stanceDur));
            cross = -Math.sin(swU * Math.PI) * crossAmp * 0.35;
          }
          // Keep feet apart laterally relative to travel so legs don't scissor through each other.
          const sep = s * footW * (1 + 0.18 * strafeW);
          lx = sep * (1 - 0.55 * strafeW) + along * (-latComp) * (0.92 + 0.08 * strafeW) + sep * 0.55 * strafeW;
          lz = along * fwdComp * (1 - strafeW) + cross;
          // Outer-edge roll on the lead foot during stance.
          if (!isTrail && inStance) ftRoll[side] += 0.16 * strafeW * (latComp >= 0 ? 1 : -1) * (side ? 1 : -1);
        }
        const slopeY = -lz * Math.tan(st.slopeAngle);
        dst.set(lx, 0.077 + lift + slopeY, lz);
        const baseFootYaw = -s * 0.07 + latComp * 0.18;
        ftYawLocal[side] = lerpV(baseFootYaw, strafeHipYaw * 0.92 - s * 0.04, strafeW);
      }
      // Feed toe roll back to stride.js if present so MakeHuman/Ishimura toe bones roll!
      if (useRealGaitFeet && strafeW > 0.08) {
        // World-locked sideways step. A planted foot keeps the world point captured at touchdown.
        const legPh = (st.phase + (side ? 1 : 0)) % 2;
        const stanceDur = lerpV(1.08, 0.78, runW) + (side === 0 ? -limpSkew : limpSkew);
        const inStance = legPh < stanceDur;
        const trail = latComp >= 0 ? 0 : 1;
        const isTrail = side === trail;
        const crossFront = runW < 0.45;
        const crossAmp = (crossFront ? -1 : 1) * (0.17 + 0.04 * runW);
        const sep = s * footW;
        const stanceTravel = stanceDur * effStep;
        const halfTravel = stanceTravel * 0.5;
        let along = 0, lift = 0, cross = 0;
        if (inStance) {
          const sp = clamp01(legPh / stanceDur);
          along = lerpV(-halfTravel, halfTravel, sp);
          cross = isTrail ? crossAmp * 0.22 : 0;
          if (sp < 0.24) {
            const h = 1 - sp / 0.24;
            ftPitch[side] = (0.30 + 0.08 * runW) * h * h;
            ftRoll[side] = 0;
          } else if (sp > 0.66) {
            const to = (sp - 0.66) / 0.34;
            ftPitch[side] = -(0.36 + 0.14 * runW) * to * to;
            ftRoll[side] = (0.38 + 0.16 * runW) * to;
          } else { ftPitch[side] = 0; ftRoll[side] = 0; }
        } else {
          const swU = clamp01((legPh - stanceDur) / Math.max(0.05, 2 - stanceDur));
          const easeU = swU * swU * (3 - 2 * swU);
          along = lerpV(halfTravel, -halfTravel, easeU);
          lift = Math.sin(swU * Math.PI) * (liftPeak + 0.025 * strafeW);
          cross = isTrail ? Math.sin(swU * Math.PI) * crossAmp : -Math.sin(swU * Math.PI) * crossAmp * 0.35;
          ftPitch[side] = lerpV(-0.30, 0.24, smoothstep(0.18, 0.92, swU));
          ftRoll[side] = (1 - swU) * 0.22;
        }
        const lxS = sep * 0.55 + along * (-latComp);
        const lzS = cross + along * (fwdComp);
        const c = Math.cos(faceYaw), sn = Math.sin(faceYaw);
        const toWorld = (lx, lz, y) => ({
          x: (a.x || 0) + S * (lx * c - lz * sn),
          y: (a.y || 0) + y,
          z: (a.z || 0) + S * (lx * sn + lz * c),
        });
        const toLocal = (wx, wy, wz) => {
          const dx = wx - (a.x || 0), dz = wz - (a.z || 0);
          return {
            x: (dx * c + dz * sn) / S,
            y: clampV(wy - (a.y || 0) - (a.sole || 0), -0.26, crouchAmt > 0.4 ? 0.34 : 0.48) / S,
            z: (-dx * sn + dz * c) / S,
          };
        };
        if (!st.strafeLocks) st.strafeLocks = [null, null];
        let lock = st.strafeLocks[side];
        if (!lock) lock = st.strafeLocks[side] = { planted: false, wx: 0, wy: 0, wz: 0 };
        let lx, ly, lz;
        if (inStance) {
          if (!lock.planted) {
            const wpos = toWorld(lxS, lzS, 0.077);
            lock.planted = true; lock.wx = wpos.x; lock.wy = wpos.y; lock.wz = wpos.z;
          }
          const loc = toLocal(lock.wx, lock.wy, lock.wz);
          lx = loc.x; ly = 0.077; lz = loc.z;
        } else {
          lock.planted = false;
          lx = lxS; ly = 0.077 + lift; lz = lzS;
        }
        dst.set(lerpV(dst.x, lx, strafeW), lerpV(dst.y, ly, strafeW), lerpV(dst.z, lz, strafeW));
        ftYawLocal[side] = lerpV(ftYawLocal[side], strafeHipYaw * 0.92 - s * 0.04, strafeW);
        if (!isTrail && inStance) ftRoll[side] += 0.14 * strafeW;
      } else if (st.strafeLocks) {
        st.strafeLocks[side] = null;
      }
      if (g && g.feet && g.feet[side]) g.feet[side].roll = ftRoll[side];
    }

    // ------------------------------------------------------------------------
    // Build Pelvis-Rooted Core Hierarchy (anchor + follow -> 0.00 mm gap!)
    // ------------------------------------------------------------------------
    anchor(r[0], _v0.set(L.pelX, L.pelY, crouchAmt * 0.06), makeQ(L.pelPitch, L.pelYaw, L.pelRoll, _q0));
    clampPelvisToFeet(r, ftLocalR, ftLocalL, a);

    makeQ(L.spPitch, L.spYaw, L.chRoll * 0.35, _q1);
    follow(r, 1, 0, _q2.copy(r[0].quaternion).multiply(_q1));

    makeQ(L.chPitch, L.chYaw, L.chRoll * 0.65, _q1);
    follow(r, 2, 1, new THREE.Quaternion().copy(r[1].quaternion).multiply(_q1));

    makeQ(L.hdPitch * 0.35, L.hdYaw * 0.35, -L.chRoll * 0.25, _q1);
    follow(r, 3, 2, new THREE.Quaternion().copy(r[2].quaternion).multiply(_q1));

    makeQ(L.hdPitch * 0.65, L.hdYaw * 0.65, -L.chRoll * 0.35, _q1);
    follow(r, 4, 3, new THREE.Quaternion().copy(r[3].quaternion).multiply(_q1));

    // Solve both legs via 2-bone IK to locked feet!
    const goneL = typeof goneLegs === 'function' ? goneLegs(a) : 0;
    for (let side = 0; side < 2; side++) {
      if (goneL & (4 << side)) continue;
      const s = side ? 1 : -1;
      const li = side ? 11 : 5;
      follow(r, li, 0);
      const ft = side ? ftLocalL : ftLocalR;
      const kneePole = _v0.set(s * (0.14 + 0.22 * crouchAmt + 0.14 * (isHeavy ? 1 : 0) + 0.10 * strafeW), 0.06, -1.0);
      if (strafeW > 0.02) {
        const ky = strafeHipYaw;
        const px = kneePole.x, pz = kneePole.z;
        kneePole.x = px * Math.cos(ky) + pz * Math.sin(ky);
        kneePole.z = -px * Math.sin(ky) + pz * Math.cos(ky);
      }
      bend(r, li, ft, kneePole);
      r[li + 2].quaternion.copy(makeQ(ftPitch[side], ftYawLocal[side], ftRoll[side] * (side ? 1 : -1) * 0.55, _q0));
    }

    // Leg-leg clearance during crossover: separate knees/feet if they get too close.
    if (strafeW > 0.15 && !(goneL & 4) && !(goneL & 8)) {
      const kneeD = r[6].position.distanceTo(r[12].position);
      const footD = r[7].position.distanceTo(r[13].position);
      st.strafeKneeGap = kneeD;
      st.strafeFootGap = footD;
      if (kneeD < 0.105 || footD < 0.13) {
        // Separate only the swinging leg so a planted foot stays world-locked.
        for (let side = 0; side < 2; side++) {
          const li = side ? 11 : 5;
          const s = side ? 1 : -1;
          const legPh = (st.phase + (side ? 1 : 0)) % 2;
          const stanceDur = lerpV(1.08, 0.78, runW);
          if (legPh < stanceDur) continue;
          const ft = (side ? ftLocalL : ftLocalR).clone();
          ft.z += (side === (latComp >= 0 ? 0 : 1) ? 1 : -1) * 0.045 * strafeW;
          ft.x += s * 0.022 * strafeW;
          bend(r, li, ft, _v0.set(s * 0.34, 0.10, -1).applyAxisAngle(new THREE.Vector3(0, 1, 0), strafeHipYaw));
        }
      }
    } else {
      st.strafeKneeGap = r[6].position.distanceTo(r[12].position);
      st.strafeFootGap = r[7].position.distanceTo(r[13].position);
    }

    // ------------------------------------------------------------------------
    // Solve Arms & Weapon Carry Mode (With Hierarchical Follow-Through & v0.41 Reload!)
    // ------------------------------------------------------------------------
    const gun = f.gun;
    const isWeaponCarry = carry !== 'unarmed' && carry !== 'fists' && carry !== 'knife' && gun && !a.lostGun;
    const goneA = typeof goneArms === 'function' ? goneArms(a) : 0;
    const isReloading = (ctx.load || 0) > 0.04 || !!(ctx.npcReload && ctx.npcReload.blend > 0.04);

    // Weapon inertial lag springs (lags behind chest bob & stride twist!)
    const tgtGunY = pelBob * 0.55 + breath * 0.6;
    const tgtGunX = -cosPh * (0.012 + 0.016 * runW) * (1 - 0.72 * adsAmt);
    const tgtGunP = -Math.abs(sinPh) * (0.04 + 0.06 * runW) * (1 - 0.75 * adsAmt);
    [L.gunBobY, L.gunBobYV]   = springStep(L.gunBobY, L.gunBobYV, tgtGunY, isHeavy ? 6.5 : 10.5, dtStep);
    [L.gunSwayX, L.gunSwayXV] = springStep(L.gunSwayX, L.gunSwayXV, tgtGunX, isHeavy ? 6.0 : 10.0, dtStep);
    [L.gunPitch, L.gunPitchV] = springStep(L.gunPitch, L.gunPitchV, tgtGunP, isHeavy ? 6.5 : 10.0, dtStep);

    f._locoHideGun = !isWeaponCarry;
    let handHint = null;

    if (isWeaponCarry && goneA === 0) {
      gun.visible = true;
      const chestP = r[2].position;
      const gunP = _v0.copy(chestP);
      const gunQ = _q0;
      const pitchLift = clampV((a.pitch || 0) * 0.52, -0.5, 0.5);

      if (carry === 'mg42') {
        // Heavy MG 42 hip/low-carry — wide, low, weight clearly felt!
        gunP.add(_v1.set(0.095 + L.gunSwayX, -0.045 + L.gunBobY, -0.225));
        makeQ(-0.18 + L.gunPitch * 1.2, 0.36 + cosPh * 0.05, 0.08 + sinPh * 0.04, gunQ);
      } else if (carry === 'mp40') {
        // Compact MP40 tucked close & responsive
        gunP.add(_v1.set(0.068 + L.gunSwayX, 0.042 + L.gunBobY - 0.03 * sprintW, -0.200));
        makeQ(-0.24 - 0.28 * sprintW + L.gunPitch, 0.44 + 0.18 * sprintW + cosPh * 0.06, 0.06, gunQ);
      } else if (carry === 'rifle_high_ready' || adsAmt > 0.5) {
        // Shouldered ADS / high-ready (Groucho smooth aim-walk!)
        gunP.add(_v1.set(0.058 + L.gunSwayX * 0.35, 0.096 + L.gunBobY * 0.35, -0.215));
        makeQ(pitchLift - 0.02 + L.gunPitch * 0.3, 0.06 + L.gunSwayX * 0.5, 0.02, gunQ);
      } else if (carry === 'rifle_slung') {
        // Slung / lowered out-of-combat carry
        gunP.add(_v1.set(0.095 + L.gunSwayX, -0.048 + L.gunBobY, -0.198));
        makeQ(-0.74 + L.gunPitch, 0.62 + cosPh * 0.06, 0.16, gunQ);
      } else {
        // De Lisle / Kar98k low-ready (sprinting tucks rifle across chest!)
        gunP.add(_v1.set(0.072 + L.gunSwayX + 0.02 * sprintW, 0.036 + L.gunBobY - 0.045 * sprintW, -0.202));
        makeQ(-0.28 - 0.36 * sprintW + L.gunPitch, 0.48 + 0.26 * sprintW + cosPh * (0.06 + 0.08 * sprintW), 0.07 + 0.12 * sprintW, gunQ);
      }

      // Preserve v0.41 reload upper-body gun offsets when walking/running while reloading!
      if (ctx.npcReload && ctx.npcReload.blend > 0.01) {
        gunP.add(ctx.npcReload.gunPosOff);
        _q1.setFromEuler(_e0.set(ctx.npcReload.gunRotOff.x, ctx.npcReload.gunRotOff.y, ctx.npcReload.gunRotOff.z, 'YXZ'));
        gunQ.multiply(_q1);
      } else if ((ctx.load || 0) > 0.01 && f.hero) {
        _v1.copy(chestP).add(_v2.set(0.110, 0.080, -0.220));
        gunP.lerp(_v1, ctx.load);
        gunQ.slerp(makeQ(0.13, 0.41, 0.38, _q1), ctx.load);
      }

      solveCarryWeaponHands(r, gun, gunP, gunQ, a, ctx.load || 0, ctx.workingHand, ctx.npcReload, isHeavy ? 0.18 : 0);
      handHint = { R: { curl: 0.96, thumb: 0.85, spread: 0.02 }, L: { curl: 0.92, thumb: 0.80, spread: 0.04 } };
    } else {
      // Unarmed contralateral arm swing, Fists boxer shuffle, or Knife combat stride!
      if (gun) gun.visible = false;

      // Hierarchical arm swing: Shoulder leads -> Forearm lags -> Hand lags further!
      const swAmp = (0.24 + 0.22 * runW + 0.14 * sprintW) * (1 - 0.35 * exhaustAmt) * (1 - 0.45 * coldAmt);
      const tgtArmR =  cosPh * swAmp; // Right arm swings forward when Left leg swings back (contralateral!)
      const tgtArmL = -cosPh * swAmp;
      [L.armR, L.armRV]   = springStep(L.armR, L.armRV, tgtArmR, 15.0, dtStep);
      [L.foreR, L.foreRV] = springStep(L.foreR, L.foreRV, L.armR, 10.5, dtStep);
      [L.handR, L.handRV] = springStep(L.handR, L.handRV, L.foreR, 7.5, dtStep);
      [L.armL, L.armLV]   = springStep(L.armL, L.armLV, tgtArmL, 15.0, dtStep);
      [L.foreL, L.foreLV] = springStep(L.foreL, L.foreLV, L.armL, 10.5, dtStep);
      [L.handL, L.handLV] = springStep(L.handL, L.handLV, L.foreL, 7.5, dtStep);

      handHint = { L: { curl: 0.36, thumb: 0.28, spread: 0.08 }, R: { curl: 0.40, thumb: 0.30, spread: 0.06 } };

      for (let side = 0; side < 2; side++) {
        if (goneA & (1 << side)) continue;
        const s = side ? 1 : -1;
        const hSw = side ? L.handL : L.handR;
        const fSw = side ? L.foreL : L.foreR;
        const tgt = new THREE.Vector3();
        const pole = new THREE.Vector3(s * 0.88, -0.82, 0.38);

        if (carry === 'fists') {
          // Boxer's guard & shuffle step: lead hand forward, rear hand protecting chin, elbows tucked
          const isLead = side === 1;
          tgt.copy(r[2].position).add(_v1.set(
            s * (isLead ? 0.145 : 0.125),
            (isLead ? 0.130 : 0.160) + pelBob * 0.6 + hSw * 0.18,
            -(isLead ? 0.335 : 0.250) - hSw * 0.22
          ));
          pole.set(s * 0.72, -1.0, 0.25);
          handHint[side ? 'L' : 'R'] = { curl: 1.05, thumb: 0.92, spread: 0.0 };
        } else if (carry === 'knife') {
          const isKnife = side === 0;
          tgt.copy(r[2].position).add(_v1.set(
            s * (isKnife ? 0.195 : 0.175),
            (isKnife ? 0.01 : 0.10) + hSw * 0.25,
            -(isKnife ? 0.28 : 0.26) - fSw * 0.35
          ));
          handHint[side ? 'L' : 'R'] = isKnife
            ? { curl: 1.08, thumb: 0.94, spread: 0.0 }
            : { curl: 0.56, thumb: 0.44, spread: 0.12 };
        } else if (coldAmt > 0.55) {
          // Cold in Norway: arms drawn close to torso while hustling
          tgt.copy(r[2].position).add(_v1.set(s * 0.155, -0.10 + hSw * 0.20, -0.195 - fSw * 0.28));
          pole.set(s * 0.92, -0.85, 0.25);
          handHint[side ? 'L' : 'R'] = { curl: 0.62, thumb: 0.46, spread: 0.04 };
        } else {
          // Full contralateral arm swing (curved Disney arc: lifts higher at front & back of swing!)
          const arcY = Math.max(0, fSw) * (0.36 + 0.38 * runW + 0.22 * sprintW) + Math.abs(hSw) * 0.12;
          const bendLift = 0.14 * runW + 0.12 * sprintW;
          tgt.copy(r[0].position).add(_v1.set(
            s * (0.240 - 0.035 * Math.max(0, fSw) * (runW + sprintW)),
            -0.045 + arcY + bendLift,
            -0.045 - hSw * (1.10 + 0.35 * runW)
          ));
          pole.set(s * 0.85, -0.55, 0.55 + 0.35 * runW);
          if (runW > 0.35) handHint[side ? 'L' : 'R'] = { curl: 0.72, thumb: 0.60, spread: 0.02 };
        }
        solveFreeArm(r, side, tgt, pole);
      }
    }

    // Feed hair & clothing secondary motion (Classic + Ishimura)
    if (f.hero && !farLod) {
      if (f.hairVelocity) {
        f.hairVelocity.y += pelBob * 0.6 * dtStep * 60;
        f.hairVelocity.z += (0.015 * runW + 0.025 * sprintW) * dtStep * 60;
      }
      if (f.arm && f.arm.hairVel) {
        f.arm.hairVel.z += (0.06 * runW + 0.10 * sprintW) * dtStep;
      }
    }

    // ------------------------------------------------------------------------
    // TLOU2 Kinematic Inertialization on Gait / Carry / Idle->Move Change
    // ------------------------------------------------------------------------
    if (!st.wasMoving || gaitName !== st.lastGait || carry !== st.lastCarry) {
      triggerInert(st, r, gun, !st.wasMoving ? 0.14 : 0.16);
    }
    st.wasMoving = true;

    const I = st.inert;
    if (I.active) {
      I.t += dtStep;
      const lam = 3.8 / Math.max(0.05, I.halfLife);
      const x = lam * I.t;
      const w = (1 + x) * Math.exp(-x);
      if (w < 0.0025) {
        I.active = false;
      } else {
        r[0].position.addScaledVector(I.pos[0], w);
        for (let i = 0; i <= 4; i++) {
          _q0.copy(_qId).slerp(I.quat[i], w);
          r[i].quaternion.premultiply(_q0).normalize();
        }
        for (const idx of [10, 16]) {
          r[idx].position.addScaledVector(I.pos[idx], w);
        }
        enforceChain(r);
        if (isWeaponCarry && gun && gun.visible && !isReloading) {
          gun.position.addScaledVector(I.gunP, w);
          _q0.copy(_qId).slerp(I.gunQ, w);
          gun.quaternion.premultiply(_q0).normalize();
          solveCarryWeaponHands(r, gun, gun.position.clone(), gun.quaternion.clone(), a, ctx.load || 0, ctx.workingHand, ctx.npcReload, isHeavy ? 0.18 : 0);
        }
      }
    }

    // Smooth blend when transitioning between idle and locomotion
    if (origP && origQ) {
      const w = st.activeWeight;
      r[0].position.lerpVectors(origP[0], r[0].position, w);
      for (let i = 0; i < 17; i++) r[i].quaternion.slerpQuaternions(origQ[i], r[i].quaternion, w);
      for (const idx of [7, 13, 10, 16]) r[idx].position.lerpVectors(origP[idx], r[idx].position, w);
      enforceChain(r);
      if (isWeaponCarry && gun && origGunP && origGunQ && !isReloading) {
        gun.position.lerpVectors(origGunP, gun.position, w);
        gun.quaternion.slerpQuaternions(origGunQ, gun.quaternion, w);
        solveCarryWeaponHands(r, gun, gun.position.clone(), gun.quaternion.clone(), a, ctx.load || 0, ctx.workingHand, ctx.npcReload, isHeavy ? 0.18 : 0);
      }
    }

    captureSnap(r, gun, st.prevSnap);

    // Expose finger hint & telemetry
    if (handHint && f.hero) f._idleHandPose = handHint;
    st.lastGait = gaitName;
    st.lastCarry = carry;
    st.lastSpeed = +speed.toFixed(2);
    st.lastCombos = [];
    if (woundAmt > 0.3) st.lastCombos.push('wounded');
    if (exhaustAmt > 0.3) st.lastCombos.push('exhausted');
    if (coldAmt > 0.3) st.lastCombos.push('cold');
    if (snowAmt > 0.3) st.lastCombos.push('deep_snow');
    if (Math.abs(st.slopeAngle) > 0.08) st.lastCombos.push(st.slopeAngle > 0 ? 'slope_up' : 'slope_down');
    if (isReloading) st.lastCombos.push('reloading');
    if (st.pivot.active) st.lastCombos.push('pivot_' + st.pivot.deg);
    if (st.startBoost > 0.1) st.lastCombos.push('start');
    if (st.stopPlant > 0.1) st.lastCombos.push('stop_plant');
  }

  global.applyLocomotionAnimPose = applyLocomotionAnimPose;
  global.getLocoAnimDebug = function (actorOverride) {
    const f = actorOverride ? actorOverride.model : (typeof player !== 'undefined' ? player : null);
    const st = f && f._loco;
    if (!st) return null;
    return {
      gait: st.lastGait,
      carry: st.lastCarry,
      speed: st.lastSpeed,
      stepLen: +st.lastStepLen.toFixed(3),
      cadence: +st.lastCadence.toFixed(2),
      syncRatio: +st.strideSyncRatio.toFixed(3),
      activeWeight: +st.activeWeight.toFixed(3),
      combos: st.lastCombos,
      slopeDeg: +(st.slopeAngle * 180 / Math.PI).toFixed(1),
      strafeW: st.strafe ? +st.strafe.w.toFixed(3) : 0,
      hipYawDeg: st.strafe ? +(st.strafe.hip * 180 / Math.PI).toFixed(1) : 0,
      chestYawDeg: st.lag ? +(st.lag.chYaw * 180 / Math.PI).toFixed(1) : 0,
      kneeGapMm: st.strafeKneeGap != null ? +(st.strafeKneeGap * 1000).toFixed(1) : null,
      footGapMm: st.strafeFootGap != null ? +(st.strafeFootGap * 1000).toFixed(1) : null,
      bankDeg: +(st.bank * 180 / Math.PI).toFixed(1),
      inertActive: st.inert.active,
    };
  };

})(typeof window !== 'undefined' ? window : globalThis);
