'use strict';
// BlackRain v0.28 — Ethan (USG Ishimura) 144-bone model, PBR + full body-interaction shaders,
// 11 facial morphs, Motion Matching + Inertialization over all 40 Ishimura clips, and live model switching.

(function (root) {
const T = root.THREE;

function driverBoneOf(f, base, rawIdx) {
  if (base && base.userData && base.userData.driverTable) return base.userData.driverTable[rawIdx] ?? 0;
  if (f && f.driverTable) return f.driverTable[rawIdx] ?? 0;
  if (f && f.hero && typeof mh !== 'undefined' && mh && mh.driver) return mh.driver[rawIdx] ?? 0;
  return rawIdx;
}
root.driverBoneOf = driverBoneOf;

const ISHIMURA_RP_LABELS = {
  stand_idle: 'Стойка — покой',
  stand_slow: 'Шаг — медленный',
  cautious_walk: 'Шаг — осторожный',
  stand_medium: 'Шаг — средний',
  stand_run: 'Бег',
  stand_peek_left: 'Выглянуть влево (стоя)',
  stand_peek_right: 'Выглянуть вправо (стоя)',
  stand_slow_peek_left: 'Медл. шаг + влево',
  stand_slow_peek_right: 'Медл. шаг + вправо',
  stand_medium_peek_left: 'Шаг + влево',
  stand_medium_peek_right: 'Шаг + вправо',
  stand_run_peek_left: 'Бег + влево',
  stand_run_peek_right: 'Бег + вправо',
  crouch_idle: 'Присед — покой',
  crouch_slow: 'Присед — медл. шаг',
  crouch_medium: 'Присед — средний шаг',
  crouch_fast: 'Присед — быстрый шаг',
  crouch_peek_left: 'Присед + влево',
  crouch_peek_right: 'Присед + вправо',
  crouch_slow_peek_left: 'Присед медл. + влево',
  crouch_slow_peek_right: 'Присед медл. + вправо',
  crouch_medium_peek_left: 'Присед шаг + влево',
  crouch_medium_peek_right: 'Присед шаг + вправо',
  crouch_fast_peek_left: 'Присед быстр. + влево',
  crouch_fast_peek_right: 'Присед быстр. + вправо',
  prone_idle: 'Лёжа — покой',
  prone_slow: 'Ползком — медленно',
  prone_medium: 'Ползком — средне',
  prone_fast: 'Ползком — быстро',
  prone_peek_left: 'Лёжа + влево',
  prone_peek_right: 'Лёжа + вправо',
  stand_to_crouch: 'Стоя → Присед',
  crouch_to_stand: 'Присед → Стоя',
  crouch_to_prone: 'Присед → Лёжа',
  prone_to_crouch: 'Лёжа → Присед',
  stand_to_prone: 'Стоя → Лёжа',
  prone_to_stand: 'Лёжа → Стоя',
  turn_left: 'Поворот на месте влево',
  turn_right: 'Поворот на месте вправо',
  idle_shiver: 'Дрожь от холода'
};
root.ISHIMURA_RP_LABELS = ISHIMURA_RP_LABELS;

let _ishimuraPromise = null;
let _ishimuraData = null;
let _ishimuraSourceLocals = null;
let _ishimuraTex = null;

function _loadTex(url, isColor) {
  const t = loader.load(url);
  t.flipY = false;
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.anisotropy = 4;
  if (isColor) t.colorSpace = T.SRGBColorSpace;
  return t;
}

function _getIshimuraTextures() {
  if (_ishimuraTex) return _ishimuraTex;
  _ishimuraTex = {
    bodyBase: _loadTex('ishimura_body_base.png', true),
    bodyNormal: _loadTex('ishimura_body_normal.png', false),
    bodyMR: _loadTex('ishimura_body_mr.png', false),
    headBase: _loadTex('ishimura_head_base.png', true),
    headMR: _loadTex('ishimura_head_mr.png', false),
    hairBase: _loadTex('ishimura_hair_strands.png', true)
  };
  return _ishimuraTex;
}

function _buildSeamAdjacency(prim) {
  const n = prim.vertices;
  const weld = prim.weld;
  const adjOff = prim.adjOffsets;
  const adjList = prim.adjList;
  const wCount = adjOff.length - 1;
  const wRep = new Int32Array(wCount).fill(-1);
  const wDups = new Array(wCount);
  for (let i = 0; i < n; i++) {
    const w = weld[i];
    if (wRep[w] < 0) wRep[w] = i;
    else {
      if (!wDups[w]) wDups[w] = [wRep[w]];
      wDups[w].push(i);
    }
  }
  const adj = new Array(n);
  for (let i = 0; i < n; i++) {
    const w = weld[i];
    const start = adjOff[w], end = adjOff[w + 1];
    const list = [];
    for (let k = start; k < end; k++) {
      const nw = adjList[k];
      const rep = wRep[nw];
      if (rep >= 0 && rep !== i) list.push(rep);
    }
    const dups = wDups[w];
    if (dups) {
      for (let d = 0; d < dups.length; d++) {
        if (dups[d] !== i) list.push(dups[d]);
      }
    }
    adj[i] = list;
  }
  return adj;
}

function loadIshimuraAssets() {
  if (_ishimuraData) return Promise.resolve(_ishimuraData);
  if (_ishimuraPromise) return _ishimuraPromise;
  if (typeof IshimuraModel === 'undefined') return Promise.reject(new Error('IshimuraModel loader missing'));
  _ishimuraPromise = Promise.all([
    IshimuraModel.load(''),
    fetch('ishimura_source_locals.bin').then(r => r.ok ? r.arrayBuffer() : null).catch(() => null)
  ]).then(([model, localsBuf]) => {
    if (localsBuf) _ishimuraSourceLocals = new Int16Array(localsBuf);
    const textures = _getIshimuraTextures();
    const sk = model.skeleton;
    const count = sk.joints.length;
    const bindPos = new Array(count);
    const bindQuat = new Array(count);
    const localRestPos = new Array(count);
    const localRestQuat = new Array(count);
    const m4 = new T.Matrix4();
    const invP = new T.Quaternion();
    for (let j = 0; j < count; j++) {
      const bp = sk.bindPosition[j];
      bindPos[j] = new T.Vector3(bp[0], bp[1], bp[2]);
      const bm = sk.bindMatrix[j];
      m4.set(bm[0], bm[1], bm[2], 0, bm[4], bm[5], bm[6], 0, bm[8], bm[9], bm[10], 0, 0, 0, 0, 1);
      bindQuat[j] = new T.Quaternion().setFromRotationMatrix(m4).normalize();
    }
    for (let j = 0; j < count; j++) {
      const pIdx = sk.parents[j];
      if (pIdx < 0) {
        localRestPos[j] = bindPos[j].clone();
        localRestQuat[j] = bindQuat[j].clone();
      } else {
        invP.copy(bindQuat[pIdx]).invert();
        localRestPos[j] = bindPos[j].clone().sub(bindPos[pIdx]).applyQuaternion(invP);
        localRestQuat[j] = new T.Quaternion().multiplyQuaternions(invP, bindQuat[j]).normalize();
      }
    }
    const hairBoneIds = [];
    const fingerBoneIds = [];
    const bodyBoneIds = [];
    for (let j = 0; j < count; j++) {
      const nm = sk.joints[j];
      if (/^Hair_/i.test(nm)) hairBoneIds.push(j);
      else if (/Thumb|Index|Middle|Ring|Pinky|Finger/i.test(nm)) fingerBoneIds.push(j);
      else bodyBoneIds.push(j);
    }
    const seamAdj = {};
    for (const prim of model.primitives) {
      if (prim.name === 'body' || prim.name === 'head') seamAdj[prim.name] = _buildSeamAdjacency(prim);
    }
    // Compute per-driver bind-to-BlackRain-rest alignment (fixes Ishimura vertical bind arms vs BlackRain 45-deg A-pose!)
    const primaryByName = {
      0: 'Hips', 1: 'Spine', 2: 'Chest', 3: 'Neck', 4: 'Head',
      5: 'Thigh.L', 6: 'Shin.L', 7: 'Foot.L',
      8: 'UpperArm.L', 9: 'Forearm.L', 10: 'Hand.L',
      11: 'Thigh.R', 12: 'Shin.R', 13: 'Foot.R',
      14: 'UpperArm.R', 15: 'Forearm.R', 16: 'Hand.R'
    };
    const nameToIdx = Object.fromEntries(sk.joints.map((n, i) => [n, i]));
    const bindAnchor = new Array(17);
    const deltaQ = Array.from({ length: 17 }, () => new T.Quaternion());
    for (let d = 0; d < 17; d++) {
      const idx = nameToIdx[primaryByName[d]];
      bindAnchor[d] = idx != null ? bindPos[idx].clone() : (typeof rest !== 'undefined' && rest[d] ? rest[d].clone() : new T.Vector3());
    }
    const segPairs = [[5,6],[6,7],[8,9],[9,10],[11,12],[12,13],[14,15],[15,16]];
    if (typeof rest !== 'undefined' && rest.length >= 17) {
      for (const [aD, bD] of segPairs) {
        const brDir = rest[bD].clone().sub(rest[aD]).normalize();
        const ishiDir = bindAnchor[bD].clone().sub(bindAnchor[aD]).normalize();
        if (brDir.lengthSq() > 0.5 && ishiDir.lengthSq() > 0.5) {
          deltaQ[aD].setFromUnitVectors(ishiDir, brDir);
        }
      }
      // Hands inherit forearm alignment delta so wrists stay continuous
      deltaQ[10].copy(deltaQ[9]);
      deltaQ[16].copy(deltaQ[15]);
    }
    _ishimuraData = {
      model, tex: textures, sk, bindPos, bindQuat, localRestPos, localRestQuat,
      bindAnchor, deltaQ,
      hairBoneIds, fingerBoneIds, bodyBoneIds, seamAdj
    };
    root._ishimuraData = _ishimuraData;
    return _ishimuraData;
  }).catch(err => { _ishimuraPromise = null; console.error('Ishimura asset load failed:', err); throw err; });
  return _ishimuraPromise;
}
root.loadIshimuraAssets = loadIshimuraAssets;

const _FRAG_HEADER = [
  'varying float vein;varying float gauze;varying float gauzeSoak;varying vec3 restPos;',
  'uniform float scorch;uniform vec4 damageP[24],amount;uniform float drain[24];uniform float mov;',
  'uniform sampler2D fabric;uniform sampler2D burnMap;',
  'float scatter(vec2 p){return fract(sin(dot(floor(p),vec2(13.312,31.411)))*3123.27);}'
].join('\n') + '\n';

const _FRAG_BODY = [
  'vec3 q=restPos;',
  'vec2 st=q.xy+q.z*vec2(.73,.11);',
  'vec3 soil=texture2D(fabric,st*.83).rgb;',
  'float n=soil.r*2.7;',
  'float blot=texture2D(fabric,st*.24+vec2(.3)).r;',
  'float ripple=texture2D(fabric,st*3.7).g;',
  'float patch09=smoothstep(.025,.40,mudDepth)*smoothstep(.12,.74,mudDepth*.78+n*.43+blot*.37+ripple*.38);',
  'vec3 loam=vec3(.072,.046,.028)*(.51+1.57*n+.71*ripple);',
  'float sheen=pow(1.-abs(dot(normal,normalize(vViewPosition))),2.7);',
  'vec3 wetLight=(.062*sheen+.042*pow(clamp(n+ripple,.0,1.),4.))*vec3(.74,.87,.99);',
  'vec3 coating=loam+wetLight+.83*reflectedLight.directSpecular+.067*outgoingLight;',
  'outgoingLight=mix(outgoingLight,coating,patch09);',
  'vec2 beads=fract(st*vec2(43.,24.)+vec2(0.,mov+n*.44))-.5;',
  'outgoingLight+=vec3(.12,.18,.26)*amount.z*(1.-smoothstep(.007,.088,length(beads)))*blot*2.8;',
  'if(scorch>.0){',
  '  vec3 bTex=texture2D(burnMap,st*3.8).rgb;',
  '  vec3 bFine=texture2D(burnMap,st*11.5).rgb;',
  '  float bDist=length((q-vec3(.04,1.05,-.02))*vec3(1.85,1.45,1.55));',
  '  float bField=scorch*0.26 + bTex.r*0.42 + bFine.r*0.22 - bDist;',
  '  float sootHalo=smoothstep(-0.22,0.18,bField);',
  '  float blisterEdge=smoothstep(0.02,0.22,bField)*(1.0-smoothstep(0.24,0.52,bField))*bTex.g;',
  '  float charCore=smoothstep(0.18,0.56,bField);',
  '  outgoingLight=mix(outgoingLight,outgoingLight*0.32+vec3(0.032,0.024,0.020)*bFine.b,sootHalo*0.72);',
  '  vec3 blisterCol=vec3(0.36,0.055,0.042)*(0.7+0.6*bFine.g)+0.28*reflectedLight.directSpecular;',
  '  outgoingLight=mix(outgoingLight,blisterCol,clamp(blisterEdge*0.92,0.0,0.92));',
  '  float ashFleck=smoothstep(0.68,0.92,bFine.b);',
  '  vec3 charCol=mix(vec3(0.018,0.011,0.008),vec3(0.16,0.14,0.13),ashFleck*0.55)+vec3(0.06,0.012,0.004)*bTex.r+(0.12+0.35*(1.0-ashFleck))*reflectedLight.directSpecular;',
  '  outgoingLight=mix(outgoingLight,charCol,clamp(charCore*0.96,0.0,0.96));',
  '}',
  'if(amount.w>.0)for(int j=0;j<24;j++){',
  '  if(damageP[j].y< -1.)continue;',
  '  vec4 mark=damageP[j];vec3 D=(q-mark.xyz)/mark.w;',
  '  float r=length(D)+.18*(n-.38)+.115*scatter(st*400.);',
  '  float wet=1.-smoothstep(.45,1.25,r);',
  '  outgoingLight=mix(outgoingLight,vec3(.095+.07*n,.003,.005),wet*.9);',
  '  float cut=1.-smoothstep(.15,.48,r);',
  '  outgoingLight=mix(outgoingLight,vec3(.035,.001,.002),cut*.95);',
  '  float trail=max(0.,mark.y-q.y);',
  '  float run=drain[j]*mark.w*3.2;',
  '  if(trail>0.&&trail<run){',
  '    float w=max(.004,mark.w*.34*(1.-trail/max(.001,run)));',
  '    float d2=length(q.xz-mark.xz);',
  '    float strm=(1.-smoothstep(w*.45,w*1.35,d2))*(1.-trail/max(.001,run));',
  '    outgoingLight=mix(outgoingLight,vec3(.11+.08*n,.003,.005),strm*.82);',
  '  }',
  '}',
  'if(scarShade.x>.01){',
  '  float sc=clamp(scarShade.x,0.,1.),dp=clamp(scarShade.y,0.,1.);',
  '  vec3 raw=mix(vec3(.13,.008,.009),vec3(.045,.002,.004),dp)*(.75+.5*n);',
  '  outgoingLight=mix(outgoingLight,raw+.15*reflectedLight.directSpecular,sc*.92);',
  '}',
  'if(vein>.04){',
  '  float line=smoothstep(.08,.62,vein);',
  '  float gloss=.019+.075*pow(max(0.,1.-abs(dot(normal,normalize(vViewPosition)))),3.);',
  '  outgoingLight=mix(outgoingLight,vec3(.11+.092*n,.003,.005)+gloss*reflectedLight.directSpecular*5.,line*.94);',
  '}',
  'if(gauze>.02){',
  '  float cover=smoothstep(.05,.42,gauze);',
  '  float wx=restPos.x+restPos.z*.83,wy=restPos.y;',
  '  float warp=smoothstep(.18,.82,.5+.5*sin(wx*560.));',
  '  float weft=smoothstep(.18,.82,.5+.5*sin(wy*560.+1.3));',
  '  float weave=mix(warp,weft,step(.5,fract(wx*89.)));',
  '  float strip=smoothstep(.0,.22,abs(fract(wy*11.5+(restPos.x+restPos.z)*2.2)-.5));',
  '  vec3 gz=mix(vec3(.70,.68,.62),vec3(.91,.89,.83),weave)*(.90+.10*strip);',
  '  gz*=.93+.07*scatter(st*520.);',
  '  float gd=smoothstep(.02,.85,mudDepth)*(.72+.28*n);',
  '  gz=mix(gz,vec3(.20,.135,.075)*(.7+.6*n),clamp(gd,0.,.88));',
  '  float sk=clamp(gauzeSoak,0.,1.);',
  '  float soak=smoothstep(.04,.62,sk*(.78+.34*gauze)+.10*(weave-.5)*sk);',
  '  vec3 soaked=mix(vec3(.12,.006,.007),vec3(.05,.002,.003),smoothstep(.35,1.,sk));',
  '  gz=mix(gz,soaked*(.85+.3*weave),soak*.94);',
  '  float gg=.05*pow(max(0.,1.-abs(dot(normal,normalize(vViewPosition)))),3.);',
  '  outgoingLight=mix(outgoingLight,gz+gg*reflectedLight.directSpecular*soak*4.,cover);',
  '}',
  '#include <opaque_fragment>'
].join('\n');

function makeIshimuraMaterial(primName, texSet, sharedVars) {
  if (primName === 'hair') {
    return new T.MeshStandardMaterial({
      color: 0xffffff,
      map: texSet.hairBase,
      roughness: 0.92,
      metalness: 0.0,
      transparent: true,
      alphaTest: 0.16,
      depthWrite: false,
      side: T.DoubleSide
    });
  }
  const cfg = { color: 0xffffff, side: T.DoubleSide, roughness: 0.78, metalness: 0.08 };
  if (primName === 'body') {
    cfg.map = texSet.bodyBase;
    cfg.normalMap = texSet.bodyNormal;
    cfg.normalScale = new T.Vector2(0.95, 0.95);
    cfg.roughnessMap = texSet.bodyMR;
    cfg.metalness = 0.10;
  } else if (primName === 'head') {
    cfg.map = texSet.headBase;
    cfg.roughnessMap = texSet.headMR;
    cfg.metalness = 0.04;
    cfg.roughness = 0.72;
  } else {
    cfg.color = 0x1b1512;
    cfg.roughness = 0.9;
    cfg.metalness = 0.0;
  }
  const mat = new T.MeshStandardMaterial(cfg);
  const vars = sharedVars || {
    scorch: { value: 0 },
    drain: { value: new Float32Array(24) },
    damageP: { value: Array.from({ length: 24 }, () => new T.Vector4(0, -2, 0, 0.001)) },
    amount: { value: new T.Vector4() },
    mov: { value: 0 },
    fabric: { value: typeof window.tex === 'function' ? window.tex('Ground048') : null },
    burnMap: { value: typeof getBurnTex === 'function' ? getBurnTex() : null }
  };
  mat.userData.vars = vars;
  mat.customProgramCacheKey = () => 'ishimura-028-' + primName;
  mat.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, vars);
    if (typeof surfaceShader === 'function') surfaceShader(shader);
    if (!shader.vertexShader.includes('mudDepth') && typeof clayVarying === 'function') clayVarying(shader);
    shader.vertexShader =
      'attribute float runoff;attribute float bandage;attribute float bandageSoak;varying float vein;varying float gauze;varying float gauzeSoak;varying vec3 restPos;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nrestPos=position;vein=runoff;gauze=bandage;gauzeSoak=bandageSoak;');
    shader.fragmentShader = _FRAG_HEADER + shader.fragmentShader.replace('#include <opaque_fragment>', _FRAG_BODY);
  };
  mat.needsUpdate = true;
  return mat;
}


