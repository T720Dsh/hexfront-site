// Section 6.2 pipeline: P1 ABILITY -> P2 MOVE -> P3 ATTACK -> P4 TERRAIN -> P5 DEATH/LEGACY -> P6 COLLAPSE -> P7 TURN_END.
import { STATS, RULES, ABILITY,               } from './data.js';
import { dist, neighbors, rowOf, colOf, stepKind, COLS, NCELL } from './hex.js';
import { passable, makeCells } from './board.js';
import { div } from './fixed.js';
import { alive, unitAt, enemyAt, unitsAt, other, cpFor, cpCost, damage, damageParts, counterDamage, wallDamage, canShoot, legalMoves, validateCommands } from './rules.js';
import { applyExposureEvent, decayExposure, seenBy, visibleTargetAt, raise, spotInSight, expOf } from './visibility.js';
import { hashHex } from './hash.js';
import { toSeed } from './rng.js';
import { expandOrders, campRecovery } from './orders.js';
import { depthPoints, depthTarget, enemyBackRow,                  } from './depth.js';
import { F_BLIND, F_DISGUISED, F_SLOWED, F_CONTACT_HOLD, T_BLIND, T_DISGUISED, T_SLOWED,                                                                                  } from './types.js';

                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        
export function newState(setup            )            {
  const cells = makeCells(setup.grid);
  for (const c of setup.capturePoints) cells[c].isCapturePoint = true;
  return {
    matchId: setup.matchId, seed: setup.seed, turn: 0, phase: 'DEPLOY', units: [], cells,
    cpA: 3, cpB: 3, capTurnsA: 0, capTurnsB: 0, dmgDealtA: 0, dmgDealtB: 0, decoyUsedA: 0, decoyUsedB: 0,
    // 揭旗 mode has no collapse: the banner should fall to play, not to the board shrinking.
    collapsedRows: 0, nextCollapseRow: null, collapseStartTurn: setup.mode === 'FLAG' ? null : setup.collapseStartTurn, collapseIndex: 0,
    objective: setup.objective ?? 'ANNIHILATE', objectiveParam: setup.objectiveParam ?? 0,
    depthScheme: setup.depthScheme ?? 'DOUBLE', depthGoalMult: setup.depthGoalMult ?? 0, depthContested: setup.depthContested ?? false, collapseOrder: setup.collapseOrder ?? 'SEEDED', retreatRule: setup.retreatRule ?? 'BEHIND', retreatCost2: setup.retreatCost2 ?? true, autoOrders: setup.autoOrders ?? true, encircle: setup.encircle ?? 50, touchdown: setup.touchdown ?? true, mode: setup.mode ?? 'CLASSIC', ambush: (setup.mode ?? 'CLASSIC') === 'FLAG' ? 50 : 0, tdHold: setup.tdHold ?? 0, tdOpen: setup.tdOpen ?? 0, tdBlock: setup.tdBlock ?? true, spotReveal: setup.spotReveal ?? true, depthA: 0, depthB: 0,
    commandLog: [], events: [],
    stats: { turnsWithNoAttack: 0, simultaneousKills: 0, infoOpsA: 0, infoOpsB: 0, collapseDeathsA: 0, collapseDeathsB: 0, forcedDisplace: 0, contactHolds: 0, fortifyTurnsA: 0, fortifyTurnsB: 0 },
    result: null,
  };
}
export function deployZone(s           , team      )           {
  const out           = [];
  for (let i = 0; i < NCELL; i++) { const r = rowOf(i); if (passable(s.cells, i) && (team === 'A' ? r <= 2 : r >= 6)) out.push(i); }
  return out;
}
export function deploy(s           , team      , placements                                                        , veteran = 0)                {
  const zone = new Set(deployZone(s, team)); let cost = 0;
  if (placements.length > RULES.maxUnits) return 'E_TOO_MANY';
  for (const p of placements) { cost += STATS[p.unitType].cost; if (!zone.has(p.cell) || unitAt(s, p.cell)) return 'E_DEPLOY_CELL'; }
  if (cost > RULES.budget) return 'E_BUDGET';
  if (placements.filter(p => p.flag).length > 1) return 'E_FLAG';
  const base = team === 'A' ? 0 : 12;
  placements.forEach((p, i) => s.units.push({
    unitId: base + i, team, unitType: p.unitType, cell: p.cell, hp: STATS[p.unitType].hp + Math.max(0, veteran),
    fortifyStacks: 0, abilityUses: 0, healReceived: 0, statusFlags: 0, statusTimers: [0, 0, 0],
    exposureToA: 0, exposureToB: 0, decayTimerA: 0, decayTimerB: 0, decayLockA: 0, decayLockB: 0,
    legacyTraits: 0, merit: 0, banner: team + '-' + p.unitType + '-' + i,
    // Later campaign levels field veteran enemies: the deploy budget is capped, so difficulty comes from
    // tougher units rather than more of them. veteranRank adds HP here and attack in rules.atkOf.
    ...(veteran > 0 ? { veteranRank: veteran } : {}),
    ...(s.mode === 'FLAG' && p.flag ? { flag: true, flagShown: false } : {}),
  }));
  // 揭旗: without an explicit choice the banner goes to the unit deepest in its own camp (ties: dearer unit, then first placed).
  if (s.mode === 'FLAG' && !placements.some(p => p.flag) && placements.length) {
    const mine = s.units.filter(u => u.team === team);
    const depth = (u      ) => team === 'A' ? rowOf(u.cell) : 8 - rowOf(u.cell);
    const pick = [...mine].sort((a, b) => depth(a) - depth(b) || STATS[b.unitType].cost - STATS[a.unitType].cost || a.unitId - b.unitId)[0];
    pick.flag = true; pick.flagShown = false;
  }
  for (const u of s.units) if (u.team === team && u.flag) u.stance = 'HOLD';
  return null;
}
export function startMatch(s           )       {
  s.turn = 1; s.phase = 'P0'; s.cpA = cpFor(s, 'A'); s.cpB = cpFor(s, 'B'); updateCollapseWarning(s);
}
function ev(s           , e           )       { s.events.push(e); }
function both()         { return ['A', 'B']; }

                                                         
                                                                                                        

