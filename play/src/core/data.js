// Section 2 numbers. Multipliers are stored x100.
// Balance pass D8 (2026-11-29): JUG hp 9->8, DEM atk 5->4, SNP hp 3->4 (see docs/BUILD-REPORT.md).
// 2026-12-03: INF (infiltrator) and MOR (mortar) added so battles cross over: one slips behind the
// line, the other shells it from behind cover. Appended at the end so existing matrix rows keep their index.
                                                                                                                                     
export const TYPES             = ['RIF', 'JUG', 'SKI', 'SNP', 'SUP', 'DEM', 'SAP', 'JAM', 'SCT', 'PAR', 'MED', 'CMD', 'INF', 'MOR'];
                                                                                                                     
export const STATS                          = {
  RIF: { hp: 6, atk: 4, def: 2, rng: 1, vis: 2, cost: 2, name: '步枪兵' },
  JUG: { hp: 8, atk: 4, def: 3, rng: 1, vis: 1, cost: 4, name: '重甲兵' },
  SKI: { hp: 4, atk: 4, def: 1, rng: 1, vis: 3, cost: 2, name: '轻装兵' },
  SNP: { hp: 5, atk: 6, def: 1, rng: 4, vis: 4, cost: 4, name: '狙击手' },
  SUP: { hp: 5, atk: 5, def: 2, rng: 3, vis: 2, cost: 3, name: '机枪手' },
  DEM: { hp: 5, atk: 4, def: 2, rng: 1, vis: 2, cost: 3, name: '爆破兵' },
  SAP: { hp: 5, atk: 2, def: 2, rng: 1, vis: 2, cost: 2, name: '工兵' },
  JAM: { hp: 4, atk: 2, def: 1, rng: 3, vis: 3, cost: 3, name: '电子战' },
  SCT: { hp: 3, atk: 2, def: 1, rng: 1, vis: 5, cost: 2, name: '侦察兵' },
  PAR: { hp: 5, atk: 5, def: 2, rng: 1, vis: 2, cost: 4, name: '空降兵' },
  MED: { hp: 4, atk: 2, def: 1, rng: 1, vis: 2, cost: 3, name: '医疗兵' },
  CMD: { hp: 7, atk: 4, def: 3, rng: 2, vis: 3, cost: 5, name: '指挥官' },
  // Infiltrator: fragile melee that teleports up to 3 cells (twice per match) to strike shooters from behind.
  // 1.2.1: atk 5->4 and MOR atk 4->3. The 渗透突击 preset beat 情报狙击 78% of the time (288 games).
  INF: { hp: 4, atk: 4, def: 1, rng: 1, vis: 2, cost: 3, name: '渗透兵' },
  // Mortar: lobs shells 2-4 cells over walls and cover, but cannot fire at an adjacent cell.
  MOR: { hp: 4, atk: 3, def: 1, rng: 4, vis: 2, cost: 3, name: '迫击炮' },
};
/** Minimum firing distance (mortar). Other types fire from distance 1. */
export const MIN_RANGE                                    = { MOR: 2 };
/** Indirect fire ignores line of sight (still needs the target to be visible). */
export const INDIRECT                                     = { MOR: true };
// Row = attacker, column = defender, in TYPES order.
const ROWS_MATRIX             = [
  [100, 100, 100, 150, 150, 100, 100, 150, 100, 100, 150, 100, 100, 150],
  [100, 100, 200, 100, 100, 100, 150, 100, 200, 150, 100, 100, 100, 150],
  [100, 75, 100, 150, 100, 100, 100, 150, 150, 100, 150, 100, 100, 150],
  [100, 200, 100, 200, 200, 100, 100, 200, 100, 100, 200, 200, 100, 100], // SNP: >JUG 100->200 (D9)
  [100, 150, 150, 100, 100, 100, 100, 100, 150, 150, 100, 100, 150, 100], // SUP: >JUG 75->150 (D9)
  [100, 200, 100, 100, 100, 100, 100, 100, 100, 100, 100, 150, 100, 150],
  [75, 75, 75, 100, 75, 75, 100, 100, 100, 75, 100, 75, 100, 100],
  [75, 100, 75, 100, 100, 75, 75, 100, 200, 75, 100, 100, 100, 100], // JAM: >JUG 75->100 (D9)
  [75, 75, 75, 100, 75, 75, 75, 100, 100, 75, 100, 75, 75, 100],
  [100, 75, 100, 150, 150, 100, 150, 150, 150, 100, 150, 150, 100, 150],
  [75, 75, 75, 100, 75, 75, 75, 100, 100, 75, 100, 75, 75, 100],
  [100, 75, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100],
  [100, 75, 100, 150, 150, 100, 100, 150, 100, 100, 150, 150, 100, 200], // INF: hunts shooters, medics, commanders and mortars; weak into heavies (vs SNP 200->150, 2026-12-03)
  [100, 200, 100, 100, 100, 100, 100, 100, 100, 100, 100, 125, 100, 100], // MOR: shells drop on top of armour (x2 vs heavies), a little extra on a commander
];
export function counterMult(a          , d          )         { return ROWS_MATRIX[TYPES.indexOf(a)][TYPES.indexOf(d)]; }
/** Balance experiments only (simulator --mult): overwrite one matrix cell. */
export function setCounterMult(a          , d          , v        )       { ROWS_MATRIX[TYPES.indexOf(a)][TYPES.indexOf(d)] = v; }
export function wallMult(a          )         { return a === 'SAP' ? 300 : a === 'DEM' ? 200 : 0; }
                                                                                              
