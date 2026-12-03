// Section 4: three AI tiers. All deterministic; randomness only from the injected Rng.
import { Rng } from '../core/rng.js';
import { alive, other, cpFor } from '../core/rules.js';
import { resolveTurn } from '../core/resolve.js';
import { expOf } from '../core/visibility.js';
import { STATS, TYPES } from '../core/data.js';
import { stepKind } from '../core/hex.js';
import { scoreEasy, greedyPlan, evaluate, candidates } from './eval.js';
                                                                       

                                                
function clone(s           )            { return structuredClone(s); }

export function easyPlan(s           , me      )            {
  return greedyPlan(s, me, cpFor(s, me), (u, c) => scoreEasy(s, u, c));
}
/** Normal: build up to 12 plan variants, simulate the opponent's greedy reply, keep the best outcome. */
export function normalPlan(s           , me      , rng     )            {
  const base = easyPlan(s, me); let best = base, bestV = -1e9; const variants              = [base];
  for (let i = 0; i < 11; i++) {
    const noise = new Map                ();
    variants.push(greedyPlan(s, me, cpFor(s, me), (u, c) => { const k = u.unitId + c.action + (c.targetCell ?? ''); if (!noise.has(k)) noise.set(k, rng.next(31) - 15); return scoreEasy(s, u, c) + noise.get(k) ; }));
  }
  for (const p of variants) {
    const sim = determinize(s, me, rng); const opp = easyPlan(sim, other(me));
    resolveTurn(sim, me === 'A' ? { A: p, B: opp } : { A: opp, B: p });
    const v = evaluate(sim, me) + (sim.result === (me + '_WIN') ? 500 : 0);
    if (v > bestV) { bestV = v; best = p; }
  }
  return best;
}
/** PIMC-lite: sample hidden enemies from belief, roll out several turns with softmax-greedy play. */
/** Default 950 ms keeps a 30-turn match under the 30 s budget (section 4.4 / P2-8). */
export function hardPlan(s           , me      , rng     , budgetMs = 950)            {
  const t0 = Date.now(); const roots              = [easyPlan(s, me)];
  for (let i = 0; i < 7; i++) { const n = new Map                (); roots.push(greedyPlan(s, me, cpFor(s, me), (u, c) => { const k = u.unitId + c.action + (c.targetCell ?? ''); if (!n.has(k)) n.set(k, rng.next(41) - 20); return scoreEasy(s, u, c) + n.get(k) ; })); }
  const tot = roots.map(() => 0), cnt = roots.map(() => 0); let iter = 0;
  // Stop before the next rollout would overrun: estimate it from the slowest one so far.
  let slowest = 0;
  while (iter < 3000 && Date.now() - t0 + slowest < budgetMs) {
    const it0 = Date.now();
    const i = iter % roots.length; const sim = determinize(s, me, rng);
    let pa = roots[i];
    for (let d = 0; d < 4 && !sim.result; d++) {
      const opp = easyPlan(sim, other(me)); const mine = d === 0 ? pa : easyPlan(sim, me);
      resolveTurn(sim, me === 'A' ? { A: mine, B: opp } : { A: opp, B: mine });
      pa = mine;
    }
    tot[i] += evaluate(sim, me) + (sim.result === (me + '_WIN') ? 800 : sim.result === (other(me) + '_WIN') ? -800 : 0); cnt[i]++; iter++;
    slowest = Math.max(slowest, Date.now() - it0);
  }
  let bi = 0; for (let i = 1; i < roots.length; i++) if (cnt[i] && tot[i] / cnt[i] > tot[bi] / Math.max(1, cnt[bi])) bi = i;
  return roots[bi];
}
/** Replace every enemy the AI cannot fully see with a belief-sampled stand-in (E0 hidden ones are dropped). */
export function determinize(s           , me      , rng     )            {
  const sim = clone(s); sim.events = [];
  sim.units = sim.units.filter(u => u.hp <= 0 || u.team === me || expOf(u, me) > 0);
  for (const u of sim.units) {
    if (u.team === me || u.hp <= 0 || expOf(u, me) === 2) continue;
    const t = TYPES[rng.next(TYPES.length - 1)];
    u.unitType = t; u.hp = STATS[t].hp; u.fortifyStacks = 0;
  }
  return sim;
}
function rawPlan(s           , me      , tier        , rng     , budgetMs         )            {
  if (tier === 'EASY') return easyPlan(s, me);
  if (tier === 'NORMAL') return normalPlan(s, me, rng);
  return hardPlan(s, me, rng, budgetMs);
}
/** Under standing orders the AI plays by the same rules as a human: it only issues special commands
 *  (abilities, decoys, retreat steps) plus stance changes; everything else is automatic. */
export function plan(s           , me      , tier        , rng     , budgetMs         )            {
  const p = rawPlan(s, me, tier, rng, budgetMs);
  if (!s.autoOrders) return p;
  const out            = [];
  for (const c of p) {
    const u = s.units.find(x => x.unitId === c.unitId); if (!u) continue;
    if (c.action === 'ABILITY' || c.action === 'DECOY') out.push(c);
    else if (c.action === 'MOVE' && c.targetCell !== undefined && stepKind(u.cell, c.targetCell, me) === 'BACK') out.push(c);
  }
  // Badly hurt units go home to heal; healed ones go back to advancing.
  for (const u of alive(s, me)) {
    const frac = u.hp * 100 / STATS[u.unitType].hp;
    if (u.stance !== 'RECALL' && frac <= 34 && !out.some(c => c.unitId === u.unitId)) out.push({ unitId: u.unitId, action: 'RECALL' });
    else if (u.stance === 'RECALL' && u.hp >= STATS[u.unitType].hp) out.push({ unitId: u.unitId, action: 'ADVANCE' });
  }
  return out;
}
void candidates; void alive;
                     
