// 匯入工作的開始、完成、失敗。Git 只由這支程式操作，匯入的人（或 AI）不用自己下 git 指令
//   npm run job -- start <id>            兩個網站都從 main 開 feat/add-<id>
//   npm run job -- finish <id>           檢查 → commit → 搬到 done/<id>/ → 切回原本的分支
//   npm run job -- fail <id> "原因"      還原 → 搬到 failed/<id>/ 並寫 error.log → 切回原本的分支
// 不會 push，也不會合併
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { REPO } from './build_characters.mjs';
import { JAPANESE } from './update_sw.mjs';

export const PIPE = path.join(REPO, 'asset-pipeline'), STATE = '.job-state.json';
const LOCK = JSON.parse(fs.readFileSync(path.join(PIPE, 'tools/baseline/locked_characters.json'), 'utf8'));
const GIT = process.env.GIT_EXE || (process.platform === 'win32' && fs.existsSync('C:/Program Files/Git/cmd/git.exe') ? 'C:/Program Files/Git/cmd/git.exe' : 'git');
const git = (repo, ...a) => execFileSync(GIT, ['-c', 'core.quotepath=false', '-C', repo, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 28 }).trimEnd();
const tryGit = (repo, ...a) => { try { return git(repo, ...a); } catch { return null; } };
export const repos = () => [[REPO, '單字站'], [JAPANESE, '日文站']].filter(([r]) => fs.existsSync(path.join(r, '.git')));
export const dirOf = (id, box = 'processing') => path.join(PIPE, box, id);
export const okId = (id) => /^[a-z][a-z0-9]{1,30}$/.test(id || '');
const stateOf = (id) => { const p = path.join(dirOf(id), STATE); return fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : null; };

// 有沒有還沒 commit 的修改
export const dirty = () => repos().flatMap(([r, n]) => { const s = git(r, 'status', '--porcelain'); return s ? [`${n}：\n${s.split('\n').slice(0, 8).map((l) => '      ' + l).join('\n')}`] : []; });

// 不用花 token 就能看出來的問題
export function validate(id, box = 'incoming') {
  const dir = dirOf(id, box), bad = [];
  if (!okId(id)) return [`資料夾名稱「${id}」只能用小寫英文和數字，而且要英文開頭`];
  let spec; try { spec = JSON.parse(fs.readFileSync(path.join(dir, 'spec.json'), 'utf8').replace(/^\uFEFF/, '')); } catch (e) { return [`spec.json 讀不懂：${e.message}`]; }
  if (spec.id !== id) bad.push(`spec.json 的 id「${spec.id}」要跟資料夾名稱「${id}」一樣`);
  if ([...LOCK.ids, ...LOCK.sheets].includes(id)) bad.push(`「${id}」是現有角色，不能匯入覆蓋`);
  if (fs.existsSync(path.join(REPO, `battle_assets/characters/${id}.js`))) bad.push(`「${id}」已經在網站裡了`);
  if (!['player', 'first', 'final'].includes(spec.role)) bad.push(`spec.json 的 role「${spec.role}」不對，只能寫 player、first、final`);
  if (!fs.existsSync(path.join(dir, 'INSTRUCTIONS.md'))) bad.push('少了 INSTRUCTIONS.md');
  const imgs = new Set(); (function walk(v) { if (typeof v === 'string') { if (/\.(png|webp|jpe?g)$/i.test(v)) imgs.add(v); } else if (v && typeof v === 'object') Object.values(v).forEach(walk); })(spec);
  if (!imgs.size) bad.push('spec.json 沒有列出任何圖片');
  for (const f of imgs) { const p = path.resolve(dir, f); if (!p.startsWith(dir + path.sep)) bad.push(`圖片要放在角色自己的資料夾裡：${f}`); else if (!fs.existsSync(p)) bad.push(`spec.json 寫了 ${f}，但資料夾裡沒有這個檔案`); }
  return bad;
}

