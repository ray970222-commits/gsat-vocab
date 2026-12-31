// npm run check：上線前的總檢查。全部通過才可以 commit
//   --lock  把現有角色的檔案指紋重新記下來（只有使用者同意改現有角色時才能用）
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import sharp from 'sharp';
import { REPO, bundle } from './build_characters.mjs';
import { expected, sites, JAPANESE } from './update_sw.mjs';
import { plan } from './sync_japanese.mjs';
import { compare, battle, BOSSES as OLD_BOSSES, FIGHTERS as OLD_FIGHTERS } from './behavior.mjs';

const ASSETS = path.join(REPO, 'battle_assets'), LOCK = path.join(import.meta.dirname, 'baseline/locked_characters.json');
const lock = JSON.parse(fs.readFileSync(LOCK, 'utf8')), bad = [], warn = [];
const md5 = (b) => crypto.createHash('md5').update(b).digest('hex');
const step = async (name, fn) => { const n = bad.length; let extra; try { extra = await fn(); } catch (e) { bad.push(e.message); } console.log(`${bad.length > n ? '✗' : '✓'} ${name}${extra ? '：' + extra : ''}`); for (const b of bad.slice(n, n + 25)) console.log('    ' + b); };
const manifest = JSON.parse(fs.readFileSync(path.join(ASSETS, 'v8_webp/manifest.json'), 'utf8'));
const registry = (lang) => { const w = { BATTLE_LANG: lang }; w.window = w; vm.runInNewContext(bundle(ASSETS), w); return w.BattleCharacters; };

const lockNow = () => {
  const out = {};
  for (const id of lock.ids) out[`characters/${id}.js`] = md5(fs.readFileSync(path.join(ASSETS, `characters/${id}.js`)));
  for (const c of lock.sheets) { out[`manifest:${c}`] = md5(JSON.stringify(manifest[c])); for (const v of Object.values(manifest[c])) out[v.file] = md5(fs.readFileSync(path.join(ASSETS, v.file))); }
  return out;
};
if (process.argv.includes('--lock')) { lock.files = lockNow(); fs.writeFileSync(LOCK, JSON.stringify(lock, null, 1) + '\n'); console.log(`已鎖定 ${Object.keys(lock.files).length} 個檔案`); process.exit(0); }

await step('程式語法', () => {
  for (const f of ['battle_mode.js', 'battle_vfx.js', 'battle_aura.js', 'characters.js', 'stage_bg/battle-stage-bg.js']) {
    try { execFileSync(process.execPath, ['--check', path.join(ASSETS, f)], { stdio: 'pipe' }); } catch (e) { bad.push(`${f}：${String(e.stderr).split('\n').slice(0, 5).join(' ')}`); }
  }
  for (const [repo, , name] of sites()) {
    const html = fs.readFileSync(path.join(repo, 'index.html'), 'utf8'), a = html.indexOf('battle_assets/characters.js'), b = html.indexOf('battle_assets/battle_mode.js');
    if (a < 0 || a > b) bad.push(`${name} 的 index.html 沒有在 battle_mode.js 前面載入 characters.js`);
  }
});

await step('characters.js 是最新的', () => { if (fs.readFileSync(path.join(ASSETS, 'characters.js'), 'utf8') !== bundle(ASSETS)) bad.push('角色檔改過但還沒合成，請執行 npm run build:characters'); });

await step('現有角色的設定和圖沒有被改到', () => {
  const now = lockNow();
  for (const [k, v] of Object.entries(lock.files || {})) if (now[k] !== v) bad.push(`${k} 被改過`);
  if (!lock.files) bad.push('還沒有鎖定清單');
});

