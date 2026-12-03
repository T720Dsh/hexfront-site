// Tutorial illustrations (user 2026-12-02): every rule in the rules page gets a small picture drawn with
// the real board renderer, so what the player reads is what they will see in a match.
// Deterministic and side-effect free until renderTutorialArt() is called.
import { draw, setStyle, setLooks, getLooks } from './draw.js';
import { CLASS_NAME } from '../campaign/roster.js';
                                                                       
                                       
                                                

const COLS = 11;
                                                                                                                                                                         
const cell = (col        , row        ) => row * COLS + col;

/** A small board: only the middle band is open, so the drawn scene fills the picture. */
function scene(opt                                                                                                                                   )               {
  const cells = Array.from({ length: COLS * 9 }, (_, i) => {
    const row = Math.floor(i / COLS), col = i % COLS;
    const open = row >= 2 && row <= 6 && col >= 2 && col <= 8;
    return {
      terrain: !open ? 'WALL' : opt.cover?.includes(i) ? 'COVER' : 'PLAIN',
      collapsed: false, isCapturePoint: false, capturedBy: null,
      warned: opt.collapseRow !== undefined && opt.collapseRow !== null && row === opt.collapseRow,
      myDecoy: false, seen: !opt.hidden?.includes(i),
    };
  });
  const units                = opt.units.map((s, i) => ({
    unitId: i, team: s.team, cell: cell(s.col, s.row), exposure: s.exposure ?? 2,
    unitType: s.exposure === 1 ? undefined : s.type,
    hp: s.hp ?? 5, hpMax: s.max ?? 6, fortifyStacks: 0, statusFlags: 0,
    stance: s.stance, flag: s.flag, tdTurn: s.td,
  }));
  return {
    viewer: 'A', turn: 4, phase: 'P7', result: null, cp: 4, enemyCp: 4,
    capTurnsMine: 0, capTurnsTheirs: 0, decoysLeft: 3,
    depthMine: 0, depthTheirs: 0, depthGoal: 0, depthPointsByCell: cells.map(() => 0),
    cells, units, events: [], nextCollapseRow: opt.collapseRow ?? null, objective: 'ANNIHILATE',
    touchdown: !!opt.endZone, tdHold: 1, endRowTheirs: 6, endRowMine: 2,
    enemyTotal: opt.units.filter(u => u.team === 'B').length, enemyAlive: opt.units.filter(u => u.team === 'B').length,
    mode: opt.mode ?? 'CLASSIC',
  }                ;
}

