'use strict';
// BlackRain v0.29 — High-Detail Procedural PBR Texture & Material Library
// Generates Albedo + Tangent-Space Normal + Roughness + Metalness + AO maps
// with dynamic rain-wetness modulation and a drop-in PBR static-bin baker.

(function(global) {
  const T = global.THREE;

  function makeRng(seed) {
    let s = (seed >>> 0) || 1;
    return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
  }

  function hash2(ix, iy, period, seed) {
    const x = ((ix % period) + period) % period;
    const y = ((iy % period) + period) % period;
    let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 1442695041);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }

  function valueNoise2D(u, v, period, seed) {
    const x = u * period;
    const y = v * period;
    const ix = Math.floor(x), iy = Math.floor(y);
    const fx = x - ix, fy = y - iy;
    const sx = fx * fx * (3 - 2 * fx);
    const sy = fy * fy * (3 - 2 * fy);
    const a = hash2(ix, iy, period, seed);
    const b = hash2(ix + 1, iy, period, seed);
    const c = hash2(ix, iy + 1, period, seed);
    const d = hash2(ix + 1, iy + 1, period, seed);
    return (a + (b - a) * sx) + ((c + (d - c) * sx) - (a + (b - a) * sx)) * sy;
  }

  function fbm2D(u, v, basePeriod, octaves, seed) {
    let sum = 0, amp = 0.5, norm = 0, p = basePeriod;
    for (let o = 0; o < octaves; o++) {
      sum += amp * valueNoise2D(u, v, p, seed + o * 97);
      norm += amp;
      amp *= 0.5;
      p *= 2;
    }
    return sum / norm;
  }

  function clamp01(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function mix(a, b, t) { return a + (b - a) * t; }

  function heightToNormalRGBA(height, size, strength) {
    const out = new Uint8Array(size * size * 4);
    const mask = size - 1;
    for (let y = 0; y < size; y++) {
      const ym = (y - 1) & mask, yp = (y + 1) & mask;
      for (let x = 0; x < size; x++) {
        const xm = (x - 1) & mask, xp = (x + 1) & mask;
        const tl = height[ym * size + xm], t = height[ym * size + x], tr = height[ym * size + xp];
        const l  = height[y  * size + xm],                           r  = height[y  * size + xp];
        const bl = height[yp * size + xm], b = height[yp * size + x], br = height[yp * size + xp];
        const dx = (tr + 2 * r + br) - (tl + 2 * l + bl);
        const dy = (bl + 2 * b + br) - (tl + 2 * t + tr);
        let nx = -dx * strength;
        let ny = -dy * strength;
        let nz = 1.0;
        const inv = 1 / Math.hypot(nx, ny, nz);
        nx *= inv; ny *= inv; nz *= inv;
        const idx = (y * size + x) * 4;
        out[idx]     = Math.round((nx * 0.5 + 0.5) * 255);
        out[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
        out[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
        out[idx + 3] = 255;
      }
    }
    return out;
  }

  function makeDataTexture(rgba, size, isColor, repeatX, repeatY) {
    if (!T) return { data: rgba, width: size, height: size, isColor };
    const tex = new T.DataTexture(rgba, size, size, T.RGBAFormat);
    tex.wrapS = T.RepeatWrapping;
    tex.wrapT = T.RepeatWrapping;
    tex.repeat.set(repeatX || 1, repeatY || 1);
    tex.anisotropy = 4;
    if (isColor && T.SRGBColorSpace) tex.colorSpace = T.SRGBColorSpace;
    else if (!isColor && T.NoColorSpace) tex.colorSpace = T.NoColorSpace;
    tex.generateMipmaps = true;
    tex.minFilter = T.LinearMipmapLinearFilter;
    tex.magFilter = T.LinearFilter;
    tex.needsUpdate = true;
    return tex;
  }

  const GENERATORS = {
    concrete(size, seed) {
      const n = size * size;
      const albedo = new Uint8Array(n * 4), rough = new Uint8Array(n * 4), metal = new Uint8Array(n * 4), ao = new Uint8Array(n * 4);
      const height = new Float32Array(n);
      for (let y = 0; y < size; y++) {
        const v = y / size;
        const seamH = Math.abs(((v * 4) % 1) - 0.5) < 0.012 ? 1 : 0;
        for (let x = 0; x < size; x++) {
          const u = x / size, idx = y * size + x;
          const seamV = Math.abs(((u * 2) % 1) - 0.5) < 0.008 ? 1 : 0;
          const coarse = fbm2D(u, v, 8, 4, seed);
          const fine = fbm2D(u, v, 32, 3, seed + 41);
          const streak = fbm2D(u * 2.5, v * 0.35, 8, 3, seed + 109);
          const pit = valueNoise2D(u, v, 48, seed + 211) < 0.07 ? 0.35 : 0;
          const seam = (seamH || seamV) ? 0.28 : 0;
          const h = clamp01(coarse * 0.55 + fine * 0.45 - pit - seam);
          height[idx] = h;
          const damp = clamp01((streak - 0.42) * 1.8);
          const base = mix(0.46, 0.64, h) * mix(1.0, 0.72, damp);
          const p = idx * 4;
          albedo[p] = Math.round(clamp01(base * 0.96) * 255);
          albedo[p + 1] = Math.round(clamp01(base * 0.98) * 255);
          albedo[p + 2] = Math.round(clamp01(base * 1.01) * 255);
          albedo[p + 3] = 255;
          const rVal = Math.round(clamp01(mix(0.86, 0.52, damp) + (0.5 - fine) * 0.14) * 255);
          rough[p] = rough[p + 1] = rough[p + 2] = rVal; rough[p + 3] = 255;
          metal[p] = metal[p + 1] = metal[p + 2] = 0; metal[p + 3] = 255;
          const aoVal = Math.round(clamp01(1.0 - seam * 1.6 - pit * 1.2) * 255);
          ao[p] = ao[p + 1] = ao[p + 2] = aoVal; ao[p + 3] = 255;
        }
      }
      return { albedo, height, rough, metal, ao, normalStrength: 3.2 };
    },

    brick(size, seed) {
      const n = size * size;
      const albedo = new Uint8Array(n * 4), rough = new Uint8Array(n * 4), metal = new Uint8Array(n * 4), ao = new Uint8Array(n * 4);
      const height = new Float32Array(n);
      const rows = 12, cols = 6;
      for (let y = 0; y < size; y++) {
        const v = y / size, rowF = v * rows, row = Math.floor(rowF), fv = rowF - row;
        const mortarV = fv < 0.11 || fv > 0.89;
        for (let x = 0; x < size; x++) {
          const u = x / size, idx = y * size + x;
          const colF = (u * cols + (row % 2) * 0.5) % cols, col = Math.floor(colF), fu = colF - col;
          const isMortar = (fu < 0.055 || fu > 0.945) || mortarV;
          const brickTint = hash2(col, row, 64, seed + 17);
          const grain = fbm2D(u, v, 24, 3, seed + 55);
          const chip = valueNoise2D(u, v, 32, seed + 88) < 0.06 ? 0.25 : 0;
          const h = isMortar ? 0.15 + grain * 0.12 : clamp01(0.74 + grain * 0.26 - chip);
          height[idx] = h;
          const p = idx * 4;
          if (isMortar) {
            const m = 0.44 + grain * 0.14;
            albedo[p] = Math.round(m * 245); albedo[p + 1] = Math.round(m * 240); albedo[p + 2] = Math.round(m * 230);
          } else {
            albedo[p] = Math.round(clamp01(mix(0.42, 0.58, brickTint) + (grain - 0.5) * 0.12 - chip * 0.3) * 255);
            albedo[p + 1] = Math.round(clamp01(mix(0.22, 0.31, brickTint) + (grain - 0.5) * 0.08 - chip * 0.2) * 255);
            albedo[p + 2] = Math.round(clamp01(mix(0.17, 0.24, brickTint) + (grain - 0.5) * 0.07) * 255);
          }
          albedo[p + 3] = 255;
          const rv = Math.round(clamp01(isMortar ? 0.94 : 0.78 + (0.5 - grain) * 0.16) * 255);
          rough[p] = rough[p + 1] = rough[p + 2] = rv; rough[p + 3] = 255;
          metal[p] = metal[p + 1] = metal[p + 2] = 0; metal[p + 3] = 255;
          const aov = Math.round((isMortar ? 0.55 : 0.95 - chip * 0.5) * 255);
          ao[p] = ao[p + 1] = ao[p + 2] = aov; ao[p + 3] = 255;
        }
      }
      return { albedo, height, rough, metal, ao, normalStrength: 4.5 };
    },

    grit(size, seed) {
      const n = size * size;
      const albedo = new Uint8Array(n * 4), rough = new Uint8Array(n * 4), metal = new Uint8Array(n * 4), ao = new Uint8Array(n * 4);
      const height = new Float32Array(n);
      for (let y = 0; y < size; y++) {
        const v = y / size;
        for (let x = 0; x < size; x++) {
          const u = x / size, idx = y * size + x;
          const agg = fbm2D(u, v, 16, 4, seed + 3);
          const pebble = valueNoise2D(u, v, 48, seed + 71);
          const h = clamp01(agg * 0.65 + pebble * 0.35);
          height[idx] = h;
          const p = idx * 4, base = mix(0.34, 0.58, h);
          albedo[p] = Math.round(base * 250); albedo[p + 1] = Math.round(base * 246); albedo[p + 2] = Math.round(base * 238); albedo[p + 3] = 255;
          const rv = Math.round(clamp01(0.88 - pebble * 0.12) * 255);
          rough[p] = rough[p + 1] = rough[p + 2] = rv; rough[p + 3] = 255;
          metal[p] = metal[p + 1] = metal[p + 2] = 0; metal[p + 3] = 255;
          const aov = Math.round(clamp01(0.68 + h * 0.32) * 255);
          ao[p] = ao[p + 1] = ao[p + 2] = aov; ao[p + 3] = 255;
        }
      }
      return { albedo, height, rough, metal, ao, normalStrength: 3.8 };
    },

    rust(size, seed) {
      const n = size * size;
      const albedo = new Uint8Array(n * 4), rough = new Uint8Array(n * 4), metal = new Uint8Array(n * 4), ao = new Uint8Array(n * 4);
      const height = new Float32Array(n);
      for (let y = 0; y < size; y++) {
        const v = y / size;
        for (let x = 0; x < size; x++) {
          const u = x / size, idx = y * size + x;
          const corr = fbm2D(u, v, 8, 4, seed + 11);
          const brush = fbm2D(u * 4, v * 0.5, 16, 2, seed + 37);
          const rustMask = clamp01((corr - 0.44) * 3.1);
          const h = clamp01(0.55 + brush * 0.18 - rustMask * 0.25);
          height[idx] = h;
          const p = idx * 4;
          albedo[p] = Math.round(clamp01(mix(0.26 + brush * 0.08, 0.44, rustMask)) * 255);
          albedo[p + 1] = Math.round(clamp01(mix(0.28 + brush * 0.08, 0.22, rustMask)) * 255);
          albedo[p + 2] = Math.round(clamp01(mix(0.30 + brush * 0.08, 0.14, rustMask)) * 255);
          albedo[p + 3] = 255;
          const rv = Math.round(clamp01(mix(0.36, 0.88, rustMask)) * 255);
          const mv = Math.round(clamp01(mix(0.86, 0.12, rustMask)) * 255);
          rough[p] = rough[p + 1] = rough[p + 2] = rv; rough[p + 3] = 255;
          metal[p] = metal[p + 1] = metal[p + 2] = mv; metal[p + 3] = 255;
          const aov = Math.round(clamp01(0.8 + h * 0.2) * 255);
          ao[p] = ao[p + 1] = ao[p + 2] = aov; ao[p + 3] = 255;
        }
      }
      return { albedo, height, rough, metal, ao, normalStrength: 3.0 };
    },

    gunmetal(size, seed) {
      const n = size * size;
      const albedo = new Uint8Array(n * 4), rough = new Uint8Array(n * 4), metal = new Uint8Array(n * 4), ao = new Uint8Array(n * 4);
      const height = new Float32Array(n);
      for (let y = 0; y < size; y++) {
        const v = y / size;
        for (let x = 0; x < size; x++) {
          const u = x / size, idx = y * size + x;
          const brush = fbm2D(u * 0.5, v * 6, 16, 3, seed + 5);
          const wear = fbm2D(u, v, 8, 3, seed + 77);
          height[idx] = clamp01(0.5 + (brush - 0.5) * 0.22);
          const p = idx * 4, base = mix(0.11, 0.22, wear * 0.6 + brush * 0.4);
          albedo[p] = Math.round(base * 235); albedo[p + 1] = Math.round(base * 245); albedo[p + 2] = Math.round(base * 260); albedo[p + 3] = 255;
          const rv = Math.round(clamp01(mix(0.32, 0.18, wear)) * 255);
          rough[p] = rough[p + 1] = rough[p + 2] = rv; rough[p + 3] = 255;
          metal[p] = metal[p + 1] = metal[p + 2] = 235; metal[p + 3] = 255;
          ao[p] = ao[p + 1] = ao[p + 2] = 245; ao[p + 3] = 255;
        }
      }
      return { albedo, height, rough, metal, ao, normalStrength: 1.4 };
    },

    wood(size, seed) {
      const n = size * size;
      const albedo = new Uint8Array(n * 4), rough = new Uint8Array(n * 4), metal = new Uint8Array(n * 4), ao = new Uint8Array(n * 4);
      const height = new Float32Array(n);
      const planks = 6;
      for (let y = 0; y < size; y++) {
        const v = y / size, pf = v * planks, pIdx = Math.floor(pf), fv = pf - pIdx;
        const seam = fv < 0.04 || fv > 0.96 ? 1 : 0;
        const plankShift = hash2(pIdx, 0, 32, seed + 13);
        for (let x = 0; x < size; x++) {
          const u = x / size, idx = y * size + x;
          const warp = fbm2D(u, v, 8, 3, seed + 29) * 0.25;
          const ring = Math.sin((v * 28 + warp * 12 + plankShift * 6) * Math.PI) * 0.5 + 0.5;
          const fiber = fbm2D(u * 0.4, v * 5, 16, 3, seed + 61);
          const h = seam ? 0.12 : clamp01(0.55 + ring * 0.25 + fiber * 0.2);
          height[idx] = h;
          const p = idx * 4, tint = mix(0.85, 1.12, plankShift), k = ring * 0.65 + fiber * 0.35;
          albedo[p] = Math.round(clamp01(mix(0.24, 0.40, k) * tint * (seam ? 0.4 : 1)) * 255);
          albedo[p + 1] = Math.round(clamp01(mix(0.16, 0.28, k) * tint * (seam ? 0.4 : 1)) * 255);
          albedo[p + 2] = Math.round(clamp01(mix(0.10, 0.18, k) * tint * (seam ? 0.4 : 1)) * 255);
          albedo[p + 3] = 255;
          const rv = Math.round(clamp01(seam ? 0.95 : 0.72 + (0.5 - ring) * 0.16) * 255);
          rough[p] = rough[p + 1] = rough[p + 2] = rv; rough[p + 3] = 255;
          metal[p] = metal[p + 1] = metal[p + 2] = 0; metal[p + 3] = 255;
          const aov = Math.round((seam ? 0.42 : 0.88 + h * 0.12) * 255);
          ao[p] = ao[p + 1] = ao[p + 2] = aov; ao[p + 3] = 255;
        }
      }
      return { albedo, height, rough, metal, ao, normalStrength: 3.0 };
    },

    sandbag(size, seed) {
      const n = size * size;
      const albedo = new Uint8Array(n * 4), rough = new Uint8Array(n * 4), metal = new Uint8Array(n * 4), ao = new Uint8Array(n * 4);
      const height = new Float32Array(n);
      for (let y = 0; y < size; y++) {
        const v = y / size;
        for (let x = 0; x < size; x++) {
          const u = x / size, idx = y * size + x;
          const wx = Math.sin(u * 48 * Math.PI * 2) * 0.5 + 0.5;
          const wy = Math.sin(v * 48 * Math.PI * 2) * 0.5 + 0.5;
          const checker = ((Math.floor(u * 48) + Math.floor(v * 48)) & 1) ? wx : wy;
          const dirt = fbm2D(u, v, 8, 4, seed + 91);
          height[idx] = clamp01(checker * 0.45 + dirt * 0.55);
          const p = idx * 4, stain = mix(1.0, 0.72, clamp01((dirt - 0.45) * 2)) * (0.85 + checker * 0.18);
          albedo[p] = Math.round(clamp01(0.58 * stain) * 255);
          albedo[p + 1] = Math.round(clamp01(0.52 * stain) * 255);
          albedo[p + 2] = Math.round(clamp01(0.39 * stain) * 255);
          albedo[p + 3] = 255;
          rough[p] = rough[p + 1] = rough[p + 2] = 236; rough[p + 3] = 255;
          metal[p] = metal[p + 1] = metal[p + 2] = 0; metal[p + 3] = 255;
          ao[p] = ao[p + 1] = ao[p + 2] = Math.round(clamp01(0.72 + checker * 0.28) * 255); ao[p + 3] = 255;
        }
      }
      return { albedo, height, rough, metal, ao, normalStrength: 3.6 };
    },

    asphalt(size, seed) {
      const n = size * size;
      const albedo = new Uint8Array(n * 4), rough = new Uint8Array(n * 4), metal = new Uint8Array(n * 4), ao = new Uint8Array(n * 4);
      const height = new Float32Array(n);
      for (let y = 0; y < size; y++) {
        const v = y / size;
        for (let x = 0; x < size; x++) {
          const u = x / size, idx = y * size + x;
          const grain = fbm2D(u, v, 24, 4, seed + 19);
          const puddle = clamp01((fbm2D(u, v, 4, 3, seed + 101) - 0.56) * 4.0);
          const h = clamp01(mix(grain, 0.45, puddle));
          height[idx] = h;
          const p = idx * 4, base = mix(0.16 + grain * 0.12, 0.10, puddle);
          albedo[p] = Math.round(base * 245); albedo[p + 1] = Math.round(base * 250); albedo[p + 2] = Math.round(base * 260); albedo[p + 3] = 255;
          const rv = Math.round(clamp01(mix(0.76, 0.12, puddle)) * 255);
          rough[p] = rough[p + 1] = rough[p + 2] = rv; rough[p + 3] = 255;
          metal[p] = metal[p + 1] = metal[p + 2] = 0; metal[p + 3] = 255;
          ao[p] = ao[p + 1] = ao[p + 2] = Math.round((0.78 + h * 0.22) * 255); ao[p + 3] = 255;
        }
      }
      return { albedo, height, rough, metal, ao, normalStrength: 2.8 };
    },

    mud(size, seed) {
      const n = size * size;
      const albedo = new Uint8Array(n * 4), rough = new Uint8Array(n * 4), metal = new Uint8Array(n * 4), ao = new Uint8Array(n * 4);
      const height = new Float32Array(n);
      for (let y = 0; y < size; y++) {
        const v = y / size;
        for (let x = 0; x < size; x++) {
          const u = x / size, idx = y * size + x;
          const clod = fbm2D(u, v, 10, 4, seed + 33);
          const wet = clamp01((0.46 - clod) * 3.5);
          height[idx] = clod;
          const p = idx * 4, sc = 0.82 + clod * 0.36;
          albedo[p] = Math.round(clamp01(mix(0.28, 0.14, wet) * sc) * 255);
          albedo[p + 1] = Math.round(clamp01(mix(0.22, 0.11, wet) * sc) * 255);
          albedo[p + 2] = Math.round(clamp01(mix(0.16, 0.08, wet) * sc) * 255);
          albedo[p + 3] = 255;
          const rv = Math.round(clamp01(mix(0.86, 0.22, wet)) * 255);
          rough[p] = rough[p + 1] = rough[p + 2] = rv; rough[p + 3] = 255;
          metal[p] = metal[p + 1] = metal[p + 2] = 0; metal[p + 3] = 255;
          ao[p] = ao[p + 1] = ao[p + 2] = Math.round((0.62 + clod * 0.38) * 255); ao[p + 3] = 255;
        }
      }
      return { albedo, height, rough, metal, ao, normalStrength: 4.2 };
    },

    bark(size, seed) {
      const n = size * size;
      const albedo = new Uint8Array(n * 4), rough = new Uint8Array(n * 4), metal = new Uint8Array(n * 4), ao = new Uint8Array(n * 4);
      const height = new Float32Array(n);
      for (let y = 0; y < size; y++) {
        const v = y / size;
        for (let x = 0; x < size; x++) {
          const u = x / size, idx = y * size + x;
          const crack = Math.pow(fbm2D(u * 3.5, v * 0.6, 12, 4, seed + 67), 1.5);
          height[idx] = crack;
          const p = idx * 4;
          albedo[p] = Math.round(clamp01(0.18 + crack * 0.22) * 255);
          albedo[p + 1] = Math.round(clamp01(0.14 + crack * 0.17) * 255);
          albedo[p + 2] = Math.round(clamp01(0.10 + crack * 0.12) * 255);
          albedo[p + 3] = 255;
          rough[p] = rough[p + 1] = rough[p + 2] = 235; rough[p + 3] = 255;
          metal[p] = metal[p + 1] = metal[p + 2] = 0; metal[p + 3] = 255;
          ao[p] = ao[p + 1] = ao[p + 2] = Math.round((0.45 + crack * 0.55) * 255); ao[p + 3] = 255;
        }
      }
      return { albedo, height, rough, metal, ao, normalStrength: 5.0 };
    },

    milPaint(size, seed) {
      const n = size * size;
      const albedo = new Uint8Array(n * 4), rough = new Uint8Array(n * 4), metal = new Uint8Array(n * 4), ao = new Uint8Array(n * 4);
      const height = new Float32Array(n);
      for (let y = 0; y < size; y++) {
        const v = y / size;
        for (let x = 0; x < size; x++) {
          const u = x / size, idx = y * size + x;
          const wear = fbm2D(u, v, 10, 4, seed + 123);
          const scratch = valueNoise2D(u * 4, v, 24, seed + 149);
          const bare = clamp01((wear - 0.68) * 5 + (scratch > 0.92 ? 0.6 : 0));
          height[idx] = clamp01(0.65 - bare * 0.25 + (wear - 0.5) * 0.12);
          const p = idx * 4;
          albedo[p] = Math.round(clamp01(mix(0.24, 0.42, bare)) * 255);
          albedo[p + 1] = Math.round(clamp01(mix(0.28, 0.44, bare)) * 255);
          albedo[p + 2] = Math.round(clamp01(mix(0.19, 0.45, bare)) * 255);
          albedo[p + 3] = 255;
          const rv = Math.round(clamp01(mix(0.66, 0.28, bare)) * 255);
          const mv = Math.round(clamp01(mix(0.10, 0.88, bare)) * 255);
          rough[p] = rough[p + 1] = rough[p + 2] = rv; rough[p + 3] = 255;
          metal[p] = metal[p + 1] = metal[p + 2] = mv; metal[p + 3] = 255;
          ao[p] = ao[p + 1] = ao[p + 2] = 240; ao[p + 3] = 255;
        }
      }
      return { albedo, height, rough, metal, ao, normalStrength: 2.2 };
    },

    foliage(size, seed) {
      const n = size * size;
      const albedo = new Uint8Array(n * 4), rough = new Uint8Array(n * 4), metal = new Uint8Array(n * 4), ao = new Uint8Array(n * 4);
      const height = new Float32Array(n);
      for (let y = 0; y < size; y++) {
        const v = y / size;
        for (let x = 0; x < size; x++) {
          const u = x / size, idx = y * size + x;
          const vein = fbm2D(u * 2, v * 4, 16, 3, seed + 173);
          const dx = (u - 0.5) * 2, dy = (v - 0.5) * 2;
          const leafMask = clamp01(1.15 - Math.hypot(dx * 1.1, dy * 0.9) + (vein - 0.5) * 0.35);
          height[idx] = vein;
          const p = idx * 4;
          albedo[p] = Math.round(clamp01(0.16 + vein * 0.14) * 255);
          albedo[p + 1] = Math.round(clamp01(0.28 + vein * 0.18) * 255);
          albedo[p + 2] = Math.round(clamp01(0.11 + vein * 0.08) * 255);
          albedo[p + 3] = leafMask > 0.35 ? 255 : 0;
          rough[p] = rough[p + 1] = rough[p + 2] = 175; rough[p + 3] = 255;
          metal[p] = metal[p + 1] = metal[p + 2] = 0; metal[p + 3] = 255;
          ao[p] = ao[p + 1] = ao[p + 2] = Math.round((0.6 + vein * 0.4) * 255); ao[p + 3] = 255;
        }
      }
      return { albedo, height, rough, metal, ao, normalStrength: 2.0 };
    },
  };

  const PRESET_DEFS = {
    concrete: { gen: 'concrete', seed: 101, repeat: 1, roughness: 0.91, metalness: 0.0,  envMapIntensity: 0.38, normalScale: 0.42, wettable: true },
    wall:     { gen: 'concrete', seed: 101, repeat: 1, roughness: 0.92, metalness: 0.0,  envMapIntensity: 0.36, normalScale: 0.40, wettable: true },
    brick:    { gen: 'brick',    seed: 202, repeat: 1, roughness: 0.93, metalness: 0.0,  envMapIntensity: 0.34, normalScale: 0.55, wettable: true },
    red:      { gen: 'brick',    seed: 202, repeat: 1, roughness: 0.93, metalness: 0.0,  envMapIntensity: 0.34, normalScale: 0.55, wettable: true },
    grit:     { gen: 'grit',     seed: 303, repeat: 1, roughness: 0.94, metalness: 0.0,  envMapIntensity: 0.36, normalScale: 0.45, wettable: true },
    rust:     { gen: 'rust',     seed: 404, repeat: 1, roughness: 0.80, metalness: 0.34, envMapIntensity: 0.68, normalScale: 0.55, wettable: true },
    steel:    { gen: 'rust',     seed: 405, repeat: 1, roughness: 0.54, metalness: 0.82, envMapIntensity: 1.05, normalScale: 0.55, wettable: true },
    gunmetal: { gen: 'gunmetal', seed: 505, repeat: 1, roughness: 0.36, metalness: 0.90, envMapIntensity: 1.20, normalScale: 0.50, wettable: false },
    wood:     { gen: 'wood',     seed: 606, repeat: 1, roughness: 0.88, metalness: 0.0,  envMapIntensity: 0.35, normalScale: 0.48, wettable: true },
    dry:      { gen: 'concrete', seed: 607, repeat: 1, roughness: 0.92, metalness: 0.02, envMapIntensity: 0.32, normalScale: 0.35, wettable: false },
    sandbag:  { gen: 'sandbag',  seed: 707, repeat: 2, roughness: 0.96, metalness: 0.0,  envMapIntensity: 0.28, normalScale: 0.55, wettable: true },
    asphalt:  { gen: 'asphalt',  seed: 808, repeat: 1, roughness: 0.72, metalness: 0.02, envMapIntensity: 0.85, normalScale: 0.45, wettable: true },
    mud:      { gen: 'mud',      seed: 909, repeat: 1, roughness: 0.80, metalness: 0.0,  envMapIntensity: 0.65, normalScale: 0.55, wettable: true },
    bark:     { gen: 'bark',     seed: 1010, repeat: 1, roughness: 0.95, metalness: 0.0, envMapIntensity: 0.30, normalScale: 0.65, wettable: true },
    milPaint: { gen: 'milPaint', seed: 1111, repeat: 1, roughness: 0.74, metalness: 0.28, envMapIntensity: 0.65, normalScale: 0.45, wettable: true },
    foliage:  { gen: 'foliage',  seed: 1212, repeat: 1, roughness: 0.80, metalness: 0.0, envMapIntensity: 0.45, normalScale: 0.40, wettable: true, alphaTest: 0.4, doubleSide: true },
    glass:    { gen: null, color: 0x9ec0d0, roughness: 0.12, metalness: 0.15, opacity: 0.34, transparent: true, envMapIntensity: 1.4, wettable: true },
    shine:    { gen: null, color: 0xffe0a8, emissive: 0xffc870, emissiveIntensity: 2.2, roughness: 0.2, metalness: 0.0, wettable: false },
    ruin:     { gen: 'concrete', seed: 1313, repeat: 1, roughness: 0.90, metalness: 0.0,  envMapIntensity: 0.32, normalScale: 0.28, wettable: true, useExternalFacade: true },
  };

  const textureCache = new Map();
  const materialCache = new Map();
  let currentWetness = 0.75;

  function getTextureSet(genName, seed, size) {
    const key = genName + '_' + seed + '_' + size;
    if (textureCache.has(key)) return textureCache.get(key);
    const fn = GENERATORS[genName];
    if (!fn) return null;
    const raw = fn(size, seed);
    const normalRGBA = heightToNormalRGBA(raw.height, size, raw.normalStrength);
    const set = {
      size,
      map: makeDataTexture(raw.albedo, size, true, 1, 1),
      normalMap: makeDataTexture(normalRGBA, size, false, 1, 1),
      roughnessMap: makeDataTexture(raw.rough, size, false, 1, 1),
      metalnessMap: makeDataTexture(raw.metal, size, false, 1, 1),
      aoMap: makeDataTexture(raw.ao, size, false, 1, 1),
    };
    textureCache.set(key, set);
    return set;
  }

  function getMaterial(name, opts) {
    const o = opts || {};
    const low = !!(o.low || (global.prefs && global.prefs.low));
    const size = o.texSize || (low ? 128 : 256);
    const dim = o.dim !== undefined ? o.dim : 1;
    const vCol = o.vertexColors !== undefined ? o.vertexColors : true;
    const key = name + '_' + size + '_' + dim.toFixed(2) + '_' + (vCol ? 1 : 0);
    if (materialCache.has(key)) return materialCache.get(key);

    const def = PRESET_DEFS[name] || PRESET_DEFS.concrete;
    const set = def.gen ? getTextureSet(def.gen, def.seed, size) : null;

    if (!T) {
      const stub = { name, key, def, set, roughness: def.roughness, metalness: def.metalness };
      materialCache.set(key, stub);
      return stub;
    }

    const wetScale = def.wettable ? mix(1.0, 0.86, currentWetness) : 1.0;
    const matOpts = {
      color: new T.Color(def.color !== undefined ? def.color : 0xffffff).multiplyScalar(dim),
      vertexColors: vCol && !def.emissive && !def.transparent,
      roughness: clamp01(def.roughness * wetScale),
      metalness: def.metalness,
      envMapIntensity: (def.envMapIntensity || 0.5) * (def.wettable ? mix(1.0, 1.15, currentWetness) : 1.0),
    };

    if (set) {
      const ns = def.normalScale !== undefined ? def.normalScale : 0.45;
      matOpts.map = (def.useExternalFacade && typeof global.tex === 'function') ? global.tex('facade') : set.map;
      matOpts.normalMap = set.normalMap;
      matOpts.normalScale = new T.Vector2(ns, ns);
      if (!def.useExternalFacade) {
        matOpts.roughnessMap = set.roughnessMap;
        if (def.metalness > 0.05) matOpts.metalnessMap = set.metalnessMap;
        matOpts.aoMap = set.aoMap;
        matOpts.aoMapIntensity = 0.45;
      }
    }
    if (def.emissive !== undefined) {
      matOpts.emissive = new T.Color(def.emissive);
      matOpts.emissiveIntensity = def.emissiveIntensity || 1.5;
    }
    if (def.transparent) {
      matOpts.transparent = true;
      matOpts.opacity = def.opacity;
      matOpts.depthWrite = false;
    }
    if (def.alphaTest) matOpts.alphaTest = def.alphaTest;
    if (def.doubleSide) matOpts.side = T.DoubleSide;

    const mat = new T.MeshStandardMaterial(matOpts);
    mat.userData.pbrPreset = name;
    mat.userData.baseRoughness = def.roughness;
    mat.userData.baseEnvIntensity = def.envMapIntensity || 0.8;
    mat.userData.wettable = !!def.wettable;
    materialCache.set(key, mat);
    return mat;
  }

  function setRainWetness(level) {
    currentWetness = clamp01(level);
    const wetScale = mix(1.0, 0.86, currentWetness);
    const envBoost = mix(1.0, 1.15, currentWetness);
    for (const mat of materialCache.values()) {
      if (mat && mat.userData && mat.userData.wettable) {
        mat.roughness = clamp01(mat.userData.baseRoughness * wetScale);
        mat.envMapIntensity = mat.userData.baseEnvIntensity * envBoost;
      }
    }
  }

  function applyEnvMap(envMap) {
    for (const mat of materialCache.values()) {
      if (mat && 'envMap' in mat) {
        mat.envMap = envMap;
        mat.needsUpdate = true;
      }
    }
  }

  function bakeStaticBinsPBR(parent, binsMap, dim) {
    if (!T || !binsMap) return [];
    const created = [];
    const d = dim !== undefined ? dim : 1;
    for (const b of binsMap.values()) {
      if (!b.pos || b.pos.length === 0) continue;
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.Float32BufferAttribute(b.pos, 3));
      geo.setAttribute('uv', new T.Float32BufferAttribute(b.uv, 2));
      geo.setAttribute('uv2', new T.Float32BufferAttribute(b.uv, 2));
      if (b.color && b.color.length) geo.setAttribute('color', new T.Float32BufferAttribute(b.color, 3));
      if (b.norm && b.norm.length === b.pos.length) geo.setAttribute('normal', new T.Float32BufferAttribute(b.norm, 3));
      if (b.idx && b.idx.length) geo.setIndex(b.idx);
      if (!b.norm || b.norm.length !== b.pos.length) geo.computeVertexNormals();
      geo.computeBoundingSphere();

      const mat = getMaterial(b.t, { dim: d, vertexColors: !!(b.color && b.color.length) });
      const mesh = new T.Mesh(geo, mat);
      mesh.castShadow = b.t !== 'shine' && b.t !== 'asphalt' && b.t !== 'road' && b.t !== 'earth' && b.t !== 'mud';
      mesh.receiveShadow = true;
      mesh.userData.pbrBaked = true;
      mesh.userData.surfaceType = b.t;
      if (parent && typeof parent.add === 'function') parent.add(mesh);
      created.push(mesh);
    }
    binsMap.clear();
    return created;
  }

  function disposeAll() {
    for (const set of textureCache.values()) {
      for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap']) {
        if (set[k] && typeof set[k].dispose === 'function') set[k].dispose();
      }
    }
    for (const m of materialCache.values()) {
      if (m && typeof m.dispose === 'function') m.dispose();
    }
    textureCache.clear();
    materialCache.clear();
  }

  global.BlackRainPBR = {
    PRESET_DEFS,
    GENERATORS,
    getTextureSet,
    getMaterial,
    setRainWetness,
    applyEnvMap,
    bakeStaticBinsPBR,
    disposeAll,
    _internal: { makeRng, fbm2D, heightToNormalRGBA },
  };
})(typeof window !== 'undefined' ? window : globalThis);