// ---- 角色設定：欄位只能用引擎認得的，寫錯字或寫了引擎沒有的機制都會擋下 ----
const KEYS = {
  common: 'id role order lang default char name style',
  player: 'card bigCanvas size forms evolve', card: 'icon tag moves trait',
  form: 'evolved power name short sub icon burn finBar comboClass breath blend heal endure clone shelter ko moves lang', shelter: 'cut below rate name icon sheet at on off', clone: 'char delay hits stop shot breakAt name icon line guard guardLine ready on off',
  move: 'name sheet tall aura vfx cast hit shock stop dash len reach burn shot land boom lunge pop hint dmg',
  evolve: 'to pre sheet from tag stamp gain popAt brief skill flash at line bar pop',
  heal: 'crit med light name sheet at mote', endure: 'times lastStand name icon sheet marks line', breath: 't up dn deep dt', blend: 'all to from solid',
  final: 'hpRate hitRate rageRate breath blend canvas tag awaken burst koCool glow field dream veil recoil evade airlock delta devour doom breathe variant reform size big picks onTimeout onFinish moves hp heal power hit',
  mid: 'girth hpRate hitRate breath blend canvas tag awaken burst nap vent big moves hp hit calm',
  nap: 'at heal bonus healAt text', napText: 'name sleep hint wakeTag wake up', vent: 'hitRate',
  dream: 'slow slowRage bite text', dreamText: 'screen wake wakeSub bite biteLine', veil: 'dmg sheet text', veilText: 'slow blocked blockedSub broken brokenBoost',
  recoil: 'base evolved text', evade: 'odds text', slowText: 'tag line slow', airlock: 'text', airlockText: 'tag slow', delta: 'cut combo text', deltaText: 'tag line slow open', devour: 'heal text', breathe: 'art mist fire hit art2', devourText: 'name line', doom: 'cut text', doomText: 'tag slow', variant: 'of odds sheet burst line',
  frameMove: 'name sheet odds hit shot boom stop dash reach slash jolt', jolt: 'line screen wake wakeSub', timedMove: 'name sheet vfx burn hits dash len reach then wait',
};
const SKILLS = new Set([...fs.readFileSync(path.join(ASSETS, 'battle_vfx.js'), 'utf8').matchAll(/^ {4}([a-z_]+): \['#/gm)].map((m) => m[1]));
const FINAL_SHEETS = ['idle', 'rage', 'enter', 'awaken', 'hurt', 'hurt_big', 'ko'], PLAYER_SHEETS = ['idle', 'hurt', 'ko'];
const all = registry('zh').list, fresh = all.filter((c) => !lock.ids.includes(c.id));
const keys = (o, names, where) => { for (const k of Object.keys(o || {})) if (!names.some((n) => KEYS[n].split(' ').includes(k))) bad.push(`${where} 有引擎不認得的欄位「${k}」`); };
const sheet = (c, s, where) => { if (!manifest[c]?.[s]) bad.push(`${where} 要用的圖 ${c}/${s} 不存在`); return manifest[c]?.[s]; };
const frame = (m, i, where) => { if (m && i !== undefined && !(Number.isInteger(i) && i >= 0 && i < m.frames)) bad.push(`${where}：第 ${i} 格超出範圍（這張圖只有 ${m.frames} 格，從 0 算）`); };
const skill = (v, where) => { if (v && !SKILLS.has(v)) bad.push(`${where}：沒有「${v}」這個特效`); };
const shoot = (c, mv, w) => { const m = sheet(c, mv.sheet, w); frame(m, mv.hit, w); frame(m, mv.shock, w); frame(m, mv.cast?.[0], w); if (mv.shot) { sheet(c, mv.shot[0], w); frame(m, mv.shot[1], w); frame(m, mv.shot[2], w); if (!manifest[c]?.[mv.shot[0]]?.at) bad.push(`${w}：飛行物 ${mv.shot[0]} 少了 at，spec 的 type 要寫 shot`); } if (mv.boom) sheet(c, mv.boom, w); if (m?.dur) { const ms = m.dur.reduce((a, b) => a + b, 0); if (ms < 700) bad.push(`${w} 整個動作只有 ${ms} 毫秒，太快了（現有角色約 850～1500）`); if (m.frames < 8) warn.push(`${w} 只有 ${m.frames} 格，會比現有角色（9～36 格）卡，建議重畫成 9 格`); } };

const checkForm = (w, f, d) => {
  const a = `${w}.${f}`; keys(d, ['form'], a); for (const s of PLAYER_SHEETS) sheet(f, s, a);
  for (const t of ['light', 'med', 'crit', 'fin']) { const mv = d.moves?.[t]; if (!mv) { bad.push(`${a} 少了招式 ${t}`); continue; } const b = `${a}.${t}`; keys(mv, ['move'], b); skill(mv.vfx, b); if (mv.aura) { skill(mv.aura[0], b); if (!(mv.aura[1] > 0)) bad.push(`${b}.aura 少了毫秒`); } if (!mv.vfx) bad.push(`${b} 沒寫 vfx`); shoot(f, mv, b); if (t !== 'fin' && !mv.hint) bad.push(`${b} 沒寫 hint`); if (!(mv.dmg > 0)) bad.push(`${b} 的傷害算不出來`); }
  if (d.power > 1.35 || d.power < 0.7) warn.push(`${a} 的 power 是 ${d.power}，超出現有角色的範圍（1～1.35）`);
  if (d.heal) { keys(d.heal, ['heal'], `${a}.heal`); if (d.heal.sheet) frame(sheet(f, d.heal.sheet, `${a}.heal`), d.heal.at, `${a}.heal`); }
  if (d.endure) { keys(d.endure, ['endure'], `${a}.endure`); if (!d.endure.marks) bad.push(`${a}.endure 少了 marks`); if (!(d.endure.times > 0)) bad.push(`${a}.endure.times 要大於 0`); if (d.endure.lastStand !== undefined && !(d.endure.lastStand > 1)) bad.push(`${a}.endure.lastStand 要大於 1，沒有加成就不要寫`); if (d.endure.sheet) for (const i of Object.values(d.endure.marks || {})) frame(sheet(f, d.endure.sheet, `${a}.endure`), i, `${a}.endure`); }
  if (d.clone) { const C = d.clone, q = `${a}.clone`; keys(C, ['clone'], q); for (const s of ['idle', 'summon', 'guard', 'shatter']) sheet(C.char, s, q); for (const t of ['light', 'med', 'crit']) { const m = sheet(C.char, t, q); if (!C.hits?.[t]?.length || !(C.stop?.[t] >= 0)) bad.push(`${q} 少了 ${t} 的 hits 或 stop`); for (const i of C.hits?.[t] || []) frame(m, i, q); frame(m, C.shot?.[t], q); if (C.shot?.[t] !== undefined && !d.moves[t].shot) bad.push(`${q}：${t} 沒有飛行物可以用`); } frame(manifest[C.char]?.shatter, C.breakAt, q); for (const t of ['name', 'icon', 'line', 'guard', 'guardLine', 'ready', 'on', 'off']) if (!C[t]) bad.push(`${q} 少了 ${t}`); if (d.endure) bad.push(`${q} 不能跟 endure 一起用，特性圖示只有一個位置`); }
  if (d.ko) for (const i of Object.values(d.ko)) frame(manifest[f]?.ko, i, `${a}.ko`);
  keys(d.breath, ['breath'], `${a}.breath`); keys(d.blend, ['blend'], `${a}.blend`);
  if (d.shelter) { const S = d.shelter, q = `${a}.shelter`; keys(S, ['shelter'], q); frame(sheet(f, S.sheet, q), S.at, q); for (const k of ['cut', 'below', 'rate']) if (!(S[k] > 0 && S[k] < 1)) bad.push(`${q}.${k} 要在 0 和 1 之間`); for (const k of ['name', 'icon', 'on', 'off']) if (!S[k]) bad.push(`${q} 少了 ${k}`); if (d.endure || d.clone || d.heal) bad.push(`${q} 不能跟 heal、endure、clone 一起用`); }
};
const checkEvolve = (c, w, e) => {
  const from = e.from || c.id; keys(e, ['evolve'], `${w}.evolve`); if (!c.forms[e.to]?.evolved) bad.push(`${w}.evolve.to 指到的型態不存在，或少了 evolved: true`); frame(sheet(from, e.sheet, `${w}.evolve`), e.flash, `${w}.evolve`); if (e.pre) sheet(from, e.pre, `${w}.evolve`); skill(e.skill, `${w}.evolve`);
};
// 現有角色後來多出來的進化（addEvolution），例如伊布 → 月亮伊布
const alts = all.flatMap((c) => (c.alts || []).slice(1).map((e) => ({ c, e, f: c.forms[e.to] })));

await step('角色設定', () => {
  for (const { c, e, f } of alts) { checkForm(c.id, e.to, f); checkEvolve(c, c.id, e); }
  if (all.filter((c) => c.role === 'opener').length !== 1) bad.push('opener 是超夢專用，只能有一隻。第一關小 BOSS 要寫 mid');
  const ids = [...all.map((c) => c.id), ...all.flatMap((c) => Object.keys(c.forms || {}).filter((f) => f !== c.id)), ...all.filter((c) => c.char && c.char !== c.id).map((c) => c.char)];
  for (const id of new Set(ids)) if (ids.indexOf(id) !== ids.lastIndexOf(id)) bad.push(`代號「${id}」重複`);
  for (const role of ['player', 'mid', 'final']) { const o = all.filter((c) => c.role === role).map((c) => c.order); if (new Set(o).size !== o.length || o.some((x) => !Number.isInteger(x))) bad.push(`${role} 的 order 重複或沒寫`); }
  if (all.filter((c) => c.default).length !== 1) bad.push('預設角色只能有一隻');
  for (const c of fresh) {
    const w = c.id;
    if (c.role === 'player') {
      keys(c, ['common', 'player'], w); keys(c.card, ['card'], `${w}.card`);
      if (!c.forms?.[c.id]) { bad.push(`${w} 少了同名的基本型態`); continue; }
      for (const [f, d] of Object.entries(c.forms)) checkForm(w, f, d);
      if (c.evolve) checkEvolve(c, w, c.evolve);
    } else if (c.role === 'final') {
      keys(c, ['common', 'final'], w); if (!c.char) { bad.push(`${w} 沒寫 char`); continue; }
      for (const s of FINAL_SHEETS) sheet(c.char, s, w);
      if (c.style !== 'frames') bad.push(`${w} 的 style 要寫 frames`);
      if (!c.moves?.[c.big]) bad.push(`${w}.big 要指定一個招式`);
      for (const [k, mv] of Object.entries(c.moves || {})) { const b = `${w}.${k}`; keys(mv, ['frameMove'], b); shoot(c.char, mv, b); skill(mv.slash, b); if (mv.jolt) { keys(mv.jolt, ['jolt'], `${b}.jolt`); for (const t of KEYS.jolt.split(' ')) if (!mv.jolt[t]) bad.push(`${b}.jolt 少了 ${t}`); } if (mv.odds?.length !== 2) bad.push(`${b}.odds 要有兩個數字`); if (!mv.shot && !mv.dash) bad.push(`${b} 要有 shot（遠程）或 dash（近身）`); }
      if (Object.keys(c.moves || {}).length < 2) bad.push(`${w} 至少要兩招，不然會一直重複`);
      if (c.dream) { keys(c.dream, ['dream'], `${w}.dream`); keys(c.dream.text, ['dreamText'], `${w}.dream.text`); }
      for (const k of ['recoil', 'evade']) if (c[k]) { keys(c[k], [k], `${w}.${k}`); keys(c[k].text, ['slowText'], `${w}.${k}.text`); for (const t of KEYS.slowText.split(' ')) if (!c[k].text?.[t]) bad.push(`${w}.${k}.text 少了 ${t}`); }
      if (c.recoil && !(c.recoil.base > 0 && c.recoil.evolved > 0)) bad.push(`${w}.recoil 的 base、evolved 要大於 0`);
      if (c.evade && !(c.evade.odds > 0 && c.evade.odds < 1)) bad.push(`${w}.evade.odds 要在 0 和 1 之間`);
      for (const k of ['airlock', 'delta', 'devour', 'doom']) if (c[k]) { keys(c[k], [k], `${w}.${k}`); keys(c[k].text, [`${k}Text`], `${w}.${k}.text`); for (const t of KEYS[`${k}Text`].split(' ')) if (!c[k].text?.[t]) bad.push(`${w}.${k}.text 少了 ${t}`); }
      if (c.delta && !(c.delta.cut > 0 && c.delta.cut < 1 && c.delta.combo > 0)) bad.push(`${w}.delta 的 cut 要在 0 和 1 之間，combo 要大於 0`);
      if (c.size && !(c.size.length === 2 && c.size[0] >= 1 && c.size[0] <= 1.35 && c.size[1] >= 0.8 && c.size[1] <= 1)) bad.push(`${w}.size 是 [牠放大 1～1.35, 我方縮小 0.8～1]`);
      if (c.breathe) keys(c.breathe, ['breathe'], `${w}.breathe`);
      if (c.devour && !(c.devour.heal > 0 && c.devour.heal <= 0.15)) bad.push(`${w}.devour.heal 要在 0 和 0.15 之間`);
      if (c.doom && !(c.doom.cut > 0 && c.doom.cut < 1)) bad.push(`${w}.doom.cut 要在 0 和 1 之間`);
      if (c.variant) { const v = c.variant; keys(v, ['variant'], `${w}.variant`); const own = all.find((x) => x.id === v.of); if (own?.role !== 'final' || own.variant) bad.push(`${w}.variant.of 要寫另一隻最終 BOSS`); if (!(v.odds > 0 && v.odds < 1)) bad.push(`${w}.variant.odds 要在 0 和 1 之間`); if (!v.line) bad.push(`${w}.variant 少了 line`); sheet(c.char, v.sheet, `${w}.variant`); frame(manifest[c.char]?.[v.sheet], v.burst, `${w}.variant.burst`); if (String(own?.size) !== String(c.size)) bad.push(`${w} 的 size 要跟 ${v.of} 一樣，變異時才不會忽然變大變小`); }
      if (c.reform && !c.moves?.[c.reform]) bad.push(`${w}.reform 要指定半血後的大招`);
      if (c.veil) { keys(c.veil, ['veil'], `${w}.veil`); keys(c.veil.text, ['veilText'], `${w}.veil.text`); sheet(c.char, c.veil.sheet, `${w}.veil`); }
      frame(manifest[c.char]?.awaken, c.burst, `${w}.burst`); frame(manifest[c.char]?.ko, c.koCool, `${w}.koCool`);
      if (!c.awaken) bad.push(`${w} 沒寫 awaken（半血時的提示）`);
    } else if (c.role === 'mid') {
      keys(c, ['common', 'mid'], w); if (!c.char) { bad.push(`${w} 沒寫 char`); continue; }
      for (const s of ['idle', 'enter', 'hurt', 'ko', ...(c.nap ? ['sleep', 'nap'] : []), ...(c.vent ? ['awaken'] : [])]) sheet(c.char, s, w);
      if (c.style !== 'frames') bad.push(`${w} 的 style 要寫 frames`);
      if (!c.moves?.[c.big]) bad.push(`${w}.big 要指定一個招式`);
      if (Object.keys(c.moves || {}).length < 2) bad.push(`${w} 至少要兩招，不然會一直重複`);
      for (const [k, mv] of Object.entries(c.moves || {})) { const b = `${w}.${k}`; keys(mv, ['frameMove'], b); shoot(c.char, mv, b); skill(mv.slash, b); if (mv.jolt) { keys(mv.jolt, ['jolt'], `${b}.jolt`); for (const t of KEYS.jolt.split(' ')) if (!mv.jolt[t]) bad.push(`${b}.jolt 少了 ${t}`); } if (mv.odds?.length !== 2) bad.push(`${b}.odds 要有兩個數字`); if (!mv.shot && !mv.dash) bad.push(`${b} 要有 shot（遠程）或 dash（近身）`); }
      for (const [k, v] of [['hitRate', c.hitRate], ['vent.hitRate', c.vent?.hitRate]]) if (v !== undefined && ![v].flat().every((x) => x > 0)) bad.push(`${w}.${k} 要寫倍率，或 [答錯, 時間到] 兩個倍率`);
      if (c.hp > 170) warn.push(`${w} 的血量 ${c.hp} 比超夢（130）高很多，第一關會拖太久`);
      if (c.nap) { const N = c.nap; keys(N, ['nap'], `${w}.nap`); keys(N.text, ['napText'], `${w}.nap.text`); for (const t of KEYS.napText.split(' ')) if (!N.text?.[t]) bad.push(`${w}.nap.text 少了 ${t}`); if (!(N.at > 0 && N.at < 1 && N.heal > 0 && N.heal < 0.5 && N.bonus >= 1)) bad.push(`${w}.nap 的 at、heal 要是 0～1 的比例，bonus 要是 1 以上的倍率`); frame(manifest[c.char]?.sleep, N.healAt, `${w}.nap.healAt`); }
      if (c.vent) { keys(c.vent, ['vent'], `${w}.vent`); if (!c.vent.hitRate) bad.push(`${w}.vent 少了 hitRate`); if (!c.awaken) bad.push(`${w} 沒寫 awaken（半血時的提示）`); frame(manifest[c.char]?.awaken, c.burst, `${w}.burst`); }
      if (c.nap && c.vent) bad.push(`${w} 的 nap 和 vent 不能一起用，兩個都在半血觸發`);
    } else bad.push(`${w} 的 role「${c.role}」不能自動匯入`);
  }
  return `現有 ${all.length - fresh.length} 隻、新增 ${fresh.length} 隻${fresh.length ? '（' + fresh.map((c) => c.id).join('、') + '）' : ''}`;
});

await step('選角圖', async () => {
  for (const c of all.filter((x) => x.role === 'player')) {
    const p = path.join(ASSETS, `cards/${c.id}.webp`);
    if (!fs.existsSync(p)) { warn.push(`${c.id} 還沒有選角圖 cards/${c.id}.webp，選角畫面會先顯示圖示 ${c.card.icon}`); continue; }
    const i = await sharp(p).metadata(); if (i.width !== i.height) bad.push(`cards/${c.id}.webp 要是正方形`);
  }
});

await step('新角色有日文名稱和提示', () => {
  const TEXT = new Set(['name', 'short', 'hint', 'line', 'tag', 'moves', 'trait', 'awaken', 'gain', 'screen', 'wake', 'wakeSub', 'bite', 'biteLine', 'slow', 'blocked', 'blockedSub', 'broken', 'brokenBoost', 'guard', 'guardLine', 'ready', 'on', 'off', 'sleep', 'wakeTag', 'up']);
  const ja = registry('ja').list;
  const walk = (a, b, w) => { for (const [k, v] of Object.entries(a || {})) { if (k === 'lang') continue; if (typeof v === 'string') { if (TEXT.has(k) && /[\u4e00-\u9fff]/.test(v) && v === b?.[k]) bad.push(`${w}.${k} 還是中文：${v}`); } else if (Array.isArray(v)) { if (k === 'tag' && String(v) === String(b?.[k])) bad.push(`${w}.${k} 還是中文`); } else if (v && typeof v === 'object') walk(v, b?.[k], `${w}.${k}`); } };
  for (const c of fresh) { const j = ja.find((x) => x.id === c.id); if (j?.lang !== 'ja') bad.push(`${c.id} 沒寫 ja`); else walk(c, j, c.id); }
  for (const { c, e, f } of alts) { const j = ja.find((x) => x.id === c.id), k = j.alts.find((x) => x.to === e.to); if (j.forms[e.to].lang !== 'ja') bad.push(`${e.to} 沒寫 ja`); else { walk(f, j.forms[e.to], e.to); walk(e, k, `${e.to}.evolve`); } }
});

await step('圖檔', async () => {
  const locked = new Set(lock.sheets), used = new Set(), engine = fs.readFileSync(path.join(ASSETS, 'battle_mode.js'), 'utf8') + fs.readFileSync(path.join(ASSETS, 'battle_mode.css'), 'utf8'); let kb = 0;
  for (const [c, sheets] of Object.entries(manifest)) for (const [n, v] of Object.entries(sheets)) {
    const w = `${c}/${n}`, p = path.join(ASSETS, v.file); used.add(path.basename(v.file));
    if (!fs.existsSync(p)) { bad.push(`${w} 找不到 ${v.file}`); continue; }
    if (v.dur && v.dur.length !== v.frames) bad.push(`${w} 的 dur 數量跟格數不同`);
    if (locked.has(c)) continue;
    if (v.clipped) bad.push(`${w} 有 ${v.clipped} 個像素被畫布切掉，請放大畫布（bigCanvas 或 bounds）後重切`);
    const i = await sharp(p).metadata(); kb += fs.statSync(p).size / 1024;
    if (i.width !== v.cols * v.fw || i.height !== v.rows * v.fh || v.cols * v.rows < v.frames) bad.push(`${w} 圖的尺寸跟 manifest 不合`);
    if (!i.hasAlpha) bad.push(`${w} 沒有透明背景`);
    if (i.width > 4096 || i.height > 4096) bad.push(`${w} 是 ${i.width}×${i.height}，超過手機安全上限 4096`);
    if (n === 'idle') { const foot = v.oy + v.fh; if (foot < 345 || foot > 384) bad.push(`${w} 腳底在 ${foot}，應該在 345～384`); }
  }
  for (const f of fs.readdirSync(path.join(ASSETS, 'v8_webp'))) if (f.endsWith('.webp') && !used.has(f) && !engine.includes(f)) bad.push(`v8_webp/${f} 沒有被用到`);
  if (kb > 6000 * Math.max(1, fresh.length)) warn.push(`新角色的圖共 ${(kb / 1024).toFixed(1)} MB，比現有角色大`);
  return fresh.length ? `新角色共 ${kb.toFixed(0)} KB` : '';
});

const quick = process.argv.includes('--quick');
if (!quick) await step('現有角色的對戰行為', async () => {
  const r = await compare(ASSETS);
  for (const b of r.bad) bad.push(`${b.scene} 第 ${b.line} 筆不同：${String(b.before.at(-1)).slice(0, 160)} → ${String(b.after.at(-1)).slice(0, 160)}`);
  return `${r.scenes} 個場景、${r.events} 筆動作`;
});

if (fresh.length + alts.length) await step('新角色試打（中文和日文各打一輪）', async () => {
  const rep = (x, n) => Array(n).fill(x);
  const S = { win: rep('crit', 30), slow: [...rep('light', 12), ...rep('med', 30)], lose: rep('miss', 9), late: rep('timeout', 9), bossLose: [...rep('crit', 8), 'miss', 'med', ...rep('miss', 9)], bossLate: [...rep('crit', 8), 'timeout', 'med', ...rep('timeout', 8)], rage: [...rep('crit', 11), ...rep('miss', 9)], brink: [...rep('crit', 3), ...rep('miss', 6), 'med', 'light', 'med', 'med', ...rep('miss', 2), 'med', 'crit', ...rep('miss', 9)] };
  for (const { c, evo } of [...fresh.map((x) => ({ c: x })), ...alts.map((x) => ({ c: x.c, evo: x.e.to }))]) {
    const seen = new Set(), lead = c.role === 'mid'; let n = 0;
    const plays = lead ? { ...S, nap: [...rep('crit', 3), 'miss', ...rep('crit', 20)], napLate: [...rep('crit', 3), 'timeout', ...rep('med', 30)], napSlow: [...rep('med', 4), ...rep('light', 3), ...rep('crit', 20)], half: [...rep('crit', 3), ...rep('miss', 9)] } : S;
    const pairs = c.role === 'player' ? [...all.filter((b) => b.role === 'final').map((b) => [c.id, b.id]), ...all.filter((b) => b.role === 'mid').map((b) => [c.id, 'mimikyu', b.id])] : [...new Set([...OLD_FIGHTERS, ...fresh.filter((x) => x.role === 'player').map((x) => x.id)])].map((f) => (lead ? [f, 'mimikyu', c.id] : [f, c.id]));
    for (const [fighter, boss, first] of pairs) for (const lang of ['zh', 'ja']) for (const [name, steps] of Object.entries(plays)) for (const seed of c.role !== 'player' && /[Ll]ose|rage|nap|half/.test(name) ? [1, 2, 3, 4] : [1]) {
      const w = `${fighter} 對 ${first ? first + '、' : ''}${boss}（${name}、${lang}）`; n++;
      const { log, end } = await battle(ASSETS, { fighter, boss, first, steps, lang, seed, gap: 2600, ...(evo && { evo }) });
      const junk = log.find((l) => / (html|text|insert|aria-label)=/.test(l) && /undefined|NaN|\[object|\{n\}/.test(l)) || log.find((l) => /(draw|style).*NaN/.test(l));
      if (junk) bad.push(`${w} 畫面出現壞掉的內容：${junk.slice(0, 200)}`);
      if (!end.ended) bad.push(`${w} 打完 ${end.questions} 題還沒分出勝負`);
      // 只有全部答快（一定贏）和全部答錯／時間到（一定輸）的結果是固定的，其他場次看角色強弱
      if (end.ended && (name === 'win' ? !/勝利/.test(end.headline) : /^(lose|late)$/.test(name) && /勝利/.test(end.headline))) bad.push(`${w} 結果不合理：${end.headline}`);
      for (const l of log) { const m = l.match(/使出「(.+?)」| の (.+?)！/); if (m) seen.add(m[1] || m[2]); }
    }
    const names = c.role === 'player' ? Object.values(evo ? { evo: c.forms[evo] } : c.forms).flatMap((f) => Object.values(f.moves).map((m) => m.name)) : Object.values(c.moves).map((m) => m.name);
    for (const m of names) if (!seen.has(m)) warn.push(`${c.id} 的「${m}」在試打裡沒有出現過，請另外確認`);
    console.log(`    ${evo || c.id} 試打 ${n} 場`);
  }
});

await step('兩個網站同步、sw.js 指紋', () => {
  if (fs.existsSync(JAPANESE)) { const p = plan(); if (p.copy.length + p.extra.length) bad.push(`日文站還有 ${p.copy.length + p.extra.length} 個檔案沒同步，請執行 npm run sync:japanese`); } else warn.push('找不到日文站資料夾，沒有檢查日文站');
  const n = []; for (const [repo, scope, name] of sites()) { const r = expected(repo, scope); if (r.changed.length) bad.push(`${name}有 ${r.changed.length} 個指紋不對，請執行 npm run hash：${r.changed.slice(0, 5).join('、')}`); n.push(`${name} ${r.count} 個`); }
  return n.join('、');
});

for (const w of warn) console.log('⚠ ' + w);
console.log(bad.length ? `\n✗ 檢查沒過，共 ${bad.length} 個問題` : '\n✓ 全部通過');
process.exit(bad.length ? 1 : 0);
