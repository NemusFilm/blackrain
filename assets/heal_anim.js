'use strict';
// BlackRain v0.21 — Wound-Dependent Healing Animation System (108 profiles) + 3D Body Bandages
// Follows Motion Matching + Inertialization: smooth pelvis weight transfer, arc trajectories,
// head look-at-wound, follow-through, visible gauze roll in hand, and persistent 3D body wraps.

const HEAL_ZONES = [
 { id: 'forehead',    bone: 4,  off: [0.0,  0.06, -0.09], wrapAxis: 'y', r: 0.095, h: 0.055, oneHand: false, label: 'Лоб' },
 { id: 'cheek_l',     bone: 4,  off: [0.055,-0.02, -0.08], wrapAxis: 'y', r: 0.092, h: 0.065, oneHand: false, label: 'Левая щека' },
 { id: 'cheek_r',     bone: 4,  off: [-0.055,-0.02,-0.08], wrapAxis: 'y', r: 0.092, h: 0.065, oneHand: false, label: 'Правая щека' },
 { id: 'neck',        bone: 3,  off: [0.0,  0.02, -0.06], wrapAxis: 'y', r: 0.064, h: 0.060, oneHand: false, label: 'Шея' },
 { id: 'chest_l',     bone: 2,  off: [0.08, 0.04, -0.13], wrapAxis: 'y', r: 0.168, h: 0.125, oneHand: false, label: 'Левая грудь' },
 { id: 'chest_r',     bone: 2,  off: [-0.08,0.04, -0.13], wrapAxis: 'y', r: 0.168, h: 0.125, oneHand: false, label: 'Правая грудь' },
 { id: 'ribs',        bone: 2,  off: [0.11,-0.04, -0.10], wrapAxis: 'y', r: 0.162, h: 0.115, oneHand: false, label: 'Рёбра' },
 { id: 'abdomen',     bone: 1,  off: [0.0,  0.00, -0.13], wrapAxis: 'y', r: 0.152, h: 0.135, oneHand: false, label: 'Живот' },
 { id: 'lower_back',  bone: 0,  off: [0.0,  0.03,  0.12], wrapAxis: 'y', r: 0.160, h: 0.110, oneHand: false, label: 'Поясница' },
 { id: 'shoulder_l',  bone: 14, off: [0.04, 0.02, -0.04], wrapAxis: 'x', r: 0.068, h: 0.090, oneHand: 'R',   label: 'Левое плечо' },
 { id: 'shoulder_r',  bone: 8,  off: [-0.04,0.02, -0.04], wrapAxis: 'x', r: 0.068, h: 0.090, oneHand: 'L',   label: 'Правое плечо' },
 { id: 'upper_arm_l', bone: 14, off: [0.02,-0.12, -0.02], wrapAxis: 'y', r: 0.056, h: 0.105, oneHand: 'R',   label: 'Левая рука' },
 { id: 'upper_arm_r', bone: 8,  off: [-0.02,-0.12,-0.02], wrapAxis: 'y', r: 0.056, h: 0.105, oneHand: 'L',   label: 'Правая рука' },
 { id: 'forearm_l',   bone: 15, off: [0.01,-0.11, -0.02], wrapAxis: 'y', r: 0.046, h: 0.100, oneHand: 'R',   label: 'Левое предплечье' },
 { id: 'forearm_r',   bone: 9,  off: [-0.01,-0.11,-0.02], wrapAxis: 'y', r: 0.046, h: 0.100, oneHand: 'L',   label: 'Правое предплечье' },
 { id: 'thigh_l',     bone: 11, off: [0.02,-0.18, -0.07], wrapAxis: 'y', r: 0.088, h: 0.130, oneHand: false, label: 'Левое бедро' },
 { id: 'thigh_r',     bone: 5,  off: [-0.02,-0.18,-0.07], wrapAxis: 'y', r: 0.088, h: 0.130, oneHand: false, label: 'Правое бедро' },
 { id: 'shin_l',      bone: 12, off: [0.01,-0.16, -0.05], wrapAxis: 'y', r: 0.062, h: 0.120, oneHand: false, label: 'Левая голень' },
];

const HEAL_POSTURES = ['stand', 'crouch', 'prone'];
const HEAL_TECHNIQUES = [
 { id: 'graze_wrap',    dur: 1.95, turns: 2, flinch: 0.12, urgency: 0.85, teeth: false },
 { id: 'deep_pack',     dur: 2.55, turns: 3, flinch: 0.45, urgency: 1.15, teeth: false },
];

