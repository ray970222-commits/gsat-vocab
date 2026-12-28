/* 單字對戰模組（獨立檔案，不依賴網站其他程式，可直接搬到別的學習網站）
   用法：
     const b = WordBattle.create(容器, {hero:'ink'|'crane', state, onTimeout});
     b.ask(10)              開始倒數 10 秒，時間到會呼叫 onTimeout
     await b.resolve(true)  這題答對；依剩餘時間決定招式，播完動畫後回傳 {over,win}
     b.pause(true/false)    離開畫面時暫停；b.destroy() 收掉
   角色都用程式畫，不需要下載圖片。要加新角色：在 HEROES 加一筆，寫好 draw 和 moves。 */
(() => {
const W = 420, H = 200, GY = 168, HX = 104, BX = 316, TAU = Math.PI * 2;
const RULE = {hero: 100, boss: 130, evoCombo: 3, evoHp: 20, dmg: {heavy: 24, mid: 17, light: 11}, boss1: 13, boss2: 17, crit: 26};
const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k, rnd = (a, b) => a + Math.random() * (b - a);
const out = k => 1 - (1 - k) ** 3, inn = k => k * k * k, io = k => k < .5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2, bump = k => Math.sin(k * Math.PI);
const calm = matchMedia('(prefers-reduced-motion:reduce)');
const LET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/* ---------- 畫圖小工具 ---------- */
const poly = (c, p, f) => { c.beginPath(); p.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); c.closePath(); c.fillStyle = f; c.fill(); };
const disc = (c, x, y, r, f, ry = r) => { c.beginPath(); c.ellipse(x, y, Math.max(0, r), Math.max(0, ry), 0, 0, TAU); c.fillStyle = f; c.fill(); };
const lin = (c, x0, y0, x1, y1, ...s) => { const g = c.createLinearGradient(x0, y0, x1, y1); s.forEach((v, i) => g.addColorStop(i / (s.length - 1), v)); return g; };
const bez = (p, t) => { const u = 1 - t; return [u * u * p[0] + 2 * u * t * p[2] + t * t * p[4], u * u * p[1] + 2 * u * t * p[3] + t * t * p[5]]; };
/* 毛筆筆畫：沿著曲線畫出中間粗、兩端細、邊緣有飛白的一筆 */
function brush(c, p, a, b, w, col, edge) {
  if (b - a < .01) return; const L = [], R = [], n = 26;
  for (let i = 0; i <= n; i++) { const t = mix(a, b, i / n), q = bez(p, t), q2 = bez(p, Math.min(1, t + .01)), q1 = bez(p, Math.max(0, t - .01)), an = Math.atan2(q2[1] - q1[1], q2[0] - q1[0]) + Math.PI / 2;
    const r = w * Math.sin(Math.PI * cl(i / n * .93 + .05)) ** .7 * (1 + .1 * Math.sin(i * 2.7 + p[0])); L.push([q[0] + Math.cos(an) * r, q[1] + Math.sin(an) * r]); R.unshift([q[0] - Math.cos(an) * r * .8, q[1] - Math.sin(an) * r * .8]); }
  poly(c, [...L, ...R], col);
  if (edge) { c.strokeStyle = edge; c.lineWidth = Math.max(.8, w * .12); for (const o of [.45, -.35, .8]) { c.beginPath(); for (let i = 3; i < n - 2; i++) { const m = L[i], z = R[n - i], k = .5 + o / 2; i == 3 ? c.moveTo(mix(z[0], m[0], k), mix(z[1], m[1], k)) : c.lineTo(mix(z[0], m[0], k), mix(z[1], m[1], k)); } c.stroke(); } }
}
function eye(c, x, y, r, iris, p, look = 1) {
  if (p.ko) { c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); c.moveTo(x - r * .6, y - r * .6); c.lineTo(x + r * .6, y + r * .6); c.moveTo(x + r * .6, y - r * .6); c.lineTo(x - r * .6, y + r * .6); c.stroke(); return; }
  const o = cl(1 - p.shut, .08); disc(c, x, y, r, '#fffdf6', r * 1.12 * o); if (o < .3) return;
  disc(c, x + look * r * .22, y + r * .08, r * .68, iris, r * .78 * o); disc(c, x + look * r * .28, y + r * .1, r * .36, '#0c1420', r * .46 * o); disc(c, x + look * r * .02, y - r * .32, r * .22, '#fff');
}

/* ---------- 角色 ---------- */
function drawInk(c, t, p) {
  const b = Math.sin(t * 2.6), w = 27 + b * .8, h = 50 - b * 1.6, sw = Math.sin(t * 2.1) * 3 - p.vx * 7;
  disc(c, -11, -2, 9, '#0d1730', 4.5); disc(c, 12, -2, 9, '#0d1730', 4.5);
  /* 頭上的筆鋒 */
  c.beginPath(); c.moveTo(-13, -h + 9); c.bezierCurveTo(-15, -h - 9, -7 + sw * .4, -h - 14, -9 + sw, -h - 31); c.bezierCurveTo(5 + sw, -h - 23, 17 + sw * .3, -h - 10, 13, -h + 9); c.closePath(); c.fillStyle = lin(c, 0, -h - 30, 0, -h + 8, '#5fe0d0', '#1f6f8c', '#182a55'); c.fill();
  c.strokeStyle = 'rgba(190,255,244,.5)'; c.lineWidth = 1; for (const d of [-4, 1, 6]) { c.beginPath(); c.moveTo(d, -h + 4); c.quadraticCurveTo(d + 1 + sw * .3, -h - 10, -5 + sw + d * .4, -h - 22); c.stroke(); }
  /* 墨滴身體 */
  const body = () => { c.beginPath(); c.moveTo(0, -h - 5); c.bezierCurveTo(w * .8, -h - 3, w * 1.22, -h * .5, w, -13); c.bezierCurveTo(w * .85, 2, w * .3, 1, 0, 0); c.bezierCurveTo(-w * .3, 1, -w * .85, 2, -w, -13); c.bezierCurveTo(-w * 1.22, -h * .5, -w * .8, -h - 3, 0, -h - 5); c.closePath(); };
  body(); c.fillStyle = lin(c, -w, -h, w, 0, '#35509a', '#1d2c62', '#0d1536'); c.fill();
  c.save(); body(); c.clip(); disc(c, -w * .5, -h * .82, 15, 'rgba(140,190,255,.28)', 11); disc(c, w * .95, -h * .3, 9, 'rgba(95,224,208,.5)', 24); disc(c, 0, 3, w * 1.1, 'rgba(6,10,30,.55)', 9); c.restore();
  disc(c, -w * .56, -h * .88, 5, 'rgba(255,255,255,.75)', 2.6);
  /* 手 */
  const ar = p.arm; for (const s of [-1, 1]) { c.save(); c.translate(s * (w - 1), -h * .42); c.rotate(s * (.5 - ar * 2) + b * .06); disc(c, s * 5, 5, 6.5, s > 0 ? '#23367a' : '#16224f', 9); c.restore(); }
  eye(c, -6, -h * .62, 7.4, '#2cc3b4', p); eye(c, 13, -h * .62, 7, '#2cc3b4', p);
  c.strokeStyle = '#bff5ec'; c.lineWidth = 1.8; c.lineCap = 'round'; c.beginPath(); p.hurt || p.ko ? c.arc(4, -h * .34, 3.4, Math.PI, TAU) : c.arc(4, -h * .43, 3.6, .15, Math.PI - .15); c.stroke();
  /* 肚子上的紅印章 */
  c.save(); c.translate(3, -10.5); c.rotate(-.08); c.fillStyle = '#d8352a'; c.fillRect(-6, -6, 12, 12); c.fillStyle = '#ffe9dc'; c.font = '700 9px "Noto Sans TC",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('字', 0, .6); c.restore();
}
const PAP = {
  crane: {a: '#e8412f', b: '#b82a22', c: '#ff7a5c', d: '#7d1a1c', w: '#fff6ea', w2: '#ecd6c4', eye: '#1b1420', fx: ['#e8412f', '#fff6ea', '#ff9a7c', '#b82a22']},
  gold: {a: '#f3b829', b: '#c98508', c: '#ffe08a', d: '#0c4f58', w: '#0f6f78', w2: '#0a4a52', eye: '#062a30', fx: ['#f3b829', '#fff2bf', '#19a3a6', '#c98508']}};