/** Validates both packets, then resolves one simultaneous turn. Invalid packet => whole side IDLE (section 6.1). */
export function resolveTurn(s           , input           )             {
  s.events = [];
  const rejected                         = { A: [], B: [] };
  const cmds                          = { A: [], B: [] };
  for (const t of both()) {
    // Standing orders: stance commands update stance; idle units get an automatic command (CP-free).
    const raw = s.autoOrders ? expandOrders(s, t, input[t]) : input[t];
    const manual = new Set(input[t].filter(c => c.action !== 'ADVANCE' && c.action !== 'HOLD' && c.action !== 'RECALL').map(c => c.unitId));
    const errs = validateCommands(s, t, raw, c => visibleTargetAt(s, t, c), s.autoOrders ? id => !manual.has(id) : undefined);
    if (errs.length) {
      rejected[t] = errs.map(e => e.code + (e.unitId !== undefined ? '#' + e.unitId : ''));
      // With standing orders a bad manual command only voids that manual part; the army still auto-acts.
      cmds[t] = s.autoOrders ? expandOrders(s, t, input[t].filter(c => c.action === 'ADVANCE' || c.action === 'HOLD' || c.action === 'RECALL')) : [];
    } else cmds[t] = raw;
    // Log the explicit packet only: standing-order expansion is deterministic, so replay re-derives it.
    s.commandLog.push({ turn: s.turn, team: t, commands: s.autoOrders ? input[t] : cmds[t] });
  }
  // 伏击: units the enemy could not identify when the turn began strike harder this turn.
  const hiddenAtStart = new Set(alive(s).filter(u => (u.team === 'A' ? u.exposureToB : u.exposureToA) < 2).map(u => u.unitId));
  const all = [...cmds.A, ...cmds.B];
  const byUnit = new Map                 (); for (const c of all) byUnit.set(c.unitId, c);
  const acted = new Set        ();
  // --- P1 ABILITY ---
  s.phase = 'P1';
  for (const c of all) if (c.action === 'ABILITY') { const u = unit(s, c.unitId); if (u && u.hp > 0) { doAbility(s, u, c); acted.add(u.unitId); } }
  for (const c of all) if (c.action === 'DECOY') { const u = unit(s, c.unitId); if (u && u.hp > 0 && c.targetCell !== undefined && !unitAt(s, c.targetCell) && !s.cells[c.targetCell].decoyOwner) {
    s.cells[c.targetCell].decoyOwner = u.team; if (u.team === 'A') { s.decoyUsedA++; s.stats.infoOpsA++; } else { s.decoyUsedB++; s.stats.infoOpsB++; }
    acted.add(u.unitId); ev(s, { phase: 'P1', kind: 'DECOY', cell: c.targetCell, visibleTo: [u.team] }); } }
  // --- P2 MOVE (all vacate first, then contested entries, swaps fail) ---
  s.phase = 'P2';
  const moves = all.filter(c => c.action === 'MOVE').map(c => ({ c, u: unit(s, c.unitId)  })).filter(m => m.u && m.u.hp > 0);
  const from = new Map                (); for (const m of moves) from.set(m.u.unitId, m.u.cell);
  const swapBlocked = new Set        ();
  for (const m of moves) for (const n of moves) if (m !== n && m.c.targetCell === from.get(n.u.unitId) && n.c.targetCell === from.get(m.u.unitId)) { swapBlocked.add(m.u.unitId); swapBlocked.add(n.u.unitId); }
  const claims = new Map                      ();
  for (const m of moves) { if (swapBlocked.has(m.u.unitId)) continue; const t = m.c.targetCell ; if (!claims.has(t)) claims.set(t, []); claims.get(t) .push(m); }
  const stayers = new Set(alive(s).filter(u => !moves.some(m => m.u.unitId === u.unitId && !swapBlocked.has(u.unitId))).map(u => u.cell));
  // 揭幕重叠 (2026-12-03): walking blind into a hidden enemy puts both in one cell; they fight there next turn.
  const clashable = (cell        , mover      )                   => {
    const here = unitsAt(s, cell); if (here.length !== 1) return undefined;
    const e = here[0]; if (e.team === mover.team || expOf(e, mover.team) >= 2) return undefined;
    return moves.some(m => m.u.unitId === e.unitId && !swapBlocked.has(e.unitId)) ? undefined : e;
  };
  const contactPairs = new Set        ();
  let progress = true; const settled = new Set        ();
  while (progress) {
    progress = false;
    for (const [cell, list] of claims) {
      const pending = list.filter(m => !settled.has(m.u.unitId)); if (!pending.length) continue;
      if (stayers.has(cell)) {
        const lead = [...pending].sort((a, b) => STATS[b.u.unitType].cost - STATS[a.u.unitType].cost || a.u.unitId - b.u.unitId)[0];
        const foe = clashable(cell, lead.u);
        const sameSide = pending.filter(m => m.u.team === lead.u.team).length;
        if (foe && sameSide === pending.length && RULES.clashMode !== 'NONE') {
          const prev = lead.u.cell; lead.u.cell = cell; settled.add(lead.u.unitId); acted.add(lead.u.unitId);
          if (lead.u.fortifyStacks) lead.u.fortifyStacks = 0;
          raise(lead.u, foe.team, 2, 1); raise(foe, lead.u.team, 2, 1);
          ev(s, { phase: 'P2', kind: 'MOVE', unitId: lead.u.unitId, from: prev, to: cell });
          ev(s, { phase: 'P2', kind: 'CLASH', a: lead.u.unitId, b: foe.unitId, cell, visibleTo: ['A', 'B'] });
          // The hidden side was waiting there, so it gets a half-strength first strike on the intruder.
          // Without this, heavies that blunder into hidden shooters won the close fight (army B rose to ~62%).
          const ambushDmg = Math.max(0, div(damage(s, foe, lead.u) * RULES.clashStrike, 100));
          if (ambushDmg > 0) { lead.u.hp -= ambushDmg; if (foe.team === 'A') s.dmgDealtA += ambushDmg; else s.dmgDealtB += ambushDmg;
            ev(s, { phase: 'P2', kind: 'COUNTER', unitId: foe.unitId, target: lead.u.unitId, from: cell, to: cell, dmg: ambushDmg, lethal: lead.u.hp <= 0 }); }
          enterCell(s, lead.u, cell);
          for (const m of pending) if (m !== lead) { settled.add(m.u.unitId); stayers.add(m.u.cell); ev(s, { phase: 'P2', kind: 'MOVE_BLOCKED', unitId: m.u.unitId }); }
          progress = true; continue;
        }
        for (const m of pending) { settled.add(m.u.unitId); stayers.add(m.u.cell); ev(s, { phase: 'P2', kind: 'MOVE_BLOCKED', unitId: m.u.unitId }); }
        progress = true; continue;
      }
      pending.sort((a, b) => STATS[b.u.unitType].cost - STATS[a.u.unitType].cost || a.u.unitId - b.u.unitId);
      // Equal-cost opposing claimants mutually block: do not let unitId decide a side's move.
      // Higher cost still wins; equal-cost same-team claimants retain deterministic unitId order.
      const topCost = STATS[pending[0].u.unitType].cost;
      const top = pending.filter(m => STATS[m.u.unitType].cost === topCost);
      // Both sides reaching for the same empty cell at once (2026-12-03): the reveal happens inside it.
      // One lead per side enters (dearest unit first, then lowest id) and the two clash there; nobody
      // wins the cell outright, so neither team's unit order decides who gets it.
      const leadsOf = () => (['A', 'B']          ).map(tm => pending.filter(m => m.u.team === tm)
        .sort((x, y) => STATS[y.u.unitType].cost - STATS[x.u.unitType].cost || x.u.unitId - y.u.unitId)[0]);
      // Only a blind meeting overlaps: if both sides had already identified each other, the old
      // contested-cell rule (higher cost wins, equal cost blocks) still applies.
      const blind = new Set(pending.map(m => m.u.team)).size > 1 && (() => { const [la, lb] = leadsOf(); return expOf(la.u, 'B') < 2 || expOf(lb.u, 'A') < 2; })();
      if (blind && RULES.clashMode === 'ALL' && passable(s.cells, cell)) {
        const leads = leadsOf();
        for (const m of leads) {
          const prev = m.u.cell; m.u.cell = cell; settled.add(m.u.unitId); acted.add(m.u.unitId);
          if (m.u.fortifyStacks) m.u.fortifyStacks = 0;
          ev(s, { phase: 'P2', kind: 'MOVE', unitId: m.u.unitId, from: prev, to: cell });
          if (s.cells[cell].terrain === 'MUD') { m.u.statusFlags |= F_SLOWED; m.u.statusTimers[T_SLOWED] = 1; }
        }
        raise(leads[0].u, 'B', 2, 1); raise(leads[1].u, 'A', 2, 1);
        if (s.cells[cell].decoyOwner) { s.cells[cell].decoyOwner = null; ev(s, { phase: 'P2', kind: 'DECOY_REVEALED', cell }); }
        ev(s, { phase: 'P2', kind: 'CLASH', a: leads[0].u.unitId, b: leads[1].u.unitId, cell, visibleTo: ['A', 'B'] });
        for (const m of leads) enterCell(s, m.u, cell);
        stayers.add(cell);
        for (const m of pending) if (!leads.includes(m)) { settled.add(m.u.unitId); stayers.add(m.u.cell); ev(s, { phase: 'P2', kind: 'MOVE_LOST', unitId: m.u.unitId, cell }); }
        progress = true; continue;
      }
      // Equal-cost opposing claimants that already see each other mutually block: unitId must not decide.
      if (new Set(top.map(m => m.u.team)).size > 1) {
        for (const m of pending) { settled.add(m.u.unitId); stayers.add(m.u.cell); ev(s, { phase: 'P2', kind: 'MOVE_LOST', unitId: m.u.unitId, cell }); }
        progress = true; continue;
      }
      const win = pending[0];
      if (!passable(s.cells, cell)) { settled.add(win.u.unitId); stayers.add(win.u.cell); continue; }
      const prev = win.u.cell; win.u.cell = cell; stayers.add(cell); settled.add(win.u.unitId);
      if (win.u.fortifyStacks) win.u.fortifyStacks = 0;
      if (s.cells[cell].decoyOwner && s.cells[cell].decoyOwner !== win.u.team) { s.cells[cell].decoyOwner = null; ev(s, { phase: 'P2', kind: 'DECOY_REVEALED', cell }); }
      else if (s.cells[cell].decoyOwner === win.u.team) s.cells[cell].decoyOwner = null;
      ev(s, { phase: 'P2', kind: 'MOVE', unitId: win.u.unitId, from: prev, to: cell });
      applyExposureEvent(s, win.u, 'MOVE');
      if (s.cells[cell].terrain === 'HIGH') applyExposureEvent(s, win.u, 'HIGH');
      if (s.cells[cell].terrain === 'MUD') { win.u.statusFlags |= F_SLOWED; win.u.statusTimers[T_SLOWED] = 1; }
      enterCell(s, win.u, cell);
      acted.add(win.u.unitId);
      for (const m of pending.slice(1)) { settled.add(m.u.unitId); stayers.add(m.u.cell); ev(s, { phase: 'P2', kind: 'MOVE_LOST', unitId: m.u.unitId, cell }); }
      progress = true;
    }
  }
  // C3-S1 contact warning: a pair that became adjacent this turn cannot trade fire this turn.
  for (const m of moves) {
    if (m.u.cell === from.get(m.u.unitId)) continue;
    for (const e of alive(s, other(m.u.team))) {
      const wasAdj = dist(from.get(m.u.unitId) , from.get(e.unitId) ?? e.cell) <= 1;
      if (!wasAdj && dist(m.u.cell, e.cell) <= 1) {
        contactPairs.add(pairKey(m.u.unitId, e.unitId)); m.u.statusFlags |= F_CONTACT_HOLD; e.statusFlags |= F_CONTACT_HOLD;
        raise(m.u, e.team, 1); raise(e, m.u.team, 1); s.stats.contactHolds++;
        ev(s, { phase: 'P2', kind: 'CONTACT', a: m.u.unitId, b: e.unitId });
      }
    }
  }
  // --- P3 ATTACK (all damage buffered, written simultaneously) ---
  s.phase = 'P3';
  const dmgBuf = new Map                (); const killers = new Map                (); let attacks = 0;
  for (const c of all) {
    if (c.action !== 'ATTACK') continue;
    const a = unit(s, c.unitId); if (!a || a.hp <= 0 || c.targetCell === undefined) continue;
    acted.add(a.unitId); a.fortifyStacks = 0; attacks++;
    applyExposureEvent(s, a, 'ATTACK');
    const tc = c.targetCell;
    if (s.cells[tc].terrain === 'WALL') {
      if (dist(a.cell, tc) === 1) { s.cells[tc].wallHp -= wallDamage(a); if (s.cells[tc].wallHp <= 0) breakWall(s, tc); ev(s, { phase: 'P3', kind: 'WALL_HIT', unitId: a.unitId, cell: tc }); }
      continue;
    }
    const d = enemyAt(s, tc, a.team);
    if (!d) {
      if (s.cells[tc].decoyOwner && s.cells[tc].decoyOwner !== a.team) { s.cells[tc].decoyOwner = null; ev(s, { phase: 'P3', kind: 'DECOY_REVEALED', unitId: a.unitId, cell: tc }); }
      else ev(s, { phase: 'P3', kind: 'MISS', unitId: a.unitId, cell: tc });
      continue;
    }
    if (!canShoot(s, a, tc)) { ev(s, { phase: 'P3', kind: 'OUT_OF_RANGE', unitId: a.unitId, cell: tc }); continue; }
    if (contactPairs.has(pairKey(a.unitId, d.unitId))) { ev(s, { phase: 'P3', kind: 'CONTACT_HOLD', unitId: a.unitId, target: d.unitId }); continue; }
    if (d.statusFlags & F_DISGUISED) { d.statusFlags &= ~F_DISGUISED; applyExposureEvent(s, d, 'UNMASKED'); }
    // Lethal damage kills at once (user 2026-12-02): a defender already reduced to 0 HP does not fire
    // back. Both sides' *ordered* attacks still resolve simultaneously, so mutual kills stay possible and
    // the resolution order of the two command lists cannot favour either side.
    const parts = damageParts(s, a, d, hiddenAtStart.has(a.unitId)); const dmg = parts.total;
    dmgBuf.set(d.unitId, (dmgBuf.get(d.unitId) ?? 0) + dmg);
    if (a.team === 'A') s.dmgDealtA += dmg; else s.dmgDealtB += dmg;
    const lethal = d.hp - (dmgBuf.get(d.unitId) ?? 0) <= 0;
    ev(s, { phase: 'P3', kind: 'HIT', unitId: a.unitId, target: d.unitId, from: a.cell, to: d.cell, dmg, base: parts.base, enc: parts.enc, encN: parts.encN, flank: parts.flank, ambush: parts.ambush, lethal });
    if (lethal && !killers.has(d.unitId)) killers.set(d.unitId, a.unitId);
    if (!lethal && !(d.statusFlags & F_BLIND) && canShoot(s, d, a.cell)) {
      const cd = counterDamage(s, d, a); dmgBuf.set(a.unitId, (dmgBuf.get(a.unitId) ?? 0) + cd);
      if (d.team === 'A') s.dmgDealtA += cd; else s.dmgDealtB += cd;
      raise(d, a.team, 2);
      ev(s, { phase: 'P3', kind: 'COUNTER', unitId: d.unitId, target: a.unitId, from: d.cell, to: a.cell, dmg: cd });
      if (a.hp - (dmgBuf.get(a.unitId) ?? 0) <= 0 && !killers.has(a.unitId)) killers.set(a.unitId, d.unitId);
    }
  }
  for (const [id, d] of dmgBuf) { const u = unit(s, id) ; u.hp -= d; }
  if (attacks === 0) s.stats.turnsWithNoAttack++;
  // FORTIFY / IDLE bookkeeping
  for (const u of alive(s)) {
    const c = byUnit.get(u.unitId);
    if (c?.action === 'FORTIFY') { u.fortifyStacks = Math.min(u.fortifyStacks + 1, 3); applyExposureEvent(s, u, 'FORTIFY'); if (u.team === 'A') s.stats.fortifyTurnsA++; else s.stats.fortifyTurnsB++; acted.add(u.unitId); }
    else if (!acted.has(u.unitId)) { u.fortifyStacks = 0; }
  }
  // --- P4 TERRAIN ---
  s.phase = 'P4';
  for (const u of alive(s)) { if (s.cells[u.cell].terrain === 'HIGH') applyExposureEvent(s, u, 'HIGH'); }
  // --- P5 DEATH AND LEGACY ---
  s.phase = 'P5';
  const dead = s.units.filter(u => u.hp <= 0 && dmgBuf.has(u.unitId));
  const deadA = dead.filter(u => u.team === 'A').length, deadB = dead.filter(u => u.team === 'B').length;
  for (const k of dead) {
    const kid = killers.get(k.unitId); const killer = kid !== undefined ? unit(s, kid) : undefined;
    if (killer && killer.hp > 0) { killer.merit += STATS[k.unitType].cost * 10; if (killer.merit >= 40) killer.legacyTraits |= 1; }
    if (killer && killer.hp <= 0 && killers.get(killer.unitId) === k.unitId) s.stats.simultaneousKills++;
    // Legacy (will): adjacent ally with the lowest unitId inherits VENGEFUL and half the merit.
    const heir = alive(s, k.team).filter(f => dist(f.cell, k.cell) === 1).sort((a, b) => a.unitId - b.unitId)[0];
    if (heir) { heir.legacyTraits |= 2; heir.merit += div(k.merit, 2); ev(s, { phase: 'P5', kind: 'LEGACY', from: k.unitId, to: heir.unitId }); }
    ev(s, { phase: 'P5', kind: 'DEATH', unitId: k.unitId, cell: k.cell, team: k.team });
  }
  void deadA; void deadB;
  // --- P6 LINE COLLAPSE (C1-S1 forced displacement) ---
  s.phase = 'P6';
  doCollapse(s);
  // --- P7 TURN END ---
  s.phase = 'P7';
  for (const u of alive(s)) {
    for (const [ti, flag] of [[T_BLIND, F_BLIND], [T_DISGUISED, F_DISGUISED], [T_SLOWED, F_SLOWED]]         ) {
      if (u.statusFlags & flag) { u.statusTimers[ti]--; if (u.statusTimers[ti] <= 0) { u.statusFlags &= ~flag; u.statusTimers[ti] = 0; } }
    }
    u.statusFlags &= ~F_CONTACT_HOLD;
  }
  decayExposure(s);
  if (s.spotReveal) spotInSight(s);
  for (const id of campRecovery(s)) ev(s, { phase: 'P7', kind: 'CAMP_HEAL', unitId: id });
  scoreCapture(s);
  scoreDepth(s);
  scoreTouchdown(s);
  revealFlags(s);
  judge(s);
  if (!s.result) { s.turn++; updateCollapseWarning(s); s.cpA = cpFor(s, 'A'); s.cpB = cpFor(s, 'B'); s.phase = 'P0'; }
  else s.phase = 'FINISHED';
  void acted; void cpCost; void legalMoves; void seenBy; void colOf; void COLS; void neighbors; void ABILITY;
  return { rejected, events: s.events, stateHash: stateHash(s) };
}
function pairKey(a        , b        )         { return a < b ? a + ':' + b : b + ':' + a; }
function unit(s           , id        )                   { return s.units.find(u => u.unitId === id); }
function breakWall(s           , cell        )       { s.cells[cell].terrain = 'RUBBLE'; s.cells[cell].wallHp = 0; ev(s, { phase: s.phase, kind: 'WALL_BROKEN', cell }); }
/** A unit entering a cell sets off an enemy mine (2026-12-03). Mines never kill: they leave at least 1 HP,
 *  slow the victim and reveal it to the mine owner. That keeps them a scouting and delaying tool, so even a
 *  player who knows the enemy layout cannot win a level by mining every approach. Sappers clear them safely. */
