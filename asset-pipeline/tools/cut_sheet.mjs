// 切圖：讀 processing/<id>/ 的 job.json（沒有就讀 spec.json），把精靈表切格、去背、對齊腳底，輸出 v8_webp 並更新 manifest.json
//   npm run cut -- asset-pipeline/processing/<id>            全部
//   npm run cut -- asset-pipeline/processing/<id> --only idle  只做一張
// 輸出的預覽圖在 processing/<id>/preview/，紅線是腳底基準線。欄位說明見 asset-pipeline/SPEC_FORMAT.md
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { REPO } from './build_characters.mjs';

const FOOT_Y = 362, CENTER_X = 192; // 現有角色站的位置（384×384 的座標）
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const median = (a) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y); return s[s.length >> 1]; };

export function keyFrom(data, w, h) {
  const px = [[], [], [], []], put = (x, y) => { const i = (y * w + x) * 4; for (let c = 0; c < 4; c++) px[c].push(data[i + c]); };
  for (let x = 0; x < w; x += 3) { put(x, 1); put(x, h - 2); } for (let y = 0; y < h; y += 3) { put(1, y); put(w - 2, y); }
  const [r, g, b, a] = px.map(median);
  if (a < 10) return { mode: 'none' };
  if (Math.min(r, g, b) > 232) return { mode: 'white' };
  const lo = Math.min(r, g, b), hi = Math.max(r, g, b);
  if (hi - lo < 70) throw Error(`背景顏色 rgb(${r},${g},${b}) 不是綠幕、洋紅幕、藍幕、白底或透明，無法去背`);
  return { mode: 'chroma', key: [r, g, b] };
}

