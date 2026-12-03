// Online client: never sees GameState. Hints are derived from VisibleState; the server validates every order.
import { STATS, ABILITY,               } from '../core/data.js';
import { neighbors, stepKind, dist } from '../core/hex.js';
import { signPacket } from '../net/schema.js';
import { TIERS, levelTitle } from '../level/tiers.js';
import { draw, pickClient, fitCanvas, setStyle, setLogOpen,            } from './draw.js';
import { buildPlayback, play } from './anim.js';
import { attachGestures } from './gestures.js';
import { sfx, unlockAudio, playMusic } from './audio.js';
import { renderPanels, enemyInfo, syncPanelHp } from './panels.js';
import { nameOf } from './draw.js';
                                                                       
                                                              

const $ = (id        ) => document.getElementById(id) ;
const canvas = $('board')                     ; const g = canvas.getContext('2d') ;
const NAMES                         = { MOVE: '撤退', ATTACK: '集火', FORTIFY: '固守', ABILITY: '技能', DECOY: '虚张', ADVANCE: '前进', HOLD: '固守', RECALL: '回营' };
const STANCES           = ['ADVANCE', 'HOLD', 'RECALL'];
const STANCE_TIP                         = { ADVANCE: '默认：自动开火，否则向敌方底线推进', HOLD: '原地固守（在己方营地可回血）', RECALL: '退回己方营地，每回合回 1 血' };
let stances = new Map                ();
let me                                                      = null;
let v                      = null; let waiting         = []; let orders            = []; let sel                = null; let mode                = null;
let lastTurn = 0; let submitted = false; let lastView                      = null; let playing = false; let skipNow = false; let shownResult = false; let speed = 1;
let animT = 0; let dirty = false; let focusEnemy                = null; let jingled = false; const tStart = performance.now();
                                                                                                                                                                                                                                     
let dep                    = null; let draft                                                         = []; let pickFlag = false;
window.addEventListener('resize', () => { if (fitCanvas(canvas)) { if (dep) renderDeploy(); else render(); } });
TIERS.forEach((_, i) => { const o = document.createElement('option'); o.value = String(i + 1); o.textContent = levelTitle(i + 1); if (i === 10) o.selected = true; ($('tier')                     ).append(o); });

