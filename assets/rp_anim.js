'use strict';
// BlackRain v0.22 — 114 Full-Skeleton RP/Panic Animations + 100 Downed Agony Animations
// Motion Matching + Inertialization blending, Enemy 50/50 Execute-or-Leave AI, Surrender/Capture system
const RP_ANIM_CATALOG = (() => {
 const list = [];
 const add = (id, cat, label, base, v = {}) => list.push({ id, cat, label, base, ...v });

 // 1. Lotus Sit on Floor (8)
 const lotusVars = [
  ['lotus_calm', 'Лотос — спокойствие', { sway: 0.04, breath: 1.4, lean: 0.02, hands: 'knees' }],
  ['lotus_breathe', 'Лотос — глубокое дыхание', { sway: 0.02, breath: 2.2, lean: -0.04, hands: 'knees' }],
  ['lotus_slump', 'Лотос — усталость', { sway: 0.03, breath: 1.1, lean: 0.24, hands: 'lap', headDrop: 0.28 }],
  ['lotus_cold', 'Лотос — холод', { sway: 0.02, breath: 2.8, lean: 0.22, hands: 'hug', shiver: 1 }],
  ['lotus_alert', 'Лотос — осмотр', { sway: 0.03, breath: 1.7, lean: -0.02, hands: 'knees', scan: 0.65 }],
  ['lotus_pain', 'Лотос — боль', { sway: 0.05, breath: 2.6, lean: 0.26, hands: 'clutch_abdomen', headDrop: 0.22 }],
  ['lotus_pray', 'Лотос — склонив голову', { sway: 0.02, breath: 1.2, lean: 0.16, hands: 'clasp', headDrop: 0.42 }],
  ['lotus_rest', 'Лотос — опора руками сзади', { sway: 0.02, breath: 1.5, lean: -0.18, hands: 'back_brace' }]
 ];
 for (const [id, label, v] of lotusVars) add(id, 'lotus', label, 'lotus', v);

 // 2. Sitting on Chair / Crate / Edge (10)
 const chairVars = [
  ['chair_relaxed', 'Сидя — расслабленно', { lean: 0.05, hands: 'thighs', breath: 1.5 }],
  ['chair_elbows', 'Сидя — локти на коленях', { lean: 0.34, hands: 'elbows_knees', headDrop: 0.18 }],
  ['chair_slouch', 'Сидя — сутулость', { lean: 0.22, hands: 'lap', headDrop: 0.32 }],
  ['chair_nervous', 'Сидя — нервная дрожь ног', { lean: 0.16, hands: 'clasp', legBounce: 1, scan: 0.45 }],
  ['chair_crossed', 'Сидя — руки скрещены', { lean: -0.04, hands: 'hug', breath: 1.6 }],
  ['chair_headhands', 'Сидя — голова в руках', { lean: 0.40, hands: 'head_cover', headDrop: 0.42 }],
  ['chair_lookback', 'Сидя — оглядываясь', { lean: 0.08, hands: 'thighs', scan: 0.82 }],
  ['chair_cold', 'Сидя — озябший', { lean: 0.25, hands: 'rub_hands', shiver: 1 }],
  ['chair_pain', 'Сидя — держась за живот', { lean: 0.30, hands: 'clutch_abdomen', headDrop: 0.20 }],
  ['chair_exhaust', 'Сидя — откинув голову', { lean: -0.16, hands: 'hang', headDrop: -0.34, breath: 2.6 }]
 ];
 for (const [id, label, v] of chairVars) add(id, 'chair', label, 'chair', v);

 // 3. Lying Down (10)
 const lieVars = [
  ['lie_back_flat', 'Лёжа на спине', { side: 0, curl: 0, hands: 'sides', breath: 1.4 }],
  ['lie_back_knees', 'Лёжа на спине — колени согнуты', { side: 0, curl: 0.35, hands: 'abdomen', breath: 1.6 }],
  ['lie_side_l', 'Лёжа на левом боку', { side: -1, curl: 0.32, hands: 'pillow', breath: 1.4 }],
  ['lie_side_r', 'Лёжа на правом боку', { side: 1, curl: 0.32, hands: 'pillow', breath: 1.4 }],
  ['lie_fetal_l', 'Лёжа калачиком (влево)', { side: -1, curl: 0.88, hands: 'hug', shiver: 0.6 }],
  ['lie_fetal_r', 'Лёжа калачиком (вправо)', { side: 1, curl: 0.88, hands: 'hug', shiver: 0.6 }],
  ['lie_prone_elbows', 'Лёжа на животе на локтях', { side: 2, curl: 0.12, hands: 'elbows_prop', breath: 1.8 }],
  ['lie_sprawl', 'Лёжа пластом от усталости', { side: 0, curl: 0.05, hands: 'sprawl', breath: 2.5 }],
  ['lie_cold_curl', 'Лёжа — дрожь от холода', { side: -1, curl: 0.94, hands: 'hug', shiver: 1.2 }],
  ['lie_pain_back', 'Лёжа на спине — боль', { side: 0, curl: 0.45, hands: 'clutch_chest', breath: 2.9 }]
 ];
 for (const [id, label, v] of lieVars) add(id, 'lie', label, 'lie', v);

 // 4. Smooth Posture Transitions (12)
 const transVars = [
  ['tr_stand_lotus', 'Переход: встать -> лотос', { from: 'stand', to: 'lotus', dur: 0.85 }],
  ['tr_lotus_stand', 'Переход: лотос -> встать', { from: 'lotus', to: 'stand', dur: 0.85 }],
  ['tr_stand_chair', 'Переход: встать -> сесть', { from: 'stand', to: 'chair', dur: 0.68 }],
  ['tr_chair_stand', 'Переход: сесть -> встать', { from: 'chair', to: 'stand', dur: 0.68 }],
  ['tr_stand_lie_back', 'Переход: встать -> лечь на спину', { from: 'stand', to: 'lie_back', dur: 1.05 }],
  ['tr_stand_lie_side', 'Переход: встать -> лечь на бок', { from: 'stand', to: 'lie_side', dur: 0.98 }],
  ['tr_stand_lie_fetal', 'Переход: встать -> свернуться', { from: 'stand', to: 'lie_fetal', dur: 1.05 }],
  ['tr_sit_lie', 'Переход: сидя -> лечь', { from: 'chair', to: 'lie_back', dur: 0.82 }],
  ['tr_lie_sit', 'Переход: лёжа -> сесть', { from: 'lie_back', to: 'chair', dur: 0.82 }],
  ['tr_lie_stand', 'Переход: лёжа -> встать', { from: 'lie_back', to: 'stand', dur: 1.10 }],
  ['tr_crouch_lotus', 'Переход: присед -> лотос', { from: 'crouch', to: 'lotus', dur: 0.65 }],
  ['tr_lotus_crouch', 'Переход: лотос -> присед', { from: 'lotus', to: 'crouch', dur: 0.65 }]
 ];
 for (const [id, label, v] of transVars) add(id, 'transition', label, 'transition', v);

 // 5. Cold / Rain Reactions (14)
 const coldVars = [
  ['cold_hug_tight', 'Холод — обнять себя', { hands: 'hug', shiver: 1.0, lean: 0.22 }],
  ['cold_rub_hands', 'Холод — потирать ладони', { hands: 'rub_hands', shiver: 0.7, lean: 0.14 }],
  ['cold_blow_hands', 'Холод — греть руки дыханием', { hands: 'blow_hands', shiver: 0.6, lean: 0.16 }],
  ['cold_shiver_hunch', 'Холод — сильная дрожь', { hands: 'hug', shiver: 1.4, lean: 0.28, headDrop: 0.24 }],
  ['cold_shift_feet', 'Холод — переминаться с ноги на ногу', { hands: 'hug', shiver: 0.8, shiftFeet: 1 }],
  ['cold_tuck_chin', 'Холод — втянуть голову в ворот', { hands: 'hug', shiver: 0.9, headDrop: 0.34, lean: 0.20 }],
  ['cold_shake_rain', 'Дождь — стряхнуть воду с рук', { hands: 'shake_hands', shiver: 0.5, lean: 0.08 }],
  ['cold_wipe_face', 'Дождь — вытереть лицо', { hands: 'wipe_face', shiver: 0.4, lean: 0.06 }],
  ['cold_armpits', 'Холод — спрятать кисти под мышки', { hands: 'hug', shiver: 1.1, lean: 0.18 }],
  ['cold_stamp', 'Холод — притоптывать', { hands: 'rub_hands', shiver: 0.9, shiftFeet: 1.5 }],
  ['cold_crouch_huddle', 'Холод — сжаться в приседе', { hands: 'hug', shiver: 1.2, crouch: 0.72, lean: 0.34 }],
  ['cold_chatter', 'Холод — стук зубов', { hands: 'hug', shiver: 1.5, headDrop: 0.22, lean: 0.24 }],
  ['cold_shoulders_up', 'Холод — поднятые плечи', { hands: 'hug', shiver: 0.85, lean: 0.16 }],
  ['cold_exhale_steam', 'Холод — тёплый выдох', { hands: 'blow_hands', shiver: 0.5, breath: 2.4 }]
 ];
 for (const [id, label, v] of coldVars) add(id, 'cold', label, 'cold', v);

 // 6. Fear / Stress / Panic / Surrender / Cry / Butt-Scoot / Beg (20)
 const fearVars = [
  ['fear_flinch', 'Страх — резкое вздрагивание', { hands: 'defend', recoil: 1, shiver: 0.9 }],
  ['fear_cover_head', 'Страх — закрыть голову руками', { hands: 'head_cover', crouch: 0.42, shiver: 1.1 }],
  ['fear_cover_ears', 'Страх — зажать уши', { hands: 'ears_cover', crouch: 0.38, shiver: 1.2 }],
  ['fear_tremble_crouch', 'Паника — дрожащий присед', { hands: 'hug', crouch: 0.82, shiver: 1.4, scan: 0.5 }],
  ['fear_check_left', 'Тревога — взгляд через левое плечо', { hands: 'guard_low', scan: -0.95, lean: 0.12 }],
  ['fear_check_right', 'Тревога — взгляд через правое плечо', { hands: 'guard_low', scan: 0.95, lean: 0.12 }],
  ['fear_scan_180', 'Паранойя — круговой осмотр', { hands: 'guard_low', scan: 1.15, breath: 3.1 }],
  ['fear_hypervent', 'Паника — тяжёлое дыхание', { hands: 'clutch_chest', breath: 4.2, lean: 0.24, shiver: 1.0 }],
  ['fear_cower', 'Страх — пригнуться в защите', { hands: 'defend', crouch: 0.65, headDrop: 0.30, shiver: 1.2 }],
  ['fear_stepback', 'Страх — отшатнуться', { hands: 'defend', lean: -0.18, recoil: 0.8 }],
  ['fear_heart_grip', 'Стресс — схватиться за сердце', { hands: 'clutch_chest', breath: 3.6, lean: 0.18 }],
  ['fear_freeze', 'Ступор — замереть', { hands: 'tense', shiver: 0.65, breath: 3.2 }],
  ['fear_wipe_tears', 'Стресс — вытереть слёзы', { hands: 'wipe_face', headDrop: 0.22, shiver: 0.7 }],
  ['fear_weak_knees', 'Ужас — подкашиваются колени', { hands: 'hug', crouch: 0.52, shiver: 1.35, lean: 0.26 }],
  ['panic_surrender', 'Сдаться — выйти с поднятыми руками', { hands: 'hands_up', surrender: true, shiver: 0.6, breath: 2.8 }],
  ['panic_cry', 'Заплакать — прикрыть лицо', { hands: 'cry_face', crouch: 0.25, shiver: 1.1, headDrop: 0.32, crying: true }],
  ['panic_sob_kneel', 'Рыдать на коленях', { hands: 'cry_face', crouch: 0.78, shiver: 1.5, headDrop: 0.42, crying: true }],
  ['panic_cower_curl', 'Зажаться в комок', { hands: 'head_cover', crouch: 0.88, shiver: 1.4, headDrop: 0.45 }],
  ['panic_butt_scoot', 'Ползти назад на заднице', { baseOverride: 'butt_scoot', shiver: 1.3, breath: 3.6 }],
  ['panic_beg', 'Умолять — протянуть дрожащие ладони', { hands: 'beg_palms', crouch: 0.72, shiver: 1.35, headDrop: -0.18, crying: true }]
 ];
 for (const [id, label, v] of fearVars) add(id, 'fear', label, v.baseOverride || 'fear', v);

 // 7. Pain by Body Zone (24)
 const painSpecs = [
  ['head', 'голова', 4, [0, 0.02, -0.11]],
  ['neck', 'шея', 3, [0, 0.01, -0.09]],
  ['chest', 'грудь', 2, [0.02, 0.02, -0.15]],
  ['ribsL', 'левые рёбра', 2, [-0.11, -0.03, -0.10]],
  ['ribsR', 'правые рёбра', 2, [0.11, -0.03, -0.10]],
  ['abdomen', 'живот', 1, [0, -0.02, -0.15]],
  ['groin', 'пах', 0, [0, -0.09, -0.13]],
  ['shoulderL', 'левое плечо', 8, [-0.04, 0.02, -0.07]],
  ['shoulderR', 'правое плечо', 14, [0.04, 0.02, -0.07]],
  ['armL', 'левая рука', 9, [-0.02, 0, -0.06]],
  ['armR', 'правая рука', 15, [0.02, 0, -0.06]],
  ['thighL', 'левое бедро', 5, [-0.04, -0.16, -0.09]],
  ['thighR', 'правое бедро', 11, [0.04, -0.16, -0.09]],
  ['shinL', 'левая голень', 6, [-0.03, -0.18, -0.07]],
  ['shinR', 'правая голень', 12, [0.03, -0.18, -0.07]],
  ['lowerBack', 'поясница', 1, [0, -0.01, 0.13]]
 ];
 for (const [zone, ru, bone, off] of painSpecs) {
  add('pain_' + zone + '_stand', 'pain', 'Боль (' + ru + ') — стоя', 'pain', { zone, bone, off, crouch: 0.12, intensity: 0.72 });
 }
 for (let i = 0; i < 8; i++) {
  const [zone, ru, bone, off] = painSpecs[i];
  add('pain_' + zone + '_severe', 'pain', 'Сильная боль (' + ru + ') — согнувшись', 'pain', { zone, bone, off, crouch: 0.56, intensity: 1.0, shiver: 1.1 });
 }

 // 8. Ladder Mount / Climb / Top-Clamber-onto-Asphalt / Dismount (16)
 const ladderVars = [
  ['lad_approach_grab', 'Лестница — подход и хват', { phase: 'mount', u: 0.2 }],
  ['lad_mount_step_l', 'Лестница — шаг левой на перекладину', { phase: 'mount', u: 0.6 }],
  ['lad_mount_step_r', 'Лестница — шаг правой на перекладину', { phase: 'mount', u: 0.9 }],
  ['lad_climb_pull_l', 'Лестница — подтягивание левой', { phase: 'climb', u: 0.25 }],
  ['lad_climb_pull_r', 'Лестница — подтягивание правой', { phase: 'climb', u: 0.75 }],
  ['lad_climb_pause', 'Лестница — передышка на ступенях', { phase: 'climb', u: 0.5 }],
  ['lad_clamber_rim_grab', 'Лестница — хват за край асфальта', { phase: 'clamber', u: 0.15 }],
  ['lad_clamber_chest_pull', 'Лестница — вытягивание груди на край', { phase: 'clamber', u: 0.40 }],
  ['lad_clamber_leg_swing', 'Лестница — заброс ноги на асфальт', { phase: 'clamber', u: 0.68 }],
  ['lad_clamber_rise', 'Лестница — подъём на асфальте', { phase: 'clamber', u: 0.92 }],
  ['lad_top_kneel', 'Лестница — встать на колени у люка', { phase: 'mount_down', u: 0.25 }],
  ['lad_top_leg_over', 'Лестница — спуск ноги в люк', { phase: 'mount_down', u: 0.75 }],
  ['lad_descend_step', 'Лестница — шаг вниз', { phase: 'descend', u: 0.5 }],
  ['lad_dismount_l', 'Лестница — сход с нижней ступени (лев.)', { phase: 'dismount', u: 0.4 }],
  ['lad_dismount_r', 'Лестница — сход с нижней ступени (прав.)', { phase: 'dismount', u: 0.8 }],
  ['lad_dismount_absorb', 'Лестница — спрыгивание с амортизацией', { phase: 'dismount', u: 0.95 }]
 ];
 for (const [id, label, v] of ladderVars) add(id, 'ladder', label, 'ladder', v);

 // 13. Ishimura (40 retargeted clips from ethan_rigged.glb)
 if (typeof IshimuraAnims !== 'undefined' && IshimuraAnims.names) {
  const lbls = (typeof ISHIMURA_RP_LABELS !== 'undefined') ? ISHIMURA_RP_LABELS : {};
  for (const nm of IshimuraAnims.names) {
   add('ishimura_' + nm, 'ishimura', 'Ишимура: ' + (lbls[nm] || nm), 'ishimura', { clip: nm });
  }
 }

 return list;
})();
window.RP_ANIM_CATALOG = RP_ANIM_CATALOG;
const _RP_BY_ID = Object.fromEntries(RP_ANIM_CATALOG.map(x => [x.id, x]));

