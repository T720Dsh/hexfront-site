import { NCELL, line, dist } from './hex.js';
                                                
export const TERRAIN_DEF                          = { PLAIN: 0, WALL: 0, COVER: 1, HIGH: 1, MUD: 0, RUBBLE: 1 };
export function makeCells(grid           )         {
  const out         = [];
  for (let i = 0; i < NCELL; i++) out.push({ terrain: grid[i], wallHp: grid[i] === 'WALL' ? 6 : 0, isCapturePoint: false, capturedBy: null, collapsed: false, decoyOwner: null });
  return out;
}
export function passable(cells        , id        )          { return id >= 0 && id < NCELL && cells[id].terrain !== 'WALL' && !cells[id].collapsed; }
/** Line of sight / fire. WALL blocks everything; COVER and RUBBLE block shots with range >= 3. */
export function clearLine(cells        , a        , b        , longShot         )          {
  const pts = line(a, b);
  for (let i = 1; i < pts.length - 1; i++) {
    const t = cells[pts[i]].terrain;
    if (t === 'WALL') return false;
    if (longShot && (t === 'COVER' || t === 'RUBBLE')) return false;
  }
  return true;
}
/** Symmetric check: true only if both directions are clear (integer rounding can differ). */
export function los(cells        , a        , b        , longShot = false)          {
  return clearLine(cells, a, b, longShot) && clearLine(cells, b, a, longShot);
}
export function inRange(a        , b        , r        )          { return dist(a, b) <= r; }
