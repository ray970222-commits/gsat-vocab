// 用現有的姿勢圖重排一段動作，中間用位移、旋轉、伸縮補順（不重畫角色）
// 用法：node asset-pipeline/tools/pose_tween.mjs <設定檔.json> [預覽輸出資料夾]
// 設定檔放在 asset-pipeline/poses/：
//   source 姿勢圖條（每格 512×512，格子座標的 (0,0) 在 (64,64)）；檔案不存在就照 poses 從現在的圖取出來存好
//   poses  { 名稱: [動作, 第幾格, 'body'?] }，body＝只留最大的一塊（去掉浮在旁邊的影子和特效），並把鋸齒邊修柔
//   align  姿勢名稱：其他姿勢的腳底和重心都對齊它，交接時才不會跳
//   maxRot 自動排時最多轉幾度
//   clean  清掉地面影子和白塊，寫法見 clean_ground.mjs
//   tracks 手排：[{ pose, keys: [[第幾格, x, y, 旋轉度, 寬, 高, 濃度], ...] }]，同一格有好幾條就依濃度混合
//   order  自動排：姿勢的順序，或 [姿勢, 停幾格]；多停的格子會往下一個姿勢移動過去
//   frames、cols、fps、dir（往哪邊退，1 或 -1，x 和旋轉會乘上它）、pivot 旋轉和伸縮的中心
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { REPO } from './build_characters.mjs';
import { cleanGround } from './clean_ground.mjs';

const S = 512, OFF = 64, ID = [0, 0, 0, 1, 1];
const lerp = (a, b, t) => a + (b - a) * t, ease = (t) => t * t * (3 - 2 * t);

function largestBlob(d) {
  const seen = new Int32Array(S * S), size = [0]; let id = 0;
  for (let i = 0; i < S * S; i++) {
    if (seen[i] || d[i * 4 + 3] < 90) continue;
    const st = [i]; seen[i] = ++id; size[id] = 0;
    while (st.length) { const p = st.pop(), x = p % S; size[id]++; for (const q of [x && p - 1, x < S - 1 && p + 1, p - S, p + S]) if (q > 0 && q < S * S && !seen[q] && d[q * 4 + 3] >= 90) { seen[q] = id; st.push(q); } }
  }
  const best = size.indexOf(Math.max(...size.slice(1)));
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { // 外圍 2 像素的柔邊留著
    let near = false;
    for (let j = -2; j <= 2 && !near; j++) for (let i = -2; i <= 2; i++) if (seen[(y + j) * S + x + i] === best) { near = true; break; }
    if (!near) d.fill(0, (y * S + x) * 4, (y * S + x) * 4 + 4);
  }
}

function soften(d) { // 把鋸齒邊抹平：輪廓用模糊後的濃度重算，缺色的邊用旁邊的顏色補
  let b = premul(d); const g = [0.06, 0.12, 0.2, 0.24, 0.2, 0.12, 0.06];
  for (const step of [4, S * 4]) { const o = new Float32Array(b.length); for (let i = 0; i < b.length; i++) if (i >= 3 * step && i < b.length - 3 * step) for (let k = -3; k <= 3; k++) o[i] += g[k + 3] * b[i + k * step]; b = o; }
  for (let i = 0; i < d.length; i += 4) {
    const a = Math.min(255, Math.max(0, (b[i + 3] - 95) * 255 / 70)), own = d[i + 3] / 255;
    if (a > 0 && own < 1) for (let k = 0; k < 3; k++) d[i + k] = Math.round(d[i + k] * own + Math.min(255, b[i + k] * 255 / b[i + 3]) * (1 - own));
    d[i + 3] = Math.round(a);
  }
}
function stance(p) { let bottom = 0, sx = 0, n = 0; for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const a = p[(y * S + x) * 4 + 3]; if (a > 128) { bottom = y; sx += x; n++; } } return [sx / n, bottom]; }

const premul = (d) => { const o = new Float32Array(d.length); for (let i = 0; i < d.length; i += 4) { const a = d[i + 3]; for (let k = 0; k < 3; k++) o[i + k] = d[i + k] * a / 255; o[i + 3] = a; } return o; };
const cubic = (p0, p1, p2, p3, t) => p1 + 0.5 * t * (p2 - p0 + t * (2 * p0 - 5 * p1 + 4 * p2 - p3 + t * (3 * (p1 - p2) + p3 - p0)));

