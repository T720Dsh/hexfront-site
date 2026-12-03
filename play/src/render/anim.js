// Turn playback (user 2026-11-29): after resolution the client replays the viewer's redacted events
// unit by unit — moves walk, shots fly, hits flash, deaths fade — at 1x / 2x / 4x or skipped.
// Input: the VisibleState before the turn, the VisibleState after it, and the redacted event list.
import { center, nameOf, setReplayHoles,                    } from './draw.js';
import { COLS } from '../core/hex.js';
                                                                       
                                                  
import { sfx,          } from './audio.js';

/** cues: sounds fired once when the step's progress passes `at` (0..1); x = board x for stereo pan. */
                                                                                                                                                                                             
                                                                                               
/** Screen shake requested by the current step (logical px); read and cleared by play() every frame. */
const shakeOut                          = { v: [0, 0] };

const ease = (t        ) => t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
const lerp = (a        , b        , t        ) => a + (b - a) * t;

/** Builds the sequence of animation steps. Units start at their pre-turn cells. */
export function buildPlayback(before              , after              , events             )           {
  const units = new Map                     ();
  for (const u of before.units) units.set(u.unitId, { ...u });
  // Enemies first identified this turn appear at their post-turn cell once revealed.
  for (const u of after.units) if (!units.has(u.unitId)) units.set(u.unitId, { ...u, hp: u.hp });
  const cellOf = new Map                (); for (const [id, u] of units) cellOf.set(id, u.cell);
  const hpOf = new Map                (); for (const [id, u] of units) if (u.hp !== undefined) hpOf.set(id, u.hp);
  const dead = new Set        ();
  const who = (id         ) => { const u = units.get(id          ); return u ? (u.team === before.viewer ? '我方' : '敌方') + nameOf(u) : '?'; };
  const steps                                     = [];
  const at = (id        ) => center(cellOf.get(id) ?? 0);
  // Replay holes: tiles that have already fallen in a collapse earlier in this playback.
  const holes = new Set        (); setReplayHoles(holes);
  // The core emits FORCED_DISPLACE / COLLAPSE_DEATH for a row before its COLLAPSE event; they are held
  // back and played inside the collapse step so the player sees them as caused by the collapse.
  const caught              = [];
  let collapsesLeft = events.filter(e => e.kind === 'COLLAPSE').length;
  for (const e of events) {
    const x = e                           ;
    if (collapsesLeft > 0 && e.phase === 'P6' && (e.kind === 'FORCED_DISPLACE' || e.kind === 'COLLAPSE_DEATH')) { caught.push(e); continue; }
    if (e.kind === 'COLLAPSE') {
      collapsesLeft--;
      const row = x.row          ; const cells           = []; for (let c = 0; c < COLS; c++) cells.push(row * COLS + c);
      const moved = caught.filter(c => c.kind === 'FORCED_DISPLACE' && units.has(c.unitId          )).map(c => ({ id: c.unitId          , from: c.from          , to: c.to           }));
      const fell = caught.filter(c => c.kind === 'COLLAPSE_DEATH' && units.has(c.unitId          )).map(c => ({ id: c.unitId          , cell: (c.cell          ) ?? cellOf.get(c.unitId          ) ?? 0 }));
      caught.length = 0;
      const fallAt = (cell        ) => 0.34 + (cell % COLS) * 0.032; // staggered tile drop start (step progress)
      const FALL = 0.3;
      const parts = ['第 ' + row + ' 行塌陷'];
      if (moved.length) parts.push(moved.map(m => who(m.id)).join('、') + ' 被迫转移');
      if (fell.length) parts.push(fell.map(f => who(f.id)).join('、') + ' 随地块坠落阵亡');
      steps.push({ kind: 'collapse', ax: center(cells[5])[0], dur: 1.4, label: parts.join('，'),
        run(t, poses, fx) {
          // 1) cracks glow red and the camera trembles
          for (const c of cells) {
            const fa = fallAt(c);
            if (t < fa) fx.push({ kind: 'crack', cell: c, t: t / fa });
            else if (t < fa + FALL) { holes.add(c); fx.push({ kind: 'chunk', cell: c, t: (t - fa) / FALL }); fx.push({ kind: 'debris', to: center(c), t: (t - fa) / (FALL + 0.15) }); }
            else holes.add(c);
            if (t >= fa && t < fa + 0.45) fx.push({ kind: 'dust', to: center(c), t: (t - fa) / 0.45 });
          }
          const amp = t < 0.34 ? 1.5 + t * 6 : t < 0.8 ? 3.5 : Math.max(0, 3.5 * (1 - (t - 0.8) / 0.2));
          shakeOut.v = [Math.sin(t * 160) * amp, Math.cos(t * 130) * amp * 0.6];
          // 2) displaced units stagger, then leap clear to their new cell
          for (const m of moved) {
            const a = center(m.from), b = center(m.to); const s0 = Math.max(0.12, fallAt(m.from) - 0.12), k = Math.max(0, Math.min(1, (t - s0) / 0.3));
            const kk = ease(k);
            poses.set(m.id, { x: lerp(a[0], b[0], kk) + (k === 0 ? Math.sin(t * 90) * 2 : 0), y: lerp(a[1], b[1], kk), lift: Math.sin(Math.PI * k) * 26, facing: b[0] < a[0] ? -1 : 1, frame: k > 0 && k < 1 ? 2 : 5, flash: k === 0 && t > 0.15 ? '#ff7a4a' : undefined });
            if (k > 0.9) fx.push({ kind: 'dust', to: b, t: (k - 0.9) / 0.1 });
            if (k > 0 && k < 0.6) fx.push({ kind: 'badge', to: b, t: k / 0.6, text: '被迫转移', color: '#ff8a3c' });
          }
          // 3) units that had nowhere to go fall with their tile
          for (const f of fell) {
            const p = center(f.cell); const fa = fallAt(f.cell); const k = Math.max(0, (t - fa) / (1 - fa));
            poses.set(f.id, { x: p[0] + (k === 0 ? Math.sin(t * 90) * 2 : 0), y: p[1], lift: -k * k * 80, alpha: Math.max(0, 1 - k * 1.3), frame: 5, flash: t > 0.12 && t < fa ? '#ff5a3c' : undefined, hpShown: k > 0 ? 0 : undefined });
            if (k > 0 && k < 0.7) fx.push({ kind: 'badge', to: p, t: k / 0.7, text: '坠落', color: '#ff5a3c' });
            if (k > 0.05 && k < 0.5) fx.push({ kind: 'smoke', to: [p[0], p[1] + 20], t: (k - 0.05) / 0.45 });
          }
        },
        apply() { for (const c of cells) holes.add(c); for (const m of moved) cellOf.set(m.id, m.to); for (const f of fell) { dead.add(f.id); hpOf.set(f.id, 0); } } });
      continue;
    }
    if (e.kind === 'CLASH') {
      const a = x.a          , b = x.b          ; if (!units.has(a) || !units.has(b)) continue;
      const cell = (x.cell          ) ?? cellOf.get(b) ?? 0; const p = center(cell);
      const dirOf = (id        ) => units.get(id) .team === 'A' ? 1 : -1; // team A stands on the left in a shared cell
      steps.push({ kind: 'clash', ax: p[0], dur: 0.75, label: '遭遇！' + who(a) + ' 撞上了 ' + who(b),
        run(t, poses, fx) {
          // both fighters rush together, bounce apart and square up
          const bump = t < 0.25 ? (t / 0.25) * 13 : t < 0.45 ? 13 * (1 - (t - 0.25) / 0.2) : 0;
          for (const id of [a, b]) poses.set(id, { x: p[0], y: p[1], dx: dirOf(id) * bump, lift: t > 0.2 && t < 0.4 ? 4 : 0, frame: t < 0.25 ? 4 : t < 0.45 ? 5 : 0, flash: t > 0.22 && t < 0.34 ? '#ffffff' : undefined });
          if (t >= 0.22) { const k = (t - 0.22) / 0.5; if (k < 1) fx.push({ kind: 'spark', to: [p[0], p[1] + 2], t: k, color: '#ffb347' }); }
          if (t >= 0.22 && t < 0.5) fx.push({ kind: 'ring', to: p, t: (t - 0.22) / 0.28, color: 'rgba(255,170,80,1)' });
          if (t >= 0.25) fx.push({ kind: 'swords', to: p, t: (t - 0.25) / 0.75 });
          if (t >= 0.3) fx.push({ kind: 'badge', to: [p[0], p[1] - 4], t: (t - 0.3) / 0.7, text: '遭遇', color: '#ff8a3c' });
          if (t > 0.22 && t < 0.4) shakeOut.v = [Math.sin(t * 140) * 3, Math.cos(t * 110) * 2];
        },
        apply() { cellOf.set(a, cell); cellOf.set(b, cell); } });
      continue;
    }
    if (e.kind === 'INFILTRATE') {
      const id = x.unitId          ; if (!units.has(id)) continue;
      const a = center(x.from          ), b = center(x.to          ); const flip         = b[0] < a[0] ? -1 : 1;
      steps.push({ kind: 'infiltrate', ax: a[0], bx: b[0], dur: 0.95, label: who(id) + ' 渗透',
        run(t, poses, fx) {
          if (t < 0.45) { const k = t / 0.45; poses.set(id, { x: a[0], y: a[1], alpha: Math.max(0, 1 - k * 1.4), facing: flip, frame: 4 }); fx.push({ kind: 'puff', to: a, t: k }); }
          else { const k = (t - 0.45) / 0.55; poses.set(id, { x: b[0], y: b[1], alpha: t >= 1 ? undefined : Math.min(1, Math.max(0, (k - 0.25) / 0.5)), facing: flip, frame: k < 0.7 ? 4 : 0 }); fx.push({ kind: 'puff', to: b, t: k, text: 'in' }); if (k < 0.4) fx.push({ kind: 'puff', to: a, t: 0.6 + k }); }
        },
        apply() { cellOf.set(id, x.to          ); } });
      continue;
    }
    if (e.kind === 'MINE') {
      const id = x.unitId          ; if (!units.has(id)) continue; const dmg = (x.dmg          ) ?? 0;
      const p = center((x.cell          ) ?? cellOf.get(id) ?? 0);
      steps.push({ kind: 'mine', ax: p[0], dur: 0.95, label: who(id) + ' 踩中地雷 -' + dmg,
        run(t, poses, fx) {
          const prev = hpOf.get(id);
          const k = Math.min(1, t / 0.8);
          poses.set(id, { x: p[0] + Math.sin(k * 40) * 4 * (1 - k), y: p[1], lift: Math.sin(Math.min(1, t / 0.45) * Math.PI) * 22, frame: 5, flash: t < 0.3 ? '#ffd27a' : undefined, hpShown: prev !== undefined ? Math.max(1, prev - dmg) : undefined });
          if (t < 0.5) fx.push({ kind: 'glow', to: p, t: t / 0.5 });
          fx.push({ kind: 'boom', to: [p[0], p[1] + 12], t: k });
          if (t < 0.5) fx.push({ kind: 'ring', to: p, t: t / 0.5, color: 'rgba(255,150,60,1)' });
          fx.push({ kind: 'chips', to: [p[0], p[1] + 16], t: k }); fx.push({ kind: 'smoke', to: [p[0], p[1] + 10], t });
          fx.push({ kind: 'text', to: p, t, text: '-' + dmg, color: '#ff5a3c' });
          if (t >= 0.1) fx.push({ kind: 'badge', to: p, t: (t - 0.1) / 0.9, text: '地雷', color: '#ff8a3c' });
          if (t < 0.25) shakeOut.v = [Math.sin(t * 120) * 5 * (1 - t * 4), Math.cos(t * 90) * 4 * (1 - t * 4)];
        },
        apply() { const v = hpOf.get(id); if (v !== undefined) hpOf.set(id, Math.max(1, v - dmg)); } });
      continue;
    }
    if (e.kind === 'MINE_CLEARED') {
      const id = x.unitId          ; const cell = x.cell          ; const p = center(cell);
      const u = units.has(id) ? at(id) : p; const flip         = p[0] < u[0] ? -1 : 1;
      steps.push({ kind: 'clear', ax: p[0], dur: 0.8, label: (units.has(id) ? who(id) : '工兵') + ' 排除地雷',
        run(t, poses, fx) {
          if (units.has(id)) poses.set(id, { x: u[0], y: u[1], facing: flip, frame: Math.floor(t * 10) % 2 ? 4 : 0 });
          for (let n = 0; n < 3; n++) { const k = (t - n * 0.18) / 0.35; if (k > 0 && k < 1) fx.push({ kind: 'spark', to: [p[0] + 8 + (n - 1) * 4, p[1] + 22], t: k, color: '#7fe0ff' }); }
          if (t >= 0.5) fx.push({ kind: 'ring', to: p, t: (t - 0.5) / 0.5, color: 'rgba(127,224,255,1)' });
          if (t >= 0.35) fx.push({ kind: 'badge', to: p, t: (t - 0.35) / 0.65, text: '排除', color: '#7fe0ff' });
        } });
      continue;
    }
    if (e.kind === 'MOVE' || e.kind === 'DROP' || e.kind === 'FORCED_DISPLACE') {
      const id = x.unitId          ; if (!units.has(id)) continue;
      const a = center(x.from          ), b = center(x.to          );
      const flip         = b[0] < a[0] ? -1 : 1;
      steps.push({ kind: e.kind === 'DROP' ? 'drop' : 'move', ax: a[0], bx: b[0], dur: e.kind === 'DROP' ? 0.7 : 0.32, label: who(id) + (e.kind === 'DROP' ? ' 空降' : ' 移动'),
        run(t, poses, fx) { const k = ease(t); poses.set(id, { x: lerp(a[0], b[0], k), y: lerp(a[1], b[1], k), lift: e.kind === 'DROP' ? Math.sin(Math.PI * k) * 60 : Math.abs(Math.sin(Math.PI * k * 2)) * 5, facing: flip, frame: Math.floor(t * 8) % 4 });
          if (t > 0.08) fx.push({ kind: 'dust', to: [lerp(a[0], b[0], k), lerp(a[1], b[1], k)], t: (t - 0.08) / 0.92 });
          if (e.kind === 'DROP' && t > 0.8) fx.push({ kind: 'dust', to: b, t: (t - 0.8) / 0.2 }); },
        apply() { cellOf.set(id, x.to          ); } });
    } else if (e.kind === 'HIT' || e.kind === 'COUNTER') {
      const aid = x.unitId          , did = x.target          , dmg = x.dmg          ;
      const a = x.from !== undefined ? center(x.from          ) : at(aid), b = x.to !== undefined ? center(x.to          ) : at(did);
      const atype = units.get(aid)?.unitType ?? 'RIF';
      // Same cell (clash, distance 0): the draw layer spreads the pair, so lunges and shakes use dx.
      const same = Math.hypot(b[0] - a[0], b[1] - a[1]) < 6;
      const sideOf = (id        ) => units.get(id)?.team === 'A' ? -1 : 1;
      const melee = atype !== 'MOR' && Math.hypot(b[0] - a[0], b[1] - a[1]) < 90;
      const flip         = same ? (sideOf(aid) < 0 ? 1 : -1) : b[0] < a[0] ? -1 : 1;
      const bt                   = same ? [b[0] + sideOf(did) * 15, b[1]] : b; // where the target is actually drawn
      // Projectile by class: snipers fire a beam, demolition lobs a charge, mortars a high shell, gunners spray tracers.
      const style = melee ? (atype === 'INF' ? 'cut' : 'melee') : atype === 'SNP' ? 'beam' : atype === 'DEM' ? 'arc' : atype === 'MOR' ? 'shell' : atype === 'SUP' ? 'burst' : 'tracer';
      const enc = (x.enc          ) ?? 0, encN = (x.encN          ) ?? 0, flank = !!x.flank;
      const extra = [x.ambush ? '伏击' : '', enc > 0 ? '围剿×' + encN + ' +' + enc : '', flank ? '侧击' : ''].filter(Boolean).join(' ');
      const fly = style === 'shell' ? 0.85 : style === 'arc' ? 0.6 : style === 'beam' ? 0.18 : style === 'burst' ? 0.5 : 0.35;
      const impact = melee ? 0.42 : 0.18 + fly;
      const dur = impact + 0.55 + (extra ? 0.2 : 0);
      const big = dmg >= 4 || enc > 0;
      steps.push({ kind: 'attack', ax: a[0], bx: b[0], style, impact: impact / dur, big, dur, label: who(aid) + (e.kind === 'COUNTER' ? ' 反击 ' : ' 攻击 ') + who(did) + ' -' + dmg + (extra ? '（' + extra + '）' : ''),
        run(tt, poses, fx) {
          const t = tt * dur; // seconds into the step
          if (melee) {
            // wind-up, lunge, recoil back
            const k = t < 0.18 ? -0.12 * (t / 0.18) : t < impact ? -0.12 + 0.6 * ((t - 0.18) / (impact - 0.18)) : Math.max(0, 0.48 * (1 - (t - impact) / 0.3));
            const lift = t > 0.18 && t < impact ? Math.sin((t - 0.18) / (impact - 0.18) * Math.PI) * 10 : 0;
            if (same) poses.set(aid, { x: a[0], y: a[1], dx: flip * k * 22, lift, facing: flip, frame: 4 });
            else poses.set(aid, { x: lerp(a[0], b[0], k), y: lerp(a[1], b[1], k), lift, facing: flip, frame: 4 });
            if (t >= impact - 0.05 && t < impact + 0.25) fx.push(style === 'cut' ? { kind: 'cut', to: bt, t: (t - impact + 0.05) / 0.3, color: flip < 0 ? 'L' : 'R' } : { kind: 'slash', to: bt, t: (t - impact + 0.05) / 0.3 });
          } else {
            poses.set(aid, { x: a[0] - (t > 0.18 && t < 0.3 ? flip * 3 : 0), y: a[1], facing: flip, frame: t < impact ? 4 : 0 });
            if (t < 0.18) fx.push({ kind: 'ring', to: a, t: t / 0.18 * 0.5, color: 'rgba(255,226,122,1)' }); // aim
            if (t >= 0.18 && t < impact) {
              const k = (t - 0.18) / fly;
              if (style === 'beam') fx.push({ kind: 'beam', from: a, to: b, t: k * 0.4 });
              else if (style === 'arc') fx.push({ kind: 'arc', from: a, to: b, t: k });
              else if (style === 'shell') fx.push({ kind: 'shell', from: a, to: b, t: k });
              else if (style === 'burst') for (let n = 0; n < 3; n++) { const kk = k * 1.4 - n * 0.2; if (kk > 0 && kk < 1) fx.push({ kind: 'tracer', from: a, to: [b[0] + (n - 1) * 6, b[1] + (n - 1) * 3], t: kk }); }
              else fx.push({ kind: 'tracer', from: a, to: b, t: k });
              if (k < 0.3) fx.push({ kind: 'muzzle', to: [a[0] + flip * 16, a[1] + 2], t: k / 0.3 });
              if (style !== 'arc' && style !== 'shell' && k > 0.1 && k < 0.8) fx.push({ kind: 'casing', to: [a[0] + flip * 10, a[1]], t: (k - 0.1) / 0.7 });
            }
          }
          if (t >= impact) {
            const k = Math.min(1, (t - impact) / 0.55); const prev = hpOf.get(did);
            const jolt = Math.sin(k * 40) * 5 * (1 - k) + flip * 6 * Math.max(0, 1 - k * 3);
            poses.set(did, { x: same ? b[0] : b[0] + jolt, dx: same ? jolt : undefined, y: b[1], flash: k < 0.35 ? '#ffffff' : undefined, frame: 5, hpShown: prev !== undefined ? Math.max(0, prev - dmg) : undefined });
            const lob = style === 'arc' || style === 'shell';
            fx.push({ kind: lob ? 'boom' : melee ? 'melee' : 'hit', to: bt, t: k });
            if (lob || big) fx.push({ kind: 'ring', to: bt, t: k });
            fx.push({ kind: 'chips', to: bt, t: k });
            fx.push({ kind: 'text', to: bt, t: k, text: '-' + dmg, color: enc > 0 ? '#ff3c8a' : '#ff5a3c' });
            if (x.lethal && k < 0.8) fx.push({ kind: 'laurel', to: bt, t: k / 0.8, color: units.get(did)?.team === before.viewer ? '#9aa8c4' : '#7f9a5f' });
            if (extra && t >= impact + 0.12) fx.push({ kind: 'badge', to: bt, t: Math.min(1, (t - impact - 0.12) / 0.6), text: extra, color: enc > 0 ? '#ff8a3c' : '#f2c230' });
            if (big && k < 0.25) shakeOut.v = [Math.sin(k * 90) * 4 * (1 - k * 4), Math.cos(k * 70) * 3 * (1 - k * 4)];
          }
        },
        apply() { const p = hpOf.get(did); if (p !== undefined) hpOf.set(did, Math.max(0, p - dmg)); } });
    } else if (e.kind === 'HEAL' || e.kind === 'CAMP_HEAL') {
      const id = (e.kind === 'HEAL' ? x.target : x.unitId)          ; if (!units.has(id)) continue; const amt = (x.amt          ) ?? 1;
      steps.push({ kind: 'heal', ax: at(id)[0], dur: 0.45, label: who(id) + ' 回血 +' + amt, run(t, poses, fx) { const p = at(id); poses.set(id, { x: p[0], y: p[1], flash: t < 0.5 ? '#7dff9a' : undefined, hpShown: (hpOf.get(id) ?? 0) + (t > 0.5 ? amt : 0) }); fx.push({ kind: 'heal', to: p, t }); fx.push({ kind: 'text', to: p, t, text: '+' + amt, color: '#7dff9a' }); },
        apply() { hpOf.set(id, (hpOf.get(id) ?? 0) + amt); } });
    } else if (e.kind === 'DEATH' || e.kind === 'COLLAPSE_DEATH') {
      const id = x.unitId          ; const p = center((x.cell          ) ?? cellOf.get(id) ?? 0);
      const mine = units.get(id)?.team === before.viewer;
      steps.push({ kind: 'death', ax: p[0], dur: 0.85, label: who(id) + ' 阵亡', run(t, poses, fx) {
        // knocked up, spins down, fades into smoke
        const up = Math.sin(Math.min(1, t / 0.5) * Math.PI) * 18;
        poses.set(id, { x: p[0] + (mine ? -1 : 1) * t * 10, y: p[1], alpha: t < 0.45 ? 1 : 1 - (t - 0.45) / 0.55, lift: up - t * 6, frame: 5, flash: t < 0.12 ? '#ffffff' : undefined });
        fx.push({ kind: 'boom', to: p, t: Math.min(1, t * 1.4) }); fx.push({ kind: 'smoke', to: p, t }); fx.push({ kind: 'dust', to: p, t: Math.min(1, t * 1.6) });
        if (t < 0.3) fx.push({ kind: 'ring', to: p, t: t / 0.3, color: mine ? 'rgba(120,170,255,1)' : 'rgba(255,120,80,1)' });
        if (t < 0.2) shakeOut.v = [Math.sin(t * 120) * 5, Math.cos(t * 90) * 3];
      }, apply() { dead.add(id); } });
    } else if (e.kind === 'CONTACT') {
      const a = x.a          , b = x.b          ; if (!units.has(a) || !units.has(b)) continue;
      steps.push({ kind: 'reveal', ax: at(a)[0], dur: 0.4, label: '接触！' + who(a) + ' 与 ' + who(b) + ' 相遇', run(t, _p, fx) { const pa = at(a), pb = at(b); fx.push({ kind: 'reveal', to: [(pa[0] + pb[0]) / 2, (pa[1] + pb[1]) / 2], t }); } });
    } else if (e.kind === 'TD_ENTER') {
      const id = x.unitId          ; if (!units.has(id)) continue; const p = center(x.cell          );
      const mine = (x.team          ) === before.viewer;
      steps.push({ kind: 'touchdown', ax: p[0], dur: 0.8, label: (mine ? '我方' : '敌方') + '冲入达阵区！坚守到本回合结束即获胜', run(t, poses, fx) { poses.set(id, { x: p[0], y: p[1], lift: Math.abs(Math.sin(t * Math.PI * 3)) * 10, frame: 4 }); fx.push({ kind: 'touchdown', to: p, t, color: mine ? '#f2c230' : '#ff5a3c' }); } });
    } else if (e.kind === 'FLAG_SHOWN') {
      const id = x.unitId          ; const p = center(x.cell          ); const mine = (x.team          ) === before.viewer;
      steps.push({ kind: 'flag', ax: p[0], dur: 0.9, label: mine ? '我方帅旗暴露了！' : '发现敌方帅旗！', run(t, poses, fx) { if (units.has(id)) poses.set(id, { x: p[0], y: p[1], flash: t < 0.3 ? '#f2c230' : undefined, lift: Math.sin(t * Math.PI) * 8 }); fx.push({ kind: 'ring', to: p, t, color: '#f2c230' }); fx.push({ kind: 'badge', to: p, t, text: mine ? '帅旗暴露' : '敌方帅旗', color: mine ? '#ff8a3c' : '#f2c230' }); }, apply() { const u = units.get(id); if (u) u.flag = true; } });
    } else if (e.kind === 'DECOY_REVEALED') {
      const p = center(x.cell          );
      steps.push({ dur: 0.4, label: '虚张被识破', run(t, _p, fx) { fx.push({ kind: 'boom', to: p, t, color: '#9aa4c0' }); } });
    } else if (e.kind === 'MARK' || e.kind === 'BLIND') {
      const id = x.target          ; if (!units.has(id)) continue;
      steps.push({ dur: 0.4, label: who(id) + (e.kind === 'MARK' ? ' 被标记' : ' 被致盲'), run(t, poses, fx) { const p = at(id); poses.set(id, { x: p[0], y: p[1], flash: '#c58cff' }); fx.push({ kind: 'reveal', to: p, t }); } });
    }
  }
  // Sound cues by step kind (kept here so the build code above stays readable).
  for (const st of steps) {
    const c = st                                                                                                      ;
    if (c.cues || !c.kind) continue;
    if (c.kind === 'move') c.cues = [{ at: 0.05, sfx: 'move', x: c.ax, pitch: 0.9 + (c.ax ?? 0) % 7 * 0.03 }];
    else if (c.kind === 'drop') c.cues = [{ at: 0.05, sfx: 'lob', x: c.ax }, { at: 0.95, sfx: 'hit', x: c.bx }];
    else if (c.kind === 'attack') {
      const fire      = c.style === 'beam' ? 'beam' : c.style === 'arc' || c.style === 'shell' ? 'lob' : c.style === 'burst' ? 'burst' : c.style === 'melee' || c.style === 'cut' ? 'melee' : 'shot';
      const land      = c.style === 'arc' || c.style === 'shell' ? 'boom' : c.big ? 'crit' : 'hit';
      c.cues = [{ at: c.style === 'melee' || c.style === 'cut' ? 0.2 : 0.12, sfx: fire, x: c.ax }, { at: c.impact ?? 0.5, sfx: land, x: c.bx }];
    }
    else if (c.kind === 'heal') c.cues = [{ at: 0.1, sfx: 'heal', x: c.ax }];
    else if (c.kind === 'death') c.cues = [{ at: 0.05, sfx: 'death', x: c.ax }];
    else if (c.kind === 'reveal') c.cues = [{ at: 0.05, sfx: 'reveal', x: c.ax }];
    else if (c.kind === 'flag') c.cues = [{ at: 0.05, sfx: 'flag', x: c.ax }];
    else if (c.kind === 'touchdown') c.cues = [{ at: 0.05, sfx: 'touchdown', x: c.ax }];
    else if (c.kind === 'collapse') c.cues = [{ at: 0.05, sfx: 'collapse', x: c.ax }, { at: 0.4, sfx: 'boom', x: c.ax, pitch: 0.7 }];
    else if (c.kind === 'clash') c.cues = [{ at: 0.2, sfx: 'melee', x: c.ax }, { at: 0.3, sfx: 'reveal', x: c.ax }];
    else if (c.kind === 'infiltrate') c.cues = [{ at: 0.05, sfx: 'move', x: c.ax, pitch: 0.7 }, { at: 0.5, sfx: 'move', x: c.bx, pitch: 1.2 }];
    else if (c.kind === 'mine') c.cues = [{ at: 0.02, sfx: 'boom', x: c.ax }, { at: 0.1, sfx: 'hit', x: c.ax }];
    else if (c.kind === 'clear') c.cues = [{ at: 0.1, sfx: 'select', x: c.ax }, { at: 0.5, sfx: 'heal', x: c.ax, pitch: 1.4 }];
  }
  return { steps, units, dead };
}