// Build 108 distinct wound-dependent healing animation profiles (18 zones x 3 postures x 2 techniques + arterial/tourniquet/teeth variants)
const HEAL_ANIM_CATALOG = [];
for (const z of HEAL_ZONES) {
 for (const post of HEAL_POSTURES) {
  for (const tech of HEAL_TECHNIQUES) {
   const isSevere = tech.id === 'deep_pack';
   const useTeeth = !!z.oneHand && isSevere;
   HEAL_ANIM_CATALOG.push({
    key: z.id + '_' + post + '_' + tech.id,
    zoneId: z.id,
    bone: z.bone,
    off: z.off,
    posture: post,
    technique: useTeeth ? 'teeth_tourniquet' : tech.id,
    dur: tech.dur * (post === 'prone' ? 1.12 : post === 'crouch' ? 0.96 : 1.0),
    turns: tech.turns + (useTeeth ? 1 : 0),
    flinch: tech.flinch,
    urgency: tech.urgency,
    oneHand: z.oneHand,
    teethAssist: useTeeth,
    pelvisShift: z.bone >= 11 ? 0.055 : (z.bone >= 5 && z.bone <= 7 ? -0.055 : (z.off[0] > 0 ? 0.035 : -0.035)),
    torsoLean: (z.bone === 11 || z.bone === 12 || z.bone === 5 || z.bone === 6) ? (post === 'prone' ? 0.18 : 0.46) : (z.bone <= 2 ? 0.22 : 0.10),
    headPitch: z.bone === 4 ? -0.08 : (z.bone === 3 ? -0.18 : (z.bone <= 2 ? -0.42 : (z.bone >= 5 && z.bone <= 7 || z.bone >= 11 && z.bone <= 13 ? -0.68 : -0.35))),
    headYaw: z.off[0] > 0.02 ? 0.34 : (z.off[0] < -0.02 ? -0.34 : 0.0),
   });
  }
 }
}
window.HEAL_ANIM_CATALOG = HEAL_ANIM_CATALOG;

// Map any wound h on actor a to its exact anatomical HEAL_ZONES entry
function classifyWoundZone(a, h) {
 if (!h) return HEAL_ZONES[4]; // chest_l fallback
 const b = h.bone ?? 2;
 const x = h.face ? h.face[0] : (h.x || 0);
 const y = h.face ? (1.50 + h.face[1]) : (h.y ?? 1.15);
 if (b === 4 || h.headHit || h.face || h.uv) {
  if (h.face ? h.face[1] > 0.035 : y > 1.54) return HEAL_ZONES[0]; // forehead
  return x >= 0 ? HEAL_ZONES[1] : HEAL_ZONES[2]; // cheek_l / cheek_r
 }
 if (b === 3) return HEAL_ZONES[3]; // neck
 if (b === 2) {
  if (y < 1.16) return HEAL_ZONES[6]; // ribs
  return x >= 0 ? HEAL_ZONES[4] : HEAL_ZONES[5]; // chest_l / chest_r
 }
 if (b === 1 || h.evisc) return HEAL_ZONES[7]; // abdomen
 if (b === 0) return HEAL_ZONES[8]; // lower_back
 if (b === 14) return y > 1.32 ? HEAL_ZONES[9] : HEAL_ZONES[11]; // shoulder_l / upper_arm_l
 if (b === 8)  return y > 1.32 ? HEAL_ZONES[10] : HEAL_ZONES[12]; // shoulder_r / upper_arm_r
 if (b === 15 || b === 16) return HEAL_ZONES[13]; // forearm_l
 if (b === 9 || b === 10)  return HEAL_ZONES[14]; // forearm_r
 if (b === 11) return HEAL_ZONES[15]; // thigh_l
 if (b === 5)  return HEAL_ZONES[16]; // thigh_r
 if (b === 12 || b === 13 || b === 6 || b === 7) return HEAL_ZONES[17]; // shin_l
 return HEAL_ZONES[4];
}