function drawCrane(c, t, p, g) {
  const q = PAP[g ? 'gold' : 'crane'], f = Math.sin(t * (g ? 4.4 : 3.6)) * (1 - p.fold) + p.arm * 1.1, by = -34 + Math.sin(t * 3.6 - .8) * 2.5, z = g ? 1.16 : 1; c.save(); c.scale(z, z);
  /* 後翅膀 */
  const wing = (s, front) => { const up = -40 * f - 16, bx = front ? -4 : 6, tip = [bx - 22 + s * 5, by + up - 12], fold = mix(1, .15, p.fold); const T = [bx + (tip[0] - bx) * fold, by - 4 + (tip[1] - by) * fold];
    poly(c, [[bx - 13, by + 2], [bx + 12, by - 2], T], front ? q.a : q.b); poly(c, [[bx + 12, by - 2], T, [mix(bx + 12, T[0], .55) + 7 * fold, mix(by - 2, T[1], .55)]], front ? q.c : q.a); poly(c, [[bx - 13, by + 2], T, [mix(bx - 13, T[0], .5) - 9 * fold, mix(by + 2, T[1], .5) + 5]], front ? q.w : q.w2);
    if (g) poly(c, [T, [T[0] - 11 * fold, T[1] + 13], [T[0] - 2, T[1] + 16]], q.w); };
  wing(1, false);
  /* 尾巴 */
  const tl = Math.sin(t * 3) * 3; poly(c, [[-8, by + 4], [-44, by - 21 + tl], [-19, by + 9]], q.a); poly(c, [[-8, by + 4], [-44, by - 21 + tl], [-15, by - 1]], q.c);
  if (g) for (const k of [0, 1]) poly(c, [[-13, by + 5], [-53 + k * 5, by + 3 + k * 12 - tl], [-18, by + 11]], k ? q.w : q.b);
  /* 身體 */
  poly(c, [[-20, by + 2], [2, by - 11], [23, by + 1], [3, by + 17]], q.a); poly(c, [[-20, by + 2], [3, by + 17], [2, by + 1]], q.b); poly(c, [[2, by + 1], [3, by + 17], [23, by + 1]], q.w); poly(c, [[2, by - 11], [23, by + 1], [2, by + 1]], q.c);
  /* 脖子、頭 */
  const hx = 35 - p.hurt * 7, hy = by - 29 + Math.sin(t * 3.6) * 1.5 + p.hurt * 7; poly(c, [[10, by - 4], [23, by + 1], [hx + 1, hy + 4], [hx - 7, hy]], q.a); poly(c, [[17, by - 2], [23, by + 1], [hx + 1, hy + 4], [hx - 3, hy + 2]], q.w);
  poly(c, [[hx - 9, hy + 3], [hx - 4, hy - 9], [hx + 8, hy - 4], [hx + 4, hy + 6]], q.c); poly(c, [[hx - 9, hy + 3], [hx + 8, hy - 4], [hx + 4, hy + 6]], q.a); poly(c, [[hx + 7, hy - 5], [hx + 22, hy + 4], [hx + 4, hy + 6]], g ? '#fff2bf' : '#2b2230');
  poly(c, [[hx - 4, hy - 8], [hx - 15, hy - (g ? 22 : 14)], [hx + 2, hy - 7]], g ? q.w : q.b); if (g) poly(c, [[hx, hy - 7], [hx - 5, hy - 24], [hx + 5, hy - 6]], q.c);
  if (p.ko || p.shut > .6) { c.strokeStyle = q.eye; c.lineWidth = 1.6; c.beginPath(); c.moveTo(hx - 2, hy - 1); c.lineTo(hx + 4, hy - 1); c.stroke(); } else { disc(c, hx + 1, hy - 1.5, 2.9, '#fff'); disc(c, hx + 1.7, hy - 1.5, 1.8, q.eye); }
  /* 腳 */
  c.strokeStyle = q.d; c.lineWidth = 2; c.lineJoin = 'round'; for (const d of [0, 7]) { c.beginPath(); c.moveTo(d, by + 14); c.lineTo(d - 2 - p.fold * 5, by + 25); c.lineTo(d + 1, -1); c.lineTo(d + 6, -1); c.stroke(); }
  wing(0, true); c.restore();
}
const FOG = Array.from({length: 17}, (_, i) => ({a: i * 2.4, r: 13 + i * 37 % 12, d: 9 + i * 53 % 25, y: i * 29 % 62, s: .5 + i % 5 * .17}));
function drawFog(c, t, p) {
  const puff = (dx, dy, k, g) => FOG.forEach(f => disc(c, Math.cos(f.a + t * f.s) * f.d * (1.12 - f.y / 130) + dx, -14 - f.y + Math.sin(f.a * 2 + t * f.s * 1.6) * 4 + dy, f.r * k, g));
  puff(0, 0, 1.16, '#2a2430'); puff(-1, -2, 1, '#453b49'); c.save(); c.globalAlpha *= .75; puff(-6, -7, .66, '#6f6069'); c.restore(); c.save(); c.globalAlpha *= .4; puff(-10, -12, .36, '#b9a3a2'); c.restore();
  /* 吃進肚子裡的字母 */
  c.font = '600 13px "Source Serif 4",Georgia,serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; for (let i = 0; i < 9; i++) { const a = t * .7 + i * .7, r = 24 + i % 3 * 7; c.save(); c.translate(Math.cos(a) * r, -30 - i * 6 % 42 + Math.sin(a * 1.4) * 5); c.rotate(a); c.globalAlpha *= .35 + .3 * Math.sin(a * 2 + i); c.fillStyle = '#f2dfc2'; c.fillText(LET[i * 7 % 26], 0, 0); c.restore(); }
  /* 雙手 */
  for (const s of [-1, 1]) { const x = s * 41 - p.arm * 17 * (s < 0 ? 1.5 : .2), y = -34 + Math.sin(t * 1.9 + s) * 4 - p.arm * 17; disc(c, x, y, 11, '#2a2430'); disc(c, x - 1, y - 2, 9, '#574a58'); for (const k of [-1, 0, 1]) disc(c, x - 6, y + k * 6, 4, '#574a58'); disc(c, x - 3, y - 5, 4, '#8b7a80', 2.5); }
  /* 被擦掉字的書頁面具 */
  c.save(); c.translate(-7, -57 + Math.sin(t * 1.5) * 2); c.rotate(-.06 + Math.sin(t * 1.1) * .03 + p.hurt * .16); poly(c, [[-25, -17], [-3, -21], [22, -18], [25, 4], [17, 21], [5, 17], [-4, 24], [-14, 18], [-22, 20], [-27, 3]], '#cdbb9c'); poly(c, [[-24, -18], [-3, -22], [21, -19], [23, 3], [15, 18], [5, 14], [-4, 21], [-14, 15], [-21, 17], [-26, 2]], '#fbf2dc');
  c.strokeStyle = 'rgba(80,110,150,.35)'; c.lineWidth = 1; for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(-22, -12 + i * 6); c.lineTo(20, -13 + i * 6); c.stroke(); }
  c.strokeStyle = '#a89470'; c.beginPath(); c.moveTo(7, -20); c.lineTo(10, -12); c.lineTo(6, -8); c.lineTo(12, -1); c.stroke();
  if (p.ko) { c.strokeStyle = '#2a2430'; c.lineWidth = 3; for (const x of [-13, 9]) { c.beginPath(); c.moveTo(x - 5, -4); c.lineTo(x + 5, 5); c.moveTo(x + 5, -4); c.lineTo(x - 5, 5); c.stroke(); } }
  else for (const x of [-13, 9]) { const o = cl(1 - p.shut, .1); disc(c, x, 1, 6.6, '#231c2a', 8.5 * o); if (o > .4) { disc(c, x - 1.6, 2 + p.arm, 2.4, p.arm > .4 ? '#ff5a4a' : '#e8b04a'); } c.strokeStyle = '#231c2a'; c.lineWidth = 2.6; c.beginPath(); c.moveTo(x - 8, -7 + (x < 0 ? -1 : 2) + p.arm * (x < 0 ? -3 : 3) * -1); c.lineTo(x + 7, -7 + (x < 0 ? 2 : -1) + p.arm * (x < 0 ? 3 : -3)); c.stroke(); }
  c.restore();
}

