import { STATS, ABILITY, RULES, counterMult, wallMult,                 MIN_RANGE, INDIRECT } from './data.js';
import { mulDiv, div } from './fixed.js';
import { dist, stepKind, neighbors, rowOf } from './hex.js';
import { passable, los, TERRAIN_DEF } from './board.js';
import { F_BLIND, F_SLOWED,                                                                 } from './types.js';

export function alive(s           , team       )         { return s.units.filter(u => u.hp > 0 && (!team || u.team === team)); }
export function unitAt(s           , cell        )                   { return s.units.find(u => u.hp > 0 && u.cell === cell); }
/** A clash (2026-12-03) lets one unit of each side share a cell, so targeting must ask for an enemy. */
export function enemyAt(s           , cell        , team      )                   { return s.units.find(u => u.hp > 0 && u.cell === cell && u.team !== team); }
export function unitsAt(s           , cell        )         { return s.units.filter(u => u.hp > 0 && u.cell === cell); }
export function other(t      )       { return t === 'A' ? 'B' : 'A'; }

/** Section 2.5: CP(t) = min(3 + floor(t/4), 6) + commander bonus, hard cap 7. */
export function cpFor(s           , team      )         {
  const base = Math.min(3 + div(s.turn, 4), 6);
  const cmd = alive(s, team).some(u => u.unitType === 'CMD') ? 1 : 0;
  return Math.min(base + cmd, 7);
}
export function cpCost(u      , a        , s            , target         )         {
  // A retreat step costs 2 CP when the rule variant says so (user 2026-11-29: limited retreat).
  if (a === 'MOVE' && s && target !== undefined && s.retreatCost2 && stepKind(u.cell, target, u.team) === 'BACK') return 2;
  if (a === 'MOVE') return (u.statusFlags & F_SLOWED) ? 2 : 1;
  if (a === 'ATTACK' || a === 'DECOY') return 1;
  if (a === 'ABILITY') return 2;
  if (a === 'ADVANCE' || a === 'HOLD' || a === 'RECALL') return 0;
  return 0;
}
/** C2-S1: fortify bonus +2 / +1 / +0 for stacks 1 / 2 / >=3, disabled in the decisive phase (turn >= 20). */
export function fortBonus(s           , u      )         {
  if (s.turn >= RULES.decisiveTurn) return 0;
  return u.fortifyStacks === 1 ? 2 : u.fortifyStacks === 2 ? 1 : 0;
}
export function effDef(s           , d      , attackerCell        )         {
  const t = s.cells[d.cell].terrain;
  let def = STATS[d.unitType].def + TERRAIN_DEF[t] + fortBonus(s, d);
  if (t === 'HIGH' && s.cells[attackerCell].terrain === 'HIGH') def -= 1; // high ground only helps vs lower attackers
  return def;
}
export function atkOf(u      )         { return STATS[u.unitType].atk + ((u.legacyTraits & 1) ? 1 : 0) + (u.veteranRank ?? 0); }
export function rangeOf(s           , u      )         { return STATS[u.unitType].rng + (s.cells[u.cell].terrain === 'HIGH' ? 1 : 0); }
export function visOf(s           , u      )         {
  if (u.statusFlags & F_BLIND) return 1;
  return STATS[u.unitType].vis + (s.cells[u.cell].terrain === 'HIGH' ? 1 : 0);
}
/** Attacker is in one of the defender's two rear neighbours. */
export function isFlank(a      , d      )          { return dist(a.cell, d.cell) === 1 && stepKind(d.cell, a.cell, d.team) === 'BACK'; }
/** Section 2.4 damage, split so clients can show where it came from. */
export function damageParts(s           , a      , d      , ambush = false)                                                                                              {
  const m = counterMult(a.unitType, d.unitType); const flank = isFlank(a, d); const amb = ambush && (s.ambush ?? 0) > 0;
  const raw = mulDiv(atkOf(a) * m * (flank ? 150 : 100), amb ? 100 + s.ambush : 100, 1000000);
  const base = Math.max(m >= 100 ? 1 : 0, raw - effDef(s, d, a.cell));
  const enc = encircleBonus(s, d, base);
  return { base, enc, encN: encircledBy(s, d), flank, ambush: amb, total: base + enc };
}
export function damage(s           , a      , d      )         { return damageParts(s, a, d).total; }
/** 围剿 (user 2026-11-29): a unit with 2+ adjacent enemies takes encircle% extra damage per extra enemy. */
export function encircledBy(s           , d      )         {
  return alive(s, other(d.team)).filter(e => dist(e.cell, d.cell) === 1).length;
}
export function encircleBonus(s           , d      , base        )         {
  const n = encircledBy(s, d); const pct = s.encircle ?? 0;
  if (n < 2 || pct <= 0 || base <= 0) return 0;
  return Math.max(1, mulDiv(base, pct * (n - 1), 100));
}
export function counterDamage(s           , d      , a      )         {
  const m = counterMult(d.unitType, a.unitType);
  const raw = mulDiv(atkOf(d) * m, 50, 10000);
  return Math.max(m >= 100 ? 1 : 0, raw - effDef(s, a, d.cell));
}
export function wallDamage(a      )         { return mulDiv(atkOf(a), wallMult(a.unitType), 100); }
export function canShoot(s           , a      , target        )          {
  const r = rangeOf(s, a); const d = dist(a.cell, target);
  // Two units locked in a clash fight point-blank inside their shared cell.
  if (d === 0) return target === a.cell && !!enemyAt(s, target, a.team) && !(MIN_RANGE[a.unitType]);
  if (d > r || d < (MIN_RANGE[a.unitType] ?? 1)) return false;
  // Mortars lob shells over walls and cover; everyone else needs a clear line.
  return INDIRECT[a.unitType] ? true : los(s.cells, a.cell, target, r >= 3);
}
/** Retreat rule (user decision 2026-11-29: "allow a limited retreat"):
 *  NONE      original spec, never back.
 *  BEHIND    may step back only while standing in the enemy half (rows past the midline),
 *            so units that broke through can turn and re-engage, but nobody can turtle at home.
 *  DECISIVE  anyone may step back from turn 20 (decisive phase) on.
 *  BOTH      BEHIND or DECISIVE. */
