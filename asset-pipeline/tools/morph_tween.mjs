// 在現有的兩格之間補中間格：算出身體每一塊從 A 到 B 移動多少，把圖推過去（不重畫、不疊兩張半透明圖，所以沒有重影）
// 用法：node asset-pipeline/tools/morph_tween.mjs <設定檔.json> [預覽輸出資料夾] [只做哪個動作]
// 設定檔放在 asset-pipeline/poses/：
//   char    角色；source 原圖資料夾（補間前的圖，不能刪）；meta 原圖的 manifest 資料
//   bounds  畫布範圍 [左, 上, 右, 下]，超出的部分淡出，角色和特效都要在裡面
//   erase   { 'light:5': [[左, 上, 右, 下]] } 擦掉原圖切圖時留下的雜點
//   sheets  { 動作: { cols, quality, seq } }，seq 依序寫每一格：
//     ['idle:0', 毫秒]                         原圖那一格
//     ['light:0', 'light:1', 0.5, 毫秒, 'fx']  兩格中間 50% 的樣子；fx＝光和水改用混合，身體不要用；fade＝完全不推，直接淡過去（身體碎成水花）
// 補完會印出每個關鍵格現在是第幾格，角色檔的 hits、shot、breakAt 要跟著改
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { REPO } from './build_characters.mjs';

const S = 512, OFF = 64;
const file = path.resolve(process.argv[2]), previewDir = process.argv[3], only = process.argv[4];
const c = JSON.parse(fs.readFileSync(file, 'utf8')), src = path.resolve(path.dirname(file), c.source), assets = path.join(REPO, 'battle_assets');

const poses = {}, flows = {};
async function pose(id) {
  if (poses[id]) return poses[id];
  const [name, k] = id.split(':'), m = c.meta[name], o = new Float32Array(S * S * 4);
  const d = await sharp(path.join(src, m.file)).extract({ left: (k % m.cols) * m.fw, top: Math.floor(k / m.cols) * m.fh, width: m.fw, height: m.fh }).ensureAlpha().raw().toBuffer();
  for (let y = 0; y < m.fh; y++) for (let x = 0; x < m.fw; x++) { const i = (y * m.fw + x) * 4, j = ((y + m.oy + OFF) * S + x + m.ox + OFF) * 4, a = d[i + 3]; for (let q = 0; q < 3; q++) o[j + q] = d[i + q] * a / 255; o[j + 3] = a; }
  for (const [x0, y0, x1, y1] of c.erase?.[id] || []) for (let y = y0; y <= y1; y++) o.fill(0, ((y + OFF) * S + x0 + OFF) * 4, ((y + OFF) * S + x1 + 1 + OFF) * 4);
  return poses[id] = o;
}

const half = (p, n) => { const h = n / 2, o = new Float32Array(h * h * 4); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) for (let k = 0; k < 4; k++) o[((y >> 1) * h + (x >> 1)) * 4 + k] += p[(y * n + x) * 4 + k] / 4; return o; };
function blur(f, n, sigma) { // 高斯模糊
  const r = Math.ceil(sigma * 2.5), g = []; let sum = 0; for (let i = -r; i <= r; i++) { g.push(Math.exp(-i * i / (2 * sigma * sigma))); sum += g.at(-1); }
  const t = new Float32Array(n * n), o = new Float32Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let v = 0; for (let i = -r; i <= r; i++) v += g[i + r] * f[y * n + Math.min(n - 1, Math.max(0, x + i))]; t[y * n + x] = v / sum; }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let v = 0; for (let i = -r; i <= r; i++) v += g[i + r] * t[Math.min(n - 1, Math.max(0, y + i)) * n + x]; o[y * n + x] = v / sum; }
  return o;
}
const lin = (p, n, X, Y, k) => { X = Math.min(n - 1.001, Math.max(0, X)); Y = Math.min(n - 1.001, Math.max(0, Y)); const x = X | 0, y = Y | 0, a = X - x, b = Y - y, i = (y * n + x) * 4 + k; return (p[i] * (1 - a) + p[i + 4] * a) * (1 - b) + (p[i + n * 4] * (1 - a) + p[i + n * 4 + 4] * a) * b; };