// =============================================================================
// 100 AGONY / DOWNED-DYING ANIMATIONS (AGONY_ANIM_CATALOG.length === 100)
// =============================================================================
const AGONY_ANIM_CATALOG = (() => {
 const modes = ['writhe_back', 'writhe_side', 'clutch_chest', 'clutch_gut', 'clutch_throat', 'elbow_crawl', 'claw_mud', 'arch_convulse', 'weak_kick', 'roll_over'];
 const zones = ['head', 'neck', 'chest', 'abdomen', 'groin', 'armL', 'armR', 'thighL', 'thighR', 'back'];
 const list = [];
 for (let i = 0; i < 100; i++) {
  const mode = modes[i % modes.length];
  const zone = zones[Math.floor(i / modes.length) % zones.length];
  list.push({
   id: 'agony_' + mode + '_' + zone + '_' + i,
   mode, zone,
   side: (i % 3) - 1,
   freq: 1.8 + (i % 7) * 0.42,
   amp: 0.55 + (i % 5) * 0.12,
   crawlSpeed: (mode === 'elbow_crawl' || mode === 'claw_mud') ? (0.14 + (i % 4) * 0.04) : 0,
   dur: 5.5 + (i % 6) * 1.1
  });
 }
 return list;
})();
window.AGONY_ANIM_CATALOG = AGONY_ANIM_CATALOG;

