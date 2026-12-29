// 把 battle_assets 同步到日文站（只複製手機會用到的檔案；角色原始檔、舊 PNG、舊文件不複製）
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { REPO } from './build_characters.mjs';
import { JAPANESE } from './update_sw.mjs';

const SKIP = /^(v6_sheets|characters|HANDOFF_NEXT_AI\.md)(\/|$)/;
const walk = (root, dir = '') => !fs.existsSync(path.join(root, dir)) ? [] : fs.readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap((e) => { const p = dir ? `${dir}/${e.name}` : e.name; return SKIP.test(p) ? [] : e.isDirectory() ? walk(root, p) : [p]; });

export function plan() {
  const from = path.join(REPO, 'battle_assets'), to = path.join(JAPANESE, 'battle_assets'), a = walk(from), b = walk(to), have = new Set(a);
  const same = (p) => { const q = path.join(to, p); return fs.existsSync(q) && fs.readFileSync(path.join(from, p)).equals(fs.readFileSync(q)); };
  return { from, to, copy: a.filter((p) => !same(p)), extra: b.filter((p) => !have.has(p)) };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const r = plan();
  for (const p of r.copy) { fs.mkdirSync(path.dirname(path.join(r.to, p)), { recursive: true }); fs.copyFileSync(path.join(r.from, p), path.join(r.to, p)); }
  for (const p of r.extra) fs.rmSync(path.join(r.to, p));
  console.log(`✓ 日文站：複製 ${r.copy.length} 個檔案，移除 ${r.extra.length} 個多出來的檔案${r.copy.length + r.extra.length <= 40 ? [...r.copy.map((p) => '\n    + ' + p), ...r.extra.map((p) => '\n    - ' + p)].join('') : ''}`);
}
