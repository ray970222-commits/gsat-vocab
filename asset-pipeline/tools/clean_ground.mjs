// 清掉沒去乾淨的地面影子、被切斷的煙塵和身體縫隙裡的白塊
// 由 pose_tween.mjs 在讀姿勢圖時呼叫；原圖不改，設定寫在 poses/*.json 的 clean：
//   clean: { cool: 身體偏紫白時設 true（超夢）, poses: { 姿勢: { y: 從第幾列開始找（384 格座標）, flecks: true＝連散開的小碎屑一起清, all: true＝灰白的全清（身上沒有白色的角色）, keep: [[x, y, 寬, 高], ...] 爪子等不能刪的地方,
//          flood: 亮度＝從外面往裡清，碰到角色的深色輪廓才停（超夢）, violet: 亮度＝只清淡紫色影子（謎擬Q）, halo: true＝削掉輪廓外的白邊, holes: [[x, y], ...] 要挖空的白塊, erase: [[x, y, 寬, 高], ...], patch: [{ poly: [[x, y], ...], rgb }] 補小缺口 } } }
// 不重排、只清幾格時直接執行：node asset-pipeline/tools/clean_ground.mjs asset-pipeline/poses/finalboss_ko.json
//   設定：{ char, sheet, source: 原圖備份（不存在就先存一份）, quality, frames: { 第幾格: 規則 } }
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const OFF = 64;