// 把 src 依 [x, y, 旋轉度, 寬, 高] 移動後，乘上濃度 w 加進 out
function draw(out, src, [dx, dy, rot, sx, sy], pivot, w) {
  const px = pivot[0] + OFF, py = pivot[1] + OFF, a = rot * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), still = !dx && !dy && !rot && sx === 1 && sy === 1;
  if (still) { for (let i = 0; i < out.length; i++) out[i] += src[i] * w; return; }
  const at = (x, y, k) => (x < 0 || y < 0 || x >= S || y >= S ? 0 : src[(y * S + x) * 4 + k]);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = x - px - dx, v = y - py - dy, X = (u * c + v * s) / sx + px, Y = (-u * s + v * c) / sy + py, x0 = Math.floor(X), y0 = Math.floor(Y);
    if (x0 < 0 || y0 < 0 || x0 >= S || y0 >= S || !(at(x0, y0, 3) || at(x0 + 1, y0, 3) || at(x0, y0 + 1, 3) || at(x0 + 1, y0 + 1, 3))) continue;
    const tx = X - x0, ty = Y - y0, o = (y * S + x) * 4;
    for (let k = 0; k < 4; k++) { const r = [-1, 0, 1, 2].map((j) => cubic(at(x0 - 1, y0 + j, k), at(x0, y0 + j, k), at(x0 + 1, y0 + j, k), at(x0 + 2, y0 + j, k), tx)); out[o + k] += w * Math.min(255, Math.max(0, cubic(...r, ty))); }
  }
}

// 找出把姿勢 A 移到最像姿勢 B 的位移、旋轉、伸縮（縮小 4 倍比對）
function register(A, B, pivot, maxRot = 30) {
  const n = S / 4, small = (s) => { const o = new Float32Array(n * n * 4); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) for (let k = 0; k < 4; k++) o[((y >> 2) * n + (x >> 2)) * 4 + k] += s[(y * S + x) * 4 + k] / 16; return o; };
  const a = small(A), b = small(B), px = (pivot[0] + OFF) / 4, py = (pivot[1] + OFF) / 4;
  const cost = ([dx, dy, rot, sx, sy]) => {
    const r = rot * Math.PI / 180, c = Math.cos(r), s = Math.sin(r); let e = 0;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const u = x - px - dx / 4, v = y - py - dy / 4, X = (u * c + v * s) / sx + px, Y = (-u * s + v * c) / sy + py, x0 = Math.floor(X), y0 = Math.floor(Y), tx = X - x0, ty = Y - y0, o = (y * n + x) * 4, ok = x0 >= 0 && y0 >= 0 && x0 < n - 1 && y0 < n - 1, i = (y0 * n + x0) * 4;
      for (let k = 0; k < 4; k++) e += Math.abs((ok ? (a[i + k] * (1 - tx) + a[i + 4 + k] * tx) * (1 - ty) + (a[i + n * 4 + k] * (1 - tx) + a[i + n * 4 + 4 + k] * tx) * ty : 0) - b[o + k]);
    }
    return e / (n * n) + (Math.abs(dx) + Math.abs(dy)) * 0.004 + Math.abs(rot) * 0.012 + (Math.abs(sx - 1) + Math.abs(sy - 1)) * 1.5;
  };
  let p = [...ID], best = cost(p); const max = [60, 60, maxRot, 0.2, 0.3];
  for (const g of [1, 0.5, 0.25, 0.1]) { const step = [16 * g, 16 * g, 8 * g, 0.06 * g, 0.08 * g]; for (let again = true, n2 = 0; again && n2 < 30; n2++) { again = false; for (let i = 0; i < 5; i++) for (const d of [-1, 1]) { const q = [...p]; q[i] += d * step[i]; if (Math.abs(q[i] - ID[i]) > max[i]) continue; const e = cost(q); if (e < best - 1e-4) { best = e; p = q; again = true; } } } }
  return p;
}