export function canRetreat(s           , u      )          {
  const rule = s.retreatRule ?? 'NONE';
  const behind = u.team === 'A' ? rowOf(u.cell) >= 5 : rowOf(u.cell) <= 3;
  const decisive = s.turn >= RULES.decisiveTurn;
  return rule === 'BEHIND' ? behind : rule === 'DECISIVE' ? decisive : rule === 'BOTH' ? behind || decisive : false;
}
export function legalMoves(s           , u      )           {
  const back = canRetreat(s, u);
  return neighbors(u.cell).filter(c => { const k = stepKind(u.cell, c, u.team); return (k === 'FWD' || k === 'LAT' || (back && k === 'BACK')) && passable(s.cells, c) && !alive(s, u.team).some(f => f.cell === c); });
}

                                                                  
/** Section 6.1 server-side checks 4..10. sees(cell) answers "does this team see something attackable there". */
export function validateCommands(s           , team      , cmds           , sees                           , isAuto                              )                    {
  const errs                    = []; const used = new Set        (); let cp = 0; let decoys = 0;
  for (const c of cmds) {
    if (used.has(c.unitId)) { errs.push({ code: 'E_DUP_UNIT', unitId: c.unitId }); continue; }
    used.add(c.unitId);
    const u = s.units.find(x => x.unitId === c.unitId);
    if (!u || u.team !== team || u.hp <= 0) { errs.push({ code: 'E_UNIT_INVALID', unitId: c.unitId }); continue; }
    if (!isAuto?.(u.unitId)) cp += cpCost(u, c.action, s, c.targetCell); // standing-order actions are free
    const tc = c.targetCell;
    if (c.action === 'MOVE') {
      // A cell a friendly unit vacates in this same packet may be entered (moves vacate first in P2).
      const vacated = new Set(cmds.filter(x => x.action === 'MOVE' && x.unitId !== u.unitId).map(x => s.units.find(y => y.unitId === x.unitId)?.cell).filter((x)              => x !== undefined));
      const ok = tc !== undefined && (legalMoves(s, u).includes(tc) || (vacated.has(tc) && legalMoves({ ...s, units: s.units.filter(y => y.cell !== tc) }             , u).includes(tc)));
      if (!ok) errs.push({ code: 'E_MOVE_ILLEGAL', unitId: u.unitId });
    } else if (c.action === 'ATTACK') {
      if (tc === undefined) { errs.push({ code: 'E_TARGET_UNSEEN', unitId: u.unitId }); continue; }
      const isWall = s.cells[tc].terrain === 'WALL';
      if (isWall) { if (wallDamage(u) <= 0 || dist(u.cell, tc) !== 1) errs.push({ code: 'E_TARGET_UNSEEN', unitId: u.unitId }); }
      else if (!sees(tc) || !canShoot(s, u, tc)) errs.push({ code: 'E_TARGET_UNSEEN', unitId: u.unitId });
    } else if (c.action === 'ABILITY') {
      const ab = ABILITY[u.unitType            ];
      if (!ab || c.abilityId !== ab.id || u.abilityUses >= ab.cap || tc === undefined || !abilityTargetOk(s, u, ab.id, tc, sees)) errs.push({ code: 'E_ABILITY_INVALID', unitId: u.unitId });
    } else if (c.action === 'DECOY') {
      decoys++;
      const usedSoFar = team === 'A' ? s.decoyUsedA : s.decoyUsedB;
      if (tc === undefined || usedSoFar + decoys > RULES.decoyCap || !passable(s.cells, tc) || unitAt(s, tc) || s.cells[tc].decoyOwner || dist(u.cell, tc) > RULES.decoyRange) errs.push({ code: 'E_DECOY_INVALID', unitId: u.unitId });
    }
  }
  if (cp > cpFor(s, team)) errs.push({ code: 'E_CP_OVERDRAW' });
  return errs;
}
export function abilityTargetOk(s           , u      , id        , tc        , sees                           )          {
  const d = dist(u.cell, tc);
  if (id === 'BREACH') return d === 1 && s.cells[tc].terrain === 'WALL';
  if (id === 'HEAL') { const f = unitAt(s, tc); return d <= 1 && !!f && f.team === u.team && f.hp < STATS[f.unitType].hp && f.healReceived < RULES.healCap; }
  if (id === 'JAM') { const t = unitAt(s, tc); return d <= STATS.JAM.rng && (t ? (t.team === u.team ? t.unitId !== u.unitId : sees(tc)) : sees(tc)); }
  if (id === 'MARK') return d <= visOf(s, u) && d > 0;
  if (id === 'DROP') { const fwd = (rowOf(tc) - rowOf(u.cell)) * (u.team === 'A' ? 1 : -1); return d <= RULES.dropRange && fwd >= 0 && passable(s.cells, tc) && !unitAt(s, tc); }
  // Infiltrator: slip up to 3 cells in any direction onto an empty cell, e.g. behind the enemy line.
  if (id === 'INFILTRATE') return d > 0 && d <= RULES.infiltrateRange && passable(s.cells, tc) && !unitAt(s, tc);
  return false;
}
