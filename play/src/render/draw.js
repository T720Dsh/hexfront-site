// Presentation only (section 10): 3/4 isometric diorama. Reads VisibleState, never GameState.
// Tiles are extruded prisms with per-style decoration (decor.ts); units are pixel creatures (sprites.ts).
import { colOf, rowOf, NCELL } from '../core/hex.js';
                                                                       
import { drawUnknown } from './sprites.js';
import { drawPerson } from './people.js';
import { enemyLook, CLASS_NAME } from '../campaign/roster.js';
import { unitNumerals } from './panels.js';
                                                
import { drawTileTop, drawTileSides, drawEndZone, drawBackdropProps } from './decor.js';

export const SIZE = 44;
const SQ = 0.62;                       // vertical squash = camera tilt
const W = Math.sqrt(3) * SIZE, H = SIZE * 1.5 * SQ;
const ELEV                         = { PLAIN: 6, COVER: 8, HIGH: 20, MUD: 3, RUBBLE: 10, WALL: 34 };
// Terrain palettes per level style (user 2026-11-29): Classical, Baroque, Gothic, Megastructure.
const PALETTES                                                                              = {
  CLASSICAL: { top: { PLAIN: '#e6dcc4', WALL: '#a99f8c', COVER: '#9db083', HIGH: '#d8c494', MUD: '#9a8466', RUBBLE: '#b3aa98' }, slab: '#6f6453', tree: '#5d7446' },
  CHINESE: { top: { PLAIN: '#cdb894', WALL: '#8e2a22', COVER: '#6d8a4f', HIGH: '#d3b07a', MUD: '#7a6a52', RUBBLE: '#a59a86' }, slab: '#3a2a20', tree: '#3f5a33' },
  PERSIAN: { top: { PLAIN: '#e3cfa2', WALL: '#2f6f9a', COVER: '#7a9a5a', HIGH: '#e8d6ac', MUD: '#8a7456', RUBBLE: '#b8a888' }, slab: '#5a4630', tree: '#4f7040' },
  BAROQUE: { top: { PLAIN: '#d9b779', WALL: '#6e2b2b', COVER: '#6f8a43', HIGH: '#c99a4a', MUD: '#7d5a3a', RUBBLE: '#9a7c5c' }, slab: '#3b1a16', tree: '#40562a' },
  GOTHIC: { top: { PLAIN: '#a29cad', WALL: '#383247', COVER: '#5b7461', HIGH: '#8b84a3', MUD: '#5e5560', RUBBLE: '#77707f' }, slab: '#1c1826', tree: '#33473a' },
  MEGA: { top: { PLAIN: '#b5b8bb', WALL: '#43484f', COVER: '#7d8f76', HIGH: '#d0d3d6', MUD: '#7c7468', RUBBLE: '#8e9196' }, slab: '#24272c', tree: '#4f6149' },
  KHMER: { top: { PLAIN: '#bcb298', WALL: '#938d76', COVER: '#7f9459', HIGH: '#c9c0a4', MUD: '#837a5e', RUBBLE: '#a49c86' }, slab: '#3a3729', tree: '#4f6a35' },
  MESO: { top: { PLAIN: '#cbb391', WALL: '#a84a2c', COVER: '#7d9450', HIGH: '#dcc9a8', MUD: '#8a6a4a', RUBBLE: '#b09a7c' }, slab: '#3d2418', tree: '#4a6a34' },
  NORDIC: { top: { PLAIN: '#c3ccd2', WALL: '#5a4130', COVER: '#8fa2a8', HIGH: '#dde5e9', MUD: '#6f6152', RUBBLE: '#a2a8ab' }, slab: '#2b2119', tree: '#2f4a3a' },
  ART_DECO: { top: { PLAIN: '#ded9c6', WALL: '#26314c', COVER: '#5f8a80', HIGH: '#efe9d6', MUD: '#7a7058', RUBBLE: '#a8a293' }, slab: '#141a2c', tree: '#2f6a5a' },
  BRUTALIST: { top: { PLAIN: '#b0aea8', WALL: '#75736d', COVER: '#7c8175', HIGH: '#c2c0ba', MUD: '#6e6659', RUBBLE: '#8e8c86' }, slab: '#262625', tree: '#4a5a4a' },
};
let PAL = PALETTES.CLASSICAL; let STYLE = 'CLASSICAL';
export function setStyle(style        )       { PAL = PALETTES[style] ?? PALETTES.CLASSICAL; STYLE = PALETTES[style] ? style : 'CLASSICAL'; }
// The board is laid out in a fixed logical space; the view transform fits it into any canvas size.
const BOARD = { x: 0, y: 36, w: 910, h: 500 };
let view = { scale: 1, ox: 0, oy: 0, dpr: 1 };
/** Resizes the canvas backing store to its CSS box (device pixels). Returns true when it changed. */
export function fitCanvas(c                   )          {
  const dpr = Math.min(2, globalThis.devicePixelRatio || 1); const w = Math.max(1, Math.round(c.clientWidth * dpr)), h = Math.max(1, Math.round(c.clientHeight * dpr));
  if (c.width === w && c.height === h) return false; c.width = w; c.height = h; return true;
}
/** Free screen area in CSS px (top bar and bottom dock overlap the canvas). */
export const insets = { top: 162, bottom: 104, left: 300, right: 330 };
/** Kept for callers; the layout is now measured from the page itself. */
export function setLogOpen(_open         )       { /* measured in measureInsets */ }
/** Free board area = the window minus the panels around it. Panels with position:fixed are floating
 *  overlays (phone layout) and do not reserve space. Measured every frame: 4 rect reads are cheap. */