// 這次匯入可以動到的檔案。其他檔案（引擎、工具、現有角色）被改到就不算完成
export function strangers(id) {
  const st = stateOf(id), out = []; if (!st) return ['找不到工作記錄'];
  const newId = (f) => ![...LOCK.ids, ...LOCK.sheets].some((c) => f === c || f.startsWith(c + '_'));
  for (const [repo, name] of repos()) {
    git(repo, 'add', '-A', '-N');
    for (const line of git(repo, 'diff', '--name-status', '--no-renames', st.base[repo]).split('\n').filter(Boolean)) {
      const [kind, f] = line.split('\t'), webp = f.match(/^battle_assets\/v8_webp\/(\w+)\.webp$/)?.[1];
      const ok = ['battle_assets/characters.js', 'battle_assets/v8_webp/manifest.json', 'sw.js'].includes(f) || (kind === 'A' && webp && newId(webp))
        || (repo === REPO && kind === 'A' && f === `battle_assets/characters/${id}.js`) || (repo === JAPANESE && f === 'battle_assets/battle_mode.js' && fs.readFileSync(path.join(repo, f)).equals(fs.readFileSync(path.join(REPO, f))));
      if (!ok) out.push(`${name}：${f}`);
    }
  }
  return out;
}

const move = (id, box) => { let to = dirOf(id, box); if (fs.existsSync(to)) to += '_' + new Date().toISOString().replace(/[-:]/g, '').slice(0, 13); fs.renameSync(dirOf(id), to); return to; };
const FIRST = 'feat/first-boss';
const PIPE_FILE = 'asset-pipeline/CLAUDE_IMPORT_GUIDE.md';

export function start(id) {
  const bad = validate(id, 'processing'); if (bad.length) throw Error(bad.join('\n'));
  if (stateOf(id)) throw Error(`${id} 已經開始了，要重來請先執行 fail`);
  const d = dirty(); if (d.length) throw Error('有還沒 commit 的修改，先不切分支：\n' + d.join('\n'));
  if (repos().length < 2) throw Error(`找不到日文站：${JAPANESE}`);
  const st = { id, branch: `feat/add-${id}`, base: {}, back: {}, startedAt: new Date().toISOString() }, notes = [], from = {};
  for (const [repo, name] of repos()) { // 先全部看過，再動手
    if (tryGit(repo, 'fetch', '--quiet', 'origin') === null) notes.push(`${name} 連不上 GitHub，用電腦裡的版本`);
    if (tryGit(repo, 'rev-parse', '--verify', '--quiet', `refs/heads/${st.branch}`)) throw Error(`${name} 已經有 ${st.branch} 分支`);
    from[repo] = 'origin/main';
  }
  if (tryGit(REPO, 'cat-file', '-e', `origin/main:${PIPE_FILE}`) === null) { // 模組化還沒上線時，main 沒有這套工具，改從重構分支開
    for (const [repo] of repos()) from[repo] = 'refactor/modular-characters';
    notes.push('main 還沒有模組化的程式，這次從 refactor/modular-characters 開分支');
  }
  // 第一關小 BOSS 的引擎還沒合併進 main 時，改從那條分支開
  const role = JSON.parse(fs.readFileSync(path.join(dirOf(id), 'spec.json'), 'utf8').replace(/^\uFEFF/, '')).role, reg = tryGit(REPO, 'show', 'origin/main:battle_assets/characters/_registry.js') || '';
  if (role === 'first' && !reg.includes("c.role === 'first'")) {
    for (const [repo, name] of repos()) { if (tryGit(repo, 'rev-parse', '--verify', '--quiet', `refs/heads/${FIRST}`) === null) throw Error(`${name} 沒有 ${FIRST} 分支，第一關小 BOSS 還不能匯入`); from[repo] = FIRST; }
    notes.push(`main 還沒有第一關小 BOSS 的引擎，這次從 ${FIRST} 開分支`);
  }
  for (const [repo] of repos()) { st.back[repo] = tryGit(repo, 'symbolic-ref', '--short', 'HEAD') || git(repo, 'rev-parse', 'HEAD'); st.base[repo] = git(repo, 'rev-parse', from[repo]); }
  fs.writeFileSync(path.join(dirOf(id), STATE), JSON.stringify(st, null, 1));
  for (const [repo] of repos()) git(repo, 'switch', '--quiet', '--no-track', '-c', st.branch, st.base[repo]);
  return { ...st, notes };
}

export function check() {
  const r = spawnSync(process.execPath, [path.join(PIPE, 'tools/check.mjs')], { cwd: REPO, encoding: 'utf8', maxBuffer: 1 << 28 });
  return { ok: r.status === 0, text: (r.stdout + r.stderr).trim() };
}

