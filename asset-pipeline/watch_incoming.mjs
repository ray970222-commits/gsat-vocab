// npm run watch:characters：常駐監聽 incoming/。平時只看資料夾，不呼叫 AI、不花 token
// 子資料夾裡同時有 READY 和 spec.json 才會處理，一次一隻。按 Ctrl+C 停止
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawn, spawnSync } from 'node:child_process';
import { REPO } from './tools/build_characters.mjs';
import { JAPANESE } from './tools/update_sw.mjs';
import { PIPE, STATE, dirOf, dirty, validate, strangers, fail } from './tools/import_job.mjs';

const EVERY = +(process.env.WATCH_INTERVAL_MS || 15000), LIMIT = 90 * 60e3, ONCE = process.argv.includes('--once');
// 演練時可以用 CLAUDE_CMD 換成假的指令（JSON 陣列）
const own = path.join(os.homedir(), '.local/bin/claude.exe');
const CLAUDE = process.env.CLAUDE_CMD ? JSON.parse(process.env.CLAUDE_CMD) : [fs.existsSync(own) ? own : 'claude'];
const LOCK = path.join(PIPE, '.lock'), LOGS = path.join(PIPE, 'logs');
const say = (t) => console.log(`[${new Date().toLocaleTimeString('zh-TW', { hour12: false })}] ${t}`);
let last = ''; const once = (t) => { if (t !== last) say(t); last = t; }; // 同樣的提醒只印一次
const env = { ...process.env, PATH: ['C:\\Program Files\\Git\\cmd', path.dirname(process.execPath), process.env.PATH].join(path.delimiter) };
for (const k of Object.keys(env)) if (/^(CLAUDE|ANTHROPIC)/.test(k) && k !== 'CLAUDE_CONFIG_DIR') delete env[k]; // 只用使用者自己登入的帳號

// 給匯入用的 Claude 的權限：可以改網站檔案、跑這幾支工具；不能 push、不能改引擎和工具、不能上網
const RUN = ['job', 'cut', 'sway', 'build:characters', 'sync:japanese', 'hash', 'check'].flatMap((s) => [`Bash(npm run ${s})`, `Bash(npm run ${s} *)`, `PowerShell(npm run ${s})`, `PowerShell(npm run ${s} *)`]);
const DENY = ['Bash(git *)', 'PowerShell(git *)', 'WebFetch', 'WebSearch', 'RemoteTrigger', 'Workflow', 'CronCreate', 'CronDelete', 'EnterWorktree', 'ExitWorktree', 'DesignSync', 'PushNotification', 'Edit(/asset-pipeline/tools/**)', 'Edit(/asset-pipeline/*.mjs)', 'Edit(/asset-pipeline/*.md)', 'Edit(/battle_assets/battle_mode.*)', 'Edit(/battle_assets/battle_vfx.js)', 'Edit(/battle_assets/characters/_registry.js)', 'Edit(/package.json)', 'Edit(/.git/**)', 'Edit(/index.html)'];

