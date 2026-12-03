// Shared driver used by the simulator, replays and the browser game.
import { Rng, deriveSeed } from '../core/rng.js';
import { STATS, RULES,               } from '../core/data.js';
import { rowOf } from '../core/hex.js';
import { newState, deploy, deployZone, startMatch, resolveTurn, mineZone } from '../core/resolve.js';
import { generateLevel,               } from '../level/generate.js';
import { plan,             } from '../ai/ai.js';
                                                                 
                                                    

/** Deterministic auto-deploy: expensive/fragile units to the back rows, front-liners forward. */
export function autoDeploy(s           , team      , army            , rng     , opt                           )                                                         {
  const zone = deployZone(s, team).filter(c => !s.units.some(u => u.cell === c));
  const depth = (c        ) => team === 'A' ? rowOf(c) : 8 - rowOf(c);
  const front = rng.shuffle(zone.filter(c => depth(c) === 2)), mid = rng.shuffle(zone.filter(c => depth(c) === 1)), back = rng.shuffle(zone.filter(c => depth(c) === 0));
  const frontline = new Set          (['JUG', 'RIF', 'DEM', 'SKI', 'PAR', 'INF']);
  const order = [...army].sort((a, b) => Number(frontline.has(b)) - Number(frontline.has(a)) || STATS[b].cost - STATS[a].cost);
  const out                                                         = [];
  // Difficulty knob (user 2026-12-02): on later levels the enemy puts its shooters on high ground,
  // which gives them +1 range and +1 vision, e.g. snipers posted on a bell tower.
  const highGround = opt?.preferHigh
    ? rng.shuffle(zone.filter(c => s.cells[c].terrain === 'HIGH'))
    : [];
  const ranged = new Set          (['SNP', 'SUP', 'JAM']);
  const takeHigh = (t          ) => {
    if (!ranged.has(t)) return -1;
    while (highGround.length) {
      const c = highGround.shift() ;
      for (const pool of [front, mid, back]) { const i = pool.indexOf(c); if (i >= 0) { pool.splice(i, 1); return c; } }
    }
    return -1;
  };
  for (const t of order) {
    const high = takeHigh(t);
    if (high >= 0) { out.push({ unitType: t, cell: high }); continue; }
    const pool = frontline.has(t) ? [front, mid, back] : [back, mid, front];
    const src = pool.find(p => p.length); if (!src) break;
    out.push({ unitType: t, cell: src.shift()  });
  }
  // 揭旗: the banner goes to a random back-line (non-frontline) unit so its position cannot be learned.
  if (s.mode === 'FLAG' && out.length) {
    const back = out.filter(p => !frontline.has(p.unitType)); const pool = back.length ? back : out;
    rng.pick(pool).flag = true;
  }
  return out;
}
/** Mines for a computer side: spread across lanes, deterministic per seed. */
export function autoMines(s           , team      , count        , rng     )           {
  if (count <= 0) return [];
  const zone = mineZone(s, team);
  // Mine the row nearest one's own side so the field guards the approach without blocking one's own push.
  const near = zone.filter(c => team === 'A' ? rowOf(c) === 3 : rowOf(c) === 5);
  const pool = rng.shuffle(near.length >= count ? near : zone);
  return pool.slice(0, Math.min(count, RULES.mineCap));
}
/** Greedy enemy army for a level: cycle the tier's type pool until the budget is spent. */
export function levelArmy(level          )             {
  const out             = []; let left = level.enemyBudget; let i = 0; let guard = 0;
  // Decapitation objectives are only meaningful if the enemy actually fields a commander: reserve its
  // cost first, otherwise the greedy fill spends the whole budget and the level is won on turn one.
  const needsCmd = (level.objective === 'DECAPITATE' || level.objective === 'CAPTURE_AND_DECAP') && level.enemyTypePool.includes('CMD');
  if (needsCmd && STATS.CMD.cost <= left) { out.push('CMD'); left -= STATS.CMD.cost; }
  // Infiltrators and mortars sit at the end of the pool, so the greedy fill below never reached them.
  // Reserve one of each the level allows, so later levels really do get attacked from behind.
  const featured = (['INF', 'MOR']              ).filter(t => level.enemyTypePool.includes(t));
  for (const t of featured) if (STATS[t].cost <= left) { out.push(t); left -= STATS[t].cost; }
  const pool = level.enemyTypePool.filter(t => !(needsCmd && t === 'CMD') && !featured.includes(t));
  while (left > 0 && out.length < 12 && guard++ < 200) {
    const t = pool[i++ % pool.length];
    if (STATS[t].cost <= left) { out.push(t); left -= STATS[t].cost; }
    else if (!pool.some(p => STATS[p].cost <= left)) break;
  }
  return out;
}
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          
export function setupMatch(cfg                                                                                                                                                                                                                                                                                                                                                                                            )                                        {
  const level = generateLevel(cfg.seed, cfg.tier);
  const state = newState({ matchId: 'm' + cfg.seed + 't' + cfg.tier, seed: cfg.seed, grid: level.terrainGrid, capturePoints: level.capturePoints, collapseStartTurn: level.collapseStartTurn ?? 4, objective: level.objective, objectiveParam: level.objectiveParam, depthScheme: cfg.depthScheme, depthGoalMult: cfg.depthGoalMult, depthContested: cfg.depthContested, collapseOrder: cfg.collapseOrder, retreatRule: cfg.retreatRule, retreatCost2: cfg.retreatCost2, autoOrders: cfg.autoOrders, encircle: cfg.encircle, touchdown: cfg.touchdown, mode: cfg.mode, tdHold: cfg.tdHold, tdOpen: cfg.tdOpen, tdBlock: cfg.tdBlock });
  return { state, level };
}
export function playMatch(cfg             )                                                            {
  const t0 = Date.now();
  const { state, level } = setupMatch(cfg);
  const rngA = new Rng(deriveSeed(cfg.seed, 11)), rngB = new Rng(deriveSeed(cfg.seed, 22)), rngD = new Rng(deriveSeed(cfg.seed, 33));
  deploy(state, 'A', autoDeploy(state, 'A', cfg.armyA, rngD));
  deploy(state, 'B', autoDeploy(state, 'B', cfg.armyB, rngD));
  startMatch(state);
  while (!state.result) {
    const a            = plan(state, 'A', cfg.aiA, rngA, cfg.budgetMs);
    const b            = plan(state, 'B', cfg.aiB, rngB, cfg.budgetMs);
    resolveTurn(state, { A: a, B: b });
  }
  return { state, level, durationMs: Date.now() - t0 };
}
