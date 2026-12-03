// Standing orders (user decision 2026-11-29): players no longer order every unit every turn.
// Each unit keeps a stance; units without an explicit command act automatically from it:
//   ADVANCE  default. Fire at the best visible target in range, otherwise step toward the enemy back row.
//   HOLD     stay and fortify.
//   RECALL   walk back toward the own camp (deploy rows) and recover 1 HP per turn there.
// Explicit one-turn commands still exist: MOVE (a back step = 撤退), ATTACK (pick a target), ABILITY, DECOY.
// Automatic actions use only what the team can see, so they never leak hidden information.
import { STATS } from './data.js';
import { enemyBackRow } from './depth.js';
import { dist, neighbors, rowOf, stepKind, mirror180 } from './hex.js';
import { alive, other, canShoot, damage, legalMoves, unitAt, enemyAt } from './rules.js';
import { expOf, visibleTargetAt } from './visibility.js';
                                                                         

export const STANCE_ACTIONS                      = new Set        (['ADVANCE', 'HOLD', 'RECALL']);
                                                   

/** Directed step distance (forward/lateral only) from each cell to the enemy back row. */
export function progressDistance(s           , team      )           {
  const d = new Array(s.cells.length).fill(99); const q           = [];
  const goal = enemyBackRow(s, team);
  for (let i = 0; i < s.cells.length; i++) if (s.cells[i].terrain !== 'WALL' && !s.cells[i].collapsed && rowOf(i) === goal) { d[i] = 0; q.push(i); }
  for (let h = 0; h < q.length; h++) {
    const y = q[h];
    for (const x of neighbors(y)) {
      if (s.cells[x].terrain === 'WALL' || s.cells[x].collapsed || d[x] <= d[y] + 1) continue;
      const k = stepKind(x, y, team); if (k !== 'FWD' && k !== 'LAT') continue;
      d[x] = d[y] + 1; q.push(x);
    }
  }
  return d;
}
export function inCamp(team      , cell        )          { const r = rowOf(cell); return team === 'A' ? r <= 2 : r >= 6; }

