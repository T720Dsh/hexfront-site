// Result screen effects (user 2026-11-30): a full-screen canvas over the battlefield.
// Win: light rays + gold/blue pixel confetti burst and fall. Lose: red vignette pulse + falling ash. Draw: slow grey sparks.
export function playResultFx(host             , kind                         )       {
  host.querySelector('#resultFx')?.remove();
  const c = document.createElement('canvas'); c.id = 'resultFx'; host.append(c);
  const dpr = Math.min(2, globalThis.devicePixelRatio || 1);
  const W = c.clientWidth || innerWidth, H = c.clientHeight || innerHeight; c.width = W * dpr; c.height = H * dpr;
  const g = c.getContext('2d') ; g.scale(dpr, dpr);
  // Deterministic pseudo-random sequence for particle variety (cosmetic only).
  let seed = 12345; const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  const cols = kind === 'win' ? ['#f2c230', '#ffe27a', '#3d7bd9', '#ffffff', '#d7322b'] : kind === 'lose' ? ['#5a5a60', '#3a3a40', '#8a2c2c'] : ['#9aa3b2', '#c8ccd4'];
                                                                                                         
  const ps      = [];
  const n = kind === 'win' ? 220 : 90;
  for (let i = 0; i < n; i++) {
    if (kind === 'win') { const a = -Math.PI / 2 + (rnd() - 0.5) * 2.2; const sp = 6 + rnd() * 10; ps.push({ x: W / 2 + (rnd() - 0.5) * 120, y: H * 0.55, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, s: 4 + rnd() * 6, c: cols[i % cols.length], r: rnd() * 6, vr: (rnd() - 0.5) * 0.4 }); }
    else ps.push({ x: rnd() * W, y: -rnd() * H, vx: (rnd() - 0.5) * 0.6, vy: 0.6 + rnd() * 1.4, s: 2 + rnd() * 4, c: cols[i % cols.length], r: 0, vr: 0 });
  }
  const t0 = performance.now(); const life = kind === 'win' ? 4200 : 3600;
  const tick = (now        ) => {
    const t = (now - t0) / life; if (t >= 1 || !c.isConnected) { c.remove(); return; }
    g.clearRect(0, 0, W, H);
    if (kind === 'win') { // rotating light rays behind the panel
      g.save(); g.translate(W / 2, H / 2); g.rotate(t * 1.2); g.globalAlpha = 0.18 * (1 - t);
      for (let k = 0; k < 16; k++) { g.rotate(Math.PI / 8); g.fillStyle = k % 2 ? '#f2c230' : '#fff4c0'; g.beginPath(); g.moveTo(0, 0); g.lineTo(-40, -Math.max(W, H)); g.lineTo(40, -Math.max(W, H)); g.closePath(); g.fill(); }
      g.restore();
    } else if (kind === 'lose') {
      const a = 0.35 * Math.sin(Math.min(1, t * 3) * Math.PI) + 0.15 * (1 - t);
      const gr = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.25, W / 2, H / 2, Math.max(W, H) * 0.7); gr.addColorStop(0, 'rgba(120,0,0,0)'); gr.addColorStop(1, 'rgba(120,0,0,' + a.toFixed(3) + ')');
      g.fillStyle = gr; g.fillRect(0, 0, W, H);
    }
    for (const p of ps) {
      if (kind === 'win') { p.vy += 0.22; p.vx *= 0.99; p.vy = Math.min(p.vy, 5 + p.s * 0.3); p.x += p.vx + Math.sin(now / 300 + p.r) * 0.6; }
      else p.x += p.vx;
      p.y += p.vy; p.r += p.vr;
      g.save(); g.globalAlpha = t > 0.75 ? (1 - t) / 0.25 : 1; g.translate(p.x, p.y); g.rotate(p.r); g.fillStyle = p.c;
      g.fillRect(-p.s / 2, -p.s / 4, p.s, kind === 'win' ? p.s / 2 : p.s); g.restore();
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
