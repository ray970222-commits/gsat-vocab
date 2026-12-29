// 更新 sw.js 的檔案指紋（MD5 前 10 碼）。單字站和日文站都用這支
//   npm run hash                 更新這個網站和旁邊的 japanese-learning
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { REPO } from './build_characters.mjs';

export const JAPANESE = process.env.JAPANESE_REPO || path.resolve(REPO, '../japanese-learning');
// 不需要讓手機下載的檔案
const SKIP = /^(\.|sw\.js$|package(-lock)?\.json$|node_modules\/|asset-pipeline\/|battle_assets\/(HANDOFF_NEXT_AI\.md$|v6_sheets\/|characters\/))/;
const walk = (root, dir = '') => fs.readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap((e) => { const p = dir ? `${dir}/${e.name}` : e.name; return SKIP.test(p) || SKIP.test(p + '/') ? [] : e.isDirectory() ? walk(root, p) : [p]; });

export function expected(repo, scope = '') { // scope：日文站只記 battle_assets
  const text = fs.readFileSync(path.join(repo, 'sw.js'), 'utf8'), m = text.match(/const H=(\{.*?\});/);
  if (!m) throw Error(`${repo} 的 sw.js 裡找不到指紋清單`);
  const old = JSON.parse(m[1]), files = walk(repo).filter((p) => p.startsWith(scope)), set = new Set(files), seen = new Set(Object.keys(old));
  const order = [...Object.keys(old).filter((p) => set.has(p)), ...files.filter((p) => !seen.has(p)).sort()]; // 原本的順序不動，新的排最後
  const now = Object.fromEntries(order.map((p) => [p, crypto.createHash('md5').update(fs.readFileSync(path.join(repo, p))).digest('hex').slice(0, 10)]));
  const changed = [...new Set([...Object.keys(old), ...order])].filter((p) => old[p] !== now[p]);
  return { changed, count: order.length, text: text.slice(0, m.index) + `const H=${JSON.stringify(now)};` + text.slice(m.index + m[0].length) };
}
export const sites = () => [[REPO, '', '單字站'], ...(fs.existsSync(path.join(JAPANESE, 'sw.js')) ? [[JAPANESE, 'battle_assets/', '日文站']] : [])];

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  for (const [repo, scope, name] of sites()) {
    const r = expected(repo, scope);
    if (r.changed.length) fs.writeFileSync(path.join(repo, 'sw.js'), r.text);
    console.log(`✓ ${name}：${r.count} 個檔案，更新 ${r.changed.length} 個指紋${r.changed.length && r.changed.length <= 40 ? '\n    ' + r.changed.join('\n    ') : ''}`);
  }
}