export function cleanGround(d, S, rule, cool) {
  const N = S * S, pale = new Uint8Array(N), kill = new Uint8Array(N), y0 = (rule.y ?? 999) + OFF;
  const px = (i) => [d[i * 4], d[i * 4 + 1], d[i * 4 + 2]], opaque = (i) => d[i * 4 + 3] > 20;
  const isPale = (i, floor, warm = -5) => { const [r, g, b] = px(i), lo = Math.min(r, g, b), hi = Math.max(r, g, b); return lo > floor && hi - lo < 62 && (cool ? b - g <= 3 && r - g <= 10 : r - b >= warm); };
  if (!rule.violet) for (let i = y0 * S; i < N; i++) if (i >= 0 && opaque(i) && isPale(i, rule.all ? 105 : cool ? 158 : 135)) pale[i] = 1;
  const keep = new Uint8Array(N); for (const [x, y, w, h] of rule.keep || []) for (let j = y; j < y + h; j++) for (let k = x; k < x + w; k++) keep[(j + OFF) * S + k + OFF] = 1;
  const around = (i) => [i - 1, i + 1, i - S, i + S];
  // 先縮一圈再分塊：爪子這種細小的白色會和地面斷開，不會一起被刪
  const core = new Uint8Array(N); for (let i = S; i < N - S; i++) if (pale[i] && (rule.all || around(i).every((q) => pale[q] || !opaque(q)))) core[i] = 1;
  const flood = (start, ok, seen) => { const st = [start], out = []; seen[start] = 1; while (st.length) { const p = st.pop(); out.push(p); for (const q of around(p)) if (q > 0 && q < N && !seen[q] && ok(q)) { seen[q] = 1; st.push(q); } } return out; };
  const s1 = new Uint8Array(N); for (let i = 0; i < N; i++) if (core[i] && !s1[i]) { const c = flood(i, (q) => core[q], s1); if (c.length >= (rule.all ? 1 : rule.min ?? 14)) for (const p of c) kill[p] = 1; }
  for (let k = 0; k < 2; k++) { const add = []; for (let i = S; i < N - S; i++) if (pale[i] && !kill[i] && around(i).some((q) => kill[q])) add.push(i); for (const i of add) kill[i] = 1; }
  if (rule.flood) { // 單看一點分不出影子和身體，看附近 5×5 的平均色調：身體偏紫（藍比綠多），影子不偏
    const lite = (q) => opaque(q) && Math.min(...px(q)) > 150, ok = (q) => {
      if (q < y0 * S || kill[q] || !opaque(q)) return false; const [r, g, b] = px(q); if (Math.min(r, g, b) <= rule.flood || Math.max(r, g, b) - Math.min(r, g, b) >= 40) return false;
      let sum = 0, n = 0; for (let j = -2; j <= 2; j++) for (let k = -2; k <= 2; k++) { const z = q + j * S + k; if (lite(z)) { sum += d[z * 4 + 2] - d[z * 4 + 1]; n++; } } return !n || sum / n < (rule.tint ?? 4.5);
    }, s5 = new Uint8Array(N);
    for (let i = y0 * S; i < N - S; i++) if (!s5[i] && ok(i) && around(i).some((q) => !opaque(q) || kill[q])) for (const p of flood(i, ok, s5)) kill[p] = 1;
  }
  if (rule.violet) { // 只清淡紫色的影子，米色的身體和煙塵都不動（謎擬Q）
    const ok = (q) => { if (q < y0 * S || !opaque(q)) return false; const [r, g, b] = px(q); return Math.min(r, g, b) > rule.violet && b >= r - 6 && b - g < 45; }, s6 = new Uint8Array(N);
    for (let i = y0 * S; i < N; i++) if (!s6[i] && ok(i)) { const c = flood(i, ok, s6); if (c.length > 5) for (const p of c) kill[p] = 1; }
  }
  if (rule.flecks) { // 跟身體沒連在一起的碎屑：整塊幾乎都是灰白才清
    const s2 = new Uint8Array(N); for (let i = y0 * S; i < N; i++) if (opaque(i) && !kill[i] && !s2[i]) { const c = flood(i, (q) => opaque(q) && !kill[q], s2); if (c.length < 260 && c.filter((p) => { const [r, g, b] = px(p); return Math.max(r, g, b) - Math.min(r, g, b) < 75; }).length > c.length * 0.7) for (const p of c) kill[p] = 1; }
  }
  for (const [x, y] of rule.holes || []) { const s3 = new Uint8Array(N); let i = 0, near = 99; for (let j = -4; j <= 4; j++) for (let k = -4; k <= 4; k++) { const z = (y + OFF + j) * S + x + OFF + k; if (Math.hypot(j, k) < near && opaque(z) && isPale(z, 215, -12)) { near = Math.hypot(j, k); i = z; } } if (!i) throw Error(`找不到白塊 ${x},${y}`); for (const p of flood(i, (q) => opaque(q) && isPale(q, 205, -20), s3)) kill[p] = 1; }
  for (const [x, y, w, h] of rule.erase || []) for (let j = y; j < y + h; j++) for (let k = x; k < x + w; k++) kill[(j + OFF) * S + k + OFF] = 1;
  if (rule.halo) for (let k = 0; k < 3; k++) { // 輪廓線外面那圈白邊：附近有深色輪廓才削，沒有輪廓的地方不動
    const add = [], light = (q) => { const c = px(q); return Math.min(...c) > 148 && Math.max(...c) - Math.min(...c) < 40; }, inkNear = (i) => { for (let j = -3; j <= 3; j++) for (let k2 = -3; k2 <= 3; k2++) { const z = i + j * S + k2; if (opaque(z) && !kill[z] && Math.min(...px(z)) < 125) return true; } return false; };
    for (let i = Math.max(S * 4, y0 * S); i < N - S * 4; i++) if (opaque(i) && !kill[i] && around(i).some((q) => !opaque(q) || kill[q]) && light(i) && inkNear(i)) add.push(i);
    for (const i of add) kill[i] = 1;
  }
  for (let i = 0; i < N; i++) if (keep[i]) kill[i] = 0;
  for (let k = 0, more = true; more && k < 12; k++) { // 保護範圍裡，從外面往爪子的輪廓清掉偏黃的地面
    const add = []; for (let i = S; i < N - S; i++) if (keep[i] && !kill[i] && opaque(i)) { const [r, g, b] = px(i); if (Math.min(r, g, b) > 150 && r - b >= (rule.keepWarm ?? 9) && around(i).some((q) => kill[q])) add.push(i); }
    for (const i of add) kill[i] = 1; more = add.length > 0;
  }
  // 交界的一圈混到了地面的顏色：越亮越灰的越透明，只留下角色的深色輪廓
  let edge = kill;
  for (let ring = 0; ring < 2; ring++) {
    const next = Uint8Array.from(edge);
    for (let i = S; i < N - S; i++) if (opaque(i) && !edge[i] && around(i).some((q) => edge[q]) && !keep[i]) {
      const [r, g, b] = px(i), lo = Math.min(r, g, b), hi = Math.max(r, g, b); next[i] = 1;
      const gray = Math.max(0, 1 - (hi - lo) / (cool ? 40 : 70)), t = Math.min(1, Math.max(0, (lo - 95) / 80)) * gray * (cool && b - g > 5 ? 0 : 1) * (ring ? 0.6 : 1);
      if (t > 0.02) d[i * 4 + 3] = Math.round(d[i * 4 + 3] * (1 - t));
    }
    edge = next;
  }
  let n = 0; for (let i = 0; i < N; i++) if (kill[i]) { if (d[i * 4 + 3]) n++; d.fill(0, i * 4, i * 4 + 4); }
  // 清完之後浮在旁邊的零星小點
  const s4 = new Uint8Array(N); for (let i = Math.max(0, y0 * S); i < N; i++) if (opaque(i) && !s4[i]) { const c = flood(i, opaque, s4); if (c.length < 9) for (const p of c) d.fill(0, p * 4, p * 4 + 4); }
  // 煙塵疊在身上，清掉後留下的小缺口：用旁邊的顏色補一塊
  for (const { poly, rgb } of rule.patch || []) for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    let inside = false; for (let a = 0, b = poly.length - 1; a < poly.length; b = a++) { const [xa, ya] = poly[a], [xb, yb] = poly[b], Y = y - OFF + 0.5, X = x - OFF + 0.5; if (ya > Y !== yb > Y && X < (xb - xa) * (Y - ya) / (yb - ya) + xa) inside = !inside; }
    if (inside) { const i = (y * S + x) * 4; d[i] = rgb[0]; d[i + 1] = rgb[1]; d[i + 2] = rgb[2]; d[i + 3] = 255; }
  }
  return n;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [{ default: sharp }, { REPO }] = await Promise.all([import('sharp'), import('./build_characters.mjs')]);
  const file = path.resolve(process.argv[2]), c = JSON.parse(fs.readFileSync(file, 'utf8')), assets = path.join(REPO, 'battle_assets'), S = 512;
  const m = JSON.parse(fs.readFileSync(path.join(assets, 'v8_webp/manifest.json'), 'utf8'))[c.char][c.sheet], out = path.join(assets, m.file), src = path.resolve(path.dirname(file), c.source);
  if (!fs.existsSync(src)) fs.copyFileSync(out, src);
  const { data, info } = await sharp(fs.readFileSync(src)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (const [k, rule] of Object.entries(c.frames)) {
    const x0 = (k % m.cols) * m.fw, y0 = Math.floor(k / m.cols) * m.fh, d = Buffer.alloc(S * S * 4), ox = m.ox + OFF, oy = m.oy + OFF;
    for (let y = 0; y < m.fh; y++) data.copy(d, ((y + oy) * S + ox) * 4, ((y + y0) * info.width + x0) * 4, ((y + y0) * info.width + x0 + m.fw) * 4);
    const n = cleanGround(d, S, rule, c.cool);
    for (let y = 0; y < m.fh; y++) d.copy(data, ((y + y0) * info.width + x0) * 4, ((y + oy) * S + ox) * 4, ((y + oy) * S + ox + m.fw) * 4);
    console.log(`✓ ${c.char} ${c.sheet} 第 ${k} 格：清掉 ${n} 點`);
  }
  await sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } }).webp({ quality: c.quality || 92, alphaQuality: 100, effort: 6 }).toFile(out);
}