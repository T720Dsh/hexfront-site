// Board gestures: one-finger / mouse drag pans, two-finger pinch or the mouse wheel zooms, double-tap resets.
// A drag longer than 8 px suppresses the click that would otherwise select a tile.
import { camera, setCamera, resetCamera } from './draw.js';
export function attachGestures(canvas                   , redraw            )       {
  const pts = new Map                                  ();
  let start                                                                                = null; let moved = false; let lastTap = 0;
  const dist = () => { const [a, b] = [...pts.values()]; return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0; };
  canvas.addEventListener('pointerdown', e => {
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); const c = camera();
    start = { x: e.clientX, y: e.clientY, px: c.px, py: c.py, z: c.z, d: dist() }; if (pts.size === 1) moved = false;
  });
  canvas.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId) || !start) return; pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size >= 2) { const d = dist(); if (start.d > 0) { setCamera(start.z * d / start.d, start.px, start.py); moved = true; redraw(); } return; }
    const dx = e.clientX - start.x, dy = e.clientY - start.y;
    if (!moved && Math.hypot(dx, dy) < 8) return;
    if (camera().z <= 1.001) return; // nothing to pan at fit-to-screen
    moved = true; setCamera(start.z, start.px + dx, start.py + dy); redraw();
  });
  const end = (e              ) => { pts.delete(e.pointerId); if (pts.size === 1) { const [p] = [...pts.values()]; const c = camera(); start = { x: p.x, y: p.y, px: c.px, py: c.py, z: c.z, d: 0 }; } };
  canvas.addEventListener('pointerup', e => {
    end(e);
    if (!moved && e.pointerType === 'touch') { const now = performance.now(); if (now - lastTap < 300) { resetCamera(); redraw(); } lastTap = now; }
  });
  canvas.addEventListener('pointercancel', end);
  canvas.addEventListener('wheel', e => { e.preventDefault(); const c = camera(); setCamera(c.z * (e.deltaY < 0 ? 1.12 : 1 / 1.12), c.px, c.py); redraw(); }, { passive: false });
  // Swallow the click that ends a drag or pinch.
  canvas.addEventListener('click', e => { if (moved) { e.stopImmediatePropagation(); e.preventDefault(); moved = false; } }, { capture: true });
}
