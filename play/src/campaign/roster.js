// Character roster (user 2026-11-30): units are drawn as pixel people. Each character belongs to one unit
// class (unitType) and is purely cosmetic: stats, abilities and balance come from the class only, so
// characters can be sold without making the game pay-to-win (PvP stays fair).
// New characters are added by appending to CHARACTERS; saves keep working because unknown ids are dropped
// and new starters are granted on load.
                                                

                                                                                                     
                                                                                                                                     
/** Pixel-art appearance. Colours are #rrggbb; skin indexes SKIN_TONES. */
                                                                                                                                                                                                        
                                     
export const RARITY_NAME                         = { N: '普通', R: '稀有', L: '传奇' };
/** How a character is obtained. 'pack' = a paid or event character pack (entitlement granted by the store). */
                                                                                                                                               
                                                                                                                                                    
export const SKIN_TONES                             = [[255, 222, 184], [241, 194, 140], [222, 168, 112], [190, 128, 76], [128, 82, 48]];
export const CLASS_NAME                           = { RIF: '步枪兵', JUG: '重装兵', SKI: '轻步兵', SNP: '狙击手', SUP: '机枪手', DEM: '爆破兵', SAP: '工兵', JAM: '电子战', SCT: '侦察兵', PAR: '伞兵', MED: '医疗兵', CMD: '指挥官', INF: '渗透兵', MOR: '迫击炮' };

