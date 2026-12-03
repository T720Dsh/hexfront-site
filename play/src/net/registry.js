export const IDLE_TTL_MS = 30 * 60 * 1000;
export const SETTLED_TTL_MS = 10 * 60 * 1000;
export const ABSOLUTE_TTL_MS = 6 * 60 * 60 * 1000;

                                   
           
                    
                         
                     
                   
 

/** In-memory match registry. Time is injectable so cleanup tests never sleep. */
export class MatchRegistry    {
           entries = new Map                          ();
           capacity        ;
                   now              ;
  constructor(capacity = 100, now               = Date.now) {
    if (!Number.isSafeInteger(capacity) || capacity < 1) throw new Error('E_CAPACITY_CONFIG');
    this.capacity = capacity; this.now = now;
  }
  get size()         { return this.entries.size; }
  get(id        )                               { return this.entries.get(id); }
  has(id        )          { return this.entries.has(id); }
  add(id        , value   , active = false, now = this.now())          {
    this.cleanup(now);
    if (this.entries.has(id) || this.entries.size >= this.capacity) return false;
    this.entries.set(id, { value, createdAt: now, lastActivityAt: now, active });
    return true;
  }
  touch(id        , now = this.now())       { const e = this.entries.get(id); if (e) e.lastActivityAt = now; }
  setActive(id        , active         )       { const e = this.entries.get(id); if (e) e.active = active; }
  settle(id        , now = this.now())       { const e = this.entries.get(id); if (e) { e.settledAt ??= now; e.active = false; } }
  delete(id        )          { return this.entries.delete(id); }
  /** Removes settled, idle, and absolutely old entries. Returns removed ids. */
  cleanup(now = this.now())           {
    const removed           = [];
    for (const [id, e] of this.entries) {
      const absolute = now - e.createdAt >= ABSOLUTE_TTL_MS;
      const settled = e.settledAt !== undefined && now - e.settledAt >= SETTLED_TTL_MS;
      const idle = !e.active && e.settledAt === undefined && now - e.lastActivityAt >= IDLE_TTL_MS;
      if (absolute || settled || idle) { this.entries.delete(id); removed.push(id); }
    }
    return removed;
  }
}