function startAgony(a, f, zone = 'chest') {
 if (!a || !f || a.agony?.active) return null;
 if ((a.loss || 0) & (typeof headBits !== 'undefined' ? headBits : 12288)) return null;
 const matching = AGONY_ANIM_CATALOG.filter(x => x.zone === zone);
 const pool = matching.length ? matching : AGONY_ANIM_CATALOG;
 const prof = pool[Math.floor(Math.random() * pool.length)];
 a.agony = {
  active: true, id: prof.id, prof, t: 0, dur: prof.dur,
  enemyChoice: null, chosenBy: null, finished: false
 };
 if (typeof playEthanVocal === 'function') playEthanVocal('death', a, true);
 return a.agony;
}
window.startAgony = startAgony;

function finishAgony(a, f, executed = false) {
 if (!a || !a.agony) return;
 a.agony.active = false;
 a.agony.finished = true;
 a.agony.executed = executed;
 a.dead = true; a.hp = 0;
 if (a === p) a.out = 1;
 if (f && !f.rag && typeof startRag === 'function') startRag(a, f);
}
window.finishAgony = finishAgony;

function _snapshotPose(r) {
 return r.map(b => ({ p: b.position.clone(), q: b.quaternion.clone() }));
}

function setRpAnim(id, actor = null) {
 const a = actor || (typeof p !== 'undefined' ? p : null);
 if (!a) return false;
 if (!id || !_RP_BY_ID[id]) { a._rpManual = null; a.surrendering = false; return false; }
 a._rpManual = id;
 a._rpManualT = 0;
 a.surrendering = id === 'panic_surrender';
 if (a.surrendering && a === p) { a.hands = true; a.aim = false; }
 return true;
}
function clearRpAnim(actor = null) {
 const a = actor || (typeof p !== 'undefined' ? p : null);
 if (a) { a._rpManual = null; a._rpManualT = 0; a.surrendering = false; }
}
window.setRpAnim = setRpAnim;
window.clearRpAnim = clearRpAnim;