// 色鍵去背：用「比背景色多出多少」推算透明度，煙霧和光暈會留下半透明；再把混進去的背景色扣掉
// glow：有半透明光暈或煙霧的圖。從背景開始，沿著「顏色慢慢變」的地方找出光暈，再反推原本的顏色和透明度；身體有清楚的邊緣，不會被算進去
function glowArea(data, w, h, key, step) {
  const n = w * h, soft = new Uint8Array(n), q = [], far = (i) => Math.max(...[0, 1, 2].map((c) => Math.abs(data[i * 4 + c] - key[c])));
  for (let i = 0; i < n; i++) if (far(i) < 12) { soft[i] = 1; q.push(i); }
  // 周圍 3×3 顏色差太多就是身體的邊緣，不能進去（只比相鄰兩點會從圓弧最平的地方漏進身體）
  const edge = (i) => { const x = i % w, y = (i / w) | 0; for (let c = 0; c < 3; c++) { let lo = 255, hi = 0; for (let Y = Math.max(0, y - 1); Y <= Math.min(h - 1, y + 1); Y++) for (let X = Math.max(0, x - 1); X <= Math.min(w - 1, x + 1); X++) { const v = data[(Y * w + X) * 4 + c]; if (v < lo) lo = v; if (v > hi) hi = v; } if (hi - lo > step * 1.6) return true; } return false; };
  while (q.length) { const i = q.pop(), x = i % w; for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) { if (j < 0 || j >= n || soft[j]) continue; if (Math.max(...[0, 1, 2].map((c) => Math.abs(data[i * 4 + c] - data[j * 4 + c]))) <= step && !edge(j)) { soft[j] = 1; q.push(j); } } }
  return soft;
}
export function chroma(data, w, h, key, clip = [0.06, 0.94], glow = 0) {
  const src = glow ? Buffer.from(data) : null, soft = glow ? glowArea(data, w, h, key, glow === true ? 14 : glow) : null;
  const top = Math.max(...key), hi = [0, 1, 2].filter((c) => key[c] > top * 0.6), lo = [0, 1, 2].filter((c) => !hi.includes(c));
  const diff = (r) => Math.min(...hi.map((c) => r[c])) - Math.max(...lo.map((c) => r[c])), full = diff(key), n = w * h, alpha = new Float32Array(n);
  for (let i = 0; i < n; i++) { const p = [data[i * 4], data[i * 4 + 1], data[i * 4 + 2]], a = 1 - Math.max(0, diff(p)) / full; alpha[i] = clamp((a - clip[0]) / (clip[1] - clip[0]), 0, 1) * data[i * 4 + 3] / 255; }
  const near = grow(alpha, w, h, 2);
  for (let i = 0; i < n; i++) {
    const a = alpha[i], p = [0, 1, 2].map((c) => data[i * 4 + c]);
    if (a > 0 && a < 1) for (let c = 0; c < 3; c++) p[c] = clamp((p[c] - (1 - a) * key[c]) / a, 0, 255);
    if (a < 0.98 || near[i]) { const m = Math.max(...lo.map((c) => p[c])); for (const c of hi) p[c] = Math.min(p[c], m); } // 只清邊緣的溢色，身體裡本來的顏色不動
    for (let c = 0; c < 3; c++) data[i * 4 + c] = Math.round(p[c]); data[i * 4 + 3] = Math.round(a * 255);
  }
  if (soft) for (let i = 0; i < n; i++) if (soft[i]) { // 光暈：從背景色往這個顏色一直延伸到最鮮豔的地方，就是光暈原本的顏色
    const d = [0, 1, 2].map((c) => { const v = src[i * 4 + c] - key[c]; return (hi.includes(c) ? v > 0 : v < 0 && key[c] < 24) ? 0 : v; }); let t = 1e9; // 幕布本身的雜色（更綠一點、黑一點）不是光，不算
    d.forEach((v, c) => { if (v > 0.5) t = Math.min(t, (255 - key[c]) / v); else if (v < -0.5) t = Math.min(t, key[c] / -v); });
    const a = t > 50 ? 0 : 1 / Math.max(1, t); for (let c = 0; c < 3; c++) data[i * 4 + c] = a ? Math.round(clamp(key[c] + d[c] / a, 0, 255)) : 0;
    { const m = Math.max(...lo.map((c) => data[i * 4 + c])); for (const c of hi) data[i * 4 + c] = Math.min(data[i * 4 + c], m); } // 光暈和煙霧不留幕布的顏色
    data[i * 4 + 3] = Math.round(clamp((a - 0.03) / 0.97, 0, 1) * src[i * 4 + 3]);
  }
  if (soft) { // 身體和光暈交界的細邊：看這一點身體佔幾成，用兩邊的顏色重新混合，才不會留一圈背景色
    const ring = new Uint8Array(n), near2 = (i, r, ok) => { const x = i % w, y = (i / w) | 0; let best = -1, bd = 99; for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const X = x + dx, Y = y + dy, d = dx * dx + dy * dy; if (X < 0 || Y < 0 || X >= w || Y >= h || d >= bd) continue; if (ok(Y * w + X)) { bd = d; best = Y * w + X; } } return best; };
    for (let i = 0; i < n; i++) if (!soft[i] && near2(i, alpha[i] < 0.98 ? 8 : 3, (j) => soft[j]) >= 0) ring[i] = 1;
    for (let i = 0; i < n; i++) if (ring[i]) {
      const G = near2(i, 8, (j) => soft[j]), B = near2(i, 9, (j) => !soft[j] && !ring[j] && alpha[j] >= 0.98); if (G < 0 || B < 0) continue;
      let dot = 0, len = 0; for (let c = 0; c < 3; c++) { const v = src[B * 4 + c] - src[G * 4 + c]; dot += (src[i * 4 + c] - src[G * 4 + c]) * v; len += v * v; }
      const k = len ? clamp(dot / len, 0, 1) : 1, ga = data[G * 4 + 3] / 255 * (1 - k), a = k + ga;
      for (let c = 0; c < 3; c++) data[i * 4 + c] = a ? Math.round((k * src[B * 4 + c] + ga * data[G * 4 + c]) / a) : 0; data[i * 4 + 3] = Math.round(a * 255);
    }
  }
}
function grow(alpha, w, h, r) { // 離透明處 r 格以內
  const out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (alpha[y * w + x] < 0.5) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < w && Y < h) out[Y * w + X] = 1; }
  return out;
}
// 白底：從四邊往內淹，身體裡的白色不會被挖掉
export function white(data, w, h, tol = 20, holes = []) {
  const n = w * h, low = (i) => Math.min(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]), bg = new Uint8Array(n), q = [];
  const seed = (i) => { if (!bg[i] && low(i) >= 255 - tol) { bg[i] = 1; q.push(i); } };
  for (let x = 0; x < w; x++) { seed(x); seed((h - 1) * w + x); } for (let y = 0; y < h; y++) { seed(y * w); seed(y * w + w - 1); }
  for (const [x, y] of holes) seed(Math.round(y * (h - 1)) * w + Math.round(x * (w - 1))); // 圍起來的白洞要另外指定
  while (q.length) { const i = q.pop(), x = i % w; if (x) seed(i - 1); if (x < w - 1) seed(i + 1); if (i >= w) seed(i - w); if (i < n - w) seed(i + w); }
  for (let i = 0; i < n; i++) {
    if (bg[i]) continue;
    const x = i % w, y = (i / w) | 0; let edge = false, dark = 255;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const j = Y * w + X; if (bg[j]) edge = true; else dark = Math.min(dark, low(j)); }
    if (!edge || dark >= 250) continue;
    const a = clamp((255 - low(i)) / (255 - dark), 0, 1); // 邊緣半透明，並扣掉混進去的白
    for (let c = 0; c < 3; c++) data[i * 4 + c] = a > 0.02 ? Math.round(clamp((data[i * 4 + c] - (1 - a) * 255) / a, 0, 255)) : 0;
    data[i * 4 + 3] = Math.round(a * data[i * 4 + 3]);
  }
  for (let i = 0; i < n; i++) if (bg[i]) data[i * 4 + 3] = data[i * 4] = data[i * 4 + 1] = data[i * 4 + 2] = 0;
}
// 去掉零星雜點
function dust(data, w, h, min) {
  const n = w * h, seen = new Uint8Array(n);
  for (let s = 0; s < n; s++) {
    if (seen[s] || data[s * 4 + 3] < 8) continue;
    const q = [s], all = []; seen[s] = 1;
    while (q.length) { const i = q.pop(), x = i % w; all.push(i); for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < n && !seen[j] && data[j * 4 + 3] >= 8) { seen[j] = 1; q.push(j); } }
    if (all.length < min) for (const i of all) data[i * 4 + 3] = 0;
  }
}
export function measure(data, w, h) {
  const need = Math.max(3, Math.round(w * 0.012)), solid = (x, y) => data[(y * w + x) * 4 + 3] > 190;
  let foot = -1, head = -1, l = w, r = -1, any = false;
  for (let y = 0; y < h; y++) { let c = 0; for (let x = 0; x < w; x++) { if (data[(y * w + x) * 4 + 3] > 8) any = true; if (solid(x, y)) { c++; if (x < l) l = x; if (x > r) r = x; } } if (c >= need) { if (head < 0) head = y; foot = y; } }
  if (foot < 0) return { empty: !any, solid: false };
  const xs = []; for (let y = Math.max(head, Math.round(foot - (foot - head) * 0.12)); y <= foot; y++) for (let x = 0; x < w; x++) if (solid(x, y)) xs.push(x);
  let rim = 0; for (let x = 0; x < w; x++) rim += solid(x, 0) + solid(x, h - 1); for (let y = 0; y < h; y++) rim += solid(0, y) + solid(w - 1, y);
  return { empty: false, solid: true, foot, head, left: l, right: r, height: foot - head + 1, footX: median(xs), stance: xs.reduce((a, b) => Math.min(a, b)) / 2 + xs.reduce((a, b) => Math.max(a, b)) / 2, rim: rim / (2 * (w + h)) };
}