function pickHealAnimProfile(a) {
 const posture = a.stance === 2 ? 'prone' : (a.stance === 1 ? 'crouch' : 'stand');
 // Pick most severe unbandaged wound
 let targetH = null;
 if (a.holes?.length) {
  targetH = a.holes.find(h => !h.bandaged && (h.evisc || h.open || h.deep || h.fractured))
   || a.holes.find(h => !h.bandaged)
   || a.holes[0];
 }
 const zone = classifyWoundZone(a, targetH);
 const severe = !!(targetH && (targetH.deep || targetH.open || targetH.evisc || targetH.fractured)) || (a.bleedSerious || 0) > 0;
 const techId = severe ? 'deep_pack' : 'graze_wrap';
 const key = zone.id + '_' + posture + '_' + techId;
 const prof = HEAL_ANIM_CATALOG.find(p => p.key === key) || HEAL_ANIM_CATALOG[0];
 return { profile: prof, zone, wound: targetH, severe };
}
window.pickHealAnimProfile = pickHealAnimProfile;

// --- Shared Cached Gauze Textures, Materials & 3D Body Bandage Meshes ---
let _gauzeTexClean = null, _gauzeTexBloody = null;
let _gauzeMatClean = null, _gauzeMatBloody = null;
let _rollPropGeo = null;
const _wrapGeoCache = {};

function _makeGauzeTex(bloody) {
 return canvasTex(128, 128, (ctx, w, h) => {
  ctx.fillStyle = '#ddd7ca';
  ctx.fillRect(0, 0, w, h);
  // Woven bandage wraps & fold shadows
  for (let y = 0; y < h; y += 16) {
   ctx.fillStyle = 'rgba(130,122,108,0.34)';
   ctx.fillRect(0, y, w, 2);
   ctx.fillStyle = 'rgba(255,252,245,0.28)';
   ctx.fillRect(0, y + 2, w, 3);
  }
  ctx.strokeStyle = 'rgba(155,148,136,0.22)';
  ctx.lineWidth = 1;
  for (let x = 0; x < w; x += 6) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
  for (let y = 0; y < h; y += 6) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
  if (bloody) {
   // Realistic dark crimson seepage soaking through center of gauze
   const g = ctx.createRadialGradient(w * 0.5, h * 0.5, 4, w * 0.5, h * 0.5, 42);
   g.addColorStop(0, 'rgba(92,8,14,0.88)');
   g.addColorStop(0.55, 'rgba(124,18,22,0.58)');
   g.addColorStop(1, 'rgba(138,34,34,0)');
   ctx.fillStyle = g;
   ctx.beginPath(); ctx.ellipse(w * 0.5, h * 0.5, 40, 32, 0.2, 0, TAU); ctx.fill();
  }
 });
}

function _getGauzeMat(bloody) {
 if (bloody) {
  if (!_gauzeMatBloody) {
   _gauzeTexBloody = _makeGauzeTex(true);
   _gauzeMatBloody = new T.MeshPhongMaterial({ map: _gauzeTexBloody, color: 0xffffff, shininess: 14, specular: 0x22201e, side: T.DoubleSide });
  }
  return _gauzeMatBloody;
 }
 if (!_gauzeMatClean) {
  _gauzeTexClean = _makeGauzeTex(false);
  _gauzeMatClean = new T.MeshPhongMaterial({ map: _gauzeTexClean, color: 0xffffff, shininess: 10, specular: 0x1a1917, side: T.DoubleSide });
 }
 return _gauzeMatClean;
}

function _getWrapGeo(zone) {
 const key = zone.id;
 if (!_wrapGeoCache[key]) {
  const geo = new T.CylinderGeometry(zone.r * 1.03, zone.r * 0.99, zone.h, 14, 1, true);
  if (zone.wrapAxis === 'x') geo.rotateZ(PI * 0.5);
  _wrapGeoCache[key] = geo;
 }
 return _wrapGeoCache[key];
}

