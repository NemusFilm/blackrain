'use strict';
// BlackRain v0.29 — Cinematic Lighting, ACES Filmic Tone Mapping, PMREM Wet Reflections & Realistic VFX Pools
// Calibrated for Huawei Pura 80 Pro (Kirin 9020) with strict draw-call & shadow budgets.

(function(global) {
  const T = global.THREE;
  const PI = Math.PI;

  const PRESETS = {
    cityStorm: {
      exposure: 1.18,
      skyHex: 0x6f8496,
      fogHex: 0x6b7f91,
      fogDensity: 0.0255,
      hemiSky: 0x9ec0dc,
      hemiGround: 0x5c5852,
      hemiInt: 1.65,
      keyHex: 0xd4e9ff,
      keyInt: 2.35,
      keyPos: [-16, 28, -18],
      rimHex: 0x8bb8de,
      rimInt: 0.72,
      rimPos: [18, 14, 22],
      wetness: 0.85,
    },
    mountainKing: {
      exposure: 1.18,
      skyHex: 0x9ab0bc,
      fogHex: 0x96a9b2,
      fogDensity: 0.0115,
      hemiSky: 0xcfe2ee,
      hemiGround: 0x786e5e,
      hemiInt: 1.72,
      keyHex: 0xfff0d6,
      keyInt: 2.65,
      keyPos: [-22, 34, 16],
      rimHex: 0x9ec5e6,
      rimInt: 0.65,
      rimPos: [20, 12, -24],
      wetness: 0.25,
    },
    norway: {
      exposure: 1.24,
      skyHex: 0x070d18,
      fogHex: 0x0b1524,
      fogDensity: 0.0078,
      hemiSky: 0x2d4a70,
      hemiGround: 0x101824,
      hemiInt: 1.22,
      keyHex: 0x86b5f0,
      keyInt: 1.88,
      keyPos: [-36, 42, -28],
      rimHex: 0x4876ad,
      rimInt: 0.58,
      rimPos: [26, 18, 30],
      wetness: 0.14,
    },
    testLab: {
      exposure: 1.06,
      skyHex: 0xf0f2f5,
      fogHex: 0xf0f2f5,
      fogDensity: 0.0022,
      hemiSky: 0xffffff,
      hemiGround: 0xc8d0da,
      hemiInt: 1.48,
      keyHex: 0xfffdf8,
      keyInt: 1.25,
      keyPos: [-12, 26, 14],
      rimHex: 0xdce6f2,
      rimInt: 0.45,
      rimPos: [14, 14, -16],
      wetness: 0.0,
    },
  };

  function setupCinematicRenderer(renderer, lowMode) {
    if (!renderer || !T) return;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    if (T.SRGBColorSpace) renderer.outputColorSpace = T.SRGBColorSpace;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
  }

  // Zero-per-frame-cost procedural PMREM environment map for wet steel, puddles, gunmetal & glass
  function buildStormPMREM(renderer, isMountainKing) {
    if (!renderer || !T || !T.PMREMGenerator) return null;
    const pmrem = new T.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    const envScene = new T.Scene();
    const p = isMountainKing === 'test_lab' ? PRESETS.testLab : (isMountainKing === 'norway_snowball' ? PRESETS.norway : (isMountainKing ? PRESETS.mountainKing : PRESETS.cityStorm));
    envScene.background = new T.Color(p.skyHex);

    // Upper overcast sky dome + bright cloud break + dark wet ground bounce
    const sky = new T.Mesh(
      new T.SphereGeometry(20, 16, 12),
      new T.MeshBasicMaterial({ color: p.hemiSky, side: T.BackSide })
    );
    envScene.add(sky);
    const ground = new T.Mesh(
      new T.PlaneGeometry(40, 40),
      new T.MeshBasicMaterial({ color: p.hemiGround })
    );
    ground.rotation.x = -PI / 2;
    ground.position.y = -4;
    envScene.add(ground);
    // Specular key highlight patch in sky (smaller bright moon + subtle aurora arc for Norway night)
    const isNwNight = isMountainKing === 'norway_snowball';
    const sunPatch = new T.Mesh(
      new T.CircleGeometry(isNwNight ? 2.4 : 4.5, 16),
      new T.MeshBasicMaterial({ color: isNwNight ? 0xdcecff : p.keyHex })
    );
    sunPatch.position.set(p.keyPos[0] * 0.42, p.keyPos[1] * 0.42, p.keyPos[2] * 0.42);
    sunPatch.lookAt(0, 0, 0);
    envScene.add(sunPatch);
    if (isNwNight) {
      const aurora = new T.Mesh(
        new T.PlaneGeometry(24, 3.2),
        new T.MeshBasicMaterial({ color: 0x226e70, side: T.DoubleSide })
      );
      aurora.position.set(4, 10, -16);
      aurora.lookAt(0, 0, 0);
      envScene.add(aurora);
    }

    const rt = pmrem.fromScene(envScene, 0.04);
    pmrem.dispose();
    return rt.texture;
  }

  function setupCinematicLighting(scene, isMountainKing, lowMode) {
    if (!scene || !T) return null;
    const p = isMountainKing ? PRESETS.mountainKing : PRESETS.cityStorm;
    scene.background = new T.Color(p.skyHex);
    scene.fog = new T.FogExp2(p.fogHex, p.fogDensity);

    const hemi = new T.HemisphereLight(p.hemiSky, p.hemiGround, p.hemiInt);
    scene.add(hemi);

    const key = new T.DirectionalLight(p.keyHex, p.keyInt);
    key.position.set(p.keyPos[0], p.keyPos[1], p.keyPos[2]);
    key.castShadow = true;
    const mapSize = lowMode ? 512 : 1024;
    key.shadow.mapSize.set(mapSize, mapSize);
    key.shadow.camera.near = 2;
    key.shadow.camera.far = 95;
    const extent = lowMode ? 24 : 34;
    key.shadow.camera.left = -extent;
    key.shadow.camera.right = extent;
    key.shadow.camera.top = extent;
    key.shadow.camera.bottom = -extent;
    key.shadow.bias = -0.0005;
    key.shadow.normalBias = 0.025;
    scene.add(key);
    scene.add(key.target);

    const rim = new T.DirectionalLight(p.rimHex, p.rimInt);
    rim.position.set(p.rimPos[0], p.rimPos[1], p.rimPos[2]);
    scene.add(rim);

    if (global.BlackRainPBR) global.BlackRainPBR.setRainWetness(p.wetness);

    return {
      preset: p,
      hemi,
      key,
      rim,
      extent,
      mapSize,
      updateShadowTarget(px, py, pz) {
        // Snap shadow camera to shadow-map texel grid to prevent shimmering
        const texel = (2 * extent) / mapSize;
        const sx = Math.round(px / texel) * texel;
        const sz = Math.round(pz / texel) * texel;
        key.target.position.set(sx, py, sz);
        key.position.set(sx + p.keyPos[0], py + p.keyPos[1], sz + p.keyPos[2]);
      },
    };
  }

  // Soft volumetric light-shaft cone (for bunker doorways, work lamps, mountain sunbreaks)
  function createVolumetricShaft(parent, x, y, z, height, radius, color, opacity) {
    if (!T) return null;
    const geo = new T.ConeGeometry(radius || 1.6, height || 4.8, 16, 1, true);
    geo.translate(0, -(height || 4.8) * 0.5, 0);
    const mat = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      side: T.DoubleSide,
      uniforms: {
        uColor: { value: new T.Color(color !== undefined ? color : 0xffd596) },
        uOpacity: { value: opacity !== undefined ? opacity : 0.14 },
      },
      vertexShader: 'varying vec2 vUv; varying vec3 vNorm; varying vec3 vView; void main(){ vUv=uv; vec4 mv=modelViewMatrix*vec4(position,1.); vNorm=normalize(normalMatrix*normal); vView=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }',
      fragmentShader: 'uniform vec3 uColor; uniform float uOpacity; varying vec2 vUv; varying vec3 vNorm; varying vec3 vView; void main(){ float edge=pow(abs(dot(vNorm,vView)),1.6); float fade=smoothstep(0.0,0.25,vUv.y)*smoothstep(1.0,0.15,vUv.y); gl_FragColor=vec4(uColor, uOpacity*edge*fade); }',
    });
    const mesh = new T.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    if (parent && typeof parent.add === 'function') parent.add(mesh);
    return mesh;
  }

  // Pooled dynamic PointLights for muzzle flashes, explosions, and lightning (fixed 4 lights = zero shader recompile!)
  class DynamicLightPool {
    constructor(scene, count) {
      this.lights = [];
      const N = count || 4;
      for (let i = 0; i < N; i++) {
        const l = T ? new T.PointLight(0xffb866, 0, 14, 2) : { position: { set() {} }, color: { setHex() {} }, intensity: 0, distance: 14 };
        if (scene && typeof scene.add === 'function') scene.add(l);
        this.lights.push({ light: l, life: 0, maxLife: 0.1, peak: 0 });
      }
    }
    trigger(x, y, z, colorHex, peakIntensity, distance, duration) {
      // Pick dead light or shortest remaining life
      let slot = this.lights[0];
      for (let i = 1; i < this.lights.length; i++) {
        if (this.lights[i].life < slot.life) slot = this.lights[i];
      }
      slot.light.position.set(x, y, z);
      slot.light.color.setHex(colorHex || 0xffbb66);
      slot.light.distance = distance || 14;
      slot.peak = peakIntensity || 8;
      slot.maxLife = Math.max(0.03, duration || 0.09);
      slot.life = slot.maxLife;
      slot.light.intensity = slot.peak;
    }
    tick(dt) {
      for (let i = 0; i < this.lights.length; i++) {
        const s = this.lights[i];
        if (s.life > 0) {
          s.life = Math.max(0, s.life - dt);
          const k = s.life / s.maxLife;
          s.light.intensity = s.peak * k * k;
        }
      }
    }
  }

  // Pooled Instanced VFX Manager: Sparks + Debris Chunks + Smoke Plumes + Shockwave Rings (4 draw calls total!)
  class CinematicVFXPool {
    constructor(scene, opts) {
      const o = opts || {};
      this.maxSparks = o.maxSparks || 96;
      this.maxDebris = o.maxDebris || 80;
      this.maxSmoke = o.maxSmoke || 48;
      this.maxRings = o.maxRings || 8;
      this.lights = new DynamicLightPool(scene, 4);

      this.sparks = [];
      this.debris = [];
      this.smoke = [];
      this.rings = [];
      this._m4 = T ? new T.Matrix4() : null;
      this._q = T ? new T.Quaternion() : null;
      this._eu = T ? new T.Euler() : null;
      this._p = T ? new T.Vector3() : null;
      this._s = T ? new T.Vector3() : null;
      this._c = T ? new T.Color() : null;

      if (T && scene) {
        // 1. Sparks InstancedMesh
        this.sparkMesh = new T.InstancedMesh(
          new T.BoxGeometry(0.016, 0.016, 0.24),
          new T.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.95, blending: T.AdditiveBlending, depthWrite: false }),
          this.maxSparks
        );
        this.sparkMesh.frustumCulled = false;
        this.sparkMesh.count = 0;
        scene.add(this.sparkMesh);

        // 2. Physical Debris Chunks InstancedMesh
        this.debrisMesh = new T.InstancedMesh(
          new T.DodecahedronGeometry(0.065, 0),
          new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, metalness: 0.05 }),
          this.maxDebris
        );
        this.debrisMesh.frustumCulled = false;
        this.debrisMesh.count = 0;
        scene.add(this.debrisMesh);

        // 3. Soft Smoke Plume InstancedMesh
        this.smokeMesh = new T.InstancedMesh(
          new T.IcosahedronGeometry(0.5, 1),
          new T.MeshStandardMaterial({ color: 0x8f9496, roughness: 1.0, metalness: 0.0, transparent: true, opacity: 0.34, depthWrite: false }),
          this.maxSmoke
        );
        this.smokeMesh.frustumCulled = false;
        this.smokeMesh.count = 0;
        scene.add(this.smokeMesh);

        // 4. Artillery Shockwave Rings InstancedMesh
        const ringGeo = new T.RingGeometry(0.75, 1.0, 28);
        ringGeo.rotateX(-PI / 2);
        this.ringMesh = new T.InstancedMesh(
          ringGeo,
          new T.MeshBasicMaterial({ color: 0xffe4c4, transparent: true, opacity: 0.48, side: T.DoubleSide, depthWrite: false }),
          this.maxRings
        );
        this.ringMesh.frustumCulled = false;
        this.ringMesh.count = 0;
        scene.add(this.ringMesh);
      }
    }

    spawnMuzzleFlash(pos, dir) {
      this.lights.trigger(pos.x, pos.y, pos.z, 0xffc168, 9.5, 12, 0.075);
      this.spawnImpactSparks(pos, dir || { x: 0, y: 0, z: 1 }, 6, 9.5);
      this.spawnSmokePlume(pos, 0.35, 0xb8bec2, 0.65);
    }

    spawnImpactSparks(pos, normal, count, speed) {
      const N = count || 10, spd = speed || 6.5;
      for (let i = 0; i < N; i++) {
        if (this.sparks.length >= this.maxSparks) this.sparks.shift();
        const vx = normal.x * spd * (0.4 + Math.random() * 0.9) + (Math.random() - 0.5) * spd * 0.9;
        const vy = normal.y * spd * (0.4 + Math.random() * 0.9) + Math.random() * spd * 0.6;
        const vz = normal.z * spd * (0.4 + Math.random() * 0.9) + (Math.random() - 0.5) * spd * 0.9;
        this.sparks.push({ x: pos.x, y: pos.y, z: pos.z, vx, vy, vz, life: 0.18 + Math.random() * 0.24, maxLife: 0.42 });
      }
    }

    spawnDebrisBurst(pos, normal, matKind, count) {
      const N = count || 8;
      const color = matKind === 'wood' ? 0x6b5139 : matKind === 'brick' ? 0x7c4636 : matKind === 'dirt' ? 0x4b3f33 : 0x7b7e7f;
      for (let i = 0; i < N; i++) {
        if (this.debris.length >= this.maxDebris) this.debris.shift();
        this.debris.push({
          ox: pos.x, oy: pos.y, oz: pos.z, hitDone: false,
          x: pos.x, y: pos.y, z: pos.z,
          vx: normal.x * 3.5 + (Math.random() - 0.5) * 4.5,
          vy: Math.max(1.2, normal.y * 4.2 + Math.random() * 3.4),
          vz: normal.z * 3.5 + (Math.random() - 0.5) * 4.5,
          rx: Math.random() * 6, ry: Math.random() * 6,
          vrx: (Math.random() - 0.5) * 14, vry: (Math.random() - 0.5) * 14,
          scale: 0.55 + Math.random() * 1.1,
          color,
          life: 1.4 + Math.random() * 1.2,
          groundY: Math.max(0, pos.y - 1.5),
        });
      }
    }

    spawnSmokePlume(pos, startScale, colorHex, duration) {
      if (this.smoke.length >= this.maxSmoke) this.smoke.shift();
      this.smoke.push({
        x: pos.x, y: pos.y, z: pos.z,
        vx: (Math.random() - 0.5) * 0.7,
        vy: 0.8 + Math.random() * 0.9,
        vz: (Math.random() - 0.5) * 0.7,
        scale: startScale || 0.6,
        grow: 1.6 + Math.random() * 0.8,
        rot: Math.random() * 6,
        color: colorHex || 0x7c8082,
        life: duration || 2.2,
        maxLife: duration || 2.2,
      });
    }

    spawnArtilleryBlast(pos, radius) {
      const R = radius || 5.5;
      this.lights.trigger(pos.x, pos.y + 1.4, pos.z, 0xff8a30, 26, 38, 0.42);
      this.spawnImpactSparks(pos, { x: 0, y: 1, z: 0 }, 22, 12.0);
      this.spawnDebrisBurst(pos, { x: 0, y: 1.4, z: 0 }, 'dirt', 18);
      for (let i = 0; i < 6; i++) {
        this.spawnSmokePlume(
          { x: pos.x + (Math.random() - 0.5) * 1.4, y: pos.y + 0.3 + i * 0.4, z: pos.z + (Math.random() - 0.5) * 1.4 },
          0.9 + i * 0.25,
          i < 2 ? 0x3b352f : 0x6c6e70,
          2.6 + i * 0.35
        );
      }
      if (this.rings.length >= this.maxRings) this.rings.shift();
      this.rings.push({ x: pos.x, y: pos.y + 0.08, z: pos.z, r: 0.4, maxR: R * 1.6, life: 0.38, maxLife: 0.38 });
    }

    tick(dt) {
      this.lights.tick(dt);
      const m4 = this._m4, q = this._q, eu = this._eu, p = this._p, s = this._s, c = this._c;

      // Update sparks
      for (let i = this.sparks.length - 1; i >= 0; i--) {
        const sp = this.sparks[i];
        sp.life -= dt;
        if (sp.life <= 0) { this.sparks.splice(i, 1); continue; }
        sp.vy -= 14.5 * dt;
        sp.x += sp.vx * dt; sp.y += sp.vy * dt; sp.z += sp.vz * dt;
      }
      if (this.sparkMesh) {
        this.sparkMesh.count = this.sparks.length;
        for (let i = 0; i < this.sparks.length; i++) {
          const sp = this.sparks[i];
          p.set(sp.x, sp.y, sp.z);
          eu.set(Math.atan2(-sp.vy, Math.hypot(sp.vx, sp.vz)), Math.atan2(sp.vx, sp.vz), 0);
          q.setFromEuler(eu);
          const sc = Math.max(0.2, sp.life / sp.maxLife);
          s.set(sc, sc, sc * 1.4);
          m4.compose(p, q, s);
          this.sparkMesh.setMatrixAt(i, m4);
        }
        this.sparkMesh.instanceMatrix.needsUpdate = true;
      }

      // Update debris
      for (let i = this.debris.length - 1; i >= 0; i--) {
        const d = this.debris[i];
        d.life -= dt;
        if (d.life <= 0) { this.debris.splice(i, 1); continue; }
        d.vy -= 15.0 * dt;
        d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt;
        if (d.y < d.groundY) { d.y = d.groundY; d.vy *= -0.32; d.vx *= 0.65; d.vz *= 0.65; }
        d.rx += d.vrx * dt; d.ry += d.vry * dt;
        if (!d.hitDone && typeof applyShrapnelContact === 'function') {
          if (applyShrapnelContact(d)) d.hitDone = true;
        }
      }
      if (this.debrisMesh) {
        this.debrisMesh.count = this.debris.length;
        for (let i = 0; i < this.debris.length; i++) {
          const d = this.debris[i];
          p.set(d.x, d.y, d.z);
          q.setFromEuler(eu.set(d.rx, d.ry, 0));
          s.setScalar(d.scale * Math.min(1, d.life * 2));
          m4.compose(p, q, s);
          this.debrisMesh.setMatrixAt(i, m4);
          this.debrisMesh.setColorAt(i, c.setHex(d.color));
        }
        this.debrisMesh.instanceMatrix.needsUpdate = true;
        if (this.debrisMesh.instanceColor) this.debrisMesh.instanceColor.needsUpdate = true;
      }

      // Update smoke
      for (let i = this.smoke.length - 1; i >= 0; i--) {
        const sm = this.smoke[i];
        sm.life -= dt;
        if (sm.life <= 0) { this.smoke.splice(i, 1); continue; }
        sm.x += sm.vx * dt; sm.y += sm.vy * dt; sm.z += sm.vz * dt;
        sm.vy *= Math.max(0.5, 1 - dt * 0.4);
        sm.scale += sm.grow * dt;
        sm.rot += dt * 0.45;
      }
      if (this.smokeMesh) {
        this.smokeMesh.count = this.smoke.length;
        for (let i = 0; i < this.smoke.length; i++) {
          const sm = this.smoke[i];
          p.set(sm.x, sm.y, sm.z);
          q.setFromEuler(eu.set(0, sm.rot, sm.rot * 0.5));
          const k = sm.life / sm.maxLife;
          s.setScalar(sm.scale * (0.4 + 0.6 * Math.sin(k * PI)));
          m4.compose(p, q, s);
          this.smokeMesh.setMatrixAt(i, m4);
          this.smokeMesh.setColorAt(i, c.setHex(sm.color));
        }
        this.smokeMesh.instanceMatrix.needsUpdate = true;
        if (this.smokeMesh.instanceColor) this.smokeMesh.instanceColor.needsUpdate = true;
      }

      // Update shockwave rings
      for (let i = this.rings.length - 1; i >= 0; i--) {
        const r = this.rings[i];
        r.life -= dt;
        if (r.life <= 0) { this.rings.splice(i, 1); continue; }
        r.r = r.maxR * (1 - r.life / r.maxLife);
      }
      if (this.ringMesh) {
        this.ringMesh.count = this.rings.length;
        for (let i = 0; i < this.rings.length; i++) {
          const r = this.rings[i];
          p.set(r.x, r.y, r.z);
          q.identity();
          s.set(r.r, 1, r.r);
          m4.compose(p, q, s);
          this.ringMesh.setMatrixAt(i, m4);
        }
        this.ringMesh.instanceMatrix.needsUpdate = true;
      }
    }
  }

  global.BlackRainCinema = {
    PRESETS,
    setupCinematicRenderer,
    buildStormPMREM,
    setupCinematicLighting,
    createVolumetricShaft,
    DynamicLightPool,
    CinematicVFXPool,
  };
})(typeof window !== 'undefined' ? window : globalThis);