function reweightIshimuraExtras(meshes, bones) {
  const index = Object.fromEntries(bones.map((b, i) => [b.name, i]));
  const clavL = index['Clavicle.L'], clavR = index['Clavicle.R'];
  const spineMid = index['SpineMid'], neckMid = index['NeckMid'];
  const toeL = index['Toe.L'], toeR = index['Toe.R'];
  const id = Object.fromEntries(bones.map((b, i) => [b.name, i]));
  const body = meshes.body;
  if (!body) return;
  const g = body.geometry;
  const pos = g.attributes.position, si = g.attributes.skinIndex, sw = g.attributes.skinWeight;
  if (!si || !sw) return;
  const chest = id['Chest'], spine = id['Spine'], hips = id['Hips'], neck = id['Neck'];
  const ual = id['UpperArm.L'], uar = id['UpperArm.R'];
  const fl = id['Foot.L'], fr = id['Foot.R'];
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    let dom = si.getX(i), domW = sw.getX(i);
    for (let k = 1; k < 4; k++) {
      const w = sw.getComponent(i, k);
      if (w > domW) { domW = w; dom = si.getComponent(i, k); }
    }
    const replaceWeakest = (bone, amount) => {
      if (bone == null || amount <= 0.02) return;
      let weak = 0, ww = sw.getX(i);
      for (let k = 1; k < 4; k++) {
        const w = sw.getComponent(i, k);
        if (w < ww) { ww = w; weak = k; }
      }
      const take = Math.min(amount, domW * 0.55);
      // reduce dominant
      for (let k = 0; k < 4; k++) {
        if (si.getComponent(i, k) === dom) {
          sw.setComponent(i, k, Math.max(0, sw.getComponent(i, k) - take));
          break;
        }
      }
      si.setComponent(i, weak, bone);
      sw.setComponent(i, weak, take + ww * 0.15);
    };
    if ((dom === ual || dom === chest) && y > 1.24 && y < 1.46 && x < -0.06 && x > -0.22) {
      replaceWeakest(clavL, 0.45 * clamp((y - 1.24) / 0.12, 0, 1));
    } else if ((dom === uar || dom === chest) && y > 1.24 && y < 1.46 && x > 0.06 && x < 0.22) {
      replaceWeakest(clavR, 0.45 * clamp((y - 1.24) / 0.12, 0, 1));
    } else if ((dom === spine || dom === hips) && y > 1.02 && y < 1.16 && Math.abs(x) < 0.12) {
      replaceWeakest(spineMid, 0.42);
    } else if ((dom === neck || dom === chest) && y > 1.34 && y < 1.50 && Math.abs(x) < 0.08) {
      replaceWeakest(neckMid, 0.38);
    } else if (dom === fl && z < -0.02 && y < 0.16) {
      replaceWeakest(toeL, 0.62);
    } else if (dom === fr && z < -0.02 && y < 0.16) {
      replaceWeakest(toeR, 0.62);
    }
  }
  si.needsUpdate = true; sw.needsUpdate = true;
  body.normalizeSkinWeights();
}

