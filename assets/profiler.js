'use strict';
// BlackRain v0.23 — In-game FPS / freeze / bottleneck profiler.
// Per-subsystem exclusive timing via performance.now() into preallocated arrays (no per-frame allocations).
(function () {
  const NAMES = ['Отрисовка / GPU', 'Клоны', 'Враги', 'Кровь и жидкости', 'Взрывы и осколки', 'Игрок и анимация', 'Физика и рэгдолл', 'Пауза браузера / GC / шейдеры'];
  const DRAW = 0, CLONES = 1, ENEMY = 2, FLUID = 3, BLAST = 4, PLAYER = 5, PHYS = 6, GAP = 7;
  const NB = 8;
  const acc = new Float64Array(NB);        // exclusive ms per bucket, this frame
  const smooth = new Float64Array(NB);     // smoothed ms per bucket
  const lastFrame = new Float64Array(NB);  // last completed frame
  const stackB = new Int8Array(16);
  const stackChild = new Float64Array(16);
  let sp = 0;
  const order = new Int8Array(NB);
  const spikes = [{ ms: 0, cause: -1, causeMs: 0, clones: 0, enemies: 0, calls: 0, shaders: 0, t: 0 },
                  { ms: 0, cause: -1, causeMs: 0, clones: 0, enemies: 0, calls: 0, shaders: 0, t: 0 },
                  { ms: 0, cause: -1, causeMs: 0, clones: 0, enemies: 0, calls: 0, shaders: 0, t: 0 }];
  let spikeN = 0;

  let stallMs = 0, stallWhere = 'draw';
  let skipNext = false;
  let enabled = true;
  try { enabled = localStorage.getItem('brFpsDiag') !== '0'; } catch (e) {}

  const now = () => performance.now();

  // ---- exclusive-time wrappers -------------------------------------------------
  function wrapGlobal(name, bucketFn) {
    const orig = window[name];
    if (typeof orig !== 'function' || orig.__prof) return;
    const w = function () {
      if (sp >= 15) return orig.apply(this, arguments);
      const b = typeof bucketFn === 'function' ? bucketFn(arguments) : bucketFn;
      const t0 = now();
      stackB[++sp] = b; stackChild[sp] = 0;
      try { const r = orig.apply(this, arguments); if (stallMs > 0 && stallWhere === name) { const end = now() + stallMs; stallMs = 0; while (now() < end) {} } return r; }
      finally {
        const total = now() - t0;
        acc[b] += total - stackChild[sp];
        sp--;
        if (sp > 0) stackChild[sp] += total;
      }
    };
    w.__prof = true;
    window[name] = w;
  }
  const isPlayer = a => a === p || (typeof player !== 'undefined' && a === player);
  const gaitBucket = args => { const a = args[0]; if (!a) return PLAYER; if (isPlayer(a) || (args[1] && args[1] === player)) return PLAYER; if (a.isClone) return CLONES; return ENEMY; };
  const limitBucket = args => { if (args[2]) return PHYS; const f = args[1]; if (f && f.isClone) return CLONES; if (f && f !== player && (f.hero === false || f.soldier)) return ENEMY; return PLAYER; };

  wrapGlobal('draw', DRAW);
  wrapGlobal('tickClones', CLONES);
  wrapGlobal('npc', ENEMY);
  wrapGlobal('advanceGait', gaitBucket);
  wrapGlobal('enforceAnatomicalLimits', limitBucket);
  wrapGlobal('tickBloodStreams', FLUID);
  wrapGlobal('tickFluidTrauma', FLUID);
  wrapGlobal('updateFluidOverlays', FLUID);
  wrapGlobal('renderPuddles', FLUID);
  wrapGlobal('grenades', BLAST);
  wrapGlobal('tickOrdnance', BLAST);
  wrapGlobal('particles', BLAST);
  wrapGlobal('tickImpactVFX', BLAST);
  wrapGlobal('tickHeadFragments', BLAST);
  wrapGlobal('partTick', BLAST);
  wrapGlobal('tickPlayer', PLAYER);
  wrapGlobal('tickLadderClimb', PLAYER);
  wrapGlobal('breatheTick', PLAYER);
  wrapGlobal('tickHealAnims', PLAYER);
  wrapGlobal('tickRpAnims', PLAYER);
  wrapGlobal('advancePair', PLAYER);
  wrapGlobal('scenarioTick', PLAYER);
  wrapGlobal('cameraTick', PLAYER);
  wrapGlobal('physicsTick', PHYS);
  wrapGlobal('ragStep', PHYS);
  wrapGlobal('dirtTick', PHYS);
  wrapGlobal('mudContact', PHYS);
  wrapGlobal('updateCoat', PHYS);
  wrapGlobal('flushSoilUpdates', PHYS);
  wrapGlobal('tickDoors', PHYS);
  wrapGlobal('dangerous', ENEMY);

  // ---- counts -------------------------------------------------------------------
  function cloneCount() { let n = 0; if (typeof clones !== 'undefined') for (let i = 0; i < clones.length; i++) { const c = clones[i]; if (!c.dead && c.hp > 0) n++; } return n; }
  function enemyCount() { let n = 0; if (typeof enemy !== 'undefined') for (let i = 0; i < enemy.length; i++) { const e = enemy[i]; if (!e.dead && e.hp > 0) n++; } return n; }
  function fluidCount() {
    let n = 0;
    try {
      if (typeof _bloodMetrics !== 'undefined') n += (_bloodMetrics.activeDrops || 0) + (_bloodMetrics.activePuddles || 0);
      else if (typeof _bloodDrops !== 'undefined') n += _bloodDrops.length;
      if (typeof _bloodPuddles !== 'undefined') n += _bloodPuddles.length;
      if (typeof droplets !== 'undefined') n += droplets.length;
      if (typeof pools !== 'undefined') n += pools.length;
    } catch (e) {}
    return n;
  }

  // ---- DOM ----------------------------------------------------------------------
  const css = document.createElement('style');
  css.textContent = [
    '#fpsPill{position:fixed;top:8px;left:50%;transform:translateX(-50%);z-index:60;display:none;align-items:center;gap:6px;height:26px;padding:0 11px;border-radius:13px;background:rgba(6,16,26,.62);border:1px solid rgba(190,220,240,.28);font:600 12px/26px os,Arial,sans-serif;letter-spacing:.04em;color:#9ff0b0;pointer-events:auto;cursor:pointer;white-space:nowrap;text-shadow:0 1px 2px #000}',
    '#fpsPill.on{display:inline-flex}',
    '#fpsPill.mid{color:#ffd27a;border-color:rgba(255,200,110,.45)}',
    '#fpsPill.low{color:#ff8a7a;border-color:rgba(255,120,100,.55)}',
    '#fpsPill i{width:7px;height:7px;border-radius:50%;background:currentColor;display:inline-block}',
    '#fpsCard{position:fixed;top:40px;left:50%;transform:translateX(-50%);z-index:60;display:none;min-width:300px;max-width:min(92vw,520px);padding:8px 12px 9px;border-radius:9px;background:rgba(5,13,22,.80);border:1px solid rgba(190,220,240,.25);color:#e6eef4;font:12px/1.45 Arial,sans-serif;pointer-events:none;text-shadow:0 1px 2px #000}',
    '#fpsCard.on{display:block}',
    '#fpsCard h4{font:600 12px/1.4 os,Arial,sans-serif;letter-spacing:.08em;color:#bcd4e6;margin-bottom:3px}',
    '#fpsCard .row{display:flex;justify-content:space-between;gap:14px}',
    '#fpsCard .row b{font-weight:600;color:#fff}',
    '#fpsCard .sub{color:#a9bccb}',
    '#fpsCard .spk{margin-top:4px;border-top:1px solid rgba(190,220,240,.18);padding-top:3px;color:#ffd0c4}',
    '#fpsBanner{position:fixed;top:40px;left:50%;transform:translateX(-50%);z-index:61;display:none;max-width:min(94vw,760px);padding:6px 14px;border-radius:8px;background:rgba(60,14,10,.86);border:1px solid rgba(255,140,110,.6);color:#ffe2d8;font:600 13px/1.35 Arial,sans-serif;pointer-events:none;text-align:center;text-shadow:0 1px 2px #000}',
    '#fpsBanner.on{display:block}',
    '#fpsBanner.drop{background:rgba(62,42,8,.86);border-color:rgba(255,200,110,.6);color:#ffedc8}',
    '#fpsCard.below{top:78px}',
    '#fpsDiagBtn.on{color:#9ff0b0}'
  ].join('\n');
  document.head.appendChild(css);

  const pill = document.createElement('div'); pill.id = 'fpsPill'; pill.innerHTML = '<i></i><span>… FPS</span>';
  const pillText = pill.lastChild;
  const card = document.createElement('div'); card.id = 'fpsCard';
  const banner = document.createElement('div'); banner.id = 'fpsBanner';
  document.body.appendChild(pill); document.body.appendChild(card); document.body.appendChild(banner);

  let expanded = false;
  function setProfilerEnabled(v) {
    enabled = !!v;
    try { localStorage.setItem('brFpsDiag', enabled ? '1' : '0'); } catch (e) {}
    if (!enabled) { expanded = false; pill.classList.remove('on'); card.classList.remove('on'); banner.classList.remove('on'); bannerUntil = 0; }
  }
  pill.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); expanded = !expanded; card.classList.toggle('on', expanded && enabled); if (expanded) { cardDirty = true; refreshCard(now()); } });

  // ---- state --------------------------------------------------------------------
  let lastStart = 0, frameStart = 0, inFrame = false;
  let progPrev = -1, callsPrev = 0, trisPrev = 0;
  let fpsAvg = 60, msAvg = 16.7, lowSince = 0, playSince = 0;
  let pillNext = 0, cardNext = 0, cardDirty = true;
  let bannerUntil = 0, bannerKind = 0, lastDropNotice = 0;
  let lastCalls = 0, lastTris = 0, lastProgs = 0, shaderTotal = 0;
  let frames = 0;

  function fmt1(v) { return (Math.round(v * 10) / 10).toFixed(1); }

  function culpritText(b, ms, clonesN, enemiesN, calls, shaders) {
    let s = NAMES[b] + ' (' + fmt1(ms) + ' мс';
    if (b === DRAW) s += ', ' + calls + ' вызовов';
    else if (b === CLONES) s += ', ' + clonesN + ' шт.';
    else if (b === ENEMY) s += ', ' + enemiesN + ' шт.';
    else if (b === FLUID) s += ', ' + fluidCount() + ' шт.';
    s += ')';
    if (shaders > 0 && b !== GAP) s += ' · Шейдеры (+' + shaders + ')';
    else if (shaders > 0) s += ' · Шейдеры (+' + shaders + ')';
    return s;
  }

  function showBanner(text, kind, t) {
    if (typeof window.__reportProfilerAlert === 'function') {
      var detail = 'FPS: ' + Math.round(fpsAvg) + ', frame: ' + fmt1(msAvg) + ' мс, calls: ' + lastCalls + ', tris: ' + lastTris + ', shaders: ' + lastProgs;
      window.__reportProfilerAlert('FREEZE', text, detail);
    }
    if (!enabled) return;
    if (banner.textContent !== text) banner.textContent = text;
    banner.classList.add('on');
    banner.classList.toggle('drop', kind === 2);
    bannerKind = kind;
    bannerUntil = t + 4000;
    card.classList.toggle('below', expanded);
  }

  function refreshCard(t) {
    const clonesN = cloneCount(), enemiesN = enemyCount(), fl = fluidCount();
    for (let i = 0; i < NB; i++) order[i] = i;
    for (let i = 1; i < NB; i++) { const v = order[i]; let j = i - 1; while (j >= 0 && smooth[order[j]] < smooth[v]) { order[j + 1] = order[j]; j--; } order[j + 1] = v; }
    let h = '<h4>ДИАГНОСТИКА FPS · ' + Math.round(fpsAvg) + ' FPS · ' + fmt1(msAvg) + ' мс</h4>';
    h += '<div class="sub">Вызовы отрисовки: ' + lastCalls + ' · треугольники: ' + lastTris + ' · шейдеры: ' + lastProgs + ' (компиляций: ' + shaderTotal + ')</div>';
    h += '<div class="sub">Клоны: ' + clonesN + ' · враги: ' + enemiesN + ' · кровь/жидкости: ' + fl + '</div>';
    if (typeof BlackRainCullLOD !== 'undefined' && BlackRainCullLOD.getStats) {
      const cs = BlackRainCullLOD.getStats();
      h += '<div class="sub">Отсечение: видно ' + cs.visible + ' · скрыто ' + cs.culledTotal + ' (фруст. ' + cs.culledFrustum + ' · оккл. ' + cs.culledOcclusion + ' · зоны ' + cs.culledZone + ')</div>';
      h += '<div class="sub">LOD: L0 ' + cs.lod0 + ' · L1 ' + cs.lod1 + ' · L2 ' + cs.lod2 + (cs.lodFading ? ' (переход ' + cs.lodFading + ')' : '') + ' · Симуляция: полн. ' + cs.simFull + ' · фон ' + cs.simReducedVisual + '</div>';
    }
    for (let k = 0; k < 5; k++) {
      const b = order[k];
      let extra = '';
      if (b === DRAW) extra = ' · ' + lastCalls + ' вызовов';
      else if (b === CLONES) extra = ' · ' + clonesN + ' шт.';
      else if (b === ENEMY) extra = ' · ' + enemiesN + ' шт.';
      else if (b === FLUID) extra = ' · ' + fl + ' шт.';
      h += '<div class="row"><span>' + (k + 1) + '. ' + NAMES[b] + extra + '</span><b>' + fmt1(smooth[b]) + ' мс</b></div>';
    }
    h += '<div class="spk">Последние фризы:';
    if (!spikeN) h += ' нет';
    for (let i = 0; i < spikeN; i++) {
      const s = spikes[i];
      h += '<br>⚠ ' + Math.round(s.ms) + ' мс — ' + NAMES[s.cause] + ' (' + fmt1(s.causeMs) + ' мс' + (s.cause === CLONES ? ', ' + s.clones + ' шт.' : s.cause === DRAW ? ', ' + s.calls + ' вызовов' : '') + ')' + (s.shaders > 0 ? ' · Шейдеры (+' + s.shaders + ')' : '');
    }
    h += '</div>';
    card.innerHTML = h;
    cardDirty = false;
  }

  function beginFrame() {
    const t = now();
    frameStart = t;
    inFrame = true;
    sp = 0;
    for (let i = 0; i < NB; i++) acc[i] = 0;
    if (typeof renderer !== 'undefined' && renderer && renderer.info) {
      renderer.info.autoReset = false;
      renderer.info.reset();
    }
  }

  function endFrame() {
    if (!inFrame) return;
    inFrame = false;
    const t = now();
    const measured = t - frameStart;
    let frameMs = lastStart ? frameStart - lastStart : measured;
    lastStart = frameStart;
    if (frameMs <= 0) frameMs = measured;
    const resumed = skipNext || frameMs > 8000; skipNext = false; // pause/resume or tab switch — not a gameplay freeze
    let calls = 0, tris = 0, progs = 0, shaderDelta = 0;
    if (typeof renderer !== 'undefined' && renderer && renderer.info) {
      const inf = renderer.info;
      calls = inf.render.calls; tris = inf.render.triangles;
      progs = inf.programs ? inf.programs.length : 0;
      if (progPrev >= 0 && progs > progPrev) shaderDelta = progs - progPrev;
      progPrev = progs;
    }
    lastCalls = calls; lastTris = tris; lastProgs = progs; shaderTotal += shaderDelta;

    // remainder inside the loop (ui, save, unwrapped work) goes to player/other → attribute to nothing specific; keep in measured
    let sum = 0; for (let i = 0; i < 7; i++) sum += acc[i];
    const inside = Math.max(0, measured - sum);
    const gap = Math.max(0, frameMs - measured);
    acc[GAP] = (gap > 25 ? gap : 0) + (inside > 25 ? inside : 0);
    if (shaderDelta > 0 && acc[GAP] < gap) acc[GAP] = gap;
    for (let i = 0; i < NB; i++) { lastFrame[i] = acc[i]; smooth[i] += (acc[i] - smooth[i]) * 0.12; }

    if (resumed) { lowSince = 0; playSince = t; return; }
    frames++;
    msAvg += (frameMs - msAvg) * 0.1;
    fpsAvg = 1000 / Math.max(1, msAvg);
    const warm = t - playSince < 2000;

    // culprit
    let cause = 0;
    for (let i = 1; i < NB; i++) if (acc[i] > acc[cause]) cause = i;
    if (shaderDelta > 0 && acc[GAP] >= acc[cause] * 0.5) cause = GAP;
    const clonesN = (cause === CLONES || frameMs >= 65) ? cloneCount() : 0;
    const enemiesN = (cause === ENEMY || frameMs >= 65) ? enemyCount() : 0;

    const freeze = frameMs >= 65 || shaderDelta > 0;
    if (freeze && !warm) {
      // record spike (newest first)
      for (let i = 2; i > 0; i--) { const a = spikes[i], b = spikes[i - 1]; a.ms = b.ms; a.cause = b.cause; a.causeMs = b.causeMs; a.clones = b.clones; a.enemies = b.enemies; a.calls = b.calls; a.shaders = b.shaders; a.t = b.t; }
      const s0 = spikes[0]; s0.ms = frameMs; s0.cause = cause; s0.causeMs = acc[cause]; s0.clones = clonesN; s0.enemies = enemiesN; s0.calls = calls; s0.shaders = shaderDelta; s0.t = t;
      if (spikeN < 3) spikeN++;
      cardDirty = true;
      const head = frameMs >= 65 ? '⚠ ФРИЗ ' + Math.round(frameMs) + ' мс — Причина: ' : '⚠ ШЕЙДЕРЫ +' + shaderDelta + ' (' + Math.round(frameMs) + ' мс) — Причина: ';
      showBanner(head + culpritText(cause, acc[cause], clonesN, enemiesN, calls, shaderDelta), 1, t);
    } else if (freeze && warm) {
      cardDirty = true;
    }

    // sustained low fps
    if (fpsAvg < 30 && !warm) {
      if (!lowSince) lowSince = t;
      else if (t - lowSince >= 1500 && t - lastDropNotice > 4000 && !(bannerKind === 1 && t < bannerUntil)) {
        let c1 = 0; for (let i = 1; i < NB; i++) if (smooth[i] > smooth[c1]) c1 = i;
        let c2 = c1 === 0 ? 1 : 0; for (let i = 0; i < NB; i++) if (i !== c1 && smooth[i] > smooth[c2]) c2 = i;
        const cn = cloneCount(), en = enemyCount();
        showBanner('⚠ Просадка до ' + Math.round(fpsAvg) + ' FPS — тянут: ' + culpritText(c1, smooth[c1], cn, en, calls, 0) + ', ' + culpritText(c2, smooth[c2], cn, en, calls, 0), 2, t);
        lastDropNotice = t;
      }
    } else lowSince = 0;

    // HUD visibility
    const playingNow = typeof playing !== 'undefined' && playing;
    const show = enabled && playingNow;
    if (pill.classList.contains('on') !== show) pill.classList.toggle('on', show);
    if (!show) { if (card.classList.contains('on')) card.classList.remove('on'); if (banner.classList.contains('on')) banner.classList.remove('on'); return; }

    if (bannerUntil && t >= bannerUntil) { banner.classList.remove('on'); bannerUntil = 0; bannerKind = 0; card.classList.remove('below'); }

    if (t >= pillNext) {
      pillNext = t + 250;
      const f = Math.round(fpsAvg);
      const txt = f + ' FPS · ' + Math.round(msAvg) + ' мс';
      if (pillText.textContent !== txt) pillText.textContent = txt;
      pill.classList.toggle('mid', f < 45 && f >= 28);
      pill.classList.toggle('low', f < 28);
    }
    if (expanded && (cardDirty || t >= cardNext)) { cardNext = t + 300; refreshCard(t); }
  }

  // ---- hook the loop ------------------------------------------------------------
  if (typeof loop === 'function') {
    const origLoop = loop;
    loop = function (ms) {
      beginFrame();
      try { return origLoop.apply(this, arguments); }
      finally { endFrame(); }
    };
  }
  if (typeof resume === 'function') {
    const origResume = resume;
    resume = function () { lastStart = 0; skipNext = true; playSince = now(); lowSince = 0; progPrev = -1; return origResume.apply(this, arguments); };
  }

    window.__fpsProf = {
    get enabled() { return enabled; },
    setEnabled: setProfilerEnabled,
    snapshot() {
      const o = { fps: +fpsAvg.toFixed(1), ms: +msAvg.toFixed(2), frames, calls: lastCalls, tris: lastTris, programs: lastProgs, shaderCompiles: shaderTotal, clones: cloneCount(), enemies: enemyCount(), fluids: fluidCount(), buckets: {}, spikes: [] };
      for (let i = 0; i < NB; i++) o.buckets[NAMES[i]] = +smooth[i].toFixed(2);
      for (let i = 0; i < spikeN; i++) o.spikes.push({ ms: Math.round(spikes[i].ms), cause: NAMES[spikes[i].cause], causeMs: +spikes[i].causeMs.toFixed(1), shaders: spikes[i].shaders });
      o.banner = banner.classList.contains('on') ? banner.textContent : '';
      o.pill = pill.classList.contains('on') ? pillText.textContent : '';
      o.expanded = card.classList.contains('on');
      o.cullLod = (typeof BlackRainCullLOD !== 'undefined' && BlackRainCullLOD.getStats) ? BlackRainCullLOD.getStats() : null;
      return o;
    },
    expand(v) { expanded = v !== false; card.classList.toggle('on', expanded && enabled); if (expanded) refreshCard(now()); },
    // test hook: simulate a slow frame by busy-waiting inside the next draw
    injectStall(ms, where) { stallMs = ms; stallWhere = where || 'draw'; },
  };
  function stallWrap(name) {
    const cur = window[name];
    if (typeof cur !== 'function') return;
    window[name] = function () {
      const r = cur.apply(this, arguments);
      if (stallMs > 0 && stallWhere === name) { const end = now() + stallMs; stallMs = 0; while (now() < end) {} }
      return r;
    };
  }
})();
