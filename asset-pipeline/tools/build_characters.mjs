// 把 battle_assets/characters/*.js 合成網站實際載入的 battle_assets/characters.js
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

export function bundle(assets) {
  const dir = path.join(assets, 'characters');
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.js') && f !== '_registry.js').sort();
  return '// 自動產生，不要直接改。請改 battle_assets/characters/ 裡的檔案，再執行 npm run build:characters\n'
    + ['_registry.js', ...files].map((f) => `// ==== ${f} ====\n${fs.readFileSync(path.join(dir, f), 'utf8').replace(/\r\n/g, '\n').trim()}\n`).join('\n');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const assets = path.join(REPO, 'battle_assets'), code = bundle(assets);
  fs.writeFileSync(path.join(assets, 'characters.js'), code);
  console.log(`✓ characters.js 已更新（${(code.length / 1024).toFixed(1)} KB）`);
}