function buildIshimuraHero(rootGrp, r, isClone) {
  const data = _ishimuraData;
  if (!data) return null;
  const { model, tex: texSet, sk, bindPos, bindQuat, localRestPos, localRestQuat, hairBoneIds, fingerBoneIds, bodyBoneIds, seamAdj } = data;

  const bones = sk.joints.map((name, i) => {
    const b = new T.Bone();
    b.name = name;
    b.position.copy(localRestPos[i]);
    b.quaternion.copy(localRestQuat[i]);
    return b;
  });
  for (let i = 0; i < bones.length; i++) {
    const pIdx = sk.parents[i];
    (pIdx < 0 ? rootGrp : bones[pIdx]).add(bones[i]);
  }
  // Extra anatomical bones (clavicles, mid-spine, mid-neck, toes) so Ishimura is driven
  // with at least the same articulated chain Classic Ethan uses.
  const extraBones = [];
  const boneByName = Object.fromEntries(bones.map(b => [b.name, b]));
  function addExtra(name, parentName, px, py, pz) {
    const b = new T.Bone();
    b.name = name;
    b.position.set(px, py, pz);
    const parent = boneByName[parentName] || rootGrp;
    parent.add(b);
    bones.push(b);
    boneByName[name] = b;
    extraBones.push(b);
    return b;
  }
  const chestB = boneByName['Chest'], hipsB = boneByName['Hips'], neckB = boneByName['Neck'], headB = boneByName['Head'];
  const uaL = boneByName['UpperArm.L'], uaR = boneByName['UpperArm.R'];
  const ftL = boneByName['Foot.L'], ftR = boneByName['Foot.R'];
  if (chestB && uaL) addExtra('Clavicle.L', 'Chest', (uaL.position.x) * 0.45, 0.08, 0.01);
  if (chestB && uaR) addExtra('Clavicle.R', 'Chest', (uaR.position.x) * 0.45, 0.08, 0.01);
  addExtra('SpineMid', 'Hips', 0, 0.08, -0.004);
  addExtra('NeckMid', 'Neck', 0, 0.03, -0.01);
  if (ftL) addExtra('Toe.L', 'Foot.L', 0, -0.02, -0.11);
  if (ftR) addExtra('Toe.R', 'Foot.R', 0, -0.02, -0.11);
  rootGrp.updateMatrixWorld(true);
  const skeleton = new T.Skeleton(bones);

  const sharedVars = {
    scorch: { value: 0 },
    drain: { value: new Float32Array(24) },
    damageP: { value: Array.from({ length: 24 }, () => new T.Vector4(0, -2, 0, 0.001)) },
    amount: { value: new T.Vector4() },
    mov: { value: 0 },
    fabric: { value: typeof window.tex === 'function' ? window.tex('Ground048') : null },
    burnMap: { value: typeof getBurnTex === 'function' ? getBurnTex() : null }
  };

  const meshes = {};
  const geos = {};
  for (const prim of model.primitives) {
    const g = IshimuraModel.toGeometry(T, prim);
    g.userData.driverTable = sk.driver;
    if (seamAdj[prim.name]) g.userData.ishimuraAdj = seamAdj[prim.name];
    const mat = makeIshimuraMaterial(prim.name, texSet, prim.name === 'hair' ? null : sharedVars);
    const mesh = new T.SkinnedMesh(g, mat);
    mesh.name = 'ishimura_' + prim.name;
    mesh.frustumCulled = false;
    mesh.castShadow = !isClone && prim.name !== 'hair';
    mesh.receiveShadow = true;
    rootGrp.add(mesh);
    mesh.bind(skeleton);
    mesh.normalizeSkinWeights();
    meshes[prim.name] = mesh;
    geos[prim.name] = g;
  }
  reweightIshimuraExtras(meshes, bones);

  const morphIndex = {};
  for (const name of ['head', 'body', 'scalp']) {
    const m = meshes[name];
    const map = {};
    if (m && m.geometry && m.geometry.morphAttributes && m.geometry.morphAttributes.position) {
      m.geometry.morphAttributes.position.forEach((attr, idx) => { map[attr.name] = idx; });
    }
    morphIndex[name] = map;
  }

  const headAnchor = group(r[4], 0, 0.027, -0.013);
  const dummyU = {
    bruises: { value: new T.Vector3() },
    faceHit: { value: new T.Vector2(-1, -1) },
    mimic: { value: new T.Vector4() },
    emotion: { value: new T.Vector4() }
  };
  headAnchor.userData.face = { mesh: meshes.head, U: dummyU, isIshimura: true };
  if (typeof buildInternalSkull === 'function') buildInternalSkull(headAnchor);
  if (typeof attachKoreanHairToIshimura === 'function') attachKoreanHairToIshimura({ head: headAnchor, ishimuraMeshes: meshes });

  const rootBone = bones.find(b => b.name === 'Root');
  if (rootBone) rootBone.scale.setScalar(0.92);
  rootGrp.userData.ishimuraScale = 0.92;

  const arm = {
    sk: skeleton,
    bones,
    isIshimura: true,
    driver: sk.driver,
    parents: sk.parents,
    bindPos,
    bindQuat,
    bindAnchor: data.bindAnchor,
    deltaQ: data.deltaQ,
    localRestPos,
    localRestQuat,
    hairBoneIds,
    fingerBoneIds,
    bodyBoneIds,
    worldPos: bones.map(() => new T.Vector3()),
    worldQuat: bones.map(() => new T.Quaternion()),
    hairVel: new T.Vector3(),
    hairOff: new T.Vector3(),
    morphIndex
  };

  return {
    skin: meshes.body,
    baseGeo: geos.body,
    head: headAnchor,
    arm,
    driverTable: sk.driver,
    ishimuraMeshes: meshes,
    ishimuraGeos: geos,
    ishimuraVars: sharedVars
  };
}
root.buildIshimuraHero = buildIshimuraHero;

