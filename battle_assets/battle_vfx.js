/**
 * BattleVFXEngine (Palette-Tuned for Pikachu / Charizard / Mega Charizard X / Mewtwo)
 * WebGL Cel-Shaded Flames + 12-Stop Bluefire Ramp + 9-Layer Anime Lightning + 3D Icosahedron Psychic Rocks
 */
const GRADIENT_STOPS = {
  electric: ['rgba(255, 242, 130, 0.48) 0%', 'rgba(62, 86, 178, 0.40) 46%', 'rgba(12, 15, 48, 0.78) 100%'],
  fire:     ['rgba(255, 148, 46, 0.48) 0%', 'rgba(178, 46, 16, 0.42) 50%', 'rgba(42, 8, 10, 0.72) 100%'],
  dragon:   ['rgba(74, 240, 152, 0.44) 0%', 'rgba(18, 118, 66, 0.40) 48%', 'rgba(6, 28, 18, 0.74) 100%'],
  bluefire: ['rgba(68, 168, 250, 0.44) 0%', 'rgba(16, 44, 128, 0.58) 46%', 'rgba(4, 8, 28, 0.84) 100%'],
  psychic:  ['rgba(212, 124, 255, 0.48) 0%', 'rgba(94, 26, 175, 0.42) 45%', 'rgba(16, 6, 40, 0.76) 100%'],
};

// Tuned 4-layer cel colors matching our hand-drawn sprite sheets
const FLAME_COLORS = {
  fire:     ['#d9260a', '#ff6e14', '#ffd02b', '#fffbe0'],
  dragon:   ['#0b8c42', '#22c55e', '#7ef2a6', '#f2fff7'],
  bluefire: ['#1e38d8', '#1f8cff', '#66e2ff', '#f2ffff'],
  psychic:  ['#5b18b8', '#9b3dff', '#d88cff', '#faf0ff'],
};

// Continuous 12-stop ramp tuned to Mega Charizard X's azure-cyan flames
const FLAME_RAMPS = {
  bluefire: ['#071454', '#0b2492', '#103cc8', '#155ceb', '#1e7dff', '#309eff', '#52beff', '#7ad8ff', '#a4e8ff', '#caf4ff', '#e6fbff', '#ffffff'],
};

// 9-layer tapered anime lightning cross-section tuned to Pikachu's golden-yellow + bright pale-cyan spark core
const BOLT_LAYERS = [
  [1.46, '#fff396'], [1.32, '#f29e00'], [1.14, '#ffb508'], [0.96, '#ffcb18'], [0.78, '#ffde3b'],
  [0.60, '#ffec6e'], [0.46, '#fff6a6'], [0.34, '#e8fbff'], [0.23, '#ffffff'],
];
const BOLT_LAYERS_THIN = [[1.68, '#fff4a8'], [1.18, '#f7ab05'], [0.84, '#ffd930'], [0.44, '#f0fcff']];
const BOLT_GLOW = '#ffe866';

const BASE_RADIUS = 90;
const FLOOR = 0.84;
const CHARGE = 0.16;
const ARRIVE = 0.30;
const RELEASE = 0.76;
const BOLT_REDRAW = 0.06;

const TAU = Math.PI * 2;
const rand = (min, max) => min + Math.random() * (max - min);
const spread = (range) => (Math.random() - 0.5) * range;
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const hexToRgb = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
};

const VERTEX_SHADER = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = vec2(aPos.x * 0.5 + 0.5, 0.5 - aPos.y * 0.5);
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