/* ---------- 場景：課本上的黃昏 ---------- */
function paintStage(c) {
  c.fillStyle = lin(c, 0, 0, 0, GY, '#103642', '#2f7379', '#8dbd9f', '#f7e2a8'); c.fillRect(-60, -60, W + 120, GY + 60);
  const g = c.createRadialGradient(212, 116, 8, 212, 116, 120); g.addColorStop(0, 'rgba(255,248,214,.95)'); g.addColorStop(.24, 'rgba(255,240,186,.55)'); g.addColorStop(1, 'rgba(255,236,170,0)'); c.fillStyle = g; c.fillRect(-60, -60, W + 120, 260); disc(c, 212, 114, 25, '#fffbe6');
  for (let i = 0; i < 34; i++) disc(c, (i * 97) % 470 - 25, (i * 41) % 66 - 14, .5 + i % 3 * .35, 'rgba(255,255,240,.7)');
  for (const [y, col, n] of [[44, 'rgba(255,250,226,.25)', 4], [72, 'rgba(255,250,226,.32)', 3]]) for (let i = 0; i < n; i++) { const x = (i * 151 + y * 3) % 470 - 30; for (let k = 0; k < 5; k++) disc(c, x + k * 13, y - (k % 2) * 4, 13, col, 4.5); }
  /* 一疊疊書堆成的遠山 */
  const stack = (x, w, n, pal, h) => { let y = 143; for (let i = 0; i < n; i++) { const ww = w - i * w / (n + 1.6), o = Math.sin(i * 2.3 + x) * 5, col = pal[(i + (x | 0)) % pal.length]; c.fillStyle = col; c.fillRect(x - ww / 2 + o, y - h, ww, h); c.fillStyle = 'rgba(255,246,214,.5)'; c.fillRect(x + ww / 2 + o - 5, y - h + 1.6, 5, h - 3.2); c.fillStyle = 'rgba(255,255,255,.13)'; c.fillRect(x - ww / 2 + o, y - h, ww, 1.5); c.fillStyle = 'rgba(255,226,150,.4)'; c.fillRect(x - ww / 2 + o + 8, y - h, 2.5, h); y -= h; } };
  for (const a of [[-8, 120, 8], [84, 100, 5], [152, 74, 3], [290, 88, 4], [352, 110, 6], [430, 130, 9]]) stack(...a, ['#5e9a92', '#6aa596', '#54908c'], 9);
  for (const a of [[18, 104, 5], [122, 70, 2], [396, 106, 5], [272, 56, 2]]) stack(...a, ['#27606a', '#31707a', '#8b4a4a', '#1f525d'], 10);
  /* 地面是一頁橫線紙 */
  c.fillStyle = lin(c, 0, 138, 0, H, '#e9d9ae', '#fbf3da', '#efe0b8'); c.beginPath(); c.moveTo(-60, 146); c.quadraticCurveTo(100, 134, 210, 142); c.quadraticCurveTo(320, 134, 480, 146); c.lineTo(480, H + 60); c.lineTo(-60, H + 60); c.fill();
  c.strokeStyle = 'rgba(70,120,150,.42)'; for (let i = 0; i < 7; i++) { const y = 147 + i * i * 1.55 + i * 3; c.lineWidth = .7 + i * .14; c.beginPath(); c.moveTo(-60, y + 3); c.quadraticCurveTo(100, y - 5, 210, y); c.quadraticCurveTo(320, y - 5, 480, y + 3); c.stroke(); }
  c.strokeStyle = 'rgba(205,70,60,.5)'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(66, 138); c.lineTo(4, H + 20); c.stroke();
  c.fillStyle = lin(c, 200, 0, 220, 0, 'rgba(110,80,30,0)', 'rgba(110,80,30,.28)', 'rgba(110,80,30,0)'); c.beginPath(); c.moveTo(206, 141); c.lineTo(214, 141); c.lineTo(228, H + 60); c.lineTo(192, H + 60); c.fill();
}