/** Plays a playback; calls frame(poses, fx, label) every animation frame and resolves when done. */
export function play(pb          , speed              , frame                                                                                                                                          , skip               )                {
  return new Promise(resolve => {
    let i = 0, t0 = -1; const persist = new Map              (); const fired = new Set        ();
    const tick = (now        ) => {
      if (skip() || i >= pb.steps.length) { for (; i < pb.steps.length; i++) pb.steps[i].apply?.(); setReplayHoles(null); resolve(); return; }
      if (t0 < 0) t0 = now;
      const st = pb.steps[i]; const t = Math.min(1, (now - t0) / 1000 * speed() / st.dur);
      const poses = new Map(persist); const fx       = [];
      shakeOut.v = [0, 0]; st.run(t, poses, fx);
      for (const c of st.cues ?? []) if (t >= c.at && !fired.has(c)) { fired.add(c); sfx(c.sfx, { pan: c.x === undefined ? 0 : Math.max(-1, Math.min(1, (c.x - 450) / 450)), pitch: c.pitch }); }
      frame(poses, fx, st.label + '  (' + (i + 1) + '/' + pb.steps.length + ')', pb.units, pb.dead, shakeOut.v);
      if (t >= 1) { st.apply?.(); const p = poses; for (const [id, q] of p) if (q.alpha === undefined) persist.set(id, { x: q.x, y: q.y, facing: q.facing, hpShown: q.hpShown }); i++; t0 = now; }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}