const FRAGMENT_SHADER = `
precision highp float;
uniform sampler2D uNoise;
uniform vec2 uSize;
uniform vec2 uFrom, uTo;
uniform float uUnit;
uniform float uAge, uSeed, uMode;
uniform float uHead, uTail;
uniform float uImpact;
uniform float uPower;
uniform vec3 uC0, uC1, uC2, uC3;
uniform sampler2D uRamp;
uniform float uDetail;
varying vec2 vUv;

float noise(vec3 x) {
  vec3 i = floor(x), f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  vec2 uv = i.xy + vec2(37.0, 239.0) * i.z + f.xy;
  vec2 rg = texture2D(uNoise, (uv + 0.5) / 256.0).rg;
  return mix(rg.x, rg.y, f.z);
}
float turbulence(vec2 p, float t) {
  float a = noise(vec3(p, t + uSeed));
  float b = noise(vec3(p * 2.1 + a * 1.1, t * 1.6 + uSeed));
  return a * 0.66 + b * 0.34 - 0.5;
}
float strands(vec2 p, float t) {
  float bend = noise(vec3(p * vec2(0.9, 1.2), t + uSeed)) * 1.7;
  float a = 1.0 - abs(2.0 * noise(vec3(p.x * 0.9, p.y * 5.2 + bend * 1.8, t * 1.4 + uSeed)) - 1.0);
  float b = 1.0 - abs(2.0 * noise(vec3(p.x * 2.1, p.y * 11.0 + bend * 3.4, t * 2.2 + uSeed)) - 1.0);
  return a * a * 0.62 + b * b * 0.38 - 0.42;
}
float stream(vec2 p) {
  vec2 axis = (uTo - uFrom) / uUnit;
  float len = max(length(axis), 0.01);
  vec2 dir = axis / len;
  vec2 q = p - uFrom / uUnit;
  float s = dot(q, dir);
  float v = dot(q, vec2(-dir.y, dir.x));
  float along = clamp(s / len, 0.0, 1.0);
  v += sin(s * 2.6 - uAge * 13.0) * 0.1 * along;
  float width = mix(0.16, 0.74, pow(along, 0.75));
  float n = turbulence(vec2(s * 1.35 - uAge * 8.5, v * 1.9), uAge * 1.3);
  float f = 1.0 - abs(v) / width + n * mix(0.7, 2.1, along);
  if (uDetail > 0.5) {
    f += strands(vec2(s * 1.1 - uAge * 9.5, v + n * 0.35), uAge) * mix(0.35, 0.8, along);
    f += turbulence(vec2(s * 5.0 - uAge * 15.0, v * 6.5), uAge * 2.0) * 0.42 * along;
  }
  f -= max(0.0, s - uHead * len + 0.35) * 2.6;
  f -= max(0.0, uTail * len - s + 0.1) * 2.2;
  f -= max(0.0, -s) * 9.0;
  return uHead > 0.0 ? f : -2.0;
}
float burst(vec2 p) {
  if (uImpact <= 0.0) return -2.0;
  vec2 q = p - uTo / uUnit;
  float up = max(0.0, -q.y);
  q.y = q.y < 0.0 ? q.y * 0.66 : q.y * 1.15;
  float r = length(q);
  vec2 d = q / max(r, 0.001);
  float n = turbulence(d * 1.7 + vec2(0.0, uAge * 1.5) - d * uAge * 2.6, r * 1.1 - uAge * 3.0);
  float lick = turbulence(vec2(p.x * 2.6, p.y * 1.3 + uAge * 6.5), uAge);
  float f = 1.08 * uImpact - r + n * 1.0 + lick * (0.5 + up * 0.9) - (1.0 - uImpact) * 0.5;
  if (uDetail > 0.5) {
    f += strands(vec2(p.y * 1.0 + uAge * 6.8, p.x + lick * 0.6), uAge) * 0.62;
    f += turbulence(vec2(p.x * 6.0, p.y * 3.6 + uAge * 10.0), uAge * 1.8) * 0.45;
  }
  return f;
}
float pillar(vec2 p) {
  vec2 q = p - uFrom / uUnit;
  float h = -q.y;
  float n = turbulence(vec2(q.x * 2.1, q.y * 1.15 + uAge * 5.6), uAge * 0.9);
  float width = max(0.35, 1.3 - 0.16 * h);
  float f = 1.15 - abs(q.x + sin(h * 2.4 - uAge * 8.0) * 0.1 * h) / width - max(h, 0.0) / 2.7 + n * (0.9 + h * 0.75);
  f -= max(0.0, -h) * 4.0 + q.x * q.x * max(0.0, 0.3 - h) * 0.4;
  return f - (1.0 - uPower) * 2.6;
}
void main() {
  vec2 p = vUv * uSize / uUnit;
  float f = uMode < 0.5 ? max(stream(p), burst(p)) : pillar(p);
  const float E = 0.03;
  vec3 col = uC0;
  col = mix(col, uC1, smoothstep(0.24 - E, 0.24 + E, f));
  col = mix(col, uC2, smoothstep(0.54 - E, 0.54 + E, f));
  col = mix(col, uC3, smoothstep(0.92 - E, 0.92 + E, f));
  float solid = smoothstep(-E, E, f);
  float halo = pow(smoothstep(-0.75, 0.05, f), 2.0) * 0.34;
  float a = max(solid, halo);
  if (uDetail > 0.5) {
    float depth = clamp(f / 1.18, 0.0, 1.0);
    col = texture2D(uRamp, vec2(pow(depth, 0.86) * 0.98 + 0.01, 0.5)).rgb;
    float veil = smoothstep(-0.42, 0.0, f) * 0.5;
    solid = smoothstep(-0.02, 0.06, f);
    a = max(max(solid, veil), halo);
    vec3 outer = mix(uC1, texture2D(uRamp, vec2(0.16, 0.5)).rgb, smoothstep(-0.5, -0.1, f));
    gl_FragColor = vec4(mix(outer, col, solid) * a, a);
    return;
  }
  if (uMode > 1.5) a *= 0.72;
  gl_FragColor = vec4(mix(uC1, col, solid) * a, a);
}`;

class FlameRenderer {
  static create() {
    try { return new FlameRenderer(); }
    catch { return null; }
  }
  constructor() {
    this.canvas = document.createElement('canvas');
    const gl = this.canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false });
    if (!gl) throw new Error('No WebGL');
    this.gl = gl;
    this.lost = false;
    this.canvas.addEventListener('webglcontextlost', () => { this.lost = true; });
    const program = gl.createProgram();
    [[gl.VERTEX_SHADER, VERTEX_SHADER], [gl.FRAGMENT_SHADER, FRAGMENT_SHADER]].forEach(([kind, src]) => {
      const s = gl.createShader(kind);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(program, s);
    });
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(program, 'aPos');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    this._uploadNoise(gl);
    this.ramps = new Map();
    this.loc = {};
    ['uSize', 'uFrom', 'uTo', 'uUnit', 'uAge', 'uSeed', 'uMode', 'uHead', 'uTail', 'uImpact', 'uPower', 'uC0', 'uC1', 'uC2', 'uC3', 'uRamp', 'uDetail']
      .forEach((n) => { this.loc[n] = gl.getUniformLocation(program, n); });
  }
  _uploadNoise(gl) {
    const size = 256;
    const base = new Uint8Array(size * size).map(() => Math.random() * 256);
    const data = new Uint8Array(size * size * 4);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const i = y * size + x;
        data[i * 4] = base[i];
        data[i * 4 + 1] = base[((y + 239) % size) * size + ((x + 37) % size)];
        data[i * 4 + 3] = 255;
      }
    }
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, size, size, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  }
  _useRamp(colors) {
    const { gl } = this;
    gl.activeTexture(gl.TEXTURE1);
    let tex = this.ramps.get(colors);
    if (tex) { gl.bindTexture(gl.TEXTURE_2D, tex); return; }
    const stops = colors.map(hexToRgb);
    const data = new Uint8Array(256 * 4);
    for (let i = 0; i < 256; i++) {
      const pos = (i / 255) * (stops.length - 1);
      const n = Math.min(stops.length - 2, Math.floor(pos));
      for (let c = 0; c < 3; c++) data[i * 4 + c] = stops[n][c] + (stops[n + 1][c] - stops[n][c]) * (pos - n);
      data[i * 4 + 3] = 255;
    }
    tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    this.ramps.set(colors, tex);
  }
  draw(flame, width, height, quality, ctx) {
    const { gl, canvas, loc } = this;
    const pw = Math.max(16, Math.round(width * quality));
    const ph = Math.max(16, Math.round(height * quality));
    if (canvas.width !== pw || canvas.height !== ph) { canvas.width = pw; canvas.height = ph; }
    gl.viewport(0, 0, pw, ph);
    gl.uniform2f(loc.uSize, width, height);
    gl.uniform2f(loc.uFrom, flame.from.x, flame.from.y);
    gl.uniform2f(loc.uTo, flame.to.x, flame.to.y);
    gl.uniform1f(loc.uUnit, flame.radius);
    gl.uniform1f(loc.uAge, flame.age);
    gl.uniform1f(loc.uSeed, flame.seed);
    gl.uniform1f(loc.uMode, flame.mode);
    gl.uniform1f(loc.uHead, flame.head);
    gl.uniform1f(loc.uTail, flame.tail);
    gl.uniform1f(loc.uImpact, flame.impact);
    gl.uniform1f(loc.uPower, flame.power);
    gl.uniform1i(loc.uRamp, 1);
    gl.uniform1f(loc.uDetail, flame.ramp ? 1 : 0);
    this._useRamp(flame.ramp || flame.colors);
    flame.colors.forEach((hex, i) => gl.uniform3fv(loc[`uC${i}`], hexToRgb(hex).map((c) => c / 255)));
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    ctx.drawImage(canvas, 0, 0, width, height);
  }
  destroy() {
    this.gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
}