/* ---------- 角色資料 ---------- */
const HEROES = {
  ink: {name: '墨丸', desc: '一滴會寫字的墨。招式用墨水和書法。', draw: drawInk, moves: {light: '點墨', mid: '墨浪', heavy: '狂草', finish: '潑墨山河'}},
  crane: {name: '摺羽', desc: '紙摺的鶴。連續答對 3 題會變成鎏金型態。', draw: (c, t, p) => drawCrane(c, t, p, false), moves: {light: '紙刃', mid: '旋風摺', heavy: '千羽', finish: '摺天'},
    evo: {name: '鎏金摺羽', draw: (c, t, p) => drawCrane(c, t, p, true), moves: {light: '金刃', mid: '鎏金風暴', heavy: '萬羽齊飛', finish: '摺天・鎏金'}}}};
const BOSS = {name: '忘忘', draw: drawFog, moves: {boss1: '霧彈', boss2: '忘字訣', crit: '一片空白'}};

const CSS = `.wb{position:relative;overflow:hidden;background:#103642;color:#fff;user-select:none;-webkit-user-select:none}.wb canvas{display:block;width:100%;aspect-ratio:${W}/${H}}
.wb-h{position:absolute;inset:8px 10px auto;display:flex;justify-content:space-between;gap:14px;font-size:13px;line-height:1.35;text-shadow:0 1px 3px #06222b,0 0 2px #06222b}.wb-h>div{flex:0 1 42%}.wb-h>div+div{text-align:right}.wb-h b{font-size:14px}
.wb-b{height:8px;margin-top:3px;background:#06222bb3;position:relative}.wb-b i{position:absolute;inset:0;transform-origin:0 0;transition:transform .35s}.wb-h>div+div .wb-b i{transform-origin:100% 0}.wb-b i:first-child{background:#ffd9a0;transition:transform .9s .35s}
.wb-t{position:relative;height:26px;background:#06222b;font-size:13px;line-height:26px}.wb-t i{position:absolute;inset:0;transform-origin:0 0}.wb-t span{position:absolute;inset:0 10px;display:flex;justify-content:space-between;color:#fff;text-shadow:0 1px 2px #000}.wb-t u{position:absolute;top:0;bottom:0;width:1px;background:#ffffff80}`;

