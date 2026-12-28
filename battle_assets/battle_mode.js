/**
 * BattleQuizController - Modular Pokémon Battle Mode for GSAT Vocab PWA
 * Integrates:
 *   1) 27x 384x384 HD Continuous Sprite Sheets (battle_assets/v6_sheets/manifest.json)
 *   2) Claude's 14-Skill WebGL BattleVFXEngine (battle_assets/battle_vfx.js)
 *   3) Claude's 5-Arena Physics BattleStageBG v9 (battle_assets/stage_bg/battle-stage-bg.js)
 */
(function () {
  'use strict';

  const ASSET_BASE = 'battle_assets/';
  const P_MAX = 100;
  const M_MAX = 130;
  const MEGA_COMBO = 3;

  const FIGHTERS = {
    pikachu: {
      name: '皮卡丘', sub: 'Lv.50', icon: '⚡',
      moves: {
        light: { name: '電光一閃', sheet: 'quick_attack', vfx: 'speed_dash', dmg: 12, lunge: true, pop: 'light', hint: '💨 電光一閃' },
        med:   { name: '電球', sheet: 'electro_ball', vfx: 'electric_orb', dmg: 20, lunge: false, pop: 'crit', hint: '🟡 電球！' },
        crit:  { name: '十萬伏特', sheet: 'thunderbolt', vfx: 'electric_bolt', dmg: 28, lunge: false, pop: 'crit', hint: '⚡ 十萬伏特！' },
        fin:   { name: '超載雷雲・十萬伏特', sheet: 'finisher', vfx: 'thunder_storm', dmg: 45, lunge: false, pop: 'crit fin' },
      },
    },
    charizard: {
      name: '噴火龍', sub: 'Lv.55', icon: '🔥',
      moves: {
        light: { name: '龍爪', sheet: 'dragon_claw', vfx: 'emerald_slash', dmg: 14, lunge: true, pop: 'fire', hint: '🐉 龍爪' },
        med:   { name: '噴射火焰', sheet: 'flamethrower', vfx: 'fire_torrent', dmg: 22, lunge: false, pop: 'fire', hint: '🔥 噴射火焰！' },
        crit:  { name: '大字爆炎', sheet: 'fire_blast', vfx: 'fire_spin', dmg: 30, lunge: false, pop: 'fire', hint: '🔥 大字爆炎！' },
        fin:   { name: '烈焰俯衝・爆炸烈焰', sheet: 'finisher', vfx: 'flame_dive', dmg: 48, lunge: false, pop: 'fire fin' },
      },
    },
    megax: {
      name: '超級噴火龍 X', sub: 'MEGA X', icon: '💎',
      moves: {
        light: { name: '蒼炎龍爪', sheet: 'blue_claw', vfx: 'azure_slash', dmg: 18, lunge: true, pop: 'blue', hint: '💎 蒼炎龍爪' },
        med:   { name: '龍之波動', sheet: 'dragon_pulse', vfx: 'blue_plasma_fire', dmg: 26, lunge: false, pop: 'blue', hint: '🔵 龍之波動！' },
        crit:  { name: '蒼藍閃焰衝鋒', sheet: 'flare_blitz', vfx: 'blue_plasma_fire', dmg: 34, lunge: true, pop: 'blue', hint: '💎 蒼藍閃焰衝鋒！' },
        fin:   { name: '終結技・蒼藍爆炸烈焰', sheet: 'finisher', vfx: 'blue_plasma_fire', dmg: 56, lunge: false, pop: 'blue fin' },
      },
    },
  };

  const ARENA_LABELS = [
    ['volcano', '🌋 火山'],
    ['stadium', '⚡ 競技場'],
    ['cosmic',  '🔮 遺跡'],
    ['forest',  '🌲 森林'],
    ['canal',   '🌊 水都'],
  ];

  let MANIFEST = null;
  const SHEET_CACHE = {};

  async function ensureManifest() {
    if (MANIFEST) return MANIFEST;
    try {
      const r = await fetch(ASSET_BASE + 'v8_webp/manifest.json');
      if (r.ok) MANIFEST = await r.json();
    } catch {}
    return MANIFEST;
  }

  function loadSheet(charId, moveId) {
    const key = charId + '_' + moveId;
    if (SHEET_CACHE[key]) return SHEET_CACHE[key];
    const meta = MANIFEST && MANIFEST[charId] && MANIFEST[charId][moveId];
    if (!meta) return null;
    // 好幾招共用同一張圖時，只載入一次
    const twin = Object.values(SHEET_CACHE).find((e) => e.meta.file === meta.file);
    if (twin) { const e = { img: twin.img, meta, get ready() { return twin.ready; } }; SHEET_CACHE[key] = e; return e; }
    const img = new Image();
    img.src = ASSET_BASE + meta.file;
    const entry = { img, meta, ready: false };
    // 先解壓縮完才算準備好，出招那一刻才不會頓一下
    img.onload = () => { (img.decode ? img.decode() : Promise.resolve()).catch(() => {}).then(() => { entry.ready = true; }); };
    img.onerror = () => { delete SHEET_CACHE[key]; };
    SHEET_CACHE[key] = entry;
    return entry;
  }

  function preloadFighter(charId) {
    if (!MANIFEST) return;
    // 分批載入：先抓開打就會用到的，終結技、倒地、進化等前一批好了再抓
    const chars = charId === 'charizard' ? ['charizard', 'mewtwo', 'megax'] : [charId, 'mewtwo'];
    const late = (c, m) => c === 'megax' || m === 'finisher' || m === 'ko' || m === 'mega_evolve';
    const all = chars.flatMap((c) => Object.keys(MANIFEST[c] || {}).map((m) => [c, m]));
    const wait = all.filter(([c, m]) => !late(c, m)).sort((a, b) => (b[1] === 'idle') - (a[1] === 'idle')).map(([c, m]) => {
      const e = loadSheet(c, m);
      return e.ready ? null : new Promise((ok) => { e.img.addEventListener('load', ok, { once: true }); e.img.addEventListener('error', ok, { once: true }); });
    });
    Promise.all(wait).then(() => all.filter(([c, m]) => late(c, m)).forEach(([c, m]) => loadSheet(c, m)));
  }

  // 每個場地的光：[亮邊顏色, 亮邊強度, 光從哪邊來(1 右 / -1 左), 暗面顏色]
  const LIGHT = {
    volcano: ['255,176,92', 0.75, 1, '40,8,24'],
    stadium: ['214,232,255', 0.7, 1, '14,18,48'],
    cosmic: ['206,170,255', 0.75, -1, '22,8,54'],
    forest: ['255,244,190', 0.65, -1, '10,34,30'],
    canal: ['255,250,226', 0.65, 1, '14,40,66'],
  };
  const offA = document.createElement('canvas'), offB = document.createElement('canvas');
  offA.width = offA.height = offB.width = offB.height = 384;
  // 依角色輪廓打光：迎光面加亮邊、背光面和下半身加暗，看起來比較有厚度
  function shade(cv, ctx, arenaId) {
    const [rim, power, dir, dark] = LIGHT[arenaId] || LIGHT.stadium;
    const a = offA.getContext('2d'), b = offB.getContext('2d'), S = 384;
    a.globalCompositeOperation = 'copy'; a.drawImage(cv, 0, 0);
    const edge = (dx, dy, color, alpha, op) => {
      b.globalCompositeOperation = 'copy'; b.globalAlpha = 1; b.drawImage(offA, 0, 0);
      b.globalCompositeOperation = 'destination-out'; b.drawImage(offA, dx, dy);
      b.globalCompositeOperation = 'source-in'; b.fillStyle = `rgb(${color})`; b.fillRect(0, 0, S, S);
      ctx.globalCompositeOperation = op; ctx.globalAlpha = alpha; ctx.drawImage(offB, 0, 0);
    };
    ctx.save();
    for (const d of [10, 18]) edge(dir * d, -d * 0.45, dark, 0.1, 'source-atop');
    const g = ctx.createLinearGradient(0, S * 0.45, 0, S * 0.95);
    g.addColorStop(0, `rgba(${dark},0)`); g.addColorStop(1, `rgba(${dark},0.24)`);
    ctx.globalCompositeOperation = 'source-atop'; ctx.globalAlpha = 1; ctx.fillStyle = g; ctx.fillRect(0, 0, S, S);
    edge(-dir * 2, 1.6, rim, power * 0.8, 'source-atop');
    ctx.restore();
  }

  class SpritePlayer {
    constructor(canvasEl, charId) {
      this.cv = canvasEl;
      this.charId = charId;
      this.moveId = 'idle';
      this.frame = 0;
      this.loop = true;
      this.holdLast = false;
      this.onDone = null;
    }
    setChar(charId) { this.charId = charId; }
    burn(kind, wait, last) { this.heat = { kind, t: -wait, last }; }
    scorch(ctx, dt) {
      const h = this.heat; if (!h) return;
      h.t += dt; if (h.t < 0) return; if (h.t > h.last) { this.heat = null; return; }
      const p = h.t / h.last, on = Math.min(1, p * 8) * Math.min(1, (1 - p) * 3), S = 384;
      const [glow, hot, char] = { fire: ['255,96,10', '255,214,110', '46,10,4'], blue: ['20,110,255', '170,232,255', '4,12,52'], bolt: ['255,206,40', '255,255,230', '40,34,70'] }[h.kind];
      const flick = h.kind === 'bolt' ? (Math.sin(h.t * 62) > 0 ? 1 : 0.35) : 0.72 + 0.28 * Math.sin(h.t * 31) * Math.sin(h.t * 17 + 1);
      ctx.save(); ctx.globalCompositeOperation = 'source-atop';
      ctx.fillStyle = `rgba(${char},${(0.6 * on).toFixed(3)})`; ctx.fillRect(0, 0, S, S);
      // 火光從下往上、一塊一塊晃動
      const g = ctx.createLinearGradient(0, S, 0, S * 0.2);
      g.addColorStop(0, `rgba(${hot},${(0.42 * on * flick).toFixed(3)})`); g.addColorStop(0.35, `rgba(${glow},${(0.2 * on * flick).toFixed(3)})`); g.addColorStop(1, `rgba(${glow},${(0.03 * on).toFixed(3)})`);
      ctx.fillStyle = g; ctx.fillRect(0, 0, S, S);
      for (let i = 0; i < 5; i++) {
        const x = S * (0.3 + 0.1 * i + 0.07 * Math.sin(h.t * 9 + i * 2)), y = S * (0.95 - ((h.t * 1.5 + i * 0.23) % 1) * 0.75), q = ctx.createRadialGradient(x, y, 0, x, y, 52);
        q.addColorStop(0, `rgba(${hot},${(0.3 * on).toFixed(3)})`); q.addColorStop(1, `rgba(${glow},0)`); ctx.fillStyle = q; ctx.fillRect(x - 52, y - 52, 104, 104);
      }
      ctx.restore();
    }
    play(moveId, { loop = false, holdLast = false, onDone = null } = {}) {
      this.moveId = moveId;
      this.frame = 0;
      this.loop = loop;
      this.holdLast = holdLast;
      this.onDone = onDone;
      loadSheet(this.charId, moveId);
    }
    step(dt) {
      const cv = this.cv;
      if (!cv) return;
      const ctx = cv.getContext('2d');
      const entry = loadSheet(this.charId, this.moveId);
      // 新招式還沒載好：保留上一格畫面，不清空，角色才不會消失
      if (!entry || !entry.ready) return;
      ctx.clearRect(0, 0, cv.width, cv.height);
      ctx.imageSmoothingQuality = 'high';
      const m = entry.meta;
      this.frame += dt * m.fps;
      let idx = Math.floor(this.frame);
      if (idx >= m.frames) {
        if (this.loop) {
          this.frame = this.frame % m.frames;
          idx = Math.floor(this.frame);
        } else if (this.holdLast) {
          idx = m.frames - 1;
          this.frame = idx;
        } else {
          const cb = this.onDone;
          this.onDone = null;
          this.play('idle', { loop: true });
          if (cb) cb();
          idx = m.frames - 1;
        }
      }
      const col = idx % m.cols;
      const row = Math.floor(idx / m.cols);
      const frac = this.frame - Math.floor(this.frame);
      const nextIdx = this.loop ? ((idx + 1) % m.frames) : Math.min(m.frames - 1, idx + 1);
      // 待機動作幅度小，兩格之間柔和過渡；用 lighter 相加，兩格加起來永遠是 100%，不會忽明忽暗。
      // 出招動作幅度大，直接播清楚的單格，避免疊影。
      if (this.moveId === 'idle' && nextIdx !== idx) {
        ctx.save();
        ctx.globalAlpha = 1 - frac;
        ctx.drawImage(entry.img, col * m.fw, row * m.fh, m.fw, m.fh, m.ox, m.oy, m.fw, m.fh);
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = frac;
        const nc = nextIdx % m.cols, nr = Math.floor(nextIdx / m.cols);
        ctx.drawImage(entry.img, nc * m.fw, nr * m.fh, m.fw, m.fh, m.ox, m.oy, m.fw, m.fh);
        ctx.restore();
      } else {
        ctx.drawImage(entry.img, col * m.fw, row * m.fh, m.fw, m.fh, m.ox, m.oy, m.fw, m.fh);
      }
      shade(cv, ctx, window.battleQuiz?.resolveArenaId());
      this.scorch(ctx, dt);
    }
  }

  // Lightweight Web Audio SFX
  let audioCtx = null;
  function getAudio() {
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
      return audioCtx;
    } catch { return null; }
  }
  function tone(type, f1, f2, dur, vol, delay = 0) {
    const c = getAudio(); if (!c) return;
    const now = c.currentTime + delay, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f1, now); o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), now + dur);
    g.gain.setValueAtTime(vol, now); g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    o.connect(g).connect(c.destination); o.start(now); o.stop(now + dur);
  }
  const SFX = {
    hit(isBlue, isBoss) {
      if (isBoss) { tone('sine', 540, 140, 0.42, 0.14); return; }
      tone('sawtooth', isBlue ? 520 : 420, isBlue ? 160 : 120, 0.34, 0.11, 0.05);
      tone('sine', 160, 42, 0.38, 0.16, 0.15);
    },
    mega() { [330, 440, 554, 659, 880].forEach((f, i) => tone('triangle', f, f * 1.04, 0.24, 0.1, i * 0.1)); },
  };

  class BattleQuizController {
    constructor() {
      this.prefs = { enabled: true, fighter: 'charizard', scene: 'auto' };
      this.state = null;
      this.pSprite = null;
      this.mSprite = null;
      this.vfx = null;
      this.stageBg = null;
      this.rafId = 0;
      this.lastTs = 0;
      this.timerRaf = 0;
      this.timers = [];
      this.qStartMs = 0;
      this.qLimitSec = 10;
      this.ratio = 1;
      this.onTimeoutCb = null;
      ensureManifest();
    }

    timeLimitFor(kind) { return kind === 'mean' ? 10 : 30; }

    renderSetupMarkup() {
      return `
      <fieldset style="margin-top:4px">
        <legend>寶可夢動漫對戰模式</legend>
        <div class="row" role="radiogroup">
          <button type="button" class="btn" role="radio" aria-checked="${this.prefs.enabled}" data-bm-on="1">⚔️ 開啟對戰（含倒數與特效）</button>
          <button type="button" class="btn" role="radio" aria-checked="${!this.prefs.enabled}" data-bm-on="0">📖 一般純文字測驗</button>
        </div>
        ${this.prefs.enabled ? `
        <div class="bm-fighter-grid" role="radiogroup" aria-label="選擇出戰角色">
          <button type="button" class="bm-f-card" role="radio" aria-checked="${this.prefs.fighter === 'pikachu'}" data-bm-f="pikachu">
            <div class="bm-icon">⚡</div>
            <div><div class="bm-f-title">皮卡丘 <span class="bm-f-tag">電系</span></div>
            <div class="bm-f-desc">電光一閃・電球・十萬伏特・雷雲連落終結技</div></div>
          </button>
          <button type="button" class="bm-f-card" role="radio" aria-checked="${this.prefs.fighter === 'charizard'}" data-bm-f="charizard">
            <div class="bm-icon">🔥</div>
            <div><div class="bm-f-title">噴火龍 <span class="bm-f-tag">3 連擊超級進化 X</span></div>
            <div class="bm-f-desc">龍爪・噴射火焰・烈焰旋渦｜3 連擊變身蒼藍超級噴火龍 X！</div></div>
          </button>
        </div>
        <div class="bm-sc-mini" style="margin-top:10px" role="group" aria-label="選擇戰鬥場地">
          <button type="button" data-bm-sc="auto" aria-pressed="${this.prefs.scene === 'auto'}">✨ 自動配景</button>
          ${ARENA_LABELS.map(([id, lbl]) => `<button type="button" data-bm-sc="${id}" aria-pressed="${this.prefs.scene === id}">${lbl}</button>`).join('')}
        </div>` : ''}
      </fieldset>`;
    }

    bindSetup(container, rerenderFn) {
      container.querySelectorAll('[data-bm-on]').forEach((b) => {
        b.onclick = () => { this.prefs.enabled = b.dataset.bmOn === '1'; rerenderFn(); };
      });
      container.querySelectorAll('[data-bm-f]').forEach((b) => {
        b.onclick = () => { this.prefs.fighter = b.dataset.bmF; rerenderFn(); };
      });
      container.querySelectorAll('[data-bm-sc]').forEach((b) => {
        b.onclick = () => { this.prefs.scene = b.dataset.bmSc; rerenderFn(); };
      });
    }

    startSession(kind) {
      this.destroy();
      if (!this.prefs.enabled) { this.state = null; return; }
      this.state = {
        fighter: this.prefs.fighter,
        pHp: P_MAX, mHp: M_MAX, combo: 0,
        megaDone: false, megaPending: false,
        kind, lastMove: '',
      };
      ensureManifest().then(() => preloadFighter(this.prefs.fighter));
    }

    resolveArenaId() {
      if (this.prefs.scene !== 'auto') return this.prefs.scene;
      if (this.state?.fighter === 'megax' || this.state?.fighter === 'charizard') return 'volcano';
      return 'stadium';
    }

    mountInto(hostEl, kind) {
      if (!this.prefs.enabled || !this.state || !hostEl) return;
      this.state.kind = kind;
      const f = FIGHTERS[this.state.fighter];
      const pPct = Math.max(0, this.state.pHp / P_MAX * 100);
      const mPct = Math.max(0, this.state.mHp / M_MAX * 100);
      const limit = this.timeLimitFor(kind);

      let shell = hostEl.querySelector('#bmWrap');
      if (!shell) {
        hostEl.insertAdjacentHTML('afterbegin', `
        <div class="bm-wrap" id="bmWrap">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;flex-wrap:wrap">
            <div class="bm-sc-mini" role="group" aria-label="切換動態場景">
              ${ARENA_LABELS.map(([id, lbl]) => `<button type="button" data-bm-live="${id}">${lbl}</button>`).join('')}
            </div>
          </div>
          <div class="bm-arena-shell">
            <div class="bm-arena" id="bmArena">
              <div id="bmComboSlot"></div>
              <div class="bm-fighter left" id="bmLeftF"><div class="bm-shadow"></div><canvas id="bmPCanvas" width="384" height="384"></canvas></div>
              <div class="bm-fighter right" id="bmRightF"><div class="bm-shadow"></div><canvas id="bmMCanvas" width="384" height="384"></canvas></div>
            </div>
          </div>
          <div class="bm-hp-row">
            <div class="bm-hp-card ${this.state.fighter === 'megax' ? 'megax' : ''}" id="bmPCard">
              <div class="bm-hp-head"><span id="bmPName">${f.name} <small>${f.sub}</small></span><span id="bmPHpN">${this.state.pHp} / ${P_MAX}</span></div>
              <div class="bm-hp-track"><div class="bm-hp-ghost" id="bmPHpG" style="width:${pPct}%"></div><div class="bm-hp-fill" id="bmPHpF" style="width:${pPct}%"></div></div>
            </div>
            <div class="bm-hp-card">
              <div class="bm-hp-head"><span>超夢 <small>學測 BOSS</small></span><span id="bmMHpN">${this.state.mHp} / ${M_MAX}</span></div>
              <div class="bm-hp-track"><div class="bm-hp-ghost" id="bmMHpG" style="width:${mPct}%"></div><div class="bm-hp-fill" id="bmMHpF" style="width:${mPct}%"></div></div>
            </div>
          </div>
          <div class="bm-mega-gauge" id="bmMegaGauge" ${this.prefs.fighter === 'charizard' ? '' : 'hidden'}></div>
          <div class="bm-timer">
            <div class="bm-timer-meta"><span>倒數計時：<b id="bmTNum">${limit.toFixed(1)} 秒</b></span><span id="bmTHint" style="font-weight:700">${f.moves.crit.hint}</span></div>
            <div class="bm-timer-track"><div class="bm-timer-fill" id="bmTFill"></div><div class="bm-timer-marks"><i style="left:33.33%"></i><i style="left:66.66%"></i></div></div>
          </div>
        </div>`);

        const arena = document.getElementById('bmArena');
        this.pSprite = new SpritePlayer(document.getElementById('bmPCanvas'), this.state.fighter);
        this.mSprite = new SpritePlayer(document.getElementById('bmMCanvas'), 'mewtwo');
        this.pSprite.play(this.state.pHp <= 0 ? 'ko' : 'idle', { loop: this.state.pHp > 0, holdLast: this.state.pHp <= 0 });
        this.mSprite.play(this.state.mHp <= 0 ? 'ko' : 'idle', { loop: this.state.mHp > 0, holdLast: this.state.mHp <= 0 });

        this.vfx?.destroy();
        this.vfx = window.BattleVFXEngine ? new window.BattleVFXEngine(arena) : null;
        this.initStageBgIfReady();

        hostEl.querySelectorAll('[data-bm-live]').forEach((b) => {
          b.onclick = () => { this.prefs.scene = b.dataset.bmLive; this.applyArena(); };
        });
        this._startLoop();
      }
      this.applyArena();
      this._updateUI();
    }

    initStageBgIfReady() {
      const arena = document.getElementById('bmArena');
      if (!arena || !window.BattleStageBG) return;
      if (this.stageBg) return;
      this.stageBg = new window.BattleStageBG(arena, { assets: ASSET_BASE + 'stage_bg/assets/' });
      this.applyArena();
    }

    applyArena() {
      const id = this.resolveArenaId();
      if (this.stageBg) this.stageBg.setArena(id);
      const lf = document.getElementById('bmLeftF'), rf = document.getElementById('bmRightF');
      if (lf) lf.style.bottom = id === 'canal' ? '22%' : '10px';
      if (rf) rf.style.bottom = id === 'canal' ? '22%' : '14px';
      document.querySelectorAll('[data-bm-live]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.bmLive === id));
    }

    _startLoop() {
      cancelAnimationFrame(this.rafId);
      this.lastTs = performance.now();
      let slow = 1 / 60, seen = 0;
      const loop = (now) => {
        const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTs) / 1000));
        // 手機跑不動時，自動降低背景解析度，讓動作保持順
        slow = slow * 0.97 + dt * 0.03;
        if (++seen > 150 && slow > 1 / 40 && this.stageBg && (this.stageBg.maxScale || 3) > 1.5) { this.stageBg.maxScale = (this.stageBg.maxScale || 3) > 2 ? 2 : 1.5; this.stageBg.resize?.(); seen = 0; slow = 1 / 60; }
        this.lastTs = now;
        this.pSprite?.step(dt);
        this.mSprite?.step(dt);
        if (document.getElementById('bmArena')) this.rafId = requestAnimationFrame(loop);
      };
      this.rafId = requestAnimationFrame(loop);
    }

    startQuestionTimer(kind, onTimeout) {
      this.stopTimer();
      if (!this.prefs.enabled || !this.state) return;
      this.qLimitSec = this.timeLimitFor(kind);
      this.qStartMs = performance.now();
      this.ratio = 1;
      this.onTimeoutCb = onTimeout;
      const tick = () => {
        if (!this.state || !document.getElementById('bmTFill')) return;
        const elapsed = (performance.now() - this.qStartMs) / 1000;
        const left = Math.max(0, this.qLimitSec - elapsed);
        this.ratio = left / this.qLimitSec;
        this._updateTimerUI(left, this.ratio);
        if (left <= 0) {
          this.stopTimer();
          const cb = this.onTimeoutCb; this.onTimeoutCb = null;
          if (cb) cb();
          return;
        }
        this.timerRaf = requestAnimationFrame(tick);
      };
      this.timerRaf = requestAnimationFrame(tick);
    }

    stopTimer() { cancelAnimationFrame(this.timerRaf); this.timerRaf = 0; }

    _updateTimerUI(leftSec, r) {
      const f = FIGHTERS[this.state.fighter];
      const fill = document.getElementById('bmTFill'), num = document.getElementById('bmTNum'), hint = document.getElementById('bmTHint');
      if (fill) { fill.style.width = (r * 100).toFixed(1) + '%'; fill.className = 'bm-timer-fill' + (r <= 0.33 ? ' danger' : r <= 0.66 ? ' mid' : ''); }
      if (num) num.textContent = leftSec.toFixed(1) + ' 秒';
      if (hint) hint.textContent = r > 0.66 ? f.moves.crit.hint : r > 0.33 ? f.moves.med.hint : f.moves.light.hint;
    }

    _later(fn, ms) { const id = setTimeout(fn, ms); this.timers.push(id); return id; }
    _clearTimers() { this.timers.forEach(clearTimeout); this.timers = []; }

    _pop(xPct, yPct, numText, label, cls) {
      const arena = document.getElementById('bmArena'); if (!arena) return;
      const el = document.createElement('div');
      el.className = 'bm-pop ' + cls;
      el.style.left = xPct + '%'; el.style.top = yPct + '%';
      el.innerHTML = `<span class="n">${numText}</span><span class="l">${label}</span>`;
      arena.appendChild(el);
      this._later(() => el.remove(), 1200);
    }
    _banner(text, extra = '') {
      const arena = document.getElementById('bmArena'); if (!arena) return;
      arena.querySelectorAll('.bm-banner').forEach((x) => x.remove());
      const b = document.createElement('div');
      b.className = 'bm-banner' + (extra ? ' ' + extra : '');
      b.textContent = text;
      arena.appendChild(b);
      this._later(() => b.remove(), 1500);
    }
    _koStamp(text, cls = '') {
      const arena = document.getElementById('bmArena'); if (!arena) return;
      const s = document.createElement('div');
      s.className = 'bm-ko' + (cls ? ' ' + cls : '');
      s.textContent = text;
      arena.appendChild(s);
      this._later(() => s.remove(), 1400);
    }

    _updateUI() {
      if (!this.state) return;
      const st = this.state, f = FIGHTERS[st.fighter];
      const pPct = Math.max(0, st.pHp / P_MAX * 100), mPct = Math.max(0, st.mHp / M_MAX * 100);
      const pf = document.getElementById('bmPHpF'), pg = document.getElementById('bmPHpG'), pn = document.getElementById('bmPHpN');
      const mf = document.getElementById('bmMHpF'), mg = document.getElementById('bmMHpG'), mn = document.getElementById('bmMHpN');
      if (pf) { pf.style.width = pPct + '%'; pf.className = 'bm-hp-fill' + (pPct <= 25 ? ' low' : pPct <= 55 ? ' warn' : ''); }
      if (pg) pg.style.width = pPct + '%';
      if (pn) pn.textContent = `${Math.max(0, st.pHp)} / ${P_MAX}`;
      if (mf) { mf.style.width = mPct + '%'; mf.className = 'bm-hp-fill' + (mPct <= 25 ? ' low' : mPct <= 55 ? ' warn' : ''); }
      if (mg) mg.style.width = mPct + '%';
      if (mn) mn.textContent = `${Math.max(0, st.mHp)} / ${M_MAX}`;
      const pCard = document.getElementById('bmPCard'), pName = document.getElementById('bmPName');
      if (pCard) pCard.className = 'bm-hp-card' + (st.fighter === 'megax' ? ' megax' : '');
      if (pName) pName.innerHTML = `${f.name} <small>${f.sub}</small>`;
      const cs = document.getElementById('bmComboSlot');
      if (cs) cs.innerHTML = st.combo >= 2 ? `<div class="bm-combo${st.fighter === 'megax' ? ' megax' : ''}">${st.combo} 連擊 COMBO${st.fighter === 'megax' ? '・MEGA X' : ''}！</div>` : '';
      const mgEl = document.getElementById('bmMegaGauge');
      if (mgEl && this.prefs.fighter === 'charizard') {
        mgEl.hidden = false;
        mgEl.innerHTML = st.fighter === 'megax'
          ? '<span style="color:#0ea5e9;font-weight:700">💎 已超級進化：超級噴火龍 X（蒼藍烈焰威力 UP！）</span>'
          : `<span>超級進化充能（${MEGA_COMBO} 連擊進化成噴火龍 X）</span><span class="bm-mega-dots">${[0, 1, 2].map((i) => `<i class="${i < Math.min(MEGA_COMBO, st.combo) ? 'on' : ''}"></i>`).join('')}</span>`;
      }
    }

    _triggerMega() {
      const st = this.state;
      if (!st || st.fighter !== 'charizard' || st.megaDone) return;
      st.megaDone = true; st.megaPending = true;
      const arena = document.getElementById('bmArena'), lf = document.getElementById('bmLeftF');
      SFX.mega();
      this._banner('💎 鑰石共鳴！噴火龍 超級進化 → 超級噴火龍 X！！', 'fin-blue');
      arena?.classList.add('mega-cin');
      this.stageBg?.setCameraFocus(-0.65, 0.08);
      this.vfx?.triggerSkill('transform_burst', lf, null, 1700);
      this.pSprite?.setChar('charizard');
      this.pSprite?.play('mega_evolve', {
        loop: false,
        onDone: () => {
          st.megaPending = false;
          st.fighter = 'megax';
          st.pHp = Math.min(P_MAX, st.pHp + 20);
          this.pSprite?.setChar('megax');
          this.pSprite?.play('idle', { loop: true });
          arena?.classList.remove('mega-cin');
          this.stageBg?.setCameraFocus(0, 0);
          this._updateUI();
        },
      });
      this._later(() => {
        this.stageBg?.burst();
        this._koStamp('MEGA X!', 'mega');
        this._pop(26, 12, '+20 HP', '超級進化！', 'blue');
      }, 740);
    }

    onAnswer(ok, isTimeout = false) {
      this.stopTimer();
      if (!this.prefs.enabled || !this.state) return null;
      this._clearTimers();
      const st = this.state;
      const arena = document.getElementById('bmArena'), lf = document.getElementById('bmLeftF'), rf = document.getElementById('bmRightF');
      if (!arena || !lf || !rf) return null;

      if (ok) {
        st.combo++;
        const tier = this.ratio > 0.66 ? 'crit' : this.ratio > 0.33 ? 'med' : 'light';
        const f = FIGHTERS[st.fighter];
        const baseMv = f.moves[tier];
        const isFinisher = (st.mHp - baseMv.dmg <= 0);
        const mv = isFinisher ? f.moves.fin : baseMv;
        const dmg = isFinisher ? st.mHp : mv.dmg;
        st.mHp = Math.max(0, st.mHp - dmg);
        st.lastMove = mv.name;
        const willMega = (st.fighter === 'charizard' && !st.megaDone && st.combo >= MEGA_COMBO && !isFinisher);

        this._banner(`${isFinisher ? '⚡ ' : ''}${f.name}使出「${mv.name}」！${tier === 'crit' && !isFinisher ? '會心一擊！' : ''}`, isFinisher ? (st.fighter === 'megax' ? 'fin-blue' : 'fin') : '');
        if (isFinisher) arena.classList.add('finisher-p');
        if (mv.lunge) { lf.classList.remove('lunge'); void lf.offsetWidth; lf.classList.add('lunge'); this._later(() => lf.classList.remove('lunge'), 680); }
        this.stageBg?.setCameraFocus(isFinisher ? -0.75 : -0.5, 0.08);
        this.vfx?.triggerSkill(mv.vfx, lf, rf, isFinisher ? 1750 : 1450);
        const T = (isFinisher ? 1750 : 1450) / 1000, kind = st.fighter === 'megax' ? 'blue' : st.fighter === 'charizard' ? 'fire' : 'bolt';
        if (!['emerald_slash', 'speed_dash'].includes(mv.vfx)) this.mSprite?.burn(kind, T * 0.3, T * 0.62);
        SFX.hit(st.fighter === 'megax', false);
        this.pSprite?.play(mv.sheet, { loop: false, onDone: willMega ? () => this._later(() => this._triggerMega(), 160) : null });

        this._later(() => {
          if (isFinisher || tier === 'crit') this.stageBg?.burst();
          this._pop(72, 10, `-${dmg}`, isFinisher ? '終結一擊！' : (tier === 'crit' ? '會心一擊！' : '命中！'), mv.pop);
          if (isFinisher) {
            this.mSprite?.play('ko', { holdLast: true });
            this._koStamp('K.O.!!');
          } else {
            this.mSprite?.play('hurt', { loop: false });
          }
          this._updateUI();
        }, isFinisher ? 520 : 420);
        this._later(() => { arena.classList.remove('finisher-p'); this.stageBg?.setCameraFocus(0, 0); }, isFinisher ? 1500 : 1100);
        return { moveName: mv.name, ended: st.mHp <= 0 };
      } else {
        st.combo = 0;
        const dmg = isTimeout ? 26 : 22;
        const isFinisher = (st.pHp - dmg <= 0);
        st.pHp = Math.max(0, st.pHp - dmg);
        const skillId = isFinisher ? 'mind_crush' : (isTimeout ? 'psychic_telekinesis' : 'shadow_orb');
        const mvName = isFinisher ? '精神擊破' : (isTimeout ? '精神強念' : '波導彈');
        st.lastMove = mvName;

        this._banner(`${isFinisher ? '🔮 終結技！' : (isTimeout ? '⏰ 時間到！' : '')}超夢使出「${mvName}」！`, isFinisher ? 'fin-boss' : '');
        if (isFinisher) arena.classList.add('finisher-m');
        this.stageBg?.setCameraFocus(isFinisher ? 0.75 : 0.5, 0.08);
        this.vfx?.triggerSkill(skillId, rf, lf, isFinisher ? 1850 : 1450);
        SFX.hit(false, true);
        this.mSprite?.play(isFinisher ? 'finisher' : 'psychic', { loop: false });

        this._later(() => {
          this.stageBg?.burst();
          this._pop(28, 10, `-${dmg}`, isFinisher ? '精神擊破！' : (isTimeout ? '時間到！' : '受到反擊！'), 'boss' + (isFinisher ? ' fin' : ''));
          if (isFinisher) {
            this.pSprite?.play('ko', { holdLast: true });
            this._koStamp('K.O.!!', 'lose');
          } else {
            this.pSprite?.play('hurt', { loop: false });
          }
          this._updateUI();
        }, isFinisher ? 1220 : 440);
        this._later(() => { arena.classList.remove('finisher-m'); this.stageBg?.setCameraFocus(0, 0); }, isFinisher ? 1750 : 1150);
        return { moveName: mvName, ended: st.pHp <= 0 };
      }
    }

    isBattleEnded() {
      return !!(this.prefs.enabled && this.state && (this.state.pHp <= 0 || this.state.mHp <= 0));
    }

    getResultHeadline() {
      if (!this.prefs.enabled || !this.state) return '';
      if (this.state.mHp <= 0) return '🏆 勝利！你擊敗了學測 BOSS 超夢！';
      if (this.state.pHp <= 0) return '💀 惜敗！再挑戰一次擊倒超夢！';
      return `⚔️ 對戰結束（我方 HP ${this.state.pHp} vs 超夢 HP ${this.state.mHp}）`;
    }

    destroy() {
      this.stopTimer();
      this._clearTimers();
      cancelAnimationFrame(this.rafId);
      this.vfx?.destroy(); this.vfx = null;
      this.stageBg?.destroy(); this.stageBg = null;
      this.pSprite = null; this.mSprite = null;
    }
  }

  window.battleQuiz = new BattleQuizController();
})();
