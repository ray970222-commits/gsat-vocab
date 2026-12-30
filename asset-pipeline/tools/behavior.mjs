// 行為比對：用固定亂數把現有角色打過一輪，跟錄好的基準逐行比較。
//   node asset-pipeline/tools/behavior.mjs           比對
//   node asset-pipeline/tools/behavior.mjs --record  重錄基準（只有使用者同意改變現有角色的行為時才能用）
//   --assets <資料夾>  指定要測哪一份 battle_assets
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { createWorld, seeded } from './lib/fake_browser.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(HERE, '../..');
const BASE = path.join(HERE, 'baseline', 'behavior.json.gz');

// 基準只包含這些角色。新角色不用加進來，它們由 check.mjs 另外試打
export const FIGHTERS = ['pikachu', 'charizard', 'eevee'];
export const BOSSES = ['mimikyu', 'darkrai'];
const TIER = { crit: 0.9, med: 0.5, light: 0.2 };

function scripts() {
  const rep = (x, n) => Array(n).fill(x), out = {};
  out.fast = { steps: rep('crit', 30) };
  out.medium = { steps: rep('med', 40) };
  out.slow = { steps: [...rep('light', 18), ...rep('crit', 20)] };
  out.lose = { steps: rep('miss', 8) };
  out.timeout = { steps: rep('timeout', 8) };
  out.bossLose = { steps: [...rep('crit', 8), ...rep('miss', 10)] };
  out.bossTimeout = { steps: [...rep('crit', 8), 'timeout', 'med', ...rep('timeout', 8)] };
  out.rageLose = { steps: [...rep('crit', 11), ...rep('miss', 8)] };
  out.typed = { kind: 'spell', steps: ['med', 'light', 'miss', 'crit', 'crit', 'crit', 'med', 'med', 'crit', 'miss', 'crit', 'crit'] };
  out.rush = { steps: [...rep('crit', 6), 'miss', 'med', 'med', 'med', 'miss', ...rep('crit', 12)], gap: 90 };
  out.noImages = { steps: [...rep('crit', 7), 'miss', ...rep('med', 4), 'miss', 'miss', ...rep('crit', 6)], images: false };
  out.remount = { steps: ['crit', 'med', 'light', 'miss', 'crit', 'crit', 'crit', 'med', 'crit', 'crit'], remount: 3 };
  out.evolvedLose = { steps: [...rep('crit', 3), ...rep('miss', 9)] };
  out.lastStand = { steps: [...rep('crit', 3), ...rep('miss', 6), 'med', 'light', 'med', 'med', ...rep('miss', 2), 'med', 'crit', 'light', 'med', 'miss', 'miss'] };
  out.evolveOnKill = { steps: ['crit', 'crit', 'miss', 'crit', 'crit', 'crit', 'crit', 'med', 'crit'] };
  out.evolveOnKillRush = { steps: ['crit', 'crit', 'miss', 'crit', 'crit', 'crit', 'crit', 'med', 'crit'], gap: 60 };
  out.wornNoImages = { steps: ['crit', 'crit', 'miss', 'crit', 'med', 'med', 'crit', 'miss', 'miss', 'miss', 'miss', 'miss', 'crit', 'crit'], images: false };
  out.pierceNoImages = { steps: ['med', 'med', 'miss', 'med', 'med', 'crit', 'crit', 'miss', 'miss', 'miss', 'miss', 'miss', 'miss', 'crit'], images: false };
  out.pierce = { steps: ['med', 'med', 'miss', 'med', 'med', 'crit', 'crit', 'crit', 'med'] };
  out.instant = { steps: [...rep('crit', 9), 'miss', 'miss', 'crit'], instant: true, gap: 40 };
  out.tabs = { steps: [...rep('crit', 9), 'miss', 'med', 'crit', 'crit', ...rep('miss', 7)], tabs: true };
  out.switchFighter = { steps: ['crit', 'miss', 'crit'], next: true };
  for (let s = 1; s <= 8; s++) {
    const r = seeded(s * 977);
    out['mix' + s] = { seed: s, gap: [3200, 700, 1500, 250][s % 4], steps: Array.from({ length: 34 }, () => { const x = r(); return x < 0.3 ? 'crit' : x < 0.55 ? 'med' : x < 0.72 ? 'light' : x < 0.93 ? 'miss' : 'timeout'; }) };
  }
  return out;
}