function _pickContextRp(a, f) {
 if (a.climb && a.climb.phase === 'clamber') return { def: _RP_BY_ID.lad_clamber_chest_pull, w: 1, u: a.climb.clamberU || 0 };
 if (a.climb && a.climb.phase === 'exit') return { def: _RP_BY_ID.lad_dismount_r, w: 0.85, u: a.climb.dismountU || 0 };
 if (a._rpManual && _RP_BY_ID[a._rpManual]) {
  if (a.out > 0 || a.hp <= 0 || a.dead) { a._rpManual = null; a.surrendering = false; return null; }
  if (a === p && ((a.striding || 0) > 0.25 || a.aim || a.swing > 0 || a.vault > 0 || a.climb)) {
   a._rpManual = null; a.surrendering = false;
  } else {
   return { def: _RP_BY_ID[a._rpManual], w: 1, u: a._rpManualT || 0 };
  }
 }
 const busy = (a.striding || 0) > 0.14 || a.aim || a.swing > 0 || a.reload > 0 || a.healing > 0 || a.press > 0 || a.stance === 2 || a.climb || a.captive;
 if (busy) return null;
 if ((a.pain || 0) > 36 && a.holes?.length) {
  const h = a.holes[0], b = h.bone ?? 2, severe = (a.pain || 0) > 68;
  const zMap = { 4: 'head', 3: 'neck', 2: 'chest', 1: 'abdomen', 0: 'groin', 8: 'shoulderL', 14: 'shoulderR', 9: 'armL', 15: 'armR', 5: 'thighL', 11: 'thighR', 6: 'shinL', 12: 'shinR' };
  const z = zMap[b] || 'chest';
  const id = (severe && _RP_BY_ID['pain_' + z + '_severe']) ? ('pain_' + z + '_severe') : ('pain_' + z + '_stand');
  if (_RP_BY_ID[id]) return { def: _RP_BY_ID[id], w: clamp(((a.pain || 0) - 32) / 55, 0.25, 0.78), u: 0 };
 }
 if ((a.panic || 0) > 48 || (a.fear || 0) > 58) {
  const id = (a.panic || 0) > 82 ? 'panic_cry' : (a.panic || 0) > 70 ? 'fear_hypervent' : 'fear_scan_180';
  return { def: _RP_BY_ID[id], w: clamp(((a.fear || a.panic || 0) - 44) / 52, 0.22, 0.68), u: 0 };
 }
 if ((a.cold || 0) > 38 && !a.under && !insideRoom(a.x || 0, a.z || 0)) {
  const coldPool = _RP_BY_ID.ishimura_idle_shiver ? ['ishimura_idle_shiver', 'cold_hug_tight', 'cold_rub_hands', 'cold_shiver_hunch'] : ['cold_hug_tight', 'cold_rub_hands', 'cold_shiver_hunch'];
  const idx = Math.floor((now * 0.12 + (a.uid || 0)) % coldPool.length);
  const id = coldPool[idx];
  return { def: _RP_BY_ID[id], w: clamp(((a.cold || 0) - 35) / 58, 0.24, 0.72), u: 0 };
 }
 return null;
}

