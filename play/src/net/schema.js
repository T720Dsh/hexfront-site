// Section 6.1 command packet: structural schema checks (1-3, 11) + rule checks (4-10) + desync warning (12).
import { hashHex } from '../core/hash.js';
import { validateCommands } from '../core/rules.js';
import { visibleTargetAt } from '../core/visibility.js';
                                                                         

                                                                                                                                                                      
const ACTIONS           = ['MOVE', 'ATTACK', 'FORTIFY', 'ABILITY', 'DECOY', 'IDLE', 'ADVANCE', 'HOLD', 'RECALL'];
const ABILITIES = ['BREACH', 'JAM', 'HEAL', 'DROP', 'MARK', 'REPAIR'];
const isInt = (v         , lo        , hi        ) => Number.isInteger(v) && (v          ) >= lo && (v          ) <= hi;

export function packetChecksum(p                                 )         { return hashHex(p); }
export function signPacket(p                                 )                { return { ...p, checksum: packetChecksum(p) }; }

                                                                                  
/** Returns every failure code; any code means the whole side idles this turn. */
export function checkPacket(raw         , s           , connectedTeam      , serverHash         )               {
  const codes           = [], warnings           = [];
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { ok: false, codes: ['E_SCHEMA'], warnings };
  const p = raw                           ;
  const allowed = new Set(['protocolVersion', 'matchId', 'turn', 'team', 'clientStateHash', 'commands', 'checksum']);
  if (Object.keys(p).some(k => !allowed.has(k))) codes.push('E_SCHEMA');
  if (p.protocolVersion !== 1) codes.push('E_VERSION');
  if (typeof p.matchId !== 'string' || !/^[0-9a-z]{1,32}$/.test(p.matchId) || p.matchId !== s.matchId) codes.push('E_MATCH');
  if (!isInt(p.turn, 1, 30) || p.turn !== s.turn) codes.push('E_TURN_MISMATCH');
  if (p.team !== 'A' && p.team !== 'B') codes.push('E_SCHEMA'); else if (p.team !== connectedTeam) codes.push('E_TEAM_SPOOF');
  if (!Array.isArray(p.commands) || p.commands.length > 24) codes.push('E_SCHEMA');
  else for (const c of p.commands                             ) {
    if (!c || typeof c !== 'object' || !isInt(c.unitId, 0, 23) || !ACTIONS.includes(c.action          )) { codes.push('E_SCHEMA'); break; }
    if (c.targetCell !== undefined && !isInt(c.targetCell, 0, 98)) { codes.push('E_SCHEMA'); break; }
    if (c.abilityId !== undefined && !ABILITIES.includes(c.abilityId          )) { codes.push('E_SCHEMA'); break; }
  }
  const { checksum, ...body } = p                            ;
  if (typeof checksum !== 'string' || checksum !== packetChecksum(body)) codes.push('E_CHECKSUM');
  if (!codes.length) {
    const team = p.team        ;
    for (const e of validateCommands(s, team, p.commands             , c => visibleTargetAt(s, team, c))) codes.push(e.code);
  }
  if (serverHash && p.clientStateHash !== undefined && p.clientStateHash !== serverHash) warnings.push('W_DESYNC');
  return { ok: codes.length === 0, codes: [...new Set(codes)], warnings };
}
