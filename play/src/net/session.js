// Section 6.3/6.4: authoritative match session. Transport-agnostic; time is injected so it stays testable.
import { resolveTurn, stateHash } from '../core/resolve.js';
import { visibleState,                   } from '../core/visibility.js';
import { cpFor } from '../core/rules.js';
import { checkPacket } from './schema.js';
                                                                 

export const TURN_TIMEOUT_MS = 45000, RECONNECT_WINDOW_MS = 120000, MAX_TIMEOUTS = 3;
export class MatchSession {
  state           ; tokens                      ;
  pending                                   = {};
  rejections                         = { A: [], B: [] };
  timeouts                       = { A: 0, B: 0 };
  connected                        = { A: true, B: true };
  disconnectedAt                                = {};
  turnStartedAt        ; forfeit                                        = null;
  lastHash        ;
  constructor(state           , tokens                      , now        ) { this.state = state; this.tokens = tokens; this.turnStartedAt = now; this.lastHash = stateHash(state); }

  auth(team      , token        )          { return this.tokens[team] === token; }
  view(team      )               { return visibleState(this.state, team, cpFor(this.state, team), cpFor(this.state, team === 'A' ? 'B' : 'A')); }

  /** One accepted packet per team per turn; extra packets are dropped (E_DUP_PACKET). */
  submit(team      , token        , packet         , now        )                                                       {
    if (!this.auth(team, token)) return { ok: false, codes: ['E_AUTH'], warnings: [] };
    if (this.state.result || this.forfeit) return { ok: false, codes: ['E_FINISHED'], warnings: [] };
    if (this.state.phase === 'DEPLOY') return { ok: false, codes: ['E_NOT_STARTED'], warnings: [] };
    if (this.pending[team]) return { ok: false, codes: ['E_DUP_PACKET'], warnings: [] };
    const r = checkPacket(packet, this.state, team, this.lastHash);
    this.pending[team] = r.ok ? (packet                           ).commands : [];
    this.rejections[team] = r.codes;
    this.timeouts[team] = 0;
    this.tryResolve(now);
    return r;
  }
  /** Called once both sides have deployed and startMatch ran. */
  begin(now        )       { this.turnStartedAt = now; this.lastHash = stateHash(this.state); }
  disconnect(team      , now        )       { this.connected[team] = false; this.disconnectedAt[team] = now; }
  reconnect(team      , token        , now        )                                       {
    if (!this.auth(team, token)) return { ok: false };
    const at = this.disconnectedAt[team];
    if (at !== undefined && now - at > RECONNECT_WINDOW_MS) return { ok: false };
    this.connected[team] = true; delete this.disconnectedAt[team];
    return { ok: true, view: this.view(team) };
  }
  /** Drive timers: a missing packet after the timeout counts as IDLE (disconnects do not count toward forfeits). */
  tick(now        )       {
    if (this.state.result || this.forfeit) return;
    for (const t of ['A', 'B']          ) {
      const at = this.disconnectedAt[t];
      if (!this.connected[t] && at !== undefined && now - at > RECONNECT_WINDOW_MS) { this.forfeit = { team: t, reason: 'FORFEIT_DISCONNECT' }; this.state.result = t === 'A' ? 'B_WIN' : 'A_WIN'; return; }
    }
    if (this.state.phase === 'DEPLOY') return; // the turn clock starts at begin(), after both sides deploy
    if (now - this.turnStartedAt < TURN_TIMEOUT_MS) return;
    for (const t of ['A', 'B']          ) if (!this.pending[t]) {
      this.pending[t] = [];
      if (this.connected[t] && ++this.timeouts[t] >= MAX_TIMEOUTS) { this.forfeit = { team: t, reason: 'FORFEIT_TIMEOUT' }; this.state.result = t === 'A' ? 'B_WIN' : 'A_WIN'; return; }
    }
    this.tryResolve(now);
  }
          tryResolve(now        )       {
    if (!this.pending.A || !this.pending.B) return;
    const rep = resolveTurn(this.state, { A: this.pending.A, B: this.pending.B });
    this.lastHash = rep.stateHash; this.pending = {}; this.turnStartedAt = now;
  }
}
