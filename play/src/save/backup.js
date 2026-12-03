import { encodeSave, decodeSave } from './format.js';
import { normalize, CHARACTERS, CLASS_NAME,             } from '../campaign/roster.js';
import { newCampaign, MAX_LEVEL,               } from '../campaign/campaign.js';

export const MAX_BACKUP_BYTES = 1024 * 1024;
const MAX_SAVE_BYTES = 256 * 1024;
const b64 = (x            ) => { let s=''; for (const b of x) s += String.fromCharCode(b); return btoa(s); };
const unb64 = (s         )             => {
  if (typeof s !== 'string' || s.length > MAX_SAVE_BYTES * 2) throw new Error('备份数据过大');
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(s) || s.length % 4) throw new Error('备份编码无效');
  try { return Uint8Array.from(atob(s), c => c.charCodeAt(0)); } catch { throw new Error('备份编码无效'); }
};
const plain = (x         ) => !!x && typeof x === 'object' && !Array.isArray(x);
function campaignOk(c         )                {
  if (!plain(c)) return false; const x = c                           ;
  if (Object.keys(x).sort().join() !== 'banners,cleared,totalMerit,unlockedLevel') return false;
  if (!Number.isInteger(x.unlockedLevel) || (x.unlockedLevel          ) < 1 || (x.unlockedLevel          ) > MAX_LEVEL) return false;
  if (!Number.isInteger(x.totalMerit) || (x.totalMerit          ) < 0 || !Array.isArray(x.cleared) || x.cleared.some(n => !Number.isInteger(n) || (n          ) < 1 || (n          ) > MAX_LEVEL)) return false;
  if (!Array.isArray(x.banners) || x.banners.length > 100) return false;
  return x.banners.every(b => { if (!plain(b)) return false; const z=b                          ; if (Object.keys(z).sort().join() !== 'banner,battlesSurvived,fallen,merit,traits,unitType') return false; return typeof z.banner==='string' && z.banner.length>0 && z.banner.length<=80 && typeof z.unitType==='string' && z.unitType in CLASS_NAME && [z.merit,z.traits,z.battlesSurvived,z.fallen].every(n=>Number.isInteger(n) && (n          )>=0); });
}
function rosterOk(r         )              {
  if (!plain(r)) return false; const x=r                          ; if (Object.keys(x).sort().join()!=='coins,loadout,owned,packs') return false;
  if (!Number.isInteger(x.coins) || (x.coins          )<0 || (x.coins          )>1e9 || !Array.isArray(x.owned) || !Array.isArray(x.packs) || !plain(x.loadout)) return false;
  if (x.owned.length>CHARACTERS.length || x.owned.some(id=>typeof id!=='string' || !CHARACTERS.some(c=>c.id===id)) || x.packs.some(id=>typeof id!=='string' || id.length>80)) return false;
  return Object.entries(x.loadout                          ).every(([k,v])=>k in CLASS_NAME && typeof v==='string');
}
function decodePart(s         )          { const d=decodeSave(unb64(s)); if (d.activeMatch !== null || !Array.isArray(d.replays) || d.replays.length !== 0 || d.schemaVersion!==1) throw new Error('备份结构无效'); return d.campaign; }
export function backupJson(campaign          , roster        )         { const out=JSON.stringify({format:'HEXF-BACKUP',version:1,created:new Date().toISOString(),campaign:b64(encodeSave({schemaVersion:1,campaign:campaign         ,activeMatch:null,replays:[]})),roster:b64(encodeSave({schemaVersion:1,campaign:roster         ,activeMatch:null,replays:[]}))}); if (out.length>MAX_BACKUP_BYTES) throw new Error('备份数据过大'); return out; }
export function parseBackup(text        )                                         { if (typeof text!=='string' || text.length>MAX_BACKUP_BYTES) throw new Error('备份数据过大'); let x     ; try{x=JSON.parse(text);}catch{throw new Error('备份JSON无效');} if(!plain(x)||Object.keys(x).sort().join()!=='campaign,created,format,roster,version'||x.format!=='HEXF-BACKUP'||x.version!==1||typeof x.created!=='string'||Number.isNaN(Date.parse(x.created))) throw new Error('备份版本或结构无效'); const c=decodePart(x.campaign), r=decodePart(x.roster); if(!campaignOk(c)||!rosterOk(r)) throw new Error('备份内容校验失败'); return {campaign:structuredClone(c),roster:normalize(r)}; }