function enterCell(s           , u      , cell        )       {
  const c = s.cells[cell]; if (!c.mine || c.mine === u.team) return;
  const owner = c.mine; c.mine = null;
  if (u.unitType === 'SAP') { ev(s, { phase: 'P2', kind: 'MINE_CLEARED', unitId: u.unitId, cell }); return; }
  const dmg = Math.max(0, Math.min(RULES.mineDamage, u.hp - 1));
  u.hp -= dmg; u.statusFlags |= F_SLOWED; u.statusTimers[T_SLOWED] = 1;
  raise(u, owner, 2, 1);
  ev(s, { phase: 'P2', kind: 'MINE', unitId: u.unitId, cell, dmg, visibleTo: ['A', 'B'] });
}
/** Cells a side may mine: open no-man's-land rows 3-5, never a deploy zone or an objective. */
export function mineZone(s           , team      )           {
  const out           = [];
  for (let i = 0; i < NCELL; i++) { const r = rowOf(i); if (r >= 3 && r <= 5 && passable(s.cells, i) && !s.cells[i].isCapturePoint && !s.cells[i].mine) out.push(i); }
  void team; return out;
}
/** Lays a side's mines during deployment. cap comes from the level (0-2). */
export function placeMines(s           , team      , cells          , cap         = RULES.mineCap)                {
  if (s.phase !== 'DEPLOY') return 'E_PHASE';
  if (cells.length > Math.min(cap, RULES.mineCap)) return 'E_MINE_COUNT';
  if (new Set(cells).size !== cells.length) return 'E_MINE_CELL';
  const zone = new Set(mineZone(s, team));
  for (const c of cells) if (!zone.has(c)) return 'E_MINE_CELL';
  for (const c of cells) s.cells[c].mine = team;
  return null;
}
function doAbility(s           , u      , c         )       {
  const tc = c.targetCell ; u.abilityUses++; u.fortifyStacks = 0; const t = unitAt(s, tc);
  if (u.team === 'A') s.stats.infoOpsA += (c.abilityId === 'JAM' || c.abilityId === 'MARK') ? 1 : 0; else s.stats.infoOpsB += (c.abilityId === 'JAM' || c.abilityId === 'MARK') ? 1 : 0;
  switch (c.abilityId) {
    case 'BREACH': if (s.cells[tc].terrain === 'WALL') breakWall(s, tc); break;
    case 'HEAL': if (t && t.team === u.team) { const amt = Math.min(RULES.healAmount, STATS[t.unitType].hp - t.hp, RULES.healCap - t.healReceived); t.hp += amt; t.healReceived += amt; ev(s, { phase: 'P1', kind: 'HEAL', unitId: u.unitId, target: t.unitId, amt }); } break;
    case 'JAM':
      if (t && t.team === u.team) { t.statusFlags |= F_DISGUISED; t.statusTimers[T_DISGUISED] = 3; applyExposureEvent(s, t, 'DISGUISE'); ev(s, { phase: 'P1', kind: 'DISGUISE', target: t.unitId, visibleTo: [u.team] }); }
      else if (t) { t.statusFlags |= F_BLIND; t.statusTimers[T_BLIND] = 2; if (t.statusFlags & F_DISGUISED) { t.statusFlags &= ~F_DISGUISED; applyExposureEvent(s, t, 'UNMASKED'); } ev(s, { phase: 'P1', kind: 'BLIND', target: t.unitId }); }
      else if (s.cells[tc].decoyOwner && s.cells[tc].decoyOwner !== u.team) { s.cells[tc].decoyOwner = null; ev(s, { phase: 'P1', kind: 'DECOY_REVEALED', cell: tc }); }
      break;
    case 'MARK': if (t && t.team !== u.team) { applyExposureEvent(s, t, 'MARKED'); ev(s, { phase: 'P1', kind: 'MARK', target: t.unitId }); }
      else if (s.cells[tc].decoyOwner && s.cells[tc].decoyOwner !== u.team) { s.cells[tc].decoyOwner = null; ev(s, { phase: 'P1', kind: 'DECOY_REVEALED', cell: tc }); } break;
    case 'DROP': if (!unitAt(s, tc) && passable(s.cells, tc)) { const prev = u.cell; u.cell = tc; ev(s, { phase: 'P1', kind: 'DROP', unitId: u.unitId, from: prev, to: tc }); enterCell(s, u, tc); } break;
    case 'INFILTRATE': if (!unitAt(s, tc) && passable(s.cells, tc)) { const prev = u.cell; u.cell = tc; ev(s, { phase: 'P1', kind: 'INFILTRATE', unitId: u.unitId, from: prev, to: tc }); enterCell(s, u, tc); } break;
  }
  applyExposureEvent(s, u, 'ABILITY');
}
/** Collapse order alternates ends. Which end goes first is seeded per match so neither side is
 *  structurally hit first (measured: a fixed A-first order cost A ~1.7x more collapse deaths). */
