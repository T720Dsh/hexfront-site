// Section 5.4 difficulty curve. Player budget is always 24.
import { STATS,               } from '../core/data.js';
/** Architectural styles, each covering 2-3 campaign levels (user 2026-12-02).
 *  Drawn from buildings across the world and across history; the look also hints at the terrain mix. */
                                                                                                       
                                                             
export const STYLE_NAME                             = {
  TUTORIAL: '演武场', CLASSICAL: '古典', CHINESE: '古中国', PERSIAN: '古波斯', KHMER: '高棉石窟', MESO: '中美洲金字塔',
  NORDIC: '北地木构', BAROQUE: '巴洛克', GOTHIC: '哥特', ART_DECO: '装饰艺术', BRUTALIST: '粗野主义', MEGA: '巨构',
};
/** 教学关只教一个功能；battle 为 false 时不会出现在普通关卡列表的难度统计里。 */
                                                                                           
export const TUTORIAL_STEPS                               = {
  1: { focus: 'MOVE', title: '推进', brief: '部队默认「前进」：没有敌人时自动向前走。这一关只要走到对面底线。',
       hint: '直接点「结束回合」，看部队自己推进。连续结束几个回合即可达阵。' },
  2: { focus: 'ATTACK', title: '交火', brief: '射程内出现敌人时，「前进」的部队会自动开火，不需要你下令。',
       hint: '把回合结束掉，看双方自动交火。血量归零的单位立刻阵亡，不会再反击。' },
  3: { focus: 'STANCE', title: '常备指令', brief: '点自己的单位可以改成「固守」或「回营」，这类改动不花军令点。',
       hint: '选一个单位改成固守，让它留在掩体后；受伤的单位改成回营可以回血。' },
  4: { focus: 'CP', title: '军令点', brief: '一回合指令要花军令点：集火 1、撤退 2、技能 2、虚张 1。',
       hint: '选中狙击手，用「集火」指定目标，注意顶部军令点的变化。' },
  5: { focus: 'VISION', title: '视野与侦察', brief: '看不见的敌人不会显示兵种。侦察兵视野很广，能先替你揭开对面。',
       hint: '让侦察兵往前走，观察敌方侧栏里的「?」逐个变成真实兵种。' },
  6: { focus: 'TERRAIN', title: '地形', brief: '掩体加防御，高地让射程和视野 +1，泥地减速。站位比硬拼更重要。',
       hint: '把狙击手放到高地上，再看它的射程覆盖多了一圈。' },
};
export const TUTORIAL_COUNT = 6;
export const isTutorial = (tier        )          => tier <= TUTORIAL_COUNT;
/** Fictional place names: evocative, not real places, so nothing is infringed. */
export const LEVEL_NAME           = [
  // 1-6 教学
  '演武场 · 列阵', '演武场 · 接敌', '演武场 · 号令', '演武场 · 军令', '演武场 · 斥候', '演武场 · 地利',
  // 7-9 古典
  '白石广场', '月桂柱廊', '雅典娜台地',
  // 10-12 古中国
  '青瓦长安里', '朱雀门', '太和殿前',
  // 13-15 古波斯
  '千柱宫', '蓝釉清真门', '天堂花园',
  // 16-18 高棉石窟
  '藤蔓回廊', '五塔遗址', '雨林石阶',
  // 19-21 中美洲金字塔
  '羽蛇阶梯', '球场双墙', '丛林天文台',
  // 22-24 北地木构
  '龙首长屋', '板构圣堂', '冰湾码头',
  // 25-27 巴洛克
  '金穹圣殿', '镜厅回廊', '凯旋大道',
  // 28-30 哥特
  '玫瑰窗大教堂', '钟楼墓园', '黑塔要塞',
  // 31-33 装饰艺术
  '黄铜穹顶', '流线车站', '尖顶塔楼',
  // 34-36 粗野主义
  '灰墙议事厅', '悬臂平台', '混凝土峡谷',
  // 37-40 巨构
  '铁穹第七区', '无尽塔群', '中央穹顶', '零号枢纽',
];
export const levelTitle = (tier        )         => (isTutorial(tier) ? '教学 ' + tier : '第' + tier + '关') + ' · ' + (LEVEL_NAME[tier - 1] ?? '');
/** width: open columns of the board (11 = full).
 *  enemyScale: enemy veteran bonus in percent of the listed budget; the deploy budget itself is capped at
 *  RULES.budget (24), so levels past that spend the surplus on veteran HP/attack instead of more units.
 *  enemyHigh: the enemy posts its shooters on high ground (e.g. snipers on a bell tower). */
                                                                                                                                                                                                                                                                                                                              
                                                                                                                  
                                     