// Tick RP timers, Agony writhing/crawling, Enemy 50/50 finish-off vs leave, and Surrender capture chance
function tickRpAnims() {
 const actors = typeof p !== 'undefined' && p ? [p, ...(typeof clones !== 'undefined' ? clones : []), ...(typeof enemy !== 'undefined' ? enemy : [])] : [];
 for (const a of actors) {
  if (!a) continue;
  const f = a === p ? player : a.model;
  if (a._rpManual && a.hp > 0 && !a.dead) {
   a._rpManualT = (a._rpManualT || 0) + dt;
   // Backwards butt-scoot actually scoots backward along ground!
   if (a._rpManual === 'panic_butt_scoot') {
    const yaw = a.facing ?? a.yaw ?? 0;
    const scoot = Math.max(0, Math.sin(now * 5.2)) * 0.48 * dt;
    if (typeof move === 'function') move(a, -Math.sin(yaw) * scoot, Math.cos(yaw) * scoot, 0.85);
   }
  }
  // v0.25 hotfix: RP "Сдаться" keeps Ethan in a pure hands-up surrender pose (NEVER spawns a wooden post or ties Ethan up!)
  // Active agony state: writhe, crawl weakly, enemy 50/50 execute or leave, fade to ragdoll death
  if (a.agony && a.agony.active) {
   const ag = a.agony;
   ag.t += dt;
   if (ag.prof.crawlSpeed > 0 && ag.t < ag.dur * 0.82) {
    const yaw = a.facing ?? a.yaw ?? 0;
    const pull = Math.max(0, Math.sin(ag.t * ag.prof.freq)) * ag.prof.crawlSpeed * dt;
    if (typeof move === 'function') move(a, Math.sin(yaw) * pull, -Math.cos(yaw) * pull, 0.55);
   }
   // Enemy 50/50 finish-off vs leave-alone roll
   if (typeof enemy !== 'undefined' && !ag.enemyChoice) {
    for (const e of enemy) {
     if (!e || e.dead || e.hp <= 0) continue;
     if (dist(e, a) < 14) {
      ag.enemyChoice = Math.random() < 0.5 ? 'execute' : 'leave';
      ag.chosenBy = e.uid;
      ag.execTimer = 1.6;
      break;
     }
    }
   } else if (ag.enemyChoice === 'execute' && ag.execTimer > 0) {
    ag.execTimer -= dt;
    if (ag.execTimer <= 0) {
     const execE = typeof enemy !== 'undefined' ? enemy.find(e => e && !e.dead && e.uid === ag.chosenBy) : null;
     if (execE) {
      if (typeof sound === 'function') sound('auto', 0.85, execE, 0.96);
      if (typeof wound === 'function') wound(a, 1, true);
      finishAgony(a, f, true);
      continue;
     }
    }
   }
   if (ag.t >= ag.dur || (a.bloodMl !== undefined && a.bloodMl <= 0)) {
    finishAgony(a, f, false);
   }
  }
 }
}
window.tickRpAnims = tickRpAnims;

function _applyHandStyle(r, style, t, s, shiv, gun) {
 const h = s < 0 ? 8 : 14;
 let target = null;
 if (style === 'knees') target = r[s < 0 ? 6 : 12].position.clone().add(V(0, 0.04, -0.02));
 else if (style === 'lap') target = r[0].position.clone().add(V(s * 0.08, 0.06, -0.18));
 else if (style === 'thighs') target = r[s < 0 ? 6 : 12].position.clone().add(V(-s * 0.02, 0.05, 0.08));
 else if (style === 'elbows_knees') target = r[s < 0 ? 6 : 12].position.clone().add(V(-s * 0.07, 0.10, -0.08));
 else if (style === 'hug') target = r[2].position.clone().add(V(-s * 0.11, -0.04 + s * 0.03, -0.155));
 else if (style === 'rub_hands') target = r[2].position.clone().add(V(s * 0.025 + Math.sin(t * 11) * 0.018, -0.06 + Math.cos(t * 11) * 0.015, -0.24));
 else if (style === 'blow_hands') target = r[4].position.clone().add(V(s * 0.032, -0.055, -0.14));
 else if (style === 'head_cover') target = r[4].position.clone().add(V(s * 0.10, 0.05, -0.06));
 else if (style === 'ears_cover') target = r[4].position.clone().add(V(s * 0.115, -0.01, -0.01));
 else if (style === 'defend') target = r[4].position.clone().add(V(s * 0.13, -0.02, -0.22));
 else if (style === 'hands_up') target = r[4].position.clone().add(V(s * 0.28, 0.28 + Math.sin(t * 3 + s) * 0.015, -0.12));
 else if (style === 'cry_face') target = r[4].position.clone().add(V(s * 0.052, -0.01 + Math.sin(t * 7) * 0.008, -0.118));
 else if (style === 'beg_palms') target = r[2].position.clone().add(V(s * 0.16, 0.06 + Math.sin(t * 8 + s) * 0.018, -0.34));
 else if (style === 'wipe_face' && s > 0) target = r[4].position.clone().add(V(0.03 * Math.sin(t * 4), -0.01, -0.125));
 else if (style === 'shake_hands') target = r[1].position.clone().add(V(s * 0.24, -0.06 + Math.sin(t * 16 + s) * 0.05, -0.18));
 else if (style === 'clutch_abdomen') target = r[1].position.clone().add(V(s * 0.05, -0.03, -0.155));
 else if (style === 'clutch_chest') target = r[2].position.clone().add(V(s * 0.04, 0.01, -0.16));
 else if (style === 'clasp') target = r[1].position.clone().add(V(s * 0.03, 0.02, -0.21));
 else if (style === 'back_brace') target = r[0].position.clone().add(V(s * 0.24, -0.08, 0.26));
 else if (style === 'pillow') target = r[4].position.clone().add(V(s * 0.09, -0.05, -0.07));
 else if (style === 'sprawl') target = r[2].position.clone().add(V(s * 0.38, -0.08, 0.05));
 else if (style === 'elbows_prop') target = r[2].position.clone().add(V(s * 0.15, -0.12, -0.26));
 if (target) {
  target.x += shiv * 0.008 * s;
  bend(r, h, target, style === 'hands_up' ? V(s * 0.85, -0.5, 0.25) : V(s * 0.78, -0.8, 0.35));
  const d = delta(target, r[h + 1].position).normalize();
  r[h + 2].quaternion.copy(poseDir(V(0.43 * s, -0.68, -0.81), d));
  if (gun) gun.visible = false;
 }
}