export function load(world, assets) {
  // 重構前只有 battle_mode.js；重構後角色資料在 characters.js
  for (const f of ['characters.js', 'battle_mode.js']) { const p = path.join(assets, f); if (fs.existsSync(p)) world.run(fs.readFileSync(p, 'utf8'), p); }
  return world.win.battleQuiz;
}

// first：第一關對手，預設固定超夢，之後新增小 BOSS 也不會影響基準。evo：伊布預設固定進化成仙子伊布
export async function battle(assets, { fighter, boss, first = 'mewtwo', kind = 'mean', steps, gap = 3200, seed = 1, images = true, remount = 0, instant = false, tabs = false, next = false, lang, evo = 'sylveon' }) {
  const world = createWorld({ manifest: fs.readFileSync(path.join(assets, 'v8_webp/manifest.json'), 'utf8'), search: `?boss=${boss}&first=${first}&evo=${evo}`, seed, images });
  if (lang) world.win.BATTLE_LANG = lang;
  const bq = load(world, assets), { win, body, log, say, advance } = world;
  await world.flush();
  bq.prefs.fighter = fighter;
  body.innerHTML = '<div id="bmHost"></div><div id="qBody"></div>';
  bq.startSession(kind); await world.flush();
  const get = (id) => win.document.getElementById(id);
  let n = 0;
  for (const step of steps) {
    n++;
    if (remount && n % remount === 0) { say('REMOUNT'); bq.destroy(); body.innerHTML = '<div id="bmHost"></div><div id="qBody"></div>'; }
    bq.mountInto(get('bmHost'), kind); bq.showResult(''); bq.fit(get('qBody'), kind !== 'mean');
    let result = null;
    const answer = (ok, late) => { result = bq.onAnswer(ok, late); };
    bq.startQuestionTimer(kind, () => answer(false, true));
    const asked = world.now;
    if (tabs && n % 2) { await advance(400); say('TAB'); bq.destroy(); await advance(300); bq.mountInto(get('bmHost'), kind); }
    if (step === 'timeout') { while (!result && world.now - asked < 60000) await advance(100); }
    else if (instant) { await advance(20); if (!result) answer(step !== 'miss', false); }
    else {
      const goal = TIER[step] ?? 0.6;
      do await advance(50); while (!result && !(bq.timerRaf && bq.ratio <= goal) && world.now - asked < 60000);
      if (!result) answer(step !== 'miss', false);
    }
    say(`ANSWER ${n} ${step} -> ${JSON.stringify(result)}`);
    const s = { ...bq.state }; delete s.megaDue; delete s.evoAt; delete s.guard; // guard 只有披風皮卡丘用得到，畫面上的光環圖示已經有比對
    say(`STATE ${JSON.stringify(Object.fromEntries(Object.entries(s).sort()))}`);
    bq.mountInto(get('bmHost'), kind); bq.showResult(`<div>${bq.between ? 1 : 0}</div>`);
    if (bq.isBattleEnded()) { await advance(4500); break; }
    await advance(gap);
  }
  if (tabs) { say('TAB'); bq.destroy(); bq.mountInto(get('bmHost'), kind); await advance(800); }
  if (next) for (const f of FIGHTERS) { say('NEXT ' + f); bq.prefs.fighter = f; body.innerHTML = '<div id="bmHost"></div>'; bq.startSession(kind); await world.flush(); bq.mountInto(get('bmHost'), kind); await advance(600); }
  say(`END ${bq.getResultHeadline()}`);
  const end = { headline: bq.getResultHeadline(), ended: bq.isBattleEnded(), state: { ...bq.state }, questions: n };
  bq.destroy(); await advance(500);
  return { log, end };
}