// 由粗到細找位移場：A(x + u, y + v) ≈ B(x, y)
function register(A, B) {
  const P = [[A, B, S]]; while (P[0][2] > 32) { const [a, b, n] = P[0]; P.unshift([half(a, n), half(b, n), n / 2]); }
  let u = new Float32Array(32 * 32), v = new Float32Array(32 * 32), n0 = 32;
  for (const [a, b, n] of P.slice(0, 4)) {
    if (n !== n0) { const U = new Float32Array(n * n), V = new Float32Array(n * n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const X = Math.min(n0 - 1.001, x / 2), Y = Math.min(n0 - 1.001, y / 2), i = (Y | 0) * n0 + (X | 0), p = X % 1, q = Y % 1, f = (w) => 2 * ((w[i] * (1 - p) + w[i + 1] * p) * (1 - q) + (w[i + n0] * (1 - p) + w[i + n0 + 1] * p) * q); U[y * n + x] = f(u); V[y * n + x] = f(v); } u = U; v = V; n0 = n; }
    for (let it = 0; it < (n > 128 ? 40 : 90); it++) {
      const W = new Float32Array(n * n * 4), du = new Float32Array(n * n), dv = new Float32Array(n * n);
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x; for (let k = 0; k < 4; k++) W[i * 4 + k] = lin(a, n, x + u[i], y + v[i], k); }
      for (let y = 1; y < n - 1; y++) for (let x = 1; x < n - 1; x++) {
        const i = y * n + x; let sx = 0, sy = 0, gg = 0, dd = 0;
        for (let k = 0; k < 4; k++) { const j = i * 4 + k, d = b[j] - W[j], gx = (W[j + 4] - W[j - 4] + b[j + 4] - b[j - 4]) / 4, gy = (W[j + n * 4] - W[j - n * 4] + b[j + n * 4] - b[j - n * 4]) / 4; sx += d * gx; sy += d * gy; gg += gx * gx + gy * gy; dd += d * d; }
        const q = gg + dd * 0.25 + 8; du[i] = sx / q; dv[i] = sy / q;
      }
      const U = blur(du, n, 1.6), V = blur(dv, n, 1.6); for (let i = 0; i < n * n; i++) { u[i] += U[i] * 1.6; v[i] += V[i] * 1.6; }
      u = blur(u, n, c.smooth || 0.9); v = blur(v, n, c.smooth || 0.9);
    }
  }
  return { u, v, n: n0 };
}
const cubic = (a, b, d, e, t) => b + 0.5 * t * (d - a + t * (2 * a - 5 * b + 4 * d - e + t * (3 * (b - d) + e - a)));
function push(p, f, t) { // 把 p 沿著位移場推 t 成
  const o = new Float32Array(S * S * 4), r = S / f.n, at = (x, y, k) => (x < 0 || y < 0 || x >= S || y >= S ? 0 : p[(y * S + x) * 4 + k]);
  const field = (w, x, y) => { const X = Math.min(f.n - 1.001, Math.max(0, (x + 0.5) / r - 0.5)), Y = Math.min(f.n - 1.001, Math.max(0, (y + 0.5) / r - 0.5)), i = (Y | 0) * f.n + (X | 0), a = X % 1, b = Y % 1; return r * ((w[i] * (1 - a) + w[i + 1] * a) * (1 - b) + (w[i + f.n] * (1 - a) + w[i + f.n + 1] * a) * b); };
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const X = x + t * field(f.u, x, y), Y = y + t * field(f.v, x, y), x0 = Math.floor(X), y0 = Math.floor(Y), tx = X - x0, ty = Y - y0, i = (y * S + x) * 4;
    if (!(at(x0, y0, 3) || at(x0 + 1, y0, 3) || at(x0, y0 + 1, 3) || at(x0 + 1, y0 + 1, 3))) continue;
    for (let k = 0; k < 4; k++) { const q = [-1, 0, 1, 2].map((j) => cubic(at(x0 - 1, y0 + j, k), at(x0, y0 + j, k), at(x0 + 1, y0 + j, k), at(x0 + 2, y0 + j, k), tx)); o[i + k] = Math.min(255, Math.max(0, cubic(...q, ty))); }
  }
  return o;
}
async function between(a, b, t, fx) {
  const A = await pose(a), B = await pose(b);
  if (fx === 'fade') return A.map((v, i) => v * (1 - t) + B[i] * t);
  const f = flows[a + b] ||= register(A, B), g = flows[b + a] ||= register(B, A);
  if (!fx) return t <= 0.5 ? push(A, f, t) : push(B, g, 1 - t); // 只用離得近的那一格，不混合
  const p = push(A, f, t), q = push(B, g, 1 - t); for (let i = 0; i < p.length; i++) p[i] = p[i] * (1 - t) + q[i] * t; return p;
}