const C = (id        , name        , unitType          , rarity        , source        , bio        , look      )            => ({ id, name, unitType, rarity, season: 0, source, bio, look });
const START         = { kind: 'starter' };
/** Season 0: the 20 launch characters. One starter per class (12) plus 8 to unlock. */
export const CHARACTERS              = [
  C('chen-feng', '陈锋', 'RIF', 'N', START, '新兵营第一名毕业，枪法稳，话不多。', { skin: 1, hair: '#2b2118', hairStyle: 'short', hat: 'helmet', outfit: '#5e6b3f', pants: '#4a5233', boots: '#3a2c20', accent: '#6f7b4a' }),
  C('irene', '艾琳', 'RIF', 'R', { kind: 'level', level: 3 }, '边境哨所出身，擅长雪地潜行。', { skin: 0, hair: '#d9b25c', hairStyle: 'ponytail', hat: 'beanie', outfit: '#d8dde3', pants: '#9aa3ad', boots: '#4a4f57', accent: '#3f6f9a' }),
  C('zhao-gang', '赵刚', 'JUG', 'N', START, '外号“铁塔”，盾牌后面是全队的安全感。', { skin: 2, hair: '#1d1a18', hairStyle: 'buzz', hat: 'helmet', outfit: '#55606b', pants: '#3f474f', boots: '#2a2d31', accent: '#7c8794', beard: true, build: 'heavy' }),
  C('valentina', '瓦伦蒂娜', 'JUG', 'L', { kind: 'coins', cost: 300 }, '退役摔跤冠军，盾击能把门板撞碎。', { skin: 1, hair: '#7a1f1f', hairStyle: 'bun', hat: 'none', outfit: '#6b2a2a', pants: '#3d2626', boots: '#241818', accent: '#c9a24a', build: 'heavy' }),
  C('xiao-que', '小雀', 'SKI', 'N', START, '跑得比消息还快的轻装兵。', { skin: 1, hair: '#1a1410', hairStyle: 'short', hat: 'bandana', outfit: '#8a6a3c', pants: '#5a4a32', boots: '#3a2c20', accent: '#8a6a3c', build: 'slim' }),
  C('han-yue', '韩越', 'SKI', 'R', { kind: 'level', level: 6 }, '外号“疾风”，总能找到别人看不见的路。', { skin: 2, hair: '#2a2a2a', hairStyle: 'mohawk', hat: 'none', outfit: '#2f3b4a', pants: '#232b36', boots: '#15191f', accent: '#e0603a', build: 'slim' }),
  C('bai-ya', '白鸦', 'SNP', 'N', START, '从不错过第一枪，也从不开第二枪。', { skin: 0, hair: '#e8e4dc', hairStyle: 'long', hat: 'hood', outfit: '#4d5a3a', pants: '#3a4430', boots: '#2b2a22', accent: '#5f6e45' }),
  C('susanna', '苏珊娜', 'SNP', 'R', { kind: 'level', level: 10 }, '前国家射击队队员，戴着幸运贝雷帽。', { skin: 3, hair: '#1b1512', hairStyle: 'curly', hat: 'beret', outfit: '#3d3550', pants: '#2b2638', boots: '#1d1a24', accent: '#8a2c3c' }),
  C('wang-dachui', '王大锤', 'SUP', 'N', START, '老炮兵，火力压制靠的是嗓门和弹链。', { skin: 2, hair: '#3a2e24', hairStyle: 'buzz', hat: 'cap', outfit: '#6a5a3a', pants: '#4a3f2a', boots: '#2e261a', accent: '#4a5a2a', beard: true, build: 'heavy' }),
  C('rena', '雷娜', 'SUP', 'R', { kind: 'coins', cost: 150 }, '机械师兼射手，枪管永远擦得发亮。', { skin: 1, hair: '#c8462a', hairStyle: 'ponytail', hat: 'goggles', outfit: '#3a3f46', pants: '#2a2e33', boots: '#1c1f22', accent: '#e8a33a' }),
  C('huo-hua', '火花', 'DEM', 'N', START, '爆破专家，口袋里总有一截引线。', { skin: 1, hair: '#e07a2a', hairStyle: 'curly', hat: 'goggles', outfit: '#9a4a24', pants: '#4a3a2a', boots: '#2a1e14', accent: '#d9b25c' }),
  C('mu-jiang', '木匠', 'SAP', 'N', START, '能拆墙，也能搭桥，扳手从不离手。', { skin: 3, hair: '#2a1e14', hairStyle: 'short', hat: 'cap', outfit: '#c88a2a', pants: '#4a4a52', boots: '#2e2a26', accent: '#e8b83a', beard: true }),
  C('ouyang-qiao', '欧阳巧', 'SAP', 'R', { kind: 'coins', cost: 150 }, '工程系才女，三分钟拆完一面墙。', { skin: 0, hair: '#1a1a1a', hairStyle: 'bun', hat: 'helmet', outfit: '#d9c23a', pants: '#3f4650', boots: '#24282e', accent: '#e8d24a' }),
  C('ling-hao', '零号', 'JAM', 'N', START, '没人知道真名的电子战专家。', { skin: 0, hair: '#5a5a66', hairStyle: 'short', hat: 'headset', outfit: '#2a2f3a', pants: '#1f232b', boots: '#15181d', accent: '#3ac8d9' }),
  C('a-fei', '阿飞', 'SCT', 'N', START, '侦察兵，看一眼就记住整片地形。', { skin: 2, hair: '#2b2118', hairStyle: 'short', hat: 'cap', outfit: '#6b7a4a', pants: '#4f5a37', boots: '#33301f', accent: '#7f8a52' }),
  C('mira', '米拉', 'SCT', 'R', { kind: 'coins', cost: 150 }, '游牧部族的向导，鹰一样的眼睛。', { skin: 3, hair: '#120e0c', hairStyle: 'long', hat: 'none', outfit: '#a8743a', pants: '#6a4a2a', boots: '#3a2614', accent: '#2a8a7a', build: 'slim' }),
  C('yun-que', '云雀', 'PAR', 'N', START, '跳过一百次伞，每次都落在敌人背后。', { skin: 1, hair: '#3a2a1e', hairStyle: 'short', hat: 'helmet', outfit: '#4a5a6a', pants: '#36424f', boots: '#22282f', accent: '#8a9aa8' }),
  C('ye-ying', '夜莺', 'INF', 'N', START, '从不走正门，总在你最放心的地方出现。', { skin: 2, hair: '#1e1a18', hairStyle: 'short', hat: 'none', outfit: '#2a2a32', pants: '#22222a', boots: '#18181e', accent: '#6a5a8a' }),
  C('lei-shan', '雷山', 'MOR', 'N', START, '算得准抛物线，也算得准你会躲到哪堵墙后。', { skin: 1, hair: '#3a2e22', hairStyle: 'short', hat: 'helmet', outfit: '#5a5a3e', pants: '#46462e', boots: '#2a2a1e', accent: '#a8a070' }),
  C('bai-zhi', '白芷', 'MED', 'N', START, '战地医生，手比子弹还快。', { skin: 0, hair: '#2a1a14', hairStyle: 'ponytail', hat: 'medcap', outfit: '#e8ecef', pants: '#8a96a3', boots: '#4a525c', accent: '#d93a3a' }),
  C('dr-tang', '唐医生', 'MED', 'R', { kind: 'coins', cost: 200 }, '老军医，听诊器挂了三十年。', { skin: 1, hair: '#b8b8b8', hairStyle: 'bald', hat: 'none', outfit: '#3a6a5a', pants: '#2e4a42', boots: '#1e2a26', accent: '#e8ecef', beard: true }),
  C('lin-yuan', '林远', 'CMD', 'N', START, '指挥官，披风上的每一道补丁都是一场胜仗。', { skin: 1, hair: '#1a1410', hairStyle: 'short', hat: 'officer', outfit: '#3a3f5a', pants: '#2a2e42', boots: '#14161f', accent: '#2a2e42' }),
];
/** Announced future content shown in the store as "coming soon". Real purchases need a payment backend. */
export const UPCOMING                                                  = [{ pack: 'S1', name: '第一赛季 · 钢铁黎明', count: 6 }];

                                                                                                                       
const byId = new Map(CHARACTERS.map(c => [c.id, c]));
export const character = (id        )                        => byId.get(id);
export const starterFor = (t          )            => CHARACTERS.find(c => c.unitType === t && c.source.kind === 'starter') ?? CHARACTERS[0];
export function newRoster()         { return normalize({ coins: 0, owned: [], loadout: {}, packs: [] }); }
/** Repairs a loaded roster: drops unknown ids, grants starters and owned packs, fixes the loadout. */
export function normalize(r0                             )         {
  const r         = { coins: Math.max(0, Math.floor(Number(r0?.coins) || 0)), owned: [], loadout: {}, packs: Array.isArray(r0?.packs) ? r0 .packs.filter(p => typeof p === 'string') : [] };
  const own = new Set((Array.isArray(r0?.owned) ? r0 .owned : []).filter(id => byId.has(id)));
  for (const c of CHARACTERS) if (c.source.kind === 'starter' || (c.source.kind === 'pack' && r.packs.includes(c.source.pack))) own.add(c.id);
  r.owned = CHARACTERS.filter(c => own.has(c.id)).map(c => c.id);
  for (const t of Object.keys(CLASS_NAME)              ) {
    const want = r0?.loadout?.[t]; const c = want ? byId.get(want) : undefined;
    r.loadout[t] = c && c.unitType === t && own.has(c.id) ? c.id : starterFor(t).id;
  }
  return r;
}
                                                                                                                                                                                                                               