function measureInsets(c                   )       {
  if (typeof document === 'undefined') return;
  const box = c.getBoundingClientRect(); const W = box.width || innerWidth, H = box.height || innerHeight;
  const rect = (id        ) => { const el = document.getElementById(id); if (!el || el.hidden) return null; const st = getComputedStyle(el); if (st.display === 'none' || st.position === 'fixed') return null; const r = el.getBoundingClientRect(); return r.width && r.height ? r : null; };
  const pad = W < 700 ? 6 : 14;
  let top = 8, bottom = 8, left = pad, right = pad;
  for (const id of ['topbar', 'enemyBar']) { const r = rect(id); if (r) top = Math.max(top, r.bottom - box.top + 8); }
  const dock = rect('dock'); if (dock) bottom = Math.max(bottom, box.bottom - dock.top + 8);
  const lg = rect('logPanel'), cmd = rect('cmdPanel');
  if (H > W) {
    // Portrait (tablets): the side panels sit near the top, so start the board below them and use the full width.
    for (const r of [lg, cmd]) if (r) top = Math.max(top, r.bottom - box.top + 8);
  } else {
    if (lg && lg.top < box.bottom - bottom) left = Math.max(left, lg.right - box.left + 10);
    if (cmd && cmd.top < box.bottom - bottom) right = Math.max(right, box.right - cmd.left + 10);
  }
  // Never let side panels squeeze the board below 55% of the width: overlap them instead.
  if (W - left - right < W * 0.55) { const k = (W * 0.45) / Math.max(1, left + right); left *= k; right *= k; }
  insets.top = top; insets.bottom = bottom; insets.left = left; insets.right = right;
}
/** User zoom/pan (phones): z multiplies the fitted scale, (px,py) pans in CSS px. Clamped so the board stays reachable. */
const cam = { z: 1, px: 0, py: 0, auto: true };
export function camera()                                        { return { z: cam.z, px: cam.px, py: cam.py }; }
export function setCamera(z        , px        , py        )       { cam.z = Math.max(1, Math.min(3, z)); cam.px = px; cam.py = py; cam.auto = false; }
export function resetCamera()       { cam.z = 1; cam.px = 0; cam.py = 0; cam.auto = true; }
function computeView(c                   )       {
  measureInsets(c);
  // Portrait phones: start zoomed in, because an 11-column board fitted to 390 px is too small to tap.
  if (cam.auto) cam.z = (c.clientWidth || innerWidth) < 600 && (c.clientHeight || innerHeight) > (c.clientWidth || innerWidth) ? 1.8 : 1;
  const dpr = c.clientWidth ? c.width / c.clientWidth : 1;
  const aw = c.width - (insets.left + insets.right) * dpr, ah = c.height - (insets.top + insets.bottom) * dpr;
  const scale = Math.max(0.2, Math.min(aw / BOARD.w, ah / BOARD.h));
  const zs = scale * cam.z;
  // Clamp the pan so at least a third of the board stays inside the free area.
  const bw = BOARD.w * zs, bh = BOARD.h * zs; const mx = Math.max(0, (bw - aw) / 2 + aw / 3) / dpr, my = Math.max(0, (bh - ah) / 2 + ah / 3) / dpr;
  if (cam.z <= 1.001) { cam.px = 0; cam.py = 0; } else { cam.px = Math.max(-mx, Math.min(mx, cam.px)); cam.py = Math.max(-my, Math.min(my, cam.py)); }
  view = { scale: zs, ox: insets.left * dpr + (aw - bw) / 2 - BOARD.x * zs + cam.px * dpr, oy: insets.top * dpr + (ah - bh) / 2 - BOARD.y * zs + cam.py * dpr, dpr };
}
/** CSS-pixel point (relative to the canvas box) of a tile's top-face centre. */
export function screenPoint(id        )                   { const [x, y] = center(id); return [(view.ox + x * view.scale) / view.dpr, (view.oy + y * view.scale) / view.dpr]; }
/** Tile under a CSS-pixel point relative to the canvas box, or -1. */
export function pickClient(cx        , cy        )         { return pick((cx * view.dpr - view.ox) / view.scale, (cy * view.dpr - view.oy) / view.scale); }
const TEAM                                           = { A: [61, 123, 217], B: [217, 83, 61] };
let lastCells                               = null;

function base(id        )                   {
  const c = colOf(id), r = rowOf(id);
  return [52 + c * W + ((r & 1) ? W / 2 : 0), 130 + (8 - r) * H];
}
function elev(cells                              , id        )         {
  if (!cells) return 6; const c = cells[id]; return c.collapsed ? -14 : ELEV[c.terrain] ?? 6;
}
/** Screen point of the tile's top-face centre (what the player clicks). */
export function center(id        )                   { const [x, y] = base(id); return [x, y - elev(lastCells, id)]; }
/** Front-most tile whose top face contains the point. */
export function pick(x        , y        )         {
  let best = -1, by = -1e9; const r = SIZE * 0.92;
  for (let i = 0; i < NCELL; i++) {
    const [cx, cy] = center(i); const dx = (x - cx) / r, dy = (y - cy) / (r * SQ);
    if (dx * dx + dy * dy <= 1 && cy > by) { by = cy; best = i; }
  }
  return best;
}
function verts(cx        , cy        , s        )                     {
  const out                     = [];
  for (let k = 0; k < 6; k++) { const a = Math.PI / 180 * (60 * k - 30); out.push([cx + s * Math.cos(a), cy + s * Math.sin(a) * SQ]); }
  return out;
}
function poly(g                          , pts                    )       { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); }
function shade(rgb                          , f        )         { return 'rgb(' + rgb.map(v => Math.max(0, Math.min(255, Math.round(v * f)))).join(',') + ')'; }
function hex2rgb(h        )                           { return [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16))                            ; }
/** Extruded hex prism: two camera-facing side faces + top face. */
function prism(g                          , cx        , cy        , s        , h        , rgb                          )                     {
  const top = verts(cx, cy - h, s), bot = verts(cx, cy, s);
  for (const [a, b, f] of [[0, 1, 0.72], [1, 2, 0.6], [2, 3, 0.5]]         ) {
    poly(g, [top[a], top[b], bot[b], bot[a]]); g.fillStyle = shade(rgb, f); g.fill();
  }
  poly(g, top); g.fillStyle = shade(rgb, 1); g.fill();
  g.strokeStyle = 'rgba(30,34,46,0.55)'; g.lineWidth = 1; g.stroke();
  return top;
}
/** Per-frame animation override for one unit, in logical board coordinates (same space as center()). */
                                                                                                                                               
                                                                                               
                                                                                                                            
/** One-shot effect drawn on top of the board. t runs 0..1 over the effect's life. */
                                                                                                                                                                                                                                          
                                                                                                                                                                                    
                                                                                                 
                                                                                                                                                                                                                   
const PX = 2.6;                        // one sprite pixel in logical canvas units
/** Which character (pixel person) represents a unit. Clients set this from the player's roster;
 *  the fallback gives enemies a stable face from the full character list. Cosmetic only. */
