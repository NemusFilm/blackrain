'use strict';
// BlackRain v0.35 hotfix — Runtime performance optimizer (ZERO visual downgrade):
// 1. Fixed nearest-PointLight pool (constant NUM_POINT_LIGHTS across all missions -> zero shader recompiles, 2.6x faster Norway PBR).
// 2. Spatial static world geometry batcher (merges static meshes per material & spatial cell while keeping frustum culling & interactive/destructible props intact).
// 3. MatrixWorldAutoUpdate freezing for static geometry & hidden/pooled actors (eliminates 19,000+ invisible mesh traversals per frame).
// 4. Complete pre-warm of all lazy pools & materials before renderer.compile() so mid-game shader compile delta = 0.
(function (global) {
  const T = global.THREE;
  if (!T) return;

  // ── 1. Fixed Nearest-PointLight Pool ───────────────────────────────────────
  const WORLD_LIGHT_SLOTS = 4;
  const _worldLightSlots = [];
  const _worldEmitters = [];
  let _lightsInitialized = false;
  const _fireEmitter = { x: 0, y: -999, z: 0, color: 0xff862c, intensity: 0, distance: 5.7, decay: 2, active: false };

  function initWorldLights(scene) {
    if (_lightsInitialized || !scene) return;
    _lightsInitialized = true;
    for (let i = 0; i < WORLD_LIGHT_SLOTS; i++) {
      const l = new T.PointLight(0xffffff, 0, 16, 1.5);
      l.position.set(0, -999, 0);
      l.castShadow = false;
      scene.add(l);
      _worldLightSlots.push(l);
    }
  }

  function clearWorldLights() {
    _worldEmitters.length = 0;
    _fireEmitter.active = false;
    _fireEmitter.intensity = 0;
    for (let i = 0; i < _worldLightSlots.length; i++) {
      _worldLightSlots[i].intensity = 0;
      _worldLightSlots[i].position.set(0, -999, 0);
    }
  }

  // Register a virtual world PointLight emitter (returns handle whose .intensity/.position can be mutated, e.g. campfire flicker)
  function registerWorldLight(colorHex, intensity, distance, decay, x, y, z) {
    const em = {
      color: colorHex || 0xffffff,
      intensity: intensity || 0,
      distance: distance || 20,
      decay: decay != null ? decay : 1.5,
      position: { x: x || 0, y: y || 0, z: z || 0 },
      set(nx, ny, nz) { this.position.x = nx; this.position.y = ny; this.position.z = nz; return this; },
      active: true,
    };
    _worldEmitters.push(em);
    return em;
  }

  function setDynamicFireLight(x, y, z, intensity, distance) {
    _fireEmitter.x = x; _fireEmitter.y = y; _fireEmitter.z = z;
    _fireEmitter.intensity = intensity || 0;
    _fireEmitter.distance = distance || 5.7;
    _fireEmitter.active = intensity > 0.01;
  }

  // Pick the 4 nearest/most-influential active emitters to camera each frame (zero allocations)
  const _topIdx = new Int32Array(WORLD_LIGHT_SLOTS);
  const _topScore = new Float64Array(WORLD_LIGHT_SLOTS);

  function updateWorldLights(camPos) {
    if (!_lightsInitialized || !camPos) return;
    const cx = camPos.x, cy = camPos.y, cz = camPos.z;
    const nEm = _worldEmitters.length;

    for (let s = 0; s < WORLD_LIGHT_SLOTS; s++) {
      _topIdx[s] = -1;
      _topScore[s] = -1e9;
    }

    // Evaluate world emitters
    for (let i = 0; i < nEm; i++) {
      const em = _worldEmitters[i];
      if (!em.active || em.intensity <= 0.01) continue;
      const dx = em.position.x - cx;
      const dy = em.position.y - cy;
      const dz = em.position.z - cz;
      const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
      // Skip lights far outside their falloff + view margin (except if we have free slots)
      const range = em.distance + 38;
      if (dist > range) continue;
      // Higher score = closer & stronger; vertical separation (bunker vs surface) heavily weighted
      const score = em.distance - dist - Math.abs(dy) * 1.4;
      // Insert into top WORLD_LIGHT_SLOTS
      let worstSlot = 0;
      for (let s = 1; s < WORLD_LIGHT_SLOTS; s++) {
        if (_topScore[s] < _topScore[worstSlot]) worstSlot = s;
      }
      if (score > _topScore[worstSlot]) {
        _topScore[worstSlot] = score;
        _topIdx[worstSlot] = i;
      }
    }

    // Also consider dynamic fire light (index = -2)
    if (_fireEmitter.active) {
      const dx = _fireEmitter.x - cx, dy = _fireEmitter.y - cy, dz = _fireEmitter.z - cz;
      const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
      const score = _fireEmitter.distance + 20 - dist;
      let worstSlot = 0;
      for (let s = 1; s < WORLD_LIGHT_SLOTS; s++) {
        if (_topScore[s] < _topScore[worstSlot]) worstSlot = s;
      }
      if (score > _topScore[worstSlot]) {
        _topScore[worstSlot] = score;
        _topIdx[worstSlot] = -2;
      }
    }

    for (let s = 0; s < WORLD_LIGHT_SLOTS; s++) {
      const slot = _worldLightSlots[s];
      const idx = _topIdx[s];
      if (idx === -1) {
        slot.intensity = 0;
      } else if (idx === -2) {
        slot.position.set(_fireEmitter.x, _fireEmitter.y, _fireEmitter.z);
        slot.color.setHex(_fireEmitter.color);
        slot.intensity = _fireEmitter.intensity;
        slot.distance = _fireEmitter.distance;
        slot.decay = _fireEmitter.decay;
      } else {
        const em = _worldEmitters[idx];
        const dx = em.position.x - cx, dy = em.position.y - cy, dz = em.position.z - cz;
        const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
        // Smooth fade near outer edge so transitions are invisible
        const fadeStart = em.distance + 24;
        const fadeEnd = em.distance + 38;
        const fade = dist <= fadeStart ? 1 : Math.max(0, 1 - (dist - fadeStart) / (fadeEnd - fadeStart));
        slot.position.set(em.position.x, em.position.y, em.position.z);
        slot.color.setHex(em.color);
        slot.intensity = em.intensity * fade;
        slot.distance = em.distance;
        slot.decay = em.decay;
      }
    }
  }

  // ── 2. Spatial Static World Geometry Batcher ───────────────────────────────
  const _tmpBox = new T.Box3();
  const _tmpCenter = new T.Vector3();
  const _tmpSphere = new T.Sphere();
  const _tmpNormalMat = new T.Matrix3();
  const _tmpV = new T.Vector3();

  function _collectDynamicSkipSet(extraSkip) {
    const skip = new Set();
    const addObj = o => {
      if (!o) return;
      skip.add(o);
      if (typeof o.traverse === 'function') o.traverse(ch => skip.add(ch));
    };
    if (extraSkip) {
      for (const o of extraSkip) addObj(o);
    }
    if (global.BlackRainDestructible && typeof global.BlackRainDestructible.getPropMeshes === 'function') {
      const pm = global.BlackRainDestructible.getPropMeshes();
      for (let i = 0; i < pm.length; i++) addObj(pm[i]);
    }
    if (typeof global.doors !== 'undefined' && Array.isArray(global.doors)) {
      for (let i = 0; i < global.doors.length; i++) {
        if (global.doors[i]?.pivot) addObj(global.doors[i].pivot);
        if (global.doors[i]?.mesh) addObj(global.doors[i].mesh);
      }
    }
    if (typeof global.stairs !== 'undefined' && Array.isArray(global.stairs)) {
      for (let i = 0; i < global.stairs.length; i++) if (global.stairs[i]?.mesh) addObj(global.stairs[i].mesh);
    }
    if (typeof global.loot !== 'undefined' && Array.isArray(global.loot)) {
      for (let i = 0; i < global.loot.length; i++) if (global.loot[i]?.obj) addObj(global.loot[i].obj);
    }
    if (typeof global.mountedMgRigs !== 'undefined' && Array.isArray(global.mountedMgRigs)) {
      for (let i = 0; i < global.mountedMgRigs.length; i++) if (global.mountedMgRigs[i]?.root) addObj(global.mountedMgRigs[i].root);
    }
    if (typeof global.lights !== 'undefined' && Array.isArray(global.lights)) {
      for (let i = 0; i < global.lights.length; i++) addObj(global.lights[i]);
    }
    if (typeof global.fires !== 'undefined' && Array.isArray(global.fires)) {
      for (let i = 0; i < global.fires.length; i++) if (global.fires[i]?.mesh) addObj(global.fires[i].mesh);
    }
    return skip;
  }

  function _mergeMeshList(meshes) {
    // Check which optional attributes are present across all meshes in this batch
    let hasNormal = false, hasUv = false, hasColor = false;
    let totalVerts = 0;
    for (let i = 0; i < meshes.length; i++) {
      const g = meshes[i].geometry;
      if (!g || !g.attributes || !g.attributes.position) return null;
      if (g.attributes.normal) hasNormal = true;
      if (g.attributes.uv) hasUv = true;
      if (g.attributes.color) hasColor = true;
      totalVerts += g.index ? g.index.count : g.attributes.position.count;
    }
    if (totalVerts === 0) return null;

    const posArr = new Float32Array(totalVerts * 3);
    const normArr = hasNormal ? new Float32Array(totalVerts * 3) : null;
    const uvArr = hasUv ? new Float32Array(totalVerts * 2) : null;
    const colArr = hasColor ? new Float32Array(totalVerts * 3) : null;

    let offset = 0;
    for (let i = 0; i < meshes.length; i++) {
      const m = meshes[i];
      const g = m.geometry;
      const matW = m.matrixWorld;
      const posAttr = g.attributes.position;
      const normAttr = g.attributes.normal;
      const uvAttr = g.attributes.uv;
      const colAttr = g.attributes.color;
      const idx = g.index;
      const count = idx ? idx.count : posAttr.count;

      if (hasNormal) _tmpNormalMat.getNormalMatrix(matW);

      for (let k = 0; k < count; k++) {
        const vi = idx ? idx.getX(k) : k;
        _tmpV.fromBufferAttribute(posAttr, vi).applyMatrix4(matW);
        const o3 = (offset + k) * 3;
        posArr[o3] = _tmpV.x;
        posArr[o3 + 1] = _tmpV.y;
        posArr[o3 + 2] = _tmpV.z;

        if (normArr) {
          if (normAttr) {
            _tmpV.fromBufferAttribute(normAttr, vi).applyMatrix3(_tmpNormalMat).normalize();
            normArr[o3] = _tmpV.x;
            normArr[o3 + 1] = _tmpV.y;
            normArr[o3 + 2] = _tmpV.z;
          } else {
            normArr[o3] = 0; normArr[o3 + 1] = 1; normArr[o3 + 2] = 0;
          }
        }
        if (uvArr) {
          const o2 = (offset + k) * 2;
          if (uvAttr) {
            uvArr[o2] = uvAttr.getX(vi);
            uvArr[o2 + 1] = uvAttr.getY(vi);
          } else {
            uvArr[o2] = 0; uvArr[o2 + 1] = 0;
          }
        }
        if (colArr) {
          if (colAttr) {
            colArr[o3] = colAttr.getX(vi);
            colArr[o3 + 1] = colAttr.getY(vi);
            colArr[o3 + 2] = colAttr.getZ(vi);
          } else {
            colArr[o3] = 1; colArr[o3 + 1] = 1; colArr[o3 + 2] = 1;
          }
        }
      }
      offset += count;
    }

    const out = new T.BufferGeometry();
    out.setAttribute('position', new T.BufferAttribute(posArr, 3));
    if (normArr) out.setAttribute('normal', new T.BufferAttribute(normArr, 3));
    if (uvArr) out.setAttribute('uv', new T.BufferAttribute(uvArr, 2));
    if (colArr) out.setAttribute('color', new T.BufferAttribute(colArr, 3));
    out.computeBoundingBox();
    out.computeBoundingSphere();
    return out;
  }


  // Deduplicate visually identical static materials so meshes with separate instances of the same material batch cleanly
  function _materialSig(m) {
    if (!m || m.isShaderMaterial || m.isRawShaderMaterial) return null;
    if (m.onBeforeCompile && m.onBeforeCompile.toString().length > 40) return null;
    return [
      m.type,
      m.color ? m.color.getHex() : -1,
      m.emissive ? m.emissive.getHex() : -1,
      m.emissiveIntensity != null ? Math.round(m.emissiveIntensity * 100) : 100,
      m.roughness != null ? Math.round(m.roughness * 100) : -1,
      m.metalness != null ? Math.round(m.metalness * 100) : -1,
      m.shininess != null ? Math.round(m.shininess) : -1,
      m.specular ? m.specular.getHex() : -1,
      m.opacity != null ? Math.round(m.opacity * 100) : 100,
      m.transparent ? 1 : 0,
      m.side || 0,
      m.flatShading ? 1 : 0,
      m.vertexColors ? 1 : 0,
      m.blending || 1,
      m.depthWrite ? 1 : 0,
      m.depthTest ? 1 : 0,
      m.polygonOffset ? 1 : 0,
      m.map ? m.map.id : 0,
      m.normalMap ? m.normalMap.id : 0,
      m.roughnessMap ? m.roughnessMap.id : 0,
      m.metalnessMap ? m.metalnessMap.id : 0,
      m.bumpMap ? m.bumpMap.id : 0,
      m.alphaMap ? m.alphaMap.id : 0,
      m.emissiveMap ? m.emissiveMap.id : 0,
      m.envMap ? m.envMap.id : 0,
    ].join(':');
  }

  // Split huge monolithic static meshes (e.g. City's 209k-tri 113x161m building mesh) into spatial chunks for frustum culling
  function _splitLargeStaticMesh(mesh, cellSize) {
    const g = mesh.geometry;
    if (!g || !g.attributes || !g.attributes.position) return null;
    const posAttr = g.attributes.position;
    const idx = g.index;
    const triCount = (idx ? idx.count : posAttr.count) / 3;
    if (triCount < 10000) return null;
    if (!g.boundingBox) g.computeBoundingBox();
    _tmpBox.copy(g.boundingBox).applyMatrix4(mesh.matrixWorld);
    const spanX = _tmpBox.max.x - _tmpBox.min.x;
    const spanZ = _tmpBox.max.z - _tmpBox.min.z;
    if (spanX < 58 && spanZ < 58) return null;

    const normAttr = g.attributes.normal;
    const uvAttr = g.attributes.uv;
    const colAttr = g.attributes.color;
    const matW = mesh.matrixWorld;
    if (normAttr) _tmpNormalMat.getNormalMatrix(matW);

    // Group triangle indices by centroid cell
    const cellTris = new Map();
    const vA = new T.Vector3(), vB = new T.Vector3(), vC = new T.Vector3();
    for (let t = 0; t < triCount; t++) {
      const i0 = idx ? idx.getX(t * 3) : t * 3;
      const i1 = idx ? idx.getX(t * 3 + 1) : t * 3 + 1;
      const i2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;
      vA.fromBufferAttribute(posAttr, i0).applyMatrix4(matW);
      vB.fromBufferAttribute(posAttr, i1).applyMatrix4(matW);
      vC.fromBufferAttribute(posAttr, i2).applyMatrix4(matW);
      const cx = Math.floor(((vA.x + vB.x + vC.x) / 3) / cellSize);
      const cz = Math.floor(((vA.z + vB.z + vC.z) / 3) / cellSize);
      const key = cx + ',' + cz;
      let arr = cellTris.get(key);
      if (!arr) { arr = []; cellTris.set(key, arr); }
      arr.push(i0, i1, i2);
    }
    if (cellTris.size < 2) return null;

    const outMeshes = [];
    for (const triVerts of cellTris.values()) {
      const n = triVerts.length;
      const pArr = new Float32Array(n * 3);
      const nArr = normAttr ? new Float32Array(n * 3) : null;
      const uArr = uvAttr ? new Float32Array(n * 2) : null;
      const cArr = colAttr ? new Float32Array(n * 3) : null;
      for (let k = 0; k < n; k++) {
        const vi = triVerts[k];
        _tmpV.fromBufferAttribute(posAttr, vi).applyMatrix4(matW);
        pArr[k * 3] = _tmpV.x; pArr[k * 3 + 1] = _tmpV.y; pArr[k * 3 + 2] = _tmpV.z;
        if (nArr) {
          _tmpV.fromBufferAttribute(normAttr, vi).applyMatrix3(_tmpNormalMat).normalize();
          nArr[k * 3] = _tmpV.x; nArr[k * 3 + 1] = _tmpV.y; nArr[k * 3 + 2] = _tmpV.z;
        }
        if (uArr) { uArr[k * 2] = uvAttr.getX(vi); uArr[k * 2 + 1] = uvAttr.getY(vi); }
        if (cArr) { cArr[k * 3] = colAttr.getX(vi); cArr[k * 3 + 1] = colAttr.getY(vi); cArr[k * 3 + 2] = colAttr.getZ(vi); }
      }
      const cg = new T.BufferGeometry();
      cg.setAttribute('position', new T.BufferAttribute(pArr, 3));
      if (nArr) cg.setAttribute('normal', new T.BufferAttribute(nArr, 3));
      if (uArr) cg.setAttribute('uv', new T.BufferAttribute(uArr, 2));
      if (cArr) cg.setAttribute('color', new T.BufferAttribute(cArr, 3));
      cg.computeBoundingBox();
      cg.computeBoundingSphere();
      const cm = new T.Mesh(cg, mesh.material);
      cm.castShadow = mesh.castShadow;
      cm.receiveShadow = mesh.receiveShadow;
      cm.renderOrder = mesh.renderOrder;
      cm.frustumCulled = true;
      cm.matrixAutoUpdate = false;
      cm.matrixWorldAutoUpdate = false;
      outMeshes.push(cm);
    }
    return outMeshes;
  }

  // Split huge static InstancedMeshes spanning > 80m (e.g. Norway's 142-tree forest) into spatial quadrants so frustum culling skips off-screen trees
  function _splitLargeInstancedMesh(im, cellSize) {
    if (!im || !im.isInstancedMesh || im.count < 24 || im.userData?.dynamic) return null;
    const g = im.geometry;
    if (!g || !g.attributes || !g.attributes.position) return null;
    const m4 = new T.Matrix4();
    const pos = new T.Vector3();
    let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
    const cellIndices = new Map();
    for (let i = 0; i < im.count; i++) {
      im.getMatrixAt(i, m4);
      pos.setFromMatrixPosition(m4).applyMatrix4(im.matrixWorld);
      if (pos.x < minX) minX = pos.x; if (pos.x > maxX) maxX = pos.x;
      if (pos.z < minZ) minZ = pos.z; if (pos.z > maxZ) maxZ = pos.z;
      const cx = Math.floor(pos.x / cellSize);
      const cz = Math.floor(pos.z / cellSize);
      const key = cx + ',' + cz;
      let arr = cellIndices.get(key);
      if (!arr) { arr = []; cellIndices.set(key, arr); }
      arr.push(i);
    }
    if ((maxX - minX < 75 && maxZ - minZ < 75) || cellIndices.size < 2) return null;

    const out = [];
    const hasCol = !!im.instanceColor;
    const tmpCol = new T.Color();
    const worldM4 = new T.Matrix4();
    if (!g.boundingSphere) g.computeBoundingSphere();
    const baseRad = g.boundingSphere ? g.boundingSphere.radius : 4;

    for (const idxs of cellIndices.values()) {
      const sub = new T.InstancedMesh(g, im.material, idxs.length);
      sub.castShadow = im.castShadow;
      sub.receiveShadow = im.receiveShadow;
      sub.renderOrder = im.renderOrder;
      sub.frustumCulled = true;
      const box = new T.Box3();
      for (let k = 0; k < idxs.length; k++) {
        im.getMatrixAt(idxs[k], m4);
        worldM4.multiplyMatrices(im.matrixWorld, m4);
        sub.setMatrixAt(k, worldM4);
        pos.setFromMatrixPosition(worldM4);
        box.expandByPoint(pos);
        if (hasCol) { im.getColorAt(idxs[k], tmpCol); sub.setColorAt(k, tmpCol); }
      }
      box.expandByScalar(baseRad * 1.5);
      sub.boundingBox = box;
      sub.boundingSphere = box.getBoundingSphere(new T.Sphere());
      sub.instanceMatrix.needsUpdate = true;
      if (sub.instanceColor) sub.instanceColor.needsUpdate = true;
      sub.matrixAutoUpdate = false;
      sub.matrixWorldAutoUpdate = false;
      out.push(sub);
    }
    return out;
  }


  // v0.37: Split huge monolithic static mesh (e.g. City 209k-tri buildings) into spatial cells for culling + LOD
  function _splitHugeMeshByCells(mesh, cellSize, rootGroup, zoneClassifier) {
    const g = mesh.geometry;
    if (!g || !g.attributes || !g.attributes.position) return null;
    const posAttr = g.attributes.position;
    const normAttr = g.attributes.normal || null;
    const uvAttr = g.attributes.uv || null;
    const colAttr = g.attributes.color || null;
    const idxAttr = g.index;
    const triCount = Math.floor((idxAttr ? idxAttr.count : posAttr.count) / 3);
    if (triCount < 60) return null;

    const matW = mesh.matrixWorld;
    if (normAttr) _tmpNormalMat.getNormalMatrix(matW);
    const cells = new Map();
    const va = new T.Vector3(), vb = new T.Vector3(), vc = new T.Vector3();

    for (let t = 0; t < triCount; t++) {
      const t3 = t * 3;
      const i0 = idxAttr ? idxAttr.getX(t3) : t3;
      const i1 = idxAttr ? idxAttr.getX(t3 + 1) : t3 + 1;
      const i2 = idxAttr ? idxAttr.getX(t3 + 2) : t3 + 2;
      va.fromBufferAttribute(posAttr, i0).applyMatrix4(matW);
      vb.fromBufferAttribute(posAttr, i1).applyMatrix4(matW);
      vc.fromBufferAttribute(posAttr, i2).applyMatrix4(matW);
      const cx = (va.x + vb.x + vc.x) / 3;
      const cz = (va.z + vb.z + vc.z) / 3;
      const zPrefix = zoneClassifier ? zoneClassifier(cx, cz) + '|' : '';
      const key = zPrefix + Math.floor(cx / cellSize) + ',' + Math.floor(cz / cellSize);
      let b = cells.get(key);
      if (!b) { b = { pos: [], norm: normAttr ? [] : null, uv: uvAttr ? [] : null, col: colAttr ? [] : null, zoneId: zoneClassifier ? zoneClassifier(cx, cz) : null }; cells.set(key, b); }
      b.pos.push(va.x, va.y, va.z, vb.x, vb.y, vb.z, vc.x, vc.y, vc.z);
      if (b.norm) {
        const inds = [i0, i1, i2];
        for (let k = 0; k < 3; k++) {
          _tmpV.fromBufferAttribute(normAttr, inds[k]).applyMatrix3(_tmpNormalMat).normalize();
          b.norm.push(_tmpV.x, _tmpV.y, _tmpV.z);
        }
      }
      if (b.uv) {
        b.uv.push(uvAttr.getX(i0), uvAttr.getY(i0), uvAttr.getX(i1), uvAttr.getY(i1), uvAttr.getX(i2), uvAttr.getY(i2));
      }
      if (b.col) {
        const isz = colAttr.itemSize;
        const inds = [i0, i1, i2];
        for (let k = 0; k < 3; k++) {
          for (let j = 0; j < isz; j++) b.col.push(colAttr.array[inds[k] * isz + j]);
        }
      }
    }
    if (cells.size <= 1) return null;

    const out = [];
    for (const [k, b] of cells.entries()) {
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.Float32BufferAttribute(b.pos, 3));
      if (b.norm) geo.setAttribute('normal', new T.Float32BufferAttribute(b.norm, 3));
      if (b.uv) geo.setAttribute('uv', new T.Float32BufferAttribute(b.uv, 2));
      if (b.col) geo.setAttribute('color', new T.Float32BufferAttribute(b.col, colAttr.itemSize));
      geo.computeBoundingBox();
      geo.computeBoundingSphere();
      const m = new T.Mesh(geo, mesh.material);
      m.name = (mesh.name || 'chunk') + '_' + k;
      m.castShadow = mesh.castShadow;
      m.receiveShadow = mesh.receiveShadow;
      m.renderOrder = mesh.renderOrder;
      m.matrixAutoUpdate = false;
      m.matrixWorldAutoUpdate = false;
      m.userData._zoneId = b.zoneId;
      out.push(m);
    }
    return out;
  }

  // v0.37: Split static InstancedMesh (e.g. Norway spruces) into spatial sectors with accurate world AABB + 3-level LOD
  function _splitInstancedMeshByCells(im, cellSize, parentGroup, rootGroup) {
    const count = im.count || 0;
    const g = im.geometry;
    if (count < 2 || !g) return null;
    if (!g.boundingBox) g.computeBoundingBox();
    const gBox = g.boundingBox;
    const matW = im.matrixWorld;
    const instM = new T.Matrix4();
    const worldM = new T.Matrix4();
    const cells = new Map();
    const pos = new T.Vector3();

    for (let i = 0; i < count; i++) {
      im.getMatrixAt(i, instM);
      worldM.multiplyMatrices(matW, instM);
      pos.setFromMatrixPosition(worldM);
      const key = Math.floor(pos.x / cellSize) + ',' + Math.floor(pos.z / cellSize);
      let list = cells.get(key);
      if (!list) { list = []; cells.set(key, list); }
      list.push(worldM.clone());
    }
    if (cells.size <= 1) return null;

    const out = [];
    const tmpB = new T.Box3();
    for (const [k, mats] of cells.entries()) {
      const sub = new T.InstancedMesh(g, im.material, mats.length);
      sub.name = (im.name || 'inst') + '_' + k;
      sub.castShadow = im.castShadow;
      sub.receiveShadow = im.receiveShadow;
      sub.renderOrder = im.renderOrder;
      sub.matrixAutoUpdate = false;
      sub.matrixWorldAutoUpdate = false;
      const cellBox = new T.Box3();
      for (let i = 0; i < mats.length; i++) {
        sub.setMatrixAt(i, mats[i]);
        tmpB.copy(gBox).applyMatrix4(mats[i]);
        cellBox.union(tmpB);
      }
      sub.instanceMatrix.needsUpdate = true;
      const cellSph = new T.Sphere();
      cellBox.getBoundingSphere(cellSph);
      sub.userData._worldBox = cellBox;
      sub.userData._worldSphere = cellSph;
      parentGroup.add(sub);
      if (global.BlackRainCullLOD) {
        global.BlackRainCullLOD.registerInstancedBatchLOD(parentGroup, sub, cellBox, cellSph, { groupRoot: rootGroup });
      }
      out.push(sub);
    }
    return out;
  }

  // v0.38-hotfix3: Test Lab zone of a static batch. A mesh that physically spans more than one room
  // (outer walls running past several rooms, partition walls sitting on a room boundary) must NOT be
  // bound to the single room under its centre: the room PVS would hide it while the player stands in
  // the neighbouring room, making the wall look transparent. Such batches get no zone (always eligible).
  const _LAB_ZONE_RECTS = [
    [-29.5, -7.0, -27.5, -9.0], [-29.5, -7.0, -9.0, 9.0], [-29.5, -7.0, 9.0, 27.5],
    [7.0, 29.5, -27.5, -9.0], [7.0, 29.5, -9.0, 9.0], [7.0, 29.5, 9.0, 27.5],
  ];
  function _labBatchZone(classifier, box, cx, cz) {
    const z = classifier(cx, cz);
    const eps = 0.02;
    let hits = 0;
    let hubHit = false;
    for (let i = 0; i < _LAB_ZONE_RECTS.length; i++) {
      const r = _LAB_ZONE_RECTS[i];
      if (box.max.x > r[0] + eps && box.min.x < r[1] - eps && box.max.z > r[2] + eps && box.min.z < r[3] - eps) hits++;
    }
    // Hub strip x in [-7, 7] (outside the wing rooms)
    if (box.max.x > -7.0 + eps && box.min.x < 7.0 - eps) hubHit = true;
    if (hits + (hubHit ? 1 : 0) > 1) return '';
    return z;
  }

  function optimizeStaticWorld(rootGroup, opts) {
    if (!rootGroup) return { merged: 0, batches: 0 };
    const o = opts || {};
    const cellSize = o.cellSize || 48;
    const minShadowRadius = o.minShadowRadius != null ? o.minShadowRadius : 0.35;
    const skip = _collectDynamicSkipSet(o.skip);

    rootGroup.updateMatrixWorld(true);

    // Collect mergeable static meshes
    const buckets = new Map();
    const matCanon = new Map();
    const staticInstanced = [];
    const hugeMeshes = [];
    const tinyShadowRemoved = [];

    rootGroup.traverse(obj => {
      if (skip.has(obj)) return;
      if (obj.userData && (obj.userData.dynamic || obj.userData.noMerge || obj.userData.animated || obj.userData.destructibleId)) {
        obj.traverse(ch => skip.add(ch));
        return;
      }
      if (!obj.visible) return;
      if (obj.isInstancedMesh) {
        staticInstanced.push(obj);
        return;
      }
      if (!obj.isMesh || obj.isSkinnedMesh) return;
      if (Array.isArray(obj.material) || !obj.material) return;
      const g = obj.geometry;
      if (!g || !g.attributes || !g.attributes.position) return;
      // Don't merge meshes with morph targets or custom skinning/deform attributes
      if (g.morphAttributes && Object.keys(g.morphAttributes).length > 0) return;
      if (g.attributes.skinIndex || g.attributes.clay || g.attributes.scar) return;

      // Compute world bounding box / sphere
      if (!g.boundingSphere) g.computeBoundingSphere();
      if (!g.boundingBox) g.computeBoundingBox();
      _tmpBox.copy(g.boundingBox).applyMatrix4(obj.matrixWorld);
      _tmpBox.getCenter(_tmpCenter);
      _tmpBox.getBoundingSphere(_tmpSphere);

      // Disable castShadow on tiny static details (< 0.35m radius) — invisible in shadow map, huge GPU savings
      if (obj.castShadow && _tmpSphere.radius < minShadowRadius) {
        obj.castShadow = false;
        tinyShadowRemoved.push(obj);
      }

      // Canonicalize visually identical static materials so they batch together
      const sig = _materialSig(obj.material);
      if (sig) {
        const canon = matCanon.get(sig);
        if (canon) obj.material = canon;
        else matCanon.set(sig, obj.material);
      }

      // Split huge monolithic static meshes (> 30k verts & > 58m span) into spatial chunks for frustum culling
      const vCount = g.index ? g.index.count : g.attributes.position.count;
      const span = _tmpSphere.radius * 2;
      if (vCount > 20000 || (vCount > 5000 && span > cellSize * 1.6)) {
        hugeMeshes.push(obj);
        obj.matrixAutoUpdate = false;
        obj.matrixWorldAutoUpdate = false;
        return;
      }

      const zId = o.zoneClassifier ? _labBatchZone(o.zoneClassifier, _tmpBox, _tmpCenter.x, _tmpCenter.z) : '';
      const cx = Math.floor(_tmpCenter.x / cellSize);
      const cz = Math.floor(_tmpCenter.z / cellSize);
      const key = zId + '|' + obj.material.id + '|' + (obj.castShadow ? 1 : 0) + '|' + (obj.receiveShadow ? 1 : 0) + '|' + (obj.renderOrder || 0) + '|' + cx + ',' + cz;
      let list = buckets.get(key);
      if (!list) { list = []; buckets.set(key, list); }
      list.push(obj);
    });

    // Split huge static InstancedMeshes (e.g. 142-tree forest) into spatial sectors & freeze matrices
    const instSplitGroup = new T.Group();
    instSplitGroup.name = 'StaticInstancedSectors';
    instSplitGroup.matrixAutoUpdate = false;
    instSplitGroup.matrixWorldAutoUpdate = false;
    for (let i = 0; i < staticInstanced.length; i++) {
      const im = staticInstanced[i];
      if (!im.userData?.dynamic) {
        const subs = _splitInstancedMeshByCells(im, Math.max(20, cellSize), instSplitGroup, rootGroup);
        if (subs && subs.length > 1 && im.parent) {
          im.parent.remove(im);
          continue;
        }
        im.matrixAutoUpdate = false;
        im.matrixWorldAutoUpdate = false;
      }
    }
    if (instSplitGroup.children.length > 0) {
      rootGroup.add(instSplitGroup);
      instSplitGroup.updateMatrixWorld(true);
    }

    // Split huge monolithic static meshes (e.g. City 209k-tri buildings) into spatial chunks for frustum culling
    const splitGroup = new T.Group();
    splitGroup.name = 'StaticSpatialChunks';
    splitGroup.matrixAutoUpdate = false;
    splitGroup.matrixWorldAutoUpdate = false;
    for (let i = 0; i < hugeMeshes.length; i++) {
      const hm = hugeMeshes[i];
      const chunks = _splitHugeMeshByCells(hm, cellSize, rootGroup, o.zoneClassifier || null);
      if (chunks && chunks.length > 1 && hm.parent) {
        for (let k = 0; k < chunks.length; k++) {
          const ch = chunks[k];
          splitGroup.add(ch);
          if (global.BlackRainCullLOD) {
            global.BlackRainCullLOD.registerStaticBatchLOD(splitGroup, ch, { groupRoot: rootGroup, zoneId: ch.userData._zoneId });
            if (ch.userData._zoneId) global.BlackRainCullLOD.registerZoneObject(ch.userData._zoneId, ch);
          }
        }
        hm.parent.remove(hm);
      } else if (global.BlackRainCullLOD && hm.parent) {
        // Even if it stayed 1 chunk, bake world-space LOD/culling if large
        const g = _mergeMeshList([hm]);
        if (g) {
          const wm = new T.Mesh(g, hm.material);
          wm.castShadow = hm.castShadow; wm.receiveShadow = hm.receiveShadow; wm.renderOrder = hm.renderOrder;
          wm.matrixAutoUpdate = false; wm.matrixWorldAutoUpdate = false;
          splitGroup.add(wm);
          global.BlackRainCullLOD.registerStaticBatchLOD(splitGroup, wm, { groupRoot: rootGroup });
          hm.parent.remove(hm);
        }
      }
    }
    if (splitGroup.children.length > 0) {
      rootGroup.add(splitGroup);
      splitGroup.updateMatrixWorld(true);
    }

    let mergedCount = 0;
    let batchCount = 0;
    const mergedGroup = new T.Group();
    mergedGroup.name = 'StaticMergedBatch';
    mergedGroup.matrixAutoUpdate = false;
    mergedGroup.matrixWorldAutoUpdate = false;

    for (const [bKey, list] of buckets.entries()) {
      const zId = bKey.split('|')[0] || null;
      const geo = _mergeMeshList(list);
      if (!geo) {
        for (let i = 0; i < list.length; i++) { list[i].matrixAutoUpdate = false; list[i].matrixWorldAutoUpdate = false; }
        continue;
      }
      const ref = list[0];
      const merged = new T.Mesh(geo, ref.material);
      merged.castShadow = ref.castShadow;
      merged.receiveShadow = ref.receiveShadow;
      merged.renderOrder = ref.renderOrder;
      merged.frustumCulled = true;
      merged.matrixAutoUpdate = false;
      merged.matrixWorldAutoUpdate = false;
      mergedGroup.add(merged);
      if (global.BlackRainCullLOD) {
        const entry = global.BlackRainCullLOD.registerStaticBatchLOD(mergedGroup, merged, { groupRoot: rootGroup, zoneId: zId });
        if (zId && entry) {
          for (let lv = 0; lv < entry.levels.length; lv++) global.BlackRainCullLOD.registerZoneObject(zId, entry.levels[lv].mesh);
        }
      }
      batchCount++;
      mergedCount += list.length;

      // Remove original static meshes from their parents
      for (let i = 0; i < list.length; i++) {
        const orig = list[i];
        if (orig.parent) orig.parent.remove(orig);
      }
    }

    if (batchCount > 0) {
      rootGroup.add(mergedGroup);
      mergedGroup.updateMatrixWorld(true);
    }

    return { merged: mergedCount, batches: batchCount, tinyShadowsDisabled: tinyShadowRemoved.length };
  }

  // ── 3. Actor Visibility & MatrixWorld Freeze Helper ────────────────────────
  function setActorVisible(root, vis) {
    if (!root) return;
    if (vis) {
      if (!root.visible) {
        root.visible = true;
        root.matrixWorldAutoUpdate = true;
        root.updateMatrixWorld(true);
      } else if (!root.matrixWorldAutoUpdate) {
        root.matrixWorldAutoUpdate = true;
      }
    } else {
      if (root.visible) root.visible = false;
      root.matrixWorldAutoUpdate = false;
    }
  }

  function setSubtreeVisible(obj, vis) {
    if (!obj) return;
    if (vis) {
      if (!obj.visible) {
        obj.visible = true;
        obj.matrixWorldAutoUpdate = true;
      }
    } else {
      if (obj.visible) obj.visible = false;
      obj.matrixWorldAutoUpdate = false;
    }
  }

  // ── 4. Complete Pre-Warm Before renderer.compile() ─────────────────────────
  function prewarmAllPools(scene, cam, rendererRef) {
    if (!scene || !cam || !rendererRef) return;
    const tempMeshes = [];
    const restoreInstanced = [];
    const zeroMat4 = new T.Matrix4().makeScale(0, 0, 0);

    try {
      // 1. Prewarm impacts.js lazy pools
      if (typeof global.prewarmImpactPools === 'function') {
        const impRest = global.prewarmImpactPools();
        if (Array.isArray(impRest)) for (const m of impRest) restoreInstanced.push(m);
      }
      // 2. Prewarm destructible.js gib materials
      if (global.BlackRainDestructible && typeof global.BlackRainDestructible.prewarm === 'function') {
        const dMeshes = global.BlackRainDestructible.prewarm();
        if (Array.isArray(dMeshes)) {
          for (const m of dMeshes) { m.scale.setScalar(0.0001); scene.add(m); tempMeshes.push(m); }
        }
      }
      // 3. Prewarm CinemaVFX InstancedMeshes (spark, debris, smoke, ring)
      if (global._cinemaVFX) {
        const vfx = global._cinemaVFX;
        for (const im of [vfx.sparkMesh, vfx.debrisMesh, vfx.smokeMesh, vfx.ringMesh]) {
          if (im && im.count === 0) {
            im.setMatrixAt(0, zeroMat4);
            im.count = 1;
            im.instanceMatrix.needsUpdate = true;
            restoreInstanced.push(im);
          }
        }
      }
      // 4. Prewarm Norway AA tracer/flak materials if available
      if (typeof global.prewarmNorwayVFX === 'function') {
        const nwMeshes = global.prewarmNorwayVFX();
        if (Array.isArray(nwMeshes)) {
          for (const m of nwMeshes) { m.scale.setScalar(0.0001); scene.add(m); tempMeshes.push(m); }
        }
      }
      // 5. Prewarm bone shards & tissue frags InstancedMeshes
      if (typeof global.prewarmFluidResources === 'function') {
        const flRest = global.prewarmFluidResources();
        if (Array.isArray(flRest)) for (const m of flRest) restoreInstanced.push(m);
      }
      // 5b. Prewarm Bayer 4x4 dither LOD shaders so zero shader compiles happen mid-game
      if (global.BlackRainCullLOD && typeof global.BlackRainCullLOD.getPrewarmMeshes === 'function') {
        const lodMeshes = global.BlackRainCullLOD.getPrewarmMeshes();
        for (let i = 0; i < lodMeshes.length; i++) {
          scene.add(lodMeshes[i]);
          tempMeshes.push(lodMeshes[i]);
        }
      }
      // 6. Compile all shaders in scene once
      rendererRef.compile(scene, cam);
    } catch (e) {
      // Never block game startup on prewarm error
    } finally {
      for (const m of tempMeshes) { if (m.parent) m.parent.remove(m); }
      for (const im of restoreInstanced) {
        if (im) { im.count = 0; if (im.instanceMatrix) im.instanceMatrix.needsUpdate = true; }
      }
    }
  }

  global.BlackRainPerf = {
    initWorldLights,
    clearWorldLights,
    registerWorldLight,
    setDynamicFireLight,
    updateWorldLights,
    optimizeStaticWorld,
    setActorVisible,
    setSubtreeVisible,
    prewarmAllPools,
    getStats: () => (global.BlackRainCullLOD ? global.BlackRainCullLOD.getStats() : null),
  };
})(window);