const ready = () => fs.readdirSync(path.join(PIPE, 'incoming'), { withFileTypes: true }).filter((e) => e.isDirectory() && ['READY', 'spec.json'].every((f) => fs.existsSync(path.join(PIPE, 'incoming', e.name, f)))).map((e) => e.name).sort((a, b) => fs.statSync(path.join(PIPE, 'incoming', a, 'READY')).mtimeMs - fs.statSync(path.join(PIPE, 'incoming', b, 'READY')).mtimeMs);
const inWork = () => fs.readdirSync(path.join(PIPE, 'processing'), { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name);
const loggedIn = () => { if (process.env.CLAUDE_CMD) return true; const r = spawnSync(CLAUDE[0], ['auth', 'status'], { env, encoding: 'utf8', timeout: 60000 }); try { return JSON.parse(r.stdout).loggedIn === true; } catch { return false; } };

function runClaude(id) {
  const prompt = `閱讀 asset-pipeline/CLAUDE_IMPORT_GUIDE.md 並匯入 asset-pipeline/processing/${id}/`;
  const args = [...CLAUDE.slice(1), '-p', '--permission-mode', 'acceptEdits', '--strict-mcp-config', '--add-dir', JAPANESE, '--allowedTools', RUN.join(','), '--disallowedTools', DENY.join(','), '--output-format', 'stream-json', '--verbose'];
  fs.mkdirSync(LOGS, { recursive: true });
  const file = path.join(LOGS, `${id}_${new Date().toISOString().replace(/[-:]/g, '').slice(0, 15)}.jsonl`), out = fs.createWriteStream(file);
  return new Promise((ok) => {
    const p = spawn(CLAUDE[0], args, { cwd: REPO, env, stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true }); let tail = '', result = null, buf = '';
    const timer = setTimeout(() => { tail += '\n超過 90 分鐘還沒做完，已停止'; if (process.platform === 'win32') spawnSync('taskkill', ['/PID', String(p.pid), '/T', '/F']); else p.kill('SIGKILL'); }, LIMIT);
    p.stdout.on('data', (d) => { out.write(d); buf += d; const l = buf.split('\n'); buf = l.pop(); for (const x of l) try { const j = JSON.parse(x); if (j.type === 'result') result = j; } catch { tail = (tail + '\n' + x).slice(-3000); } });
    p.stderr.on('data', (d) => { out.write(d); tail = (tail + d).slice(-3000); });
    const end = (code) => { clearTimeout(timer); out.end(); ok({ code, tail: tail.trim(), text: String(result?.result || ''), error: !!result?.is_error, file }); };
    p.on('error', (e) => { tail += e.message; end(-1); }); p.on('close', end);
    p.stdin.on('error', () => {}); p.stdin.end(prompt);
  });
}

let waitUntil = 0;
async function tick() {
  if (Date.now() < waitUntil) return false;
  const ids = ready(); if (!ids.length) { once('等待新角色…（incoming/ 裡還沒有 READY）'); return false; }
  const left = inWork(); if (left.length) { once(`processing/ 裡還有 ${left.join('、')} 沒收尾（可能上次中途關掉）。要放棄重來請執行：npm run job -- fail ${left[0]} "中斷"`); return false; }
  const d = dirty(); if (d.length) { once(`暫停：有還沒 commit 的手動修改，不切分支。處理好會自動繼續\n    ${d.join('\n    ')}`); return false; }
  const id = ids[0], bad = validate(id);
  if (bad.length) { // 檔案不齊就不用叫 AI
    fs.renameSync(path.join(PIPE, 'incoming', id), dirOf(id));
    const to = dirOf(id, 'failed') + (fs.existsSync(dirOf(id, 'failed')) ? '_' + Date.now() : '');
    fs.writeFileSync(path.join(dirOf(id), 'error.log'), `${new Date().toLocaleString('zh-TW')}\n檔案不完整，還沒開始匯入\n\n${bad.join('\n')}\n`); fs.rmSync(path.join(dirOf(id), 'READY'), { force: true }); fs.renameSync(dirOf(id), to);
    say(`✗ ${id} 的檔案有問題，已搬到 ${to}\n    ${bad.join('\n    ')}`); return true;
  }
  if (!loggedIn()) { once('暫停：claude 命令列還沒登入。請在另一個視窗執行：& "$env:USERPROFILE\\.local\\bin\\claude.exe" auth login'); return false; }
  fs.renameSync(path.join(PIPE, 'incoming', id), dirOf(id));
  say(`開始匯入 ${id}`); last = '';
  const r = await runClaude(id), still = fs.existsSync(dirOf(id));
  if (!still) { const ok = fs.existsSync(path.join(dirOf(id, 'done'), 'REPORT.md')) && !fs.existsSync(dirOf(id, 'failed')); say(ok ? `✓ ${id} 匯入完成，報告在 asset-pipeline/done/${id}/REPORT.md` : `${id} 已結束，請看 asset-pipeline/done 或 failed`); return true; }
  const msg = `${r.text}\n${r.tail}`;
  if (!fs.existsSync(path.join(dirOf(id), STATE)) && (r.error || r.code !== 0) && /not logged in|\/login|limit|overloaded|ENOTFOUND|network|authenticat/i.test(msg)) { // 不是角色的問題，放回去晚點再試
    fs.renameSync(dirOf(id), path.join(PIPE, 'incoming', id)); waitUntil = Date.now() + 30 * 60e3; say(`暫停 30 分鐘後再試 ${id}：${msg.trim().slice(0, 200)}`); return false;
  }
  let odd = []; try { odd = fs.existsSync(path.join(dirOf(id), STATE)) ? strangers(id) : []; } catch {}
  const to = fail(id, `Claude 結束時還沒完成匯入（代碼 ${r.code}）。\n${msg.trim() || '沒有留下訊息'}${odd.length ? '\n改到了不該改的檔案：\n' + odd.join('\n') : ''}\n完整記錄：${r.file}`);
  say(`✗ ${id} 匯入失敗，已還原，原因在 ${path.join(to, 'error.log')}`); return true;
}

// 同時只能開一個。開著時每 10 秒更新一次鎖檔，超過 1 分鐘沒更新就當作上次沒關好
if (fs.existsSync(LOCK)) { const pid = +fs.readFileSync(LOCK, 'utf8'); let alive = false; try { process.kill(pid, 0); alive = pid !== process.pid && Date.now() - fs.statSync(LOCK).mtimeMs < 60000; } catch {} if (alive) { console.error(`監聽已經開著了（程序 ${pid}）`); process.exit(1); } }
fs.writeFileSync(LOCK, String(process.pid)); setInterval(() => fs.writeFileSync(LOCK, String(process.pid)), 10000).unref();
const bye = () => { fs.rmSync(LOCK, { force: true }); process.exit(0); };
process.on('SIGINT', bye); process.on('SIGTERM', bye); process.on('SIGHUP', bye);
say(`監聽 ${path.join(PIPE, 'incoming')}，每 ${EVERY / 1000} 秒看一次`);
for (;;) {
  let did = false;
  try { did = await tick(); } catch (e) { once('出錯：' + (e.stderr?.toString() || e.message)); }
  if (ONCE && !did) bye();
  if (!did) await new Promise((ok) => setTimeout(ok, EVERY));
}