function _applyAgonyPose(a, f, r) {
 const ag = a.agony, pr = ag.prof;
 const fade = clamp(1 - Math.pow(ag.t / max(0.5, ag.dur), 2.6), 0.05, 1);
 const ph = ag.t * pr.freq;
 const w1 = Math.sin(ph) * pr.amp * fade;
 const w2 = Math.cos(ph * 0.73) * pr.amp * fade;
 const isProne = pr.mode === 'elbow_crawl' || pr.mode === 'claw_mud';
 const pitchX = isProne ? -1.46 : 1.46;
 const rollZ = isProne ? w2 * 0.18 : (pr.side * 0.85 + w2 * 0.35);
 const arch = pr.mode === 'arch_convulse' ? Math.max(0, Math.sin(ph * 1.4)) * 0.11 * fade : 0;
 anchor(r[0], V(w2 * 0.04, 0.145 + arch * 0.5, 0.04), rotation(pitchX, w1 * 0.16, rollZ));
 follow(r, 1, 0, rotation(pitchX - 0.22 * fade - arch * 2.2, w1 * 0.12, rollZ));
 follow(r, 2, 1, rotation(pitchX - 0.32 * fade + arch * 1.6, -w1 * 0.18, rollZ));
 follow(r, 3, 2, rotation(pitchX - 0.20, w2 * 0.24, rollZ));
 follow(r, 4, 3, rotation(pitchX - 0.12 + w1 * 0.22, w2 * 0.42, rollZ));
 for (const s of [-1, 1]) {
  const leg = s < 0 ? 5 : 11, arm = s < 0 ? 8 : 14;
  follow(r, leg, 0); follow(r, arm, 2);
  const kick = Math.sin(ph + (s > 0 ? PI : 0)) * (pr.mode === 'weak_kick' ? 0.26 : 0.12) * fade;
  const foot = V(s * 0.15 + w2 * 0.05, 0.09 + Math.max(0, kick) * 0.16, isProne ? (0.82 - kick * 0.3) : (-0.68 + kick));
  bend(r, leg, foot, isProne ? V(s * 0.3, -0.6, -0.5) : V(s * 0.28, 0.85, -0.3));
  r[leg + 2].quaternion.copy(rotation(isProne ? -0.6 : 0.3, 0, 0));
  let hTarget;
  if (isProne) {
   const reach = Math.sin(ph + (s > 0 ? PI : 0)) * 0.22 * fade;
   hTarget = r[2].position.clone().add(V(s * 0.22, -0.04, -0.38 - reach));
  } else if (pr.mode === 'clutch_throat') {
   hTarget = r[3].position.clone().add(V(s * 0.05, 0.02, -0.10));
  } else if (pr.mode === 'clutch_gut' || pr.mode === 'clutch_chest') {
   hTarget = r[pr.mode === 'clutch_gut' ? 1 : 2].position.clone().add(V(s * 0.06, 0.02, -0.14));
  } else {
   hTarget = r[2].position.clone().add(V(s * (0.28 + w1 * 0.10), 0.04 + Math.abs(w2) * 0.12, -0.18 + w2 * 0.14));
  }
  bend(r, arm, hTarget, V(s * 0.8, -0.6, 0.3));
  r[arm + 2].quaternion.copy(poseDir(V(0.43 * s, -0.68, -0.81), delta(hTarget, r[arm + 1].position).normalize()));
 }
 if (f.gun) f.gun.visible = false;
}