let lookResolver                                         = () => undefined;
export function setLooks(fn                                        )       { lookResolver = fn; }
/** Returns the installed resolver so a temporary override can put the player's own looks back. */
export function getLooks()                                         { return lookResolver; }
export function lookOf(u             )         {
  const r = lookResolver(u); if (r) return r;
  // Classes without roster characters yet (new classes) fall back to a class placeholder look.
  try { return enemyLook((u.unitType ?? 'RIF')            , u.unitId); } catch { return 'class:' + (u.unitType ?? 'RIF'); }
}
const NEW_CLASS_NAME                         = { INF: '渗透兵', MOR: '迫击炮' };
/** Display name such as "陈锋（步枪兵）". */
/** Display name: the class only (user 2026-11-30: no personal names in battle). */
export function nameOf(u             )         { return u.unitType ? (CLASS_NAME                          )[u.unitType] ?? NEW_CLASS_NAME[u.unitType] ?? u.unitType : '未知单位'; }
/** Replay-only: cells drawn as already collapsed (tiles that have fallen during the collapse animation).
 *  Positions (center()) are not affected, so units keep standing where the replay puts them. */
let holes              = new Set();
export function setReplayHoles(s                    )       { holes = s ?? new Set(); }
// Per-tile image cache. A tile (prism + side texture + top detail + wall prop) costs ~250 canvas calls,
// so it is drawn once into an offscreen canvas at the current device resolution and re-rendered only when
// its terrain, style or scale changes, or once per ~1 s for ambient motion (staggered by cell).
                                                     
