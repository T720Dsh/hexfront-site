// Browser controller. Player = team A vs AI team B. Only VisibleState reaches the drawing code.
import { Rng, deriveSeed } from '../core/rng.js';
import { ARMIES, STATS, ABILITY } from '../core/data.js';
import { deploy, deployZone, startMatch, resolveTurn } from '../core/resolve.js';
import * as CoreResolve from '../core/resolve.js';
import * as SimMatch from '../sim/match.js';
import { stepKind, dist } from '../core/hex.js';
                                                
import { alive, cpFor, cpCost, legalMoves, canShoot, abilityTargetOk, unitAt } from '../core/rules.js';
import { visibleState, visibleTargetAt,                                     } from '../core/visibility.js';
import { setupMatch, autoDeploy, levelArmy } from '../sim/match.js';
import { TIERS, STYLE_NAME, LEVEL_NAME, levelTitle, tierArmy, TUTORIAL_STEPS, isTutorial } from '../level/tiers.js';
import { plan } from '../ai/ai.js';
import { draw, pickClient, fitCanvas, setStyle, screenPoint, setLogOpen, resetCamera,              center } from './draw.js';
import { buildPlayback, play } from './anim.js';
import { startTutorial, tutorialSeen, isTutorialOpen,                  } from './tutorial.js';
import { setLooks, nameOf } from './draw.js';
import { drawPortrait } from './people.js';
import { renderPanels, enemyInfo, syncPanelHp } from './panels.js';
import { renderTutorialArt } from './tutorial-art.js';
import { playResultFx } from './resultfx.js';
import { attachGestures } from './gestures.js';
import { sfx, unlockAudio, playMusic, setVolumes, getVolumes } from './audio.js';
import { VERSION } from '../../version.js';
import { CHARACTERS, CLASS_NAME, RARITY_NAME, UPCOMING, character, normalize, newRoster, unlockState, buy, setLoadout, grantLevelUnlocks, matchReward, assignLooks,             } from '../campaign/roster.js';
import { newCampaign, recordResult, applyBanners,               } from '../campaign/campaign.js';
import { encodeSave, decodeSave } from '../save/format.js';
import { backupJson as makeBackupJson, parseBackup } from '../save/backup.js';
                                                                   

const $ = (id        ) => document.getElementById(id) ;
const canvas = $('board')                     ; const g = canvas.getContext('2d') ;
let s                   = null; let orders            = []; let stances = new Map                (); let selected                = null; let mode                = null;
let aiRng = new Rng(1);
// Hidden deployment (section 3): the player places every unit before turn 1; the AI has already deployed.
let deploying                                                                                                                                                                                                                       = null;
// Mines: the core API may land later, so it is looked up at runtime (namespace import never fails on a missing export).
                          
const mineApi = CoreResolve                                                                                                                                                               ;
const autoMinesFn = (SimMatch                                                                                         ).autoMines;
function tierMines(tier        )                                  { const t = TIERS[tier - 1]                                                                  ; return { mine: t?.mines ?? 0, enemy: t?.enemyMines ?? 0 }; }
const tierSel = $('tier')                     ;
// Campaign progress lives in localStorage as the section 7.6 checksummed save, base64-encoded.
const SAVE_KEY = 'hexfront.save.v1';
function loadCampaign()           {
  try { const raw = localStorage.getItem(SAVE_KEY); if (!raw) return newCampaign();
    return decodeSave(Uint8Array.from(atob(raw), ch => ch.charCodeAt(0))).campaign                       ; }
  catch { return newCampaign(); } // corrupted or tampered save: start fresh rather than crash
}
function saveCampaign(c          )          {
  const bytes = encodeSave({ schemaVersion: 1, campaign: c         , activeMatch: null, replays: [] });
  let bin = ''; for (const b of bytes) bin += String.fromCharCode(b);
  try { localStorage.setItem(SAVE_KEY, btoa(bin)); return true; } catch { return false; }
}
let focusEnemy                = null; let resultShown = false;
let campaign = loadCampaign(); let recorded = false; let lastReward = 0; let lastUnlocked           = [];
function fillTiers()       {
  tierSel.innerHTML = '';
  TIERS.forEach((t, i) => { const o = document.createElement('option'); o.value = String(i + 1); o.disabled = i + 1 > campaign.unlockedLevel; const tag = TUTORIAL_STEPS[i + 1] ? TUTORIAL_STEPS[i + 1].title : OBJ[t.objective];
    o.textContent = (campaign.cleared.includes(i + 1) ? '✓ ' : i + 1 > campaign.unlockedLevel ? '🔒 ' : '') + levelTitle(i + 1) + ' · ' + tag; tierSel.append(o); });
  tierSel.value = String(Math.min(campaign.unlockedLevel, TIERS.length));
  const grid = $('levelGrid'); grid.innerHTML = '';
  TIERS.forEach((t, i) => { const b = document.createElement('button'); const n = i + 1; b.disabled = n > campaign.unlockedLevel; if (campaign.cleared.includes(n)) b.className = 'done'; if (n === campaign.unlockedLevel) b.className = 'cur';
    const step = TUTORIAL_STEPS[n];
    b.innerHTML = (step ? '教学 ' + n : String(n)) + ' · ' + LEVEL_NAME[i] + '<small>' + (step ? '只教一件事：' + step.title : STYLE_NAME[t.style] + '，' + OBJ[t.objective]) + '，' + (t.width < 11 ? '小地图' : '标准地图') + '，' + t.kinds + ' 兵种</small>';
    b.onclick = () => { tierSel.value = String(n); startGame(); }; grid.append(b); });
}
const NAMES                         = { MOVE: '撤退', ATTACK: '集火', FORTIFY: '固守', ABILITY: '技能', DECOY: '虚张', IDLE: '待命', ADVANCE: '前进', HOLD: '固守', RECALL: '回营' };
const STANCE_TIP                         = { ADVANCE: '默认：自动开火，否则冲向敌方达阵区', HOLD: '原地固守（在己方营地可回血）', RECALL: '退回己方营地，每回合回 1 血' };
const OBJ                         = { ANNIHILATE: '歼灭', CAPTURE: '占领', DECAPITATE: '斩首', CAPTURE_AND_DECAP: '占领+斩首' };