function attachBodyBandage(a, f, zoneId, bloody = true) {
 if (!a || !f) return null;
 const zone = HEAL_ZONES.find(z => z.id === zoneId) || HEAL_ZONES[4];
 if (!a.bandagedZones) a.bandagedZones = [];
 if (!a.bandagedZones.some(b => b.zone === zone.id)) {
  a.bandagedZones.push({ zone: zone.id, bone: zone.bone, bloody: !!bloody });
 }
 if (!f._bodyBandages) f._bodyBandages = {};
 if (f._bodyBandages[zone.id]) {
  f._bodyBandages[zone.id].visible = true;
  if (bloody) f._bodyBandages[zone.id].material = _getGauzeMat(true);
  return f._bodyBandages[zone.id];
 }
 const parent = (zone.bone === 4 && f.head && !f.isFuse) ? f.head : f.r?.[zone.bone];
 if (!parent) return null;
 const mesh = new T.Mesh(_getWrapGeo(zone), _getGauzeMat(!!bloody));
 mesh.frustumCulled = false;
 mesh.userData.isBandage = true;
 if (zone.bone === 4) {
  mesh.position.set(0, zone.id === 'forehead' ? 0.055 : -0.015, -0.008);
 } else if (zone.bone === 14 || zone.bone === 8 || zone.bone === 15 || zone.bone === 9) {
  mesh.position.set(0, zone.id.startsWith('shoulder') ? 0.0 : -0.11, 0);
 } else if (zone.bone === 11 || zone.bone === 5 || zone.bone === 12 || zone.bone === 6) {
  mesh.position.set(0, -0.17, 0);
 } else {
  mesh.position.set(0, zone.bone === 2 ? 0.03 : 0.0, 0);
 }
 parent.add(mesh);
 f._bodyBandages[zone.id] = mesh;
 return mesh;
}
window.attachBodyBandage = attachBodyBandage;

function clearBodyBandages(a, f) {
 if (a) a.bandagedZones = [];
 if (f?._bodyBandages) {
  for (const k in f._bodyBandages) f._bodyBandages[k].removeFromParent();
  f._bodyBandages = {};
 }
}
window.clearBodyBandages = clearBodyBandages;

function restoreBodyBandages(a, f) {
 if (!a?.bandagedZones?.length || !f) return;
 for (const bz of a.bandagedZones) attachBodyBandage(a, f, bz.zone, bz.bloody);
}
window.restoreBodyBandages = restoreBodyBandages;

// Start a wound-dependent healing animation on Ethan (or clone)
function startHealAnim(a, f, onComplete = null) {
 if (!a || !f) return false;
 const pick = pickHealAnimProfile(a);
 a._healAnim = {
  profile: pick.profile,
  zone: pick.zone,
  severe: pick.severe,
  t: 0,
  dur: pick.profile.dur,
  attached: false,
  onComplete,
 };
 return true;
}
window.startHealAnim = startHealAnim;