// ---- 连续作战 (auto-continue): once the player has submitted a turn, later turns submit themselves after a short countdown. ----
const AUTO_KEY = 'hexfront.auto';
let autoOn = true; try { autoOn = localStorage.getItem(AUTO_KEY) !== '0'; } catch { /* storage disabled */ }
let armed = false; let cd                                     = null; let cdRaf = 0; let autoNote = ''; let holdNext = false;
const seenPairs = new Set        (); let warnedRow                = null; const knownFoes = new Set        (); let maxFoes = 0;
function renderAuto()       {
  const b = $('autoToggle'); b.textContent = '连续作战 ' + (autoOn ? '开' : '关'); b.className = autoOn ? 'on' : '';
  b.title = autoOn ? '提交一次后，之后每回合倒计时结束自动提交当前指令；遇到需要决策的情况自动暂停。空格暂停或继续' : '每回合手动提交';
  $('autoBar').classList.toggle('run', !!cd); if (!cd) ($('autoBar').firstElementChild               ).style.width = '0';
}
function setAuto(on         )       { autoOn = on; try { localStorage.setItem(AUTO_KEY, on ? '1' : '0'); } catch { /* ignore */ } if (!on) { stopCountdown(); autoNote = ''; } renderAuto(); if (v) render(); }
function stopCountdown()       { if (cdRaf) cancelAnimationFrame(cdRaf); cdRaf = 0; cd = null; renderAuto(); }
function pauseAuto(reason        )       { stopCountdown(); autoNote = reason; if (v) render(); }
function startCountdown()       {
  if (!autoOn || !v || v.result || submitted || playing || dep) return;
  autoNote = ''; cd = { t0: performance.now(), dur: 1500 / Math.max(1, speed) }; renderAuto(); cdRaf = requestAnimationFrame(cdTick);
}
function cdTick(now        )       {
  if (!cd) return;
  if (document.hidden) { pauseAuto('已暂停，按空格继续'); return; }
  const k = (now - cd.t0) / cd.dur; ($('autoBar').firstElementChild               ).style.width = Math.min(100, k * 100).toFixed(1) + '%';
  if (k >= 1) { stopCountdown(); void submit(); return; }
  cdRaf = requestAnimationFrame(cdTick);
}
/** Same pause rules as the offline game, computed only from my redacted views. */
function decisionReasons(before              , after              )           {
  const meT = after.viewer; const out           = []; const add = (t        ) => { if (!out.includes(t)) out.push(t); };
  const foes = (x              ) => x.units.filter(u => u.team !== meT);
  const own = (x              ) => x.units.filter(u => u.team === meT && u.exposure === 2 && u.unitType);
  const fb = foes(before), fa = foes(after);
  // Remembered for the whole match so an enemy flickering in and out of sight does not pause again.
  // Only enemies within 2 cells (one step from contact) need a decision; distant sightings are HUD info, not a stop.
  const near = (c        ) => own(after).some(m => dist(m.cell, c) <= 2);
  let idNear = false; for (const u of fa) if (u.exposure === 2 && !knownFoes.has(u.unitId)) { knownFoes.add(u.unitId); if (near(u.cell)) idNear = true; }
  const nearNow = fa.filter(u => near(u.cell)).length, nearBefore = fb.filter(u => own(before).some(m => dist(m.cell, u.cell) <= 2)).length;
  if (idNear) add('附近敌人被识别');
  else if (nearNow > nearBefore) add('敌人出现在附近');
  maxFoes = Math.max(maxFoes, fa.length, fb.length);
  for (const e of after.events                                            ) {
    if (e.kind === 'CONTACT') { const k = [e.a, e.b].map(Number).sort((p, q2) => p - q2).join('-'); if (!seenPairs.has(k)) { seenPairs.add(k); add('首次接触'); } }
    if (e.kind === 'CLASH') add('同格遭遇');
    if (e.kind === 'MINE') add(own(before).some(u => u.unitId === e.unitId) ? '我方踩雷' : '敌人踩雷');
    if (e.kind === 'TD_ENTER' && e.team !== meT) add('敌方冲入我方达阵区');
  }
  for (const u of own(before)) {
    const a = after.units.find(x => x.unitId === u.unitId && x.team === meT);
    if (!a) add(nameOf(u) + '阵亡');
    else if ((a.hp ?? 0) * 3 <= (a.hpMax ?? 0) && (u.hp ?? 0) * 3 > (u.hpMax ?? 0)) add(nameOf(a) + '血量告急');
  }
  if (fa.some(u => u.tdTurn !== undefined && !fb.some(x => x.unitId === u.unitId && x.tdTurn !== undefined))) add('敌方冲入我方达阵区');
  const row = after.nextCollapseRow;
  if (row !== null && row !== warnedRow && own(after).some(u => Math.trunc(u.cell / 11) === row)) { warnedRow = row; add('第 ' + row + ' 行即将塌陷，我方有单位在上面'); }
  if (after.result) add('对局结束');
  return out;
}
const q = () => '?match=' + me .match + '&team=' + me .team + '&token=' + me .token;
const mine = ()                => v ? v.units.filter(u => u.team === v .viewer && u.exposure === 2 && u.unitType) : [];
const unit = (id        ) => mine().find(u => u.unitId === id);
function cost(u             , a        , target         )         { if (a === 'MOVE' && target !== undefined && stepKind(u.cell, target, v .viewer) === 'BACK') return 2; return a === 'MOVE' ? (((u.statusFlags ?? 0) & 4) ? 2 : 1) : a === 'ABILITY' ? 2 : a === 'ATTACK' || a === 'DECOY' ? 1 : 0; }
function cpLeft()         { let used = 0; for (const o of orders) used += cost(unit(o.unitId) , o.action, o.targetCell); return (v?.cp ?? 0) - used; }
/** Retreat is allowed only while in the enemy half (default rule BEHIND). The server re-validates. */
function canBack(u             )          { const r = Math.trunc(u.cell / 11); return v .viewer === 'A' ? r >= 5 : r <= 3; }
function moves(u             )           {
  return neighbors(u.cell).filter(c => { const k = stepKind(u.cell, c, v .viewer); const cell = v .cells[c];
    return k === 'BACK' && canBack(u) && cell.terrain !== 'WALL' && !cell.collapsed && !mine().some(x => x.cell === c); });
}
function rng(u             )         { return STATS[u.unitType            ].rng + (v .cells[u.cell].terrain === 'HIGH' ? 1 : 0); }
/** Ability target hints from VisibleState only (mirrors rules.abilityTargetOk; the server re-validates). */
function abilityTargets(u             )           {
  const ab = ABILITY[u.unitType            ]; if (!ab) return [];
  const out           = [];
  for (let c = 0; c < v .cells.length; c++) {
    const d = dist(u.cell, c), cell = v .cells[c]; const x = v .units.find(y => y.cell === c);
    if (ab.id === 'BREACH' && d === 1 && cell.terrain === 'WALL') out.push(c);
    else if (ab.id === 'HEAL' && d <= 1 && x && x.team === v .viewer && x.exposure === 2 && (x.hp ?? 0) < (x.hpMax ?? 0) && (x.healReceived ?? 0) < 6) out.push(c);
    else if (ab.id === 'JAM' && d <= STATS.JAM.rng && x && x.unitId !== u.unitId) out.push(c);
    else if (ab.id === 'MARK' && d > 0 && d <= STATS.SCT.vis && x && x.team !== v .viewer) out.push(c);
    else if (ab.id === 'DROP' && d <= 5 && !x && cell.terrain !== 'WALL' && !cell.collapsed && (stepKind(u.cell, c, v .viewer) !== 'BACK')) out.push(c);
  }
  return out;
}
function decoyCells(u             )           {
  if ((v?.decoysLeft ?? 0) <= 0) return [];
  return v .cells.map((_, c) => c).filter(c => { const cell = v .cells[c]; return dist(u.cell, c) <= 3 && cell.terrain !== 'WALL' && !cell.collapsed && !cell.myDecoy && !v .units.some(x => x.cell === c); });
}
function targets(u             )           { return v .units.filter(e => e.team !== v .viewer && dist(u.cell, e.cell) <= rng(u) && dist(u.cell, e.cell) > 0).map(e => e.cell); }

