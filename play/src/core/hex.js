// Offset-r (odd rows shifted right) on an 11 x 9 board. Cell id = row * 11 + col.
import { div, roundDiv } from './fixed.js';
export const COLS = 11, ROWS = 9, NCELL = 99;
export function cellId(c        , r        )         { return r * COLS + c; }
export function colOf(id        )         { return id % COLS; }
export function rowOf(id        )         { return div(id, COLS); }
export function inBounds(c        , r        )          { return c >= 0 && c < COLS && r >= 0 && r < ROWS; }
export function cube(id        )                           {
  const c = colOf(id), r = rowOf(id); const x = c - div(r - (r & 1), 2); const z = r; return [x, -x - z, z];
}
export function fromCube(x        , z        )         { return cellId(x + div(z - (z & 1), 2), z); }
export function dist(a        , b        )         {
  const [ax, ay, az] = cube(a), [bx, by, bz] = cube(b);
  return Math.max(Math.abs(ax - bx), Math.abs(ay - by), Math.abs(az - bz));
}
const EVEN                     = [[1, 0], [0, -1], [-1, -1], [-1, 0], [-1, 1], [0, 1]];
const ODD                     = [[1, 0], [1, -1], [0, -1], [-1, 0], [0, 1], [1, 1]];
export function neighbors(id        )           {
  const c = colOf(id), r = rowOf(id); const out           = [];
  for (const [dc, dr] of (r & 1) ? ODD : EVEN) if (inBounds(c + dc, r + dr)) out.push(cellId(c + dc, r + dr));
  return out;
}
/** Team A advances toward row 8, team B toward row 0. */
export function forwardDir(team           )         { return team === 'A' ? 1 : -1; }
export function stepKind(from        , to        , team           )                                  {
  if (!neighbors(from).includes(to)) return 'NONE';
  const dr = rowOf(to) - rowOf(from);
  if (dr === 0) return 'LAT';
  return dr === forwardDir(team) ? 'FWD' : 'BACK';
}
/** 180-degree point reflection about the board centre (5,4). */
export function mirror180(id        )         {
  const c = colOf(id), r = rowOf(id); const mc = 10 - c - (r & 1);
  return mc >= 0 ? cellId(mc, 8 - r) : -1;
}
/** Integer cube-lerp line from a to b inclusive (no floating point). */
export function line(a        , b        )           {
  const n = dist(a, b); if (n === 0) return [a];
  const [ax, ay, az] = cube(a), [bx, by, bz] = cube(b); const K = 1000, D = n * K; const out           = [];
  for (let i = 0; i <= n; i++) {
    const X = ax * (n - i) * K + bx * i * K + 1, Y = ay * (n - i) * K + by * i * K + 2, Z = az * (n - i) * K + bz * i * K - 3;
    let rx = roundDiv(X, D), ry = roundDiv(Y, D), rz = roundDiv(Z, D);
    const dx = Math.abs(rx * D - X), dy = Math.abs(ry * D - Y), dz = Math.abs(rz * D - Z);
    if (dx > dy && dx > dz) rx = -ry - rz; else if (dy > dz) ry = -rx - rz; else rz = -rx - ry;
    out.push(fromCube(rx, rz));
  }
  return out;
}
