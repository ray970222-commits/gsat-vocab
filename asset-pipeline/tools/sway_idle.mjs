// 用一張待機圖做出連續飄動的待機動畫（不重畫角色，只讓頭髮、手、裙襬、煙沿著骨架慢慢擺）
// 用法：node asset-pipeline/tools/sway_idle.mjs <設定檔.json> [預覽輸出資料夾]
// 現有角色的設定檔放在 asset-pipeline/sway/，新角色放在 processing/<id>/sway_<型態>.json：
//   source 原圖（相對於設定檔；檔案不存在就從剛切好的待機圖取第 frame 格，預設 0，並把 origin 寫回設定檔）、frames 做幾格、cols 一列幾格、fps 播放速度、pad 四周多留的空間 [左, 上, 右]
//   bones  [{ path: 根部到尖端的點, amp: 尖端擺幾像素, reach: 影響半徑, lag: 尖端慢多少, phase, twice: 第二層小擺動 }]
//   breath { top, bottom, lift }：bottom 以下不動，top 以上跟著呼吸上下 lift 像素
//   hem    { from, to, amp }：裙襬從 from 到 to 左右擺
//   sheet  輸出的動作名稱（預設 idle）
//   back   { source, glow, min, max, times }：身體後面不動的一層（護罩），和原圖一樣大；glow 是發亮的樣子，一輪亮 times 次，亮度在 min～max 之間
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { REPO } from './build_characters.mjs';

const TAU = Math.PI * 2, smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

function nearest(path, x, y) { // 最近的骨架位置：s 是從根部算起的比例，(nx, ny) 是那一段的垂直方向
  const seg = path.slice(1).map((p, i) => Math.hypot(p[0] - path[i][0], p[1] - path[i][1])), total = seg.reduce((a, b) => a + b, 0);
  let best = null, run = 0;
  seg.forEach((len, i) => {
    const [ax, ay] = path[i], ux = (path[i + 1][0] - ax) / len, uy = (path[i + 1][1] - ay) / len, t = Math.min(len, Math.max(0, (x - ax) * ux + (y - ay) * uy)), d = Math.hypot(x - ax - ux * t, y - ay - uy * t);
    if (!best || d < best.d) best = { d, s: (run + t) / total };
    run += len;
  });
  return best;
}

