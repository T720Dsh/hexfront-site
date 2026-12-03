// Section 5.2 checks V1..V5.
import { NCELL, rowOf, neighbors, mirror180, dist } from '../core/hex.js';
import { makeCells, los } from '../core/board.js';
                                                

const open = (g           , i        ) => g[i] !== 'WALL';
const deployA = (g           ) => { const o           = []; for (let i = 0; i < NCELL; i++) if (open(g, i) && rowOf(i) <= 2) o.push(i); return o; };
const deployB = (g           ) => { const o           = []; for (let i = 0; i < NCELL; i++) if (open(g, i) && rowOf(i) >= 6) o.push(i); return o; };

/** V1: vertex-disjoint path count from row-2 frontier to row-6 frontier (node-split max flow, unit capacities). */
export function disjointPaths(g           )                                      {
  const N = NCELL * 2 + 2, S = N - 2, T = N - 1;
  const cap = new Map                (); const adj             = Array.from({ length: N }, () => []);
  const add = (u        , v        , c        ) => { const k = u + ',' + v; if (!cap.has(k)) { adj[u].push(v); adj[v].push(u); cap.set(k, 0); if (!cap.has(v + ',' + u)) cap.set(v + ',' + u, 0); } cap.set(k, cap.get(k)  + c); };
  for (let i = 0; i < NCELL; i++) {
    if (!open(g, i)) continue;
    const r = rowOf(i); if (r < 2 || r > 6) continue;
    add(i * 2, i * 2 + 1, 1);
    for (const n of neighbors(i)) if (open(g, n) && rowOf(n) >= 2 && rowOf(n) <= 6) add(i * 2 + 1, n * 2, 1);
    if (r === 2) add(S, i * 2, 1);
    if (r === 6) add(i * 2 + 1, T, 1);
  }
  let flow = 0;
  for (;;) {
    const prev = new Array(N).fill(-1); prev[S] = S; const q = [S];
    while (q.length && prev[T] < 0) { const u = q.shift() ; for (const v of adj[u]) if (prev[v] < 0 && cap.get(u + ',' + v)  > 0) { prev[v] = u; q.push(v); } }
    if (prev[T] < 0) break;
    for (let v = T; v !== S; v = prev[v]) { const u = prev[v]; cap.set(u + ',' + v, cap.get(u + ',' + v)  - 1); cap.set(v + ',' + u, cap.get(v + ',' + u)  + 1); }
    flow++;
  }
  const paths             = [];
  for (const v of adj[S]) if (cap.get(v + ',' + S)  > 0) {
    const p           = []; let u = v;
    while (u !== T) { if (u % 2 === 0) p.push(u >> 1); const nx = adj[u].find(w => w !== S && cap.get(w + ',' + u)  > 0 && (w > u ? cap.has(u + ',' + w) : true) && !(w % 2 === 0 && w === u - 1)); if (nx === undefined) break; u = nx; }
    paths.push(p);
  }
  return { flow, paths };
}

function bfsLen(g           , from          , to             )         {
  const d = new Array(NCELL).fill(-1); const q = [...from]; for (const f of from) d[f] = 0;
  while (q.length) { const u = q.shift() ; if (to.has(u)) return d[u]; for (const n of neighbors(u)) if (open(g, n) && d[n] < 0) { d[n] = d[u] + 1; q.push(n); } }
  return -1;
}

                                                                                                                           
export function validateLevel(g           )             {
  const fails           = [];
  const { flow, paths } = disjointPaths(g);
  if (flow < 3) fails.push('V1');
  const target = new Set(deployB(g));
  const lens = paths.slice(0, 3).map(p => p.length ? bfsLen(g, [p[0]], target) + 2 : 99);
  const v2 = lens.length >= 3 ? Math.max(...lens) - Math.min(...lens) : 99;
  if (v2 > 2) fails.push('V2');
  let v3 = 0; for (let i = 0; i < NCELL; i++) { const m = mirror180(i); if (m >= 0 && (g[i] === 'WALL') !== (g[m] === 'WALL')) v3++; }
  if (v3 > 0) fails.push('V3');
  const cells = makeCells(g); let v4 = 0;
  // V4 (deviation, see docs/DEVIATIONS.md): entry cores rows 0-1 vs 7-8, within max vision 5.
  const a = deployA(g).filter(c => rowOf(c) <= 1), b = deployB(g).filter(c => rowOf(c) >= 7);
  for (const x of a) for (const y of b) if (dist(x, y) <= 5 && los(cells, x, y)) v4++;
  if (v4 > 0) fails.push('V4');
  let v5 = 0; for (let i = 0; i < NCELL; i++) if (open(g, i)) v5++;
  if (v5 < 58 || v5 > 66) fails.push('V5');
  return { valid: fails.length === 0, v1: flow, v2, v3, v4, v5, fails };
}