const _invQ = new T.Quaternion();
const _tmpQ = new T.Quaternion();
const _hairEuler = new T.Euler(0, 0, 0, 'YXZ');
const _fingerEuler = new T.Euler(0, 0, 0, 'XYZ');

function driveIshimuraRig(f, a, act, guard, load, hit, breathe, mood) {
  const arm = f.arm;
  if (!arm || !arm.isIshimura) return;
  const { r } = f;
  const { bones, driver, parents, bindPos, bindQuat, bindAnchor, deltaQ, localRestPos, localRestQuat, hairBoneIds, fingerBoneIds, bodyBoneIds, worldPos, worldQuat } = arm;
  const dead = a.hp <= 0;
  const effQ = _tmpQ;

  for (let idx = 0; idx < bodyBoneIds.length; idx++) {
    const j = bodyBoneIds[idx];
    const d = driver[j];
    const joint = r[d];
    const pIdx = parents[j];
    effQ.multiplyQuaternions(joint.quaternion, deltaQ[d]);
    worldQuat[j].multiplyQuaternions(effQ, bindQuat[j]);
    worldPos[j].subVectors(bindPos[j], bindAnchor[d]).applyQuaternion(effQ).add(joint.position);
    const b = bones[j];
    if (pIdx < 0) {
      b.position.copy(worldPos[j]);
      b.quaternion.copy(worldQuat[j]);
    } else {
      _invQ.copy(worldQuat[pIdx]).invert();
      b.position.subVectors(worldPos[j], worldPos[pIdx]).applyQuaternion(_invQ);
      b.quaternion.multiplyQuaternions(_invQ, worldQuat[j]);
    }
  }

  const holdingRifle = !dead && !guard && !a.lostGun;
  const holdingKnife = !dead && !!guard && !!a.knife;
  const baseCurl = dead ? 0.22 : (holdingRifle || holdingKnife) ? 0.88 : (f.treat > 0.2 ? 0.12 : 0.34);
  const srcClip = f._ishimuraClipMeta;
  const useSrcFingers = !dead && !holdingRifle && !holdingKnife && _ishimuraSourceLocals && srcClip && srcClip.fingerOffset != null;

  for (let idx = 0; idx < fingerBoneIds.length; idx++) {
    const j = fingerBoneIds[idx];
    const b = bones[j];
    b.position.copy(localRestPos[j]);
    const pIdx = parents[j];
    if (useSrcFingers && idx < 30) {
      const o = srcClip.fingerOffset + idx * 4;
      _tmpQ.set(
        _ishimuraSourceLocals[o] / 32767,
        _ishimuraSourceLocals[o + 1] / 32767,
        _ishimuraSourceLocals[o + 2] / 32767,
        _ishimuraSourceLocals[o + 3] / 32767
      ).normalize();
      b.quaternion.copy(_tmpQ);
    } else {
      const isThumb = /Thumb/i.test(b.name);
      const isPh1 = /1\./.test(b.name);
      const curl = baseCurl * (isThumb ? 0.55 : isPh1 ? 0.72 : 0.95);
      _fingerEuler.set(curl * 0.65, 0, 0);
      _tmpQ.setFromEuler(_fingerEuler);
      b.quaternion.multiplyQuaternions(localRestQuat[j], _tmpQ);
    }
    worldQuat[j].multiplyQuaternions(worldQuat[pIdx], b.quaternion);
    worldPos[j].copy(b.position).applyQuaternion(worldQuat[pIdx]).add(worldPos[pIdx]);
  }

  const dtStep = Math.min(0.033, Math.max(0.001, typeof dt !== 'undefined' ? dt : 0.016));
  const g = f.gait;
  const tNow = typeof now !== 'undefined' ? now : 0;
  const fx = 0.08 * (g?.turn || 0) + 0.03 * Math.sin(tNow * 3.1);
  const fy = -0.14 * (g?.impact || 0);
  const fz = 0.12 * (g?.lean || 0) + 0.04 * (hit || 0);
  if (f._lastIshimuraHeadQ) {
    _tmpQ.copy(f._lastIshimuraHeadQ).invert().multiply(r[4].quaternion);
    arm.hairVel.x += clamp(_tmpQ.y * 2.2 + _tmpQ.z * 1.8, -0.4, 0.4);
    arm.hairVel.z += clamp(_tmpQ.x * 1.8, -0.35, 0.35);
  }
  if (!f._lastIshimuraHeadQ) f._lastIshimuraHeadQ = new T.Quaternion();
  f._lastIshimuraHeadQ.copy(r[4].quaternion);
  const damp = Math.exp(-12 * dtStep);
  arm.hairVel.x = (arm.hairVel.x + (fx - arm.hairOff.x * 48) * dtStep) * damp;
  arm.hairVel.y = (arm.hairVel.y + (fy - arm.hairOff.y * 48) * dtStep) * damp;
  arm.hairVel.z = (arm.hairVel.z + (fz - arm.hairOff.z * 48) * dtStep) * damp;
  arm.hairOff.addScaledVector(arm.hairVel, dtStep).clampLength(0, 0.14);

  for (let idx = 0; idx < hairBoneIds.length; idx++) {
    const j = hairBoneIds[idx];
    const b = bones[j];
    const pIdx = parents[j];
    b.position.copy(localRestPos[j]);
    const depth = /_3$/.test(b.name) ? 1.0 : /_2$/.test(b.name) ? 0.55 : 0.2;
    _hairEuler.set(arm.hairOff.z * depth, 0, arm.hairOff.x * depth);
    _tmpQ.setFromEuler(_hairEuler);
    b.quaternion.multiplyQuaternions(localRestQuat[j], _tmpQ);
    worldQuat[j].multiplyQuaternions(worldQuat[pIdx], b.quaternion);
    worldPos[j].copy(b.position).applyQuaternion(worldQuat[pIdx]).add(worldPos[pIdx]);
  }

  // Drive added anatomical bones from neighbouring joints with delayed follow-through.
  const byName = arm._boneByName || (arm._boneByName = Object.fromEntries(bones.map(b => [b.name, b])));
  const gtw = f.gait;
  const sway = (gtw && gtw.twist) || 0;
  const clavL = byName['Clavicle.L'], clavR = byName['Clavicle.R'];
  if (clavL) { clavL.rotation.z = -0.08 * sway; clavL.rotation.y = -0.06 * sway; }
  if (clavR) { clavR.rotation.z = -0.08 * sway; clavR.rotation.y = 0.06 * sway; }
  const spineMid = byName['SpineMid'];
  if (spineMid) spineMid.rotation.y = 0.04 * sway;
  const neckMid = byName['NeckMid'];
  if (neckMid && r[4]) neckMid.rotation.y = r[4].rotation.y * 0.35;
  const rollL = gtw && gtw.feet ? (gtw.feet[0].roll || 0) : 0;
  const rollR = gtw && gtw.feet ? (gtw.feet[1].roll || 0) : 0;
  if (byName['Toe.L']) byName['Toe.L'].rotation.x = rollL * 0.55;
  if (byName['Toe.R']) byName['Toe.R'].rotation.x = rollR * 0.55;
}
root.driveIshimuraRig = driveIshimuraRig;