function applyRpAnimPose(a, f, r) {
 if (!a || !f || !r) return;
 // Active agony overrides death pose until agony finishes or enemy executes!
 if (a.agony && a.agony.active) {
  _applyAgonyPose(a, f, r);
  return;
 }
 if (a.hp <= 0 || a.dead) return;
 const pick = _pickContextRp(a, f);
 const st = f._rpState || (f._rpState = { id: null, prev: null, blend: 1, dur: 0.28, w: 0 });
 const nextId = pick ? pick.def.id : null;
 if (nextId !== st.id) {
  st.prev = _snapshotPose(r);
  st.id = nextId;
  st.blend = 0;
  st.dur = nextId && nextId.startsWith('lad_') ? 0.18 : 0.30;
 }
 st.blend = clamp(st.blend + max(dt, 0.001) / st.dur, 0, 1);
 const ease = st.blend * st.blend * (3 - 2 * st.blend);

 if (!pick) {
  if (st.prev && st.blend < 1) {
   const k = 1 - ease;
   r[0].position.lerp(st.prev[0].p, k);
   for (let i = 0; i < r.length; i++) r[i].quaternion.slerp(st.prev[i].q, k);
   if (typeof enforceHierarchyFK === 'function') enforceHierarchyFK(r, f?.rag?.omit);
  }
  return;
 }

 const d = pick.def;
 const t = now;
 const shiv = (d.shiver || 0) * Math.sin(t * 24 + (a.uid || 0));
 const br = Math.sin(t * (d.breath || 1.8)) * 0.014;
 const basePose = _snapshotPose(r);

 if (d.base === 'ishimura' && typeof sampleIshimuraRpPose === 'function') {
  sampleIshimuraRpPose(d.clip, pick.u || (t % 10), r, f);
 } else if (d.base === 'lotus') {
  const sw = Math.sin(t * 1.1) * (d.sway || 0.03);
  const lean = (d.lean || 0.04) + br;
  anchor(r[0], V(sw * 0.2, 0.145, 0.02), rotation(lean * 0.3, sw, sw * 0.4));
  follow(r, 1, 0, rotation(lean * 0.7, 0, sw * 0.3));
  follow(r, 2, 1, rotation(lean + br, sw * 0.5, shiv * 0.018));
  follow(r, 3, 2, rotation(lean * 0.4 + (d.headDrop || 0) * 0.4, 0, 0));
  follow(r, 4, 3, rotation((d.headDrop || 0) + br * 2, (d.scan || 0) * Math.sin(t * 1.4), shiv * 0.02));
  for (const s of [-1, 1]) {
   const leg = s < 0 ? 5 : 11;
   follow(r, leg, 0);
   const foot = V(-s * 0.105, 0.075, -0.23 + (s > 0 ? 0.035 : 0));
   bend(r, leg, foot, V(s * 0.96, 0.12, -0.35));
   r[leg + 2].quaternion.copy(rotation(-0.25, s * 0.55, 0));
   follow(r, s < 0 ? 8 : 14, 2);
   _applyHandStyle(r, d.hands || 'knees', t, s, shiv, f.gun);
  }
 } else if (d.base === 'chair') {
  const lean = (d.lean || 0.08) + br;
  const bounce = d.legBounce ? Math.abs(Math.sin(t * 14)) * 0.028 : 0;
  anchor(r[0], V(0, 0.46, 0.08), rotation(lean * 0.25, 0, 0));
  follow(r, 1, 0, rotation(lean * 0.65, 0, 0));
  follow(r, 2, 1, rotation(lean + br, 0, shiv * 0.016));
  follow(r, 3, 2, rotation((d.headDrop || 0) * 0.4, 0, 0));
  follow(r, 4, 3, rotation((d.headDrop || 0) + br * 1.5, (d.scan || 0) * Math.sin(t * 1.6), 0));
  for (const s of [-1, 1]) {
   const leg = s < 0 ? 5 : 11;
   follow(r, leg, 0);
   const foot = V(s * 0.135, 0.072 + (s > 0 ? bounce : 0), -0.36);
   bend(r, leg, foot, V(s * 0.18, 0.15, -1));
   r[leg + 2].quaternion.copy(rotation(0, -s * 0.08, 0));
   follow(r, s < 0 ? 8 : 14, 2);
   _applyHandStyle(r, d.hands || 'thighs', t, s, shiv, f.gun);
  }
 } else if (d.base === 'butt_scoot') {
  // Backwards butt-scoot: sitting back on buttocks, frantic heel & palm pushes backward!
  const cy = Math.sin(t * 5.2);
  anchor(r[0], V(cy * 0.04, 0.155, 0.06), rotation(-0.34, cy * 0.12, -cy * 0.06));
  follow(r, 1, 0, rotation(-0.28, 0, 0));
  follow(r, 2, 1, rotation(-0.22 + br, -cy * 0.10, shiv * 0.02));
  follow(r, 3, 2, rotation(0.18, 0, 0));
  follow(r, 4, 3, rotation(0.24, Math.sin(t * 4.5) * 0.14, 0));
  for (const s of [-1, 1]) {
   const leg = s < 0 ? 5 : 11, arm = s < 0 ? 8 : 14;
   follow(r, leg, 0); follow(r, arm, 2);
   const push = Math.sin(t * 5.2 + (s > 0 ? PI : 0));
   bend(r, leg, V(s * 0.16, 0.08, -0.44 - push * 0.14), V(s * 0.25, 0.85, -0.5));
   r[leg + 2].quaternion.copy(rotation(0.22, 0, 0));
   bend(r, arm, V(s * 0.26, 0.07, 0.22 + push * 0.12), V(s * 0.75, -0.3, 0.6));
   r[arm + 2].quaternion.copy(poseDir(V(0.43 * s, -0.68, -0.81), V(0, -0.9, -0.3).normalize()));
  }
  if (f.gun) f.gun.visible = false;
 } else if (d.base === 'lie') {
  const curl = d.curl || 0, side = d.side || 0;
  const rollZ = side === -1 ? 1.38 : side === 1 ? -1.38 : 0;
  const pitchX = side === 2 ? -1.48 : 1.46;
  anchor(r[0], V(0, 0.145, 0.05), rotation(pitchX, 0, rollZ));
  follow(r, 1, 0, rotation(pitchX - curl * 0.35, 0, rollZ));
  follow(r, 2, 1, rotation(pitchX - curl * 0.55 + br, 0, rollZ + shiv * 0.015));
  follow(r, 3, 2, rotation(pitchX - curl * 0.45, 0, rollZ));
  follow(r, 4, 3, rotation(pitchX - curl * 0.35, Math.sin(t * 0.9) * 0.18, rollZ));
  for (const s of [-1, 1]) {
   const leg = s < 0 ? 5 : 11;
   follow(r, leg, 0);
   const zFoot = side === 2 ? 0.86 : -0.82 + curl * 0.46;
   const yFoot = side === 0 ? 0.09 + curl * 0.04 : 0.11 + (s > 0 ? 0.07 : 0);
   const foot = V(s * (0.14 - curl * 0.04) + (side !== 0 ? -side * curl * 0.22 : 0), yFoot, zFoot);
   bend(r, leg, foot, side === 2 ? V(s * 0.25, -0.7, -0.5) : V(s * 0.22, 0.85, -0.3));
   r[leg + 2].quaternion.copy(rotation(side === 2 ? -0.65 : 0.35, 0, 0));
   follow(r, s < 0 ? 8 : 14, 2);
   _applyHandStyle(r, d.hands || 'sides', t, s, shiv, f.gun);
  }
 } else if (d.base === 'cold' || d.base === 'fear') {
  const cr = d.crouch || 0;
  const lean = (d.lean || 0.16) + br + cr * 0.24;
  const shift = d.shiftFeet ? Math.sin(t * 5.2 * d.shiftFeet) * 0.045 : 0;
  r[0].position.y -= cr * 0.28;
  r[0].position.x += shift;
  r[1].quaternion.multiply(rotation(lean * 0.35, 0, shiv * 0.02));
  r[2].quaternion.multiply(rotation(lean * 0.55, (d.scan || 0) * 0.3 * Math.sin(t * 2.1), shiv * 0.025));
  follow(r, 3, 2); follow(r, 4, 3);
  r[4].quaternion.multiply(rotation((d.headDrop || 0) + shiv * 0.02, (d.scan || 0) * Math.sin(t * 2.2), shiv * 0.022));
  for (const s of [-1, 1]) {
   follow(r, s < 0 ? 8 : 14, 2);
   _applyHandStyle(r, d.hands || 'hug', t, s, shiv, f.gun);
  }
 } else if (d.base === 'pain') {
  const cr = d.crouch || 0.18, inten = d.intensity || 0.75;
  r[0].position.y -= cr * 0.26;
  r[1].quaternion.multiply(rotation(0.22 * inten + br, 0, shiv * 0.02));
  r[2].quaternion.multiply(rotation(0.28 * inten, 0, shiv * 0.025));
  follow(r, 3, 2); follow(r, 4, 3);
  r[4].quaternion.multiply(rotation(0.22 * inten, Math.sin(t * 3.5) * 0.14 * inten, 0.11 * inten));
  const bRef = r[clamp(d.bone ?? 2, 0, 16)].position;
  const off = d.off || [0, 0, -0.14];
  const clutchPt = bRef.clone().add(V(off[0], off[1], off[2]));
  const activeS = (goneArms(a) & 2) ? -1 : 1;
  const h = activeS < 0 ? 8 : 14;
  follow(r, h, 2);
  bend(r, h, clutchPt, V(activeS * 0.75, -0.7, 0.35));
  r[h + 2].quaternion.copy(poseDir(V(0.43 * activeS, -0.68, -0.81), delta(clutchPt, r[h + 1].position).normalize()));
 } else if (d.base === 'ladder') {
  const u = clamp(pick.u ?? d.u ?? 0.5, 0, 1);
  if (d.phase === 'clamber') {
   const haul = clamp(u / 0.38, 0, 1);
   const legSwing = clamp((u - 0.34) / 0.38, 0, 1);
   const rise = clamp((u - 0.68) / 0.32, 0, 1);
   const pelY = mix(0.44, 0.62, haul) + mix(0, 0.24, rise);
   const lean = mix(-0.88, -0.58, legSwing) * (1 - rise * 0.85);
   anchor(r[0], V(Math.sin(legSwing * PI) * 0.09, pelY, mix(0.18, 0.0, rise)), rotation(lean * 0.45, Math.sin(legSwing * PI) * 0.22, -Math.sin(legSwing * PI) * 0.12));
   follow(r, 1, 0, rotation(lean * 0.8, 0, 0));
   follow(r, 2, 1, rotation(lean, 0, 0));
   follow(r, 3, 2, rotation(lean * 0.4 + 0.25, 0, 0));
   follow(r, 4, 3, rotation(0.22 * (1 - rise), 0, 0));
   for (const s of [-1, 1]) {
    const arm = s < 0 ? 8 : 14, leg = s < 0 ? 5 : 11;
    follow(r, arm, 2); follow(r, leg, 0);
    const hY = mix(0.55, 0.06, haul) + rise * 0.72;
    const hZ = mix(-0.42, -0.34, legSwing) + rise * 0.26;
    bend(r, arm, V(s * 0.24, hY, hZ), V(s * 0.82, -0.25, 0.45));
    r[arm + 2].quaternion.copy(poseDir(V(0.43 * s, -0.68, -0.81), V(0, -0.85, -0.5).normalize()));
    const fPt = s > 0
     ? V(0.16 + Math.sin(legSwing * PI) * 0.14, 0.08 + Math.sin(legSwing * PI) * 0.24, mix(0.32, -0.22, legSwing) + rise * 0.18)
     : V(-0.14, 0.08 + Math.sin(rise * PI) * 0.18, mix(0.42, -0.04, rise));
    bend(r, leg, fPt, V(s * 0.35, 0.25, -1));
    r[leg + 2].quaternion.copy(rotation(-0.12 * (1 - rise), 0, 0));
   }
   if (f.gun) f.gun.visible = false;
  } else {
   const crouch = Math.sin(u * PI) * 0.24;
   r[0].position.y -= crouch;
   r[2].quaternion.multiply(rotation(-0.22 * Math.sin(u * PI), 0, 0));
  }
 }

 // Blend RP pose by pick.w and inertialize smoothly from st.prev
 const effW = clamp(pick.w, 0, 1);
 if (effW < 0.999) {
  for (let i = 0; i < r.length; i++) {
   r[i].position.lerp(basePose[i].p, 1 - effW);
   r[i].quaternion.slerp(basePose[i].q, 1 - effW);
  }
 }
 if (st.prev && st.blend < 1) {
  const k = 1 - ease;
  for (let i = 0; i < r.length; i++) {
   r[i].position.lerp(st.prev[i].p, k);
   r[i].quaternion.slerp(st.prev[i].q, k);
  }
 }
}
window.applyRpAnimPose = applyRpAnimPose;
// v0.28: Wire #rpBtn and #rpMenu with Classic RP + Ishimura (40 clips) tabs
(function wireRpMenu() {
 const btn = document.getElementById('rpBtn');
 const menu = document.getElementById('rpMenu');
 if (!btn || !menu) return;
 const classicItems = [
  ['lotus_calm', 'Лотос'], ['chair_relaxed', 'Сесть'], ['lie_back_flat', 'Лечь'],
  ['cold_hug_tight', 'Холод'], ['fear_cover_head', 'Страх'], ['pain_abdomen_severe', 'Боль'],
  ['panic_surrender', 'Сдаться'], ['panic_cry', 'Рыдать'], ['panic_butt_scoot', 'Ползти назад'],
  ['panic_beg', 'Умолять'], ['clear', 'Встать']
 ];
 let activeTab = 'classic';
 function render() {
  menu.innerHTML = '';
  const tabs = document.createElement('div'); tabs.className = 'rpTabs';
  const tClassic = document.createElement('button'); tClassic.textContent = 'РП'; if (activeTab === 'classic') tClassic.className = 'active';
  const tIshi = document.createElement('button'); tIshi.textContent = 'Ишимура (40)'; if (activeTab === 'ishimura') tIshi.className = 'active';
  const tClear = document.createElement('button'); tClear.textContent = 'Встать'; tClear.style.flex = '0.6';
  tClassic.onclick = () => { activeTab = 'classic'; render(); };
  tIshi.onclick = () => { activeTab = 'ishimura'; render(); };
  tClear.onclick = () => { clearRpAnim(); menu.hidden = true; };
  tabs.append(tClassic, tIshi, tClear);
  const grid = document.createElement('div'); grid.className = 'rpGrid';
  if (activeTab === 'classic') {
   for (const [id, label] of classicItems) {
    const b = document.createElement('button'); b.dataset.rp = id; b.textContent = label;
    if (typeof p !== 'undefined' && p && p._rpManual === id) b.className = 'active';
    b.onclick = () => { if (id === 'clear') clearRpAnim(); else setRpAnim(id); menu.hidden = true; };
    grid.appendChild(b);
   }
  } else {
   const names = (typeof IshimuraAnims !== 'undefined' && IshimuraAnims.names) ? IshimuraAnims.names : [];
   const labels = (typeof ISHIMURA_RP_LABELS !== 'undefined') ? ISHIMURA_RP_LABELS : {};
   for (const nm of names) {
    const id = 'ishimura_' + nm;
    const b = document.createElement('button'); b.dataset.rp = id; b.textContent = labels[nm] || nm;
    if (typeof p !== 'undefined' && p && p._rpManual === id) b.className = 'active';
    b.onclick = () => { setRpAnim(id); menu.hidden = true; };
    grid.appendChild(b);
   }
  }
  menu.append(tabs, grid);
 }
 btn.onclick = (ev) => {
  if (ev) ev.stopPropagation();
  menu.hidden = !menu.hidden;
  if (!menu.hidden) render();
 };
})();