function collapseRowFor(s           , k        )         {
  const row = RULES.collapseRows[k];
  return collapseFlipped(s) ? 8 - row : row;
}
export function collapseFlipped(s           )          {
  if (s.collapseOrder === 'A_FIRST') return false;
  if (s.collapseOrder === 'B_FIRST') return true;
  return (toSeed(s.seed) & 1n) === 1n;
}
function updateCollapseWarning(s           )       {
  s.nextCollapseRow = null;
  if (s.collapseStartTurn === null || s.collapseIndex >= RULES.collapseRows.length - 1) return;
  const due = s.collapseStartTurn + s.collapseIndex * RULES.collapseEvery;
  if (s.turn + 1 === due || s.turn === due) s.nextCollapseRow = collapseRowFor(s, s.collapseIndex);
}
function doCollapse(s           )       {
  if (s.collapseStartTurn === null || s.collapseIndex >= RULES.collapseRows.length - 1) return;
  const due = s.collapseStartTurn + s.collapseIndex * RULES.collapseEvery;
  if (s.turn !== due) return;
  const row = collapseRowFor(s, s.collapseIndex); s.collapseIndex++;
  for (let c = 0; c < COLS; c++) s.cells[row * COLS + c].collapsed = true;
  s.collapsedRows |= 1 << row;
  for (let c = 0; c < COLS; c++) { const cell = row * COLS + c; if (s.cells[cell].decoyOwner) s.cells[cell].decoyOwner = null; }
  for (const u of alive(s).filter(x => rowOf(x.cell) === row).sort((a, b) => a.unitId - b.unitId)) {
    const opts = neighbors(u.cell).filter(n => passable(s.cells, n) && !unitAt(s, n));
    // (a clash partner standing on the same doomed row is moved independently by the same rule)
    const rank = (n        ) => { const k = stepKind(u.cell, n, u.team); return k === 'FWD' ? 0 : k === 'LAT' ? 1 : 2; };
    opts.sort((a, b) => rank(a) - rank(b) || a - b);
    if (opts.length) { const prev = u.cell; u.cell = opts[0]; s.stats.forcedDisplace++; ev(s, { phase: 'P6', kind: 'FORCED_DISPLACE', unitId: u.unitId, from: prev, to: u.cell }); }
    else { u.hp = 0; if (u.team === 'A') s.stats.collapseDeathsA++; else s.stats.collapseDeathsB++; ev(s, { phase: 'P6', kind: 'COLLAPSE_DEATH', unitId: u.unitId, cell: u.cell, team: u.team }); }
  }
  ev(s, { phase: 'P6', kind: 'COLLAPSE', row });
}
/** Rear-line pressure: every surviving unit in the enemy half scores by depth (section DEPTH, user 2026-11-29). */
function scoreDepth(s           )       {
  if (s.turn < RULES.captureFromTurn) return;
  for (const u of alive(s)) {
    // Optional variant: a unit with an enemy within 2 hexes is contested and scores nothing.
    if (s.depthContested && alive(s, other(u.team)).some(e => dist(e.cell, u.cell) <= 2)) continue;
    const p = depthPoints(s, u.team, u.cell); if (u.team === 'A') s.depthA += p; else s.depthB += p;
  }
}
function scoreCapture(s           )       {
  if (s.turn < RULES.captureFromTurn) return;
  for (let i = 0; i < s.cells.length; i++) {
    const c = s.cells[i]; if (!c.isCapturePoint || c.collapsed) continue;
    const near = (t      ) => alive(s, t).some(u => dist(u.cell, i) <= 1);
    const a = near('A'), b = near('B');
    if (a && !b) c.capturedBy = 'A'; else if (b && !a) c.capturedBy = 'B';
  }
  // One capture turn per round, awarded to whoever holds strictly more points.
  let a = 0, b = 0;
  for (const c of s.cells) if (c.isCapturePoint && !c.collapsed) { if (c.capturedBy === 'A') a++; else if (c.capturedBy === 'B') b++; }
  if (a > b) s.capTurnsA++; else if (b > a) s.capTurnsB++;
}
/** 达阵 (user 2026-11-29): a unit that ends a turn in the enemy end zone (the enemy's current back row)
 *  and is still there at the end of the next turn wins the match. */