async function poll()                {
  if (!me || playing) return;
  try {
    const r = await (await fetch('/view' + q())).json();
    if (r.error) { $('hud').textContent = '错误：' + r.error; return; }
    if (r.deploy) { $('lobby').hidden = true; const first = !dep; dep = r.deploy; if (first || dep .done) draft = dep .done ? dep .placed : draft; return renderDeploy(); }
    dep = null;
    v = r.view; waiting = r.waitingFor;
    if (v .turn !== lastTurn || (v .result && !shownResult)) {
      const prev = lastView; const turnChanged = v .turn !== lastTurn;
      lastTurn = v .turn; if (turnChanged) { orders = []; stances = new Map(); sel = null; mode = null; submitted = false; stopCountdown(); }
      let autoGo = false;
      if (v .result) shownResult = true;
      // Replay the previous turn from my redacted view only.
      if (prev && prev.turn > 0 && !playing) {
        const pb = buildPlayback(prev, v , v .events); playing = true; skipNow = false;
        const t0 = performance.now();
        const liveHp = new Map                ();
        await play(pb, () => speed, (poses, fx, label, units, dead, shake) => {
          const pv = { ...prev, units: [...units.values()].filter(u => !dead.has(u.unitId)) };
          draw(g, pv, { pose: poses, fx, time: (performance.now() - t0) / 1000, shake });
          for (const [id, p] of poses) if (p.hpShown !== undefined) liveHp.set(id, p.hpShown);
          syncPanelHp(pv, liveHp, dead);
          $('unitinfo').innerHTML = '<b>回合 ' + prev.turn + ' 回放</b> · ' + label;
        }, () => skipNow);
        for (const st of pb.steps) if (!st.label.includes('移动')) log('回合 ' + prev.turn + '：' + st.label);
        playing = false;
        if (autoOn && armed) { const reasons = decisionReasons(prev, v ); autoNote = reasons.length ? '自动暂停：' + reasons.join('，') : holdNext ? '已暂停：按空格继续' : ''; autoGo = turnChanged && !reasons.length && !holdNext && !v .result; }
        holdNext = false;
      }
      if (autoGo) { lastView = v; $('lobby').hidden = true; if (r.rejected?.length) $('wait').textContent = '上回合命令被拒：' + r.rejected.join(' '); render(); startCountdown(); return; }
    }
    lastView = v;
    $('lobby').hidden = true;
    if (r.rejected?.length) $('wait').textContent = '上回合命令被拒：' + r.rejected.join(' ');
    render();
  } catch (e) { if (playing) return; void e; $('hud').textContent = '与服务器断开，正在重试…'; }
}
function stanceOf(u             )         { return stances.get(u.unitId) ?? ((u.stance ?? 'ADVANCE')          ); }
function boardMarks()        {
  const labels = new Map                ();
  for (const x of mine()) { const st = stanceOf(x); if (st !== 'ADVANCE') labels.set(x.unitId, NAMES[st]); }
  for (const o of orders) labels.set(o.unitId, NAMES[o.action]);
  const m        = { ordered: labels, time: animT };
  const u = sel !== null ? unit(sel) : undefined;
  if (u) { m.selected = u.unitId; if (mode === 'MOVE') m.moves = moves(u); if (mode === 'ATTACK') m.targets = targets(u); if (mode === 'ABILITY') m.targets = abilityTargets(u); if (mode === 'DECOY') m.moves = decoyCells(u); }
  return m;
}
function render()       {
  if (!v) return;
  fitCanvas(canvas);
  const labels = new Map                ();
  for (const x of mine()) { const st = stanceOf(x); if (st !== 'ADVANCE') labels.set(x.unitId, NAMES[st]); }
  for (const o of orders) labels.set(o.unitId, NAMES[o.action]);
  const m        = { ordered: labels, time: animT };
  const u = sel !== null ? unit(sel) : undefined;
  if (u) { m.selected = u.unitId; if (mode === 'MOVE') m.moves = moves(u); if (mode === 'ATTACK') m.targets = targets(u); if (mode === 'ABILITY') m.targets = abilityTargets(u); if (mode === 'DECOY') m.moves = decoyCells(u); }
  void m; dirty = true; // drawn by the frame loop: many clicks per frame cost one draw
  const opp = v.viewer === 'A' ? 'B' : 'A';
  const myTd = v.units.find(x => x.team === v .viewer && x.tdTurn !== undefined), theirTd = v.units.find(x => x.team !== v .viewer && x.tdTurn !== undefined);
  const td = myTd ? '★ 我方已达阵，坚守到本回合结束即胜' : theirTd ? '⚠ 敌方冲入我方达阵区！贴身拦截' : v.mode === 'FLAG' ? '揭旗：击毁敌方帅旗' + (v.units.some(x => x.team !== v .viewer && x.flag) ? '（已暴露！）' : '（贴身才能认出）') : '冲入敌方达阵区即胜';
  $('hud').textContent = '我是 ' + v.viewer + ' 方 · 回合 ' + v.turn + '/30 · 军令点 ' + cpLeft() + '/' + v.cp + ' · ' + td + (v.nextCollapseRow !== null ? ' · ⚠第' + v.nextCollapseRow + '行将塌陷' : '');
  if (autoNote) { const sp = document.createElement('span'); sp.className = 'h-auto'; sp.textContent = '　' + autoNote; $('hud').append(sp); }
  renderPanels(v, { selected: sel, focusEnemy, orders: labels, onMine: id => { if (submitted || v .result || playing) return; sel = sel === id ? null : id; focusEnemy = null; mode = null; render(); }, onEnemy: id => { focusEnemy = id; sel = null; mode = null; render(); } });
  $('wait').textContent = v.result ? '' : submitted ? (waiting.includes(opp) ? '已提交，等待对手…' : '结算中…') : (waiting.includes(opp) ? '' : '对手已提交');
  ($('end')                     ).disabled = submitted || !!v.result;
  const changed = [...stances].filter(([id, st]) => unit(id) && st !== (unit(id) .stance ?? 'ADVANCE'));
  $('orders').innerHTML = [...orders.map(o => STATS[unit(o.unitId) .unitType            ].name + '·' + NAMES[o.action]), ...changed.map(([id, st]) => STATS[unit(id) .unitType            ].name + '→' + NAMES[st])].map(t => '<li>' + t + '</li>').join('');
  const box = $('actions'); box.innerHTML = '';
  $('cmdPanel').classList.toggle('idle', !u && focusEnemy === null && orders.length === 0 && stances.size === 0);
  if (u && !submitted) {
    $('unitinfo').innerHTML = '<b>' + nameOf(u) + '</b> · HP ' + u.hp + '/' + u.hpMax;
    const cur = stanceOf(u);
    for (const a of STANCES) { const b = document.createElement('button'); b.textContent = NAMES[a]; b.title = STANCE_TIP[a]; b.className = 'stance' + (cur === a ? ' cur' : '');
      b.onclick = () => { stances.set(u.unitId, a); orders = orders.filter(o => o.unitId !== u.unitId); sel = null; mode = null; render(); }; box.append(b); }
    const acts           = [];
    if (moves(u).length) acts.push('MOVE');
    acts.push('ATTACK');
    const ab = ABILITY[u.unitType            ]; if (ab && (u.abilityUses ?? 0) < ab.cap) acts.push('ABILITY');
    if ((v.decoysLeft ?? 0) > 0) acts.push('DECOY');
    for (const a of acts) { const b = document.createElement('button'); b.textContent = NAMES[a]; if (mode === a) b.className = 'on';
      b.onclick = () => { mode = a; render(); }; box.append(b); }
  } else if (focusEnemy !== null) $('unitinfo').innerHTML = enemyInfo(v, focusEnemy);
  else $('unitinfo').innerHTML = submitted ? '本回合已提交' : '部队按常备指令<b>自动推进、自动开火</b>。点我方单位可改为固守 / 回营，或下令撤退、集火。';
  const res = $('result');
  if (v.result) { res.hidden = false; const win = v.result === (v.viewer + '_WIN'); res.innerHTML = '<h2>' + (v.result === 'DRAW' ? '平局' : win ? '★ 胜利' : '✖ 失败') + '</h2><p>第 ' + v.turn + ' 回合</p>'; }
  if (v.result && !jingled) { jingled = true; sfx(v.result === (v.viewer + '_WIN') ? 'win' : 'lose'); }
  else res.hidden = true;
}
/** Deployment: render a view-shaped board containing only my own draft placements. */
function renderDeploy()       {
  if (!dep || !me) return;
  $('cmdPanel').classList.remove('idle');
  const fake = { viewer: me.team, turn: 0, phase: 'DEPLOY', result: null, cp: 0, enemyCp: 0, capTurnsMine: 0, capTurnsTheirs: 0, decoysLeft: 3,
    depthMine: 0, depthTheirs: 0, depthGoal: 0, depthPointsByCell: dep.cells.map(() => 0),
    cells: dep.cells.map(c => ({ terrain: c.terrain, collapsed: false, isCapturePoint: c.isCapturePoint, capturedBy: null, warned: false, myDecoy: false, seen: true })),
    units: draft.map((d, i) => ({ unitId: i, team: me .team, cell: d.cell, exposure: 2         , unitType: d.unitType, hp: STATS[d.unitType].hp, hpMax: STATS[d.unitType].hp, ...(d.flag ? { flag: true } : {}) })),
    events: [], nextCollapseRow: null, objective: '' }                           ;
  const free = dep.done ? [] : dep.zone.filter(c => !draft.some(d => d.cell === c));
  fitCanvas(canvas); draw(g, fake, { moves: free });
  const next = dep.army.slice().sort().find((t0, i, arr) => draft.filter(d => d.unitType === t0).length < arr.filter(x => x === t0).length);
  $('hud').textContent = '我是 ' + me.team + ' 方 · 部署阶段 · 已放置 ' + draft.length + '/' + dep.army.length + (dep.mode === 'FLAG' ? ' · 揭旗：藏好帅旗' : '') + (dep.opponentDone ? ' · 对手已部署' : ' · 对手部署中');
  $('unitinfo').textContent = dep.done ? '已提交部署，等待对手…' : next ? '下一个：' + STATS[next].name + '（点高亮格放置，点已放单位可收回）' : '全部就位，点「提交部署」。';
  const box = $('actions'); box.innerHTML = '';
  if (!dep.done) {
    const go = document.createElement('button'); go.textContent = '提交部署 ▶'; go.disabled = draft.length !== dep.army.length;
    go.onclick = async () => { const r = await (await fetch('/deploy' + q(), { method: 'POST', body: JSON.stringify({ placements: draft }) })).json(); if (!r.ok) $('wait').textContent = '部署被拒：' + r.codes.join(' '); void poll(); };
    if (dep.mode === 'FLAG') { const fb = document.createElement('button'); fb.textContent = pickFlag ? '点一名已放置单位…' : '指定帅旗'; fb.className = pickFlag ? 'on' : ''; fb.disabled = !draft.length; fb.title = '帅旗被击毁即败；不指定则由最靠后的单位携带'; fb.onclick = () => { pickFlag = !pickFlag; renderDeploy(); }; box.append(fb); }
    box.append(go);
  }
  ($('end')                     ).disabled = true; $('result').hidden = true;
}
function setOrder(c         )       { orders = orders.filter(o => o.unitId !== c.unitId); orders.push(c); sel = null; mode = null; render(); }
canvas.addEventListener('click', e => {
  const r = canvas.getBoundingClientRect(); const cell = pickClient(e.clientX - r.left, e.clientY - r.top);
  if (cell < 0) return;
  if (dep && !dep.done) {
    const hit = draft.findIndex(d => d.cell === cell);
    if (pickFlag) { if (hit >= 0) { for (const d of draft) delete d.flag; draft[hit].flag = true; pickFlag = false; } return renderDeploy(); }
    if (hit >= 0) { draft.splice(hit, 1); return renderDeploy(); }
    const counts = new Map                (); for (const t0 of dep.army) counts.set(t0, (counts.get(t0) ?? 0) + 1);
    for (const d of draft) counts.set(d.unitType, counts.get(d.unitType)  - 1);
    const next = dep.army.find(t0 => (counts.get(t0) ?? 0) > 0);
    if (next && dep.zone.includes(cell)) draft.push({ unitType: next, cell });
    return renderDeploy();
  }
  if (!v || submitted || v.result) return;
  const u = sel !== null ? unit(sel) : undefined;
  if (u && mode === 'MOVE' && moves(u).includes(cell)) return setOrder({ unitId: u.unitId, action: 'MOVE', targetCell: cell });
  if (u && mode === 'ATTACK' && targets(u).includes(cell)) return setOrder({ unitId: u.unitId, action: 'ATTACK', targetCell: cell });
  if (u && mode === 'ABILITY' && abilityTargets(u).includes(cell)) { const ab = ABILITY[u.unitType            ] ; return setOrder({ unitId: u.unitId, action: 'ABILITY', abilityId: ab.id, targetCell: cell }); }
  if (u && mode === 'DECOY' && decoyCells(u).includes(cell)) return setOrder({ unitId: u.unitId, action: 'DECOY', targetCell: cell });
  const own = mine().find(x => x.cell === cell); sel = own ? own.unitId : null; mode = null; render();
});
async function submit()                {
  if (!v || !me || submitted) return;
  stopCountdown(); armed = true; autoNote = ''; holdNext = false;
  const p = signPacket({ protocolVersion: 1, matchId: me.match, turn: v.turn, team: me.team, commands: [...[...stances].map(([unitId, action]) => ({ unitId, action })), ...orders] });
  const r = await (await fetch('/submit' + q(), { method: 'POST', body: JSON.stringify(p) })).json();
  submitted = true; if (!r.ok) $('wait').textContent = '命令被拒（本回合待命）：' + r.codes.join(' ');
  await poll();
}
$('end').onclick = () => { void submit(); }; $('clear').onclick = () => { orders = []; stances = new Map(); render(); };
document.addEventListener('keydown', e => { if (e.key === 'Escape') { sel = null; mode = null; render(); } });
$('create').onclick = async () => {
  const tierN = Number(($('tier')                     ).value); setStyle(TIERS[tierN - 1].style); playMusic(TIERS[tierN - 1].style); $('backdrop').className = 'style-' + TIERS[tierN - 1].style;
  const body = { tier: tierN, armyA: ($('armyA')                     ).value, armyB: ($('armyB')                     ).value, mode: ($('gameMode')                     ).value };
  const create = $('create')                     ; create.disabled = true;
  let m                                                   ;
  try {
    const response = await fetch('/match', { method: 'POST', body: JSON.stringify(body), signal: AbortSignal.timeout(10000) });
    if (!response.ok) throw new Error('service unavailable');
    m = await response.json();
    if (!m.matchId || !m.tokens?.A || !m.tokens?.B) throw new Error('invalid response');
  } catch {
    $('wait').textContent = '联机服务暂不可用。本地便携版和静态官网仅提供单机；请使用已部署对战服务器的入口，或稍后重试。';
    create.disabled = false; return;
  }
  me = { match: m.matchId, team: 'A', token: m.tokens.A };
  // Keep the host credentials in the URL fragment (never sent in an HTTP request) so refresh can rejoin.
  history.replaceState(null, '', '#match=' + m.matchId + '&team=A&token=' + m.tokens.A + '&style=' + TIERS[tierN - 1].style);
  const url = location.origin + location.pathname + '#match=' + m.matchId + '&team=B&token=' + m.tokens.B;
  ($('inviteUrl')                    ).value = url + '&style=' + TIERS[tierN - 1].style; $('invite').hidden = false; $('topbar').append($('invite')); void poll();
};
const h = new URLSearchParams(location.hash.slice(1));
const st = h.get('style'); if (st && /^(CLASSICAL|CHINESE|PERSIAN|BAROQUE|GOTHIC|MEGA)$/.test(st)) { setStyle(st); $('backdrop').className = 'style-' + st; document.addEventListener('pointerdown', () => playMusic(st), { once: true }); }
if (h.get('match') && h.get('token') && (h.get('team') === 'A' || h.get('team') === 'B')) { me = { match: h.get('match') , team: h.get('team')        , token: h.get('token')  }; $('lobby').hidden = true; void poll(); }
// Pasting another invite link into an open tab changes only the hash: reload so the new credentials apply.
window.addEventListener('hashchange', () => location.reload());
setInterval(() => { void poll(); }, 1000);
attachGestures(canvas, () => { dirty = true; if (dep) renderDeploy(); });
document.addEventListener('pointerdown', () => { unlockAudio(); }, { capture: true });
document.addEventListener('keydown', () => { unlockAudio(); }, { capture: true });
document.addEventListener('click', e => { const b = (e.target               ).closest('button'); if (b && !(b                     ).disabled) sfx('click'); }, { capture: true });
// Battle log (left, collapsible): one line per replayed step.
function log(msg        )       { const li = document.createElement('li'); li.textContent = msg; const ol = $('log'); ol.prepend(li); while (ol.children.length > 60) ol.lastChild .remove(); }
function applyLogOpen(open         )       { $('logPanel').classList.toggle('open', open); $('logToggle').textContent = open ? '战报 ◀' : '战报 ▶'; setLogOpen(open); dirty = true; }
$('logToggle').onclick = () => applyLogOpen(!$('logPanel').classList.contains('open'));
applyLogOpen(innerWidth > 760);
let lastIdle = 0;
function loop(now        )       { if (v && !playing && !dep && (dirty || (!document.hidden && now - lastIdle >= 83))) { dirty = false; lastIdle = now; animT = (now - tStart) / 1000; draw(g, v, boardMarks()); } requestAnimationFrame(loop); }
requestAnimationFrame(loop);
$('autoToggle').onclick = () => setAuto(!autoOn); renderAuto();
document.addEventListener('pointerdown', e => {
  const t = e.target               ; if (t.closest('#end, #autoToggle')) return;
  if (cd) pauseAuto('已暂停：按空格继续，或点「提交命令」'); else if (playing && autoOn && armed) holdNext = true;
}, { capture: true });
document.addEventListener('keydown', e => {
  if (e.key !== ' ' || playing || dep || !v || v.result || submitted) return;
  const tag = (e.target               ).tagName; if (tag === 'INPUT' || tag === 'SELECT') return;
  e.preventDefault();
  if (!autoOn) return;
  if (cd) pauseAuto('已暂停：按空格继续'); else startCountdown();
});
document.addEventListener('keydown', e => { if (e.key === ' ' && playing) { e.preventDefault(); skipNow = true; } if (e.key === '1' || e.key === '2' || e.key === '4') speed = Number(e.key); });