function emoteIshimura(a, f) {
  if (!f || !f.isIshimura || !f.ishimuraMeshes) return;
  const meshes = f.ishimuraMeshes;
  const headM = meshes.head;
  if (!headM || !headM.morphTargetInfluences) return;
  const mapH = f.arm?.morphIndex?.head || {};
  const mapB = f.arm?.morphIndex?.body || {};
  const mapS = f.arm?.morphIndex?.scalp || {};

  let i = typeof expression === 'function' ? expression() : 0;
  const _fo = (a === p && typeof window !== 'undefined') ? window._labFaceOverride : null;
  if (_fo === 'calm') i = 0; else if (_fo === 'pain') i = 3; else if (_fo === 'angry') i = 1; else if (_fo === 'fear') i = 5; else if (_fo === 'tired') i = 8; else if (_fo === 'blink') i = 7;
  const panic = i === 5, cry = i === 4, ache = i === 3 || i === 6, shock = panic || i === 2, resting = i === 8;
  const tNow = typeof now !== 'undefined' ? now : 0;
  const sob = 0.5 + 0.5 * Math.sin(tNow * 7 + Math.sin(tNow * 3));
  const tension = ache ? 1 : cry ? 0.83 : shock ? 0.57 : i === 1 ? 0.26 : 0;
  const screaming = a._screamUntil && tNow < a._screamUntil;
  const screamOpen = screaming ? (a._screamAmp || 0.88) * (0.75 + 0.25 * Math.sin(tNow * 19)) : 0;
  const agonyOpen = a.agony?.active ? (0.72 + 0.28 * Math.sin(tNow * 11)) : 0;
  const coldShiver = (a.cold || 0) > 42 ? 0.22 * Math.abs(Math.sin(tNow * 24)) : 0;
  const deadSlack = (a.hp <= 0 || a.dead) && !a.agony?.active;
  const exhale = (f.gait?.effort || 0) * (0.11 + 0.12 * Math.cos(f.gait?.breath || 0));

  const jaw = deadSlack ? 0.34 : Math.max(
    panic ? 0.65 + sob * 0.25 : i === 6 ? 0.88 : ache ? 0.38 + sob * 0.25 : cry ? 0.18 + 0.42 * sob : shock ? 0.28 + sob * 0.16 : resting ? 0.12 : 0.02 + exhale,
    screamOpen, agonyOpen, coldShiver
  );
  const mouthO = clamp((shock ? 0.55 : panic ? 0.7 : 0) + screamOpen * 0.5, 0, 1);
  const grimace = clamp(tension * 0.85 + (ache ? 0.25 : 0) + screamOpen * 0.35, 0, 1);
  const frown = clamp((cry ? 0.85 : ache ? 0.65 : i === 1 ? 0.28 : 0), 0, 1);
  const smile = resting ? 0.35 : 0;
  const cheekRaise = clamp(grimace * 0.65 + smile * 0.5, 0, 1);
  const cheekHollow = clamp(jaw * 0.35 + ((a.cold || 0) > 45 ? 0.25 : 0), 0, 0.7);
  const lipsPress = clamp((i === 1 ? 0.35 : 0) * (1 - jaw), 0, 0.7);

  const lerpK = 1 - Math.exp(-Math.max(0.001, typeof dt !== 'undefined' ? dt : 0.016) * 12);
  const setM = (mesh, map, name, val) => {
    const idx = map[name];
    if (idx == null || !mesh?.morphTargetInfluences) return;
    mesh.morphTargetInfluences[idx] = mix(mesh.morphTargetInfluences[idx] || 0, clamp(val, 0, 1), lerpK);
  };

  const blinkCycle = (tNow % 4.6);
  const blink = deadSlack ? 1 : (blinkCycle > 4.28 && blinkCycle < 4.46 ? Math.sin((blinkCycle - 4.28) / 0.18 * Math.PI) : 0);
  const lid = Math.max(blink, deadSlack ? 0.92 : 0, ache ? 0.28 : 0, cry ? 0.22 : 0);
  setM(headM, mapH, 'blink', lid);
  setM(headM, mapH, 'jaw_open', jaw);
  setM(headM, mapH, 'mouth_O', mouthO);
  setM(headM, mapH, 'grimace', grimace);
  setM(headM, mapH, 'frown_L', frown);
  setM(headM, mapH, 'frown_R', frown);
  setM(headM, mapH, 'smile_L', smile);
  setM(headM, mapH, 'smile_R', smile);
  setM(headM, mapH, 'cheek_raise_L', cheekRaise);
  setM(headM, mapH, 'cheek_raise_R', cheekRaise);
  setM(headM, mapH, 'cheek_hollow', cheekHollow);
  setM(headM, mapH, 'lips_press', lipsPress);
  setM(meshes.body, mapB, 'jaw_open', jaw);
  setM(meshes.scalp, mapS, 'cheek_raise_L', cheekRaise);
  setM(meshes.scalp, mapS, 'cheek_raise_R', cheekRaise);

  const shiver = cry ? 0.065 * sob : ache ? 0.042 * Math.sin(6 * tNow) : panic ? 0.03 * Math.sin(tNow * 14) : 0.004 * Math.sin(tNow);
  if (f.r && f.r[4]) {
    f.r[4].rotateX(shiver - (cry ? 0.08 : 0));
    f.r[4].rotateZ(ache ? 0.09 : cry ? -0.05 : 0);
  }
}
root.emoteIshimura = emoteIshimura;