const tileCache = new Map                 ();
const TILE_W = 92, TILE_UP = 64, TILE_DOWN = 32;
function drawTileCached(g                          , i        , terrain        , bx        , by        , h        , time        )       {
  const res = view.scale; const bucket = Math.floor(time + (i % 7) * 0.14);
  const key = terrain + '|' + STYLE + '|' + res.toFixed(3) + '|' + h + '|' + bucket;
  let t = tileCache.get(i);
  const x0 = bx - TILE_W / 2, y0 = by - h - TILE_UP, hh = h + TILE_UP + TILE_DOWN + 30;
  if (!t || t.key !== key) {
    const c = t?.c ?? document.createElement('canvas');
    const w = Math.ceil(TILE_W * res), hp = Math.ceil(hh * res);
    if (c.width !== w || c.height !== hp) { c.width = w; c.height = hp; }
    const o = c.getContext('2d') ; o.setTransform(1, 0, 0, 1, 0, 0); o.clearRect(0, 0, w, hp);
    o.setTransform(res, 0, 0, res, -x0 * res, -y0 * res); o.imageSmoothingEnabled = false;
    const rgb = hex2rgb(PAL.top[terrain] ?? PAL.top.PLAIN);
    prism(o, bx, by + 30, SIZE - 1, h + 30, rgb);
    drawTileSides(o, terrain, STYLE, bx, by - h, h + 30, i);
    drawTileTop(o, terrain, STYLE, bx, by - h, i, time);
    t = { key, c }; tileCache.set(i, t);
  }
  g.drawImage(t.c, x0, y0, TILE_W, hh);
}
const STANCE_BADGE                         = { HOLD: '守', RECALL: '营' };
let numerals = new Map                ();
export function draw(g                          , v              , m       )       {
  lastCells = v.cells;
  numerals = unitNumerals(v.units.filter(u => u.exposure === 2 && u.unitType));
  const time = m.time ?? 0;
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, g.canvas.width, g.canvas.height); // transparent: the CSS backdrop shows through
  computeView(g.canvas); const [sx, sy] = m.shake ?? [0, 0]; g.setTransform(view.scale, 0, 0, view.scale, view.ox + sx * view.scale, view.oy + sy * view.scale);
  g.imageSmoothingEnabled = false;
  drawBackdropProps(g, STYLE, 20, 112, W * 11 + 50, time);
  // Plinth under the diorama.
  g.fillStyle = 'rgba(0,0,0,0.28)'; g.fillRect(30, 132 + 8 * H - 4 + 52, W * 11 + 40, 14);
  g.fillStyle = PAL.slab; g.fillRect(24, 132 + 8 * H - 4 + 30, W * 11 + 40, 22);
  const order = [...Array(NCELL).keys()].sort((a, b) => base(a)[1] - base(b)[1] || base(a)[0] - base(b)[0]);
  // Units are drawn interleaved with tiles by screen y so walls in front still hide them.
  const items                                                          = [];
  for (const u of v.units) { if (m.hide?.has(u.unitId)) continue; const ps = m.pose?.get(u.unitId); const [x, y] = ps ? [ps.x, ps.y] : center(u.cell); items.push({ u, x, y, pose: ps }); }
  items.sort((a, b) => a.y - b.y || a.x - b.x);
  // Same-cell clash (two units in one cell, or replay poses closer than 6 px): spread them left/right.
  // Team A always stands on the left so animations can tell which way to lunge.
  const slots = new Map                (); const pairs                     = [];
  for (let a = 0; a < items.length; a++) for (let b = a + 1; b < items.length; b++) {
    const p = items[a], q = items[b];
    if (slots.has(p.u.unitId) || slots.has(q.u.unitId)) continue;
    const same = !p.pose && !q.pose ? p.u.cell === q.u.cell : Math.hypot(p.x - q.x, p.y - q.y) < 6;
    if (!same) continue;
    const left = p.u.team === q.u.team ? p : p.u.team === 'A' ? p : q; const right = left === p ? q : p;
    slots.set(left.u.unitId, -1); slots.set(right.u.unitId, 1); pairs.push([(p.x + q.x) / 2, (p.y + q.y) / 2]);
  }
  for (const it of items) { const s = slots.get(it.u.unitId); if (s) it.x += s * CLASH_DX; if (it.pose?.dx) it.x += it.pose.dx; }
  let k = 0;
  const drawn                                                          = [];
  // A unit is drawn only after its own tile: otherwise a raised tile (high ground) later in the same
  // row paints its top face over the unit's legs (user 2026-12-03: 高台上的单位下半身被盖住).
  const tileDone = new Set        ();
  const ready = (it                                 ) => it.pose !== undefined || tileDone.has(it.u.cell);
  for (const i of order) {
    const c = v.cells[i]; const [bx, by] = base(i);
    const h = elev(v.cells, i);
    const [tx, ty] = [bx, by - h];
    while (k < items.length && items[k].y < ty - 2 && ready(items[k])) { drawUnit(g, v, items[k].u, m, items[k].x, items[k].y, items[k].pose, time, slots.get(items[k].u.unitId) ?? 0); drawn.push(items[k]); k++; }
    const rgb                           = c.collapsed ? [22, 24, 32] : hex2rgb(PAL.top[c.terrain] ?? PAL.top.PLAIN);
    if (!c.collapsed && holes.has(i)) { const top = verts(bx, by + 14, SIZE - 1); poly(g, top); g.fillStyle = '#0d0f15'; g.fill(); continue; }
    if (c.collapsed) { const top = verts(bx, by + 14, SIZE - 1); poly(g, top); g.fillStyle = '#0d0f15'; g.fill(); }
    else if (typeof document !== 'undefined') drawTileCached(g, i, c.terrain, bx, by, h, time);
    else { prism(g, bx, by + 30, SIZE - 1, h + 30, rgb); drawTileSides(g, c.terrain, STYLE, tx, ty, h + 30, i); drawTileTop(g, c.terrain, STYLE, tx, ty, i, time); }
    const overlay = (fill        ) => { poly(g, verts(tx, ty, SIZE - 2)); g.fillStyle = fill; g.fill(); };
    if (!c.collapsed && c.terrain !== 'WALL' && v.touchdown) {
      const r = rowOf(i);
      if (r === v.endRowTheirs) drawEndZone(g, v.viewer === 'A' ? 'B' : 'A', tx, ty, time, false);
      else if (r === v.endRowMine) drawEndZone(g, v.viewer, tx, ty, time, true);
    }
    if (!c.seen && !c.collapsed && c.terrain !== 'WALL') overlay('rgba(18,22,34,0.40)');
    if (c.warned && !c.collapsed) overlay('rgba(255,90,60,' + (0.3 + 0.1 * Math.sin(time * 4)) + ')');
    if (c.isCapturePoint) { poly(g, verts(tx, ty, SIZE * 0.74)); g.strokeStyle = c.capturedBy ? shade(TEAM[c.capturedBy], 1) : '#f0b35a'; g.lineWidth = 3; g.stroke(); }
    if ((c                        ).myMine && !c.collapsed) drawMine(g, tx + 11, ty + 3, time);
    if (c.myDecoy) { g.fillStyle = 'rgba(61,123,217,0.4)'; g.beginPath(); g.ellipse(tx, ty, 12, 7, 0, 0, Math.PI * 2); g.fill(); }
    if (m.moves?.includes(i)) { poly(g, verts(tx, ty, SIZE - 7)); g.strokeStyle = '#ffe27a'; g.lineWidth = 3; g.stroke(); }
    if (m.targets?.includes(i)) { poly(g, verts(tx, ty, SIZE - 7)); g.strokeStyle = '#ff5a3c'; g.lineWidth = 3; g.stroke(); }
      tileDone.add(i);
  }
  while (k < items.length) { drawUnit(g, v, items[k].u, m, items[k].x, items[k].y, items[k].pose, time, slots.get(items[k].u.unitId) ?? 0); drawn.push(items[k]); k++; }
  // Bug fix (user 2026-12-02): tall props on the row nearer the camera (walls, columns, spires, the
  // high-ground plinth and its flag) are drawn after the units behind them and used to hide them
  // completely. Any unit covered that way is re-drawn on top as a translucent ghost so it stays readable.
  const PROP_UP                         = { WALL: 56 };
  for (const it of drawn) {
    const occluded = order.some(i => {
      const up = PROP_UP[v.cells[i].terrain]; if (up === undefined || v.cells[i].collapsed) return false;
      const [bx, by] = base(i); const ty2 = by - elev(v.cells, i);
      if (ty2 <= it.y + 2) return false;                  // not in front of the unit
      if (Math.abs(bx - it.x) > SIZE * 0.95) return false; // not horizontally overlapping
      return ty2 - up < it.y;                              // the prop reaches above the unit's feet
    });
    if (occluded) drawUnit(g, v, it.u, m, it.x, it.y, { ...(it.pose ?? { x: it.x, y: it.y }), alpha: (it.pose?.alpha ?? 1) * 0.5, ghost: true }, time, slots.get(it.u.unitId) ?? 0);
  }
  for (const [px2, py2] of pairs) drawSwords(g, px2, py2 - 62, time);
  for (const f of m.fx ?? []) drawFx(g, f);
}
const CLASH_DX = 15;
/** side: 0 = alone in the cell; -1 / 1 = left / right half of a same-cell clash (smaller, labels kept apart). */
function drawUnit(g                          , v              , u             , m       , tx        , ty        , pose                  , time        , side = 0)       {
  const team = u.team; const rgb = TEAM[team];
  const alpha = pose?.alpha ?? 1; const lift = pose?.lift ?? 0;
  const idle = Math.floor(time * 3 + (u.unitId % 5) * 0.7) % 4;
  const frame = pose?.frame ?? (idle === 3 ? 1 : idle === 2 ? 2 : idle);
  const sc = side ? 0.82 : 1; const px = PX * sc;
  g.save(); g.globalAlpha = alpha;
  // Ground shadow + team ring (shadow shrinks while airborne). The ghost overlay skips the shadow.
  const sh = Math.max(0.4, 1 - lift / 80);
  if (!pose?.ghost) { g.fillStyle = 'rgba(0,0,0,0.32)'; g.beginPath(); g.ellipse(tx + 2, ty + 2, 17 * sh * sc, 8 * sh * sc, 0, 0, Math.PI * 2); g.fill(); }
  if (side && !pose?.ghost) { g.fillStyle = shade(rgb, 1).replace('rgb', 'rgba').replace(')', ',0.38)'); g.beginPath(); g.ellipse(tx, ty, 14, 7, 0, 0, Math.PI * 2); g.fill(); }
  g.strokeStyle = shade(rgb, 1.05); g.lineWidth = side ? 3 : 2.5; g.beginPath(); g.ellipse(tx, ty, 16 * sc, 8 * sc, 0, 0, Math.PI * 2); g.stroke();
  if (m.selected === u.unitId) { g.strokeStyle = '#ffe27a'; g.lineWidth = 3; g.beginPath(); g.ellipse(tx, ty, 21 * sc, 11 * sc, 0, 0, Math.PI * 2); g.stroke(); }
  const fy = ty - lift + 3;
  if (u.exposure < 2 || !u.unitType) {
    // Seen but not identified (disguised, decoy, or remembered): a pixel 'last seen' signpost, never fog.
    drawUnknown(g, tx, fy, { team, px, frame, alpha });
    g.restore(); return;
  }
  // In a clash both fighters face each other.
  const facing = pose?.facing ?? (side ? (side < 0 ? 1 : -1) : team === 'A' ? 1 : -1);
  drawPerson(g, lookOf(u), tx, fy, { team, px, frame, flip: facing < 0, alpha, flash: pose?.flash, unitType: u.unitType });
  // Pixel HP pips under the feet. In a clash the right unit's strip sits one row lower so they never overlap.
  const hp = pose?.hpShown ?? u.hp ?? 0, max = u.hpMax ?? hp;
  const pw = side ? 3 : 4, gap = 1, total = max * (pw + gap) - gap; const x0 = Math.round(tx - total / 2); const hy = ty + 9 + (side > 0 ? 8 : 0);
  g.fillStyle = 'rgba(10,12,18,0.85)'; g.fillRect(x0 - 2, hy, total + 4, 7);
  for (let i = 0; i < max; i++) { g.fillStyle = i < hp ? (hp * 3 <= max ? '#ff5a3c' : team === v.viewer ? '#7fd36b' : '#ffb347') : '#3a3f4c'; g.fillRect(x0 + i * (pw + gap), hy + 2, pw, 3); }
  const top = fy - 46 * sc;
  // Status badges: in a clash each unit keeps its badges on its own outer side.
  const fx2 = side ? tx + side * 14 : tx + 16, sx2 = side ? tx + side * 14 : tx - 22, sy2 = side ? top + 22 : top + 6;
  if (team === v.viewer && (u.fortifyStacks ?? 0) > 0) badge(g, fx2, top + 6, '盾' + u.fortifyStacks, '#f0b35a', '#2a1c05');
  const st = u.stance && STANCE_BADGE[u.stance]; if (team === v.viewer && st) badge(g, sx2, sy2, st, '#f2c230', '#111');
  // Roman ordinal so two units of the same class can be told apart at a glance.
  const num = numerals.get(u.unitId);
  if (num) { g.font = 'bold 12px "Palatino Linotype","Book Antiqua",serif'; const w = g.measureText(num).width + 7;
    const nx = side < 0 ? tx - 13 - w : tx + 13;
    g.fillStyle = 'rgba(16,14,11,.82)'; g.fillRect(nx, ty - 2, w, 15);
    g.fillStyle = team === v.viewer ? '#e6c977' : '#f0b9a6'; g.fillText(num, nx + 3, ty + 10); }
  // Top labels: in a clash the left one is raised so the two never cover each other (the swords sit between).
  const ly = side < 0 ? top - 24 : top - 8;
  if (u.tdTurn !== undefined) badge(g, tx + side * 8, ly, '达阵!', team === v.viewer ? '#f2c230' : '#ff5a3c', '#111');
  if (u.flag) { // 揭旗: a small banner on a pole behind the carrier
    const wv = Math.sin(time * 4 + u.unitId) * 2; const bx = side > 0 ? tx + 12 : tx - 14, by = fy - 50 * sc;
    g.fillStyle = '#2a2420'; g.fillRect(bx, by, 2, 40 * sc);
    g.fillStyle = team === 'A' ? '#3d7bd9' : '#d9533d'; g.beginPath(); g.moveTo(bx + 2, by); g.lineTo(bx + 18, by + 5 + wv); g.lineTo(bx + 2, by + 11); g.closePath(); g.fill();
    g.fillStyle = '#f2c230'; g.fillRect(bx + 5, by + 4, 3, 3);
  }
  const ord = m.ordered?.get(u.unitId); if (ord && !(st && ord === (u.stance === 'HOLD' ? '固守' : '回营'))) badge(g, tx + side * 8, u.tdTurn !== undefined ? ly - 16 : ly, ord, '#ffe27a', '#111');
  g.restore();
}
/** Crossed swords over a same-cell clash ('缠斗'). Gently pulses. */
function drawSwords(g                          , x        , y        , time        )       {
  const p = 1 + Math.sin(time * 5) * 0.06;
  g.save(); g.translate(x, y); g.scale(p, p);
  g.fillStyle = 'rgba(16,14,11,.78)'; g.beginPath(); g.arc(0, 0, 11, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#ff8a3c'; g.lineWidth = 1.5; g.stroke();
  for (const s of [-1, 1]) {
    g.save(); g.rotate(s * Math.PI / 4);
    g.fillStyle = '#e8ecf2'; g.fillRect(-1.2, -8, 2.4, 11);           // blade
    g.fillStyle = '#c2a04a'; g.fillRect(-3.5, 3, 7, 1.8);              // guard
    g.fillStyle = '#6a4a2a'; g.fillRect(-1, 4.8, 2, 3);                // grip
    g.restore();
  }
  g.restore();
}
/** Half-buried own mine: a dull disc with a small warning triangle. Kept low-key on purpose. */
function drawMine(g                          , x        , y        , time        )       {
  g.save();
  g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.ellipse(x, y + 1, 7, 3.2, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#4a4c44'; g.beginPath(); g.ellipse(x, y, 6, 2.8, 0, Math.PI, 0); g.fill();
  g.fillStyle = '#6a6c62'; g.fillRect(x - 1.5, y - 3.5, 3, 1.5);
  const on = Math.sin(time * 2) > 0.6; g.fillStyle = on ? '#ff5a3c' : '#8a3a2a'; g.fillRect(x - 0.7, y - 4.6, 1.4, 1.2);
  // warning triangle on a stick
  const tx = x + 9, ty = y - 8;
  g.fillStyle = '#5a4a32'; g.fillRect(tx - 0.6, ty, 1.2, 8);
  g.fillStyle = '#e0b43a'; g.beginPath(); g.moveTo(tx, ty - 5); g.lineTo(tx + 4, ty + 1.5); g.lineTo(tx - 4, ty + 1.5); g.closePath(); g.fill();
  g.strokeStyle = '#2a2014'; g.lineWidth = 0.8; g.stroke(); g.fillStyle = '#2a2014'; g.fillRect(tx - 0.5, ty - 2.5, 1, 2.4);
  g.restore();
}
function badge(g                          , x        , y        , text        , bg        , fg        )       {
  g.font = 'bold 11px "Microsoft YaHei",sans-serif'; const w = g.measureText(text).width + 8;
  g.fillStyle = '#111'; g.fillRect(Math.round(x - w / 2) - 1, y - 9, w + 2, 15);
  g.fillStyle = bg; g.fillRect(Math.round(x - w / 2), y - 8, w, 13);
  g.fillStyle = fg; g.fillText(text, Math.round(x - w / 2) + 4, y + 2);
}
function drawFx(g                          , f    )       {
  const t = Math.max(0, Math.min(1, f.t)); const [x, y] = f.to ?? [0, 0];
  g.save();
  if (f.kind === 'shot' && f.from) {
    const [ax, ay] = f.from; const px = ax + (x - ax) * t, py = ay - 22 + (y - ay) * t - Math.sin(Math.PI * t) * 26;
    g.fillStyle = '#fff3b0'; g.fillRect(px - 3, py - 3, 6, 6); g.fillStyle = 'rgba(255,220,120,0.5)';
    for (let k = 1; k <= 4; k++) { const q = Math.max(0, t - k * 0.05); g.fillRect(ax + (x - ax) * q - 2, ay - 22 + (y - ay) * q - Math.sin(Math.PI * q) * 26 - 2, 4, 4); }
  } else if (f.kind === 'hit' || f.kind === 'melee') {
    const r = 6 + t * 22; g.strokeStyle = 'rgba(255,240,200,' + (1 - t) + ')'; g.lineWidth = 3;
    for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + (f.kind === 'melee' ? 0.4 : 0); g.beginPath(); g.moveTo(x + Math.cos(a) * r * 0.4, y - 22 + Math.sin(a) * r * 0.4); g.lineTo(x + Math.cos(a) * r, y - 22 + Math.sin(a) * r); g.stroke(); }
  } else if (f.kind === 'boom') {
    const r = 8 + t * 30; g.fillStyle = f.color ? f.color : 'rgba(255,150,60,' + (1 - t) + ')'; g.globalAlpha = 1 - t;
    for (let k = 0; k < 10; k++) { const a = k * 0.63; const d = r * (0.5 + (k % 3) * 0.25); g.fillRect(x + Math.cos(a) * d - 4, y - 18 + Math.sin(a) * d * 0.7 - 4, 8, 8); }
  } else if (f.kind === 'heal') {
    g.fillStyle = 'rgba(125,255,154,' + (1 - t) + ')'; for (let k = 0; k < 5; k++) { const yy = y - 10 - t * 40 - k * 7; const xx = x - 14 + k * 7; g.fillRect(xx - 1, yy - 4, 3, 9); g.fillRect(xx - 4, yy - 1, 9, 3); }
  } else if (f.kind === 'text') {
    const pop = t < 0.12 ? 0.6 + t / 0.12 * 0.8 : t < 0.25 ? 1.4 - (t - 0.12) / 0.13 * 0.4 : 1;
    g.font = 'bold ' + Math.round(20 * pop) + 'px "Microsoft YaHei",sans-serif'; g.globalAlpha = 1 - t * t; g.lineWidth = 4; g.strokeStyle = '#111';
    g.strokeText(f.text ?? '', x + 10, y - 50 - t * 26); g.fillStyle = f.color ?? '#fff'; g.fillText(f.text ?? '', x + 10, y - 50 - t * 26);
  } else if (f.kind === 'reveal') {
    g.strokeStyle = 'rgba(242,194,48,' + (1 - t) + ')'; g.lineWidth = 3; g.beginPath(); g.ellipse(x, y, 10 + t * 40, (10 + t * 40) * SQ, 0, 0, Math.PI * 2); g.stroke();
    g.font = 'bold 20px sans-serif'; g.fillStyle = 'rgba(242,194,48,' + (1 - t) + ')'; g.fillText('!', x - 4, y - 52);
  } else if (f.kind === 'tracer' && f.from) { // fast bullet: bright head + fading streak
    const [ax, ay] = f.from; const hx = ax + (x - ax) * t, hy = ay - 24 + (y - ay) * t; const tx2 = ax + (x - ax) * Math.max(0, t - 0.25), ty2 = ay - 24 + (y - ay) * Math.max(0, t - 0.25);
    const gr = g.createLinearGradient(tx2, ty2, hx, hy); gr.addColorStop(0, 'rgba(255,220,120,0)'); gr.addColorStop(1, f.color ?? '#fff3b0');
    g.strokeStyle = gr; g.lineWidth = 3; g.beginPath(); g.moveTo(tx2, ty2); g.lineTo(hx, hy); g.stroke(); g.fillStyle = '#ffffff'; g.fillRect(hx - 2, hy - 2, 4, 4);
  } else if (f.kind === 'beam' && f.from) { // sniper: a thin line that flashes then fades
    const [ax, ay] = f.from; g.globalAlpha = 1 - t; g.strokeStyle = f.color ?? '#e8f4ff'; g.lineWidth = 1 + (1 - t) * 3;
    g.beginPath(); g.moveTo(ax + 12, ay - 26); g.lineTo(x, y - 22); g.stroke(); g.lineWidth = 1; g.strokeStyle = '#ffffff'; g.stroke();
  } else if (f.kind === 'arc' && f.from) { // lobbed charge / grenade with spin
    const [ax, ay] = f.from; const px2 = ax + (x - ax) * t, py2 = ay - 26 + (y - ay) * t - Math.sin(Math.PI * t) * 70;
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.ellipse(ax + (x - ax) * t, ay + (y - ay) * t, 6, 3, 0, 0, Math.PI * 2); g.fill();
    g.translate(px2, py2); g.rotate(t * 12); g.fillStyle = '#2a2a2a'; g.fillRect(-5, -5, 10, 10); g.fillStyle = '#ff7a2a'; g.fillRect(3, -7, 3, 3);
  } else if (f.kind === 'slash') { // melee: two crossing arcs
    g.strokeStyle = 'rgba(255,255,255,' + (1 - t) + ')'; g.lineWidth = 4;
    for (const s of [1, -1]) { g.beginPath(); g.arc(x, y - 24, 16 + t * 8, (s > 0 ? -2.4 : -0.7) + t * s, (s > 0 ? -0.9 : 0.8) + t * s); g.stroke(); }
  } else if (f.kind === 'muzzle') { // muzzle flash star
    g.globalAlpha = 1 - t; g.fillStyle = '#ffe27a'; g.translate(x, y - 24); g.rotate(t * 2);
    for (let k = 0; k < 4; k++) { g.rotate(Math.PI / 4); g.fillRect(-2, -10 - (1 - t) * 4, 4, 20 + (1 - t) * 8); }
    g.fillStyle = '#fff'; g.fillRect(-4, -4, 8, 8);
  } else if (f.kind === 'smoke') { // death smoke puffs rising
    for (let k = 0; k < 6; k++) { const a = k * 1.05; const r = 6 + t * 18; g.globalAlpha = (1 - t) * 0.6; g.fillStyle = k % 2 ? '#8a8a90' : '#b8b8be'; g.beginPath(); g.arc(x + Math.cos(a) * r, y - 20 - t * 30 + Math.sin(a) * r * 0.5, 6 + t * 8, 0, Math.PI * 2); g.fill(); }
  } else if (f.kind === 'ring') { // shockwave
    g.strokeStyle = f.color ?? 'rgba(255,200,120,1)'; g.globalAlpha = 1 - t; g.lineWidth = 4 * (1 - t) + 1;
    g.beginPath(); g.ellipse(x, y, 10 + t * 44, (10 + t * 44) * SQ, 0, 0, Math.PI * 2); g.stroke();
  } else if (f.kind === 'badge') { // labelled pop-up chip, e.g. 围剿 +2 / 侧击
    const k = t < 0.15 ? t / 0.15 : 1; g.globalAlpha = t > 0.8 ? (1 - t) / 0.2 : 1;
    g.font = 'bold ' + Math.round(13 * k + 1) + 'px "Microsoft YaHei",sans-serif'; const txt = f.text ?? ''; const w = g.measureText(txt).width + 12;
    const by2 = y - 78 - t * 14; g.fillStyle = '#111'; g.fillRect(x - w / 2 - 2, by2 - 13, w + 4, 22); g.fillStyle = f.color ?? '#ff8a3c'; g.fillRect(x - w / 2, by2 - 11, w, 18);
    g.fillStyle = '#111'; g.fillText(txt, x - w / 2 + 6, by2 + 3);
  } else if (f.kind === 'dust') { // puffs kicked up where a unit sets its feet down
    g.globalAlpha = (1 - t) * 0.55;
    for (let k = 0; k < 5; k++) { const a = Math.PI + k * 0.5; const d = 4 + t * 16; g.fillStyle = k % 2 ? '#cbbfa6' : '#e2d8c4';
      g.beginPath(); g.ellipse(x + Math.cos(a) * d, y + 2 - t * 5 + Math.sin(a) * d * 0.3, 4 + t * 5, 2 + t * 2.5, 0, 0, Math.PI * 2); g.fill(); }
  } else if (f.kind === 'chips') { // stone chips / sparks flying off the point of impact
    g.globalAlpha = 1 - t;
    for (let k = 0; k < 7; k++) { const a = -2.5 + k * 0.42; const d = t * (26 + (k % 3) * 9);
      g.fillStyle = k % 3 === 0 ? '#fff3b0' : k % 3 === 1 ? '#d8cdb6' : '#b7a98c';
      g.fillRect(x + Math.cos(a) * d - 1.5, y - 24 + Math.sin(a) * d * 0.7 + t * t * 16 - 1.5, 3, 3); }
  } else if (f.kind === 'casing') { // a spent casing tumbling out of the weapon
    const k = Math.min(1, t * 1.3); g.globalAlpha = 1 - k * k;
    g.save(); g.translate(x + 10 + k * 16, y - 20 + k * 26 - Math.sin(Math.PI * k) * 12); g.rotate(k * 7);
    g.fillStyle = '#c2a04a'; g.fillRect(-2.5, -1.5, 5, 3); g.restore();
  } else if (f.kind === 'laurel') { // classical kill flourish: two laurel sprigs opening outward
    const k = t < 0.35 ? t / 0.35 : 1; g.globalAlpha = (1 - t) * 0.9; g.strokeStyle = f.color ?? '#7f9a5f'; g.lineWidth = 2.5;
    for (const s of [-1, 1]) {
      g.beginPath(); g.arc(x, y - 22, 18 + k * 12, s > 0 ? -0.1 : Math.PI + 0.1, s > 0 ? 1.5 : Math.PI + 1.5, s < 0); g.stroke();
      for (let n = 1; n <= 4; n++) { const a = (s > 0 ? 0.2 : Math.PI + 0.2) + n * 0.3 * (s > 0 ? 1 : 1); const r2 = 18 + k * 12;
        g.beginPath(); g.ellipse(x + Math.cos(a) * r2 * s, y - 22 + Math.sin(a) * r2 * 0.75, 4, 2, a, 0, Math.PI * 2); g.fillStyle = f.color ?? '#7f9a5f'; g.fill(); } }
  } else if (f.kind === 'shield') { // fortify / blocked hit: a bronze aspis flashes
    const k = t < 0.3 ? t / 0.3 : 1; g.globalAlpha = (1 - t) * 0.85;
    g.strokeStyle = '#c2a04a'; g.lineWidth = 3 * k;
    g.beginPath(); g.ellipse(x, y - 22, 16 * k, 20 * k, 0, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = 'rgba(255,246,216,.8)'; g.lineWidth = 1.4; g.beginPath(); g.ellipse(x, y - 22, 10 * k, 13 * k, 0, 0, Math.PI * 2); g.stroke();
  } else if (f.kind === 'crack' && f.cell !== undefined) { // collapse warning: glowing cracks across the tile top
    const [bx, by] = base(f.cell); const cy = by - elev(lastCells, f.cell); const k = Math.min(1, t * 1.6);
    poly(g, verts(bx, cy, SIZE - 2)); g.fillStyle = 'rgba(255,70,40,' + (0.18 + 0.32 * k) + ')'; g.fill();
    g.strokeStyle = 'rgba(255,' + Math.round(150 - 90 * k) + ',60,' + (0.5 + 0.5 * k) + ')'; g.lineWidth = 1.5 + k;
    const seed = f.cell * 7;
    for (let n = 0; n < 4; n++) { // jagged cracks growing out from the centre
      const a0 = (seed + n * 1.7) % 6.28; g.beginPath(); g.moveTo(bx, cy);
      const len = SIZE * 0.85 * k; for (let j = 1; j <= 3; j++) { const a = a0 + ((j * 13 + n * 5 + seed) % 7 - 3) * 0.12; g.lineTo(bx + Math.cos(a) * len * j / 3, cy + Math.sin(a) * len * j / 3 * SQ); }
      g.stroke(); }
  } else if (f.kind === 'chunk' && f.cell !== undefined) { // the tile drops away and fades
    const [bx, by] = base(f.cell); const h = elev(lastCells, f.cell); const drop = t * t * 90;
    const rgb = hex2rgb(PAL.top[lastCells?.[f.cell]?.terrain ?? 'PLAIN'] ?? PAL.top.PLAIN);
    poly(g, verts(bx, by + 14, SIZE - 1)); g.fillStyle = '#0d0f15'; g.fill(); // the hole it leaves
    g.globalAlpha = Math.max(0, 1 - t * 1.1); g.translate(bx, by + drop); g.rotate((f.cell % 2 ? 1 : -1) * t * 0.25); g.scale(1 - t * 0.3, 1 - t * 0.3);
    prism(g, 0, 12, SIZE - 1, h + 12, shade(rgb, 1 - t * 0.5).match(/\d+/g) .map(Number)                            );
    g.strokeStyle = 'rgba(255,90,50,' + (1 - t) + ')'; g.lineWidth = 2; poly(g, verts(0, -h, SIZE - 1)); g.stroke();
  } else if (f.kind === 'debris') { // stones tumbling down plus a dust plume
    for (let k = 0; k < 9; k++) { const a = -2.8 + k * 0.32; const d = 8 + t * (22 + (k % 3) * 8);
      g.globalAlpha = 1 - t; g.fillStyle = k % 3 === 0 ? '#6a6052' : k % 3 === 1 ? '#8a7f6c' : '#a89c84'; const sz = 2 + (k % 3);
      g.fillRect(x + Math.cos(a) * d - sz / 2, y - 6 + Math.sin(a) * d * 0.6 + t * t * 50, sz, sz); }
    g.globalAlpha = (1 - t) * 0.5;
    for (let k = 0; k < 4; k++) { g.fillStyle = k % 2 ? '#9c927e' : '#c4b99f'; g.beginPath(); g.ellipse(x - 18 + k * 12, y - t * 26 - (k % 2) * 6, 8 + t * 10, 5 + t * 6, 0, 0, Math.PI * 2); g.fill(); }
  } else if (f.kind === 'spark') { // bright sparks bursting out (clash, mine clearing)
    g.globalAlpha = 1 - t; const c = f.color ?? '#ffe27a';
    for (let k = 0; k < 10; k++) { const a = k * 0.628 + 0.3; const d = 4 + t * (18 + (k % 3) * 6);
      g.strokeStyle = k % 2 ? c : '#ffffff'; g.lineWidth = 2; g.beginPath();
      g.moveTo(x + Math.cos(a) * d, y - 24 + Math.sin(a) * d * 0.8 + t * t * 10); g.lineTo(x + Math.cos(a) * (d + 5), y - 24 + Math.sin(a) * (d + 5) * 0.8 + t * t * 10); g.stroke(); }
  } else if (f.kind === 'swords') { // crossed swords popping in over a clash
    const k = t < 0.25 ? t / 0.25 * 1.3 : t < 0.4 ? 1.3 - (t - 0.25) / 0.15 * 0.3 : 1; g.globalAlpha = t > 0.85 ? (1 - t) / 0.15 : 1;
    g.translate(x, y - 64); g.scale(k * 1.4, k * 1.4); drawSwords(g, 0, 0, 0);
  } else if (f.kind === 'puff') { // dark smoke cloud (infiltration); f.text 'in' = gathers then clears around the arrival
    const grow = f.text === 'in' ? 1 - t : t; g.globalAlpha = (f.text === 'in' ? t < 0.3 ? t / 0.3 : 1 - (t - 0.3) / 0.7 : 1 - t) * 0.8;
    for (let k = 0; k < 7; k++) { const a = k * 0.9; const r = 6 + grow * 16; g.fillStyle = k % 2 ? '#3a3846' : '#5a5868';
      g.beginPath(); g.arc(x + Math.cos(a) * r, y - 16 - grow * 12 + Math.sin(a) * r * 0.5, 8 + grow * 6, 0, Math.PI * 2); g.fill(); }
  } else if (f.kind === 'shell' && f.from) { // mortar round: high parabola with a smoke trail
    const [ax, ay] = f.from; const pt = (q        )                   => [ax + (x - ax) * q, ay - 30 + (y - 20 - ay + 30) * q - Math.sin(Math.PI * q) * 140];
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.ellipse(ax + (x - ax) * t, ay + (y - ay) * t, 5, 2.5, 0, 0, Math.PI * 2); g.fill();
    for (let k = 1; k <= 6; k++) { const q = Math.max(0, t - k * 0.04); const [px3, py3] = pt(q); g.globalAlpha = 0.5 * (1 - k / 7); g.fillStyle = '#c8c4b8'; g.beginPath(); g.arc(px3, py3, 2 + k * 0.6, 0, Math.PI * 2); g.fill(); }
    g.globalAlpha = 1; const [px2, py2] = pt(t); const [nx, ny] = pt(Math.min(1, t + 0.02));
    g.translate(px2, py2); g.rotate(Math.atan2(ny - py2, nx - px2)); g.fillStyle = '#3a3e30'; g.fillRect(-5, -2.5, 10, 5); g.fillStyle = '#7a7e62'; g.fillRect(-7, -1.5, 3, 3);
  } else if (f.kind === 'cut') { // 渗透兵 knife: one fast diagonal streak
    const s = f.color === 'L' ? -1 : 1; g.globalAlpha = 1 - t; g.strokeStyle = '#ffffff'; g.lineWidth = 3 * (1 - t) + 1;
    const k = Math.min(1, t * 3); g.beginPath(); g.moveTo(x - 16 * s, y - 40); g.lineTo(x - 16 * s + 32 * s * k, y - 40 + 30 * k); g.stroke();
    g.strokeStyle = 'rgba(200,220,255,.6)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x - 12 * s, y - 42); g.lineTo(x - 12 * s + 28 * s * k, y - 42 + 26 * k); g.stroke();
  } else if (f.kind === 'glow') { // ground flash (mine trigger)
    g.globalAlpha = 1 - t; const gr = g.createRadialGradient(x, y, 2, x, y, 40); gr.addColorStop(0, f.color ?? '#ffd27a'); gr.addColorStop(1, 'rgba(255,120,40,0)');
    g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, 44, 44 * SQ, 0, 0, Math.PI * 2); g.fill();
  } else if (f.kind === 'touchdown') {
    const c = f.color ?? '#f2c230'; g.globalAlpha = 1 - t * 0.6;
    for (let k = 0; k < 14; k++) { const a = k / 14 * Math.PI * 2 + t * 3; const d = 18 + t * 46; g.fillStyle = k % 2 ? c : '#ffffff'; g.fillRect(x + Math.cos(a) * d - 3, y - 30 + Math.sin(a) * d * 0.6 - 3, 6, 6); }
    g.font = 'bold 22px "Microsoft YaHei",sans-serif'; g.lineWidth = 4; g.strokeStyle = '#111'; g.strokeText('达阵！', x - 30, y - 70); g.fillStyle = c; g.fillText('达阵！', x - 30, y - 70);
  }
  g.restore();
}