export const ABILITY                                                            = {
  SAP: { id: 'BREACH', cap: 3 }, JAM: { id: 'JAM', cap: 3 }, MED: { id: 'HEAL', cap: 4 }, PAR: { id: 'DROP', cap: 1 }, SCT: { id: 'MARK', cap: 4 },
  INF: { id: 'INFILTRATE', cap: 2 },
};
export const RULES = {
  budget: 24, maxUnits: 12, maxTurns: 30, decisiveTurn: 20, decoyCap: 3, healCap: 6, healAmount: 2,
  dropRange: 5, infiltrateRange: 3, collapseEvery: 4,
  // Mines (2026-12-03): never lethal, so a known enemy layout cannot be wiped out with them.
  mineDamage: 3, mineCap: 2,
  // Blind clash: the side that was already standing in the cell strikes first at this % of a normal hit.
  clashStrike: 50,
  // Balance experiments: which blind meetings overlap. ALL = stationary + mutual claims, STATIONARY, NONE.
  clashMode: 'ALL'                                 , decoyRange: 3, wallHp: 6, captureFromTurn: 3,
  collapseRows: [0, 8, 1, 7, 2, 6, 3, 5],
};
export const ARMIES                                            = {
  A: ['RIF', 'RIF', 'JUG', 'SNP', 'SUP', 'SKI', 'SAP', 'SCT', 'MED'],
  B: ['JUG', 'JUG', 'JUG', 'DEM', 'DEM', 'RIF', 'SCT', 'SAP'],
  // 2026-11-29: CMD -> RIF + SUP brings the three presets to ~50% each (docs/BUILD-REPORT.md D11).
  // 2026-11-29 (touchdown rules): one SCT -> SKI, SNP hp 4 -> 5. Measured A 48-49 / B 51-55 / C 46-51 %.
  C: ['SNP', 'SNP', 'SCT', 'JAM', 'RIF', 'RIF', 'SKI', 'SKI', 'SUP'],
  // 2026-12-03 渗透突击: infiltrators go round the line while mortars shell it from behind cover.
  D: ['INF', 'INF', 'MOR', 'MOR', 'RIF', 'RIF', 'SKI', 'SKI', 'SCT', 'SAP'],
};
export function armyCost(types            )         { let s = 0; for (const t of types) s += STATS[t].cost; return s; }