export function inEndZone(s           , team      , cell        )          { return rowOf(cell) === enemyBackRow(s, team) && !s.cells[cell].collapsed; }
function scoreTouchdown(s           )       {
  for (const u of alive(s)) {
    // tdOpen: end zones score only from that turn. tdBlock: an adjacent enemy blocks (resets) the hold.
    const blocked = s.tdBlock && alive(s, other(u.team)).some(e => dist(e.cell, u.cell) <= 1);
    if (!s.touchdown || s.turn < s.tdOpen || blocked || !inEndZone(s, u.team, u.cell)) { if (u.tdTurn !== undefined) delete u.tdTurn; continue; }
    if (u.tdTurn === undefined) { u.tdTurn = s.turn; ev(s, { phase: 'P7', kind: 'TD_ENTER', unitId: u.unitId, cell: u.cell, team: u.team }); }
  }
}
/** 揭旗: a banner is revealed for good once an enemy unit ends a turn next to it. */
function revealFlags(s           )       {
  if (s.mode !== 'FLAG') return;
  for (const u of alive(s)) if (u.flag && !u.flagShown && alive(s, other(u.team)).some(e => dist(e.cell, u.cell) <= 1)) {
    u.flagShown = true; ev(s, { phase: 'P7', kind: 'FLAG_SHOWN', unitId: u.unitId, cell: u.cell, team: u.team });
  }
}
/** 揭旗: the side whose banner has fallen loses (both at once = no decision here). */
export function flagWin(s           )                      {
  if (s.mode !== 'FLAG') return null;
  const down = (t      ) => s.units.some(u => u.team === t && u.flag && u.hp <= 0);
  const a = down('A'), b = down('B');
  return b && !a ? 'A_WIN' : a && !b ? 'B_WIN' : null;
}
/** Team whose unit has held the enemy end zone through a full turn; null if none or both. */
export function touchdownWin(s           )                      {
  if (!s.touchdown) return null;
  const first = (t      ) => { let best = Infinity; for (const u of alive(s, t)) if (u.tdTurn !== undefined && s.turn - u.tdTurn >= s.tdHold) best = Math.min(best, u.tdTurn); return best; };
  const a = first('A'), b = first('B');
  if (a === Infinity && b === Infinity) return null;
  // Both sides in the end zone (2026-12-03): returning null here stalled the match until turn 30.
  // The earlier touchdown wins; touchdowns in the same turn go to the normal tie-break.
  if (a < b) return 'A_WIN';
  if (b < a) return 'B_WIN';
  return tieBreak(s);
}
export function judge(s           )       {
  const la = alive(s, 'A').length, lb = alive(s, 'B').length;
  const capGoal = s.objective === 'CAPTURE' ? s.objectiveParam : 0;
  if (la === 0 && lb === 0) s.result = tieBreak(s);
  else if (lb === 0) s.result = 'A_WIN';
  else if (la === 0) s.result = 'B_WIN';
  else if (s.objective === 'DECAPITATE' && !alive(s, 'B').some(u => u.unitType === 'CMD')) s.result = 'A_WIN';
  else if (capGoal > 0 && s.capTurnsA >= capGoal) s.result = 'A_WIN';
  else if (capGoal > 0 && s.capTurnsB >= capGoal) s.result = 'B_WIN';
  else if (flagWin(s) !== null) s.result = flagWin(s);
  else if (touchdownWin(s) !== null) s.result = touchdownWin(s);
  else if (depthWin(s) !== null) s.result = depthWin(s);
  else if (s.turn >= RULES.decisiveTurn && routed(s) !== null) s.result = routed(s);
  else if (s.turn >= RULES.maxTurns) s.result = tieBreak(s);
}
/** Deviation D2: in the decisive phase a side whose remaining cost is <= 1/3 of the enemy's is routed.
 *  Needed because forward-only movement makes survivors behind the enemy line unreachable. */
