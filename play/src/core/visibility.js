// Section 3: exposure state machine and server-side VisibleState redaction.
import { dist, rowOf } from './hex.js';
import { los } from './board.js';
import { STATS } from './data.js';
import { depthPoints, depthTarget, enemyBackRow,                  } from './depth.js';
import { alive, visOf, other } from './rules.js';
import { F_DISGUISED,                                                     } from './types.js';

export function expOf(u      , viewer      )           { return viewer === 'A' ? u.exposureToA : u.exposureToB; }
export function setExp(u      , viewer      , e          , lock = 0)       {
  if (viewer === 'A') { u.exposureToA = e; u.decayTimerA = 2; if (lock > u.decayLockA) u.decayLockA = lock; }
  else { u.exposureToB = e; u.decayTimerB = 2; if (lock > u.decayLockB) u.decayLockB = lock; }
}
export function raise(u      , viewer      , to          , lock = 0)       { setExp(u, viewer, Math.max(expOf(u, viewer), to)            , lock); }
/** True when at least one living unit of 'viewer' sees cell. */
export function seenBy(s           , viewer      , cell        )          {
  for (const v of alive(s, viewer)) if (dist(v.cell, cell) <= visOf(s, v) && los(s.cells, v.cell, cell)) return true;
  return false;
}
                                                                                                                                              
/** Applies one event from the viewpoint of the opposing team. */
export function applyExposureEvent(s           , u      , ev               )       {
  const viewer = other(u.team); const inLOS = seenBy(s, viewer, u.cell); const cur = expOf(u, viewer);
  switch (ev) {
    case 'MOVE': case 'ABILITY': if (inLOS) raise(u, viewer, 1); break;
    case 'ATTACK': raise(u, viewer, 2); break;
    case 'FORTIFY': if (inLOS) raise(u, viewer, cur === 0 ? 1 : 2); break;
    case 'IDLE': break;
    case 'MARKED': raise(u, viewer, 2, 3); break;
    case 'HIGH': raise(u, viewer, 1); break;
    case 'DISGUISE': if (cur === 2) setExp(u, viewer, 1); break;
    case 'UNMASKED': raise(u, viewer, 2, 2); break;
    default: break;
  }
}
/** Spotting (user 2026-11-29): an enemy standing in line of sight is identified (E2), so the player
 *  sees its model instead of fog. Disguised units stay unidentified. Outside sight exposure decays. */
export function spotInSight(s           )       {
  for (const u of alive(s)) { if (u.statusFlags & F_DISGUISED) continue; const viewer = other(u.team); if (seenBy(s, viewer, u.cell)) raise(u, viewer, 2); }
}
/** P7 decay: unseen for two turns drops one level; locks block decay. */
export function decayExposure(s           )       {
  for (const u of alive(s)) {
    const viewer = other(u.team); const seen = seenBy(s, viewer, u.cell);
    if (viewer === 'A') {
      if (u.decayLockA > 0) { u.decayLockA--; continue; }
      if (seen && u.exposureToA > 0) { u.decayTimerA = 2; continue; }
      if (u.exposureToA > 0 && --u.decayTimerA <= 0) { u.exposureToA = (u.exposureToA - 1)            ; u.decayTimerA = 2; }
    } else {
      if (u.decayLockB > 0) { u.decayLockB--; continue; }
      if (seen && u.exposureToB > 0) { u.decayTimerB = 2; continue; }
      if (u.exposureToB > 0 && --u.decayTimerB <= 0) { u.exposureToB = (u.exposureToB - 1)            ; u.decayTimerB = 2; }
    }
  }
}
/** Anything visible to viewer at this cell that can be targeted (real unit or a decoy that looks like one). */
export function visibleTargetAt(s           , viewer      , cell        )          {
  const u = alive(s, other(viewer)).find(x => x.cell === cell);
  if (u && expOf(u, viewer) >= 1) return true;
  const d = s.cells[cell].decoyOwner;
  return d === other(viewer) && seenBy(s, viewer, cell);
}

                                                                                                                                                                                                                                                                                                                                  
                               
                                                                         
                                                                                                
                                                                                         
                                                                                                                                                                         
                                                                                                       
                                                                                                         
                                                                               
                                                                                                      
                                         
                           
 
/** Events a viewer may see: own units, identified enemies, and enemy deaths on seen cells.
 *  Anything about a hidden enemy is dropped so replays/animations cannot leak positions. */