export function finish(id) {
  const st = stateOf(id), dir = dirOf(id); if (!st) throw Error(`${id} 還沒開始`);
  for (const [repo, name] of repos()) if (git(repo, 'branch', '--show-current') !== st.branch) throw Error(`${name} 目前不在 ${st.branch}`);
  const report = path.join(dir, 'REPORT.md'); if (!fs.existsSync(report)) throw Error('還沒寫 REPORT.md（驗收報告）');
  if (!fs.existsSync(path.join(REPO, `battle_assets/characters/${id}.js`))) throw Error(`沒有 battle_assets/characters/${id}.js`);
  const odd = strangers(id); if (odd.length) throw Error('改到了不該改的檔案：\n' + odd.join('\n'));
  const c = check(); if (!c.ok) throw Error('檢查沒過：\n' + c.text);
  const spec = JSON.parse(fs.readFileSync(path.join(dir, 'spec.json'), 'utf8').replace(/^\uFEFF/, '')), title = String(spec.name?.zh || spec.name || id).replace(/[\r\n"]/g, ' ').slice(0, 40), commits = [];
  for (const [repo, name] of repos()) {
    git(repo, 'add', '-A');
    git(repo, 'commit', '--quiet', '-m', `對戰模式新增角色：${title}`, '-m', 'Co-Authored-By: Claude <noreply@anthropic.com>');
    commits.push(`${name} ${git(repo, 'rev-parse', '--short', 'HEAD')}`);
  }
  fs.appendFileSync(report, `\n\n## 自動檢查結果\n\n\`\`\`\n${c.text}\n\`\`\`\n\n- 分支：${st.branch}（只在這台電腦，還沒上傳）\n- commit：${commits.join('、')}\n`);
  for (const [repo] of repos()) git(repo, 'switch', '--quiet', st.back[repo]);
  fs.rmSync(path.join(dir, STATE));
  return { ...st, commits, to: move(id, 'done') };
}

export function fail(id, reason) {
  const st = stateOf(id), dir = dirOf(id); if (!okId(id) || !fs.existsSync(dir)) throw Error(`processing/ 裡沒有 ${id}`);
  const notes = [];
  if (st) for (const [repo, name] of repos()) {
    if (git(repo, 'branch', '--show-current') !== st.branch) continue;
    git(repo, 'add', '-A'); // 做到一半的內容先存成 patch 再還原，不會真的弄丟
    const patch = execFileSync(GIT, ['-C', repo, 'diff', '--cached', '--binary', st.base[repo]], { maxBuffer: 1 << 29 });
    if (patch.length) { const f = `partial_${path.basename(repo)}.patch`; fs.writeFileSync(path.join(dir, f), patch); notes.push(`${name}做到一半的內容在 ${f}`); }
    git(repo, 'reset', '--quiet', '--hard', st.base[repo]); git(repo, 'switch', '--quiet', st.back[repo]); git(repo, 'branch', '--quiet', '-D', st.branch);
  }
  fs.writeFileSync(path.join(dir, 'error.log'), `${new Date().toLocaleString('zh-TW')}\n${id} 匯入失敗\n\n${reason}\n${notes.length ? '\n' + notes.join('\n') + '\n' : ''}\n修好後：把這個資料夾搬回 incoming/${id}/，刪掉 error.log，最後再建立 READY\n`);
  fs.rmSync(path.join(dir, STATE), { force: true }); fs.rmSync(path.join(dir, 'READY'), { force: true });
  return move(id, 'failed');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [cmd, id, ...rest] = process.argv.slice(2);
  try {
    if (!okId(id)) throw Error('用法：npm run job -- start|finish|fail <角色代號>');
    if (cmd === 'start') { const s = start(id); for (const n of s.notes) console.log('⚠ ' + n); console.log(`✓ 兩個網站都切到 ${s.branch}`); }
    else if (cmd === 'finish') { const s = finish(id); console.log(`✓ 完成：${s.commits.join('、')}，已搬到 ${s.to}`); }
    else if (cmd === 'fail') console.log(`已還原並搬到 ${fail(id, rest.join(' ') || '沒有寫原因')}`);
    else throw Error(`不認得的指令 ${cmd}`);
  } catch (e) { console.error('✗ ' + (e.stderr?.toString().trim() || e.message)); process.exit(1); }
}