const G = (1 + Math.sqrt(5)) / 2;
const ROCK_VERTICES = [
  [-1, G, 0], [1, G, 0], [-1, -G, 0], [1, -G, 0], [0, -1, G], [0, 1, G],
  [0, -1, -G], [0, 1, -G], [G, 0, -1], [G, 0, 1], [-G, 0, -1], [-G, 0, 1],
].map((v) => v.map((n) => n / Math.hypot(1, G)));
const ROCK_FACES = [
  [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
  [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1],
];

window.BattleVFXEngine = class BattleVFXEngine {
  constructor(stageElement) {
    this.stage = stageElement;
    this.stage.classList.add('battle-stage-vfx-wrapper');
    this.backCanvas = this._createLayer('canvas', 'vfx-canvas-back');
    this.frontCanvas = this._createLayer('canvas', 'vfx-canvas-front');
    this.envOverlay = this._createLayer('div', 'vfx-env-overlay');
    this.backCtx = this.backCanvas.getContext('2d');
    this.frontCtx = this.frontCanvas.getContext('2d');
    this.flameRenderer = FlameRenderer.create();

    this.flames = []; this.orbs = []; this.bits = []; this.bolts = [];
    this.stars = []; this.rocks = []; this.rings = []; this.flares = [];
    this.emitters = []; this.tasks = []; this.glowCache = new Map();

    this.clock = 0;
    this.env = { type: 'fire', level: 0, offAt: 0 };
    this.active = false;
    this.lastTime = 0;
    this.quality = Math.min(window.devicePixelRatio || 1, 2);
    this._slowFrames = 0;
    this._frame = 0;
    this._loop = this._loop.bind(this);
    this.resize();
    this._observer = new ResizeObserver(() => this.resize());
    this._observer.observe(this.stage);
  }
  _createLayer(tag, className) {
    const el = document.createElement(tag);
    el.className = className;
    el.setAttribute('aria-hidden', 'true');
    this.stage.appendChild(el);
    return el;
  }
  resize() {
    const w = this.stage.clientWidth, h = this.stage.clientHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (!w || !h || (w === this.width && h === this.height && dpr === this.dpr)) return;
    this.width = w; this.height = h; this.dpr = dpr;
    [this.backCanvas, this.frontCanvas].forEach((c) => {
      c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
      c.getContext('2d').setTransform(dpr, 0, 0, dpr, 0, 0);
    });
  }
  clearAll() {
    this.flames = []; this.orbs = []; this.bits = []; this.bolts = [];
    this.stars = []; this.rocks = []; this.rings = []; this.flares = [];
    this.emitters = []; this.tasks = [];
    this.env.offAt = 0; this.env.level = 0;
    this.envOverlay.style.opacity = '0';
    [this.backCtx, this.frontCtx].forEach((c) => c.clearRect(0, 0, this.width || 0, this.height || 0));
  }
  triggerSkill(type, casterEl, targetEl = null, duration = 1500) {
    if (!GRADIENT_STOPS[type] || !casterEl) return;
    this.resize();
    if (!this.width || !this.height) return;
    const caster = this._measure(casterEl);
    const target = targetEl ? this._measure(targetEl) : null;
    const seconds = duration / 1000;
    this._startLight(type, caster, seconds);
    if (type === 'electric') this._spawnElectric(caster, target, seconds);
    else if (type === 'psychic') this._spawnPsychic(caster, seconds);
    else this._spawnFire(caster, target, seconds, type);
    if (!this.active) {
      this.active = true;
      this.lastTime = performance.now();
      this._frame = requestAnimationFrame(this._loop);
    }
  }
  destroy() {
    cancelAnimationFrame(this._frame);
    this._observer.disconnect();
    this.flameRenderer?.destroy();
    [this.backCanvas, this.frontCanvas, this.envOverlay].forEach((el) => el.remove());
    this.stage.classList.remove('battle-stage-vfx-wrapper');
    this.active = false;
  }
  _measure(el) {
    const stage = this.stage.getBoundingClientRect();
    const rect = el.getBoundingClientRect();
    const scale = stage.width / this.stage.offsetWidth || 1;
    const radius = (Math.max(rect.width, rect.height) / scale) * 0.42;
    const cy = (rect.top - stage.top + rect.height / 2) / scale - this.stage.clientTop;
    return {
      cx: (rect.left - stage.left + rect.width / 2) / scale - this.stage.clientLeft,
      cy, radius, k: Math.max(radius / BASE_RADIUS, 0.4), floor: cy + radius * FLOOR,
    };
  }
  _startLight(type, { cx, cy }, seconds) {
    this.envOverlay.style.background = `radial-gradient(circle at ${cx}px ${cy}px, ${GRADIENT_STOPS[type].join(', ')})`;
    this.env.type = type;
    this.env.offAt = this.clock + seconds * 0.84;
  }
  _updateLight(dt) {
    const { env } = this;
    const on = this.clock < env.offAt;
    env.level += ((on ? 1 : 0) - env.level) * Math.min(1, dt * (on ? 12 : 8));
    if (!on && env.level < 0.01) env.level = 0;
    this.envOverlay.style.opacity = env.level.toFixed(3);
  }
  _after(delay, run) { this.tasks.push({ at: this.clock + delay, run }); }
  _emit(seconds, interval, emit) { this.emitters.push({ next: this.clock, end: this.clock + seconds, interval, emit }); }

  _spawnFire(caster, target, seconds, type) {
    const { cx, cy, radius, k, floor } = caster;
    const colors = FLAME_COLORS[type] || FLAME_COLORS.fire;
    const ramp = FLAME_RAMPS[type];
    const bitColors = ramp ? ramp.slice(4) : colors.slice(0, 3);
    const charge = seconds * CHARGE;
    const flame = {
      colors, ramp, radius, age: 0, maxLife: seconds, seed: rand(0, 40), front: true,
      head: 0, tail: 0, impact: 0, power: 0, start: charge,
      from: { x: cx, y: floor }, to: { x: cx, y: cy }, mode: 1,
    };
    if (!target) {
      flame.update = (p) => { flame.power = clamp01((p - 0.05) / 0.18) * (1 - clamp01((p - RELEASE) / (1 - RELEASE)) ** 1.5); };
      this.flames.push({ ...flame, update: null, front: false, seed: rand(0, 40), twin: flame });
      flame.radius = radius * 0.72;
      flame.from = { x: cx, y: floor + radius * 0.12 };
      this.flames.push(flame);
      this._emit(seconds * RELEASE, 0.04, () => this._flameBit(cx + spread(radius * 1.8), floor - Math.random() * radius, -Math.PI / 2, caster, bitColors));
      return;
    }
    // Also spawn a back-layer coiling flame pillar around the caster while shooting!
    const aura = {
      colors, ramp, radius: radius * 1.05, age: 0, maxLife: seconds * 0.85, seed: rand(0, 40), front: false,
      head: 0, tail: 0, impact: 0, power: 0, mode: 1, from: { x: cx, y: floor }, to: { x: cx, y: cy },
    };
    aura.update = (p) => { aura.power = clamp01(p / 0.18) * (1 - clamp01((p - 0.65) / 0.35) ** 1.5) * 0.85; };
    this.flames.push(aura);

    const heading = Math.atan2(target.cy - cy, target.cx - cx);
    const mouth = { x: cx + Math.cos(heading) * radius * 0.62, y: cy + Math.sin(heading) * radius * 0.62 - radius * 0.12 };
    flame.mode = 0; flame.from = mouth; flame.to = { x: target.cx, y: target.cy };
    flame.update = (p) => {
      flame.head = clamp01((p - CHARGE) / (ARRIVE - CHARGE)) * 1.02;
      flame.tail = clamp01((p - RELEASE) / 0.16) * 1.15;
      const swell = clamp01((p - ARRIVE + 0.02) / 0.1);
      flame.impact = swell * (1 - clamp01((p - RELEASE - 0.05) / (0.95 - RELEASE)) ** 1.4) * (target.radius / radius);
    };
    this.flames.push(flame);
    this.orbs.push({ ...mouth, size: radius * 0.34, colors, ramp, age: 0, maxLife: charge + 0.05 });
    this._emit(charge * 0.8, 0.03, () => {
      const a = Math.random() * TAU, d = radius * rand(0.7, 1.3);
      this.bits.push({ x: mouth.x + Math.cos(a) * d, y: mouth.y + Math.sin(a) * d, vx: -Math.cos(a) * d * 5, vy: -Math.sin(a) * d * 5, gravity: 0, drag: 0, size: rand(3, 6) * k, color: pick(bitColors), life: 0.18, maxLife: 0.18, front: true });
    });
    this._after(charge, () => this._emit(seconds * (RELEASE - CHARGE), 0.035, () => {
      const t = Math.random();
      this._flameBit(mouth.x + (target.cx - mouth.x) * t, mouth.y + (target.cy - mouth.y) * t + spread(radius * 0.6 * t), heading, caster, bitColors);
    }));
    this._after(seconds * ARRIVE, () => {
      for (let i = 0; i < 14; i++) this._flameBit(target.cx, target.cy, Math.random() * TAU, target, bitColors, 1.5);
      this._emit(seconds * (RELEASE - ARRIVE), ramp ? 0.016 : 0.03, () => this._flameBit(target.cx + spread(target.radius), target.cy, rand(-Math.PI, 0), target, bitColors));
      this.flares.push({ x: target.cx, y: target.floor, w: target.radius * 5, h: target.radius * 1.4, color: colors[1], life: seconds * 0.55, maxLife: seconds * 0.55, front: false, power: 0.8 });
    });
  }
  _flameBit(x, y, heading, { k }, colors, boost = 1) {
    const speed = rand(110, 330) * k * boost, a = heading + spread(1.1), life = rand(0.3, 0.65);
    this.bits.push({ x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, gravity: -260 * k, drag: 2, size: Math.random() ** 1.6 * 8 * k + 1.6, color: pick(colors), life, maxLife: life, front: true });
  }
  _spawnElectric(caster, target, seconds) {
    const { cx, cy, radius, k, floor } = caster;
    const charge = seconds * CHARGE, release = seconds * (RELEASE - CHARGE);
    this._emit(seconds * 0.9, 0.05, () => this._crackle(caster, this.bolts.length < 14 ? 2 : 1));
    this._after(charge, () => {
      this.stars.push({ x: cx, y: cy, r: radius * 2.1, age: 0, maxLife: 0.3, seed: Math.random() * TAU });
      this.flares.push({ x: cx, y: cy, w: radius * 5.4, h: radius * 5.4, color: '#ffe626', life: release, maxLife: release, front: false, power: 0.6 });
      const rays = target ? 7 : 10;
      for (let i = 0; i < rays; i++) {
        const a = (i / rays) * TAU + spread(0.4);
        this.bolts.push({
          make: () => {
            const angle = a + spread(0.35), reach = radius * rand(1.45, 2.3);
            return this._zigzag(cx + Math.cos(angle) * radius * 0.6, cy + Math.sin(angle) * radius * 0.6, cx + Math.cos(angle) * reach, cy + Math.sin(angle) * reach, 9.5 * k, 0.22, 4, 1);
          },
          delay: rand(0, 0.08), life: release * rand(0.75, 1), front: Math.sin(a) > -0.2,
        });
      }
      if (target) {
        const heading = Math.atan2(target.cy - cy, target.cx - cx);
        for (let i = 0; i < 3; i++) {
          this.bolts.push({
            make: () => this._zigzag(
              cx + Math.cos(heading) * radius * 0.55, cy + Math.sin(heading) * radius * 0.55 + (i - 1) * radius * 0.3,
              target.cx + spread(target.radius * 0.7), target.cy + spread(target.radius * 0.9),
              (i === 1 ? 21 : 10) * k, i === 1 ? 0.12 : 0.17, i === 1 ? 6 : 7, i === 1 ? 2 : 1),
            grow: seconds * (ARRIVE - CHARGE), delay: i === 1 ? 0 : 0.05, life: release, front: true,
          });
        }
      }
    });
    const end = target || caster;
    this._after(seconds * ARRIVE, () => {
      this.bolts.push({ make: () => this._zigzag(end.cx + end.radius * 0.7, -30 * k, end.cx, end.floor, 27 * k, 0.15, 6, 2), grow: 0.07, delay: 0, life: 0.42, front: true });
      this.stars.push({ x: end.cx, y: end.cy, r: end.radius * 1.9, age: 0, maxLife: 0.3, seed: Math.random() * TAU, front: true });
      this.flares.push({ x: end.cx, y: end.floor, w: end.radius * 5, h: end.radius * 1.5, color: '#ffe626', life: 0.6, maxLife: 0.6, front: false, power: 1 });
      for (let i = 0; i < 18; i++) this._electricBit(end);
      if (target) this._emit(seconds * 0.5, 0.05, () => { this._crackle(target, 2); this._electricBit(target); });
    });
    this._after(charge, () => this._emit(release, 0.05, () => this._electricBit({ ...caster, cy: floor - radius * 0.5 })));
  }
  _crackle({ cx, cy, radius, k }, count) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * TAU, b = a + (Math.random() > 0.5 ? 1 : -1) * rand(0.5, 1.1);
      const r0 = radius * rand(0.75, 1.1), r1 = radius * rand(0.95, 1.45);
      this.bolts.push({ make: () => this._zigzag(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0, cx + Math.cos(b) * r1, cy + Math.sin(b) * r1, rand(5, 8.5) * k, 0.24, 4), delay: 0, life: rand(0.08, 0.16), front: Math.random() > 0.35 });
    }
  }
  _electricBit({ cx, cy, radius, k }) {
    const a = Math.random() * TAU, speed = rand(140, 420) * k, life = rand(0.18, 0.4);
    this.bits.push({ x: cx + Math.cos(a) * radius * 0.7, y: cy + Math.sin(a) * radius * 0.7, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, gravity: 0, drag: 3, size: rand(2, 6) * k, color: pick(['#ffc60d', '#ffd92e', '#ffe75c', '#fff294', '#e8fbff', '#f7a800']), life, maxLife: life, front: true });
  }
  _zigzag(x1, y1, x2, y2, width, swing, segments, branch = 0) {
    const length = Math.hypot(x2 - x1, y2 - y1) || 1, nx = -(y2 - y1) / length, ny = (x2 - x1) / length;
    let side = Math.random() > 0.5 ? 1 : -1;
    const amp = Math.min(length * swing, width * 6);
    const turns = [{ x: x1, y: y1, w: width * 0.5 }];
    for (let i = 1; i < segments; i++) {
      const t = (i + spread(0.5)) / segments, push = side * amp * rand(0.45, 1);
      side = -side;
      turns.push({ x: x1 + (x2 - x1) * t + nx * push, y: y1 + (y2 - y1) * t + ny * push, w: width * rand(0.75, 1.3) * (1 - t * 0.45) });
    }
    turns.push({ x: x2, y: y2, w: 0 });
    const spine = [turns[0]];
    for (let i = 1; i < turns.length; i++) {
      const a = turns[i - 1], b = turns[i], len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const kink = Math.min(len * 0.1, width * 0.7) * (Math.random() > 0.5 ? 1 : -1);
      [[rand(0.28, 0.42), 1], [rand(0.56, 0.7), -0.8]].forEach(([t, dir]) => {
        spine.push({ x: a.x + (b.x - a.x) * t - ((b.y - a.y) / len) * kink * dir, y: a.y + (b.y - a.y) * t + ((b.x - a.x) / len) * kink * dir, w: (a.w + (b.w - a.w) * t) * rand(0.55, 0.9) });
      });
      spine.push(b);
    }
    const parts = [spine], heading = Math.atan2(y2 - y1, x2 - x1);
    for (let i = 0; i < branch * 3; i++) {
      const from = spine[1 + Math.floor(Math.random() * (spine.length - 3))];
      const a = heading + (Math.random() > 0.5 ? 1 : -1) * rand(0.45, 1.05);
      const reach = Math.min(length * rand(0.14, 0.32), width * 9);
      parts.push(...this._zigzag(from.x, from.y, from.x + Math.cos(a) * reach, from.y + Math.sin(a) * reach, width * rand(0.28, 0.5), 0.2, 3, branch - 1));
    }
    if (branch > 1) {
      for (let n = 0; n < 2; n++) {
        parts.push(spine.map((p, i) => ({ x: p.x + (i ? spread(width * 3.2) : 0), y: p.y + (i ? spread(width * 3.2) : 0), w: i === spine.length - 1 ? 0 : width * rand(0.08, 0.17) })));
      }
    }
    return parts;
  }
  _spawnPsychic(at, seconds) {
    const { cx, cy, radius, k, floor } = at;
    const aura = { colors: FLAME_COLORS.psychic, radius: radius * 1.3, age: 0, maxLife: seconds, seed: rand(0, 40), front: false, head: 0, tail: 0, impact: 0, power: 0, mode: 2, from: { x: cx, y: floor }, to: { x: cx, y: cy } };
    aura.update = (p) => { aura.power = clamp01(p / 0.2) * (1 - clamp01((p - RELEASE) / (1 - RELEASE)) ** 1.5); };
    this.flames.push(aura);
    this.flares.push({ x: cx, y: floor, w: radius * 4.4, h: radius * 1.2, color: '#a640ff', life: seconds, maxLife: seconds, front: false, power: 0.7 });
    for (let i = 0; i < 3; i++) {
      this._after(i * seconds * 0.22, () => { this.rings.push({ x: cx, y: floor - radius * 0.1, r: radius * 0.3, maxR: radius * 3.1, life: 0.85, maxLife: 0.85, k }); });
    }
    for (let i = 0; i < 16; i++) {
      const angle = (i / 16) * TAU + spread(0.4), reach = radius * rand(1.05, 1.95), depth = Math.sin(angle);
      const bumps = ROCK_VERTICES.map(() => rand(0.62, 1.12)), squash = [rand(0.75, 1.2), rand(0.6, 0.95), rand(0.75, 1.2)];
      this.rocks.push({
        x: cx + Math.cos(angle) * reach, ground: floor + depth * reach * 0.22, lift: radius * rand(0.5, 1.9),
        delay: rand(0, seconds * 0.22), size: (Math.random() ** 1.6 * 11 + 5) * k * (1 + depth * 0.2),
        verts: ROCK_VERTICES.map((v, n) => v.map((c, a) => c * bumps[n] * squash[a])),
        spin: [spread(3.2), spread(3.2)], angle: [rand(0, TAU), rand(0, TAU)],
        lightX: cx, lightY: cy, radius, tone: rand(0.85, 1.15), phase: rand(0, TAU),
        height: 0, fall: 0, age: 0, maxLife: seconds + 0.25, front: depth >= 0,
      });
    }
  }
  _loop(now) {
    if (!this.stage.isConnected) { this.active = false; return; }
    const elapsed = Math.max(now - this.lastTime, 0) / 1000, dt = Math.min(elapsed, 0.05);
    this.lastTime = now; this.clock += dt;
    this._tuneQuality(elapsed); this._runTasks(); this._runEmitters();
    [this.backCtx, this.frontCtx].forEach((ctx) => { ctx.globalAlpha = 1; ctx.clearRect(0, 0, this.width, this.height); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; });
    this._drawFlares(dt); this._drawStars(dt); this._drawRings(dt); this._drawRocks(dt);
    this._drawBits(dt); this._drawFlames(dt); this._drawOrbs(dt); this._drawBolts(dt); this._updateLight(dt);
    const lists = [this.tasks, this.emitters, this.flames, this.orbs, this.bits, this.bolts, this.stars, this.rocks, this.rings, this.flares];
    if (this.env.level > 0 || lists.some((l) => l.length)) this._frame = requestAnimationFrame(this._loop);
    else this.active = false;
  }
  _tuneQuality(elapsed) {
    if (!this.flames.length || elapsed > 0.5) return;
    this._slowFrames = elapsed > 0.024 ? this._slowFrames + 1 : Math.max(0, this._slowFrames - 1);
    if (this._slowFrames > 8 && this.quality > 0.6) { this.quality = Math.max(0.6, this.quality * 0.75); this._slowFrames = 0; }
  }
  _layer(item) { return item.front ? this.frontCtx : this.backCtx; }
  _runTasks() {
    const due = this.tasks.filter((t) => t.at <= this.clock);
    if (!due.length) return;
    this.tasks = this.tasks.filter((t) => t.at > this.clock);
    due.forEach((t) => t.run());
  }
  _runEmitters() {
    const current = this.emitters; this.emitters = [];
    const remaining = current.filter((e) => { while (e.next <= this.clock && e.next <= e.end) { e.emit(); e.next += e.interval; } return e.next <= e.end; });
    this.emitters = remaining.concat(this.emitters);
  }
  _glow(color) {
    let sp = this.glowCache.get(color);
    if (sp) return sp;
    const rgb = hexToRgb(color).join(',');
    sp = document.createElement('canvas'); sp.width = sp.height = 128;
    const ctx = sp.getContext('2d'), g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (let i = 0; i <= 10; i++) g.addColorStop(i / 10, `rgba(${rgb},${((1 - i / 10) ** 2 * 0.8).toFixed(3)})`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
    this.glowCache.set(color, sp);
    return sp;
  }
  _drawFlames(dt) {
    this.flames = this.flames.filter((f) => (f.age += dt) < f.maxLife);
    const gpu = this.flameRenderer && !this.flameRenderer.lost;
    for (const f of this.flames) {
      f.update?.(f.age / f.maxLife);
      if (f.twin) f.power = f.twin.power;
      const ctx = this._layer(f); ctx.globalAlpha = 1;
      if (gpu) this.flameRenderer.draw(f, this.width, this.height, this.quality, ctx);
      else this._drawSimpleFlame(ctx, f);
    }
  }
  _drawSimpleFlame(ctx, f) {
    const blobs = [], add = (x, y, r) => r > 1 && blobs.push([x, y, r]);
    for (let i = 0; i < 26; i++) {
      const t = (i / 26 + f.age * 1.8) % 1, wobble = Math.sin(i * 12.9 + f.age * 11) * f.radius;
      if (f.mode === 0) {
        if (t < f.head && t > f.tail) add(f.from.x + (f.to.x - f.from.x) * t, f.from.y + (f.to.y - f.from.y) * t + wobble * 0.22 * t, f.radius * (0.14 + 0.46 * t));
        add(f.to.x + wobble * 0.6, f.to.y + f.radius * (0.5 - t * 1.5), f.radius * 0.62 * (1 - t) * f.impact);
      } else add(f.from.x + wobble * 0.75 * (1 - t * 0.5), f.from.y - f.radius * 2.3 * t, f.radius * 0.55 * (1 - t) * f.power);
    }
    f.colors.forEach((color, layer) => {
      ctx.fillStyle = color; ctx.beginPath();
      for (const [x, y, r] of blobs) { const sz = r * (1 - layer * 0.25); ctx.moveTo(x + sz, y); ctx.arc(x, y, sz, 0, TAU); }
      ctx.fill();
    });
  }
  _drawOrbs(dt) {
    this.orbs = this.orbs.filter((o) => (o.age += dt) < o.maxLife);
    const ctx = this.frontCtx;
    for (const o of this.orbs) {
      const size = o.size * clamp01(o.age / o.maxLife) ** 0.6, glow = size * 6;
      ctx.globalAlpha = 0.8; ctx.drawImage(this._glow(o.colors[1]), o.x - glow / 2, o.y - glow / 2, glow, glow); ctx.globalAlpha = 1;
      if (o.ramp) {
        const r = size * 1.15 * (1 + Math.sin(this.clock * 60) * 0.05), g = ctx.createRadialGradient(o.x, o.y, 0, o.x, o.y, r);
        o.ramp.forEach((color, i) => g.addColorStop(1 - i / (o.ramp.length - 1), color));
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(o.x, o.y, r, 0, TAU); ctx.fill(); continue;
      }
      o.colors.forEach((color, i) => { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(o.x, o.y, size * (1 - i * 0.22) * (1 + Math.sin(this.clock * 60 + i) * 0.07), 0, TAU); ctx.fill(); });
    }
  }
  _drawBits(dt) {
    this.bits = this.bits.filter((b) => (b.life -= dt) > 0);
    for (const b of this.bits) {
      b.vy += b.gravity * dt; b.vx *= 1 - b.drag * dt; b.vy *= 1 - b.drag * dt; b.x += b.vx * dt; b.y += b.vy * dt;
      const speed = Math.hypot(b.vx, b.vy) || 1, ux = b.vx / speed, uy = b.vy / speed;
      const w = b.size * (b.life / b.maxLife) ** 0.6 * 0.5, l = w * (1.6 + speed / 160), ctx = this._layer(b);
      ctx.globalAlpha = 1; ctx.fillStyle = b.color; ctx.beginPath();
      ctx.moveTo(b.x + ux * l, b.y + uy * l); ctx.lineTo(b.x - uy * w, b.y + ux * w); ctx.lineTo(b.x - ux * l * 1.5, b.y - uy * l * 1.5); ctx.lineTo(b.x + uy * w, b.y - ux * w); ctx.fill();
    }
  }
  _drawBolts(dt) {
    const alive = [];
    for (const b of this.bolts) {
      if (b.delay > 0) { b.delay -= dt; alive.push(b); continue; }
      b.age = (b.age || 0) + dt; if (b.age >= b.life) continue; alive.push(b);
      if (!b.parts || this.clock >= b.redrawAt) { b.parts = b.make(); b.redrawAt = this.clock + BOLT_REDRAW; }
      const reach = b.grow ? clamp01(b.age / b.grow) : 1, thin = Math.min(1, (b.life - b.age) / 0.12);
      const parts = reach < 1 ? [this._cut(b.parts[0], reach)] : b.parts, ctx = this._layer(b);
      const glow = this._glow(BOLT_GLOW); ctx.globalAlpha = 0.24;
      for (const spine of parts) {
        const size = Math.max(...spine.map((p) => p.w)) * 6 * thin; if (size < 6) continue;
        for (let i = 1; i < spine.length; i++) {
          const a = spine[i - 1], next = spine[i], cnt = Math.max(1, Math.round(Math.hypot(next.x - a.x, next.y - a.y) / (size * 0.2 + 1)));
          for (let n = 0; n < cnt; n++) { const t = n / cnt; ctx.drawImage(glow, a.x + (next.x - a.x) * t - size / 2, a.y + (next.y - a.y) * t - size / 2, size, size); }
        }
      }
      const thick = parts[0].some((p) => p.w > 5);
      (thick ? BOLT_LAYERS : BOLT_LAYERS_THIN).forEach(([sc, col], i) => {
        ctx.globalAlpha = i ? 1 : 0.92; ctx.fillStyle = col; ctx.beginPath();
        for (const spine of parts) this._traceBolt(ctx, spine, sc * thin);
        ctx.fill();
      });
      ctx.globalAlpha = 1;
    }
    this.bolts = alive;
  }
  _cut(spine, reach) {
    const n = (spine.length - 1) * reach, whole = Math.floor(n), a = spine[whole], b = spine[Math.min(whole + 1, spine.length - 1)], f = n - whole;
    return [...spine.slice(0, whole + 1), { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, w: 0 }];
  }
  _traceBolt(ctx, spine, scale) {
    const left = [], right = [];
    spine.forEach((p, i) => {
      const a = spine[Math.max(0, i - 1)], b = spine[Math.min(spine.length - 1, i + 1)], len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const ox = (-(b.y - a.y) / len) * p.w * scale * 0.5, oy = ((b.x - a.x) / len) * p.w * scale * 0.5;
      left.push([p.x + ox, p.y + oy]); right.unshift([p.x - ox, p.y - oy]);
    });
    [...left, ...right].forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
  }
  _drawStars(dt) {
    this.stars = this.stars.filter((s) => (s.age += dt) < s.maxLife);
    for (const s of this.stars) {
      const p = s.age / s.maxLife, size = s.r * (1 - (1 - Math.min(1, p * 3)) ** 3) * (1 - Math.max(0, p - 0.4) / 0.6), ctx = this._layer(s);
      const g = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, Math.max(size, 1));
      [[0, '#ffffff'], [0.22, '#f0fcff'], [0.38, '#ffec7a'], [0.55, '#ffd92e'], [0.75, '#ffbb0a'], [1, '#f09a00']].forEach(([at, c]) => g.addColorStop(at, c));
      [[1.1, '#fff3a6', 0.45, 0], [1, g, s.front ? 0.85 : 1, 0], [0.62, '#fff6b0', 0.55, 0.11]].forEach(([sc, fill, al, turn]) => {
        ctx.globalAlpha = al; ctx.fillStyle = fill; ctx.beginPath();
        for (let i = 0; i < 44; i++) { const a = s.seed + turn + (i / 44) * TAU, long = 0.62 + 0.38 * Math.abs(Math.sin(i * 5.7 + s.seed * 5)), r = size * sc * (i % 2 ? 0.36 : long); ctx.lineTo(s.x + Math.cos(a) * r, s.y + Math.sin(a) * r); }
        ctx.fill();
      });
    }
  }
  _drawFlares(dt) {
    this.flares = this.flares.filter((f) => (f.life -= dt) > 0);
    for (const f of this.flares) { const left = f.life / f.maxLife, ctx = this._layer(f); ctx.globalAlpha = clamp01(f.power * Math.min(1, left * 3, (1 - left) * 10)); ctx.drawImage(this._glow(f.color), f.x - f.w / 2, f.y - f.h / 2, f.w, f.h); }
  }
  _drawRings(dt) {
    this.rings = this.rings.filter((r) => (r.life -= dt) > 0);
    for (const r of this.rings) {
      const left = r.life / r.maxLife, rad = r.r + (r.maxR - r.r) * (1 - left ** 2.6);
      [[this.backCtx, Math.PI, TAU], [this.frontCtx, 0, Math.PI]].forEach(([ctx, from, to]) => {
        ctx.lineCap = 'butt'; ctx.globalAlpha = Math.min(1, left * 2);
        [[11, '#9b3dff'], [4.5, '#faf0ff']].forEach(([w, c]) => { ctx.beginPath(); ctx.ellipse(r.x, r.y, rad, rad * 0.27, 0, from, to); ctx.strokeStyle = c; ctx.lineWidth = w * r.k * left; ctx.stroke(); });
        ctx.lineCap = 'round';
      });
    }
  }
  _drawRocks(dt) {
    this.rocks = this.rocks.filter((r) => (r.age += dt) < r.maxLife);
    this.rocks.sort((a, b) => a.ground - b.ground);
    for (const r of this.rocks) {
      const t = r.age - r.delay, dropAt = r.maxLife * 0.68;
      if (r.age < dropAt) { const p = clamp01(t / (dropAt - r.delay)); r.height = r.lift * (1 - (1 - p) ** 2.4) + (p > 0.3 ? Math.sin(this.clock * 4 + r.phase) * r.radius * 0.03 : 0); }
      else { r.fall += 1500 * dt * (r.radius / BASE_RADIUS); r.height = Math.max(0, r.height - r.fall * dt); }
      if (r.height > 0.5 && t > 0) { r.angle[0] += r.spin[0] * dt; r.angle[1] += r.spin[1] * dt; }
      const y = r.ground - Math.max(0, r.height) - r.size * 0.4, alpha = Math.min(1, r.age * 9, (r.maxLife - r.age) * 6), ctx = this._layer(r);
      ctx.globalAlpha = alpha * 0.42 * (1 - clamp01(r.height / (r.radius * 2.4))); ctx.fillStyle = '#05030a'; ctx.beginPath(); ctx.ellipse(r.x, r.ground, r.size * 1.05, r.size * 0.32, 0, 0, TAU); ctx.fill();
      ctx.globalAlpha = alpha; this._drawRock(ctx, r, y);
    }
  }
  _drawRock(ctx, r, y) {
    const [sx, cx] = [Math.sin(r.angle[0]), Math.cos(r.angle[0])], [sy, cy] = [Math.sin(r.angle[1]), Math.cos(r.angle[1])];
    const v = r.verts.map(([a, b, c]) => { const x = a * cy + c * sy, z = c * cy - a * sy; return [x, b * cx - z * sx, b * sx + z * cx]; });
    const lx = r.lightX - r.x, ly = r.lightY - y, ll = Math.hypot(lx, ly) || 1, near = clamp01(1.5 - ll / (r.radius * 2.6));
    for (const [i, j, k] of ROCK_FACES) {
      const [a, b, c] = [v[i], v[j], v[k]];
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = c[0] - a[0], wy = c[1] - a[1], wz = c[2] - a[2];
      let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
      const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
      if (nx * (a[0] + b[0] + c[0]) + ny * (a[1] + b[1] + c[1]) + nz * (a[2] + b[2] + c[2]) < 0) { nx = -nx; ny = -ny; nz = -nz; }
      if (nz <= 0) continue;
      const sky = 0.2 + 0.42 * Math.max(0, -ny * 0.8 + nz * 0.35), violet = Math.max(0, (nx * lx + ny * ly) / ll * 0.85 + nz * 0.2) * near;
      ctx.fillStyle = ctx.strokeStyle = `rgb(${(118 * sky + 190 * violet) * r.tone | 0},${(108 * sky + 92 * violet) * r.tone | 0},${Math.min(255, (112 * sky + 255 * violet) * r.tone) | 0})`;
      ctx.lineWidth = 0.6; ctx.beginPath(); ctx.moveTo(r.x + a[0] * r.size, y + a[1] * r.size); ctx.lineTo(r.x + b[0] * r.size, y + b[1] * r.size); ctx.lineTo(r.x + c[0] * r.size, y + c[1] * r.size); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
  }
};