/** Each illustration: the scene, board marks, and short captions pinned to a tile. */
const ART                                                                                                                                              = {
  goal: {
    style: 'CLASSICAL',
    state: scene({ endZone: true, units: [
      { col: 4, row: 6, team: 'A', type: 'SKI', td: 4 },
      { col: 6, row: 5, team: 'B', type: 'RIF' },
      { col: 4, row: 2, team: 'B', type: 'JUG' }] }),
    marks: {},
    notes: [{ col: 4, row: 6, text: '已达阵', colour: '#f2c230' }, { col: 4, row: 2, text: '敌方会反冲', colour: '#f0b9a6' }],
  },
  deploy: {
    style: 'CLASSICAL',
    state: scene({ units: [
      { col: 3, row: 2, team: 'A', type: 'JUG' }, { col: 5, row: 2, team: 'A', type: 'RIF' }] }),
    marks: { moves: [cell(4, 2), cell(6, 2), cell(7, 2), cell(4, 3), cell(5, 3)] },
    notes: [{ col: 6, row: 2, text: '可放置', colour: '#ffe27a' }],
  },
  orders: {
    style: 'CHINESE',
    state: scene({ units: [
      { col: 3, row: 5, team: 'A', type: 'RIF', stance: 'ADVANCE' },
      { col: 5, row: 4, team: 'A', type: 'JUG', stance: 'HOLD' },
      { col: 7, row: 3, team: 'A', type: 'MED', stance: 'RECALL' }] }),
    marks: { ordered: new Map([[0, '前进'], [1, '固守'], [2, '回营']]) },
  },
  cp: {
    style: 'CHINESE',
    state: scene({ units: [
      { col: 4, row: 4, team: 'A', type: 'SNP' },
      { col: 7, row: 4, team: 'B', type: 'RIF' }] }),
    marks: { selected: 0, targets: [cell(7, 4)] },
    notes: [{ col: 7, row: 4, text: '集火 1 点', colour: '#ff8a6c' }],
  },
  encircle: {
    style: 'PERSIAN',
    state: scene({ units: [
      { col: 5, row: 4, team: 'B', type: 'JUG', hp: 3, max: 8 },
      { col: 4, row: 4, team: 'A', type: 'RIF' }, { col: 6, row: 4, team: 'A', type: 'RIF' },
      { col: 5, row: 5, team: 'A', type: 'SKI' }] }),
    marks: {},
    notes: [{ col: 5, row: 4, text: '被围剿 ×3', colour: '#ff5a3c' }],
  },
  vision: {
    style: 'PERSIAN',
    state: scene({
      hidden: [cell(7, 3), cell(8, 3), cell(7, 2)],
      units: [
        { col: 4, row: 4, team: 'A', type: 'SCT' },
        { col: 6, row: 4, team: 'B', type: 'SUP' },
        { col: 7, row: 3, team: 'B', type: 'SNP', exposure: 1 }] }),
    marks: {},
    notes: [{ col: 6, row: 4, text: '已识别', colour: '#7fd36b' }, { col: 7, row: 3, text: '只知大概位置', colour: '#9aa3b2' }],
  },
  panels: {
    style: 'BAROQUE',
    state: scene({ units: [
      { col: 4, row: 4, team: 'A', type: 'RIF' }, { col: 5, row: 5, team: 'A', type: 'RIF' },
      { col: 6, row: 3, team: 'B', type: 'JUG' }] }),
    marks: { selected: 0 },
    notes: [{ col: 4, row: 4, text: '同兵种编号 Ⅰ Ⅱ', colour: '#e6c977' }],
  },
  flag: {
    style: 'GOTHIC',
    state: scene({ mode: 'FLAG', units: [
      { col: 4, row: 3, team: 'A', type: 'MED', flag: true, stance: 'HOLD' },
      { col: 6, row: 5, team: 'B', type: 'SKI' },
      { col: 7, row: 4, team: 'B', type: 'RIF' }] }),
    marks: {},
    notes: [{ col: 4, row: 3, text: '我方帅旗', colour: '#f2c230' }, { col: 6, row: 5, text: '贴身才能认旗', colour: '#f0b9a6' }],
  },
  collapse: {
    style: 'MEGA',
    state: scene({ endZone: true, collapseRow: 6, units: [
      { col: 4, row: 5, team: 'A', type: 'RIF' },
      { col: 6, row: 6, team: 'B', type: 'SKI' }] }),
    marks: {},
    notes: [{ col: 6, row: 6, text: '下回合塌陷', colour: '#ff5a3c' }],
  },
  lethal: {
    style: 'MEGA',
    state: scene({ units: [
      { col: 4, row: 4, team: 'A', type: 'SNP' },
      { col: 6, row: 4, team: 'B', type: 'SKI', hp: 1, max: 4 }] }),
    marks: { selected: 0, targets: [cell(6, 4)] },
    notes: [{ col: 6, row: 4, text: '血量归零即阵亡，不再反击', colour: '#ff5a3c' }],
  },
};

/** Board geometry mirrors draw.ts so the notes land on the right tiles. */
const SIZE = 44, SQ = 0.62;
const HEXW = Math.sqrt(3) * SIZE, HEXH = SIZE * 1.5 * SQ;
function tilePoint(c        )                   {
  const col = c % COLS, row = Math.floor(c / COLS);
  return [52 + col * HEXW + ((row & 1) ? HEXW / 2 : 0), 130 + (8 - row) * HEXH];
}

