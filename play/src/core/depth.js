// Rear-line pressure scoring (user decision 2026-11-29): units deep in the enemy half score each turn.
// Level 1..4 = how close the cell is to the enemy's CURRENT back row (the last surviving row on their side),
// so the top-value row moves inward as collapse destroys the old baselines.
import { rowOf, COLS, ROWS } from './hex.js';
                                                  

                                                                               
export const DEPTH_SCHEMES                = ['NONE', 'LINEAR', 'DOUBLE', 'TRIPLE', 'BASELINE'];
/** Points per unit per turn at level 1..4 (index 0 unused). */
export const DEPTH_POINTS                                = {
  NONE: [0, 0, 0, 0, 0],
  LINEAR: [0, 1, 2, 3, 4],
  DOUBLE: [0, 1, 2, 4, 8],
  TRIPLE: [0, 1, 3, 9, 27],
  BASELINE: [0, 1, 1, 1, 6],
};
/** Score victory = goalMult "baseline unit-turns" for every scheme, so schemes stay comparable.
 *  goalMult 0 disables score victory: depth then only decides the turn-30 tie-break. */
export function depthTarget(scheme             , goalMult        )         { return DEPTH_POINTS[scheme][4] * goalMult; }

function rowAlive(s           , r        )          {
  for (let c = 0; c < COLS; c++) if (!s.cells[r * COLS + c].collapsed) return true;
  return false;
}
/** Enemy back row as seen by 'team': A attacks toward high rows, B toward low rows. */
export function enemyBackRow(s           , team      )         {
  if (team === 'A') { for (let r = ROWS - 1; r >= 0; r--) if (rowAlive(s, r)) return r; return 0; }
  for (let r = 0; r < ROWS; r++) if (rowAlive(s, r)) return r;
  return ROWS - 1;
}
/** 0 when the cell is not in the enemy half; otherwise 1..4 with 4 = current enemy back row. */
export function depthLevel(s           , team      , cell        )         {
  const r = rowOf(cell); const back = enemyBackRow(s, team);
  const inEnemyHalf = team === 'A' ? r >= 5 : r <= 3;
  if (!inEnemyHalf) return 0;
  const gap = team === 'A' ? back - r : r - back;
  if (gap < 0) return 0;
  return Math.max(1, 4 - gap);
}
export function depthPoints(s           , team      , cell        )         {
  return DEPTH_POINTS[s.depthScheme               ][depthLevel(s, team, cell)];
}
