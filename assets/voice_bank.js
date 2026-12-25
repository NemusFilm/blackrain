'use strict';
// BlackRain v0.22 — 100 Distinct Vocal Variations in Ethan's Exact Recorded Voice (effort0..5, breath0..2)
const ETHAN_VOICE_CATALOG = (() => {
 const bank = [];
 const add = (id, cat, segs, filterHz, q, tremHz, tremAmt, gain, jaw) =>
  bank.push({ id, cat, segs, filterHz, q, tremHz, tremAmt, gain, jaw });
 for (let i = 0; i < 25; i++) {
  const s1 = 'effort' + (i % 6), s2 = 'breath' + (i % 3);
  const r1 = 0.94 + (i % 7) * 0.045, r2 = 0.86 + ((i * 3) % 5) * 0.04;
  add('hit_yell_' + i, 'hit', [
   { src: s1, delay: 0, rate: r1, endRate: r1 * (0.86 + (i % 3) * 0.06), dur: 0.34 + (i % 4) * 0.08, g: 0.95 },
   ...(i % 2 === 0 ? [{ src: s2, delay: 0.22, rate: r2, endRate: r2 * 0.88, dur: 0.30, g: 0.45 }] : [])
  ], 1850 + (i % 5) * 280, 1.4, 7 + (i % 4) * 2, 0.08, 0.72, 0.75);
 }
 for (let i = 0; i < 30; i++) {
  const s1 = 'effort' + ((i * 2) % 6), s2 = 'effort' + ((i * 2 + 3) % 6), s3 = 'breath' + (i % 3);
  const baseR = 1.02 + (i % 6) * 0.045;
  add('agony_wail_' + i, 'agony', [
   { src: s1, delay: 0, rate: baseR * 1.08, endRate: baseR * 0.92, dur: 0.55 + (i % 3) * 0.14, g: 1.0 },
   { src: s2, delay: 0.34 + (i % 3) * 0.07, rate: baseR * 0.96, endRate: baseR * 0.76, dur: 0.65 + (i % 4) * 0.12, g: 0.88 },
   { src: s3, delay: 0.78, rate: 0.82 + (i % 4) * 0.05, endRate: 0.70, dur: 0.48, g: 0.55 }
  ], 2200 + (i % 6) * 320, 2.2, 9 + (i % 6) * 2.1, 0.16, 0.86, 0.98);
 }
 for (let i = 0; i < 20; i++) {
  const b1 = 'breath' + (i % 3), e1 = 'effort' + ((i + 1) % 6), r = 1.04 + (i % 5) * 0.05;
  add('panic_cry_' + i, 'panic', [
   { src: b1, delay: 0, rate: r * 1.12, endRate: r * 1.02, dur: 0.28, g: 0.72 },
   { src: e1, delay: 0.18, rate: r, endRate: r * 0.88, dur: 0.42 + (i % 3) * 0.10, g: 0.84 },
   { src: 'breath' + ((i + 1) % 3), delay: 0.50, rate: 1.08, endRate: 0.95, dur: 0.34, g: 0.58 }
  ], 2450 + (i % 4) * 240, 1.8, 12 + (i % 5) * 2, 0.13, 0.68, 0.82);
 }
 for (let i = 0; i < 25; i++) {
  const e1 = 'effort' + (i % 6), e2 = 'effort' + ((i + 2) % 6), b1 = 'breath' + (i % 3), b2 = 'breath' + ((i + 2) % 3);
  const startR = 0.96 + (i % 5) * 0.045;
  add('death_agony_' + i, 'death', [
   { src: e1, delay: 0, rate: startR * 1.06, endRate: startR * 0.78, dur: 0.68 + (i % 3) * 0.15, g: 1.0 },
   { src: e2, delay: 0.46, rate: startR * 0.84, endRate: startR * 0.62, dur: 0.78 + (i % 4) * 0.14, g: 0.82 },
   { src: b1, delay: 1.02, rate: 0.76, endRate: 0.58, dur: 0.62, g: 0.58 },
   { src: b2, delay: 1.48, rate: 0.66, endRate: 0.52, dur: 0.55, g: 0.36 }
  ], 1520 + (i % 5) * 220, 2.5, 6.5 + (i % 5) * 1.6, 0.22, 0.92, 1.0);
 }
 return bank;
})();
window.ETHAN_VOICE_CATALOG = ETHAN_VOICE_CATALOG;
const _voiceCatPools = {
 hit: ETHAN_VOICE_CATALOG.filter(v => v.cat === 'hit'),
 agony: ETHAN_VOICE_CATALOG.filter(v => v.cat === 'agony'),
 panic: ETHAN_VOICE_CATALOG.filter(v => v.cat === 'panic'),
 death: ETHAN_VOICE_CATALOG.filter(v => v.cat === 'death')
};
const _voiceLastPick = { hit: -1, agony: -1, panic: -1, death: -1 };
function playEthanVocal(cat = 'hit', actor = null, force = false) {
 const a = actor || (typeof p !== 'undefined' ? p : null);
 const pool = _voiceCatPools[cat] || _voiceCatPools.hit;
 let idx = Math.floor(Math.random() * pool.length);
 if (idx === _voiceLastPick[cat]) idx = (idx + 1) % pool.length;
 _voiceLastPick[cat] = idx;
 const profile = pool[idx];
 if (a) {
  const totalDur = profile.segs.reduce((m, s) => Math.max(m, s.delay + s.dur), 0.5);
  a._screamAmp = profile.jaw || 0.85;
  a._screamCat = cat;
  a._screamUntil = (typeof now !== 'undefined' ? now : 0) + totalDur;
 }
 if (typeof audio === 'undefined' || !audio || (typeof prefs !== 'undefined' && prefs.mute)) return profile.id;
 if (typeof recordings === 'undefined') return profile.id;
 if (a && a !== p && typeof dist === 'function' && dist(a, p) > 26) return profile.id;
 const t0 = audio.currentTime;
 const distScale = (a && a !== p && typeof dist === 'function') ? clamp(1 / max(1, dist(a, p) * 0.28), 0.12, 0.85) : 1.0;
 const master = audio.createGain();
 master.gain.setValueAtTime(profile.gain * distScale, t0);
 const filt = audio.createBiquadFilter();
 filt.type = 'peaking'; filt.frequency.setValueAtTime(profile.filterHz, t0); filt.Q.setValueAtTime(profile.q, t0); filt.gain.setValueAtTime(4.5, t0);
 let lfo = null, lfoGain = null;
 if (profile.tremAmt > 0.02) {
  lfo = audio.createOscillator(); lfoGain = audio.createGain();
  lfo.frequency.setValueAtTime(profile.tremHz, t0);
  lfoGain.gain.setValueAtTime(profile.tremAmt * profile.gain * distScale, t0);
  lfo.connect(lfoGain).connect(master.gain); lfo.start(t0);
 }
 let outNode = master;
 if (a && a !== p && typeof p !== 'undefined' && p) {
  const d = max(0.2, dist(a, p));
  const pan = audio.createStereoPanner();
  pan.pan.value = clamp(((a.x - p.x) * cos(p.yaw) + (a.z - p.z) * sin(p.yaw)) / d, -0.95, 0.95);
  master.connect(pan); outNode = pan;
 }
 filt.connect(master); outNode.connect(volume);
 let maxEnd = 0.5;
 for (const seg of profile.segs) {
  const buf = recordings[seg.src];
  if (!buf) continue;
  const src = audio.createBufferSource(); src.buffer = buf;
  const st = t0 + seg.delay, en = st + seg.dur;
  maxEnd = Math.max(maxEnd, seg.delay + seg.dur + 0.15);
  src.playbackRate.setValueAtTime(seg.rate, st);
  src.playbackRate.linearRampToValueAtTime(seg.endRate, en);
  const sg = audio.createGain();
  sg.gain.setValueAtTime(0.001, st);
  sg.gain.linearRampToValueAtTime(seg.g, st + 0.045);
  sg.gain.setValueAtTime(seg.g, Math.max(st + 0.06, en - 0.14));
  sg.gain.exponentialRampToValueAtTime(0.001, en);
  src.connect(sg).connect(filt); src.start(st); src.stop(en + 0.03);
 }
 if (lfo) { try { lfo.stop(t0 + maxEnd); } catch (e) {} }
 setTimeout(() => { try { filt.disconnect(); master.disconnect(); if (lfoGain) lfoGain.disconnect(); } catch (e) {} }, Math.ceil(maxEnd * 1000) + 250);
 return profile.id;
}
window.playEthanVocal = playEthanVocal;