const _sampleBuf = { pos: new Float32Array(51), quat: new Float32Array(68), footRoll: new Float32Array(2) };
const _mmQ = new T.Quaternion();
const _mmP = new T.Vector3();
const _idQ = new T.Quaternion();

function _selectIshimuraClip(a, f, st) {
  const stance = a.stance || 0;
  const prevStance = st.lastStance ?? stance;
  if (stance !== prevStance) {
    const key = (prevStance === 0 ? 'stand' : prevStance === 1 ? 'crouch' : 'prone') + '_to_' +
                (stance === 0 ? 'stand' : stance === 1 ? 'crouch' : 'prone');
    if (typeof IshimuraAnims !== 'undefined' && IshimuraAnims.clips[key]) {
      st.transClip = key;
      st.transT = 0;
    }
    st.lastStance = stance;
  }
  if (st.transClip) {
    const c = IshimuraAnims.clips[st.transClip];
    if (c && st.transT < c.duration * 0.92) return { name: st.transClip, rate: 1.0, isTrans: true };
    st.transClip = null;
  }

  const walk = f.walk || 0;
  const run = f.rush || 0;
  const moving = walk > 0.08;
  const peek = a._peek || 0;
  const peekSuf = peek < -0.25 ? '_peek_left' : peek > 0.25 ? '_peek_right' : '';

  const curYaw = a.facing ?? a.yaw ?? 0;
  let dyaw = curYaw - (st.lastYaw ?? curYaw);
  while (dyaw > Math.PI) dyaw -= Math.PI * 2;
  while (dyaw < -Math.PI) dyaw += Math.PI * 2;
  st.lastYaw = curYaw;
  const yawRate = dyaw / Math.max(0.008, typeof dt !== 'undefined' ? dt : 0.016);

  if (stance === 2) {
    if (!moving) return { name: peekSuf ? 'prone' + peekSuf : 'prone_idle', rate: 1.0 };
    if (walk > 0.72) return { name: 'prone_fast', rate: clamp(walk * 1.15, 0.7, 1.35) };
    if (walk > 0.35) return { name: 'prone_medium', rate: clamp(walk * 1.25, 0.65, 1.3) };
    return { name: 'prone_slow', rate: clamp(walk * 1.8, 0.6, 1.2) };
  }
  if (stance === 1) {
    if (!moving) return { name: peekSuf ? 'crouch' + peekSuf : 'crouch_idle', rate: 1.0 };
    if (run > 0.4 || walk > 0.78) return { name: 'crouch_fast' + peekSuf, rate: clamp(walk * 1.1, 0.75, 1.35) };
    if (walk > 0.38) return { name: 'crouch_medium' + peekSuf, rate: clamp(walk * 1.15, 0.7, 1.25) };
    return { name: 'crouch_slow' + peekSuf, rate: clamp(walk * 1.6, 0.6, 1.2) };
  }
  if (!moving) {
    if (Math.abs(yawRate) > 1.35 && !peekSuf) {
      return { name: yawRate > 0 ? 'turn_left' : 'turn_right', rate: clamp(Math.abs(yawRate) * 0.45, 0.75, 1.4) };
    }
    if ((a.cold || 0) > 45 && !peekSuf && !a.aim) return { name: 'idle_shiver', rate: 1.0 };
    return { name: peekSuf ? 'stand' + peekSuf : 'stand_idle', rate: 1.0 };
  }
  if (run > 0.35 || a.running) return { name: 'stand_run' + peekSuf, rate: clamp(0.85 + walk * 0.35, 0.8, 1.35) };
  if (walk > 0.55) return { name: 'stand_medium' + peekSuf, rate: clamp(walk * 1.1, 0.7, 1.3) };
  if (a.alert > 0 || (a.fear || 0) > 30) return { name: 'cautious_walk', rate: clamp(walk * 1.4, 0.65, 1.25) };
  return { name: 'stand_slow' + peekSuf, rate: clamp(walk * 1.5, 0.6, 1.2) };
}

