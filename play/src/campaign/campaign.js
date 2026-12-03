// Section 7 campaign layer (pure logic, no storage):
//  - 番号传承: a fallen unit's banner passes on with floor(merit / 2).
//  - 承袭: a survivor's banner gains a battle; merit >= 40 grants VETERAN (+1 ATK in rules.atkOf).
import { div } from '../core/fixed.js';
                                                
                                                        

import { TIERS } from '../level/tiers.js';
export const VETERAN = 1, VETERAN_MERIT = 40;
/** Campaign length follows the level table so adding levels needs no change here. */
export const MAX_LEVEL = TIERS.length;
                                                                                                                                      
                                                                                                             
export function newCampaign()           { return { unlockedLevel: 1, cleared: [], totalMerit: 0, banners: [] }; }

/** Apply stored banners to freshly deployed units of the same type (first unused banner wins). */
export function applyBanners(c          , s           , team      )       {
  const used = new Set        ();
  for (const u of s.units.filter(x => x.team === team).sort((a, b) => a.unitId - b.unitId)) {
    const i = c.banners.findIndex((b, k) => !used.has(k) && b.unitType === u.unitType);
    if (i < 0) continue;
    used.add(i); const b = c.banners[i];
    u.banner = b.banner; u.merit = b.merit; u.legacyTraits |= b.traits;
  }
}
/** Record a finished match. Returns the updated campaign (input is not mutated). */
export function recordResult(c0          , s           , team      , level        )           {
  const c           = structuredClone(c0);
  const won = s.result === (team + '_WIN');
  if (won && !c.cleared.includes(level)) c.cleared.push(level);
  if (won) c.unlockedLevel = Math.min(MAX_LEVEL, Math.max(c.unlockedLevel, level + 1));
  for (const u of s.units.filter(x => x.team === team)) {
    let b = c.banners.find(x => x.banner === u.banner);
    if (!b) { b = { banner: u.banner, unitType: u.unitType, merit: 0, traits: 0, battlesSurvived: 0, fallen: 0 }; c.banners.push(b); }
    if (u.hp > 0) {
      b.merit = u.merit; b.battlesSurvived++;
      if (b.merit >= VETERAN_MERIT) b.traits |= VETERAN;
    } else {
      // The banner survives its bearer: half the merit is inherited, traits are kept.
      b.merit = div(u.merit, 2); b.fallen++;
    }
  }
  c.totalMerit = c.banners.reduce((x, b) => x + b.merit, 0);
  return c;
}