async function readFrames(dir, s, note) {
  const frames = [];
  for (const file of [].concat(s.images || s.image)) {
    const p = path.resolve(dir, file);
    if (!p.startsWith(path.resolve(dir) + path.sep)) throw Error(`圖片路徑超出角色資料夾：${file}`);
    if (!fs.existsSync(p)) throw Error(`找不到圖片 ${file}`);
    const { data, info } = await sharp(p).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const [cols, rows] = s.grid || [1, 1], W = info.width, H = info.height, inset = s.inset ?? (cols * rows > 1 ? 2 : 0);
    const bg = s.background && s.background !== 'auto' ? { mode: s.background === 'white' ? 'white' : s.background === 'none' ? 'none' : 'chroma', key: s.key ? s.key.match(/[0-9a-f]{2}/gi).map((x) => parseInt(x, 16)) : keyFrom(data, W, H).key } : keyFrom(data, W, H);
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { // 由左到右、由上到下
      const x0 = Math.round(W * c / cols) + inset, x1 = Math.round(W * (c + 1) / cols) - inset, y0 = Math.round(H * r / rows) + inset, y1 = Math.round(H * (r + 1) / rows) - inset, w = x1 - x0, h = y1 - y0, d = Buffer.alloc(w * h * 4), k = frames.length;
      for (let y = 0; y < h; y++) data.copy(d, y * w * 4, ((y + y0) * W + x0) * 4, ((y + y0) * W + x1) * 4);
      if (bg.mode === 'chroma') chroma(d, w, h, bg.key, s.clip, s.glowOnly && !s.glowOnly.includes(k) ? 0 : s.glow); else if (bg.mode === 'white') white(d, w, h, s.tolerance, (s.holes || []).filter((q) => q[0] === k).map((q) => q.slice(1)));
      for (const [q, x, y, X, Y] of s.erase || []) if (q === k) for (let v = Math.round(y * h); v < Y * h; v++) for (let u = Math.round(x * w); u < X * w; u++) d[(v * w + u) * 4 + 3] = 0; // 隔壁格光暈漏過來的地方
      for (const [q, part] of s.fadeLeft || []) if (q === k) for (let v = 0; v < h; v++) for (let u = 0; u < part * w; u++) { const t = u / (part * w); d[(v * w + u) * 4 + 3] *= t * t * (3 - 2 * t); } // 光束頂到左邊格線：慢慢變淡，不留一刀切邊
      for (const [q, ...m] of s.feather || []) if (q === k) for (let v = 0; v < h; v++) for (let u = 0; u < w; u++) { let e = 1; [u / w, v / h, 1 - (u + 1) / w, 1 - (v + 1) / h].forEach((x, z) => { if (m[z] && x < m[z]) { const t = x / m[z]; e *= t * t * (3 - 2 * t); } }); d[(v * w + u) * 4 + 3] *= e; } // 光芒頂到格線：[第幾格, 左, 上, 右, 下] 各留多寬慢慢變淡
      if (s.despill && bg.key) { const g = [0, 1, 2].filter((c) => bg.key[c] > Math.max(...bg.key) * 0.6), o = [0, 1, 2].filter((c) => !g.includes(c)); for (let i = 0; i < w * h; i++) { const m = Math.max(...o.map((c) => d[i * 4 + c])); for (const c of g) d[i * 4 + c] = Math.min(d[i * 4 + c], m); } } // 整張圖都不留幕布的顏色，角色身上沒有這個顏色才能用
      // warm：綠幕上的金色、橘色半透明火光會混成黃綠色。用「這種亮度的火光本來該有多綠」反推混了多少背景
      if (s.warm && bg.key) for (let i = 0; i < w * h; i++) { const j = i * 4, r = d[j], g = d[j + 1], b = d[j + 2]; if (!d[j + 3] || r < 40 || r < b) continue; const q = 0.7 + 0.29 * b / r, over = g - q * r; if (over <= 1) continue; const a = clamp(1 - over / 255 * 1.5, 0.05, 1); d[j + 1] = Math.round(q * r); d[j + 3] = Math.round(d[j + 3] * a); }
      dust(d, w, h, s.dust ?? Math.round(w * h * 0.00012));
      frames.push({ d, w, h, ...measure(d, w, h) });
    }
  }
  let list = s.order ? s.order.map((i) => { if (!frames[i]) throw Error(`${s.name}：order 裡的第 ${i} 格不存在`); return { ...frames[i] }; }) : s.frames ? frames.slice(0, s.frames) : frames;
  list.forEach((f, i) => {
    if (!f.solid && !(s.emptyFinalFrame && i === list.length - 1) && (s.type || 'body') === 'body') throw Error(`${s.name} 第 ${i + 1} 格是空的。最後一格本來就要消失的話，請設 emptyFinalFrame: true`);
    if (f.rim > 0.03) note(`${s.name} 第 ${i + 1} 格的圖碰到格線，可能被切到`);
  });
  if (s.mirror) list = await Promise.all(list.map(async (f) => { const d = await sharp(f.d, { raw: { width: f.w, height: f.h, channels: 4 } }).flop().raw().toBuffer(); return { ...f, d, ...measure(d, f.w, f.h) }; }));
  return list;
}

