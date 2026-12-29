// 把進化石球裡的標誌和液體拆成兩層，液體流動時標誌才不會跟著晃
// 用法：node asset-pipeline/tools/gem_flow.mjs [預覽輸出資料夾]
// 輸入 v8_webp/mega_gem.webp（4 格 192×192），輸出 v8_webp/mega_gem_flow.webp：
//   5 格 88×88，對應原圖每格的 (52, 52)～(140, 140)：連對 1 題的液體、連對 2 題的液體、兩張對應的標誌、進化後要避開的標誌形狀
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { REPO } from './build_characters.mjs';

const DIR = path.join(REPO, 'battle_assets/v8_webp'), S = 88, O = 52, N = S * S, INK = [34, 28, 52];
const { data: src } = await sharp(fs.readFileSync(path.join(DIR, 'mega_gem.webp'))).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const cell = (n) => { const o = new Float32Array(N * 3); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) for (let k = 0; k < 3; k++) o[(y * S + x) * 3 + k] = src[((y + O) * 768 + n * 192 + x + O) * 4 + k]; return o; };
const lum = (a) => { const o = new Float32Array(N); for (let i = 0; i < N; i++) o[i] = 0.3 * a[i * 3] + 0.59 * a[i * 3 + 1] + 0.11 * a[i * 3 + 2]; return o; };
const inBall = (i) => Math.hypot(i % S - 43.5, Math.floor(i / S) - 43.5) < 41;
const around = (i) => [i - 1, i + 1, i - S, i + S].filter((q) => q >= 0 && q < N);
const grow = (m, n) => { for (let k = 0; k < n; k++) { const o = Uint8Array.from(m); for (let i = 0; i < N; i++) if (m[i]) for (const q of around(i)) o[q] = 1; m = o; } return m; };

// 標誌的形狀：空的那一格裡明顯偏暗的地方，只留最大的一塊
const L0 = lum(cell(0)); let mark = new Uint8Array(N);
for (let i = 0; i < N; i++) if (inBall(i) && L0[i] < 82) mark[i] = 1;
{ const seen = new Uint8Array(N); let best = []; for (let i = 0; i < N; i++) if (mark[i] && !seen[i]) { const st = [i], b = []; seen[i] = 1; while (st.length) { const p = st.pop(); b.push(p); for (const q of around(p)) if (mark[q] && !seen[q]) { seen[q] = 1; st.push(q); } } if (b.length > best.length) best = b; } mark = new Uint8Array(N); for (const p of best) mark[p] = 1; }
const wide = grow(mark, 2), soft = new Float32Array(N);
for (let i = 0; i < N; i++) { const x = i % S, y = Math.floor(i / S); let s = 0, n = 0; for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) if (x + k >= 0 && x + k < S && y + j >= 0 && y + j < S) { s += grow1(i + j * S + k); n++; } soft[i] = s / n; }
function grow1(i) { return mark[i] || around(i).some((q) => mark[q]) ? 1 : 0; }

const fillIn = (a) => { // 標誌的位置先用周圍的顏色平順補滿
  const o = Float32Array.from(a); const ids = []; for (let i = 0; i < N; i++) if (wide[i]) ids.push(i);
  for (let t = 0; t < 900; t++) for (const i of ids) for (let k = 0; k < 3; k++) { const q = around(i); o[i * 3 + k] = q.reduce((s, j) => s + o[j * 3 + k], 0) / q.length; }
  return o;
};
const blurIn = (a) => { // 只在標誌裡面取平均，得到標誌本身有多暗
  const o = new Float32Array(N); for (let i = 0; i < N; i++) if (mark[i]) { const x = i % S, y = Math.floor(i / S); let s = 0, n = 0; for (let j = -4; j <= 4; j++) for (let k = -4; k <= 4; k++) { const q = (y + j) * S + x + k; if (x + k >= 0 && x + k < S && q >= 0 && q < N && mark[q]) { s += a[q]; n++; } } o[i] = s / n; } return o;
};
const inner = new Float32Array(N); { let m = mark; for (let k = 1; k <= 3; k++) { const e = new Uint8Array(N); for (let i = 0; i < N; i++) if (m[i] && around(i).every((q) => m[q])) { e[i] = 1; inner[i] = k / 3; } m = e; } }

const out = Buffer.alloc(S * 5 * S * 4), put = (n, i, rgb, a) => { const p = (Math.floor(i / S) * S * 5 + n * S + i % S) * 4; for (let k = 0; k < 3; k++) out[p + k] = Math.max(0, Math.min(255, Math.round(rgb[k]))); out[p + 3] = Math.max(0, Math.min(255, Math.round(a * 255))); };
for (const n of [1, 2]) {
  const a = cell(n), base = fillIn(a), la = lum(a), lb = lum(base), dark = blurIn(la), clean = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { // 標誌裡原本有的水紋留下來，只把被標誌壓暗的部分調回去
    const grain = mark[i] ? Math.min(1.35, Math.max(0.75, la[i] / Math.max(8, dark[i]))) : 1, g = 1 + (grain - 1) * inner[i];
    for (let k = 0; k < 3; k++) clean[i * 3 + k] = Math.min(255, base[i * 3 + k] * g);
  }
  const lc = lum(clean), ink = 0.3 * INK[0] + 0.59 * INK[1] + 0.11 * INK[2], raw = new Float32Array(N);
  for (let i = 0; i < N; i++) raw[i] = wide[i] ? Math.max(0, Math.min(0.95, (lc[i] - la[i]) / Math.max(20, lc[i] - ink))) : 0;
  for (let i = 0; i < N; i++) { put(n - 1, i, [clean[i * 3], clean[i * 3 + 1], clean[i * 3 + 2]], 1); put(n + 1, i, INK, raw[i]); }
}
for (let i = 0; i < N; i++) put(4, i, [0, 0, 0], soft[i]);
const file = path.join(DIR, 'mega_gem_flow.webp');
await sharp(out, { raw: { width: S * 5, height: S, channels: 4 } }).webp({ quality: 92, alphaQuality: 100, effort: 6 }).toFile(file);
console.log(`✓ mega_gem_flow.webp ${(fs.statSync(file).size / 1024).toFixed(1)} KB`);
if (process.argv[2]) await sharp({ create: { width: S * 5, height: S, channels: 4, background: '#e8e8e8' } }).composite([{ input: fs.readFileSync(file) }]).png().toBuffer().then((b) => sharp(b).resize({ width: S * 20, kernel: 'nearest' }).png().toFile(path.join(process.argv[2], 'gem_flow.png')));
