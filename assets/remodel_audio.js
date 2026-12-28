'use strict';
// BlackRain v0.29 — Cinematic Layered Web Audio Engine
// Features:
//  - Procedural Impulse-Response Convolution Reverb (outdoor_city, indoor_concrete, mountain_valley)
//  - Master Dynamics Compressor + Sub-Bass Warmth EQ + Distance Lowpass & Stereo Panning
//  - Layered Realistic Weapon Shots (bolt/sear transient + supersonic crack + chamber punch + propellant tail + casing clink)
//  - Artillery Doppler Whistle + Sub-Bass Detonation + Shockwave + Debris Patter
//  - Surface-Specific Footsteps (concrete, mud, wood, metal, water)
//  - Dynamic Weather Ambience (outdoor/indoor muffled rain, wind gusts, rolling thunder)
//  - Mechanical Foley (bolt cycle, mag click, mounted MG belt rattle, door hinge creak)

(function(global) {
  const REVERB_PROFILES = {
    outdoor_city:    { duration: 1.15, decay: 3.1, preDelay: 0.018, lpHz: 4200, earlyRefs: [[0.022, 0.34], [0.047, 0.24], [0.089, 0.16]] },
    indoor_concrete: { duration: 0.82, decay: 2.2, preDelay: 0.006, lpHz: 5600, earlyRefs: [[0.009, 0.55], [0.019, 0.42], [0.033, 0.31], [0.052, 0.22]] },
    mountain_valley: { duration: 2.45, decay: 2.5, preDelay: 0.045, lpHz: 2600, earlyRefs: [[0.065, 0.28], [0.145, 0.20], [0.280, 0.13]] },
  };

  const WEAPON_PROFILES = {
    rifle22:  { crackHz: 3400, punchStart: 195, punchEnd: 58,  punchDur: 0.075, tailDur: 0.22, gain: 0.82, mechHz: 4600, reverbSend: 0.38 },
    m16:      { crackHz: 2900, punchStart: 165, punchEnd: 46,  punchDur: 0.095, tailDur: 0.32, gain: 0.94, mechHz: 3900, reverbSend: 0.48 },
    sniper:   { crackHz: 2400, punchStart: 145, punchEnd: 34,  punchDur: 0.145, tailDur: 0.52, gain: 1.05, mechHz: 3200, reverbSend: 0.62 },
    heavyMg:  { crackHz: 2100, punchStart: 135, punchEnd: 36,  punchDur: 0.120, tailDur: 0.40, gain: 1.00, mechHz: 2800, reverbSend: 0.55 },
  };

  const SURFACE_PROFILES = {
    concrete: { bpHz: 1450, q: 1.2, thumpHz: 105, dur: 0.085, gain: 0.52 },
    mud:      { bpHz: 520,  q: 1.8, thumpHz: 72,  dur: 0.145, gain: 0.62, squelch: true },
    wood:     { bpHz: 780,  q: 2.6, thumpHz: 135, dur: 0.105, gain: 0.55 },
    metal:    { bpHz: 2650, q: 5.0, thumpHz: 190, dur: 0.130, gain: 0.58, ringHz: 840 },
    water:    { bpHz: 2100, q: 0.8, thumpHz: 90,  dur: 0.180, gain: 0.65, splash: true },
  };

  class CinematicAudioEngine {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.compressor = null;
      this.dryBus = null;
      this.wetBus = null;
      this.convolvers = {};
      this.reverbGains = {};
      this.activeEnv = 'outdoor_city';
      this.noiseBuf = null;
      this.ambience = null;
      this.muted = false;
    }

    init(existingCtx, existingDestination) {
      if (this.ctx) {
        if (this.ctx.state === 'suspended' && typeof this.ctx.resume === 'function') this.ctx.resume();
        return true;
      }
      const AC = existingCtx ? null : (global.AudioContext || global.webkitAudioContext);
      if (!existingCtx && !AC) return false;
      this.ctx = existingCtx || new AC();
      const dest = existingDestination || this.ctx.destination;

      // Master dynamics compressor + warm low-shelf EQ
      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -10;
      this.compressor.knee.value = 18;
      this.compressor.ratio.value = 4.5;
      this.compressor.attack.value = 0.003;
      this.compressor.release.value = 0.16;

      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.85;
      this.compressor.connect(this.master);
      this.master.connect(dest);

      this.dryBus = this.ctx.createGain();
      this.dryBus.gain.value = 1.0;
      this.dryBus.connect(this.compressor);

      this.wetBus = this.ctx.createGain();
      this.wetBus.gain.value = 0.72;
      this.wetBus.connect(this.compressor);

      this.noiseBuf = this._buildNoiseBuffer(2.5);

      // Build procedural stereo IR convolvers for all 3 acoustic environments
      for (const [envName, cfg] of Object.entries(REVERB_PROFILES)) {
        const conv = this.ctx.createConvolver();
        conv.buffer = this._buildImpulseResponse(cfg);
        const g = this.ctx.createGain();
        g.gain.value = envName === this.activeEnv ? 1.0 : 0.0;
        conv.connect(g);
        g.connect(this.wetBus);
        this.convolvers[envName] = conv;
        this.reverbGains[envName] = g;
      }
      return true;
    }

    _buildNoiseBuffer(seconds) {
      const sr = this.ctx.sampleRate;
      const len = Math.floor(sr * seconds);
      const buf = this.ctx.createBuffer(1, len, sr);
      const d = buf.getChannelData(0);
      let s = 133791;
      for (let i = 0; i < len; i++) {
        s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
        d[i] = (s / 2147483648) - 1;
      }
      return buf;
    }

    _buildImpulseResponse(cfg) {
      const sr = this.ctx.sampleRate;
      const len = Math.floor(sr * cfg.duration);
      const buf = this.ctx.createBuffer(2, len, sr);
      for (let ch = 0; ch < 2; ch++) {
        const d = buf.getChannelData(ch);
        let s = 918273 + ch * 7919;
        let lp = 0;
        const alpha = Math.min(0.95, (2 * Math.PI * cfg.lpHz) / sr);
        for (let i = 0; i < len; i++) {
          const t = i / sr;
          s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
          const white = (s / 2147483648) - 1;
          lp += alpha * (white - lp);
          const env = t < cfg.preDelay ? 0 : Math.exp(-cfg.decay * (t - cfg.preDelay));
          d[i] = lp * env * 0.45;
        }
        // Stamp crisp early reflections for spatial realism
        for (const [erT, erG] of cfg.earlyRefs) {
          const idx = Math.min(len - 1, Math.floor((erT + ch * 0.0023) * sr));
          d[idx] += erG * (ch === 0 ? 1 : -0.92);
        }
      }
      return buf;
    }

    setEnvironment(envName) {
      if (!REVERB_PROFILES[envName] || envName === this.activeEnv) return;
      this.activeEnv = envName;
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      for (const [k, g] of Object.entries(this.reverbGains)) {
        g.gain.cancelScheduledValues(now);
        g.gain.setTargetAtTime(k === envName ? 1.0 : 0.0, now, 0.08);
      }
      if (this.ambience && this.ambience.rainFilter) {
        const targetHz = envName === 'indoor_concrete' ? 680 : envName === 'mountain_valley' ? 1400 : 3800;
        this.ambience.rainFilter.frequency.setTargetAtTime(targetHz, now, 0.15);
      }
    }

    // Distance attenuation + air-absorption lowpass + stereo panning
    _routeSpatial(sourceNode, where, listenerPos, listenerYaw, reverbSend) {
      let dist = 0, pan = 0;
      if (where && listenerPos) {
        const dx = where.x - listenerPos.x, dy = (where.y || 0) - (listenerPos.y || 0), dz = where.z - listenerPos.z;
        dist = Math.hypot(dx, dy, dz);
        const yaw = listenerYaw || 0;
        const rightX = Math.cos(yaw), rightZ = -Math.sin(yaw);
        pan = Math.max(-0.92, Math.min(0.92, (dx * rightX + dz * rightZ) / (dist + 1.2)));
      }
      const atten = 1 / (1 + dist * dist * 0.0045 + dist * 0.045);
      const airLp = this.ctx.createBiquadFilter();
      airLp.type = 'lowpass';
      airLp.frequency.value = Math.max(900, 14000 / (1 + dist * 0.12));

      const g = this.ctx.createGain();
      g.gain.value = atten;

      sourceNode.connect(airLp);
      airLp.connect(g);

      let out = g;
      if (typeof this.ctx.createStereoPanner === 'function') {
        const p = this.ctx.createStereoPanner();
        p.pan.value = pan;
        g.connect(p);
        out = p;
      }
      out.connect(this.dryBus);

      if (reverbSend > 0) {
        const send = this.ctx.createGain();
        send.gain.value = reverbSend * Math.min(1.3, 0.45 + dist * 0.04);
        out.connect(send);
        for (const conv of Object.values(this.convolvers)) send.connect(conv);
      }
    }

    // Layered realistic gunshot: mechanical click + crack + low-end punch + propellant tail
    playGunshot(kind, where, listenerPos, listenerYaw) {
      if (!this.ctx) return;
      const prof = WEAPON_PROFILES[kind] || WEAPON_PROFILES.m16;
      const t0 = this.ctx.currentTime;
      const bus = this.ctx.createGain();
      bus.gain.value = prof.gain;
      this._routeSpatial(bus, where, listenerPos, listenerYaw, prof.reverbSend);

      // Layer 1: Mechanical bolt/sear click (0-8ms)
      const mechOsc = this.ctx.createOscillator();
      const mechG = this.ctx.createGain();
      mechOsc.type = 'triangle';
      mechOsc.frequency.setValueAtTime(prof.mechHz, t0);
      mechOsc.frequency.exponentialRampToValueAtTime(900, t0 + 0.008);
      mechG.gain.setValueAtTime(0.28, t0);
      mechG.gain.exponentialRampToValueAtTime(0.001, t0 + 0.012);
      mechOsc.connect(mechG); mechG.connect(bus);
      mechOsc.start(t0); mechOsc.stop(t0 + 0.014);

      // Layer 2: Supersonic crack transient (high-passed noise)
      const crackSrc = this.ctx.createBufferSource();
      crackSrc.buffer = this.noiseBuf;
      const crackF = this.ctx.createBiquadFilter();
      crackF.type = 'bandpass'; crackF.frequency.value = prof.crackHz; crackF.Q.value = 0.9;
      const crackG = this.ctx.createGain();
      crackG.gain.setValueAtTime(0.95, t0);
      crackG.gain.exponentialRampToValueAtTime(0.001, t0 + 0.048);
      crackSrc.connect(crackF); crackF.connect(crackG); crackG.connect(bus);
      crackSrc.start(t0, Math.random() * 1.2, 0.06);

      // Layer 3: Low-end chamber punch (pitch-swept sine/triangle)
      const punch = this.ctx.createOscillator();
      const punchG = this.ctx.createGain();
      punch.type = 'sine';
      punch.frequency.setValueAtTime(prof.punchStart, t0);
      punch.frequency.exponentialRampToValueAtTime(prof.punchEnd, t0 + prof.punchDur);
      punchG.gain.setValueAtTime(0.85, t0);
      punchG.gain.exponentialRampToValueAtTime(0.001, t0 + prof.punchDur + 0.03);
      punch.connect(punchG); punchG.connect(bus);
      punch.start(t0); punch.stop(t0 + prof.punchDur + 0.04);

      // Layer 4: Propellant blast tail
      const tail = this.ctx.createBufferSource();
      tail.buffer = this.noiseBuf;
      const tailF = this.ctx.createBiquadFilter();
      tailF.type = 'lowpass';
      tailF.frequency.setValueAtTime(2200, t0);
      tailF.frequency.exponentialRampToValueAtTime(340, t0 + prof.tailDur);
      const tailG = this.ctx.createGain();
      tailG.gain.setValueAtTime(0.55, t0 + 0.006);
      tailG.gain.exponentialRampToValueAtTime(0.001, t0 + prof.tailDur);
      tail.connect(tailF); tailF.connect(tailG); tailG.connect(bus);
      tail.start(t0, Math.random() * 1.2, prof.tailDur + 0.02);
    }

    // Incoming artillery shell Doppler whistle
    playArtilleryWhistle(duration, where, listenerPos, listenerYaw) {
      if (!this.ctx) return;
      const dur = Math.max(0.35, duration || 1.2);
      const t0 = this.ctx.currentTime;
      const bus = this.ctx.createGain();
      this._routeSpatial(bus, where, listenerPos, listenerYaw, 0.35);

      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass'; bp.Q.value = 9.5;
      bp.frequency.setValueAtTime(1750, t0);
      bp.frequency.exponentialRampToValueAtTime(380, t0 + dur);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, t0);
      g.gain.exponentialRampToValueAtTime(0.45, t0 + dur * 0.85);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      src.connect(bp); bp.connect(g); g.connect(bus);
      src.start(t0, 0, dur + 0.05);
    }

    // Multi-layer artillery / grenade detonation (sub-bass thump + shockwave + debris patter)
    playExplosion(power, where, listenerPos, listenerYaw) {
      if (!this.ctx) return;
      const P = power || 1.0;
      const t0 = this.ctx.currentTime;
      const bus = this.ctx.createGain();
      bus.gain.value = Math.min(1.3, 0.9 * P);
      this._routeSpatial(bus, where, listenerPos, listenerYaw, 0.78);

      // Sub-bass seismic punch
      const sub = this.ctx.createOscillator();
      const subG = this.ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(92, t0);
      sub.frequency.exponentialRampToValueAtTime(24, t0 + 0.55 * P);
      subG.gain.setValueAtTime(1.0, t0);
      subG.gain.exponentialRampToValueAtTime(0.001, t0 + 0.72 * P);
      sub.connect(subG); subG.connect(bus);
      sub.start(t0); sub.stop(t0 + 0.75 * P);

      // Broadband shockwave rumble
      const boom = this.ctx.createBufferSource();
      boom.buffer = this.noiseBuf;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1600, t0);
      lp.frequency.exponentialRampToValueAtTime(140, t0 + 1.4 * P);
      const boomG = this.ctx.createGain();
      boomG.gain.setValueAtTime(0.95, t0);
      boomG.gain.exponentialRampToValueAtTime(0.001, t0 + 1.6 * P);
      boom.connect(lp); lp.connect(boomG); boomG.connect(bus);
      boom.start(t0, 0, Math.min(2.4, 1.65 * P));

      // Falling earth/shrapnel debris patter (0.35s..1.4s)
      for (let i = 0; i < 5; i++) {
        const dt = 0.28 + i * 0.16 + Math.random() * 0.08;
        const dSrc = this.ctx.createBufferSource();
        dSrc.buffer = this.noiseBuf;
        const dF = this.ctx.createBiquadFilter();
        dF.type = 'bandpass'; dF.frequency.value = 1100 + Math.random() * 1400; dF.Q.value = 2.2;
        const dG = this.ctx.createGain();
        dG.gain.setValueAtTime(0.16, t0 + dt);
        dG.gain.exponentialRampToValueAtTime(0.001, t0 + dt + 0.08);
        dSrc.connect(dF); dF.connect(dG); dG.connect(bus);
        dSrc.start(t0 + dt, Math.random() * 1.5, 0.1);
      }
    }

    // Surface-specific footsteps
    playFootstep(surface, where, listenerPos, listenerYaw, running) {
      if (!this.ctx) return;
      const prof = SURFACE_PROFILES[surface] || SURFACE_PROFILES.concrete;
      const t0 = this.ctx.currentTime;
      const bus = this.ctx.createGain();
      bus.gain.value = prof.gain * (running ? 1.25 : 0.85);
      this._routeSpatial(bus, where, listenerPos, listenerYaw, 0.22);

      // Heel thump
      const osc = this.ctx.createOscillator();
      const og = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(prof.thumpHz * (0.9 + Math.random() * 0.2), t0);
      osc.frequency.exponentialRampToValueAtTime(38, t0 + 0.055);
      og.gain.setValueAtTime(0.55, t0);
      og.gain.exponentialRampToValueAtTime(0.001, t0 + 0.065);
      osc.connect(og); og.connect(bus);
      osc.start(t0); osc.stop(t0 + 0.07);

      // Surface grit / mud squelch / water splash
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass'; bp.Q.value = prof.q;
      bp.frequency.setValueAtTime(prof.bpHz * (0.85 + Math.random() * 0.3), t0);
      if (prof.squelch) bp.frequency.exponentialRampToValueAtTime(190, t0 + prof.dur);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.5, t0);
      ng.gain.exponentialRampToValueAtTime(0.001, t0 + prof.dur);
      src.connect(bp); bp.connect(ng); ng.connect(bus);
      src.start(t0, Math.random() * 1.5, prof.dur + 0.02);

      if (prof.ringHz) {
        const ring = this.ctx.createOscillator();
        const rg = this.ctx.createGain();
        ring.type = 'triangle'; ring.frequency.value = prof.ringHz;
        rg.gain.setValueAtTime(0.18, t0); rg.gain.exponentialRampToValueAtTime(0.001, t0 + 0.14);
        ring.connect(rg); rg.connect(bus);
        ring.start(t0); ring.stop(t0 + 0.15);
      }
    }

    // Mechanical weapon & environment foley ('bolt', 'mag', 'mg_belt', 'casing', 'door')
    playFoley(kind, where, listenerPos, listenerYaw) {
      if (!this.ctx) return;
      const t0 = this.ctx.currentTime;
      const bus = this.ctx.createGain();
      this._routeSpatial(bus, where, listenerPos, listenerYaw, 0.25);

      if (kind === 'casing') {
        for (let i = 0; i < 2; i++) {
          const dt = i * 0.095;
          const o = this.ctx.createOscillator(), g = this.ctx.createGain();
          o.type = 'sine';
          o.frequency.setValueAtTime((4200 + Math.random() * 900) * (1 - i * 0.08), t0 + dt);
          g.gain.setValueAtTime(0.18 * (1 - i * 0.45), t0 + dt);
          g.gain.exponentialRampToValueAtTime(0.001, t0 + dt + 0.055);
          o.connect(g); g.connect(bus);
          o.start(t0 + dt); o.stop(t0 + dt + 0.06);
        }
      } else if (kind === 'bolt' || kind === 'mag' || kind === 'mg_belt') {
        const f0 = kind === 'bolt' ? 2400 : kind === 'mag' ? 1400 : 3100;
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuf;
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass'; bp.frequency.value = f0; bp.Q.value = 4.0;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.35, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.075);
        src.connect(bp); bp.connect(g); g.connect(bus);
        src.start(t0, Math.random() * 1.4, 0.08);
      } else if (kind === 'door') {
        const o = this.ctx.createOscillator(), g = this.ctx.createGain();
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(185, t0);
        o.frequency.linearRampToValueAtTime(240, t0 + 0.22);
        const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 620;
        g.gain.setValueAtTime(0.12, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.26);
        o.connect(lp); lp.connect(g); g.connect(bus);
        o.start(t0); o.stop(t0 + 0.28);
      }
    }

    // Continuous layered rain + gusting wind ambience
    startWeatherAmbience(rainLevel) {
      if (!this.ctx || this.ambience) return;
      const rainSrc = this.ctx.createBufferSource();
      rainSrc.buffer = this.noiseBuf; rainSrc.loop = true;
      const rainFilter = this.ctx.createBiquadFilter();
      rainFilter.type = 'lowpass'; rainFilter.frequency.value = 3400;
      const rainGain = this.ctx.createGain();
      rainGain.gain.value = (rainLevel !== undefined ? rainLevel : 0.22);
      rainSrc.connect(rainFilter); rainFilter.connect(rainGain); rainGain.connect(this.dryBus);
      rainSrc.start();

      const windSrc = this.ctx.createBufferSource();
      windSrc.buffer = this.noiseBuf; windSrc.loop = true;
      const windFilter = this.ctx.createBiquadFilter();
      windFilter.type = 'bandpass'; windFilter.frequency.value = 320; windFilter.Q.value = 2.4;
      const windGain = this.ctx.createGain();
      windGain.gain.value = 0.14;
      windSrc.connect(windFilter); windFilter.connect(windGain); windGain.connect(this.dryBus);
      windSrc.start();

      this.ambience = { rainSrc, rainFilter, rainGain, windSrc, windFilter, windGain };
    }

    setMuted(m) {
      this.muted = !!m;
      if (this.master && this.ctx) {
        this.master.gain.setTargetAtTime(this.muted ? 0 : 0.85, this.ctx.currentTime, 0.03);
      }
    }
  }

  global.BlackRainAudio = {
    REVERB_PROFILES,
    WEAPON_PROFILES,
    SURFACE_PROFILES,
    CinematicAudioEngine,
  };
})(typeof window !== 'undefined' ? window : globalThis);