// 深色角色在暗場景看不清楚時，在身體邊緣後面墊一圈淡光：{ color, size: 光的寬度, alpha: 最亮多亮, skip: [不加的格] }
export async function outline(d, w, h, o) {
  const p = Math.ceil(o.size * 3), W = w + p * 2, H = h + p * 2, rgb = o.color.match(/[0-9a-f]{2}/gi).map((x) => parseInt(x, 16)), out = Buffer.alloc(W * H * 4), body = Buffer.alloc(W * H);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, q = (y + p) * W + x + p; d.copy(out, q * 4, i, i + 4); body[q] = Math.max(0, Math.min(255, (d[i + 3] - 150) * 2.5)); }
  const soft = await sharp(body, { raw: { width: W, height: H, channels: 1 } }).blur(o.size).toColourspace('b-w').raw().toBuffer();
  for (let q = 0; q < W * H; q++) {
    const a = out[q * 4 + 3], add = Math.min(255, soft[q] * 2.2) * o.alpha * (1 - a / 255); if (add < 1) continue;
    for (let k = 0; k < 3; k++) out[q * 4 + k] = Math.round((out[q * 4 + k] * a + rgb[k] * add) / (a + add));
    out[q * 4 + 3] = Math.round(a + add);
  }
  return { d: out, w: W, h: H, pad: p };
}