export function redactEvents(s           , viewer      , seen           )                      {
  const ok = (id         )          => {
    if (typeof id !== 'number') return true;
    const u = s.units.find(x => x.unitId === id); if (!u) return false;
    if (u.team === viewer) return true;
    return u.hp > 0 ? expOf(u, viewer) === 2 : seen[u.cell];
  };
  const cellOk = (c         )          => typeof c !== 'number' || seen[c];
  return s.events.filter(e => {
    const vt = (e                          ).visibleTo; if (vt && !vt.includes(viewer)) return false;
    const x = e                           ;
    if (e.kind === 'COLLAPSE') return true;
    if (e.kind === 'DECOY_REVEALED') return cellOk(x.cell) || ok(x.unitId);
    for (const k of ['unitId', 'target', 'a', 'b', 'from', 'to']         ) {
      if ((k === 'from' || k === 'to') && (e.kind === 'MOVE' || e.kind === 'DROP' || e.kind === 'FORCED_DISPLACE')) continue;
      if ((k === 'from' || k === 'to') && (e.kind === 'HIT' || e.kind === 'COUNTER')) continue;
      if (k === 'from' || k === 'to') { if (e.kind === 'LEGACY' && !ok(x[k])) return false; continue; }
      if (!ok(x[k])) return false;
    }
    return true;
  });
}
/** E0 enemies are omitted entirely; E1 enemies carry no type/hp keys at all (red line 3). */
export function visibleState(s           , viewer      , cpMine        , cpTheirs        )               {
  const units                = []; let fakeId = 1000;
  for (const u of alive(s)) {
    if (u.team === viewer) {
      units.push({ unitId: u.unitId, team: u.team, cell: u.cell, exposure: 2, unitType: u.unitType, hp: u.hp, hpMax: STATS[u.unitType].hp, fortifyStacks: u.fortifyStacks, statusFlags: u.statusFlags, abilityUses: u.abilityUses, healReceived: u.healReceived, legacyTraits: u.legacyTraits, stance: u.stance ?? 'ADVANCE', tdTurn: u.tdTurn, ...(u.flag ? { flag: true } : {}) });
      continue;
    }
    const e = expOf(u, viewer);
    if (e === 0) continue;
    const shownTeam       = (u.statusFlags & F_DISGUISED) && e === 1 ? viewer : u.team;
    if (e === 1) units.push({ unitId: fakeId++, team: shownTeam, cell: u.cell, exposure: 1 });
    else units.push({ unitId: u.unitId, team: u.team, cell: u.cell, exposure: 2, unitType: u.unitType, hp: u.hp, hpMax: STATS[u.unitType].hp, fortifyStacks: u.fortifyStacks, statusFlags: u.statusFlags, tdTurn: u.tdTurn, ...(u.flag && u.flagShown ? { flag: true } : {}) });
  }
  for (let c = 0; c < s.cells.length; c++) {
    const d = s.cells[c].decoyOwner;
    if (d && d !== viewer && seenBy(s, viewer, c)) units.push({ unitId: fakeId++, team: d, cell: c, exposure: 1 });
  }
  const seen = s.cells.map((_, i) => seenBy(s, viewer, i));
  return {
    viewer, turn: s.turn, phase: s.phase, result: s.result, cp: cpMine, enemyCp: cpTheirs,
    capTurnsMine: viewer === 'A' ? s.capTurnsA : s.capTurnsB, capTurnsTheirs: viewer === 'A' ? s.capTurnsB : s.capTurnsA,
    decoysLeft: 3 - (viewer === 'A' ? s.decoyUsedA : s.decoyUsedB),
    depthMine: viewer === 'A' ? s.depthA : s.depthB, depthTheirs: viewer === 'A' ? s.depthB : s.depthA,
    depthGoal: depthTarget(s.depthScheme               , s.depthGoalMult),
    depthPointsByCell: s.cells.map((_, i) => depthPoints(s, viewer, i)),
    cells: s.cells.map((c, i) => ({ terrain: c.terrain, collapsed: c.collapsed, isCapturePoint: c.isCapturePoint, capturedBy: c.capturedBy, warned: s.nextCollapseRow !== null && rowOf(i) === s.nextCollapseRow, myDecoy: c.decoyOwner === viewer, seen: seen[i], ...(c.mine === viewer ? { myMine: true } : {}) })),
    units, events: redactEvents(s, viewer, seen),
    nextCollapseRow: s.nextCollapseRow, objective: s.objective,
    touchdown: s.touchdown, tdHold: s.tdHold, endRowTheirs: enemyBackRow(s, viewer), endRowMine: enemyBackRow(s, other(viewer)),
    enemyTotal: s.units.filter(u => u.team !== viewer).length, enemyAlive: alive(s, other(viewer)).length, mode: s.mode,
  };
}
