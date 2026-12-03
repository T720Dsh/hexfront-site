// Section 4.2 Score_easy and 4.3 V_normal. AI reads ONLY VisibleState-equivalent data.
import { STATS, ABILITY } from '../core/data.js';
import { dist, rowOf, stepKind, neighbors as neighborsOf } from '../core/hex.js';
import { alive, other, cpCost, damage, canShoot, legalMoves, rangeOf, abilityTargetOk } from '../core/rules.js';
import { expOf, visibleTargetAt, seenBy } from '../core/visibility.js';
                                                                       
                                                
import { depthPoints } from '../core/depth.js';

                                                                                              
export const EASY          = { kill: 10, dmg: 4, risk: 3, adv: 2, cap: 3 };

/** What 'me' believes is at a cell: E2 => real stats, E1/decoy => rifleman baseline. */
export function believed(s           , me      , cell        )                                                     {
  const u = alive(s, other(me)).find(x => x.cell === cell);
  if (u && expOf(u, me) === 2) return { type: u.unitType, hp: u.hp, real: u };
  if (visibleTargetAt(s, me, cell)) return { type: 'RIF', hp: STATS.RIF.hp, real: u };
  return null;
}
/** Expected damage when the believed target is a stand-in: score against the stand-in, never peek. */
function estDamage(s           , a      , cell        , b                                             )         {
  const stand       = { ...(b.real ?? a), unitType: b.type, hp: b.hp, cell, team: other(a.team), fortifyStacks: b.real && expOf(b.real, a.team) === 2 ? b.real.fortifyStacks : 0, statusFlags: 0, legacyTraits: 0 }        ;
  return damage(s, a, stand);
}
function threatAt(s           , me      , cell        )         {
  let t = 0;
  for (const e of alive(s, other(me))) {
    if (expOf(e, me) === 0) continue;
    const r = expOf(e, me) === 2 ? rangeOf(s, e) : 2;
    if (dist(e.cell, cell) <= r + 1) t++;
  }
  return t;
}
/** Directed distance (forward/lateral steps only) from every cell to the enemy back row. */
const distCache = new WeakMap                                  ();
export function progressMap(s           , team      )           {
  let m = distCache.get(s); if (!m) { m = new Map(); distCache.set(s, m); }
  const key = team + s.turn + ':' + s.collapsedRows;
  const hit = m.get(key); if (hit) return hit;
  const d = new Array(s.cells.length).fill(99); const q           = [];
  for (let i = 0; i < s.cells.length; i++) if (s.cells[i].terrain !== 'WALL' && !s.cells[i].collapsed && rowOf(i) === (team === 'A' ? 8 : 0)) { d[i] = 0; q.push(i); }
  while (q.length) {
    const y = q.shift() ;
    for (const x of neighborsOf(y)) {
      if (s.cells[x].terrain === 'WALL' || s.cells[x].collapsed || d[x] <= d[y] + 1) continue;
      const k = stepKind(x, y, team); if (k !== 'FWD' && k !== 'LAT') continue;
      d[x] = d[y] + 1; q.push(x);
    }
  }
  m.set(key, d); return d;
}
function nearestKnownEnemy(s           , me      , cell        )         {
  let best = 99;
  for (const e of alive(s, other(me))) if (expOf(e, me) > 0) best = Math.min(best, dist(e.cell, cell));
  return best;
}
export function candidates(s           , u      )            {
  const out            = [{ unitId: u.unitId, action: 'FORTIFY' }];
  for (const m of legalMoves(s, u)) out.push({ unitId: u.unitId, action: 'MOVE', targetCell: m });
  for (let c = 0; c < s.cells.length; c++) if (dist(u.cell, c) <= rangeOf(s, u) && visibleTargetAt(s, u.team, c) && canShoot(s, u, c)) out.push({ unitId: u.unitId, action: 'ATTACK', targetCell: c });
  const ab = ABILITY[u.unitType];
  if (ab && u.abilityUses < ab.cap) {
    if (ab.id === 'MARK') for (const e of alive(s, other(u.team))) if (expOf(e, u.team) === 1 && dist(u.cell, e.cell) <= STATS.SCT.vis) out.push({ unitId: u.unitId, action: 'ABILITY', abilityId: 'MARK', targetCell: e.cell });
    if (ab.id === 'HEAL') for (const f of alive(s, u.team)) if (dist(u.cell, f.cell) <= 1 && f.hp <= STATS[f.unitType].hp - 2 && f.healReceived < 6) out.push({ unitId: u.unitId, action: 'ABILITY', abilityId: 'HEAL', targetCell: f.cell });
    if (ab.id === 'INFILTRATE') {
      for (const e of alive(s, other(u.team))) {
        if (expOf(e, u.team) < 2) continue;
        for (const n of neighborsOf(e.cell)) if (abilityTargetOk(s, u, 'INFILTRATE', n, () => true)) out.push({ unitId: u.unitId, action: 'ABILITY', abilityId: 'INFILTRATE', targetCell: n });
      }
    }
    if (ab.id === 'JAM') {
      // Blind a visible enemy shooter in range, or disguise an exposed friendly next to the front.
      for (const x of alive(s, other(u.team))) if (expOf(x, u.team) >= 1 && dist(u.cell, x.cell) <= STATS.JAM.rng) out.push({ unitId: u.unitId, action: 'ABILITY', abilityId: 'JAM', targetCell: x.cell });
      for (const f of alive(s, u.team)) if (f.unitId !== u.unitId && dist(u.cell, f.cell) <= STATS.JAM.rng && expOf(f, other(u.team)) === 2 && threatAt(s, u.team, f.cell) > 0) out.push({ unitId: u.unitId, action: 'ABILITY', abilityId: 'JAM', targetCell: f.cell });
    }
  }
  // Decoy: a fake silhouette on an empty passable cell ahead, at most 3 per match.
  const decoysUsed = u.team === 'A' ? s.decoyUsedA : s.decoyUsedB;
  if (decoysUsed < 3 && (u.unitType === 'SCT' || u.unitType === 'JAM' || u.unitType === 'CMD')) {
    for (const c of neighborsOf(u.cell)) if (s.cells[c].terrain !== 'WALL' && !s.cells[c].collapsed && !s.cells[c].decoyOwner && !s.units.some(x => x.hp > 0 && x.cell === c) && stepKind(u.cell, c, u.team) === 'FWD') out.push({ unitId: u.unitId, action: 'DECOY', targetCell: c });
  }
  return out;
}
export function scoreEasy(s           , u      , c         , w          = EASY)         {
  const me = u.team; let sc = 0;
  if (c.action === 'ATTACK') {
    const b = believed(s, me, c.targetCell ); if (!b) return -99;
    const d = estDamage(s, u, c.targetCell , b);
    sc += (d >= b.hp ? w.kill : 0) * 10 + w.dmg * Math.floor(d * 100 / STATS[b.type].hp) / 10 + 45; // a visible legal shot must outrank a one-step advance (~20-34)
  } else if (c.action === 'MOVE') {
    const t = c.targetCell ; const pm = progressMap(s, me);
    const back = stepKind(u.cell, t, me) === 'BACK';
    if (back) {
      // Retreat only to re-engage: worth it when a known enemy sits behind us and we close the gap.
      const behindFoes = alive(s, other(me)).filter(x => expOf(x, me) > 0 && (me === 'A' ? rowOf(x.cell) < rowOf(u.cell) : rowOf(x.cell) > rowOf(u.cell)));
      if (!behindFoes.length) return -50;
      const d0 = Math.min(...behindFoes.map(x => dist(x.cell, u.cell))), d1 = Math.min(...behindFoes.map(x => dist(x.cell, t)));
      sc += d1 < d0 ? 14 + (d1 <= 2 ? 10 : 0) : -30;
    } else sc += w.adv * 10 * (pm[u.cell] - pm[t]);
    // Rear-line scoring: value the per-turn points this cell will earn (capped so it never dwarfs a kill).
    sc += Math.min(40, (depthPoints(s, me, t) - depthPoints(s, me, u.cell)) * 5 + depthPoints(s, me, t) * 2);
    const ne0 = nearestKnownEnemy(s, me, u.cell), ne1 = nearestKnownEnemy(s, me, t);
    if (ne1 < ne0 && ne1 <= 6) sc += 8 + (s.turn >= 20 ? 10 : 0);
    if (s.cells[t].isCapturePoint || s.cells.some((x, i) => x.isCapturePoint && dist(i, t) <= 1)) sc += w.cap * 10;
    sc -= w.risk * threatAt(s, me, t) * STATS[u.unitType].cost / (s.turn >= 20 ? 3 : 1);
    if (s.nextCollapseRow !== null && rowOf(t) === s.nextCollapseRow) sc -= 200;
    if (s.cells[t].terrain === 'COVER' || s.cells[t].terrain === 'HIGH') sc += 6;
  } else if (c.action === 'FORTIFY') {
    // Fortify only pays when someone can actually shoot us next turn (C2-S1 keeps it from being free stalling).
    const threatened = threatAt(s, me, u.cell) > 0;
    sc += threatened ? (u.fortifyStacks >= 2 ? -4 : 6) : -6;
    if (s.nextCollapseRow !== null && rowOf(u.cell) === s.nextCollapseRow) sc -= 200;
  } else if (c.action === 'ABILITY') {
    if (c.abilityId === 'JAM') {
      const t = s.units.find(x => x.hp > 0 && x.cell === c.targetCell);
      if (t && t.team !== me) sc += 14 + (expOf(t, me) === 2 ? STATS[t.unitType].atk * 3 : 4);
      else if (t) sc += 16 + STATS[t.unitType].cost * 2;
    } else sc += c.abilityId === 'HEAL' ? 25 : c.abilityId === 'MARK' ? 18 : 10;
  } else if (c.action === 'DECOY') {
    // Worth it only early, while the enemy still has to guess the front.
    sc += s.turn <= 12 && threatAt(s, me, c.targetCell ) === 0 ? 11 : -20;
  }
  return sc;
}
/** Pick the best affordable command per unit, highest scores first, within CP. */
export function greedyPlan(s           , me      , cp        , score                                 )            {
  const opts                                            = [];
  for (const u of alive(s, me)) {
    let best                                   = null;
    for (const c of candidates(s, u)) { const v = score(u, c); if (!best || v > best.v) best = { c, v }; }
    if (best) opts.push({ ...best, cost: cpCost(u, best.c.action, s, best.c.targetCell) });
  }
  opts.sort((a, b) => b.v - a.v || a.c.unitId - b.c.unitId);
  const plan            = []; let left = cp;
  for (const o of opts) { if (o.cost <= left) { plan.push(o.c); left -= o.cost; } else if (o.c.action !== 'FORTIFY') plan.push({ unitId: o.c.unitId, action: 'FORTIFY' }); }
  return plan;
}
export function evaluate(s           , me      )         {
  let v = 0;
  for (const u of alive(s, me)) v += STATS[u.unitType].cost * 10 * u.hp / STATS[u.unitType].hp | 0;
  for (const u of alive(s, other(me))) { const e = expOf(u, me); v -= e === 2 ? (STATS[u.unitType].cost * 10 * u.hp / STATS[u.unitType].hp | 0) : 25; }
  v += 5 * ((me === 'A' ? s.capTurnsA - s.capTurnsB : s.capTurnsB - s.capTurnsA));
  v += 2 * (me === 'A' ? s.depthA - s.depthB : s.depthB - s.depthA);
  for (const u of alive(s, me)) if (expOf(u, other(me)) === 2 && seenBy(s, other(me), u.cell)) v -= 8;
  return v;
}