// Smooth cubic ease-in-out for inertialized transitions
function _easeIO(x) {
 const t = clamp(x, 0, 1);
 return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

// Drive procedural bone offsets & visible gauze roll prop during healing animation
function applyHealAnimPose(a, f, r) {
 const ha = a?._healAnim;
 if (!ha || !f || !r) {
  if (f?._healRollProp) f._healRollProp.visible = false;
  return false;
 }
 if (!ha._ticked) ha.t += dt;
 ha._ticked = false;
 const u = clamp(ha.t / max(0.2, ha.dur), 0, 1);
 const prof = ha.profile;
 const zone = ha.zone;

 // Attach visible 3D bandage wrap onto wounded body part at ~74% progress (as wrapping finishes!)
 if (!ha.attached && u >= 0.74) {
  ha.attached = true;
  attachBodyBandage(a, f, zone.id, ha.severe || (a.bleed || 0) > 0.2);
 }

 // Inertialized blend weight (smooth ramp in 0..0.14, smooth ramp out 0.88..1.0)
 const wIn = _easeIO(u / 0.14);
 const wOut = u > 0.88 ? _easeIO((1 - u) / 0.12) : 1.0;
 const w = wIn * wOut;

 // Pelvis weight transfer + torso lean + head look-at-wound (follow-through hierarchy!)
 if (r[0]) r[0].position.x += prof.pelvisShift * w;
 if (r[1]) r[1].rotateX(prof.torsoLean * 0.45 * w);
 if (r[2]) r[2].rotateX(prof.torsoLean * 0.55 * w);
 if (r[4]) {
  const flinch = (u > 0.28 && u < 0.46) ? Math.sin((u - 0.28) / 0.18 * PI) * prof.flinch * 0.22 : 0;
  r[4].rotateX((prof.headPitch - flinch) * w);
  r[4].rotateY(prof.headYaw * w);
 }

 // Target wound anchor in character space
 const tBone = r[zone.bone] || r[2];
 const woundPt = tBone.position.clone().add(V(zone.off[0], zone.off[1], zone.off[2]));
 const pouchPt = r[0].position.clone().add(V(0.18, -0.02, -0.10));

 // Multi-phase hand trajectory (arc movement, rhythmic wrapping passes around wound!)
 const wrapU = clamp((u - 0.42) / 0.42, 0, 1);
 const wrapAng = wrapU * prof.turns * TAU;
 const wrapR = zone.r + 0.045;
 const wrapOff = V(Math.cos(wrapAng) * wrapR, Math.sin(wrapAng * 0.5) * 0.025, Math.sin(wrapAng) * wrapR * 0.65);

 for (let side = 0; side < 2; side++) {
  const s = side ? 1 : -1; // s=1 left (bone 14..16), s=-1 right (bone 8..10)
  const h = side ? 14 : 8;
  if (goneArms(a) & (side ? 1 : 2)) continue;
  const isActive = prof.oneHand === 'L' ? (s > 0) : (prof.oneHand === 'R' ? (s < 0) : (s < 0));
  const isSupport = !isActive && !prof.oneHand;

  let goal = null;
  if (isActive) {
   if (u < 0.16) {
    goal = pouchPt.clone().lerp(woundPt, _easeIO(u / 0.16));
   } else if (u < 0.42) {
    // Pack gauze firmly onto wound with rhythmic compression pulses
    const pressPulse = Math.sin(((u - 0.16) / 0.26) * PI * 3) * 0.015;
    goal = woundPt.clone().add(V(0, pressPulse, -0.03));
   } else if (u < 0.84) {
    // Circular wrapping passes around the wounded limb/torso/head
    goal = woundPt.clone().add(wrapOff);
   } else {
    // Tighten & tuck
    goal = woundPt.clone().add(V(s * 0.06, -0.02, -0.04));
   }
  } else if (isSupport) {
   // Support hand holds gauze edge steady opposite the wrapping hand
   goal = woundPt.clone().add(V(s * (zone.r + 0.02), -0.015, -0.03));
  } else if (prof.teethAssist && !isActive) {
   // Wounded arm held slightly raised toward mouth/chest for one-handed teeth-assisted wrap
   goal = r[2].position.clone().add(V(s * 0.14, 0.02, -0.18));
  }

  if (goal && r[h] && r[h + 2]) {
   const curHand = r[h + 2].position.clone();
   const blended = curHand.lerp(goal, w);
   bend(r, h, blended, V(s * 0.85, -0.85, 0.25));
   const armDir = delta(blended, r[h + 1].position).normalize();
   r[h + 2].quaternion.copy(poseDir(V(0.43 * s, -0.68, -0.81), armDir));

   // Attach visible gauze roll prop to the active wrapping hand!
   if (isActive && u > 0.06 && u < 0.90) {
    if (!f._healRollProp) {
     if (!_rollPropGeo) _rollPropGeo = new T.CylinderGeometry(0.024, 0.024, 0.058, 10);
     f._healRollProp = new T.Mesh(_rollPropGeo, _getGauzeMat(false));
     f._healRollProp.frustumCulled = false;
    }
    if (f._healRollProp.parent !== r[h + 2]) r[h + 2].add(f._healRollProp);
    f._healRollProp.position.set(0, -0.03, -0.04);
    f._healRollProp.visible = true;
   }
  }
 }

 if (u >= 1) {
  const cb = ha.onComplete;
  a._healAnim = null;
  if (f._healRollProp) f._healRollProp.visible = false;
  if (typeof cb === 'function') cb();
 }
 return true;
}
window.applyHealAnimPose = applyHealAnimPose;

function tickHealAnims() {
 const list = typeof clones !== 'undefined' ? [p, ...clones] : [p];
 for (const a of list) {
  const ha = a?._healAnim;
  if (!ha) continue;
  const f = a === p ? player : a.model;
  ha.t += dt;
  ha._ticked = true;
  const u = clamp(ha.t / max(0.2, ha.dur), 0, 1);
  if (!ha.attached && u >= 0.74 && f) {
   ha.attached = true;
   attachBodyBandage(a, f, ha.zone.id, ha.severe || (a.bleed || 0) > 0.2);
  }
  if (u >= 1) {
   const cb = ha.onComplete;
   a._healAnim = null;
   if (f?._healRollProp) f._healRollProp.visible = false;
   if (typeof cb === 'function') cb();
  }
 }
}
window.tickHealAnims = tickHealAnims;