/** Best visible target in range. Unidentified targets are scored as a rifleman stand-in. */
export function autoTarget(s           , u      )         {
  let best = -1, bestScore = -1e9;
  for (let c = 0; c < s.cells.length; c++) {
    if (!visibleTargetAt(s, u.team, c) || !canShoot(s, u, c)) continue;
    const real = enemyAt(s, c, u.team);
    const known = real && expOf(real, u.team) === 2 ? real : null;
    const stand       = known ?? { ...u, unitType: 'RIF', hp: STATS.RIF.hp, cell: c, team: other(u.team), fortifyStacks: 0, statusFlags: 0, legacyTraits: 0 }        ;
    const dmg = damage(s, u, stand);
    const score = (dmg >= stand.hp ? 1000 : 0) + dmg * 10 - stand.hp + (known && known.flag && known.flagShown ? 600 : 0);
    if (score > bestScore || score === bestScore && key(u.team, c) < key(u.team, best)) { bestScore = score; best = c; }
  }
  return best;
}
/** Legal steps, also counting cells a friendly unit is vacating this turn (resolution moves vacate first). */
function stepsWithVacated(s           , u      , vacating             )           {
  const base = new Set(legalMoves(s, u));
  for (const c of neighbors(u.cell)) {
    if (base.has(c) || !vacating.has(c)) continue;
    const k = stepKind(u.cell, c, u.team);
    const back = k === 'BACK' && legalMoves({ ...s, units: s.units.filter(x => x.cell !== c) }             , u).includes(c);
    if (k === 'FWD' || k === 'LAT' || back) base.add(c);
  }
  return [...base];
}
/** Side-neutral tie-break key: B compares mirrored cells so both teams break ties the same way. */
const key = (team      , c        ) => team === 'A' ? c : mirror180(c) < 0 ? 1000 + c : mirror180(c);
function pickStep(s           , u      , wantBack         , taken             , vacating              = new Set())         {
  const opts = stepsWithVacated(s, u, vacating).filter(c => !taken.has(c) && (wantBack ? stepKind(u.cell, c, u.team) === 'BACK' : stepKind(u.cell, c, u.team) !== 'BACK'));
  if (!opts.length) return -1;
  const warn = s.nextCollapseRow;
  if (wantBack) {
    const home = u.team === 'A' ? 0 : 8;
    opts.sort((a, b) => Number(rowOf(a) === warn) - Number(rowOf(b) === warn) || Math.abs(rowOf(a) - home) - Math.abs(rowOf(b) - home) || key(u.team, a) - key(u.team, b));
    return opts[0];
  }
  const pd = progressDistance(s, u.team);
  const cur = pd[u.cell];
  const safe = opts.filter(c => rowOf(c) !== warn);
  const better = safe.filter(c => pd[c] < cur);
  if (better.length) { better.sort((x, y) => pd[x] - pd[y] || key(u.team, x) - key(u.team, y)); return better[0]; }
  // Lanes are 1-2 cells wide, so a unit stuck behind friends steps aside rather than standing still.
  // Bug fix (user 2026-12-02): it used to insist on a cell no further from the goal, which left units
  // idle in a blocked lane. A detour of one step is now allowed so an ADVANCE unit keeps moving.
  const aside = safe.filter(c => pd[c] <= cur + 1 && pd[c] < 99);
  if (!aside.length) {
    // Nothing sensible ahead: accept any non-retreating step so the unit is never frozen in place.
    const any = safe.length ? safe : opts;
    if (!any.length) return -1;
    any.sort((x, y) => (pd[x] ?? 99) - (pd[y] ?? 99) || key(u.team, x) - key(u.team, y));
    return any[0];
  }
  aside.sort((x, y) => pd[x] - pd[y] || key(u.team, x) - key(u.team, y));
  return aside[0];
}
/** Applies stance commands, then fills in an automatic command for every unit that has none. */
export function expandOrders(s           , team      , explicit           )            {
  const out            = [];
  for (const c of explicit) {
    const u = s.units.find(x => x.unitId === c.unitId);
    if (STANCE_ACTIONS.has(c.action)) { if (u) u.stance = c.action          ; } else out.push(c);
  }
  const busy = new Set(out.map(c => c.unitId));
  const taken = new Set        (out.filter(c => c.action === 'MOVE' && c.targetCell !== undefined).map(c => c.targetCell ));
  const pd = progressDistance(s, team);
  const vacating = new Set        ();
  for (const c of out) if (c.action === 'MOVE') { const u = s.units.find(x => x.unitId === c.unitId); if (u) vacating.add(u.cell); }
  const units = alive(s, team).filter(u => !busy.has(u.unitId)).sort((a, b) => pd[a.cell] - pd[b.cell] || key(team, a.cell) - key(team, b.cell) || a.unitId - b.unitId);
  for (const u of units) {
    const stance = (u.stance ?? 'ADVANCE')          ;
    // 揭旗 mode: any unit standing on the row that collapses next steps off it first (inward if possible).
    if (s.mode === 'FLAG' && s.nextCollapseRow !== null && rowOf(u.cell) === s.nextCollapseRow) {
      const off = [pickStep(s, u, false, taken, vacating), pickStep(s, u, true, taken, vacating)].find(c => c >= 0 && rowOf(c) !== s.nextCollapseRow) ?? -1;
      if (off >= 0) { taken.add(off); vacating.add(u.cell); out.push({ unitId: u.unitId, action: 'MOVE', targetCell: off }); continue; }
    }
    if (stance === 'HOLD') { out.push({ unitId: u.unitId, action: 'FORTIFY' }); continue; }
    if (stance === 'RECALL') {
      const step = inCamp(team, u.cell) ? -1 : pickStep(s, u, true, taken, vacating);
      if (step >= 0) { taken.add(step); vacating.add(u.cell); out.push({ unitId: u.unitId, action: 'MOVE', targetCell: step }); }
      else out.push({ unitId: u.unitId, action: 'FORTIFY' });
      continue;
    }
    const t = autoTarget(s, u);
    if (t >= 0) { out.push({ unitId: u.unitId, action: 'ATTACK', targetCell: t }); continue; }
    const step = pickStep(s, u, false, taken, vacating);
    if (step >= 0) { taken.add(step); vacating.add(u.cell); out.push({ unitId: u.unitId, action: 'MOVE', targetCell: step }); }
    else out.push({ unitId: u.unitId, action: 'FORTIFY' });
  }
  return out;
}
/** P7 camp recovery: RECALL/HOLD units in their own camp with no enemy within 2 hexes regain 1 HP. */
export function campRecovery(s           )           {
  const healed           = [];
  for (const u of alive(s)) {
    if (u.stance !== 'RECALL' && u.stance !== 'HOLD') continue;
    if (!inCamp(u.team, u.cell) || u.hp >= STATS[u.unitType].hp) continue;
    if (alive(s, other(u.team)).some(e => dist(e.cell, u.cell) <= 2)) continue;
    u.hp += 1; healed.push(u.unitId);
  }
  return healed;
}
