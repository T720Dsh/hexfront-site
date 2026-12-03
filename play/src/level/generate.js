// Section 5: deterministic level generator. (seed, tier) -> LevelDef is a pure function.
import { Rng } from '../core/rng.js';
import { NCELL, COLS, cellId, colOf, rowOf, mirror180, neighbors } from '../core/hex.js';
                                                
                                                
import { TIERS } from './tiers.js';
import { validateLevel } from './validate.js';
import { RULES } from '../core/data.js';

/** Points the enemy may actually spend: the scaled budget, clamped to the deploy limit. */
function enemyPoints(t                                        )         {
  return Math.max(2, Math.min(RULES.budget, Math.round(t.budget * t.enemyScale / 100)));
}
/** Surplus beyond the deploy limit becomes veteran ranks: +1 HP and +1 attack each. */
function veteranLevel(t                                        )         {
  const wanted = Math.round(t.budget * t.enemyScale / 100);
  return Math.max(0, Math.min(2, Math.floor((wanted - RULES.budget) / 14)));
}

                           
                                                                                               
                                                                                     
                                                                                                
                       
                                                                                                                  
 

function symmetrize(g           )       {
  for (let i = 0; i < NCELL; i++) { const m = mirror180(i); if (m >= 0 && i < m) g[m] = g[i]; }
  for (let r = 0; r < 9; r++) if (r & 1) g[cellId(10, r)] = 'WALL'; // odd rows: col 10 has no mirror
}
function carve(g           , c        , r        )       { if (c >= 0 && c < COLS && r >= 0 && r < 9) g[cellId(c, r)] = 'PLAIN'; }

export function buildGrid(seed        , tier        )                                      {
  const rng = new Rng(seed);
  const g            = new Array(NCELL).fill('WALL');
  const lanes = [1, 5, 9];
  for (const c of lanes) for (let r = 0; r < 9; r++) carve(g, c, r);
  for (const c of lanes) {
    const kr = 2 + rng.next(2); const d = c === 9 ? -1 : c === 1 ? 1 : rng.pick([-1, 1]);
    for (let r = kr; r <= 8 - kr; r++) carve(g, c + d, r);
    g[cellId(c, 4)] = 'WALL'; // the lane must jog sideways at the midline: no straight sightline
  }
  for (let c = 2; c <= 4; c++) for (let r = 3; r <= 4; r++) carve(g, c, r);
  for (const r of [0, 8]) for (let c = 1; c <= 9; c++) carve(g, c, r);
  for (const r of [2, 6]) { const p = rng.next(2); for (let c = lanes[p]; c <= lanes[p + 1]; c++) carve(g, c, r); }
  symmetrize(g);
  const t = TIERS[tier - 1]; const open = () => { const o           = []; for (let i = 0; i < NCELL; i++) if (g[i] === 'PLAIN' && rowOf(i) >= 2 && rowOf(i) <= 4) o.push(i); return o; };
  const place = (kind         , n        ) => { const pool = rng.shuffle(open()); for (let k = 0; k < Math.min(n, pool.length); k++) g[pool[k]] = kind; };
  place('COVER', Math.min(t.cover, 7)); place('HIGH', Math.min(t.high, 3)); place('MUD', Math.min(t.mud, 3));
  symmetrize(g);
  const capA = cellId(3, 4); const caps = [capA, mirror180(capA)];
  for (const c of caps) g[c] = 'PLAIN';
  return { grid: g, caps };
}

/** Small tutorial maps (width < 11): one open central band, a little cover, no lanes. V1/V2/V5 do not apply. */
export function buildSmall(seed        , tier        )                                      {
  const rng = new Rng(seed); const t = TIERS[tier - 1];
  const g            = new Array(NCELL).fill('WALL');
  const lo = (11 - t.width) >> 1, hi = lo + t.width - 1;
  for (let r = 0; r < 9; r++) for (let c = lo; c <= hi; c++) g[cellId(c, r)] = 'PLAIN';
  symmetrize(g);
  const mid           = []; for (let i = 0; i < NCELL; i++) if (g[i] === 'PLAIN' && rowOf(i) >= 3 && rowOf(i) <= 4) mid.push(i);
  const pool = rng.shuffle(mid); for (let k = 0; k < Math.min(t.cover, pool.length); k++) g[pool[k]] = 'COVER';
  if (t.high) g[pool[pool.length - 1]] = 'HIGH';
  symmetrize(g);
  const capA = cellId(lo + 1, 4); g[capA] = 'PLAIN'; g[mirror180(capA)] = 'PLAIN';
  return { grid: g, caps: [capA, mirror180(capA)] };
}