export async function cut(dir, { only, assets = path.join(REPO, 'battle_assets') } = {}) {
  const file = ['job.json', 'spec.json'].map((f) => path.join(dir, f)).find((f) => fs.existsSync(f));
  if (!file) throw Error('找不到 job.json 或 spec.json');
  const spec = JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '')), warn = [], note = (t) => { warn.push(t); console.log('  ⚠ ' + t); };
  const manifestPath = path.join(assets, 'v8_webp/manifest.json'), manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')), locked = new Set(JSON.parse(fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'baseline/locked_characters.json'), 'utf8')).sheets);
  fs.mkdirSync(path.join(dir, 'preview'), { recursive: true });
  for (const form of spec.forms) {
    if (!/^[a-z][a-z0-9]*$/.test(form.id)) throw Error(`角色代號「${form.id}」只能用小寫英文和數字`);
    if (locked.has(form.id)) throw Error(`「${form.id}」是現有角色，不能覆蓋`);
    const names = new Set(form.sheets.map((s) => s.name)); if (names.size !== form.sheets.length) throw Error(`${form.id} 有重複的動作名稱`);
    const idle = form.sheets.find((s) => s.name === 'idle' && !s.alias); if (!idle) throw Error(`${form.id} 沒有 idle（待機）圖`);
    const ref = await readFrames(dir, idle, () => {}), stand = ref.filter((f) => f.solid), base = median(stand.map((f) => f.height / f.w));
    if (!(base > 0)) throw Error(`${form.id} 的待機圖量不到身高`);
    const unit = (form.height || 255) / base; // 待機身高對到 form.height，其他動作用同一個比例
    const homeX = median(stand.map((f) => f.stance / f.w - 0.5)) * unit, [L, T, R, B] = form.bounds || (spec.bigCanvas ? [-36, -100, 496, 396] : [0, 0, 384, 384]);
    const out = manifest[form.id] ||= {};
    for (const s of form.sheets) {
      if (!/^[a-z][a-z0-9_]*$/.test(s.name)) throw Error(`動作名稱「${s.name}」只能用小寫英文、數字和底線`);
      if (only && s.name !== only) continue;
      if (s.alias) { if (!out[s.alias]) throw Error(`${s.name} 要共用的 ${s.alias} 還沒切，請把 ${s.alias} 排在前面`); out[s.name] = { ...out[s.alias], ...(s.extra || {}), ...(s.dur ? { dur: s.dur } : {}) }; continue; }
      const type = s.type || 'body', list = await readFrames(dir, s, note), air = new Set(s.air || []);
      const ground = median(list.filter((f, i) => f.solid && !air.has(i)).map((f) => f.foot / f.w)), done = [];
      for (const [i, f] of list.entries()) {
        const z = unit * (s.scale || 1) * (s.zoom?.[i] || 1) / f.w, w = Math.max(1, Math.round(f.w * z)), h = Math.max(1, Math.round(f.h * z));
        const d = await sharp(f.d, { raw: { width: f.w, height: f.h, channels: 4 } }).resize(w, h, { fit: 'fill', kernel: 'lanczos3' }).raw().toBuffer();
        let x, y;
        if (type === 'body') {
          // 腳底對齊基準線；騰空的格子（air）保留跟地面的相對高度。左右預設跟格子中心，不用外框置中
          y = FOOT_Y - Math.round((air.has(i) || !f.solid ? ground : f.foot / f.w) * f.w * z);
          x = Math.round((form.centerX || CENTER_X) - w / 2 - homeX + (s.anchorX === 'feet' && f.solid ? w / 2 + homeX - f.footX * z : 0));
        } else { const [cx, cy] = s.place || (type === 'shot' ? [form.facing === 'left' ? 40 : 300, 236] : [CENTER_X, 220]); x = Math.round(cx - w / 2); y = Math.round(cy - h / 2); }
        x += (s.offset?.[i]?.[0] || 0); y += (s.offset?.[i]?.[1] || 0);
        const rim = type === 'body' && (s.outline || form.outline);
        if (rim && !s.outline?.skip?.includes(i)) { const g = await outline(d, w, h, rim); done.push({ d: g.d, w: g.w, h: g.h, x: x - g.pad, y: y - g.pad }); } else done.push({ d, w, h, x, y });
      }
      let l = Infinity, t = Infinity, r = -Infinity, b = -Infinity, lost = 0;
      for (const f of done) for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) if (f.d[(y * f.w + x) * 4 + 3] > 6) {
        const X = f.x + x, Y = f.y + y; if (X < L || Y < T || X >= R || Y >= B) { if (f.d[(y * f.w + x) * 4 + 3] > 128) lost++; continue; }
        l = Math.min(l, X); t = Math.min(t, Y); r = Math.max(r, X); b = Math.max(b, Y);
      }
      if (r < l) throw Error(`${s.name} 去背後什麼都不剩`);
      if (lost > 40) note(`${s.name} 有 ${lost} 個像素超出畫布被裁掉，一定要修：玩家在 spec 最外層和角色檔都加 bigCanvas: true，BOSS 加 bounds 和 canvas，飛行物調小 scale 或改 place`);
      const fw = r - l + 1, fh = b - t + 1, n = done.length, cols = Math.min(6, n), rows = Math.ceil(n / cols), sheet = Buffer.alloc(cols * fw * rows * fh * 4);
      done.forEach((f, i) => { const ox = (i % cols) * fw, oy = Math.floor(i / cols) * fh; for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) { const X = f.x + x - l, Y = f.y + y - t; if (X < 0 || Y < 0 || X >= fw || Y >= fh) continue; f.d.copy(sheet, ((oy + Y) * cols * fw + ox + X) * 4, (y * f.w + x) * 4, (y * f.w + x) * 4 + 4); } });
      const raw = { raw: { width: cols * fw, height: rows * fh, channels: 4 } }, name = `${form.id}_${s.name}.webp`;
      await sharp(sheet, raw).webp({ quality: s.quality || 86, alphaQuality: 92, effort: 5 }).toFile(path.join(assets, 'v8_webp', name));
      const line = type === 'body' ? Array.from({ length: rows }, (_, i) => `<rect x="0" y="${i * fh + FOOT_Y - t}" width="100%" height="1" fill="red"/>`).join('') : '', gridX = Array.from({ length: cols }, (_, i) => `<rect x="${i * fw}" y="0" width="1" height="100%" fill="#fff" opacity=".5"/>`).join('');
      await sharp({ create: { width: cols * fw, height: rows * fh, channels: 4, background: '#56606e' } }).composite([{ input: await sharp(sheet, raw).png().toBuffer() }, { input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${cols * fw}" height="${rows * fh}">${line}${gridX}</svg>`) }]).png().toFile(path.join(dir, 'preview', `${form.id}_${s.name}.png`));
      const dur = s.dur || Array(n).fill(Math.round(1000 / (s.fps || 12)));
      if (dur.length !== n) throw Error(`${s.name} 有 ${n} 格，但 dur 寫了 ${dur.length} 個時間`);
      if (dur.some((v) => !(v > 0))) throw Error(`${s.name} 的 dur 每一格都要大於 0`);
      out[s.name] = { file: `v8_webp/${name}`, frames: n, cols, rows, fw, fh, ox: l, oy: t, cell: 384, fps: 18, dur, ...(type === 'body' ? { mix: 0.035 } : {}), ...(s.cut ? { cut: s.cut } : {}), ...(type === 'shot' ? { at: [Math.round(l + fw / 2), Math.round(t + fh / 2)] } : {}), ...(type === 'boom' ? { front: 0.35 } : {}), ...(lost > 40 ? { clipped: lost } : {}), ...(s.extra || {}) };
      console.log(`  ✓ ${form.id}/${s.name}：${n} 格 ${fw}×${fh}，${(fs.statSync(path.join(assets, 'v8_webp', name)).size / 1024).toFixed(0)} KB`);
    }
  }
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 1) + (fs.readFileSync(manifestPath, 'utf8').endsWith('\n') ? '\n' : ''));
  return { spec, warn };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const dir = process.argv[2], o = process.argv.indexOf('--only');
  if (!dir) { console.error('用法：npm run cut -- asset-pipeline/processing/<id>'); process.exit(1); }
  try { const r = await cut(path.resolve(dir), { only: o > 0 ? process.argv[o + 1] : undefined }); console.log(`✓ 切圖完成，${r.warn.length} 個提醒`); } catch (e) { console.error('✗ ' + e.message); process.exit(1); }
}
