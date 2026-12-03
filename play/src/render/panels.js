// Unit panels (user 2026-11-30): enemy strip at the top, my strip at the bottom. Each card shows a pixel
// portrait, the class, an HP bar and status chips. Unidentified enemies are '?' cards, fallen ones are
// crossed out. Clicking my card selects that unit (same as clicking it on the board); clicking an enemy
// card shows what is currently known about it. Reads VisibleState only.
import { drawPerson } from './people.js';
import { lookOf } from './draw.js';
import { CLASS_NAME } from '../campaign/roster.js';
import { dist } from '../core/hex.js';
                                                                       
                                                

const STANCE                         = { HOLD: '固守', RECALL: '回营' };
const ROMAN = ['Ⅰ', 'Ⅱ', 'Ⅲ', 'Ⅳ', 'Ⅴ', 'Ⅵ', 'Ⅶ', 'Ⅷ', 'Ⅸ', 'Ⅹ', 'Ⅺ', 'Ⅻ'];
/** Roman ordinals for units of the same team and class (user 2026-12-02). A class with a single unit
 *  gets no number; beyond Ⅻ it falls back to digits. Keyed by unitId, ordered by unitId so it is stable. */
export function unitNumerals(units                                                       )                      {
  const groups = new Map                  ();
  for (const u of units) {
    if (!u.unitType) continue;
    const key = u.team + ':' + u.unitType;
    const list = groups.get(key) ?? []; list.push(u.unitId); groups.set(key, list);
  }
  const out = new Map                ();
  for (const ids of groups.values()) {
    if (ids.length < 2) continue;
    ids.sort((a, b) => a - b);
    ids.forEach((id, i) => out.set(id, ROMAN[i] ?? String(i + 1)));
  }
  return out;
}
                                                                                                                                                                         
                                                                                         
                                                                