const BOARD = { x: 150, y: 150, w: 620, h: 300 };
function paint(canvas                   , key        )       {
  const art = ART[key]; if (!art) return;
  const dpr = Math.min(2, globalThis.devicePixelRatio || 1);
  const w = canvas.clientWidth || 400, h = 176;
  canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
  const g = canvas.getContext('2d'); if (!g) return;
  setStyle(art.style);
  const scale = Math.min((w * dpr) / BOARD.w, (h * dpr) / BOARD.h);
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, canvas.width, canvas.height);
  g.save();
  g.translate((canvas.width - BOARD.w * scale) / 2 - BOARD.x * scale, (canvas.height - BOARD.h * scale) / 2 - BOARD.y * scale);
  g.scale(scale, scale);
  // draw() installs its own transform from the canvas size, so render into an offscreen board first.
  const off = document.createElement('canvas'); off.width = Math.round(BOARD.w * scale); off.height = Math.round(BOARD.h * scale);
  const og = off.getContext('2d') ;
  draw(og, art.state, { ...art.marks, time: 1.2 });
  g.restore();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.drawImage(off, 0, 0, canvas.width, canvas.height);
  // Captions: a leader line from the tile to a label, drawn in page pixels.
  if (art.notes) {
    const sx = canvas.width / BOARD.w * (BOARD.w / off.width) * (off.width / canvas.width);
    void sx;
    g.font = 'bold ' + Math.round(11 * dpr) + 'px "Microsoft YaHei",sans-serif';
    for (const n of art.notes) {
      const [bx, by] = tilePoint(cell(n.col, n.row));
      const px = (bx - BOARD.x) / BOARD.w * canvas.width;
      const py = (by - BOARD.y) / BOARD.h * canvas.height;
      const tw = g.measureText(n.text).width + 10 * dpr;
      let lx = Math.max(3 * dpr, Math.min(canvas.width - tw - 3 * dpr, px - tw / 2));
      const ly = Math.max(14 * dpr, py - 26 * dpr);
      g.strokeStyle = 'rgba(20,18,14,.75)'; g.lineWidth = 1.2 * dpr;
      g.beginPath(); g.moveTo(lx + tw / 2, ly + 8 * dpr); g.lineTo(px, py - 6 * dpr); g.stroke();
      g.fillStyle = 'rgba(20,18,14,.86)'; g.fillRect(lx, ly - 7 * dpr, tw, 17 * dpr);
      g.fillStyle = n.colour ?? '#f6efdd'; g.fillText(n.text, lx + 5 * dpr, ly + 5 * dpr);
    }
  }
}

let painted = false;
/** Fills every rules section that carries data-art. Safe to call repeatedly; only paints once. */
export function renderTutorialArt()       {
  if (painted || typeof document === 'undefined') return;
  const sections = document.querySelectorAll             ('.rules section[data-art]');
  if (!sections.length) return;
  // draw(), setStyle() and setLooks() are shared module state. Save the player's resolver and restore it,
  // otherwise opening the tutorial would reset which character represents each class on the battlefield.
  const playerLooks = getLooks();
  setLooks(() => undefined);
  try {
    for (const sec of sections) {
      const key = sec.dataset.art ; if (!ART[key]) continue;
      let canvas = sec.querySelector                   ('canvas.tut-art');
      if (!canvas) { canvas = document.createElement('canvas'); canvas.className = 'tut-art'; canvas.setAttribute('role', 'img');
        canvas.setAttribute('aria-label', sec.querySelector('h3')?.textContent + ' 示意图'); sec.append(canvas); }
      paint(canvas, key);
    }
    painted = true;
  } finally { setLooks(playerLooks); }
}
/** Class names are used by callers that build their own captions. */
export const artClassName = (t          )         => CLASS_NAME[t];