export async function tween(file, previewDir) {
  const c = JSON.parse(fs.readFileSync(file, 'utf8')), assets = path.join(REPO, 'battle_assets'), mp = path.join(assets, 'v8_webp/manifest.json'), text = fs.readFileSync(mp, 'utf8'), m = JSON.parse(text), names = Object.keys(c.poses), srcFile = path.resolve(path.dirname(file), c.source);
  if (!fs.existsSync(srcFile)) {
    const parts = [];
    for (const [i, n] of names.entries()) {
      const [sheet, k] = c.poses[n], a = m[c.char][sheet];
      if (a.tween) throw Error(`${sheet} 已經重排過，不能再拿來當來源`);
      parts.push({ input: await sharp(fs.readFileSync(path.join(assets, a.file))).extract({ left: (k % a.cols) * a.fw, top: Math.floor(k / a.cols) * a.fh, width: a.fw, height: a.fh }).png().toBuffer(), left: i * S + OFF + a.ox, top: OFF + a.oy });
    }
    await sharp({ create: { width: S * names.length, height: S, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite(parts).png().toFile(srcFile);
  }
  const strip = fs.readFileSync(srcFile), P = {};
  for (const [i, n] of names.entries()) { const d = await sharp(strip).extract({ left: i * S, top: 0, width: S, height: S }).ensureAlpha().raw().toBuffer(); if (c.clean?.poses[n]) cleanGround(d, S, c.clean.poses[n], c.clean.cool); if (c.poses[n][2] === 'body') { largestBlob(d); soften(d); } P[n] = premul(d); }
  if (c.align) { const [ax, ay] = stance(P[c.align]); for (const n of names) if (n !== c.align) { const [x, y] = stance(P[n]), o = new Float32Array(S * S * 4); draw(o, P[n], [Math.round(ax - x), ay - y, 0, 1, 1], c.pivot, 1); P[n] = o; } }
  const N = c.frames, pivot = c.pivot, dir = c.dir || 1, F = [];
  if (c.order) {
    const list = c.order.map((o) => (Array.isArray(o) ? o : [o, 2]));
    list.forEach(([n, hold], i) => {
      const next = list[i + 1]?.[0], T = next && hold > 1 ? register(P[n], P[next], pivot, c.maxRot) : ID, B = next && hold > 2 ? register(P[next], P[n], pivot, c.maxRot) : null;
      for (let k = 0; k < hold; k++) { const t = k / hold, f = new Float32Array(S * S * 4), late = B && t > 0.5; draw(f, P[late ? next : n], (late ? B : T).map((v, j) => lerp(ID[j], v, late ? 1 - t : t)), pivot, 1); F.push(f); }
      if (next) console.log(`  ${n} → ${next}：${T.map((v) => +v.toFixed(2)).join(', ')}`);
    });
  } else for (let f = 0; f < N; f++) {
    const layers = [];
    for (const t of c.tracks) { const K = t.keys; if (f < K[0][0] || f > K.at(-1)[0]) continue; let i = K.findIndex((k) => k[0] >= f); if (i < 1) i = 1; const [a, b] = [K[i - 1], K[i]], u = ease((f - a[0]) / (b[0] - a[0])), v = a.slice(1).map((x, j) => lerp(x, b[j + 1], u)); layers.push([P[t.pose], [v[0] * dir, v[1], v[2] * dir, v[3], v[4]], lerp(a[6], b[6], (f - a[0]) / (b[0] - a[0]))]); }
    const sum = layers.reduce((s, l) => s + l[2], 0), out = new Float32Array(S * S * 4); for (const [s, v, w] of layers) if (w > 0) draw(out, s, v, pivot, w / sum); F.push(out);
  }
  if (F.length !== N) throw Error(`排出 ${F.length} 格，設定是 ${N} 格`);
  let x0 = S, y0 = S, x1 = 0, y1 = 0;
  for (const f of F) for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) if (f[(y * S + x) * 4 + 3] > 6) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  x0--; y0--; const W = x1 - x0 + 2, H = y1 - y0 + 2, cols = c.cols, rows = Math.ceil(N / cols), sheet = Buffer.alloc(cols * W * rows * H * 4);
  F.forEach((f, i) => { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const s = ((y + y0) * S + x + x0) * 4, a = f[s + 3], o = ((Math.floor(i / cols) * H + y) * cols * W + (i % cols) * W + x) * 4; if (a < 2) continue; for (let k = 0; k < 3; k++) sheet[o + k] = Math.min(255, Math.round(f[s + k] * 255 / a)); sheet[o + 3] = Math.min(255, Math.round(a)); } });
  const raw = { raw: { width: cols * W, height: rows * H, channels: 4 } }, out = `v8_webp/${c.char}_${c.sheet}.webp`;
  await sharp(sheet, raw).webp({ quality: c.quality || 88, alphaQuality: 95, effort: 6 }).toFile(path.join(assets, out));
  m[c.char][c.sheet] = { file: out, frames: N, cols, rows, fw: W, fh: H, ox: x0 - OFF, oy: y0 - OFF, cell: 384, fps: c.fps, tween: 1 };
  fs.writeFileSync(mp, JSON.stringify(m, null, 1) + (text.endsWith('\n') ? '\n' : ''));
  if (previewDir) await sharp({ create: { width: cols * W, height: rows * H, channels: 4, background: '#56606e' } }).composite([{ input: await sharp(sheet, raw).png().toBuffer() }]).png().toFile(path.join(previewDir, `${c.char}_${c.sheet}_tween.png`));
  console.log(`✓ ${c.char} ${c.sheet} ${N} 格 ${W}×${H}，${(N / c.fps).toFixed(2)} 秒，${(fs.statSync(path.join(assets, out)).size / 1024).toFixed(0)} KB`);
}

if (process.argv[2]) await tween(path.resolve(process.argv[2]), process.argv[3]);