const mp = path.join(assets, 'v8_webp/manifest.json'), text = fs.readFileSync(mp, 'utf8'), m = JSON.parse(text);
for (const [name, s] of Object.entries(c.sheets)) {
  if (only && only !== name) continue;
  const F = [], dur = [], marks = []; let at = 0;
  for (const e of s.seq) { if (e.length > 2) { F.push(await between(e[0], e[1], e[2], e[4])); dur.push(e[3]); } else { marks.push(`${e[0]}→第 ${F.length} 格（${at} 毫秒）`); F.push(await pose(e[0])); dur.push(e[1]); } at += dur.at(-1); }
  const [bx0, by0, bx1, by1] = c.bounds; let x0 = S, y0 = S, x1 = 0, y1 = 0;
  for (const f of F) for (let y = Math.max(0, by0 + OFF); y < Math.min(S, by1 + OFF); y++) for (let x = Math.max(0, bx0 + OFF); x < Math.min(S, bx1 + OFF); x++) if (f[(y * S + x) * 4 + 3] > 6) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  x0--; y0--; const W = x1 - x0 + 2, H = y1 - y0 + 2, cols = s.cols || 6, rows = Math.ceil(F.length / cols), sheet = Buffer.alloc(cols * W * rows * H * 4);
  F.forEach((f, i) => { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const q = ((y + y0) * S + x + x0) * 4, a = f[q + 3], o = ((Math.floor(i / cols) * H + y) * cols * W + (i % cols) * W + x) * 4; if (!(a >= 2)) continue; for (let k = 0; k < 3; k++) sheet[o + k] = Math.min(255, Math.round(f[q + k] * 255 / a)); sheet[o + 3] = Math.min(255, Math.round(a)); } });
  const raw = { raw: { width: cols * W, height: rows * H, channels: 4 } }, out = `v8_webp/${c.char}_${name}.webp`;
  await sharp(sheet, raw).webp({ quality: s.quality || 78, alphaQuality: 85, effort: 6 }).toFile(path.join(assets, out));
  // mix 設到最小＝不淡接：格子夠密了，淡接反而會在打中停格時留下重影
  m[c.char][name] = { file: out, frames: F.length, cols, rows, fw: W, fh: H, ox: x0 - OFF, oy: y0 - OFF, cell: 384, fps: 18, dur, mix: 0.001 };
  if (previewDir) await sharp({ create: { width: cols * W, height: rows * H, channels: 4, background: '#56606e' } }).composite([{ input: await sharp(sheet, raw).png().toBuffer() }]).png().toFile(path.join(previewDir, `${c.char}_${name}_morph.png`));
  console.log(`✓ ${name} ${F.length} 格 ${cols * W}×${rows * H}，${at} 毫秒，${(fs.statSync(path.join(assets, out)).size / 1024).toFixed(0)} KB\n   ${marks.join('、')}`);
}
fs.writeFileSync(mp, JSON.stringify(m, null, 1) + (text.endsWith('\n') ? '\n' : ''));