export async function sway(file, previewDir) {
  const c = JSON.parse(fs.readFileSync(file, 'utf8')), [pl, pt, pr] = c.pad || [10, 10, 10], N = c.frames, cols = c.cols, rows = Math.ceil(N / cols);
  const srcFile = path.resolve(path.dirname(file), c.source);
  if (!fs.existsSync(srcFile)) {
    const a = path.join(REPO, 'battle_assets'), m = JSON.parse(fs.readFileSync(path.join(a, 'v8_webp/manifest.json'), 'utf8'))[c.char].idle, k = c.frame || 0;
    if (m.sway) throw Error('待機圖已經做過飄動，請先用 npm run cut 重切 idle');
    await sharp(fs.readFileSync(path.join(a, m.file))).extract({ left: (k % m.cols) * m.fw, top: Math.floor(k / m.cols) * m.fh, width: m.fw, height: m.fh }).png().toFile(srcFile);
    c.origin = [m.ox, m.oy]; fs.writeFileSync(file, JSON.stringify(c, null, 2) + '\n');
  }
  const { data, info } = await sharp(srcFile).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const w = info.width, h = info.height, W = w + pl + pr, H = h + pt, src = new Float32Array(w * h * 4);
  for (let i = 0; i < w * h; i++) { const a = data[i * 4 + 3]; for (let k = 0; k < 3; k++) src[i * 4 + k] = data[i * 4 + k] * a / 255; src[i * 4 + 3] = a; } // 預乘透明度，邊緣才不會出現髒色
  const layer = async (f) => { const d = await sharp(path.resolve(path.dirname(file), f)).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); if (d.info.width !== w || d.info.height !== h) throw Error(f + ' 要和原圖一樣大'); return d.data; };
  const back = c.back && { ...c.back, lo: await layer(c.back.source), hi: await layer(c.back.glow) };
  // 骨架方向用整條的方向算一次，避免轉折處撕開
  const bones = c.bones.map((b) => { const [a, z] = [b.path[0], b.path.at(-1)], l = Math.hypot(z[0] - a[0], z[1] - a[1]); return { ...b, nx: -(z[1] - a[1]) / l, ny: (z[0] - a[0]) / l }; });
  const pre = new Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const X = x - pl, Y = y - pt;
    pre[y * W + x] = { near: bones.map((b) => { const n = nearest(b.path, X, Y); return [n.s, Math.exp(-((n.d / b.reach) ** 2)) * n.s ** 1.5]; }), up: c.breath ? 1 - smooth(c.breath.top, c.breath.bottom, Y) : 0, hem: c.hem ? smooth(c.hem.from, c.hem.to, Y) : 0, still: smooth(h, h - 14, Y) || 0 };
  }
  const at = (x, y, k) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : src[(y * w + x) * 4 + k]);
  const cubic = (p0, p1, p2, p3, t) => p1 + 0.5 * t * (p2 - p0 + t * (2 * p0 - 5 * p1 + 4 * p2 - p3 + t * (3 * (p1 - p2) + p3 - p0)));
  const sheet = Buffer.alloc(cols * W * rows * H * 4);
  for (let f = 0; f < N; f++) {
    const t = TAU * f / N, bx = (f % cols) * W, by = Math.floor(f / cols) * H;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const q = pre[y * W + x]; let dx = q.hem * (c.hem?.amp || 0) * Math.sin(t - 0.9), dy = -q.up * (c.breath?.lift || 0) * Math.sin(t);
      bones.forEach((b, i) => { const [s, g] = q.near[i]; if (g < 1e-3) return; const v = g * b.amp * (Math.sin(t + (b.phase || 0) - (b.lag || 0) * s) + (b.twice || 0) * Math.sin(2 * t - (b.lag || 0) * 1.6 * s)); dx += v * b.nx; dy += v * b.ny; });
      if (y - pt > h - 14) dy *= (h - (y - pt)) / 14; // 最底下不上下動，腳底基準線才不會變
      const X = x - pl - dx, Y = y - pt - dy, x0 = Math.floor(X), y0 = Math.floor(Y), tx = X - x0, ty = Y - y0;
      if (x0 < -2 || y0 < -2 || x0 > w + 1 || y0 > h + 1) continue;
      const v = [0, 1, 2, 3].map((k) => { const r = [-1, 0, 1, 2].map((j) => cubic(at(x0 - 1, y0 + j, k), at(x0, y0 + j, k), at(x0 + 1, y0 + j, k), at(x0 + 2, y0 + j, k), tx)); return cubic(...r, ty); });
      const a = Math.min(255, Math.max(0, v[3])); if (a < 1) continue;
      const o = ((by + y) * cols * W + bx + x) * 4; for (let k = 0; k < 3; k++) sheet[o + k] = Math.min(255, Math.max(0, Math.round(v[k] * 255 / a))); sheet[o + 3] = Math.round(a);
    }
  }
  if (back) for (let f = 0; f < N; f++) { // 護罩墊在身體後面
    const g = back.min + (back.max - back.min) * (1 - Math.cos(TAU * (back.times || 1) * f / N)) / 2, bx = (f % cols) * W, by = Math.floor(f / cols) * H;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4, o = ((by + y + pt) * cols * W + bx + x + pl) * 4, al = back.lo[i + 3] * (1 - g), ah = back.hi[i + 3] * g, A = al + ah; if (A < 1) continue;
      const a = sheet[o + 3], rest = A * (1 - a / 255), sum = a + rest;
      for (let k = 0; k < 3; k++) sheet[o + k] = Math.round((sheet[o + k] * a + (back.lo[i + k] * al + back.hi[i + k] * ah) / A * rest) / sum);
      sheet[o + 3] = Math.round(sum);
    }
  }
  const name = c.sheet || 'idle', raw = { raw: { width: cols * W, height: rows * H, channels: 4 } }, assets = path.join(REPO, 'battle_assets'), out = `v8_webp/${c.char}_${name}.webp`;
  await sharp(sheet, raw).webp({ quality: c.quality || 90, alphaQuality: c.alphaQuality || 95, effort: 6 }).toFile(path.join(assets, out));
  const mp = path.join(assets, 'v8_webp/manifest.json'), text = fs.readFileSync(mp, 'utf8'), m = JSON.parse(text), entry = { file: out, frames: N, cols, rows, fw: W, fh: H, ox: c.origin[0] - pl, oy: c.origin[1] - pt, cell: 384, fps: c.fps, cyc: 1, sway: 1, ...(c.extra || {}) };
  for (const s of c.sheets || [name]) m[c.char][s] = { ...entry };
  fs.writeFileSync(mp, JSON.stringify(m, null, 1) + (text.endsWith('\n') ? '\n' : ''));
  if (previewDir) await sharp({ create: { width: cols * W, height: rows * H, channels: 4, background: '#7a8696' } }).composite([{ input: await sharp(sheet, raw).png().toBuffer() }]).png().toFile(path.join(previewDir, `${c.char}${c.sheet ? `_${name}` : ''}_sway.png`));
  console.log(`✓ ${c.char} ${name === 'idle' ? '待機' : name} ${N} 格 ${W}×${H}，一輪 ${(N / c.fps).toFixed(2)} 秒，${(fs.statSync(path.join(assets, out)).size / 1024).toFixed(0)} KB`);
}

if (process.argv[2]) await sway(path.resolve(process.argv[2]), process.argv[3]);