// 選角畫面：每張現有角色卡分開比，之後多出新卡片不會影響
function setup(assets) {
  const out = {};
  for (const f of FIGHTERS) for (const on of [true, false]) {
    const world = createWorld({ manifest: '{}' }), bq = load(world, assets);
    bq.prefs.fighter = f; bq.prefs.enabled = on;
    const html = bq.renderSetupMarkup().replace(/\s+/g, ' ').replace(/> </g, '><').trim();
    const cards = html.match(/<button type="button" class="bm-f-card".*?<\/button>/g) || [];
    out[`setup-${f}-${on ? 'on' : 'off'}`] = [`default ${load(createWorld({ manifest: '{}' }), assets).prefs.fighter}`, html.replace(/<button type="button" class="bm-f-card".*?<\/button>/g, ''), ...cards.filter((c) => FIGHTERS.some((x) => c.includes(`data-bm-f="${x}"`)))];
  }
  // 點角色圖先跳出介紹，按「返回」不換、按「選牠出戰」才換
  const w = createWorld({ manifest: '{}' }), q = load(w, assets), picked = [];
  w.body.innerHTML = q.renderSetupMarkup(); q.bindSetup(w.body, () => picked.push(`${q.prefs.fighter} ${q.prefs.enabled}`));
  for (const b of w.body.querySelectorAll('[data-bm-f]')) if (FIGHTERS.includes(b.dataset.bmF)) for (const k of ['close', 'pick']) {
    const box = w.body.querySelector('.bm-info');
    b.onclick(); const shown = 'open' in box.attrs; box.querySelector(`[data-bm-${k}]`).onclick();
    picked.push(`${b.dataset.bmF} ${k} ${shown} ${'open' in box.attrs} ${q.prefs.fighter}`);
  }
  for (const b of w.body.querySelectorAll('[data-bm-on]')) b.onclick();
  out['setup-click'] = picked;
  return out;
}

export async function recordAll(assets, onProgress = () => {}) {
  const all = setup(assets);
  for (const fighter of FIGHTERS) for (const boss of BOSSES) for (const [name, s] of Object.entries(scripts())) {
    all[`${fighter}-${boss}-${name}`] = (await battle(assets, { fighter, boss, ...s })).log; onProgress();
  }
  return all;
}

export async function compare(assets) {
  const want = JSON.parse(zlib.gunzipSync(fs.readFileSync(BASE)).toString('utf8')), got = await recordAll(assets), bad = [];
  for (const k of Object.keys(want)) {
    const a = want[k], b = got[k] || [], i = a.findIndex((l, j) => l !== b[j]);
    if (i >= 0 || a.length !== b.length) { const j = i >= 0 ? i : a.length; bad.push({ scene: k, line: j, before: a.slice(Math.max(0, j - 2), j + 1), after: b.slice(Math.max(0, j - 2), j + 1) }); }
  }
  return { scenes: Object.keys(want).length, events: Object.values(want).reduce((a, l) => a + l.length, 0), bad };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const arg = process.argv.indexOf('--assets'), assets = arg > 0 ? path.resolve(process.argv[arg + 1]) : path.join(REPO, 'battle_assets');
  if (process.argv.includes('--record')) {
    const all = await recordAll(assets);
    fs.mkdirSync(path.dirname(BASE), { recursive: true });
    fs.writeFileSync(BASE, zlib.gzipSync(JSON.stringify(all), { level: 9 }));
    console.log(`已錄製 ${Object.keys(all).length} 個場景、${Object.values(all).reduce((a, l) => a + l.length, 0)} 筆動作`);
  } else {
    const r = await compare(assets);
    for (const b of r.bad.slice(0, 5)) console.log(`✗ ${b.scene} 第 ${b.line} 筆不同\n  原本：${b.before.map((x) => String(x).slice(0, 400)).join('\n        ')}\n  現在：${b.after.map((x) => String(x).slice(0, 400)).join('\n        ')}`);
    console.log(r.bad.length ? `✗ ${r.scenes} 個場景裡有 ${r.bad.length} 個跟基準不同` : `✓ ${r.scenes} 個場景、${r.events} 筆動作跟基準完全相同`);
    process.exit(r.bad.length ? 1 : 0);
  }
}
