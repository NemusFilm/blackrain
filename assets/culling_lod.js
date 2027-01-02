'use strict';
// BlackRain v0.37 — Occlusion Culling, Frustum Culling, Screen-Space Distance LOD (Bayer 4x4 Dither Cross-Fade)
// and Continuous Off-Screen Simulation Support.
// ZERO graphical downgrade at close range; ZERO gameplay freezing off-screen; ZERO hitbox changes.
(function (global) {
  const T = global.THREE;
  if (!T) return;

  // ── 1. Ordered-Dither (Bayer 4x4) Screen-Door Cross-Fade Shader Hook ───────
  // uLodFade >= 0.999 -> opaque (no discard)
  // 0.0 <= uLodFade < 0.999 -> incoming mesh keeps pixels where bayer < uLodFade
  // -1.0 < uLodFade < 0.0 -> outgoing mesh keeps complementary pixels where bayer >= -uLodFade
  const _ditherBaseCache = new WeakMap();
  const _ditherFragChunk = [
    'if (uLodFade < 0.999) {',
    '  vec2 _bf = floor(mod(gl_FragCoord.xy, 4.0));',
    '  vec2 _b1 = floor(_bf * 0.5);',
    '  vec2 _b0 = _bf - _b1 * 2.0;',
    '  float _bt = (((_b0.x + _b0.y) - 2.0 * _b0.x * _b0.y) * 8.0 + _b0.y * 4.0 + ((_b1.x + _b1.y) - 2.0 * _b1.x * _b1.y) * 2.0 + _b1.y + 0.5) * 0.0625;',
    '  if (uLodFade >= 0.0) { if (_bt >= uLodFade) discard; }',
    '  else { if (_bt < (-uLodFade)) discard; }',
    '}',
  ].join('\n');

  function makeDitherMaterial(baseMat) {
    if (!baseMat) return baseMat;
    if (Array.isArray(baseMat)) return baseMat.map(makeDitherMaterial);
    const mat = baseMat.clone();
    const fadeU = { value: 1.0 };
    mat.userData = Object.assign({}, baseMat.userData || {}, { _lodFadeU: fadeU, _hasLodDither: true });
    const prevOBC = baseMat.onBeforeCompile;
    const prevKey = typeof baseMat.customProgramCacheKey === 'function' ? baseMat.customProgramCacheKey() : '';
    mat.customProgramCacheKey = () => (prevKey ? prevKey + '|brLodDither1' : 'brLodDither1');
    mat.onBeforeCompile = function (shader, renderer) {
      if (typeof prevOBC === 'function') prevOBC.call(this, shader, renderer);
      shader.uniforms.uLodFade = fadeU;
      if (shader.fragmentShader.indexOf('uniform float uLodFade;') === -1) {
        shader.fragmentShader = 'uniform float uLodFade;\n' + shader.fragmentShader;
      }
      if (shader.fragmentShader.indexOf('_bt >= uLodFade') === -1) {
        if (shader.fragmentShader.indexOf('#include <clipping_planes_fragment>') !== -1) {
          shader.fragmentShader = shader.fragmentShader.replace(
            '#include <clipping_planes_fragment>',
            '#include <clipping_planes_fragment>\n' + _ditherFragChunk
          );
        } else {
          shader.fragmentShader = shader.fragmentShader.replace(
            'void main() {',
            'void main() {\n' + _ditherFragChunk
          );
        }
      }
    };
    mat.needsUpdate = true;
    return mat;
  }

  function setMaterialFade(mat, val) {
    if (!mat) return;
    if (Array.isArray(mat)) {
      for (let i = 0; i < mat.length; i++) setMaterialFade(mat[i], val);
      return;
    }
    if (mat.userData && mat.userData._lodFadeU) {
      mat.userData._lodFadeU.value = val;
    }
  }

  // ── 2. Fast Deterministic Vertex-Clustering Geometry Simplifier ────────────
  // Works on both static and SkinnedMesh BufferGeometry (preserves position, normal, uv, color, skinIndex, skinWeight).
  const _simpCache1 = new WeakMap();
  const _simpCache2 = new WeakMap();

  function simplifyGeometry(geo, ratio, levelKey) {
    if (!geo || !geo.attributes || !geo.attributes.position) return null;
    const cache = levelKey === 2 ? _simpCache2 : _simpCache1;
    if (cache.has(geo)) return cache.get(geo);

    const posAttr = geo.attributes.position;
    const vCount = posAttr.count;
    const idxAttr = geo.index;
    const triCount = Math.floor((idxAttr ? idxAttr.count : vCount) / 3);
    if (triCount < 36) { cache.set(geo, null); return null; }

    if (!geo.boundingBox) geo.computeBoundingBox();
    const bb = geo.boundingBox;
    const sx = Math.max(0.001, bb.max.x - bb.min.x);
    const sy = Math.max(0.001, bb.max.y - bb.min.y);
    const sz = Math.max(0.001, bb.max.z - bb.min.z);
    const diag = Math.sqrt(sx * sx + sy * sy + sz * sz);
    if (!isFinite(diag) || diag < 0.001) { cache.set(geo, null); return null; }

    // Calibrate cell size from surface density: larger cell = fewer triangles
    const targetTris = Math.max(12, Math.floor(triCount * ratio));
    const baseRes = Math.max(4, Math.min(96, Math.round(Math.sqrt(targetTris * 0.85))));
    let cellSize = diag / baseRes;

    const normAttr = geo.attributes.normal || null;
    const uvAttr = geo.attributes.uv || null;
    const colAttr = geo.attributes.color || null;
    const skinIdxAttr = geo.attributes.skinIndex || null;
    const skinWtAttr = geo.attributes.skinWeight || null;

    // v0.42-hotfix3: multi-material meshes (e.g. soldier suit, 8 material groups) are only drawn
    // per geometry group. Simplified copies used to drop groups, so LOD1/LOD2 bodies were never
    // rendered (invisible NPC with only the weapon visible). Map every source triangle to its group.
    const srcGroups = (geo.groups && geo.groups.length) ? geo.groups : null;
    let triMat = null;
    if (srcGroups) {
      triMat = new Int16Array(triCount);
      for (let gi = 0; gi < srcGroups.length; gi++) {
        const g = srcGroups[gi];
        const gs = Math.max(0, Math.floor(g.start / 3));
        const ge = (g.count === Infinity || g.count == null) ? triCount : Math.min(triCount, Math.floor((g.start + g.count) / 3));
        for (let t = gs; t < ge; t++) triMat[t] = g.materialIndex || 0;
      }
    }

    function runCluster(cSize) {
      const inv = 1.0 / Math.max(1e-5, cSize);
      const bx0 = bb.min.x, by0 = bb.min.y, bz0 = bb.min.z;
      const cellMap = new Map();
      const vToCell = new Int32Array(vCount);
      const sumX = [], sumY = [], sumZ = [];
      const sumNx = [], sumNy = [], sumNz = [];
      const repVert = [];
      const counts = [];
      let nextCell = 0;

      for (let i = 0; i < vCount; i++) {
        const px = posAttr.getX(i), py = posAttr.getY(i), pz = posAttr.getZ(i);
        const ix = Math.floor((px - bx0) * inv);
        const iy = Math.floor((py - by0) * inv);
        const iz = Math.floor((pz - bz0) * inv);
        // Pack 3 signed 16-bit-ish coords into string or safe 53-bit integer key
        const key = (ix + 4096) + (iy + 4096) * 8192 + (iz + 4096) * 67108864;
        let cid = cellMap.get(key);
        if (cid === undefined) {
          cid = nextCell++;
          cellMap.set(key, cid);
          sumX.push(px); sumY.push(py); sumZ.push(pz);
          if (normAttr) {
            sumNx.push(normAttr.getX(i)); sumNy.push(normAttr.getY(i)); sumNz.push(normAttr.getZ(i));
          }
          repVert.push(i);
          counts.push(1);
        } else {
          sumX[cid] += px; sumY[cid] += py; sumZ[cid] += pz;
          if (normAttr) {
            sumNx[cid] += normAttr.getX(i); sumNy[cid] += normAttr.getY(i); sumNz[cid] += normAttr.getZ(i);
          }
          counts[cid]++;
        }
        vToCell[i] = cid;
      }

      const outIdx = [];
      const outMat = srcGroups ? [] : null; // v0.42-hotfix3: keep each surviving triangle's material group
      const seenTri = new Set();
      for (let t = 0; t < triCount; t++) {
        const t3 = t * 3;
        const a = vToCell[idxAttr ? idxAttr.getX(t3) : t3];
        const b = vToCell[idxAttr ? idxAttr.getX(t3 + 1) : t3 + 1];
        const c = vToCell[idxAttr ? idxAttr.getX(t3 + 2) : t3 + 2];
        if (a === b || b === c || c === a) continue;
        // Deduplicate identical triangles (preserving winding order)
        let k0 = a, k1 = b, k2 = c;
        if (k1 < k0 && k1 < k2) { k0 = b; k1 = c; k2 = a; }
        else if (k2 < k0 && k2 < k1) { k0 = c; k1 = a; k2 = b; }
        const tk = k0 * 1048576 + k1 * 1024 + k2;
        if (seenTri.has(tk)) continue;
        seenTri.add(tk);
        outIdx.push(a, b, c);
        if (outMat) outMat.push(triMat[t]);
      }
      return { nextCell, sumX, sumY, sumZ, sumNx, sumNy, sumNz, repVert, counts, outIdx, outMat };
    }

    let res = runCluster(cellSize);
    let outTris = res.outIdx.length / 3;
    // One fast adaptive refinement step if triangle count is far from target
    if (outTris > targetTris * 1.45 && outTris > 24) {
      const scale = Math.sqrt(outTris / targetTris);
      const res2 = runCluster(cellSize * Math.min(3.0, Math.max(1.25, scale)));
      if (res2.outIdx.length >= 36) { res = res2; outTris = res.outIdx.length / 3; }
    } else if (outTris < targetTris * 0.45 && triCount > 60) {
      const res2 = runCluster(cellSize * 0.58);
      if (res2.outIdx.length > res.outIdx.length && res2.outIdx.length < triCount * 3 * 0.85) {
        res = res2; outTris = res.outIdx.length / 3;
      }
    }

    // Must actually save meaningful triangles
    if (outTris < 8 || outTris >= triCount * 0.82) {
      cache.set(geo, null);
      return null;
    }

    const nV = res.nextCell;
    const newPos = new Float32Array(nV * 3);
    const newNorm = normAttr ? new Float32Array(nV * 3) : null;
    const newUv = uvAttr ? new Float32Array(nV * 2) : null;
    const newCol = colAttr ? new Float32Array(nV * colAttr.itemSize) : null;
    const newSkinIdx = skinIdxAttr ? new Uint16Array(nV * 4) : null;
    const newSkinWt = skinWtAttr ? new Float32Array(nV * 4) : null;

    for (let i = 0; i < nV; i++) {
      const invC = 1.0 / res.counts[i];
      const i3 = i * 3;
      newPos[i3] = res.sumX[i] * invC;
      newPos[i3 + 1] = res.sumY[i] * invC;
      newPos[i3 + 2] = res.sumZ[i] * invC;
      if (newNorm) {
        let nx = res.sumNx[i], ny = res.sumNy[i], nz = res.sumNz[i];
        const nl = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
        newNorm[i3] = nx / nl; newNorm[i3 + 1] = ny / nl; newNorm[i3 + 2] = nz / nl;
      }
      const rv = res.repVert[i];
      if (newUv) {
        newUv[i * 2] = uvAttr.getX(rv);
        newUv[i * 2 + 1] = uvAttr.getY(rv);
      }
      if (newCol) {
        const isz = colAttr.itemSize;
        for (let k = 0; k < isz; k++) newCol[i * isz + k] = colAttr.array[rv * isz + k];
      }
      if (newSkinIdx) {
        const i4 = i * 4;
        newSkinIdx[i4] = skinIdxAttr.getX(rv);
        newSkinIdx[i4 + 1] = skinIdxAttr.getY(rv);
        newSkinIdx[i4 + 2] = skinIdxAttr.getZ(rv);
        newSkinIdx[i4 + 3] = skinIdxAttr.getW(rv);
      }
      if (newSkinWt) {
        const i4 = i * 4;
        newSkinWt[i4] = skinWtAttr.getX(rv);
        newSkinWt[i4 + 1] = skinWtAttr.getY(rv);
        newSkinWt[i4 + 2] = skinWtAttr.getZ(rv);
        newSkinWt[i4 + 3] = skinWtAttr.getW(rv);
      }
    }

    const out = new T.BufferGeometry();
    out.setAttribute('position', new T.BufferAttribute(newPos, 3));
    if (newNorm) out.setAttribute('normal', new T.BufferAttribute(newNorm, 3));
    if (newUv) out.setAttribute('uv', new T.BufferAttribute(newUv, 2));
    if (newCol) out.setAttribute('color', new T.BufferAttribute(newCol, colAttr.itemSize));
    if (newSkinIdx) out.setAttribute('skinIndex', new T.Uint16BufferAttribute(newSkinIdx, 4));
    if (newSkinWt) out.setAttribute('skinWeight', new T.Float32BufferAttribute(newSkinWt, 4));
    if (srcGroups && res.outMat && res.outMat.length * 3 === res.outIdx.length) {
      // Re-order simplified triangles by material and rebuild contiguous groups.
      const triN = res.outMat.length;
      const order = [];
      for (let t = 0; t < triN; t++) order.push(t);
      order.sort((x, y) => (res.outMat[x] - res.outMat[y]) || (x - y));
      const sorted = new Array(triN * 3);
      let runStart = 0;
      for (let i = 0; i < triN; i++) {
        const t = order[i];
        sorted[i * 3] = res.outIdx[t * 3];
        sorted[i * 3 + 1] = res.outIdx[t * 3 + 1];
        sorted[i * 3 + 2] = res.outIdx[t * 3 + 2];
        if (i === triN - 1 || res.outMat[order[i + 1]] !== res.outMat[t]) {
          out.addGroup(runStart * 3, (i - runStart + 1) * 3, res.outMat[t]);
          runStart = i + 1;
        }
      }
      res.outIdx = sorted;
    }
    out.setIndex(nV > 65535 ? new T.Uint32BufferAttribute(res.outIdx, 1) : new T.Uint16BufferAttribute(res.outIdx, 1));
    if (!newNorm) out.computeVertexNormals();
    out.computeBoundingBox();
    out.computeBoundingSphere();
    // v0.42-hotfix3: remember which source vertex each simplified vertex represents, so dynamic
    // surface attributes (blood runoff, scars, mud, bandages) can be copied onto LOD1/LOD2.
    out.userData._lodRep = Int32Array.from(res.repVert);
    out.userData._lodSrcCount = vCount;

    cache.set(geo, out);
    return out;
  }

  // ── v0.42-hotfix3: copy dynamic surface attributes from the LOD0 geometry to a simplified LOD copy ──
  const _LOD_SURFACE_ATTRS = ['runoff', 'scar', 'clay', 'bandage', 'bandageSoak'];
  function syncLodSurfaceAttrs(srcGeo, dstMesh) {
    if (!srcGeo || !dstMesh || !dstMesh.geometry) return;
    const dst = dstMesh.geometry;
    const rep = dst.userData && dst.userData._lodRep;
    if (!rep) return;
    const srcCount = srcGeo.attributes.position ? srcGeo.attributes.position.count : 0;
    if (dst.userData._lodSrcCount != null && dst.userData._lodSrcCount !== srcCount) return;
    let st = dstMesh.userData._lodSurfState;
    if (!st) st = dstMesh.userData._lodSurfState = {};
    const nD = rep.length;
    for (let k = 0; k < _LOD_SURFACE_ATTRS.length; k++) {
      const nm = _LOD_SURFACE_ATTRS[k];
      const sa = srcGeo.attributes[nm];
      if (!sa || sa.count !== srcCount) continue;
      let da = dst.attributes[nm];
      const isz = sa.itemSize;
      let rec = st[nm];
      if (!da || da.count !== nD || da.itemSize !== isz || da.array.constructor !== sa.array.constructor) {
        const arr = new sa.array.constructor(nD * isz);
        da = new T.BufferAttribute(arr, isz, !!sa.normalized);
        da.setUsage(T.DynamicDrawUsage);
        dst.setAttribute(nm, da);
        rec = st[nm] = { src: null, ver: -1, n: -1 };
      }
      if (!rec) rec = st[nm] = { src: null, ver: -1, n: -1 };
      if (rec.src === sa && rec.ver === sa.version && rec.n === nD) continue;
      const sArr = sa.array, dArr = da.array;
      if (isz === 1) {
        for (let i = 0; i < nD; i++) { const r = rep[i]; dArr[i] = r < srcCount ? sArr[r] : 0; }
      } else {
        for (let i = 0; i < nD; i++) {
          const r = rep[i];
          for (let c = 0; c < isz; c++) dArr[i * isz + c] = r < srcCount ? sArr[r * isz + c] : 0;
        }
      }
      da.needsUpdate = true;
      rec.src = sa; rec.ver = sa.version; rec.n = nD;
    }
  }

  // ── 3. World Occlusion Culling (Zone PVS + Conservative Screen-Space Box Occluders) ──
  const _frustum = new T.Frustum();
  const _projScreenMat = new T.Matrix4();
  const _viewMat = new T.Matrix4();
  const _projMat = new T.Matrix4();
  const _occluders = []; // { minX, minY, minZ, maxX, maxY, maxZ, cx, cy, cz, area }
  const _activeOccRects = []; // { minX, maxX, minY, maxY, maxZ } in NDC
  const _MAX_ACTIVE_OCC = 10;

  // Scratch vectors for near-plane clipping & NDC projection (zero per-frame allocations)
  const _vCam = new T.Vector3();
  const _vFwd = new T.Vector3();
  const _vTmp = new T.Vector3();
  const _polyIn = [new T.Vector3(), new T.Vector3(), new T.Vector3(), new T.Vector3()];
  const _polyOut = [];
  for (let i = 0; i < 8; i++) _polyOut.push(new T.Vector3());

  function clearAll() {
    _occluders.length = 0;
    _activeOccRects.length = 0;
    _lodEntries.length = 0;
    _cullEntries.length = 0;
    _zoneGroups.clear();
    // v0.42-hotfix3: keep character LOD records. Ethan (and any persistent model) survives a mission
    // switch and keeps its _lodReg flag, so dropping the records left it without distance LOD forever
    // (and re-registering would duplicate the LOD clones). Records are keyed weakly by model.
    // _actorLodMap = new WeakMap();
    _lastLabRoom = null;
  }

  function addOccluderBox(minX, minY, minZ, maxX, maxY, maxZ) {
    const w = maxX - minX, h = maxY - minY, d = maxZ - minZ;
    if (h < 2.2) return;
    const maxFace = Math.max(w * h, d * h);
    if (maxFace < 5.0) return;
    _occluders.push({
      minX, minY, minZ, maxX, maxY, maxZ,
      cx: (minX + maxX) * 0.5,
      cy: (minY + maxY) * 0.5,
      cz: (minZ + maxZ) * 0.5,
      area: maxFace,
      score: 0,
    });
  }

  // Build occluders from current mission's solid walls (solids[0] already has exact window & door cutouts!)
  function rebuildOccludersFromSolids() {
    _occluders.length = 0;
    const s0 = (typeof solids !== 'undefined' && Array.isArray(solids[0])) ? solids[0] : null;
    if (s0) {
      for (let i = 0; i < s0.length; i++) {
        const s = s0[i];
        if (!s || s.kind !== 'wall') continue;
        const minX = s.l != null ? s.l : (s.x - (s.w || 0) * 0.5);
        const maxX = s.r != null ? s.r : (s.x + (s.w || 0) * 0.5);
        const minZ = s.n != null ? s.n : (s.z - (s.d || 0) * 0.5);
        const maxZ = s.s != null ? s.s : (s.z + (s.d || 0) * 0.5);
        const w = maxX - minX, d = maxZ - minZ;
        const y0 = s.base != null ? s.base : (s.bot != null ? s.bot : 0);
        const y1 = s.top != null ? s.top : 3.5;
        const h = y1 - y0;
        if (h < 2.2) continue;
        if (Math.max(w, d) < 2.0) continue;
        if (Math.min(w, d) < 0.10) continue;
        addOccluderBox(minX, y0, minZ, maxX, y1, maxZ);
      }
    }
    return _occluders.length;
  }

  // Clip a 4-vertex view-space quad against z <= -nearZ, then project to NDC bounding rect
  function _projectViewQuadToNdcRect(v0, v1, v2, v3, nearZ, projM, outRect) {
    _polyIn[0].copy(v0); _polyIn[1].copy(v1); _polyIn[2].copy(v2); _polyIn[3].copy(v3);
    let inLen = 4;
    let outLen = 0;
    const zClip = -(nearZ + 0.04);

    for (let i = 0; i < inLen; i++) {
      const cur = _polyIn[i];
      const nxt = _polyIn[(i + 1) % inLen];
      const curIn = cur.z <= zClip;
      const nxtIn = nxt.z <= zClip;
      if (curIn) {
        _polyOut[outLen++].copy(cur);
        if (!nxtIn) {
          const t = (zClip - cur.z) / (nxt.z - cur.z);
          _polyOut[outLen++].set(cur.x + (nxt.x - cur.x) * t, cur.y + (nxt.y - cur.y) * t, zClip);
        }
      } else if (nxtIn) {
        const t = (zClip - cur.z) / (nxt.z - cur.z);
        _polyOut[outLen++].set(cur.x + (nxt.x - cur.x) * t, cur.y + (nxt.y - cur.y) * t, zClip);
      }
    }
    if (outLen < 3) return false;

    let minX = 2, maxX = -2, minY = 2, maxY = -2, maxZ = -2;
    for (let i = 0; i < outLen; i++) {
      _vTmp.copy(_polyOut[i]).applyMatrix4(projM);
      if (_vTmp.x < minX) minX = _vTmp.x;
      if (_vTmp.x > maxX) maxX = _vTmp.x;
      if (_vTmp.y < minY) minY = _vTmp.y;
      if (_vTmp.y > maxY) maxY = _vTmp.y;
      if (_vTmp.z > maxZ) maxZ = _vTmp.z;
    }
    // Conservative inset by 0.015 NDC so silhouette edges never pop
    const INSET = 0.006;
    minX = Math.max(-1, minX + INSET);
    maxX = Math.min(1, maxX - INSET);
    minY = Math.max(-1, minY + INSET);
    maxY = Math.min(1, maxY - INSET);
    if (maxX - minX < 0.08 || maxY - minY < 0.08) return false;
    outRect.minX = minX; outRect.maxX = maxX;
    outRect.minY = minY; outRect.maxY = maxY;
    outRect.maxZ = Math.min(0.9999, maxZ + 0.0002);
    return true;
  }

  const _qV0 = new T.Vector3(), _qV1 = new T.Vector3(), _qV2 = new T.Vector3(), _qV3 = new T.Vector3();
  const _occCandidates = [];

  function _updateActiveOccluders(camera) {
    _activeOccRects.length = 0;
    const nOcc = _occluders.length;
    if (!nOcc) return;

    const cx = _vCam.x, cy = _vCam.y, cz = _vCam.z;
    const fx = _vFwd.x, fy = _vFwd.y, fz = _vFwd.z;
    _occCandidates.length = 0;

    for (let i = 0; i < nOcc; i++) {
      const o = _occluders[i];
      // Skip if camera is inside or almost touching inside the occluder box
      if (cx >= o.minX - 0.08 && cx <= o.maxX + 0.08 &&
          cy >= o.minY - 0.08 && cy <= o.maxY + 0.08 &&
          cz >= o.minZ - 0.08 && cz <= o.maxZ + 0.08) continue;
      const dx = o.cx - cx, dy = o.cy - cy, dz = o.cz - cz;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 > 1600) continue; // > 40m
      const dist = Math.sqrt(d2) || 0.1;
      const dot = (dx * fx + dy * fy + dz * fz) / dist;
      if (dot < -0.25 && dist > 6) continue;
      o.score = o.area / (dist * dist + 1.0);
      _occCandidates.push(o);
    }

    if (!_occCandidates.length) return;
    _occCandidates.sort((a, b) => b.score - a.score);

    const limit = Math.min(_occCandidates.length, 16);
    const nearZ = camera.near || 0.1;

    for (let i = 0; i < limit && _activeOccRects.length < _MAX_ACTIVE_OCC; i++) {
      const o = _occCandidates[i];
      // Pick the primary front-facing vertical face facing the camera
      const faces = [];
      if (cx < o.minX) faces.push([o.minX, o.minY, o.minZ, o.minX, o.maxY, o.minZ, o.minX, o.maxY, o.maxZ, o.minX, o.minY, o.maxZ]);
      else if (cx > o.maxX) faces.push([o.maxX, o.minY, o.maxZ, o.maxX, o.maxY, o.maxZ, o.maxX, o.maxY, o.minZ, o.maxX, o.minY, o.minZ]);
      if (cz < o.minZ) faces.push([o.maxX, o.minY, o.minZ, o.maxX, o.maxY, o.minZ, o.minX, o.maxY, o.minZ, o.minX, o.minY, o.minZ]);
      else if (cz > o.maxZ) faces.push([o.minX, o.minY, o.maxZ, o.minX, o.maxY, o.maxZ, o.maxX, o.maxY, o.maxZ, o.maxX, o.minY, o.maxZ]);

      for (let f = 0; f < faces.length && _activeOccRects.length < _MAX_ACTIVE_OCC; f++) {
        const fc = faces[f];
        _qV0.set(fc[0], fc[1], fc[2]).applyMatrix4(_viewMat);
        _qV1.set(fc[3], fc[4], fc[5]).applyMatrix4(_viewMat);
        _qV2.set(fc[6], fc[7], fc[8]).applyMatrix4(_viewMat);
        _qV3.set(fc[9], fc[10], fc[11]).applyMatrix4(_viewMat);
        const rect = { minX: 0, maxX: 0, minY: 0, maxY: 0, maxZ: 0 };
        if (_projectViewQuadToNdcRect(_qV0, _qV1, _qV2, _qV3, nearZ, _projMat, rect)) {
          _activeOccRects.push(rect);
        }
      }
    }
  }

  // Test if a world-space AABB is 100% hidden behind any active occluder rect
  function isBoxOccluded(box) {
    const nR = _activeOccRects.length;
    if (!nR || !box) return false;
    const mn = box.min, mx = box.max;
    // Project 8 corners; if any corner is behind the camera near plane, conservatively NOT occluded
    let oMinX = 2, oMaxX = -2, oMinY = 2, oMaxY = -2, oMinZ = 2;
    const xs = [mn.x, mx.x], ys = [mn.y, mx.y], zs = [mn.z, mx.z];
    for (let ix = 0; ix < 2; ix++) {
      for (let iy = 0; iy < 2; iy++) {
        for (let iz = 0; iz < 2; iz++) {
          _vTmp.set(xs[ix], ys[iy], zs[iz]).applyMatrix4(_viewMat);
          if (_vTmp.z > -0.15) return false; // crosses near plane
          _vTmp.applyMatrix4(_projMat);
          if (_vTmp.x < oMinX) oMinX = _vTmp.x;
          if (_vTmp.x > oMaxX) oMaxX = _vTmp.x;
          if (_vTmp.y < oMinY) oMinY = _vTmp.y;
          if (_vTmp.y > oMaxY) oMaxY = _vTmp.y;
          if (_vTmp.z < oMinZ) oMinZ = _vTmp.z;
        }
      }
    }
    for (let i = 0; i < nR; i++) {
      const r = _activeOccRects[i];
      if (oMinZ > r.maxZ && oMinX >= r.minX && oMaxX <= r.maxX && oMinY >= r.minY && oMaxY <= r.maxY) {
        return true;
      }
    }
    return false;
  }

  // Test if a point+radius (e.g. actor) is 100% hidden behind an occluder
  const _tmpActorBox = new T.Box3();
  function isSphereOccluded(cx, cy, cz, r) {
    if (!_activeOccRects.length) return false;
    _tmpActorBox.min.set(cx - r, cy - r, cz - r);
    _tmpActorBox.max.set(cx + r, cy + r, cz + r);
    return isBoxOccluded(_tmpActorBox);
  }

  // ── 4. Test Lab Exact Room PVS ─────────────────────────────────────────────
  const _zoneGroups = new Map(); // zoneId -> [Object3D, ...]
  let _lastLabRoom = null;

  function registerZoneObject(zoneId, obj) {
    if (!zoneId || !obj) return;
    let list = _zoneGroups.get(zoneId);
    if (!list) { list = []; _zoneGroups.set(zoneId, list); }
    list.push(obj);
  }

  // Test Lab room bounds: hub x[-7..7], room1..3 x[-29..-7], room4..6 x[7..29]
  const _LAB_ZONES = [
    { id: 'room1', x0: -29.5, x1: -7.0, z0: -27.5, z1: -9.0, doorX: -7, doorZ: -18, side: -1 },
    { id: 'room2', x0: -29.5, x1: -7.0, z0: -9.0,  z1:  9.0, doorX: -7, doorZ:   0, side: -1 },
    { id: 'room3', x0: -29.5, x1: -7.0, z0:  9.0,  z1: 27.5, doorX: -7, doorZ:  18, side: -1 },
    { id: 'room4', x0:   7.0, x1: 29.5, z0: -27.5, z1: -9.0, doorX:  7, doorZ: -18, side:  1 },
    { id: 'room5', x0:   7.0, x1: 29.5, z0: -9.0,  z1:  9.0, doorX:  7, doorZ:   0, side:  1 },
    { id: 'room6', x0:   7.0, x1: 29.5, z0:  9.0,  z1: 27.5, doorX:  7, doorZ:  18, side:  1 },
  ];

  function classifyLabZone(x, z) {
    for (let i = 0; i < _LAB_ZONES.length; i++) {
      const r = _LAB_ZONES[i];
      if (x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1) return r.id;
    }
    return 'hub';
  }

  function _computeTestLabVisibleZones(cx, cz, fx, fz) {
    const camZone = classifyLabZone(cx, cz);
    _lastLabRoom = camZone;
    const visibleZones = new Set(['hub', camZone]);
    if (camZone === 'hub') {
      for (let i = 0; i < _LAB_ZONES.length; i++) {
        const r = _LAB_ZONES[i];
        const dx = r.doorX - cx, dz = r.doorZ - cz;
        const d = Math.sqrt(dx * dx + dz * dz) || 1;
        if (d < 8.5 || (dx * fx + dz * fz) / d > -0.18) visibleZones.add(r.id);
      }
    } else {
      const cur = _LAB_ZONES.find(r => r.id === camZone);
      if (cur) {
        const dx = cur.doorX - cx, dz = cur.doorZ - cz;
        const d = Math.sqrt(dx * dx + dz * dz) || 1;
        if ((dx * fx + dz * fz) / d > 0.25) {
          const opp = _LAB_ZONES.find(r => r.side === -cur.side && r.doorZ === cur.doorZ);
          if (opp) visibleZones.add(opp.id);
        }
      }
    }
    return visibleZones;
  }

  function _updateTestLabPVS(cx, cz, fx, fz, visibleZones) {
    if (!_zoneGroups.size) return;
    if (!visibleZones) visibleZones = _computeTestLabVisibleZones(cx, cz, fx, fz);
    for (const [zId, list] of _zoneGroups.entries()) {
      const vis = visibleZones.has(zId);
      for (let i = 0; i < list.length; i++) {
        const obj = list[i];
        if (!obj) continue;
        if (obj.visible !== vis) {
          obj.visible = vis;
          obj.matrixWorldAutoUpdate = vis;
          if (vis) obj.updateMatrixWorld(true);
        }
      }
    }
  }

  // ── 5. Distance LOD Manager (Screen-Space Projected Pixels + Bayer Dither + Hysteresis) ──
  // Entry: {
  //   parent, levels: [{ mesh, mat, tris }], box: Box3, sphere: Sphere,
  //   zoneId, shadowCapable, thresh1, thresh2,
  //   curLod: 0, prevLod: 0, blend: 1.0, visible: true, culledBy: 0 (0=vis,1=frustum,2=occ,3=zone)
  // }
  const _lodEntries = [];
  const _cullEntries = []; // standalone non-LOD meshes with accurate boundingBox for frustum+occlusion culling
  let _actorLodMap = new WeakMap(); // model -> { lods: [{orig, l1, l2, ...}], curLod, prevLod, blend }

  const FADE_DURATION = 0.36; // seconds for smooth invisible dither cross-fade

  // Register a static merged batch mesh (auto-generates LOD1 & LOD2 with Bayer dither cross-fade)
  function registerStaticBatchLOD(parent, lod0Mesh, opts) {
    if (!parent || !lod0Mesh || !lod0Mesh.geometry) return null;
    const o = opts || {};
    const geo0 = lod0Mesh.geometry;
    if (!geo0.boundingBox) geo0.computeBoundingBox();
    if (!geo0.boundingSphere) geo0.computeBoundingSphere();

    const triCount = Math.floor((geo0.index ? geo0.index.count : geo0.attributes.position.count) / 3);
    const boxW = geo0.boundingBox.clone();
    const sphW = geo0.boundingSphere.clone();
    const origCastShadow = !!lod0Mesh.castShadow;

    // Only build LOD1/LOD2 if geometry has enough triangles to benefit
    let geo1 = null, geo2 = null;
    if (triCount >= 140) {
      geo1 = simplifyGeometry(geo0, 0.44, 1);
      if (triCount >= 320) geo2 = simplifyGeometry(geo0, 0.19, 2);
    }

    const levels = [];
    if (geo1) {
      const mat0 = makeDitherMaterial(lod0Mesh.material);
      lod0Mesh.material = mat0;
      lod0Mesh.frustumCulled = false; // managed explicitly by BlackRainCullLOD
      levels.push({ mesh: lod0Mesh, mat: mat0, tris: triCount });

      const mat1 = makeDitherMaterial(lod0Mesh.material);
      const m1 = new T.Mesh(geo1, mat1);
      m1.name = (lod0Mesh.name || 'batch') + '_LOD1';
      m1.castShadow = origCastShadow;
      m1.receiveShadow = lod0Mesh.receiveShadow;
      m1.frustumCulled = false;
      m1.visible = false;
      m1.matrixAutoUpdate = false;
      m1.updateMatrix();
      parent.add(m1);
      levels.push({ mesh: m1, mat: mat1, tris: Math.floor((geo1.index ? geo1.index.count : geo1.attributes.position.count) / 3) });

      if (geo2) {
        const mat2 = makeDitherMaterial(lod0Mesh.material);
        const m2 = new T.Mesh(geo2, mat2);
        m2.name = (lod0Mesh.name || 'batch') + '_LOD2';
        m2.castShadow = false;
        m2.receiveShadow = lod0Mesh.receiveShadow;
        m2.frustumCulled = false;
        m2.visible = false;
        m2.matrixAutoUpdate = false;
        m2.updateMatrix();
        parent.add(m2);
        levels.push({ mesh: m2, mat: mat2, tris: Math.floor((geo2.index ? geo2.index.count : geo2.attributes.position.count) / 3) });
      }
    } else {
      lod0Mesh.frustumCulled = false;
      levels.push({ mesh: lod0Mesh, mat: lod0Mesh.material, tris: triCount });
    }

    const entry = {
      parent,
      levels,
      box: boxW,
      sphere: sphW,
      zoneId: o.zoneId || null,
      groupRoot: o.groupRoot || parent,
      shadowCapable: origCastShadow,
      thresh1: o.thresh1 || 150, // projected radius in px for LOD0 -> LOD1
      thresh2: o.thresh2 || 62,  // projected radius in px for LOD1 -> LOD2
      curLod: 0,
      prevLod: 0,
      blend: 1.0,
      visible: true,
      culledBy: 0,
      isStatic: true,
    };
    _lodEntries.push(entry);
    return entry;
  }

  // Register a spatial-sector InstancedMesh (e.g. Norway spruces) with 3-level Instanced LOD + Bayer dither
  function registerInstancedBatchLOD(parent, im0, boxW, sphW, opts) {
    if (!parent || !im0 || !im0.geometry) return null;
    const o = opts || {};
    const geo0 = im0.geometry;
    const triCount = Math.floor((geo0.index ? geo0.index.count : geo0.attributes.position.count) / 3);
    const origCast = !!im0.castShadow;
    let geo1 = null, geo2 = null;
    if (triCount >= 48) {
      geo1 = simplifyGeometry(geo0, 0.42, 1);
      if (triCount >= 120) geo2 = simplifyGeometry(geo0, 0.18, 2);
    }
    const levels = [];
    if (geo1) {
      const mat0 = makeDitherMaterial(im0.material);
      im0.material = mat0;
      im0.frustumCulled = false;
      levels.push({ mesh: im0, mat: mat0, tris: triCount * im0.count });

      const mat1 = makeDitherMaterial(im0.material);
      const im1 = new T.InstancedMesh(geo1, mat1, im0.count);
      im1.instanceMatrix = im0.instanceMatrix;
      im1.castShadow = origCast;
      im1.receiveShadow = im0.receiveShadow;
      im1.frustumCulled = false;
      im1.visible = false;
      im1.matrixAutoUpdate = false;
      im1.matrixWorldAutoUpdate = false;
      im1.updateMatrix();
      parent.add(im1);
      levels.push({ mesh: im1, mat: mat1, tris: Math.floor((geo1.index ? geo1.index.count : geo1.attributes.position.count) / 3) * im0.count });

      if (geo2) {
        const mat2 = makeDitherMaterial(im0.material);
        const im2 = new T.InstancedMesh(geo2, mat2, im0.count);
        im2.instanceMatrix = im0.instanceMatrix;
        im2.castShadow = false;
        im2.receiveShadow = im0.receiveShadow;
        im2.frustumCulled = false;
        im2.visible = false;
        im2.matrixAutoUpdate = false;
        im2.matrixWorldAutoUpdate = false;
        im2.updateMatrix();
        parent.add(im2);
        levels.push({ mesh: im2, mat: mat2, tris: Math.floor((geo2.index ? geo2.index.count : geo2.attributes.position.count) / 3) * im0.count });
      }
    } else {
      im0.frustumCulled = false;
      levels.push({ mesh: im0, mat: im0.material, tris: triCount * im0.count });
    }
    const entry = {
      parent,
      levels,
      box: boxW.clone(),
      sphere: sphW.clone(),
      zoneId: o.zoneId || null,
      groupRoot: o.groupRoot || parent,
      shadowCapable: origCast,
      thresh1: o.thresh1 || 145,
      thresh2: o.thresh2 || 58,
      curLod: 0,
      prevLod: 0,
      blend: 1.0,
      visible: true,
      culledBy: 0,
      isStatic: true,
    };
    _lodEntries.push(entry);
    return entry;
  }

  // Register a dynamic/hero prop Group (Spitfire, Flak, truck, cabin, vehicles, Norway spruces, etc.)
  // Generates LOD1 & LOD2 meshes inside the same parent transforms; NEVER touches hitboxes!
  function registerHeroGroupLOD(group, opts) {
    if (!group) return null;
    const o = opts || {};
    group.updateMatrixWorld(true);
    const meshes = [];
    group.traverse(ch => {
      if (!ch.isMesh || ch.isSkinnedMesh || ch.isInstancedMesh) return;
      if (ch.userData && (ch.userData._lodClone || ch.userData.isHitboxDebug)) return;
      const g = ch.geometry;
      if (!g || !g.attributes || !g.attributes.position) return;
      const tris = Math.floor((g.index ? g.index.count : g.attributes.position.count) / 3);
      if (tris < 64) return;
      meshes.push(ch);
    });
    if (!meshes.length) return null;

    const lodPairs = [];
    for (let i = 0; i < meshes.length; i++) {
      const m0 = meshes[i];
      const g0 = m0.geometry;
      const g1 = simplifyGeometry(g0, 0.42, 1);
      if (!g1) continue;
      const g2 = simplifyGeometry(g0, 0.18, 2);

      const mat0 = makeDitherMaterial(m0.material);
      m0.material = mat0;
      const mat1 = makeDitherMaterial(m0.material);
      const m1 = new T.Mesh(g1, mat1);
      m1.position.copy(m0.position);
      m1.quaternion.copy(m0.quaternion);
      m1.scale.copy(m0.scale);
      m1.castShadow = m0.castShadow;
      m1.receiveShadow = m0.receiveShadow;
      m1.visible = false;
      m1.userData._lodClone = true;
      if (m0.parent) m0.parent.add(m1);

      let m2 = null, mat2 = null;
      if (g2) {
        mat2 = makeDitherMaterial(m0.material);
        m2 = new T.Mesh(g2, mat2);
        m2.position.copy(m0.position);
        m2.quaternion.copy(m0.quaternion);
        m2.scale.copy(m0.scale);
        m2.castShadow = false;
        m2.receiveShadow = m0.receiveShadow;
        m2.visible = false;
        m2.userData._lodClone = true;
        if (m0.parent) m0.parent.add(m2);
      }
      lodPairs.push({ m0, mat0, m1, mat1, m2, mat2, origCast: m0.castShadow });
    }
    if (!lodPairs.length) return null;

    const boxW = new T.Box3().setFromObject(group);
    const sphW = new T.Sphere();
    boxW.getBoundingSphere(sphW);

    const entry = {
      group,
      lodPairs,
      box: boxW,
      sphere: sphW,
      zoneId: o.zoneId || null,
      groupRoot: o.groupRoot || group,
      thresh1: o.thresh1 || 140,
      thresh2: o.thresh2 || 55,
      curLod: 0,
      prevLod: 0,
      blend: 1.0,
      visible: true,
      culledBy: 0,
      isHeroGroup: true,
    };
    _lodEntries.push(entry);
    return entry;
  }

  // Register Character / NPC SkinnedMesh + Hair LOD (keeps the EXACT same skeleton!)
  function registerActorLOD(model, opts) {
    if (!model || !model.root || _actorLodMap.has(model)) return null;
    const o = opts || {};
    const pairs = [];

    model.root.traverse(ch => {
      if (!ch.isMesh) return;
      if (ch.userData && ch.userData._lodClone) return;
      const g0 = ch.geometry;
      if (!g0 || !g0.attributes || !g0.attributes.position) return;
      const isHair = ch.name === 'ethan_korean_hair';
      const tris = Math.floor((g0.index ? g0.index.count : g0.attributes.position.count) / 3);
      if (tris < (isHair ? 80 : 160)) return;

      const g1 = simplifyGeometry(g0, isHair ? 0.36 : 0.44, 1);
      const g2 = simplifyGeometry(g0, isHair ? 0.14 : 0.20, 2);
      if (!g1 && !g2) return;

      const mat0 = makeDitherMaterial(ch.material);
      ch.material = mat0;
      // Ensure bounding sphere is valid on SkinnedMesh
      if (!g0.boundingSphere) g0.computeBoundingSphere();

      // v0.42-hotfix3: each actor gets its own copy of the cached simplified geometry so that
      // per-character blood/bandage data never leaks between characters sharing a source mesh.
      function ownLodGeometry(geo) {
        if (!geo) return null;
        const c = geo.clone();
        const ud = geo.userData || {};
        c.userData = Object.assign({}, c.userData || {});
        if (ud._lodRep) c.userData._lodRep = ud._lodRep;
        if (ud._lodSrcCount != null) c.userData._lodSrcCount = ud._lodSrcCount;
        return c;
      }

      function makeClone(geo, castSh) {
        if (!geo) return null;
        geo = ownLodGeometry(geo);
        const mat = makeDitherMaterial(ch.material);
        let m;
        if (ch.isSkinnedMesh && ch.skeleton) {
          m = new T.SkinnedMesh(geo, mat);
          m.bind(ch.skeleton, ch.bindMatrix);
          m.frustumCulled = false; // actor root visibility is managed by BlackRainCullLOD
        } else {
          m = new T.Mesh(geo, mat);
          m.frustumCulled = false;
        }
        m.position.copy(ch.position);
        m.quaternion.copy(ch.quaternion);
        m.scale.copy(ch.scale);
        m.castShadow = castSh;
        m.receiveShadow = ch.receiveShadow;
        m.visible = false;
        m.userData._lodClone = true;
        if (ch.parent) ch.parent.add(m);
        return { mesh: m, mat };
      }

      const c1 = makeClone(g1, !isHair && ch.castShadow);
      const c2 = makeClone(g2, false);
      pairs.push({
        m0: ch, mat0,
        m1: c1 ? c1.mesh : null, mat1: c1 ? c1.mat : null,
        m2: c2 ? c2.mesh : null, mat2: c2 ? c2.mat : null,
        origCast: ch.castShadow,
        isHair,
      });
    });

    if (!pairs.length) return null;
    const rec = {
      pairs,
      curLod: 0,
      prevLod: 0,
      blend: 1.0,
      isHero: !!o.isHero,
      thresh1: o.isHero ? 160 : 120,
      thresh2: o.isHero ? 70 : 48,
    };
    _actorLodMap.set(model, rec);
    return rec;
  }

  // Update a visible actor's LOD level based on screen-space projected pixels
  function updateActorLOD(model, distToCam, focal, dt) {
    const rec = _actorLodMap.get(model);
    if (!rec) return 0;
    const radius = 0.92; // human bounding radius
    const projPx = (radius * focal) / Math.max(0.5, distToCam);
    const hasL2 = rec.pairs.some(p => p.m2);

    let want = rec.curLod;
    if (rec.curLod === 0) {
      if (projPx < rec.thresh1 * 0.90) want = 1;
    } else if (rec.curLod === 1) {
      if (projPx > rec.thresh1 * 1.12) want = 0;
      else if (hasL2 && projPx < rec.thresh2 * 0.90) want = 2;
    } else {
      if (projPx > rec.thresh2 * 1.12) want = 1;
      if (projPx > rec.thresh1 * 1.12) want = 0;
    }

    if (want !== rec.curLod) {
      rec.prevLod = rec.curLod;
      rec.curLod = want;
      rec.blend = 0.0;
    }
    if (rec.blend < 1.0) {
      rec.blend = Math.min(1.0, rec.blend + Math.max(0.008, dt || 0.016) / FADE_DURATION);
    }

    const fading = rec.blend < 1.0;
    const lodSurfaceActive = rec.curLod !== 0 || fading;
    for (let i = 0; i < rec.pairs.length; i++) {
      const pr = rec.pairs[i];
      if (lodSurfaceActive && pr.m0 && pr.m0.geometry) {
        if (pr.m1 && pr.m1 !== pr.m0) syncLodSurfaceAttrs(pr.m0.geometry, pr.m1);
        if (pr.m2 && pr.m2 !== pr.m0) syncLodSurfaceAttrs(pr.m0.geometry, pr.m2);
      }
      const meshes = [pr.m0, pr.m1 || pr.m0, pr.m2 || pr.m1 || pr.m0];
      const mats = [pr.mat0, pr.mat1 || pr.mat0, pr.mat2 || pr.mat1 || pr.mat0];
      const curM = meshes[rec.curLod];
      const prvM = meshes[rec.prevLod];

      if (pr.m0 && pr.m0 !== curM && (!fading || pr.m0 !== prvM)) pr.m0.visible = false;
      if (pr.m1 && pr.m1 !== curM && (!fading || pr.m1 !== prvM)) pr.m1.visible = false;
      if (pr.m2 && pr.m2 !== curM && (!fading || pr.m2 !== prvM)) pr.m2.visible = false;

      if (fading && curM !== prvM) {
        prvM.visible = true;
        curM.visible = true;
        setMaterialFade(mats[rec.prevLod], -rec.blend);
        setMaterialFade(mats[rec.curLod], rec.blend);
      } else {
        curM.visible = true;
        setMaterialFade(mats[rec.curLod], 1.0);
      }
      // Shadow caster optimization: use lower LOD or disable beyond 24m
      const shOn = pr.origCast && distToCam < 24 && rec.curLod < 2;
      if (curM) curM.castShadow = shOn;
    }
    return rec.curLod;
  }

  // ── 6. Per-Frame Master Culling + LOD Update ───────────────────────────────
  const _stats = {
    visible: 0,
    culledTotal: 0,
    culledFrustum: 0,
    culledOcclusion: 0,
    culledZone: 0,
    lod0: 0,
    lod1: 0,
    lod2: 0,
    lodFading: 0,
    activeOccluders: 0,
    simFull: 0,
    simReducedVisual: 0,
    focalPx: 600,
  };

  function _isAncestorHidden(obj) {
    let p = obj ? obj.parent : null;
    while (p) {
      if (!p.visible) return true;
      p = p.parent;
    }
    return false;
  }

  function _setEntryVisible(e, vis) {
    if (e.isStatic) {
      if (!vis) {
        for (let k = 0; k < e.levels.length; k++) e.levels[k].mesh.visible = false;
      }
    } else if (e.isHeroGroup) {
      if (!vis) {
        for (let k = 0; k < e.lodPairs.length; k++) {
          const pr = e.lodPairs[k];
          if (pr.m0) pr.m0.visible = false;
          if (pr.m1) pr.m1.visible = false;
          if (pr.m2) pr.m2.visible = false;
        }
      }
    }
    e.visible = vis;
  }

  function update(camera, dt) {
    if (!camera) return _stats;
    camera.updateMatrixWorld();
    _viewMat.copy(camera.matrixWorldInverse);
    _projMat.copy(camera.projectionMatrix);
    _projScreenMat.multiplyMatrices(_projMat, _viewMat);
    _frustum.setFromProjectionMatrix(_projScreenMat);

    _vCam.copy(camera.position);
    camera.getWorldDirection(_vFwd);

    const viewH = (typeof renderer !== 'undefined' && renderer && renderer.domElement)
      ? (renderer.domElement.clientHeight || 720) : 720;
    const fovRad = (camera.fov || 68) * Math.PI / 180;
    const focal = (viewH * 0.5) / Math.max(0.1, Math.tan(fovRad * 0.5));
    _stats.focalPx = Math.round(focal);

    // 1. Test Lab Room PVS
    const _inLab = (typeof isTestLab === 'function' && isTestLab());
    const _labVisZones = _inLab ? _computeTestLabVisibleZones(_vCam.x, _vCam.z, _vFwd.x, _vFwd.z) : null;
    if (_inLab) _updateTestLabPVS(_vCam.x, _vCam.z, _vFwd.x, _vFwd.z, _labVisZones);

    // 2. Active Screen-Space Occluders
    _updateActiveOccluders(camera);

    let vis = 0, cFrust = 0, cOcc = 0, cZone = 0;
    let l0 = 0, l1 = 0, l2 = 0, lFade = 0;
    const dtStep = Math.max(0.008, Math.min(0.08, dt || 0.016));
    const px = (typeof p !== 'undefined' && p) ? p.x : _vCam.x;
    const pz = (typeof p !== 'undefined' && p) ? p.z : _vCam.z;

    // 3. Evaluate every LOD entry (Static Batches + Hero Groups + Forest Clusters)
    for (let i = 0; i < _lodEntries.length; i++) {
      const e = _lodEntries[i];
      if ((_labVisZones && e.zoneId && !_labVisZones.has(e.zoneId)) || _isAncestorHidden(e.groupRoot || e.parent)) {
        _setEntryVisible(e, false);
        cZone++;
        e.culledBy = 3;
        continue;
      }

      // Frustum test
      if (!_frustum.intersectsSphere(e.sphere) || !_frustum.intersectsBox(e.box)) {
        _setEntryVisible(e, false);
        cFrust++;
        e.culledBy = 1;
        continue;
      }

      // Conservative Occlusion test
      if (isBoxOccluded(e.box)) {
        _setEntryVisible(e, false);
        cOcc++;
        e.culledBy = 2;
        continue;
      }

      // Visible -> compute screen-space projected pixel radius for LOD
      vis++;
      e.culledBy = 0;
      const dx = e.sphere.center.x - _vCam.x;
      const dy = e.sphere.center.y - _vCam.y;
      const dz = e.sphere.center.z - _vCam.z;
      const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
      const projPx = (e.sphere.radius * focal) / Math.max(0.5, dist);

      const nLvls = e.isStatic ? e.levels.length : 3;
      let want = e.curLod;
      if (nLvls > 1) {
        if (e.curLod === 0) {
          if (projPx < e.thresh1 * 0.90) want = 1;
        } else if (e.curLod === 1) {
          if (projPx > e.thresh1 * 1.12) want = 0;
          else if (nLvls > 2 && projPx < e.thresh2 * 0.90) want = 2;
        } else {
          if (projPx > e.thresh2 * 1.12) want = 1;
          if (projPx > e.thresh1 * 1.12) want = 0;
        }
      } else {
        want = 0;
      }

      // If entry was previously culled, snap immediately to target LOD without wasting a fade
      if (!e.visible) {
        e.curLod = want;
        e.prevLod = want;
        e.blend = 1.0;
      } else if (want !== e.curLod) {
        e.prevLod = e.curLod;
        e.curLod = want;
        e.blend = 0.0;
      }
      e.visible = true;

      if (e.blend < 1.0) {
        e.blend = Math.min(1.0, e.blend + dtStep / FADE_DURATION);
        lFade++;
      }

      if (e.curLod === 0) l0++;
      else if (e.curLod === 1) l1++;
      else l2++;

      // Shadow caster distance culling
      const pdx = e.sphere.center.x - px, pdz = e.sphere.center.z - pz;
      const inShadowRange = (pdx * pdx + pdz * pdz) < (28 + e.sphere.radius) * (28 + e.sphere.radius);

      const fading = e.blend < 1.0 && e.curLod !== e.prevLod;
      if (e.isStatic) {
        for (let k = 0; k < e.levels.length; k++) {
          const lv = e.levels[k];
          if (fading) {
            if (k === e.prevLod) {
              lv.mesh.visible = true;
              setMaterialFade(lv.mat, -e.blend);
              lv.mesh.castShadow = false;
            } else if (k === e.curLod) {
              lv.mesh.visible = true;
              setMaterialFade(lv.mat, e.blend);
              lv.mesh.castShadow = e.shadowCapable && inShadowRange && k < 2;
            } else {
              lv.mesh.visible = false;
            }
          } else {
            const on = (k === e.curLod);
            lv.mesh.visible = on;
            if (on) {
              setMaterialFade(lv.mat, 1.0);
              lv.mesh.castShadow = e.shadowCapable && inShadowRange && k < 2;
            }
          }
        }
      } else if (e.isHeroGroup) {
        for (let k = 0; k < e.lodPairs.length; k++) {
          const pr = e.lodPairs[k];
          const ms = [pr.m0, pr.m1 || pr.m0, pr.m2 || pr.m1 || pr.m0];
          const mt = [pr.mat0, pr.mat1 || pr.mat0, pr.mat2 || pr.mat1 || pr.mat0];
          const curM = ms[e.curLod];
          const prvM = ms[e.prevLod];
          if (pr.m0 && pr.m0 !== curM && (!fading || pr.m0 !== prvM)) pr.m0.visible = false;
          if (pr.m1 && pr.m1 !== curM && (!fading || pr.m1 !== prvM)) pr.m1.visible = false;
          if (pr.m2 && pr.m2 !== curM && (!fading || pr.m2 !== prvM)) pr.m2.visible = false;
          if (fading && curM !== prvM) {
            prvM.visible = true; curM.visible = true;
            setMaterialFade(mt[e.prevLod], -e.blend);
            setMaterialFade(mt[e.curLod], e.blend);
          } else {
            curM.visible = true;
            setMaterialFade(mt[e.curLod], 1.0);
          }
          curM.castShadow = pr.origCast && inShadowRange && e.curLod < 2;
        }
      }
    }

    _stats.visible = vis;
    _stats.culledFrustum = cFrust;
    _stats.culledOcclusion = cOcc;
    _stats.culledZone = cZone;
    _stats.culledTotal = cFrust + cOcc + cZone;
    _stats.lod0 = l0;
    _stats.lod1 = l1;
    _stats.lod2 = l2;
    _stats.lodFading = lFade;
    _stats.activeOccluders = _activeOccRects.length;
    return _stats;
  }

  // Test if an actor (enemy/clone) is visible on screen (zone + frustum + occlusion)
  const _actSphere = new T.Sphere(new T.Vector3(), 1.35);
  function testActorVisible(a, maxDist) {
    if (!a || !a.model || !a.model.root) return false;
    const dx = a.x - _vCam.x;
    const dy = (a.y + 0.9) - _vCam.y;
    const dz = a.z - _vCam.z;
    const d2 = dx * dx + dy * dy + dz * dz;
    if (d2 > maxDist * maxDist) return false;
    if (d2 < 6.25) return true; // within 2.5m always visible
    _actSphere.center.set(a.x, a.y + 0.9, a.z);
    if (!_frustum.intersectsSphere(_actSphere)) return false;
    // Occlusion test for actors further than 3.5m (slight shrink r=0.55 so peeking enemies/windows are NEVER falsely occluded)
    if (d2 > 12.25 && isSphereOccluded(a.x, a.y + 0.95, a.z, 0.55)) return false;
    return true;
  }

  // Analytical live muzzle world position for off-screen actors (so enemies/clones shoot accurately even while hidden!)
  function getLiveMuzzleWorld(a, gun, outV) {
    const out = outV || new T.Vector3();
    if (a && a.mountedMg && typeof mountedMgMuzzle === 'function') {
      return out.copy(mountedMgMuzzle(a));
    }
    if (a && a.model && a.model.root && a.model.root.visible && gun && gun.userData && gun.userData.muzzle) {
      return gun.userData.muzzle.getWorldPosition(out);
    }
    // Off-screen analytical muzzle from exact live actor state
    const eyeH = a.stance === 2 ? 0.36 : a.stance === 1 ? 0.96 : 1.42;
    const yaw = a.yaw || 0;
    const sx = Math.sin(yaw), cz = -Math.cos(yaw);
    return out.set(a.x + sx * 0.52, (a.y || 0) + eyeH, a.z + cz * 0.52);
  }

  function setSimStats(fullCount, reducedVisualCount) {
    _stats.simFull = fullCount;
    _stats.simReducedVisual = reducedVisualCount;
  }

  function getStats() {
    return Object.assign({}, _stats);
  }

  // Prewarm helper: collect one dummy mesh with dither material so prewarmAllPools compiles the dither shader at load time
  function getPrewarmMeshes() {
    const out = [];
    const seenKeys = new Set();
    for (let i = 0; i < _lodEntries.length; i++) {
      const e = _lodEntries[i];
      const lvls = e.isStatic ? e.levels : (e.lodPairs ? e.lodPairs.map(p => ({ mesh: p.m1 || p.m0, mat: p.mat1 || p.mat0 })) : []);
      for (let k = 0; k < lvls.length; k++) {
        const m = lvls[k].mesh;
        if (!m || !m.material) continue;
        const key = (m.material.type || '') + '|' + (typeof m.material.customProgramCacheKey === 'function' ? m.material.customProgramCacheKey() : '') + '|' + (m.isSkinnedMesh ? 'sk' : 'st');
        if (seenKeys.has(key)) continue;
        seenKeys.add(key);
        const clone = new T.Mesh(new T.BoxGeometry(0.01, 0.01, 0.01), m.material);
        clone.position.set(0, -500, 0);
        out.push(clone);
      }
    }
    return out;
  }

  global.BlackRainCullLOD = {
    makeDitherMaterial,
    setMaterialFade,
    simplifyGeometry,
    clearAll,
    addOccluderBox,
    rebuildOccludersFromSolids,
    registerZoneObject,
    classifyLabZone,
    registerStaticBatchLOD,
    registerInstancedBatchLOD,
    registerHeroGroupLOD,
    registerActorLOD,
    updateActorLOD,
    update,
    testActorVisible,
    isBoxOccluded,
    isSphereOccluded,
    getLiveMuzzleWorld,
    setSimStats,
    getStats,
    getPrewarmMeshes,
  };
})(typeof window !== 'undefined' ? window : globalThis);