function create(host, opt) {
  if (!document.getElementById('wb-css')) { const s = document.createElement('style'); s.id = 'wb-css'; s.textContent = CSS; document.head.append(s); }
  const def = HEROES[opt.hero] || HEROES.ink, st = Object.assign({hero: opt.hero, hp: RULE.hero, max: RULE.hero, boss: RULE.boss, combo: 0, wrong: 0, evo: false}, opt.state);
  const root = document.createElement('div'); root.className = 'wb';
  root.innerHTML = `<canvas role="img" aria-label="對戰畫面"></canvas><div class="wb-h"><div><b data-n></b> <span data-ht></span><div class="wb-b"><i data-hg></i><i data-hb></i></div><span data-c></span></div><div><span data-bt></span> <b>${BOSS.name}</b><div class="wb-b"><i data-bg></i><i data-bb style="background:#e2574a"></i></div></div></div><div class="wb-t"><i></i><u style="left:33%"></u><u style="left:66%"></u><span><b></b><em style="font-style:normal"></em></span></div>`;
  host.replaceChildren(root);
  const el = s => root.querySelector(s), cv = el('canvas'), c = cv.getContext('2d'), tb = el('.wb-t>i'), tl = el('.wb-t b'), tr = el('.wb-t em');
  const back = document.createElement('canvas');
  let raf = 0, last = 0, t = 0, ts = 1, paused = false, dead = false, sc = 1, busy = null, clock = null, dark = 0, veil = null, title = null, shake = 0;
  const cam = {x: W / 2, y: H / 2, z: 1}, parts = [], fx = [], tws = [];
  const mk = x => ({x, y: GY, sx: 1, sy: 1, r: 0, a: 1, fl: 0, shut: 0, arm: 0, hurt: 0, fold: 0, ko: 0, vx: 0, px: x, dx: 0}), me = mk(HX), foe = mk(BX), form = () => st.evo ? def.evo : def;

  /* 時間軸：tw(秒, 每格要做的事)，用遊戲時間，所以慢動作和暫停都會跟著 */
  const tw = (d, f) => new Promise(r => tws.push({t: 0, d: calm.matches ? d * .6 : d, f, r})), wait = d => tw(d, () => {});
  const add = (d, draw, o = {}) => fx.push({t: 0, d, draw, ...o});
  const P = o => { if (parts.length < 420) parts.push({vx: 0, vy: 0, g: 0, r: 0, vr: 0, s: 4, d: .7, t: 0, dr: 1, ...o}); };
  const burst = (n, x, y, sp, f) => { for (let i = 0; i < (calm.matches ? n / 3 : n); i++) { const a = rnd(0, TAU), v = rnd(.25, 1) * sp; P({x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: a, ...f(i)}); } };
  const pick = a => a[Math.random() * a.length | 0], hitS = v => { if (!calm.matches) shake = Math.max(shake, v); };
  const ink = () => ({k: 'ink', s: rnd(1.5, 6), g: 330, d: rnd(.4, .9), col: pick(['#0d1536', '#1d2c62', '#35509a', '#5fe0d0'])}), pal = () => PAP[st.evo ? 'gold' : 'crane'].fx, paper = () => ({k: 'tri', s: rnd(3, 8), g: 90, vr: rnd(-9, 9), d: rnd(.5, 1.1), dr: .96, col: pick(pal())}), fog = () => ({k: 'fog', s: rnd(6, 15), g: -25, d: rnd(.5, 1), dr: .93, col: pick(['#2a2430', '#574a58', '#8b7a80'])}), letter = () => ({k: 'let', s: rnd(9, 17), g: -40, vr: rnd(-3, 3), d: rnd(.7, 1.4), dr: .97, ch: pick(LET), col: pick(['#fff6dc', '#ffd98a', '#231c2a'])});
  const flash = (col, d = .25) => add(d, (c, k) => { c.globalAlpha = (1 - k) * (calm.matches ? .25 : .8); c.fillStyle = col; c.fillRect(-90, -90, W + 180, H + 180); }, {top: 1});
  const ring = (x, y, r, col, d = .45, w = 7) => add(d, (c, k) => { c.globalAlpha = 1 - k; c.strokeStyle = col; c.lineWidth = w * (1 - k) + .5; c.beginPath(); c.ellipse(x, y, r * out(k), r * out(k) * .82, 0, 0, TAU); c.stroke(); });
  const say = (s, big) => { title = {s, big, t: 0, d: big ? 1.7 : 1.15}; };
  const zoom = (x, y, z, d) => { const a = {...cam}; if (calm.matches) return wait(d); return tw(d, k => { k = io(k); cam.x = mix(a.x, x, k); cam.y = mix(a.y, y, k); cam.z = mix(a.z, z, k); }); };

  /* 被打到 */
  async function struck(o, dir, big) { o.fl = 1; hitS(big ? 9 : 4.5); o.hurt = 1; await tw(big ? .5 : .36, k => { o.dx = dir * bump(k) * (big ? 24 : 13); o.fl = cl(1 - k * 2.6); o.sx = 1 - bump(k) * .1; o.r = dir * bump(k) * .14; }); o.dx = o.r = o.hurt = o.fl = 0; o.sx = 1; }
  const wind = (o, dir, d = .24) => tw(d, k => { k = out(k); o.dx = -dir * 9 * k; o.sy = 1 - .15 * k; o.sx = 1 + .11 * k; o.arm = k; });
  const rest = (o, d = .24) => { const s = {...o}; return tw(d, k => { k = io(k); for (const [q, v] of [['dx', 0], ['arm', 0], ['r', 0], ['fold', 0]]) o[q] = mix(s[q], v, k); o.sx = mix(s.sx, 1, k); o.sy = mix(s.sy, 1, k); o.y = mix(s.y, GY, k); }); };

  const MOVES = {
    ink: {
      async light(hit) { await wind(me, 1); for (let i = 0; i < 3; i++) { me.sy = 1.12; const p = [HX + 24, GY - 34, 205, GY - 92 + i * 17, BX - 12, GY - 58 + i * 15]; add(.3, (c, k) => { for (let j = 4; j >= 0; j--) { const q = bez(p, cl(k - j * .045)); disc(c, q[0], q[1], 9 - j * 1.6, j ? '#1d2c62' : '#0d1536'); } const q = bez(p, k); disc(c, q[0] - 2, q[1] - 3, 3, '#5fe0d0'); }); wait(.28).then(() => { burst(13, p[4], p[5], 150, ink); foe.fl = .8; }); await wait(.12); } await wait(.17); hit(); await rest(me); },
      async mid(hit) { await wind(me, 1, .3); me.arm = 1; add(.85, (c, k) => { const x = mix(HX, BX + 95, io(k)), h = 78 * bump(cl(k * 1.12)); for (const [o, col, z] of [[0, '#5fe0d0', 1.1], [5, '#35509a', 1], [11, '#1d2c62', .84], [19, '#0d1536', .64]]) { c.beginPath(); c.moveTo(x - 118 + o, GY + 9); c.bezierCurveTo(x - 62, GY - 4, x - 46 + o, GY - h * z, x + 2, GY - h * z - 5); c.bezierCurveTo(x + 27, GY - h * z - 2, x + 34, GY - h * z * .6, x + 17 - o * .4, GY - h * z * .5); c.bezierCurveTo(x + 9, GY - h * z * .8, x - 9, GY - h * z * .3, x + 17 - o, GY + 9); c.closePath(); c.fillStyle = col; c.fill(); } if (Math.random() < .8) P({x: x + 18, y: GY - h * .85, vx: rnd(20, 150), vy: rnd(-130, -10), ...ink()}); }); await wait(.5); hit(); burst(34, BX, GY - 40, 210, ink); await wait(.3); await rest(me); },
      async heavy(hit) { dark = .45; await wind(me, 1, .3); const y0 = me.y; tw(.45, k => { me.y = y0 - bump(k) * 46; me.r = k * TAU; }).then(() => me.r = 0); await wait(.2); const S = [[232, 38, 320, 64, 398, 34], [382, 52, 308, 112, 244, 160], [240, 62, 322, 128, 396, 160], [226, 118, 318, 92, 404, 112], [318, 14, 298, 92, 330, 178]]; for (const p of S) { add(.75, (c, k) => { c.globalAlpha = cl((1 - k) * 3); brush(c, p, 0, out(cl(k * 4)), 11, '#0b1230', 'rgba(120,235,220,.75)'); }); foe.fl = .6; hitS(4); burst(8, p[2], p[3], 170, ink); await wait(.105); } await wait(.12); hit(); ring(BX, GY - 52, 105, '#5fe0d0'); burst(46, BX, GY - 50, 270, ink); await wait(.3); dark = 0; await rest(me); },
      async finish(hit) { await zoom(HX + 12, GY - 48, 1.75, .4); await wind(me, 1, .4); say(def.moves.finish, 1); burst(22, HX, GY - 40, 110, ink); await wait(.45); veil = {col: '#f6ecd2', a: 0}; zoom(W / 2, H / 2, 1, .3); await tw(.25, k => veil.a = k); for (const [i, p] of [[-20, 176, 90, 40, 200, 150], [90, 172, 210, -10, 330, 160], [240, 170, 330, 34, 450, 172], [-20, 60, 180, 20, 440, 74], [430, 30, 260, 110, 20, 186], [60, 8, 260, 90, 430, 192]].entries()) { add(1.15 - i * .11, (c, k) => brush(c, p, 0, out(cl(k * 3.4)), 15 + i * 2.6, i % 2 ? '#1d2c62' : '#0b1230', 'rgba(130,190,210,.6)'), {over: 1}); hitS(5); burst(9, rnd(60, 360), rnd(40, 150), 190, ink); await wait(.11); } await wait(.5); flash('#fff', .4); veil = null; hit(); burst(60, BX, GY - 50, 320, ink); ring(BX, GY - 50, 150, '#5fe0d0', .7, 11); }},
    crane: {
      async light(hit) { me.fold = .4; await wind(me, 1); const C = pal(); await tw(.17, k => me.dx = mix(-9, BX - HX - 38, inn(k))); for (const s of [1, -1]) { add(.36, (c, k) => { c.globalAlpha = 1 - k * k; const a = -.9 * s + s * out(k) * 1.5; for (const [r, col, w] of [[50, C[0], 13], [47, C[2], 7], [44, C[1], 3]]) { c.strokeStyle = col; c.lineWidth = w * (1 - k); c.beginPath(); c.arc(BX - 26, GY - 48, r, a - 1.15, a + .75); c.stroke(); } }); burst(10, BX - 5, GY - 48, 180, paper); await wait(.1); } hit(); await wait(.12); await rest(me, .32); },
      async mid(hit) { await wind(me, 1, .28); const C = pal(); me.arm = 1.3; add(1, (c, k) => { const x = mix(HX + 45, BX, out(cl(k * 1.7))), al = cl(k * 6) * cl((1 - k) * 4); for (let i = 0; i < 74; i++) { const h = i / 74, a = i * 2.1 + t * (15 - h * 5), r = 9 + h * 46, y = GY + 3 - h * 122, X = x + Math.cos(a) * r + Math.sin(t * 7 + h * 4) * 6, z = Math.sin(a); c.save(); c.globalAlpha = al * (z < 0 ? .5 : 1); c.translate(X, y + z * 6); c.rotate(a * 1.3); const s = 4.5 + h * 6; poly(c, [[-s, -s * .5], [s, 0], [-s * .3, s * .8]], C[i % C.length]); c.restore(); } for (let i = 0; i < 5; i++) { c.globalAlpha = al * .4; c.strokeStyle = C[1]; c.lineWidth = 1.6; c.beginPath(); c.ellipse(x + Math.sin(t * 7 + i * .8) * 6, GY - 8 - i * 26, 15 + i * 9, 5 + i * 1.6, 0, t * 9 + i, t * 9 + i + 4); c.stroke(); } }); await wait(.55); hit(); burst(28, BX, GY - 55, 190, paper); await wait(.35); await rest(me); },
      async heavy(hit) { dark = .4; const n = st.evo ? 40 : 28, C = pal(); await wind(me, 1, .3); tw(.5, k => { me.y = GY - out(k) * 28; me.arm = 1 + bump(k * 3 % 1) * .5; }); for (let i = 0; i < n; i++) { const p = [HX - rnd(-20, 70), GY - rnd(20, 90), rnd(120, 260), rnd(-46, 110), BX + rnd(-16, 16), GY - rnd(22, 82)], col = C[i % C.length], c2 = C[(i + 1) % C.length], z = rnd(.7, 1.35); add(.5, (c, k) => { const e = k * k * .6 + k * .4, q = bez(p, e), v = bez(p, Math.min(1, e + .02)); c.translate(q[0], q[1]); c.rotate(Math.atan2(v[1] - q[1], v[0] - q[0])); c.scale(z, z); const f = Math.sin(k * 34 + i) * 9; poly(c, [[-14, 0], [2, -3], [14, 0], [2, 3]], col); poly(c, [[-4, -1], [5, -1], [-5, -10 + f]], c2); poly(c, [[-4, 1], [5, 1], [-6, 9 + f * .6]], col); }); if (i % 3 == 0) wait(.48).then(() => { burst(4, p[4], p[5], 170, paper); foe.fl = .55; hitS(3); }); if (i % 2) await wait(.032); } await wait(.36); hit(); ring(BX, GY - 52, 110, C[0]); burst(48, BX, GY - 52, 260, paper); await wait(.25); dark = 0; await rest(me); },
      async finish(hit) { const C = pal(); await zoom(HX + 14, GY - 52, 1.7, .4); me.arm = 1.2; say(form().moves.finish, 1); burst(24, HX, GY - 44, 120, paper); await wait(.6); zoom(W / 2, H / 2, 1, .3); const F = [[[-90, -90], [290, -90], [-90, 250]], [[510, 290], [510, -60], [130, 290]], [[-90, 290], [-90, 40], [330, 290]], [[510, -90], [120, -90], [510, 200]], [[210, -90], [500, 100], [210, 290], [-80, 100]]]; for (const [i, f] of F.entries()) { const cx = f.reduce((a, q) => a + q[0], 0) / f.length, cy = f.reduce((a, q) => a + q[1], 0) / f.length; add(1.2 - i * .13, (c, k) => { const e = out(cl(k * 5)); poly(c, f.map(q => [mix(q[0] + (cx - 210) * 1.4, q[0], e), mix(q[1] + (cy - 100) * 1.4, q[1], e)]), lin(c, f[0][0], f[0][1], cx + 90, cy + 60, C[i % C.length], C[(i + 2) % C.length])); c.strokeStyle = 'rgba(0,0,0,.14)'; c.lineWidth = 1.5; c.stroke(); }, {over: 1}); hitS(5); await wait(.13); } await wait(.36); flash('#fff', .45); hit(); burst(70, BX, GY - 50, 330, paper); ring(BX, GY - 50, 160, C[0], .7, 12); }},
    boss: {
      async boss1(hit) { await wind(foe, -1, .3); for (let i = 0; i < 3; i++) { const p = [BX - 38, GY - 50, 205, GY - 112 + i * 26, HX, GY - 28 - i * 9]; add(.42, (c, k) => { const q = bez(p, k); for (let j = 0; j < 7; j++) disc(c, q[0] + Math.cos(t * 9 + j) * 7 + j * 2.4, q[1] + Math.sin(t * 11 + j * 2) * 6, 11 - j, ['#2a2430', '#574a58', '#8b7a80'][j % 3]); disc(c, q[0], q[1], 3.4, '#ffcf6a'); }); wait(.4).then(() => { burst(9, p[4], p[5], 120, fog); me.fl = .7; }); await wait(.13); } await wait(.28); hit(); await rest(foe); },
      async boss2(hit) { dark = .4; await wind(foe, -1, .4); for (let i = 0; i < 22; i++) { const a0 = i / 22 * TAU, ch = LET[i * 5 % 26]; add(.95, (c, k) => { const e = io(k), r = mix(12, 46, bump(k)), x = mix(BX - 24, HX, e), a = a0 + t * 6; c.translate(x + Math.cos(a) * r * .7, GY - 46 + Math.sin(a) * r); c.rotate(a); c.globalAlpha = cl(k * 5) * cl((1 - k) * 6); c.fillStyle = i % 3 ? '#fff0cc' : '#ff8d70'; c.font = '600 17px "Source Serif 4",Georgia,serif'; c.textAlign = 'center'; c.fillText(ch, 0, 5); }); } await wait(.86); hit(); burst(20, HX, GY - 40, 170, letter); ring(HX, GY - 40, 82, '#fff0cc'); dark = 0; await rest(foe); },
      async crit(hit) { dark = .55; await zoom(BX - 18, GY - 58, 1.5, .3); await wind(foe, -1, .35); say(BOSS.moves.crit, 1); await wait(.4); zoom(W / 2, H / 2, 1, .25); for (let i = 0; i < 5; i++) { const y = 8 + i * 43; add(.85 - i * .07, (c, k) => { c.globalAlpha = cl((1 - k) * 4); brush(c, [470, y, 210, y + (i % 2 ? 26 : -26), -50, y + 6], 0, out(cl(k * 3.2)), 29, '#fbf2dc', 'rgba(170,150,120,.5)'); }, {over: 1}); hitS(5); await wait(.08); } await wait(.3); hit(); flash('#fffdf2', .35); burst(26, HX, GY - 40, 230, letter); burst(16, HX, GY - 40, 160, fog); dark = 0; await rest(foe); }}};

  async function evolve() {
    say(def.evo.name, 1); dark = .7; zoom(HX + 12, GY - 58, 1.55, .5); const a = Array.from({length: 46}, (_, i) => [i / 46 * TAU * 3, rnd(70, 150), i]);
    add(1.5, (c, k) => a.forEach(([an, r, i]) => { const q = r * (1 - inn(k)), x = HX + 4 + Math.cos(an + k * 7) * q, y = GY - 62 + Math.sin(an + k * 7) * q * .75; c.save(); c.translate(x, y); c.rotate(an + k * 11); c.globalAlpha = cl(k * 5); const s = 7; poly(c, [[-s, -s], [s, -s], [s, s], [-s, s]], PAP.gold.fx[i % 4]); poly(c, [[-s, -s], [s, -s], [-s, s]], 'rgba(255,255,255,.3)'); c.restore(); }));
    await tw(1.45, k => { me.y = GY - 24 * out(k); me.fold = out(k); me.fl = inn(k); me.sx = 1 - bump(k) * .12 + Math.sin(k * 60) * .02 * k; });
    st.evo = true; st.max += RULE.evoHp; st.hp += RULE.evoHp; flash('#fff4c4', .5); hitS(7); ring(HX, GY - 62, 170, '#f3b829', .8, 13); ring(HX, GY - 62, 110, '#19a3a6', .6, 8); burst(70, HX, GY - 60, 260, paper); hud();
    await tw(.7, k => { me.fold = 1 - out(cl(k * 2)); me.fl = cl(1 - k * 2); me.arm = 1.4 * bump(k); }); dark = 0; zoom(W / 2, H / 2, 1, .4); await rest(me, .4);
  }
  async function knock(o, dir) {
    ts = calm.matches ? 1 : .34; o.ko = 1; o.fl = 1; zoom(o.x, GY - 48, 1.42, .4); hitS(9); const boss = o == foe;
    await tw(.62, k => { o.dx = dir * out(k) * 25; o.y = GY - bump(cl(k * 1.2)) * 32; o.r = dir * out(k) * (boss ? .5 : 1.25); o.fl = cl(1 - k * 3); }); ts = 1; hitS(5); burst(16, o.x + o.dx, GY - 3, 110, () => ({k: 'fog', s: rnd(5, 11), d: .6, dr: .92, col: '#d8c79c'}));
    await tw(.16, k => { o.sy = 1 - bump(k) * .18; });
    if (boss) { for (let i = 0; i < 12; i++) { burst(5, BX + rnd(-15, 40), GY - rnd(12, 78), 65, letter); burst(2, BX + 15, GY - rnd(10, 60), 90, fog); o.a = 1 - (i + 1) / 12; o.sy *= .965; await wait(.07); } } else await tw(.45, k => { me.a = 1 - k * .35; me.shut = 1; });
    await zoom(W / 2, H / 2, 1, .5);
  }

  function hud() {
    el('[data-n]').textContent = form().name; el('[data-ht]').textContent = `${st.hp}／${st.max}`; el('[data-bt]').textContent = `${st.boss}／${RULE.boss}`;
    const h = st.hp / st.max, b = st.boss / RULE.boss; for (const [q, v] of [['hg', h], ['hb', h], ['bg', b], ['bb', b]]) el(`[data-${q}]`).style.transform = `scaleX(${v})`; el('[data-hb]').style.background = h > .5 ? '#5fe0a8' : h > .25 ? '#ffc94d' : '#ff6a55';
    el('[data-c]').textContent = st.combo > 1 ? `連對 ${st.combo} 題` : ''; opt.onState?.({...st});
  }
  const tier = r => r > .66 ? 'heavy' : r >= .33 ? 'mid' : 'light', TC = {heavy: '#c2402f', mid: '#b97a12', light: '#3a6f80'};
  function bar() { if (!clock) return; const r = cl(clock.left / clock.all), k = tier(r); tb.style.transform = `scaleX(${r})`; tb.style.background = TC[k]; tl.textContent = `現在答對：${form().moves[k]}`; tr.textContent = `${Math.ceil(clock.left)} 秒`; }

  /* ---------- 每一格 ---------- */
  function actor(o, draw, dir) {
    const x = o.x + o.dx; o.vx = mix(o.vx, cl((x - o.px) / 6, -1, 1), .3); o.px = x; const lift = cl((GY - o.y) / 90);
    c.globalAlpha = .3 * o.a * (1 - lift * .6); disc(c, x, GY + 1, 34 * (1 - lift * .4), '#4a3a18', 6); c.globalAlpha = o.a; c.save(); c.translate(x, o.y); c.translate(0, -30); c.rotate(o.r); c.translate(0, 30); c.scale(o.sx, o.sy);
    const bl = (t + (dir < 0 ? 1.3 : 0)) % 3.7, sh = o.shut; if (bl < .13 && !o.ko) o.shut = 1; draw(c, t, o); o.shut = sh; c.restore(); c.globalAlpha = 1;
  }
  const tmp = document.createElement('canvas'), tc = tmp.getContext('2d');
  function lit(o, draw, dir) { /* 被打到或進化時的白色閃光：先畫到暫存畫布再整個塗白 */
    actor(o, draw, dir); if (o.fl < .03) return; const s = sc * 1.2; tmp.width = 190 * s; tmp.height = 190 * s; tc.setTransform(s, 0, 0, s, 95 * s, 150 * s); tc.translate(0, -30); tc.rotate(o.r); tc.translate(0, 30); tc.scale(o.sx, o.sy); draw(tc, t, o); tc.setTransform(1, 0, 0, 1, 0, 0); tc.globalCompositeOperation = 'source-in'; tc.fillStyle = '#fffbe8'; tc.fillRect(0, 0, tmp.width, tmp.height); tc.globalCompositeOperation = 'source-over'; c.globalAlpha = cl(o.fl) * o.a; c.drawImage(tmp, o.x + o.dx - 95, o.y - 150, 190, 190); c.globalAlpha = 1; }
  function part(p, dt) {
    p.t += dt; const k = p.t / p.d; if (k >= 1) return false; p.vx *= p.dr; p.vy = p.vy * p.dr + p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt; c.save(); c.translate(p.x, p.y);
    if (p.k == 'ink') { const v = Math.hypot(p.vx, p.vy); c.rotate(Math.atan2(p.vy, p.vx)); disc(c, 0, 0, p.s * (1 - k * .6) * (1 + v / 420), p.col, p.s * (1 - k * .6)); }
    else if (p.k == 'tri') { c.rotate(p.r); c.scale(1, Math.cos(p.r * 1.7)); c.globalAlpha = cl((1 - k) * 2.5); poly(c, [[-p.s, -p.s * .6], [p.s, 0], [-p.s * .4, p.s * .8]], p.col); }
    else if (p.k == 'fog') { c.globalAlpha = (1 - k) * .6; disc(c, 0, 0, p.s * (1 + k), p.col); }
    else { c.rotate(p.r * .4); c.globalAlpha = cl((1 - k) * 2); c.fillStyle = p.col; c.font = `600 ${p.s}px "Source Serif 4",Georgia,serif`; c.textAlign = 'center'; c.fillText(p.ch, 0, p.s * .3); }
    c.restore(); return true;
  }
  function size() { const w = root.clientWidth; if (!w) return; const d = Math.min(devicePixelRatio || 1, 2.5); sc = w * d / W; cv.width = Math.round(w * d); cv.height = Math.round(w * d * H / W); back.width = Math.round(480 * sc); back.height = Math.round(240 * sc); const b = back.getContext('2d'); b.setTransform(sc, 0, 0, sc, 30 * sc, 20 * sc); paintStage(b); }
  function frame(now) {
    raf = 0; if (dead || paused) return; const real = Math.min(.1, (now - last) / 1000 || 0), dt = real * ts; last = now; t += dt;
    if (clock) { clock.left -= real; bar(); if (clock.left <= 0) { clock = null; tr.textContent = '時間到'; tb.style.transform = 'scaleX(0)'; opt.onTimeout?.(); } }
    for (const w of [...tws]) { w.t += dt; const k = cl(w.t / w.d); w.f(k); if (k >= 1) { tws.splice(tws.indexOf(w), 1); w.r(); } }
    shake *= .88; const jx = rnd(-1, 1) * shake, jy = rnd(-1, 1) * shake * .7; c.setTransform(1, 0, 0, 1, 0, 0); const z = sc * cam.z, vx = cl(cam.x, W / 2 / cam.z - 18, W + 18 - W / 2 / cam.z), vy = cl(cam.y, H / 2 / cam.z - 12, H + 12 - H / 2 / cam.z); c.setTransform(z, 0, 0, z, cv.width / 2 - (vx - jx) * z, cv.height / 2 - (vy - jy) * z);
    c.drawImage(back, -30, -20, 480, 240); actor.d = mix(actor.d || 0, dark, .14); if (actor.d > .01) { c.fillStyle = `rgba(5,16,28,${actor.d})`; c.fillRect(-60, -60, W + 120, H + 120); }
    if (veil) { c.globalAlpha = veil.a; c.fillStyle = veil.col; c.fillRect(-60, -60, W + 120, H + 120); c.globalAlpha = 1; }
    lit(foe, BOSS.draw, -1); lit(me, form().draw, 1);
    const run = f => { const k = f.t / f.d; if (k <= 1) { c.save(); f.draw(c, k); c.restore(); } }; for (const f of fx) f.t += dt; for (let i = fx.length; i--;) if (fx[i].t >= fx[i].d) fx.splice(i, 1); fx.filter(f => !f.over && !f.top).forEach(run); fx.filter(f => f.over).forEach(run);
    for (let i = parts.length; i--;) if (!part(parts[i], dt)) parts.splice(i, 1); fx.filter(f => f.top).forEach(run);
    if (title) { title.t += real; const k = title.t / title.d; if (k >= 1) title = null; else { c.setTransform(sc, 0, 0, sc, 0, 0); c.globalAlpha = cl(k * 8) * cl((1 - k) * 5); c.font = `900 ${title.big ? 40 : 21}px "Noto Sans TC","PingFang TC",sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; const x = W / 2 + (1 - out(cl(k * 6))) * -46, y = title.big ? 104 : 62; c.lineWidth = title.big ? 9 : 6; c.strokeStyle = '#0a2430'; c.strokeText(title.s, x, y); c.fillStyle = '#fff6dc'; c.fillText(title.s, x, y); c.globalAlpha = 1; } }
    raf = requestAnimationFrame(frame);
  }
  const go = () => { if (!raf && !dead && !paused) { last = performance.now(); raf = requestAnimationFrame(frame); } };
  const ro = new ResizeObserver(size); ro.observe(root); size(); if (st.boss <= 0) foe.a = 0; if (st.hp <= 0) { me.ko = 1; me.r = -1.25; } hud(); go();

  async function turn(ok, r) {
    const kit = MOVES[opt.hero] || MOVES.ink;
    if (ok) {
      st.combo++; st.wrong = 0; const k = tier(r), dmg = RULE.dmg[k], fin = st.boss - dmg <= 0; st.boss = Math.max(0, st.boss - dmg); el('[data-c]').textContent = st.combo > 1 ? `連對 ${st.combo} 題` : '';
      let h; if (!fin) say(form().moves[k]); await kit[fin ? 'finish' : k](() => { hud(); if (!fin) h = struck(foe, 1, k == 'heavy'); }); await h; if (fin) await knock(foe, 1); else if (def.evo && !st.evo && st.combo >= RULE.evoCombo) await evolve();
    } else {
      st.combo = 0; st.wrong++; const k = st.wrong >= 2 ? 'crit' : Math.random() < .5 ? 'boss1' : 'boss2'; if (k == 'crit') st.wrong = 0; st.hp = Math.max(0, st.hp - RULE[k]); el('[data-c]').textContent = ''; let h; const fin = st.hp <= 0;
      if (k != 'crit') say(BOSS.moves[k]); await MOVES.boss[k](() => { hud(); if (!fin) h = struck(me, -1, k == 'crit'); }); await h; if (fin) await knock(me, -1);
    }
    cam.x = W / 2; cam.y = H / 2; cam.z = 1; hud(); return {over: st.boss <= 0 || st.hp <= 0, win: st.boss <= 0};
  }
  return {
    el: root, get state() { return {...st}; }, get left() { return clock ? clock.left / clock.all : 0; },
    ask(s) { clock = {all: s, left: s}; bar(); }, stop() { clock = null; },
    resolve(ok) { const r = clock ? cl(clock.left / clock.all) : 0; clock = null; tl.textContent = ''; if (ok) tr.textContent = ''; return busy = (busy || Promise.resolve()).then(() => turn(ok, r)); },
    get done() { return busy || Promise.resolve(); },
    pause(v) { paused = v; if (!v) go(); }, destroy() { dead = true; cancelAnimationFrame(raf); ro.disconnect(); root.remove(); }
  };
}
/* 選角色用的小圖 */
function portrait(cv, id) { const d = 2, w = 96, h = 84; cv.width = w * d; cv.height = h * d; const c = cv.getContext('2d'); c.scale(d, d); c.fillStyle = lin(c, 0, 0, 0, h, '#2f7379', '#f7e2a8'); c.fillRect(0, 0, w, h); c.fillStyle = '#fbf3da'; c.fillRect(0, 68, w, 16); c.translate(id == 'crane' ? 45 : 48, 75); c.scale(.76, .76); HEROES[id].draw(c, id == 'crane' ? 1.05 : .5, {shut: 0, arm: 0, hurt: 0, fold: 0, ko: 0, vx: 0}); }
window.WordBattle = {create, portrait, heroes: Object.entries(HEROES).map(([id, h]) => ({id, name: h.name, desc: h.desc})), rule: RULE};
})();