export function generateLevel(seed        , tier        )           {
  if (TIERS[tier - 1].width < 11) {
    const { grid, caps } = buildSmall(seed, tier); const t = TIERS[tier - 1];
    return { levelId: tier, seed, tier, terrainGrid: grid, capturePoints: caps, enemyBudget: enemyPoints(t), enemyVeteran: veteranLevel(t), enemyTypePool: t.pool,
      aiTier: t.ai, collapseStartTurn: t.collapse, objective: t.objective, objectiveParam: t.param, repairs: 0, fallback: false };
  }
  let { grid, caps } = buildGrid(seed, tier);
  let repairs = 0; let ok = validateLevel(grid);
  while (!ok.valid && repairs < 60) {
    const before = grid.slice();
    if (ok.fails.includes('V4')) blockSightline(grid, caps);
    else if (ok.fails.includes('V1') || ok.fails.includes('V5') && ok.v5 < 58) openBestWall(grid);
    else if (ok.fails.includes('V5')) closeFarCell(grid, caps);
    else if (ok.fails.includes('V2')) openBestWall(grid);
    symmetrize(grid); repairs++;
    const next = validateLevel(grid);
    if (next.v1 < 3 && ok.v1 >= 3) { for (let i = 0; i < NCELL; i++) grid[i] = before[i]; grid[pickAltBlock(grid, caps, repairs)] = 'WALL'; symmetrize(grid); }
    ok = validateLevel(grid);
  }
  let fallback = false;
  if (!ok.valid) { grid = buildGrid('fallback-' + (tier % 5), 1).grid; fallback = true; }
  const t = TIERS[tier - 1];
  return { levelId: tier, seed, tier, terrainGrid: grid, capturePoints: caps, enemyBudget: enemyPoints(t), enemyVeteran: veteranLevel(t), enemyTypePool: t.pool,
    aiTier: t.ai, collapseStartTurn: t.collapse, objective: t.objective, objectiveParam: t.param, repairs, fallback };
}
void colOf;
import { makeCells, los } from '../core/board.js';
import { line, dist } from '../core/hex.js';
function deploySight(g           )                          {
  const cells = makeCells(g);
  for (let a = 0; a < NCELL; a++) if (g[a] !== 'WALL' && rowOf(a) <= 1)
    for (let b = 0; b < NCELL; b++) if (g[b] !== 'WALL' && rowOf(b) >= 7 && dist(a, b) <= 5 && los(cells, a, b)) return [a, b];
  return null;
}
/** V4 repair: wall the middle-row cell of one seeing pair (never a capture point). */
function blockSightline(g           , caps          )       {
  const pair = deploySight(g); if (!pair) return;
  const mid = line(pair[0], pair[1]).filter(c => rowOf(c) >= 3 && rowOf(c) <= 5 && g[c] !== 'WALL' && !caps.includes(c));
  mid.sort((x, y) => Math.abs(rowOf(x) - 4) - Math.abs(rowOf(y) - 4) || x - y);
  if (mid.length) g[mid[0]] = 'COVER' === g[mid[0]] ? 'WALL' : 'WALL';
}
function openBestWall(g           )       {
  let best = -1, score = -1;
  for (let i = 0; i < NCELL; i++) if (g[i] === 'WALL' && rowOf(i) !== 4) { const s = neighbors(i).filter(n => g[n] !== 'WALL').length; if (s > score) { score = s; best = i; } }
  if (best >= 0) g[best] = 'PLAIN';
}
function closeFarCell(g           , caps          )       {
  let best = -1, far = -1;
  for (let i = 0; i < NCELL; i++) if (g[i] === 'PLAIN' && rowOf(i) >= 1 && rowOf(i) <= 7 && !caps.includes(i)) { const d = Math.min(...caps.map(c => Math.abs(rowOf(c) - rowOf(i)) + Math.abs(colOf(c) - colOf(i)))); if (d > far) { far = d; best = i; } }
  if (best >= 0) g[best] = 'WALL';
}
function pickAltBlock(g           , caps          , salt        )         {
  const opts           = []; for (let i = 0; i < NCELL; i++) if (g[i] === 'PLAIN' && rowOf(i) === 3 && !caps.includes(i)) opts.push(i);
  return opts.length ? opts[salt % opts.length] : caps[0];
}
