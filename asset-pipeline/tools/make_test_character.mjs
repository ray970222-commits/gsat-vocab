// 產生演練用的假角色（只是幾何圖形），放進 incoming/，最後才建 READY
//   node asset-pipeline/tools/make_test_character.mjs testboss          最終 BOSS（綠幕、半透明光暈、最後一格空的）
//   node asset-pipeline/tools/make_test_character.mjs testhero player   玩家角色（白底、會進化、有跳躍）
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { REPO } from './build_characters.mjs';

const [id = 'testboss', role = 'final'] = process.argv.slice(2), dir = path.join(REPO, 'asset-pipeline/incoming', id), S = 320;
if (!/^test[a-z0-9]*$/.test(id)) { console.error('假角色的代號要用 test 開頭，才不會跟真的混在一起'); process.exit(1); }
if (fs.existsSync(dir)) { console.error(`incoming/${id} 已經存在`); process.exit(1); }
fs.mkdirSync(path.join(dir, 'sheets'), { recursive: true });
const player = role === 'player', bg = player ? '#ffffff' : '#00ff00', face = player ? 1 : -1;

// 一格：身體、白肚子（白底去背不可以挖掉）、兩隻腳、手。x、y 是位移，lean 是傾斜，glow 是半透明光暈
const body = ({ x = 0, y = 0, sx = 1, sy = 1, lean = 0, arm = 0, glow = 0, eye = '#222', color = player ? '#e08a3c' : '#7a4fb0' }) => `
  <g transform="translate(${160 + x} ${280 + y}) rotate(${lean}) scale(${sx} ${sy})">
    ${glow ? `<circle cx="0" cy="-90" r="${100 + glow * 20}" fill="url(#g)"/>` : ''}
    <rect x="-42" y="-24" width="30" height="24" rx="8" fill="#443355"/><rect x="12" y="-24" width="30" height="24" rx="8" fill="#443355"/>
    <ellipse cx="0" cy="-90" rx="58" ry="72" fill="${color}"/><ellipse cx="${face * 10}" cy="-74" rx="30" ry="40" fill="#fff"/>
    <circle cx="${face * 26}" cy="-122" r="8" fill="${eye}"/><rect x="${face > 0 ? 40 : -100}" y="${-100 + arm}" width="60" height="18" rx="9" fill="${color}"/>
  </g>`;
const defs = `<defs><radialGradient id="g"><stop offset="0" stop-color="#c060ff" stop-opacity=".75"/><stop offset="1" stop-color="#c060ff" stop-opacity="0"/></radialGradient></defs>`;
async function sheet(name, cols, rows, cells, color = bg) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${cols * S}" height="${rows * S}">${defs}<rect width="100%" height="100%" fill="${color}"/>${cells.map((c, i) => `<svg x="${(i % cols) * S}" y="${Math.floor(i / cols) * S}" width="${S}" height="${S}">${typeof c === 'string' ? c : c ? body(c) : ''}</svg>`).join('')}</svg>`;
  await sharp(Buffer.from(svg)).png().toFile(path.join(dir, 'sheets', name + '.png'));
}
const breath = (o = {}) => [{ ...o }, { ...o, sy: 1.03 }, { ...o }, { ...o, sy: 0.98 }], hurt = [{ x: -face * 6, lean: -face * 6 }, { x: -face * 18, lean: -face * 14 }, { x: -face * 12, lean: -face * 8 }, {}];
const attack = (o = {}) => [{ ...o }, { ...o, x: -face * 8, lean: -face * 6 }, { ...o, x: -face * 14, lean: -face * 10, arm: 14 }, { ...o, x: -face * 6, lean: -face * 2, arm: 6 }, { ...o, x: face * 12, lean: face * 8, arm: -10 }, { ...o, x: face * 22, lean: face * 12, arm: -14 }, { ...o, x: face * 14, lean: face * 6 }, { ...o, x: face * 6, lean: face * 2 }, { ...o }];
const orb = (c) => `<circle cx="160" cy="160" r="90" fill="${c}"/><circle cx="135" cy="135" r="34" fill="#fff" fill-opacity=".9"/>`;
const boom = [50, 90, 120, 135].map((r, i) => `<circle cx="160" cy="160" r="${r}" fill="#ffb84d" fill-opacity="${[1, 0.9, 0.6, 0.3][i]}"/>`);
const G = '#00ff00', forms = [];