const STANCES           = ['ADVANCE', 'HOLD', 'RECALL'];
// ---- Character roster (仓库): owned characters, coins (军饷) and which character represents each class. ----
const ROSTER_KEY = 'hexfront.roster.v1';
function loadRoster()         {
  try { const raw = localStorage.getItem(ROSTER_KEY); if (!raw) return newRoster();
    return normalize(decodeSave(Uint8Array.from(atob(raw), ch => ch.charCodeAt(0))).campaign                     ); }
  catch { return newRoster(); } // tampered or corrupt: fall back to the starters
}
function saveRoster(r        )          {
  const bytes = encodeSave({ schemaVersion: 1, campaign: r         , activeMatch: null, replays: [] });
  let bin = ''; for (const b of bytes) bin += String.fromCharCode(b);
  try { localStorage.setItem(ROSTER_KEY, btoa(bin)); return true; } catch { return false; }
}
/** Manual backup: one file contains campaign + cosmetic roster, preserving both when a player changes device. */
function backupJson()         { return makeBackupJson(campaign, roster); }
function restoreJson(text        )                                   {
  if (playing || deploying || (s && !s.result)) return { ok: false, message: '进行中的对局不可导入，请先结束对局。' };
  let parsed                                ; try { parsed = parseBackup(text); } catch (e) { return { ok: false, message: '无法恢复：' + (e instanceof Error ? e.message : '文件损坏') }; }
  if (!window.confirm('导入备份将覆盖当前战役与角色仓库，是否继续？')) return { ok: false, message: '已取消导入。' };
  const oldCampaign = campaign, oldRoster = roster;
  try {
    if (!saveCampaign(parsed.campaign) || !saveRoster(parsed.roster)) throw new Error('写入存档失败');
    campaign = parsed.campaign; roster = parsed.roster;
    fillTiers(); return { ok: true, message: '备份已恢复：战役与角色仓库都已载入。' };
  } catch (e) {
    campaign = oldCampaign; roster = oldRoster;
    const restoredCampaign = saveCampaign(oldCampaign), restoredRoster = saveRoster(oldRoster);
    return { ok: false, message: restoredCampaign && restoredRoster ? '无法恢复：写入失败，已恢复原存档。' : '无法恢复：存储不可用，内存进度已保留，但磁盘回滚未能确认。请先导出当前进度，勿关闭页面。' };
  }
}
function downloadBackup()       { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([backupJson()], { type: 'application/json' })); a.download = 'hexfront-backup.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); }
let roster = loadRoster();
// Unit -> character id for my team (team A). Enemies fall back to stable faces from the whole list.
let myLooks = new Map                ();
setLooks(u => u.team === 'A' ? myLooks.get(u.unitId) ?? roster.loadout[u.unitType            ] : undefined);
const vu = (unitId        , unitType          ) => ({ unitId, unitType, team: 'A'         , cell: 0, exposure: 2          });
const cname = (type        , unitId = -1) => nameOf(vu(unitId, type            ));
const crole = (type        ) => CLASS_NAME[type            ] ?? STATS[type            ].name;
let logTurn = -1;
/** Battle log. Entries are grouped under a turn heading so every line stays short and readable. */
function log(msg        , turn         )       {
  const ol = $('log');
  if (turn !== undefined && turn !== logTurn) {
    logTurn = turn;
    const head = document.createElement('li'); head.className = 'log-turn'; head.textContent = '第 ' + turn + ' 回合';
    ol.prepend(head);
  }
  const li = document.createElement('li'); li.textContent = msg; 
  const first = ol.firstElementChild;
  if (first && first.classList.contains('log-turn')) first.after(li); else ol.prepend(li);
  while (ol.children.length > 80) ol.lastChild .remove();
}
function cpLeft()         { if (!s) return 0; let used = 0; for (const o of orders) { const u = s.units.find(x => x.unitId === o.unitId) ; used += cpCost(u, o.action, s, o.targetCell); } return cpFor(s, 'A') - used; }
function stanceOf(id        )         { return stances.get(id) ?? ((s .units.find(x => x.unitId === id)?.stance ?? 'ADVANCE')          ); }
function retreatCells(u                            )           { return legalMoves(s , u).filter(c => stepKind(u.cell, c, 'A') === 'BACK'); }
// ---- Render loop: the board redraws every frame so idle creatures breathe and end zones shimmer. ----
let scene                                                          = null; let playing = false; let skipNow = false;
function drawScene()       { if (!scene) return; draw(g, scene.v, scene.m); scene.post?.(); }
/** Deployment overlay: mine zone (dashed cyan rings) and placed mines, drawn on top of the board. */
function myMineCells(v              )           { const out           = []; v.cells.forEach((c, i) => { if ((c                        ).myMine) out.push(i); }); return out; }
function mineOverlay(zone                 , mines          )       {
  const r = canvas.getBoundingClientRect(); if (!r.width) return;
  const k = canvas.width / r.width; const w = Math.abs(screenPoint(1)[0] - screenPoint(0)[0]) || 40;
  g.save(); g.setTransform(k, 0, 0, k, 0, 0);
  if (zone) { g.strokeStyle = 'rgba(90,209,255,0.95)'; g.lineWidth = 2.5; g.setLineDash([5, 4]); for (const c of zone) { const [x, y] = screenPoint(c); g.beginPath(); g.arc(x, y, w * 0.4, 0, Math.PI * 2); g.stroke(); } g.setLineDash([]); }
  for (const c of mines) {
    const [x, y0] = screenPoint(c); const y = y0 + w * 0.2; const rr = w * 0.15;
    g.strokeStyle = '#1b1b1b'; g.lineWidth = 2;
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 4; g.beginPath(); g.moveTo(x - Math.cos(a) * rr * 1.6, y - Math.sin(a) * rr * 1.6); g.lineTo(x + Math.cos(a) * rr * 1.6, y + Math.sin(a) * rr * 1.6); g.stroke(); }
    g.beginPath(); g.arc(x, y, rr, 0, Math.PI * 2); g.fillStyle = '#3a3a34'; g.fill(); g.strokeStyle = '#5ad1ff'; g.lineWidth = 1.5; g.stroke();
    g.beginPath(); g.arc(x - rr * 0.3, y - rr * 0.3, rr * 0.3, 0, Math.PI * 2); g.fillStyle = '#ff5a3c'; g.fill();
  }
  g.restore();
}
const t0 = performance.now();
// Idle ambience only needs ~12 fps; turn playback runs at full rate in its own loop. Hidden tabs skip drawing.
let lastIdle = 0;
function frame(now        )       { if (scene && !playing && !document.hidden && now - lastIdle >= 83) { lastIdle = now; scene.m.time = (now - t0) / 1000; drawScene(); } requestAnimationFrame(frame); }
requestAnimationFrame(frame);
window.addEventListener('resize', () => { fitCanvas(canvas); });
// ---- Playback speed (1x / 2x / 4x / skip) ----
let speed = 1; try { speed = Number(localStorage.getItem('hexfront.speed')) || 1; } catch { /* storage disabled */ }
function renderSpeed()       {
  const box = $('speed'); box.innerHTML = '';
  for (const k of [1, 2, 4]) { const b = document.createElement('button'); b.textContent = k + '×'; b.className = speed === k ? 'on' : ''; b.title = '回合动画 ' + k + ' 倍速'; b.onclick = () => { speed = k; try { localStorage.setItem('hexfront.speed', String(k)); } catch { /* ignore */ } renderSpeed(); }; box.append(b); }
  const sk = document.createElement('button'); sk.textContent = '跳过'; sk.title = '跳过本回合动画'; sk.disabled = !playing; sk.onclick = () => { skipNow = true; }; box.append(sk);
}
// ---- 连续作战 (auto-continue): after a replay the next turn ends itself unless something needs a decision. ----
const AUTO_KEY = 'hexfront.auto';
let autoOn = true; try { autoOn = localStorage.getItem(AUTO_KEY) !== '0'; } catch { /* storage disabled */ }
let cd                                     = null; let cdRaf = 0; let autoNote = ''; let holdNext = false;
const seenPairs = new Set        (); let warnedRow                = null; const knownFoes = new Set        (); let maxFoes = 0;
/** Kinds of event already announced once this match; repeats only show in the HUD. */
const announced = new Set        ();
function setAutoNote(t        )       { autoNote = t; const el = document.querySelector('#hud .h-auto'); if (el) el.textContent = t; }
function markEndReady()       { const b = document.getElementById('end')                            ; if (b) b.classList.toggle('ready', !b.disabled && !cd && !playing && !!s && !s.result && !deploying); }
function renderAuto()       {
  markEndReady();
  const b = $('autoToggle'); b.textContent = '连续作战 ' + (autoOn ? '开' : '关'); b.className = autoOn ? 'on' : '';
  b.title = autoOn ? '回放后自动进入下一回合，遇到需要决策的情况自动暂停。空格暂停或继续' : '每回合手动结束';
  $('autoBar').classList.toggle('run', !!cd); if (!cd) ($('autoBar').firstElementChild               ).style.width = '0';
  const sel = document.getElementById('autoPlay')                            ; if (sel) sel.value = autoOn ? 'on' : 'off';
}
function setAuto(on         )       { autoOn = on; try { localStorage.setItem(AUTO_KEY, on ? '1' : '0'); } catch { /* ignore */ } if (!on) { stopCountdown(); setAutoNote(''); } renderAuto(); }
function stopCountdown()       { if (cdRaf) cancelAnimationFrame(cdRaf); cdRaf = 0; cd = null; renderAuto(); }
function pauseAuto(reason        )       { stopCountdown(); setAutoNote(reason); }
function startCountdown()       {
  if (!autoOn || !s || s.result || deploying || playing) return;
  setAutoNote('');
  cd = { t0: performance.now(), dur: 1500 / Math.max(1, speed) }; renderAuto(); cdRaf = requestAnimationFrame(cdTick);
}
function cdTick(now        )       {
  if (!cd) return;
  if (document.body.classList.contains('on-start') || isTutorialOpen() || document.hidden) { pauseAuto('已暂停，按空格继续'); return; }
  const k = (now - cd.t0) / cd.dur; ($('autoBar').firstElementChild               ).style.width = Math.min(100, k * 100).toFixed(1) + '%';
  if (k >= 1) { stopCountdown(); void endTurn(); return; }
  cdRaf = requestAnimationFrame(cdTick);
}
/** Situations that need the player: computed from what team A may see (before vs after the turn). */
function decisionReasons(before              , after              , nm                            )           {
  const me = after.viewer; const out           = []; const add = (t        ) => { if (!out.includes(t)) out.push(t); };
  const foes = (x              ) => x.units.filter(u => u.team !== me);
  const mineOf = (x              ) => x.units.filter(u => u.team === me && u.exposure === 2 && u.unitType);
  const fb = foes(before), fa = foes(after);
  // Remembered for the whole match so an enemy flickering in and out of sight does not pause again.
  // Only enemies within 2 cells (one step from contact) need a decision; distant sightings are HUD info, not a stop.
  const near = (c        ) => mineOf(after).some(m => dist(m.cell, c) <= 2);
  // Two pauses in a row are already enough to annoy a player who asked for continuous play:
  // once a kind of event has been announced this match, it is only mentioned in the HUD afterwards.
  const once = (key        , text        ) => { if (!announced.has(key)) { announced.add(key); add(text); } };
  let idNear = false; for (const u of fa) if (u.exposure === 2 && !knownFoes.has(u.unitId)) { knownFoes.add(u.unitId); if (near(u.cell)) idNear = true; }
  const nearNow = fa.filter(u => near(u.cell)).length, nearBefore = fb.filter(u => mineOf(before).some(m => dist(m.cell, u.cell) <= 2)).length;
  if (idNear) once('identified', '附近敌人被识别');
  else if (nearNow > nearBefore) once('appeared', '敌人出现在附近');
  maxFoes = Math.max(maxFoes, fa.length, fb.length);
  for (const e of after.events                                            ) {
    if (e.kind === 'CONTACT') { const k = [e.a, e.b].map(Number).sort((p, q) => p - q).join('-'); if (!seenPairs.has(k)) { seenPairs.add(k); once('contact', '首次接触'); } }
    if (e.kind === 'CLASH') once('clash', '同格遭遇');
    if (e.kind === 'MINE') once('mine', mineOf(before).some(u => u.unitId === e.unitId) ? '我方踩雷' : '敌人踩雷');
    if (e.kind === 'TD_ENTER' && e.team !== me) once('td', '敌方冲入我方达阵区');
  }
  for (const u of mineOf(before)) {
    const a = after.units.find(x => x.unitId === u.unitId && x.team === me);
    if (!a) once('lost', nm(u) + '阵亡');
    else if ((a.hp ?? 0) * 3 <= (a.hpMax ?? 0) && (u.hp ?? 0) * 3 > (u.hpMax ?? 0)) once('hurt', nm(a) + '血量告急');
  }
  if (fa.some(u => u.tdTurn !== undefined && !fb.some(x => x.unitId === u.unitId && x.tdTurn !== undefined))) once('td', '敌方冲入我方达阵区');
  const row = after.nextCollapseRow;
  if (row !== null && row !== warnedRow && mineOf(after).some(u => Math.floor(u.cell / 11) === row)) { warnedRow = row; once('collapse' + row, '第 ' + row + ' 行即将塌陷，我方有单位在上面'); }
  if (after.result) add('对局结束');
  return out;
}
$('autoToggle').onclick = () => setAuto(!autoOn);
// Any click on a unit, button or the board stops the countdown at once; orders already given stay.
document.addEventListener('pointerdown', e => {
  const t = e.target               ;
  if (t.closest('#end, #autoToggle')) return;
  if (cd) pauseAuto('已暂停：按空格继续，或点「结束回合」');
  else if (playing && autoOn && !t.closest('#speed')) { holdNext = true; }
}, { capture: true });
function hudHtml(v              )         {
  if (!s) return '';
  const mine = v.units.filter(u => u.team === 'A' && u.tdTurn !== undefined), theirs = v.units.filter(u => u.team === 'B' && u.tdTurn !== undefined);
  const td = mine.length ? '<span class="h-td goal">我方已达阵，坚守到本回合结束即获胜</span>'
    : theirs.length ? '<span class="h-td warn">敌方冲入我方达阵区，贴身拦截或击退</span>'
    : v.mode === 'FLAG' ? '<span class="h-td goal">击毁敌方帅旗' + (v.units.some(u => u.team === 'B' && u.flag) ? '（已暴露）' : '（贴身才能认出）') + '，或达阵</span>'
    : '<span class="h-td goal">冲入敌方达阵区（远端金色行）即胜，或全歼敌军</span>';
  const warn = s.nextCollapseRow !== null ? '<span class="warn">第 ' + s.nextCollapseRow + ' 行即将塌陷</span>' : '';
  return '<span class="h-turn">回合 ' + s.turn + '/30</span><span class="h-cp">军令 ' + cpLeft() + '/' + cpFor(s, 'A') + '</span>' + td +
    '<span class="h-army">我军 ' + alive(s, 'A').length + '，可见敌 ' + v.units.filter(x => x.team === 'B').length + '</span><span class="h-level">' + levelTitle(Number(tierSel.value)) + '（' + STYLE_NAME[TIERS[Number(tierSel.value) - 1].style] + '）</span>' + warn + '<span class="h-auto">' + autoNote + '</span>';
}
function refresh()       {
  queueMicrotask(markEndReady);
  fitCanvas(canvas);
  if (!s) return;
  if (deploying) return refreshDeploy();
  const v = visibleState(s, 'A', cpFor(s, 'A'), cpFor(s, 'B'));
  const labels = new Map                ();
  for (const u of alive(s, 'A')) { const st = stanceOf(u.unitId); if (st !== 'ADVANCE') labels.set(u.unitId, NAMES[st]); }
  for (const o of orders) labels.set(o.unitId, NAMES[o.action]);
  const m        = { ordered: labels };
  const u = selected !== null ? s.units.find(x => x.unitId === selected) : undefined;
  if (u) {
    m.selected = u.unitId;
    if (mode === 'MOVE') m.moves = retreatCells(u);
    if (mode === 'ATTACK') m.targets = s.cells.map((_, c) => c).filter(c => visibleTargetAt(s , 'A', c) && canShoot(s , u, c));
    if (mode === 'ABILITY') { const ab = ABILITY[u.unitType] ; m.targets = s.cells.map((_, c) => c).filter(c => abilityTargetOk(s , u, ab.id, c, x => visibleTargetAt(s , 'A', x))); }
    if (mode === 'DECOY') m.moves = s.cells.map((_, c) => c).filter(c => s .cells[c].terrain !== 'WALL' && !s .cells[c].collapsed && !unitAt(s , c) && dist(u.cell, c) <= 3);
  }
  const myMines = myMineCells(v);
  scene = { v, m, post: myMines.length ? () => mineOverlay(null, myMines) : undefined }; drawScene();
  $('hud').innerHTML = hudHtml(v);
  renderPanels(v, { selected, focusEnemy, orders: labels, onMine: id => { if (playing || s?.result) return; selected = selected === id ? null : id; focusEnemy = null; mode = null; refresh(); }, onEnemy: id => { focusEnemy = id; selected = null; mode = null; refresh(); } });
  const changed = [...stances].filter(([id, st]) => st !== (s .units.find(x => x.unitId === id)?.stance ?? 'ADVANCE'));
  $('orders').innerHTML = [...orders.map(o => cname(s .units.find(x => x.unitId === o.unitId) .unitType, o.unitId) + '·' + NAMES[o.action]), ...changed.map(([id, st]) => cname(s .units.find(x => x.unitId === id) .unitType, id) + '→' + NAMES[st])].map(t => '<li>' + t + '</li>').join('');
  ($('end')                     ).disabled = !!s.result || playing;
  renderSelection();
  renderResult();
}
function resultReason()         {
  if (!s) return '';
  const tdA = alive(s, 'A').some(u => u.tdTurn !== undefined && s .turn - u.tdTurn >= s .tdHold), tdB = alive(s, 'B').some(u => u.tdTurn !== undefined && s .turn - u.tdTurn >= s .tdHold);
  const flagA = s.units.some(u => u.team === 'A' && u.flag && u.hp <= 0), flagB = s.units.some(u => u.team === 'B' && u.flag && u.hp <= 0);
  if (flagB && s.result === 'A_WIN') return '敌方帅旗被击毁！';
  if (flagA && s.result === 'B_WIN') return '我方帅旗陷落';
  if (tdA && s.result === 'A_WIN') return '达阵成功！我方冲破敌方底线';
  if (tdB && s.result === 'B_WIN') return '敌方达阵：我方底线失守';
  return alive(s, 'B').length === 0 ? '全歼敌军' : alive(s, 'A').length === 0 ? '我军覆没' : s.turn >= 30 ? '第 30 回合按剩余兵力结算' : s.turn >= 20 ? '决战阶段一方溃败' : '达成关卡目标';
}
function renderResult()       {
  const box = $('result');
  if (!s || !s.result || playing) { box.hidden = true; return; }
  if (!recorded) {
    recorded = true; const lvl = Number(tierSel.value); const firstClear = s.result === 'A_WIN' && !campaign.cleared.includes(lvl);
    campaign = recordResult(campaign, s, 'A', lvl); saveCampaign(campaign); const keep = tierSel.value; fillTiers(); tierSel.value = keep;
    lastReward = matchReward(s.result === 'A_WIN', s.result === 'DRAW', lvl, firstClear);
    const g2 = grantLevelUnlocks({ ...roster, coins: roster.coins + lastReward }, campaign.cleared); roster = g2.roster; lastUnlocked = g2.granted.map(c => CLASS_NAME[c.unitType] + '·' + RARITY_NAME[c.rarity] + '外观');
    saveRoster(roster);
  }
  const win = s.result === 'A_WIN', draw2 = s.result === 'DRAW';
  const lostA = s.units.filter(u => u.team === 'A' && u.hp <= 0).length, lostB = s.units.filter(u => u.team === 'B' && u.hp <= 0).length;
  box.hidden = false;
  const stars = win ? 1 + (lostA === 0 ? 1 : 0) + (s.turn <= 12 ? 1 : 0) : 0;
  box.className = win ? 'win' : draw2 ? 'draw' : 'lose';
  const row = (html        , i        ) => '<div class="res-row" style="animation-delay:' + (0.45 + i * 0.18).toFixed(2) + 's">' + html + '</div>';
  box.innerHTML = '<h2>' + (draw2 ? '平局' : win ? '胜利' : '失败') + '</h2>' +
    row('<p>' + resultReason() + ' · 第 ' + s.turn + ' 回合</p>', 0) +
    (win ? row('<div class="stars">' + [0, 1, 2].map(k => '<i class="' + (k < stars ? 'on' : '') + '" style="animation-delay:' + (0.7 + k * 0.22).toFixed(2) + 's">★</i>').join('') + '</div><p><small>胜利 · 零阵亡 · 12 回合内</small></p>', 1) : '') +
    row('<span class="stat">击毁<b data-count="' + lostB + '">0</b></span><span class="stat">损失<b data-count="' + lostA + '">0</b></span><span class="stat">军饷<b data-count="' + lastReward + '">0</b></span>', 2) +
    row('<p>' + (lastUnlocked.length ? '新外观入库：' + lastUnlocked.join('、') + ' · ' : '') + '军饷共 ' + roster.coins + ' · 已解锁第 ' + campaign.unlockedLevel + ' 关</p>', 3) +
    row('<button id="again">再来一局</button>' + (win && Number(tierSel.value) < TIERS.length ? '<button id="nextTier">下一关 ▶</button>' : '') + '<button id="toMenu">主菜单</button>', 4);
  if (!resultShown) { resultShown = true; playResultFx($('game'), win ? 'win' : draw2 ? 'draw' : 'lose'); sfx(win ? 'win' : 'lose'); }
  // count-up numbers
  for (const el of box.querySelectorAll             ('[data-count]')) { const n = Number(el.dataset.count); const t1 = performance.now() + 700; const step = () => { const k = Math.min(1, Math.max(0, (performance.now() - t1) / 600)); el.textContent = String(Math.round(n * k)); if (k < 1) requestAnimationFrame(step); }; requestAnimationFrame(step); }
  $('again').onclick = () => startGame();
  const nx = document.getElementById('nextTier'); if (nx) nx.onclick = () => { tierSel.value = String(Number(tierSel.value) + 1); startGame(); };
  $('toMenu').onclick = () => showMenu('menuMain');
}
/** Deployment view: zone cells highlighted, already-placed units drawn as our own pieces. */
/** Placement feedback (user 2026-12-03): the new unit drops onto its tile over ~220 ms. */
let dropIn                                      = null;
function animateDrop()       {
  const step = (now        ) => { if (!dropIn || !deploying) { dropIn = null; return; } if (now - dropIn.t0 > 260) { dropIn = null; refresh(); return; } refresh(); requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
function refreshDeploy()       {
  if (!s || !deploying) return;
  $('cmdPanel').classList.remove('idle');
  $('result').hidden = true;
  const preview = structuredClone(s);
  preview.units = preview.units.filter(u => u.team === 'B');
  deploy(preview, 'A', deploying.placed);
  myLooks = assignLooks(roster, preview.units.filter(u => u.team === 'A'));
  const v = visibleState(preview, 'A', cpFor(preview, 'A'), 0);
  const free = deploying.zone.filter(c => !deploying .placed.some(p => p.cell === c));
  const dm = deploying.mines, mz = deploying.mineMode ? deploying.mineZone : null;
  const m0        = mz ? {} : { moves: free };
  if (dropIn) { const u = v.units.find(x => x.team === 'A' && x.cell === dropIn .cell); if (u) { const k = Math.min(1, (performance.now() - dropIn.t0) / 220); const [px, py] = screenPoint(u.cell); void px; void py; m0.pose = new Map([[u.unitId, { x: center(u.cell)[0], y: center(u.cell)[1], lift: (1 - k) * (1 - k) * 46, alpha: 0.35 + 0.65 * k }]]); m0.fx = k < 1 ? [{ kind: 'dust', to: center(u.cell), t: k }] : []; } }
  scene = { v, m: m0, post: () => mineOverlay(mz, dm) }; drawScene();
  const next = deploying.types[deploying.placed.length];
  $('hud').innerHTML = '<span class="h-turn">部署阶段，已放置 ' + deploying.placed.length + '/' + deploying.types.length + '</span>' + (s.mode === 'FLAG' ? '<span class="h-td goal">藏好自己的帅旗，找出并击毁敌方帅旗' + (deploying.placed.some(p => p.flag) ? '' : '（未指定时由最靠后的单位携带）') + '</span>' : '<span class="h-td goal">冲入敌方达阵区（远端金色行）即胜</span>') + '<span class="h-level">' + levelTitle(Number(tierSel.value)) + '（' + STYLE_NAME[TIERS[Number(tierSel.value) - 1].style] + '）</span>';
  $('orders').innerHTML = '';
  $('unitinfo').innerHTML = deploying.mineMode ? '布雷模式：点蓝色虚线圈放置或取消地雷（' + dm.length + '/' + deploying.mineCap + '）。敌人踩中会受伤并减速，看不到你的雷' : next ? '点高亮格放置 <b>' + cname(next, deploying.placed.length) + '</b>（HP ' + STATS[next].hp + '，攻 ' + STATS[next].atk + '，射程 ' + STATS[next].rng + '）' : '全部就位，敌人看不到你的部署';
  const box = $('actions'); box.innerHTML = '';
  const undo = document.createElement('button'); undo.textContent = '撤销'; undo.disabled = !deploying.placed.length;
  undo.onclick = () => { deploying .placed.pop(); refresh(); };
  const auto = document.createElement('button'); auto.textContent = '自动补齐';
  auto.onclick = () => { autoFill(); refresh(); };
  if (s.mode === 'FLAG') {
    const fb = document.createElement('button'); fb.textContent = deploying.pickFlag ? '点一名已放置单位…' : '指定帅旗'; fb.className = deploying.pickFlag ? 'on' : '';
    fb.title = '帅旗被击毁即败。不指定则由最靠后的单位携带。敌人只有贴身才能认出帅旗。'; fb.disabled = !deploying.placed.length;
    fb.onclick = () => { deploying .pickFlag = !deploying .pickFlag; refresh(); }; box.append(fb);
  }
  if (deploying.mineCap > 0) {
    const mb = document.createElement('button'); mb.textContent = '布雷 ' + dm.length + '/' + deploying.mineCap; mb.className = deploying.mineMode ? 'on' : '';
    mb.title = '切换布雷模式：在蓝色虚线圈内埋雷，只有你能看到'; mb.onclick = () => { deploying .mineMode = !deploying .mineMode; deploying .pickFlag = false; refresh(); }; box.append(mb);
  }
  const go = document.createElement('button'); go.textContent = '开始作战 ▶'; go.disabled = !!next;
  go.onclick = () => finishDeploy();
  box.append(undo, auto, go);
  ($('end')                     ).disabled = true;
}
function autoFill()       {
  if (!s || !deploying) return;
  const preview = structuredClone(s); preview.units = preview.units.filter(u => u.team === 'B');
  deploy(preview, 'A', deploying.placed);
  const rest = deploying.types.slice(deploying.placed.length);
  deploying.placed.push(...autoDeploy(preview, 'A', rest, deploying.rng));
}
function finishDeploy()       {
  if (!s || !deploying) return;
  if (deploying.mines.length && mineApi.placeMines) {
    // Validate on a copy first so a rejected minefield leaves the deployment untouched.
    const test = structuredClone(s); const e0 = deploy(test, 'A', deploying.placed);
    const e1 = e0 ?? mineApi.placeMines(test, 'A', deploying.mines, deploying.mineCap);
    if (e1) { log('布雷失败：' + e1); $('unitinfo').innerHTML = '<span style="color:#ff8a6c">布雷失败：' + e1 + '</span>，请调整地雷位置'; return; }
  }
  const err = deploy(s, 'A', deploying.placed);
  if (err) { log('部署失败：' + err); return; }
  if (deploying.mines.length && mineApi.placeMines) mineApi.placeMines(s, 'A', deploying.mines, deploying.mineCap);
  applyBanners(campaign, s, 'A');
  const vets = s.units.filter(u => u.team === 'A' && (u.legacyTraits & 1)).length;
  myLooks = assignLooks(roster, s.units.filter(u => u.team === 'A'));
  sfx('turn'); deploying = null; startMatch(s); recorded = false; logTurn = -1;
  { const v0 = visibleState(s, 'A', 0, 0); for (const u of v0.units) if (u.team === 'B' && u.exposure === 2) knownFoes.add(u.unitId); maxFoes = v0.units.filter(u => u.team === 'B').length; }
  log('开战，部队会自动推进和开火' + (vets ? '，' + vets + ' 名老兵归队' : ''), 1);
  refresh();
  // Select one unit first so the tutorial can point at the stance and order buttons.
  if (!tutorialSeen('battle')) { const first = alive(s, 'A')[0]; if (first) { selected = first.unitId; refresh(); } setTimeout(() => startTutorial('battle', tutCtx, () => { selected = null; refresh(); }), 50); }
}
function button(text        , cls        , title        , on            , disabled = false)                    {
  const b = document.createElement('button'); b.textContent = text; b.className = cls; b.title = title; b.disabled = disabled; b.onclick = on; return b;
}
function renderSelection()       {
  const box = $('actions'); box.innerHTML = '';
  // Phone layout hides the command sheet while there is nothing to act on.
  $('cmdPanel').classList.toggle('idle', !deploying && selected === null && focusEnemy === null && orders.length === 0 && stances.size === 0);
  if (!s || s.result) { $('unitinfo').textContent = ''; return; }
  if (playing) { return; }
  if (selected === null && focusEnemy !== null) { $('unitinfo').innerHTML = enemyInfo(visibleState(s, 'A', 0, 0), focusEnemy); return; }
  if (selected === null) { $('unitinfo').innerHTML = '部队按常备指令<b>自动推进、自动开火</b>。点我方单位可改为固守或回营，也可下令撤退、集火。' + (autoOn ? '连续作战已开启：结束一次回合后会自动推进，空格暂停或继续。' : '按空格结束回合。'); return; }
  const u = s.units.find(x => x.unitId === selected) ; const st = STATS[u.unitType];
  const enc = alive(s, 'B').filter(e => dist(e.cell, u.cell) === 1).length;
  $('unitinfo').innerHTML = '<b>' + cname(u.unitType, u.unitId) + '</b>　HP ' + u.hp + '/' + st.hp + '　攻 ' + st.atk + '　防 ' + st.def + '　射程 ' + st.rng + (u.fortifyStacks ? '　固守 ' + u.fortifyStacks : '') + (enc >= 2 ? '　<span style="color:#ff8a6c">被围剿 ×' + enc + '</span>' : '');
  const cur = stanceOf(u.unitId);
  for (const a of STANCES) box.append(button(NAMES[a], 'stance' + (cur === a ? ' cur' : ''), STANCE_TIP[a], () => { stances.set(u.unitId, a); orders = orders.filter(o => o.unitId !== u.unitId); mode = null; selected = null; refresh(); }));
  const prior = orders.find(o => o.unitId === u.unitId); const budget = cpLeft() + (prior ? cpCost(u, prior.action, s, prior.targetCell) : 0);
  const back = retreatCells(u);
  if (back.length) box.append(button('撤退(2)', mode === 'MOVE' ? 'on' : '', '本回合后退一格（敌方半场内）', () => { mode = 'MOVE'; refresh(); }, budget < 2));
  box.append(button('集火(1)', mode === 'ATTACK' ? 'on' : '', '本回合指定射击目标', () => { mode = 'ATTACK'; refresh(); }, budget < 1));
  if (ABILITY[u.unitType] && u.abilityUses < ABILITY[u.unitType] .cap) box.append(button('技能(2)', mode === 'ABILITY' ? 'on' : '', '使用兵种技能', () => { mode = 'ABILITY'; refresh(); }, budget < 2));
  if (s.decoyUsedA < 3) box.append(button('虚张(1)', mode === 'DECOY' ? 'on' : '', '在 3 格内放置假目标', () => { mode = 'DECOY'; refresh(); }, budget < 1));
}
function setOrder(c         )       { sfx('select'); orders = orders.filter(o => o.unitId !== c.unitId); orders.push(c); mode = null; selected = null; refresh(); }
canvas.addEventListener('click', e => {
  if (!s || (s.result && !deploying) || playing) return;
  const r = canvas.getBoundingClientRect(); const cell = pickClient(e.clientX - r.left, e.clientY - r.top);
  if (cell < 0) return;
  if (deploying) {
    const next = deploying.types[deploying.placed.length];
    const hit = deploying.placed.findIndex(x => x.cell === cell);
    if (deploying.mineMode) {
      const k = deploying.mines.indexOf(cell);
      if (k >= 0) deploying.mines.splice(k, 1);
      else if (deploying.mineZone.includes(cell) && deploying.mines.length < deploying.mineCap) { deploying.mines.push(cell); sfx('deploy'); }
      return refresh();
    }
    if (deploying.pickFlag) { if (hit >= 0) { for (const p of deploying.placed) delete p.flag; deploying.placed[hit].flag = true; deploying.pickFlag = false; } return refresh(); }
    if (hit >= 0) { deploying.placed.splice(hit, 1); return refresh(); }  // click a placed unit to pick it back up
    if (next && deploying.zone.includes(cell)) { deploying.placed.push({ unitType: next, cell }); sfx('deploy'); dropIn = { cell, t0: performance.now() }; animateDrop(); }
    return refresh();
  }
  const u = selected !== null ? s.units.find(x => x.unitId === selected) : undefined;
  if (u && mode) {
    if (mode === 'MOVE' && retreatCells(u).includes(cell)) return setOrder({ unitId: u.unitId, action: 'MOVE', targetCell: cell });
    if (mode === 'ATTACK' && visibleTargetAt(s, 'A', cell) && canShoot(s, u, cell)) return setOrder({ unitId: u.unitId, action: 'ATTACK', targetCell: cell });
    if (mode === 'ABILITY') { const ab = ABILITY[u.unitType] ; if (abilityTargetOk(s, u, ab.id, cell, x => visibleTargetAt(s , 'A', x))) return setOrder({ unitId: u.unitId, action: 'ABILITY', abilityId: ab.id, targetCell: cell }); }
    if (mode === 'DECOY' && s.cells[cell].terrain !== 'WALL' && !unitAt(s, cell) && dist(u.cell, cell) <= 3) return setOrder({ unitId: u.unitId, action: 'DECOY', targetCell: cell });
  }
  const mine = alive(s, 'A').find(x => x.cell === cell);
  const foe = !mine ? visibleState(s, 'A', 0, 0).units.find(x => x.team === 'B' && x.exposure === 2 && x.cell === cell) : undefined;
  selected = mine ? mine.unitId : null; focusEnemy = foe ? foe.unitId : null; mode = null; refresh();
});
async function endTurn()                {
  if (!s || s.result || deploying || playing) return;
  stopCountdown(); setAutoNote(''); holdNext = false;
  sfx('turn');
  const before = visibleState(s, 'A', cpFor(s, 'A'), cpFor(s, 'B'));
  const aiOrders = plan(s, 'B', TIERS[Number(tierSel.value) - 1].ai, aiRng, 600);
  const stanceCmds            = [...stances].map(([unitId, action]) => ({ unitId, action }));
  const rep = resolveTurn(s, { A: [...stanceCmds, ...orders], B: aiOrders });
  if (rep.rejected.A.length) log('命令被拒 ' + rep.rejected.A.join(' '), before.turn);
  orders = []; stances = new Map(); selected = null; focusEnemy = null; mode = null;
  // Replay only what team A is allowed to know (redacted events), unit by unit.
  const after = visibleState(s, 'A', cpFor(s, 'A'), cpFor(s, 'B'));
  const pb = buildPlayback(before, after, after.events);
  playing = true; skipNow = false; renderSpeed(); refresh();
  let lastLabel = ''; const beforeMines = myMineCells(before);
  // The strips follow the animation: HP drains as the hit lands, not after the whole replay.
  const liveHp = new Map                ();
  await play(pb, () => speed, (poses, fx, label, units, dead, shake) => {
    const v               = { ...before, units: [...units.values()].filter(u => !dead.has(u.unitId)) };
    draw(g, v, { pose: poses, fx, time: (performance.now() - t0) / 1000, shake });
    if (beforeMines.length) mineOverlay(null, beforeMines);
    for (const [id, p] of poses) if (p.hpShown !== undefined) liveHp.set(id, p.hpShown);
    syncPanelHp(v, liveHp, dead);
    if (label !== lastLabel) { lastLabel = label; $('unitinfo').innerHTML = '<b>回合 ' + before.turn + ' 回放</b>　' + label; }
  }, () => skipNow);
  for (const st of pb.steps) if (!st.label.includes('移动')) log(st.label.replace(/\s+\(.*\)$/, ''), before.turn);
  if (!pb.steps.length) log('双方都没有可见行动', before.turn);
  playing = false; renderSpeed();
  if (s.result) log(s.result === 'A_WIN' ? '我方获胜' : s.result === 'B_WIN' ? '我方战败' : '双方平局', s.turn);
  const reasons = decisionReasons(before, after, x => cname(x.unitType , x.unitId));
  if (autoOn) autoNote = reasons.length ? '自动暂停：' + reasons.join('，') : holdNext ? '已暂停：按空格继续' : '';
  refresh();
  if (autoOn && !reasons.length && !holdNext && !s.result) startCountdown();
}
$('end').onclick = () => { void endTurn(); }; $('clear').onclick = () => { orders = []; stances = new Map(); refresh(); };
document.addEventListener('keydown', e => {
  if (document.body.classList.contains('on-start') || isTutorialOpen()) return;
  if (e.key === 'Escape') { if (playing) skipNow = true; selected = null; mode = null; refresh(); }
  if (e.key === ' ') { e.preventDefault(); if (playing) skipNow = true; else if (autoOn && s && !s.result && !deploying) { if (cd) pauseAuto('已暂停：按空格继续'); else startCountdown(); } else void endTurn(); }
});
// ---- Tutorial: board geometry for the spotlight ----
const tutCtx              = {
  cellRect(cell) {
    if (!s) return null; const r = canvas.getBoundingClientRect(); const [x, y] = screenPoint(cell);
    const w = Math.abs(screenPoint(1)[0] - screenPoint(0)[0]) || 40; return { x: r.left + x - w / 2, y: r.top + y - w * 0.75, w, h: w * 1.05 };
  },
  ownUnitCell() { if (!s) return null; const u = alive(s, 'A')[0]; return u ? u.cell : null; },
  endZoneCells(which) {
    if (!s) return [];
    if (deploying && which === 'mine') return deploying.zone;
    const v = visibleState(s, 'A', 0, 0); const row = which === 'mine' ? v.endRowMine : v.endRowTheirs;
    return s.cells.map((_, i) => i).filter(i => Math.floor(i / 11) === row && s .cells[i].terrain !== 'WALL');
  },
};
$('helpBtn').onclick = () => { if (s) startTutorial(deploying ? 'deploy' : 'battle', tutCtx); };
$('openTutorial').onclick = () => showRules();
$('resetTutorial').onclick = () => { try { localStorage.removeItem('hexfront.tut.deploy'); localStorage.removeItem('hexfront.tut.battle'); } catch { /* ignore */ } ($('resetTutorial')                     ).textContent = '已重置，下局开始时显示'; };
$('exportSave').onclick = downloadBackup;
$('importSave').onchange = async () => { const f = ($('importSave')                    ).files?.[0]; if (!f) return; const msg = restoreJson(await f.text()); ($('saveMsg')               ).textContent = msg.message; };
/** Rules page reachable from the main menu at any time. */
function showRules()       { showMenu('menuRules'); renderTutorialArt(); }
// ---- Menus (Bauhaus) ----
function showMenu(id        )       {
  document.body.classList.add('on-start'); playMusic('MENU');
  for (const m of ['menuMain', 'menuLevels', 'menuSettings', 'menuRoster', 'menuRules']) $(m).hidden = m !== id;
  if (id === 'menuRoster') renderRoster();
  ($('continue')                     ).textContent = s && !s.result ? '继续对局' : '继续战役 · 第 ' + campaign.unlockedLevel + ' 关';
}
/** Teaching levels (user 2026-12-02): each one introduces a single mechanic with its own brief. */
function showLesson(tier        )       {
  const box = $('lesson'); const step = TUTORIAL_STEPS[tier];
  if (!step) { box.hidden = true; return; }
  box.hidden = false;
  box.innerHTML = '<b>教学 ' + tier + '：' + step.title + '</b><p>' + step.brief + '</p><p class="lesson-hint">' + step.hint + '</p>' +
    '<button id="lessonClose" class="bh-btn small">知道了</button>';
  $('lessonClose').onclick = () => { box.hidden = true; fitCanvas(canvas); drawScene(); };
}
function startGame()       {
  document.body.classList.remove('on-start'); resetCamera();
  const tier = Number(tierSel.value); const t = TIERS[tier - 1]; const seed = String(Date.now() % 1000000);
  setStyle(t.style); $('backdrop').className = 'style-' + t.style; playMusic(t.style);
  const gm = (($('gameMode')                     ).value === 'FLAG' ? 'FLAG' : 'CLASSIC')                      ;
  try { localStorage.setItem('hexfront.mode', gm); } catch { /* ignore */ }
  const m = setupMatch({ seed, tier, mode: gm }); s = m.state; aiRng = new Rng(deriveSeed(seed, 22));
  const rd = new Rng(deriveSeed(seed, 33));
  deploy(s, 'B', autoDeploy(s, 'B', levelArmy(m.level), rd, { preferHigh: t.enemyHigh }), m.level.enemyVeteran);
  const tm = tierMines(tier);
  if (tm.enemy > 0 && mineApi.placeMines && autoMinesFn) { const e2 = mineApi.placeMines(s, 'B', autoMinesFn(s, 'B', tm.enemy, rd), tm.enemy); if (e2) console.warn('enemy mines rejected', e2); }
  const mineCap = mineApi.placeMines && mineApi.mineZone ? tm.mine : 0;
  const types = t.fixedArmy ? tierArmy(tier) : ARMIES[($('army')                     ).value                   ];
  deploying = { types: [...types], placed: [], zone: deployZone(s, 'A'), rng: rd, mines: [], mineZone: mineCap ? mineApi.mineZone (s, 'A') : [], mineCap };
  stopCountdown(); autoNote = ''; holdNext = false; seenPairs.clear(); announced.clear(); warnedRow = null; knownFoes.clear(); maxFoes = 0;
  orders = []; stances = new Map(); selected = null; focusEnemy = null; mode = null; playing = false; resultShown = false; $('log').innerHTML = '';
  const lesson = TUTORIAL_STEPS[tier];
  log(levelTitle(tier) + '（' + STYLE_NAME[t.style] + '）' + (lesson ? '：' + lesson.title : '') + '。敌方已暗中部署，请在高亮格摆放部队。', 1);
  showLesson(tier);
  refresh(); renderSpeed();
  // The guided spotlight tour only runs on the very first teaching level; later lessons use their own brief.
  if (tier === 1 && !tutorialSeen('deploy')) setTimeout(() => startTutorial('deploy', tutCtx), 50);
}
$('start').onclick = () => startGame();
$('continue').onclick = () => { if (s && !s.result) { document.body.classList.remove('on-start'); refresh(); } else { tierSel.value = String(Math.min(campaign.unlockedLevel, TIERS.length)); startGame(); } };
$('openLevels').onclick = () => showMenu('menuLevels');
$('openSettings').onclick = () => showMenu('menuSettings');
$('openRoster').onclick = () => showMenu('menuRoster');
// ---- 仓库 (character storage) ----
let rosterFilter                   = 'ALL';
function renderRoster()       {
  $('coins').textContent = '军饷 ' + roster.coins + ' · 已拥有 ' + roster.owned.length + '/' + CHARACTERS.length;
  const tabs = $('rosterTabs'); tabs.innerHTML = '';
  for (const t of ['ALL', ...Object.keys(CLASS_NAME)]                        ) {
    const b = document.createElement('button'); b.textContent = t === 'ALL' ? '全部' : CLASS_NAME[t]; b.className = rosterFilter === t ? 'on' : '';
    b.onclick = () => { rosterFilter = t; renderRoster(); }; tabs.append(b);
  }
  const grid = $('rosterGrid'); grid.innerHTML = '';
  for (const c of CHARACTERS.filter(x => rosterFilter === 'ALL' || x.unitType === rosterFilter)) {
    const st = unlockState(roster, c.id, campaign.cleared); const owned = st.owned; const equipped = roster.loadout[c.unitType] === c.id;
    const card = document.createElement('div'); card.className = 'rc r-' + c.rarity + (owned ? '' : ' locked') + (equipped ? ' eq' : '');
    const cv = document.createElement('canvas'); cv.width = 72; cv.height = 76; drawPortrait(cv, c.id);
    const info = document.createElement('div');
    info.innerHTML = '<b>' + CLASS_NAME[c.unitType] + '</b><small>' + RARITY_NAME[c.rarity] + '外观</small><p>' + c.bio + '</p>';
    const act = document.createElement('button');
    if (owned) { act.textContent = equipped ? '出战中' : '设为出战'; act.disabled = equipped; act.onclick = () => { roster = setLoadout(roster, c.id); saveRoster(roster); renderRoster(); }; }
    else if (st.kind === 'level') { act.textContent = '通关第 ' + st.level + ' 关解锁'; act.disabled = true; }
    else if (st.kind === 'coins') { act.textContent = '军饷 ' + st.cost + ' 招募'; act.disabled = !st.affordable; act.onclick = () => { const n = buy(roster, c.id); if (n) { roster = n; saveRoster(roster); renderRoster(); } }; }
    else { act.textContent = '角色包'; act.disabled = true; }
    card.append(cv, info, act); grid.append(card);
  }
  $('rosterSoon').innerHTML = UPCOMING.map(u => '即将推出：' + u.name + '（' + u.count + ' 名新角色）').join('<br>') + '<br><small>角色只改变外观，不改变属性，联机对战保持公平。</small>';
}
for (const b of document.querySelectorAll('[data-back]')) (b               ).onclick = () => showMenu('menuMain');
$('menuBtn').onclick = () => showMenu('menuMain');
const motion = $('motion')                     ;
try { motion.value = localStorage.getItem('hexfront.motion') ?? 'on'; } catch { /* storage disabled */ }
const applyMotion = () => { document.body.classList.toggle('no-motion', motion.value === 'off'); try { localStorage.setItem('hexfront.motion', motion.value); } catch { /* ignore */ } };
motion.onchange = applyMotion; applyMotion();
try { const gm = localStorage.getItem('hexfront.mode'); if (gm === 'FLAG' || gm === 'CLASSIC') ($('gameMode')                     ).value = gm; } catch { /* ignore */ }
// Battle log on the left: collapsible, remembered across sessions.
function applyLogOpen(open         )       { $('logPanel').classList.toggle('open', open); $('logToggle').textContent = open ? '战报 ◀' : '战报 ▶'; setLogOpen(open); try { localStorage.setItem('hexfront.logOpen', open ? '1' : '0'); } catch { /* ignore */ } fitCanvas(canvas); drawScene(); }
$('logToggle').onclick = () => applyLogOpen(!$('logPanel').classList.contains('open'));
// Phones start with the log collapsed so the board is not covered.
try { const saved = localStorage.getItem('hexfront.logOpen'); applyLogOpen(saved === null ? innerWidth > 760 : saved !== '0'); } catch { applyLogOpen(innerWidth > 760); }
attachGestures(canvas, () => { drawScene(); });
const autoSel = document.getElementById('autoPlay')                            ;
if (autoSel) autoSel.onchange = () => setAuto(autoSel.value !== 'off');
renderAuto();
// Audio needs a user gesture first; every button also gives a soft click.
// Starting audio costs ~270 ms; deferring it lets the tap itself be handled and painted first.
document.addEventListener('pointerdown', () => { setTimeout(unlockAudio, 0); }, { capture: true });
document.addEventListener('keydown', () => unlockAudio(), { capture: true });
document.addEventListener('click', e => { const b = (e.target               ).closest('button'); if (b && !(b                     ).disabled && b.id !== 'end') sfx('click'); }, { capture: true });
for (const k of ['master', 'music', 'sfx']         ) {
  const el = document.getElementById('vol-' + k)                           ; if (!el) continue;
  el.value = String(Math.round(getVolumes()[k] * 100));
  el.oninput = () => { setVolumes({ [k]: Number(el.value) / 100 }); if (k !== 'music') sfx('select'); };
}
const ver = document.getElementById('version'); if (ver) ver.textContent = 'v' + VERSION;
// The website link only makes sense when the game is served from the website's play/ folder.
const site = document.querySelector('.bh-ver a')                            ; if (site && !/\/play\//.test(location.pathname)) site.remove();
fillTiers();
showMenu('menuMain');