const ORDER             = ['RIF', 'SKI', 'JUG', 'SUP', 'SCT', 'SNP', 'SAP', 'DEM', 'MED', 'JAM', 'PAR', 'CMD', 'INF', 'MOR'];
// budget, kinds, ai, cover, high, mud, collapse, objective, param, width, enemyScale, enemyHigh
                                                                                                                    
const RAW        = [
  // 1-6 教学：一关只教一件事，敌人很弱，地图很小。
  [4, 1, 'EASY', 0, 0, 0, null, 'ANNIHILATE', 0, 5, 40, false],
  [6, 2, 'EASY', 1, 0, 0, null, 'ANNIHILATE', 0, 5, 55, false],
  [8, 2, 'EASY', 2, 0, 0, null, 'ANNIHILATE', 0, 7, 65, false],
  [10, 3, 'EASY', 2, 0, 0, null, 'ANNIHILATE', 0, 7, 70, false],
  [10, 4, 'EASY', 3, 0, 1, null, 'ANNIHILATE', 0, 9, 70, false],
  [12, 4, 'EASY', 4, 2, 1, null, 'ANNIHILATE', 0, 9, 75, false],
  // 7-9 古典：第一段正式关卡，仍然宽松。
  [14, 3, 'EASY', 5, 1, 0, null, 'ANNIHILATE', 0, 9, 80, false],
  [16, 4, 'EASY', 6, 2, 1, null, 'CAPTURE', 3, 11, 80, false],
  [18, 4, 'EASY', 7, 2, 1, null, 'ANNIHILATE', 0, 11, 90, false],
  // 10-12 古中国：引入塌陷。
  [19, 5, 'NORMAL', 7, 2, 2, 12, 'ANNIHILATE', 0, 11, 90, false],
  [20, 5, 'NORMAL', 8, 3, 2, 11, 'CAPTURE', 4, 11, 90, false],
  [21, 6, 'NORMAL', 8, 3, 2, 10, 'ANNIHILATE', 0, 11, 95, false],
  // 13-15 古波斯：敌方狙击手开始占高地。
  [22, 6, 'NORMAL', 8, 3, 3, 10, 'ANNIHILATE', 0, 11, 100, true],
  [23, 7, 'NORMAL', 9, 3, 3, 9, 'DECAPITATE', 0, 11, 100, true],
  [24, 7, 'NORMAL', 9, 4, 3, 9, 'CAPTURE', 4, 11, 105, true],
  // 16-18 高棉石窟：掩体多，视野差。
  [24, 8, 'NORMAL', 11, 3, 4, 8, 'ANNIHILATE', 0, 11, 102, false],
  [25, 8, 'NORMAL', 12, 4, 4, 8, 'CAPTURE', 5, 11, 104, true],
  [26, 9, 'NORMAL', 12, 4, 4, 8, 'ANNIHILATE', 0, 11, 106, true],
  // 19-21 中美洲金字塔：高地多，居高临下。
  [26, 9, 'NORMAL', 8, 6, 3, 7, 'ANNIHILATE', 0, 11, 110, true],
  [27, 10, 'NORMAL', 8, 7, 3, 7, 'DECAPITATE', 0, 11, 118, true],
  [28, 10, 'HARD', 9, 7, 3, 7, 'CAPTURE', 5, 11, 114, true],
  // 22-24 北地木构：泥地多，推进缓慢。
  [28, 10, 'HARD', 9, 4, 6, 7, 'ANNIHILATE', 0, 11, 136, true],
  [29, 11, 'HARD', 10, 4, 7, 6, 'CAPTURE', 5, 11, 138, true],
  [29, 11, 'HARD', 10, 5, 7, 6, 'ANNIHILATE', 0, 11, 140, true],
  // 25-27 巴洛克
  [30, 11, 'HARD', 11, 5, 5, 6, 'ANNIHILATE', 0, 11, 138, true],
  [30, 12, 'HARD', 11, 5, 5, 6, 'DECAPITATE', 0, 11, 128, true],
  [31, 12, 'HARD', 12, 6, 5, 6, 'CAPTURE', 6, 11, 132, true],
  // 28-30 哥特
  [31, 12, 'HARD', 12, 6, 6, 5, 'ANNIHILATE', 0, 11, 136, true],
  [32, 12, 'HARD', 13, 6, 6, 5, 'CAPTURE', 6, 11, 140, true],
  [32, 12, 'HARD', 13, 7, 6, 5, 'DECAPITATE', 0, 11, 140, true],
  // 31-33 装饰艺术
  [33, 12, 'HARD', 13, 7, 6, 5, 'ANNIHILATE', 0, 11, 130, true],
  [33, 12, 'HARD', 14, 7, 7, 5, 'CAPTURE', 6, 11, 134, true],
  [34, 12, 'HARD', 14, 8, 7, 5, 'ANNIHILATE', 0, 11, 136, true],
  // 34-36 粗野主义
  [34, 12, 'HARD', 14, 8, 7, 5, 'DECAPITATE', 0, 11, 155, true],
  [35, 12, 'HARD', 15, 8, 8, 4, 'ANNIHILATE', 0, 11, 160, true],
  [35, 12, 'HARD', 15, 8, 8, 4, 'CAPTURE', 7, 11, 160, true],
  // 37-40 巨构：最终段。
  [36, 12, 'HARD', 15, 8, 8, 4, 'ANNIHILATE', 0, 11, 165, true],
  [36, 12, 'HARD', 16, 9, 8, 4, 'CAPTURE', 7, 11, 170, true],
  [37, 12, 'HARD', 16, 9, 9, 4, 'DECAPITATE', 0, 11, 175, true],
  [38, 12, 'HARD', 16, 9, 9, 4, 'CAPTURE_AND_DECAP', 0, 11, 180, true],
];
/** Style for each level, 2-3 levels per style after the tutorial. */
function styleFor(i        )             {
  const n = i + 1;
  if (n <= 6) return 'TUTORIAL';
  if (n <= 9) return 'CLASSICAL';
  if (n <= 12) return 'CHINESE';
  if (n <= 15) return 'PERSIAN';
  if (n <= 18) return 'KHMER';
  if (n <= 21) return 'MESO';
  if (n <= 24) return 'NORDIC';
  if (n <= 27) return 'BAROQUE';
  if (n <= 30) return 'GOTHIC';
  if (n <= 33) return 'ART_DECO';
  if (n <= 36) return 'BRUTALIST';
  return 'MEGA';
}
let TIER_INDEX = 0;
export const TIERS         = RAW.map(([budget, kinds, ai, cover, high, mud, collapse, objective, param, width, enemyScale, enemyHigh]) => {
  const i0 = TIER_INDEX;
  // From level 16 the enemy also fields infiltrators, from level 22 mortars, so later fights cross over.
  const pool = ORDER.slice(0, kinds);
  if (i0 >= 15 && !pool.includes('INF')) pool.push('INF');
  if (i0 >= 21 && !pool.includes('MOR')) pool.push('MOR');
  if ((objective === 'DECAPITATE' || objective === 'CAPTURE_AND_DECAP') && !pool.includes('CMD')) pool.push('CMD');
  const i = TIER_INDEX++;
  const tutorial = i < TUTORIAL_COUNT;
  return { budget, kinds, pool, ai: ai              , cover, high, mud, collapse, objective, param, width,
    style: styleFor(i), fixedArmy: tutorial || i < 8, enemyScale, enemyHigh, tutorial,
    // Mines appear from level 13 (one each), two each from level 25.
    mines: i < 12 ? 0 : i < 24 ? 1 : 2, enemyMines: i < 12 ? 0 : i < 24 ? 1 : 2 };
});
/** Levels with a fixed army give the player the same small force as the enemy. */
export function tierArmy(tier        )             {
  const t = TIERS[tier - 1]; const costs = (u          ) => STATS[u].cost;
  const out             = []; let left = t.budget; let i = 0; let guard = 0;
  while (left > 0 && out.length < 12 && guard++ < 200) { const u = t.pool[i++ % t.pool.length]; if (costs(u) <= left) { out.push(u); left -= costs(u); } else if (!t.pool.some(p => costs(p) <= left)) break; }
  return out;
}