function _motionMatchTime(clipName, r) {
  const c = IshimuraAnims.decode(clipName);
  if (!c || !c.loop || c.frames < 4) return 0;
  let bestFrame = 0, bestCost = Infinity;
  const keyJoints = [0, 5, 6, 7, 11, 12, 13];
  const strideStep = Math.max(1, Math.floor(c.frames / 24));
  for (let fr = 0; fr < c.frames; fr += strideStep) {
    let cost = 0;
    const base = fr * 51;
    for (let k = 0; k < keyJoints.length; k++) {
      const j = keyJoints[k];
      const dx = c.pos[base + j * 3] - r[j].position.x;
      const dy = c.pos[base + j * 3 + 1] - r[j].position.y;
      const dz = c.pos[base + j * 3 + 2] - r[j].position.z;
      cost += (dx * dx + dy * dy + dz * dz) * (j === 0 ? 2.0 : 1.0);
    }
    if (cost < bestCost) { bestCost = cost; bestFrame = fr; }
  }
  return bestFrame / c.fps;
}

function applyIshimuraLocomotion(a, f, r, stride, guard, flat, low, walk, sprint) {
  if (!a || !f || !r || !f.hero || f.isClone || a.hp <= 0 || a.dead) return;
  if (typeof IshimuraAnims === 'undefined') return;
  if (a.climb || a.vault > 0 || a.out > 0 || a.captive || a.agony?.active || a._rpManual || f.treat > 0.25) return;

  const st = f._ishiLoco || (f._ishiLoco = {
    clip: null, t: 0, lastStance: a.stance || 0, lastYaw: a.facing ?? a.yaw ?? 0,
    transClip: null, transT: 0,
    inertP: r.map(() => new T.Vector3()),
    inertQ: r.map(() => new T.Quaternion()),
    inertW: 0
  });

  const dtStep = Math.min(0.05, Math.max(0.001, typeof dt !== 'undefined' ? dt : 0.016));
  const pick = _selectIshimuraClip(a, f, st);
  if (!pick || !IshimuraAnims.clips[pick.name]) return;

  if (pick.name !== st.clip) {
    const prevP = r.map(b => b.position.clone());
    const prevQ = r.map(b => b.quaternion.clone());
    st.clip = pick.name;
    st.t = pick.isTrans ? 0 : _motionMatchTime(pick.name, r);
    const nextSample = IshimuraAnims.sample(st.clip, st.t, _sampleBuf);
    if (nextSample) {
      for (let j = 0; j < 17; j++) {
        _mmP.set(nextSample.pos[j * 3], nextSample.pos[j * 3 + 1], nextSample.pos[j * 3 + 2]);
        _mmQ.set(nextSample.quat[j * 4], nextSample.quat[j * 4 + 1], nextSample.quat[j * 4 + 2], nextSample.quat[j * 4 + 3]).normalize();
        st.inertP[j].subVectors(prevP[j], _mmP);
        st.inertQ[j].copy(_mmQ).invert().premultiply(prevQ[j]);
      }
      st.inertW = 1.0;
    }
  }

  st.t += dtStep * (pick.rate || 1.0);
  if (pick.isTrans) st.transT += dtStep;
  const sample = IshimuraAnims.sample(st.clip, st.t, _sampleBuf);
  if (!sample) return;

  if (st.inertW > 0.001) {
    st.inertW *= Math.exp(-11.5 * dtStep);
    if (st.inertW < 0.002) st.inertW = 0;
  }

  const slMeta = IshimuraAnims.meta?.sourceLocals?.clips?.[st.clip];
  if (slMeta && _ishimuraSourceLocals) {
    const cMeta = IshimuraAnims.clips[st.clip];
    const u = cMeta.loop ? ((st.t % cMeta.duration) + cMeta.duration) % cMeta.duration : clamp(st.t, 0, cMeta.duration);
    const fr = Math.min(slMeta.frames - 1, Math.floor(u * cMeta.fps));
    f._ishimuraClipMeta = { fingerOffset: (slMeta.offset + fr * 48 + 18) * 4 };
  } else {
    f._ishimuraClipMeta = null;
  }

  const keepArms = (!guard && !a.lostGun) || a.aim || a.reload > 0 || a.swing > 0 || a.knife;
  const baseW = f.isIshimura ? 0.82 : 0.55;

  for (let j = 0; j < 17; j++) {
    const isArm = (j >= 8 && j <= 10) || (j >= 14 && j <= 16);
    if (isArm && keepArms) continue;
    const isFoot = (j === 7 || j === 13);
    const w = (isFoot && stride && walk > 0.1) ? baseW * 0.35 : baseW;

    _mmP.set(sample.pos[j * 3], sample.pos[j * 3 + 1], sample.pos[j * 3 + 2]);
    _mmQ.set(sample.quat[j * 4], sample.quat[j * 4 + 1], sample.quat[j * 4 + 2], sample.quat[j * 4 + 3]).normalize();

    if (st.inertW > 0) {
      _mmP.addScaledVector(st.inertP[j], st.inertW);
      _tmpQ.copy(_idQ).slerp(st.inertQ[j], st.inertW);
      _mmQ.premultiply(_tmpQ).normalize();
    }

    r[j].position.lerp(_mmP, w);
    r[j].quaternion.slerp(_mmQ, w);

    if (isFoot && sample.footRoll) {
      const rollDeg = sample.footRoll[j === 7 ? 0 : 1] || 0;
      const rollRad = clamp(rollDeg * (Math.PI / 180), -0.45, 0.55);
      r[j].rotateX(rollRad * 0.32 * w);
    }
  }
}
root.applyIshimuraLocomotion = applyIshimuraLocomotion;