if (player) {
  const form = (f, o) => ({ id: f, facing: 'right', height: 250, sheets: [
    { name: 'idle', image: `sheets/${f}_idle.png`, grid: [2, 2], dur: [420, 260, 420, 260] }, { name: 'hurt', image: `sheets/${f}_hurt.png`, grid: [2, 2], dur: [80, 100, 140, 120] },
    { name: 'ko', image: `sheets/${f}_ko.png`, grid: [2, 2], dur: [120, 140, 160, 300] }, { name: 'tackle', image: `sheets/${f}_tackle.png`, grid: [3, 3], fps: 9, air: [3, 4] },
    { name: 'ball', image: `sheets/${f}_ball.png`, grid: [3, 3], fps: 9 }, { name: 'orb', image: 'sheets/orb.png', grid: [1, 1], type: 'shot', scale: 0.35 }, { name: 'boom', image: 'sheets/boom.png', grid: [2, 2], type: 'boom', fps: 12 }, ...(o || [])] });
  for (const [f, color] of [[id, '#e08a3c'], [id + 'x', '#c03a4a']]) {
    const c = { color };
    await sheet(`${f}_idle`, 2, 2, breath(c)); await sheet(`${f}_hurt`, 2, 2, hurt.map((h) => ({ ...h, ...c })));
    await sheet(`${f}_ko`, 2, 2, [{ ...c, lean: -20 }, { ...c, lean: -50 }, { ...c, sy: 0.5 }, { ...c, sy: 0.35, sx: 1.2 }]);
    await sheet(`${f}_tackle`, 3, 3, attack(c).map((k, i) => (i === 3 || i === 4 ? { ...k, y: -50 } : k))); await sheet(`${f}_ball`, 3, 3, attack(c));
  }
  await sheet(`${id}x_evolve`, 3, 3, Array.from({ length: 9 }, (_, i) => ({ color: i < 5 ? '#e08a3c' : '#c03a4a', sy: 1 + (i % 2) * 0.05, glow: i === 4 || i === 5 ? 1 : 0 })), G);
  await sheet('orb', 1, 1, [orb('#ff7a2c')], G); await sheet('boom', 2, 2, boom, G);
  forms.push(form(id), form(id + 'x', [{ name: 'evolve', image: `sheets/${id}x_evolve.png`, grid: [3, 3], glow: true, fps: 6 }]));
} else {
  await sheet('idle', 2, 2, breath({ glow: 1 })); await sheet('hurt', 2, 2, hurt); await sheet('rage', 2, 2, breath({ glow: 2, eye: '#f33' }));
  await sheet('enter', 3, 3, Array.from({ length: 9 }, (_, i) => ({ sy: 0.3 + i * 0.0875, glow: 1 }))); await sheet('awaken', 3, 3, Array.from({ length: 9 }, (_, i) => ({ sy: i < 4 ? 1 - i * 0.05 : 1.05, glow: i < 4 ? 0 : 2, eye: i < 4 ? '#222' : '#f33' })));
  await sheet('ko', 3, 3, [...Array.from({ length: 8 }, (_, i) => ({ sy: 1 - i * 0.11, sx: 1 + i * 0.04 })), null]);
  await sheet('ball', 3, 3, attack()); await sheet('claw', 3, 3, attack({ eye: '#f33' })); await sheet('orb', 1, 1, [orb('#7a4fb0')]); await sheet('boom', 2, 2, boom);
  forms.push({ id, facing: 'left', height: 290, sheets: [
    { name: 'idle', image: 'sheets/idle.png', grid: [2, 2], glow: true, dur: [420, 260, 420, 260] }, { name: 'rage', image: 'sheets/rage.png', grid: [2, 2], glow: true, dur: [360, 220, 360, 220] }, { name: 'enter', image: 'sheets/enter.png', grid: [3, 3], glow: true, fps: 8 }, { name: 'awaken', image: 'sheets/awaken.png', grid: [3, 3], glow: true, fps: 6 },
    { name: 'hurt', image: 'sheets/hurt.png', grid: [2, 2], dur: [80, 100, 140, 120] }, { name: 'hurt_big', alias: 'hurt' }, { name: 'ko', image: 'sheets/ko.png', grid: [3, 3], fps: 9, emptyFinalFrame: true },
    { name: 'ball', image: 'sheets/ball.png', grid: [3, 3], fps: 9 }, { name: 'claw', image: 'sheets/claw.png', grid: [3, 3], fps: 9 }, { name: 'orb', image: 'sheets/orb.png', grid: [1, 1], type: 'shot', scale: 0.4 }, { name: 'boom', image: 'sheets/boom.png', grid: [2, 2], type: 'boom', fps: 12 }] });
}
const spec = { id, role: player ? 'player' : 'final', name: { zh: player ? '測試勇者' : '測試魔王', ja: player ? 'テストヒーロー' : 'テストボス' }, forms,
  moves: player ? [{ use: 'light', name: { zh: '測試衝撞', ja: 'テストタックル' }, sheet: 'tackle', hit: 5 }, { use: 'med', name: { zh: '測試光球', ja: 'テストボール' }, sheet: 'ball', hit: 6, shot: ['orb', 4, 6], boom: 'boom' }, { use: 'crit', name: { zh: '測試強力光球', ja: 'テストパワーボール' }, sheet: 'ball', hit: 6, shot: ['orb', 4, 6], boom: 'boom' }, { use: 'fin', name: { zh: '測試終結光球', ja: 'テストフィニッシュ' }, sheet: 'ball', hit: 6, shot: ['orb', 4, 6], boom: 'boom' }]
    : [{ use: '大招', name: { zh: '測試光球', ja: 'テストボール' }, sheet: 'ball', hit: 6, shot: ['orb', 4, 6], boom: 'boom' }, { use: '近身', name: { zh: '測試爪擊', ja: 'テストクロー' }, sheet: 'claw', hit: 4 }],
  traits: player ? [{ name: { zh: '測試回血', ja: 'テストヒール' }, effect: '進化後答對回血：快 4%、中 3%、慢 2% 的最大血量' }] : [], balance: '傷害、血量都跟現有同類角色一樣' };
fs.writeFileSync(path.join(dir, 'INSTRUCTIONS.md'), `# ${spec.name.zh}（演練用的假角色）\n\n這是用幾何圖形做的假資料，用來測試匯入流程，不會上線。圖形簡單是正常的，不用當成瑕疵。\n\n- 出招：前 4 格蓄力，第 5 格（從 0 算是 4）往前打。光球從手射出，第 7 格（從 0 算是 6）飛到。\n${player ? '- 衝撞的第 4、5 格（從 0 算是 3、4）是跳起來的，腳不在地上。\n- 3 連擊進化，第 5 格發光。' : '- 倒地的最後一格是空的，代表消失。\n- 半血覺醒的第 5 格（從 0 算是 4）爆發。\n- 沒有特殊特性。'}\n`);
fs.writeFileSync(path.join(dir, 'spec.json'), JSON.stringify(spec, null, 2));
fs.writeFileSync(path.join(dir, 'READY'), '');
console.log(`✓ 假角色已放進 incoming/${id}/`);
