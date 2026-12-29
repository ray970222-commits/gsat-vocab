// 給行為比對用的假瀏覽器：時間、亂數、圖片、畫布、音效都是假的，但會把對戰程式做的每件事記下來。
import vm from 'node:vm';

const FRAME = 1000 / 60;
const fnv = (h, s) => { for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
export const seeded = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// 畫面上各元素的位置（手機直式）
const BOX = {
  bmArena: [0, 60, 360, 250], bmLeftF: [12, 150, 150, 150], bmRightF: [198, 146, 150, 150],
  bmPCanvas: [12, 55, 150, 150], bmMCanvas: [198, 146, 150, 150], qBody: [0, 340, 360, 300],
};
const VOID = new Set(['br', 'img', 'input']);

export function createWorld({ manifest, search = '', seed = 1, images = true, reduced = false }) {
  let now = 1000, seq = 0, draw = 2166136261, drawn = 0, lastDraw = 0;
  const log = [], timers = new Map(), rafs = new Map();
  const say = (s) => log.push(`${Math.round(now - 1000)} ${s}`);
  const paint = (s) => { draw = fnv(draw, s); drawn++; };

  const after = (fn, ms = 0) => { const id = ++seq; timers.set(id, { at: now + Math.max(0, ms), id, fn }); return id; };
  const runTimers = async () => {
    for (;;) {
      let next = null;
      for (const t of timers.values()) if (t.at <= now && (!next || t.at < next.at || (t.at === next.at && t.id < next.id))) next = t;
      if (!next) return;
      timers.delete(next.id); next.fn(); await flush();
    }
  };
  const flush = () => new Promise((ok) => setImmediate(ok));
  async function advance(ms) {
    for (const end = now + ms; now < end - 0.001;) {
      now += FRAME;
      await runTimers();
      const q = [...rafs.values()]; rafs.clear(); for (const f of q) f(now);
      await flush();
      if (now - lastDraw >= 250) { lastDraw = now; if (drawn) { say(`draw ${draw.toString(36)}`); drawn = 0; } }
    }
  }

  const str = (v) => v instanceof El ? v.label() : v instanceof FakeImage ? 'img:' + v._src : typeof v === 'number' ? String(Math.round(v * 1000) / 1000) : typeof v === 'object' && v ? JSON.stringify(v) : String(v);
  function context(el) {
    const props = {}, me = {
      createLinearGradient: (...a) => grad('L', a), createRadialGradient: (...a) => grad('R', a),
    };
    const grad = (k, a) => { const g = { s: k + a.map(str) }; return { addColorStop(p, c) { g.s += `|${str(p)}${c}`; }, toJSON: () => g.s }; };
    return new Proxy(me, {
      get: (t, k) => k in t ? t[k] : k in props ? props[k] : (...a) => paint(`${el.label()}.${String(k)}(${a.map(str).join()})`),
      set: (t, k, v) => { props[k] = v; paint(`${el.label()}.${String(k)}=${str(v)}`); return true; },
    });
  }

  class El {
    constructor(tag) { this.tag = tag; this.attrs = {}; this.kids = []; this.parentNode = null; this.cls = []; this._text = ''; this.n = 0; this.listeners = {}; const el = this;
      this.style = new Proxy({}, { get(t, k) { return k === 'setProperty' ? (n, v) => { if (t[n] !== v) { t[n] = v; say(`${el.label()} style.${n}=${v}`); } } : t[k]; }, set(t, k, v) { if (t[k] !== v) { t[k] = v; say(`${el.label()} style.${String(k)}=${v}`); } return true; } });
      this.dataset = new Proxy({}, { get: (t, k) => el.attrs['data-' + String(k).replace(/[A-Z]/g, (c) => '-' + c.toLowerCase())], set: (t, k, v) => { el.attrs['data-' + String(k).replace(/[A-Z]/g, (c) => '-' + c.toLowerCase())] = String(v); return true; } });
      this.classList = {
        add: (...c) => c.forEach((x) => { if (!this.cls.includes(x)) { this.cls.push(x); say(`${this.label()} +${x}`); } }),
        remove: (...c) => c.forEach((x) => { const i = this.cls.indexOf(x); if (i >= 0) { this.cls.splice(i, 1); say(`${this.label()} -${x}`); } }),
        contains: (c) => this.cls.includes(c),
        toggle: (c, on = !this.cls.includes(c)) => { this.classList[on ? 'add' : 'remove'](c); return on; },
      };
    }
    label() { return this.attrs.id ? '#' + this.attrs.id : this.tag + (this.cls[0] ? '.' + this.cls[0] : ''); }
    get id() { return this.attrs.id || ''; } set id(v) { this.attrs.id = v; }
    get className() { return this.cls.join(' '); }
    set className(v) { if (this.className !== v) { this.cls = v.split(/\s+/).filter(Boolean); say(`${this.label()} class=${v}`); } }
    get hidden() { return 'hidden' in this.attrs; }
    set hidden(v) { if (!!v !== this.hidden) { if (v) this.attrs.hidden = ''; else delete this.attrs.hidden; say(`${this.label()} hidden=${!!v}`); } }
    get width() { return +(this.attrs.width || 300); } set width(v) { this.attrs.width = v; say(`${this.label()} width=${v}`); }
    get height() { return +(this.attrs.height || 150); } set height(v) { this.attrs.height = v; say(`${this.label()} height=${v}`); }
    get textContent() { return this._text; } set textContent(v) { v = String(v); if (this._text !== v) { this._text = v; this.kids = []; say(`${this.label()} text=${v}`); } }
    set innerHTML(v) { v = String(v); say(`${this.label()} html=${squash(v)}`); this.kids = []; parse(v, this); }
    setAttribute(k, v) { if (this.attrs[k] !== v) { this.attrs[k] = v; say(`${this.label()} ${k}=${v}`); } }
    insertAdjacentHTML(where, v) { say(`${this.label()} insert=${squash(v)}`); parse(v, this); }
    appendChild(c) { c.remove(true); c.parentNode = this; this.kids.push(c); say(`${this.label()} append ${c.label()}`); return c; }
    remove(quiet) { const p = this.parentNode; if (!p) return; p.kids.splice(p.kids.indexOf(this), 1); this.parentNode = null; if (quiet !== true) say(`${this.label()} removed`); }
    all() { return this.kids.flatMap((k) => [k, ...k.all()]); }
    matches(s) {
      const m = s.match(/#[\w-]+|\.[\w-]+|\[[^\]]+\]|^[a-z]\w*/g) || [];
      return m.join('') === s && m.every((p) => p[0] === '#' ? this.attrs.id === p.slice(1) : p[0] === '.' ? this.cls.includes(p.slice(1)) : p[0] === '[' ? p.slice(1, -1).split('=')[0] in this.attrs : this.tag === p);
    }
    querySelectorAll(sel) { const parts = sel.trim().split(/\s+/), last = parts.pop(); return this.all().filter((e) => { if (!e.matches(last)) return false; let p = e.parentNode; for (const q of [...parts].reverse()) { while (p && !p.matches(q)) p = p.parentNode; if (!p) return false; p = p.parentNode; } return true; }); }
    querySelector(s) { return this.querySelectorAll(s)[0] || null; }
    box() { return BOX[this.attrs.id] || [0, 0, 100, 20]; }
    getBoundingClientRect() { const [left, top, width, height] = this.box(); return { left, top, width, height, right: left + width, bottom: top + height }; }
    get offsetWidth() { return this.box()[2]; } get offsetHeight() { return this.box()[3]; } get offsetLeft() { return this.box()[0]; } get offsetTop() { return this.box()[1]; }
    get clientWidth() { return this.box()[2]; } get clientHeight() { return this.box()[3]; }
    showModal() { this.attrs.open = ''; } close() { delete this.attrs.open; }
    getContext() { return this._ctx ||= context(this); }
    addEventListener(k, f) { (this.listeners[k] ||= []).push(f); }
    animate(frames, opt) {
      say(`${this.label()} animate ${JSON.stringify(frames)} ${JSON.stringify(opt)}`);
      const a = { onfinish: null, oncancel: null, cancel: () => { if (!timers.delete(id)) return; say(`${this.label()} animate-cancel`); a.oncancel?.(); } };
      const id = after(() => a.onfinish?.(), opt.duration); return a;
    }
  }
  const squash = (s) => s.replace(/\s+/g, ' ').replace(/> </g, '><').trim();
  function parse(html, root) {
    const stack = [root];
    for (const m of html.matchAll(/<(\/?)([a-z][\w-]*)([^>]*)>|([^<]+)/gi)) {
      const top = stack[stack.length - 1];
      if (m[4] !== undefined) { if (m[4].trim()) top._text += m[4].trim(); continue; }
      if (m[1]) { while (stack.length > 1 && stack.pop().tag !== m[2]); continue; }
      const e = new El(m[2]);
      for (const a of m[3].matchAll(/([\w-]+)(?:="([^"]*)")?/g)) if (a[1] === 'class') e.cls = (a[2] || '').split(/\s+/).filter(Boolean); else e.attrs[a[1]] = a[2] ?? '';
      e.parentNode = top; top.kids.push(e); if (!VOID.has(m[2])) stack.push(e);
    }
  }
  class FakeImage {
    constructor() { this.l = {}; }
    addEventListener(k, f) { (this.l[k] ||= []).push(f); }
    set src(v) {
      this._src = v; say(`load ${v}`);
      after(() => { const ev = images ? 'load' : 'error'; this['on' + ev]?.(); (this.l[ev] || []).forEach((f) => f()); }, 40);
    }
    decode() { return Promise.resolve(); }
  }
  const param = (n) => ({ setValueAtTime: (v, t) => say(`${n} ${str(v)}@${str(t)}`), exponentialRampToValueAtTime: (v, t) => say(`${n}> ${str(v)}@${str(t)}`) });
  class FakeAudio {
    constructor() { this.state = 'running'; this.sampleRate = 40; this.destination = {}; }
    get currentTime() { return (now - 1000) / 1000; }
    resume() { return Promise.resolve(); }
    node(n) { return { frequency: param(n + '.f'), gain: param(n + '.g'), Q: {}, connect: (x) => x, start: (t) => say(`${n} start ${str(t ?? 0)}`), stop() {}, set type(v) { say(`${n} ${v}`); } }; }
    createOscillator() { return this.node('osc'); } createGain() { return this.node('gain'); } createBufferSource() { return this.node('noise'); } createBiquadFilter() { return this.node('filter'); }
    createBuffer(c, n) { const d = new Float32Array(n); return { getChannelData: () => d }; }
  }
  class FakeVFX {
    constructor(el) { say(`vfx new ${el.label()}`); this.until = 0; }
    get active() { return now < this.until; }
    triggerSkill(id, from, to, ms) { this.until = now + ms; say(`vfx ${id} ${from?.label()} ${to?.label()} ${ms}`); }
    destroy() { say('vfx destroy'); }
  }
  class FakeStage {
    constructor(el, o) { say(`stage new ${o.assets}`); }
    setArena(id) { this.arena = id; say(`stage ${id}`); } setCameraFocus(x, y) { say(`stage focus ${x} ${y}`); } burst() { say('stage burst'); }
    resize() { say(`stage scale ${this.maxScale}`); } destroy() { say('stage destroy'); }
  }

  const body = new El('body');
  const document = { body, createElement: (t) => new El(t), getElementById: (id) => body.all().find((e) => e.attrs.id === id) || null, querySelector: (s) => body.querySelector(s), querySelectorAll: (s) => body.querySelectorAll(s) };
  const win = {
    document, console, URL, URLSearchParams, navigator: {}, location: { search, href: 'http://test/' + search }, innerWidth: 360, innerHeight: 780, scrollY: 0,
    performance: { now: () => now }, setTimeout: (f, ms) => after(f, ms), clearTimeout: (id) => { timers.delete(id); },
    requestAnimationFrame: (f) => { const id = ++seq; rafs.set(id, f); return id; }, cancelAnimationFrame: (id) => { rafs.delete(id); },
    matchMedia: () => ({ matches: reduced }), Image: FakeImage, AudioContext: FakeAudio, BattleVFXEngine: FakeVFX, BattleStageBG: FakeStage,
    ResizeObserver: class { observe() {} disconnect() {} },
    fetch: (u) => { say(`fetch ${u}`); return Promise.resolve({ ok: true, json: () => Promise.resolve(JSON.parse(manifest)) }); },
  };
  win.window = win;
  const ctx = vm.createContext(win);
  vm.runInContext('(r) => { Math.random = r; }', ctx)(seeded(seed));
  return {
    win, body, log, say, advance, flush, El,
    run: (code, filename) => vm.runInContext(code, ctx, { filename }),
    get now() { return now; },
  };
}