function sampleIshimuraRpPose(clipName, uSec, r, f) {
  if (typeof IshimuraAnims === 'undefined' || !IshimuraAnims.clips[clipName]) return false;
  const sample = IshimuraAnims.sample(clipName, uSec, _sampleBuf);
  if (!sample) return false;
  for (let j = 0; j < 17; j++) {
    r[j].position.set(sample.pos[j * 3], sample.pos[j * 3 + 1], sample.pos[j * 3 + 2]);
    r[j].quaternion.set(sample.quat[j * 4], sample.quat[j * 4 + 1], sample.quat[j * 4 + 2], sample.quat[j * 4 + 3]).normalize();
  }
  const slMeta = IshimuraAnims.meta?.sourceLocals?.clips?.[clipName];
  if (slMeta && _ishimuraSourceLocals && f) {
    const cMeta = IshimuraAnims.clips[clipName];
    const u = cMeta.loop ? ((uSec % cMeta.duration) + cMeta.duration) % cMeta.duration : clamp(uSec, 0, cMeta.duration);
    const fr = Math.min(slMeta.frames - 1, Math.floor(u * cMeta.fps));
    f._ishimuraClipMeta = { fingerOffset: (slMeta.offset + fr * 48 + 18) * 4 };
  }
  if (f && f.gun) f.gun.visible = false;
  return true;
}
root.sampleIshimuraRpPose = sampleIshimuraRpPose;

function _disposeHeroRig(f) {
  if (!f) return;
  if (typeof releaseWounds === 'function') releaseWounds(f);
  for (const c of f.caps || []) { if (c.parent) c.parent.remove(c); if (c.geometry) c.geometry.dispose(); }
  for (const b of f.capBones || []) { if (b.parent) b.parent.remove(b); }
  if (f.root && f.root.parent) f.root.parent.remove(f.root);
  if (f.isIshimura && f.ishimuraMeshes) {
    for (const m of Object.values(f.ishimuraMeshes)) {
      if (m.geometry) m.geometry.dispose();
      if (m.material && typeof m.material.dispose === 'function') m.material.dispose();
    }
  }
}

async function rebuildHeroModel() {
  const wantIshi = prefs.ethanModel === 'ishimura';
  if (wantIshi && !_ishimuraData) {
    try {
      await loadIshimuraAssets();
    } catch (err) {
      console.error('Failed to load Ishimura model:', err);
      prefs.ethanModel = 'classic';
      if (typeof preferences === 'function') preferences();
      return false;
    }
  }
  if (typeof player !== 'undefined' && player && typeof city !== 'undefined' && city) {
    const alreadyMatches = !!player.isIshimura === wantIshi;
    if (!alreadyMatches) {
      const prevParent = player.root.parent || city;
      const prevPos = player.root.position.clone();
      const prevRotY = player.root.rotation.y;
      _disposeHeroRig(player);
      if (typeof patches !== 'undefined' && Array.isArray(patches)) patches.length = 0;
      if (typeof _lowerSuitIdx !== 'undefined') _lowerSuitIdx = null;
      player = person(true);
      player.root.position.copy(prevPos);
      player.root.rotation.y = prevRotY;
      prevParent.add(player.root);
      if (typeof loadMud === 'function') loadMud(null);
      if (typeof p !== 'undefined' && p) {
        for (const h of p.holes || []) h.path = null;
        for (const bz of p.bandagedZones || []) bz.painted = false;
        player.loss = 0;
        player._bandageLoss = 0;
        if (typeof applyLoss === 'function') applyLoss(player, p.loss || 0);
        if (typeof restoreBodyBandages === 'function') restoreBodyBandages(p, player);
        if (typeof animate === 'function') animate(p, player);
        else if (typeof suitCondition === 'function') suitCondition(p, player);
      }
    }
  }
  if (typeof standIn !== 'undefined' && standIn && typeof studio !== 'undefined' && studio) {
    const alreadyMatches = !!standIn.isIshimura === wantIshi;
    if (!alreadyMatches) {
      const prevParent = standIn.root.parent || studio;
      _disposeHeroRig(standIn);
      standIn = person(true);
      prevParent.add(standIn.root);
      if (typeof prepareReview === 'function') prepareReview();
    }
  }
  return true;
}
root.rebuildHeroModel = rebuildHeroModel;

})(typeof window !== 'undefined' ? window : globalThis);