export function routed(s           )                      {
  const cost = (t      ) => alive(s, t).reduce((x, u) => x + STATS[u.unitType].cost, 0);
  const a = cost('A'), b = cost('B');
  if (a * 3 <= b) return 'B_WIN';
  if (b * 3 <= a) return 'A_WIN';
  return null;
}
export function depthWin(s           )                      {
  const goal = depthTarget(s.depthScheme               , s.depthGoalMult); if (goal <= 0) return null;
  const a = s.depthA >= goal, b = s.depthB >= goal;
  if (a && b) return s.depthA > s.depthB ? 'A_WIN' : s.depthB > s.depthA ? 'B_WIN' : null;
  return a ? 'A_WIN' : b ? 'B_WIN' : null;
}
/** Section 6.2 four-step tie-break chain. */
export function tieBreak(s           )                      {
  const costLeft = (t      ) => alive(s, t).reduce((x, u) => x + STATS[u.unitType].cost, 0);
  const hpLeft = (t      ) => alive(s, t).reduce((x, u) => x + u.hp, 0);
  const cmp                     = [[costLeft('A'), costLeft('B')], [hpLeft('A'), hpLeft('B')], [s.dmgDealtA, s.dmgDealtB], [s.depthA, s.depthB], [s.capTurnsA, s.capTurnsB]];
  for (const [a, b] of cmp) { if (a > b) return 'A_WIN'; if (b > a) return 'B_WIN'; }
  return 'DRAW';
}
export function stateHash(s           )         {
  return hashHex({ t: s.turn, u: s.units.map(u => [u.unitId, u.cell, u.hp, u.fortifyStacks, u.statusFlags, u.exposureToA, u.exposureToB, u.merit, u.legacyTraits, u.abilityUses, u.tdTurn ?? -1, u.flag ? (u.flagShown ? 2 : 1) : 0, u.veteranRank ?? 0]), c: s.cells.map(c => [c.terrain, c.collapsed ? 1 : 0, c.capturedBy, c.decoyOwner, c.mine ?? null]), cap: [s.capTurnsA, s.capTurnsB], dp: [s.depthA, s.depthB], d: [s.dmgDealtA, s.dmgDealtB], r: s.result });
}