export function unlockState(r        , id        , cleared          )              {
  const c = byId.get(id); if (!c || r.owned.includes(id)) return { owned: true };
  const s = c.source;
  if (s.kind === 'level') return { owned: false, kind: 'level', level: s.level, ready: cleared.includes(s.level) };
  if (s.kind === 'coins') return { owned: false, kind: 'coins', cost: s.cost, affordable: r.coins >= s.cost };
  if (s.kind === 'pack') return { owned: false, kind: 'pack', pack: s.pack };
  return { owned: true };
}
/** Buys a coin character. Returns the new roster, or null if not possible. Input is not mutated. */
export function buy(r        , id        )                {
  const c = byId.get(id); if (!c || c.source.kind !== 'coins' || r.owned.includes(id) || r.coins < c.source.cost) return null;
  return normalize({ ...r, coins: r.coins - c.source.cost, owned: [...r.owned, id] });
}
/** Grants every level-gated character whose level is cleared. */
export function grantLevelUnlocks(r        , cleared          )                                           {
  const granted = CHARACTERS.filter(c => c.source.kind === 'level' && cleared.includes(c.source.level) && !r.owned.includes(c.id));
  return { roster: normalize({ ...r, owned: [...r.owned, ...granted.map(c => c.id)] }), granted };
}
/** Store hook: called after a verified purchase or event code. Must be backed by a server-side entitlement. */
export function grantPack(r        , pack        )         { return normalize({ ...r, packs: [...new Set([...r.packs, pack])] }); }
export function setLoadout(r        , id        )         { const c = byId.get(id); if (!c || !r.owned.includes(id)) return r; return normalize({ ...r, loadout: { ...r.loadout, [c.unitType]: id } }); }
/** 军饷 earned for one match. */
export function matchReward(won         , draw         , tier        , firstClear         )         { return won ? 20 + 4 * tier + (firstClear ? 30 : 0) : draw ? 12 : 8; }
/** Characters for a team's units in unitId order: the loadout character first, then other owned ones of the class. */
export function assignLooks(r        , units                                          )                      {
  const out = new Map                (); const used = new Map                  ();
  for (const u of [...units].sort((a, b) => a.unitId - b.unitId)) {
    const pool = [r.loadout[u.unitType] , ...r.owned.filter(id => id !== r.loadout[u.unitType] && byId.get(id) .unitType === u.unitType)];
    const k = used.get(u.unitType) ?? 0; used.set(u.unitType, k + 1);
    out.set(u.unitId, pool[k % pool.length]);
  }
  return out;
}
/** Enemy faces: any character of the class (owned or not), stable per unit, so players see what can be unlocked. */
export function enemyLook(t          , unitId        )         { const pool = CHARACTERS.filter(c => c.unitType === t); return pool[unitId % pool.length].id; }