/** Status chips for one visible unit: [label, css class]. */
export function chips(v              , u             )                     {
  const out                     = []; const f = u.statusFlags ?? 0;
  if (f & 1) out.push(['致盲', 'bad']); if (f & 4) out.push(['减速', 'bad']); if (f & 8) out.push(['接触', 'warn']);
  if (f & 2) out.push(['伪装', 'info']);
  const enc = v.units.filter(e => e.team !== u.team && e.exposure === 2 && dist(e.cell, u.cell) === 1).length;
  if (enc >= 2) out.push(['被围剿×' + enc, 'bad']);
  if ((u.fortifyStacks ?? 0) > 0) out.push(['盾' + u.fortifyStacks, 'info']);
  if (u.team === v.viewer && u.stance && STANCE[u.stance]) out.push([STANCE[u.stance], 'info']);
  if (u.tdTurn !== undefined) out.push(['达阵中', u.team === v.viewer ? 'good' : 'bad']);
  if (u.flag) out.push(['帅旗', u.team === v.viewer ? 'warn' : 'bad']);
  return out;
}
const portraitCache = new Map                           ();
function portrait(id        , team           )                    {
  const key = id + team; let c = portraitCache.get(key);
  if (!c) { c = document.createElement('canvas'); c.width = 44; c.height = 46; const g = c.getContext('2d') ; g.imageSmoothingEnabled = false; drawPerson(g, id, 22, 45, { team, px: 2, frame: 0 }); portraitCache.set(key, c); }
  const out = document.createElement('canvas'); out.width = c.width; out.height = c.height; out.getContext('2d') .drawImage(c, 0, 0); return out;
}
function hpFill(hp        , max        , mine         )                                  {
  const k = max ? Math.max(0, Math.min(1, hp / max)) : 0;
  return { pct: Math.round(k * 100), colour: k <= 1 / 3 ? '#ff5a3c' : mine ? '#7fd36b' : '#ffb347' };
}
function hpBar(hp        , max        , mine         )              {
  const b = document.createElement('i'); b.className = 'hpb';
  const f = hpFill(hp, max, mine);
  b.innerHTML = '<i style="width:' + f.pct + '%;background:' + f.colour + '"></i><span>' + hp + '/' + max + '</span>';
  return b;
}
/** Updates the bars in place so playback does not rebuild the DOM every animation frame. */
export function syncPanelHp(v              , hp                     , dead             )       {
  for (const bar of document.querySelectorAll             ('.uc[data-unit]')) {
    const id = Number(bar.dataset.unit); const u = v.units.find(x => x.unitId === id); if (!u) continue;
    const shown = Math.max(0, Math.round(hp.get(id) ?? u.hp ?? 0));
    const fill = bar.querySelector             ('.hpb > i'), label = bar.querySelector             ('.hpb > span');
    const f = hpFill(shown, u.hpMax ?? 0, u.team === v.viewer);
    if (fill) { fill.style.width = f.pct + '%'; fill.style.background = f.colour; }
    if (label) label.textContent = shown + '/' + (u.hpMax ?? 0);
    bar.classList.toggle('downed', dead.has(id) || shown <= 0);
  }
}
function card(v              , u             , mine         , o           , numeral         )              {
  const el = document.createElement('button'); el.className = 'uc ' + (mine ? 'mine' : 'foe') + (o.selected === u.unitId || o.focusEnemy === u.unitId ? ' sel' : '');
  el.dataset.unit = String(u.unitId);
  el.append(portrait(lookOf(u), u.team));
  const box = document.createElement('div'); box.className = 'uc-body';
  const name = document.createElement('b'); name.textContent = CLASS_NAME[u.unitType            ] ?? '?';
  if (numeral) { const n = document.createElement('i'); n.className = 'uc-num'; n.textContent = numeral; name.append(n); }
  const shownHp = o.hpOverride?.get(u.unitId) ?? u.hp ?? 0;
  box.append(name, hpBar(Math.max(0, Math.round(shownHp)), u.hpMax ?? 0, mine));
  if (o.deadOverride?.has(u.unitId) || shownHp <= 0) el.classList.add('downed');
  const cs = document.createElement('div'); cs.className = 'chips';
  const ord = o.orders.get(u.unitId); if (ord) { const c = document.createElement('em'); c.className = 'ord'; c.textContent = ord; cs.append(c); }
  for (const [t, cls] of chips(v, u)) { const c = document.createElement('em'); c.className = cls; c.textContent = t; cs.append(c); }
  box.append(cs); el.append(box);
  el.onclick = () => mine ? o.onMine(u.unitId) : o.onEnemy(o.focusEnemy === u.unitId ? null : u.unitId);
  return el;
}
function mystery(label        , cls        , title        )              {
  const el = document.createElement('div'); el.className = 'uc ' + cls; el.title = title;
  el.innerHTML = '<span class="q">' + label + '</span><div class="uc-body"><b>' + (cls === 'dead' ? '已击毁' : '未知') + '</b><small>' + title + '</small></div>';
  return el;
}
/** Re-renders both strips. Cheap: portraits are cached, the DOM is rebuilt only when called. */
export function renderPanels(v              , o           )       {
  const ally = document.getElementById('allyBar'), foe = document.getElementById('enemyBar'); if (!ally || !foe) return;
  ally.innerHTML = ''; foe.innerHTML = '';
  const numerals = unitNumerals(v.units.filter(u => u.exposure === 2 && u.unitType));
  const mine = v.units.filter(u => u.team === v.viewer && u.exposure === 2 && u.unitType).sort((a, b) => a.unitId - b.unitId);
  for (const u of mine) ally.append(card(v, u, true, o, numerals.get(u.unitId)));
  const known = v.units.filter(u => u.team !== v.viewer && u.exposure === 2 && u.unitType && !u.decoy).sort((a, b) => a.unitId - b.unitId);
  for (const u of known) foe.append(card(v, u, false, o, numerals.get(u.unitId)));
  const unknown = Math.max(0, v.enemyAlive - known.length);
  for (let i = 0; i < unknown; i++) foe.append(mystery('?', 'unk', '尚未发现'));
  for (let i = 0; i < v.enemyTotal - v.enemyAlive; i++) foe.append(mystery('✖', 'dead', '已击毁'));
}
/** Text for the info box when an enemy card is clicked. */
export function enemyInfo(v              , id        )         {
  const u = v.units.find(x => x.unitId === id); if (!u || !u.unitType) return '这个敌人已离开视野。';
  const cs = chips(v, u).map(c => c[0]).join('，');
  const n = unitNumerals(v.units.filter(x => x.exposure === 2 && x.unitType)).get(u.unitId);
  return '<b>敌方' + (CLASS_NAME[u.unitType            ] ?? '') + (n ? ' ' + n : '') + '</b>　HP ' + u.hp + '/' + u.hpMax + (cs ? '　' + cs : '') + '<br><small>以上是当前已知情报</small>';
}
