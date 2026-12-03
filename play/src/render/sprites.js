// Pixel-art unit models for HEXFRONT. Side-effect free; deterministic (no Math.random / Date).
// Each sprite is a hand-authored 14x17 char grid (facing right, feet on the bottom row).
// Frames are derived from the base grid: 0 idle, 1 breathe, 2 step (left foot up), 3 step (right foot up),
// 4 attack (lean forward, eyes glint), 5 hurt (squashed, recoil, dazed eyes). A 1px near-black outline is added
// automatically around every opaque pixel.

                                    
                                                                      

export const CREATURE                                                 = {
  RIF: { name: '柴犬', role: '步枪兵' },
  JUG: { name: '犀牛', role: '重装兵' },
  SKI: { name: '野兔', role: '轻步兵' },
  SNP: { name: '猫头鹰', role: '狙击手' },
  SUP: { name: '豪猪', role: '机枪手' },
  DEM: { name: '走路炸弹', role: '爆破兵' },
  SAP: { name: '河狸', role: '工兵' },
  JAM: { name: '蝙蝠', role: '电子战' },
  SCT: { name: '狐獴', role: '侦察兵' },
  PAR: { name: '鼯鼠', role: '伞兵' },
  MED: { name: '蘑菇', role: '医疗兵' },
  CMD: { name: '雄狮', role: '指挥官' },
};

const CW = 14; // authored content width
const CH = 17; // authored content height
const PADX = 2; // room for lean/recoil (1) + outline (1)
export const SPRITE_W         = CW + PADX * 2; // 18
export const SPRITE_H         = CH + 2; // 19 (outline above and below)

const TEAM                             = {
  A: [[61, 123, 217], [30, 66, 140]],
  B: [[217, 83, 61], [138, 40, 28]],
};
const OUTLINE      = [18, 14, 22];
const BASE                      = {
  k: [44, 34, 38], // feet / dark details
  K: [24, 20, 28], // drawn dark details
  e: [16, 12, 18], // eye
  w: [250, 246, 236], // white
  g: [112, 118, 128], // gun metal
  R: [255, 70, 40], // attack eye glint
  X: [255, 255, 255], // hurt (dazed) eye
};

const DEFS                      = {
  RIF: { legs: 3, pal: { o: [214, 130, 58], c: [246, 228, 196], d: [120, 72, 36], n: [30, 22, 22] }, rows: [
    '..............',
    '..o.....o.....',
    '.oco...oco....',
    '.ooooooooo....',
    '.occoooocco...',
    '.oeccooceco...',
    '.occcnnccco...',
    '..cccwwccc....',
    '..TTTTTTTt..g.',
    '.oTtooooooggg.',
    '.ooocccoggo...',
    '.oocccccoo....',
    '..ocooocoo....',
    '..ooooooo.....',
    '..oo...oo.....',
    '..oo...oo.....',
    '.ddd..ddd.....'] },
  JUG: { legs: 4, pal: { r: [140, 146, 156], d: [86, 90, 100], h: [236, 226, 196] }, rows: [
    '......h.......',
    '.r...hh...r...',
    'rrr..hh..rrr..',
    'rrrrrhhrrrrr..',
    '.rerrrrrrer...',
    '.rrrrrrrrrr...',
    '..rrrddrrr....',
    'TTTTTTTTTTTT..',
    'TtTTTTTTTTtT..',
    'TTTttttttTTT..',
    'rTTTTTTTTTTr..',
    'r.tttttttt.r..',
    '..dddddddd....',
    '.rrrr..rrrr...',
    '.rrrr..rrrr...',
    '.rrrr..rrrr...',
    '.dddd..dddd...'] },
  SKI: { legs: 3, pal: { b: [196, 170, 136], p: [240, 160, 170], c: [244, 236, 220] }, rows: [
    '...b...b......',
    '..bpb.bpb.....',
    '..bpb.bpb.....',
    '..bpb.bpb.....',
    '..bbbbbbb.....',
    '.TTTTTTTTt....',
    '.bebbbbebb....',
    '.bbbbpbbbb....',
    '..bbcwcbb.....',
    '..bbbbbbb.....',
    '.bbcccccbbgg..',
    '.b.ccccc.b....',
    '...ccccc......',
    '...bbbbb......',
    '...bb.bb......',
    '...bb.bb......',
    '..bbb.bbb.....'] },
  SNP: { legs: 3, pal: { o: [134, 98, 66], c: [232, 214, 178], y: [250, 204, 60], q: [236, 140, 40] }, rows: [
    '..o..TTT..o...',
    '..ooTTTTToo...',
    '.ooottttttoo..',
    '.occcccocccco.',
    '.ocyycocyycoo.',
    '.ocyecocyecoo.',
    '.occccqqccco..',
    '..occcqccco...',
    '..oooooooo.ggg',
    '.oo.oooooggg..',
    '.oooccccggo...',
    '.oooccccco....',
    '..oocccco.....',
    '...oooooo.....',
    '....q..q......',
    '....q..q......',
    '...qq.qq......'] },
  SUP: { legs: 3, pal: { q: [70, 56, 50], v: [236, 228, 210], b: [150, 104, 64], c: [214, 178, 130] }, rows: [
    '..q.v.q.v.....',
    '.vq.q.q.qv....',
    'qqvqqvqqvqq...',
    'qqqqqqqqqqqv..',
    'vqqbbbbbqqqq..',
    'qqbcccccbqq...',
    'qbcecccecbq...',
    'qbccckkccbq...',
    '.bcccccccb....',
    '.TTTTTTTTt....',
    'qbbbbbbggggggg',
    'qbbcccbgg.....',
    '.bbcccbb......',
    '..bbbbb.......',
    '..bb.bb.......',
    '..bb.bb.......',
    '.kkk.kkk......'] },
  DEM: { legs: 2, pal: { y: [255, 220, 80], r: [255, 110, 40], f: [170, 140, 100], s: [150, 156, 166], b: [56, 60, 76], h: [128, 136, 160] }, rows: [
    '........y.....',
    '.......yry....',
    '........f.....',
    '.......f......',
    '......ss......',
    '.....ssss.....',
    '...bbbbbbbb...',
    '..bbhbbbbbbb..',
    '.bbhbbbbbbbbb.',
    '.bhwwbbbwwbbb.',
    '.bbweb.bwebbb.',
    '.TTTTTTTTTTTt.',
    '.bbbbbbbbbbbb.',
    '..bbbbbbbbbb..',
    '...bbbbbbbb...',
    '....s....s....',
    '...ss....ss...'] },
  SAP: { legs: 3, pal: { b: [150, 96, 54], d: [92, 60, 40], c: [210, 170, 120], w: [250, 246, 220] }, rows: [
    '..............',
    '...TTTTTT.....',
    '..TTTTTTTT....',
    '.ttttttttt....',
    '.bbbbbbbbb....',
    '.bebbbbbeb....',
    '.bbbbKKbbb....',
    '..bbcwwcbb.g..',
    '..bbcwwcbb.g..',
    '.bbbbbbbbbbg..',
    '.bbccccbbbgg..',
    'dbbccccbb.g...',
    'ddbccccbb.....',
    'ddbbbbbbb.....',
    '.ddbb.bb......',
    '..dbb.bb......',
    '..kkk.kkk.....'] },
  JAM: { legs: 3, pal: { p: [112, 84, 140], d: [70, 52, 92], m: [150, 110, 170], r: [255, 70, 70] }, rows: [
    '...........r..',
    '...........g..',
    '...p....p..g..',
    '...pp..pp..g..',
    '...pppppp.gg..',
    '..TpweppweT...',
    '..TppppppTt...',
    '...pwpppwp....',
    'm..pppppp...m.',
    'mm.TTTTTT..mm.',
    'mmmppppppmmmm.',
    'mmmpddddpmmmm.',
    '.mmpddddpmmm..',
    '..mpppppp.m...',
    '....pp.pp.....',
    '....pp.pp.....',
    '...kkk.kkk....'] },
  SCT: { legs: 3, pal: { m: [204, 168, 112], d: [96, 70, 44], c: [236, 216, 172] }, rows: [
    '..............',
    '....TTTTt.....',
    '...TTTTTTT....',
    '...mmmmmm.....',
    '..mddmmddm....',
    '..mdemmdem....',
    '..mmmmmmmm....',
    '...mmKKmm.....',
    '....mmmm......',
    '...TTTTTt.....',
    '..mmccccmm....',
    '..gg.cccmm....',
    '..gg.cccm.....',
    '....ccccm.....',
    '....mmmm.d....',
    '....mm.mm.d...',
    '...kkk.kkkd...'] },
  PAR: { legs: 3, pal: { f: [150, 130, 112], c: [236, 222, 196], y: [140, 220, 240], G: [90, 96, 104] }, rows: [
    '..f......f....',
    '.fff....fff...',
    '.ffGGGGGGff...',
    '.fGyyGyyGf....',
    '.ffffffffff...',
    '.ffffKKffff...',
    '..ffcccfff....',
    'f.TTTTTTTt.f..',
    'fffcccccccfff.',
    'ffffcccccffff.',
    '.fffcccccfff..',
    '..ffcccccff...',
    '...fffffff....',
    '...ff..ff..ff.',
    '...ff..ff.fff.',
    '...ff..ff.ff..',
    '..kkk.kkk.....'] },
  MED: { legs: 2, pal: { r: [196, 48, 96], d: [130, 30, 70], c: [244, 230, 204], m: [200, 120, 110] }, rows: [
    '..............',
    '....rrrrrr....',
    '..rrwwrrrrrr..',
    '.rrwwrrrrwwrr.',
    'rrrrrrwwrrrwrr',
    'rrwrrrwwrrrrrr',
    'rrrrrrrrrrwwrr',
    '.dddddddddddd.',
    '...cccccccc...',
    '...ceccccec...',
    '...cccmmccc...',
    '..TTTTTTTTt...',
    '..TccwccccT...',
    '...cwwwcccTt..',
    '...ccwcccc....',
    '....cc..cc....',
    '...kkk..kkk...'] },
  CMD: { legs: 3, pal: { G: [250, 200, 60], r: [220, 40, 60], n: [176, 92, 40], y: [232, 180, 92], c: [246, 226, 180] }, rows: [
    '....G.G.G.....',
    '....GGrGG.....',
    '...nnnnnnnn...',
    '..nnyyyyyynn..',
    '.nnyeyyyyeynn.',
    '.nnyyyyyyyynn.',
    '.nnyyyKKyyynn.',
    '..nnyycwyynn..',
    '...nnnnnnnn...',
    '..TTyyyyyyTT..',
    '.TTtyyyyyytTT.',
    '.TTyyccccyyTT.',
    '.Tt.yccccy.tT.',
    '....yyyyyy....',
    '....yy..yy....',
    '....yy..yy....',
    '...kkk..kkk...'] },
};

const UNKNOWN      = { legs: 6, pal: { c: [200, 166, 116], w: [120, 84, 52], d: [86, 66, 46], f: [70, 56, 44] }, rows: [
  '.TTTTTTTTTTTT.',
  '.TccccccccccT.',
  '.TccccKKKcccT.',
  '.TcccKcccKccT.',
  '.TcccccccKccT.',
  '.TccccccKcccT.',
  '.TcccccKccccT.',
  '.TccccccccccT.',
  '.TcccccKccccT.',
  '.TccccccccccT.',
  '.tttttttttttt.',
  '......ww......',
  '......ww......',
  '......ww......',
  '.ff...ww......',
  '.ff..dwwd..ff.',
  '....dddddd.ff.'] };

// ---- grid derivation ----
                        // [row][col], '.' = transparent; size CH x (CW + 2*PADX)
const GW = CW + PADX * 2;

function baseGrid(d     )       {
  const rows = d.rows.slice(-CH);
  while (rows.length < CH) rows.unshift('');
  return rows.map(r => {
    const a           = [];
    for (let i = 0; i < GW; i++) a.push('.');
    for (let i = 0; i < CW && i < r.length; i++) a[i + PADX] = r[i];
    return a;
  });
}
const blank = ()           => { const a           = []; for (let i = 0; i < GW; i++) a.push('.'); return a; };
const overlay = (top          , under          )           => top.map((c, i) => (c !== '.' ? c : under[i]));
const shift = (row          , dx        )           => row.map((_, i) => { const j = i - dx; return j >= 0 && j < GW ? row[j] : '.'; });

function legCentre(g      , legStart        )         {
  let lo = GW, hi = -1;
  for (let r = legStart; r < CH; r++) for (let c = 0; c < GW; c++) if (g[r][c] !== '.') { if (c < lo) lo = c; if (c > hi) hi = c; }
  return hi < 0 ? GW / 2 : (lo + hi + 1) / 2;
}

function frameGrid(d     , frame        )       {
  const g = baseGrid(d);
  const L = CH - d.legs; // first leg row
  if (frame === 1) { // breathe: upper body sinks 1px onto the legs
    const out = g.map(r => r.slice());
    out[L] = overlay(g[L - 1], g[L]);
    for (let r = L - 1; r >= 1; r--) out[r] = g[r - 1].slice();
    out[0] = blank();
    return out;
  }
  if (frame === 2 || frame === 3) { // step: lift one foot by a pixel
    const out = g.map(r => r.slice());
    const mid = legCentre(g, L);
    for (let c = 0; c < GW; c++) {
      if (frame === 2 ? c >= mid : c < mid) continue;
      for (let r = L; r < CH; r++) out[r][c] = r + 1 < CH ? g[r + 1][c] : '.';
    }
    return out;
  }
  if (frame === 4) { // attack: lean forward (head 2px, torso 1px), eyes glint
    const out = g.map(r => r.slice());
    const head = Math.floor(L * 0.45);
    for (let r = 0; r < L; r++) out[r] = shift(g[r], r < head ? 2 : 1).map(c => (c === 'e' ? 'R' : c));
    return out;
  }
  if (frame === 5) { // hurt: squash 1 row out of the body, recoil back 1px, dazed eyes
    const cut = Math.floor(L / 2);
    const out       = [blank()];
    for (let r = 0; r < CH; r++) if (r !== cut) out.push(r < L ? shift(g[r], -1) : g[r].slice());
    return out.map(r => r.map(c => (c === 'e' ? 'X' : c)));
  }
  return g;
}

                                               // x,y in final sprite pixel space (SPRITE_W x SPRITE_H)
const PX_CACHE                       = {};

function rgb(c     )         { return 'rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')'; }

function pixels(d     , key        , team        , frame        )       {
  const ck = key + '|' + team + '|' + frame;
  const hit = PX_CACHE[ck];
  if (hit) return hit;
  const g = frameGrid(d, frame);
  const tc = TEAM[team] || TEAM.A;
  const out       = [];
  const opaque = (r        , c        ) => r >= 0 && r < CH && c >= 0 && c < GW && g[r][c] !== '.';
  // canvas is GW wide (== SPRITE_W) and CH+2 tall; grid row r maps to y = r+1
  for (let r = -1; r <= CH; r++) for (let c = 0; c < GW; c++) {
    let col             = null;
    if (opaque(r, c)) {
      const ch = g[r][c];
      col = ch === 'T' ? tc[0] : ch === 't' ? tc[1] : d.pal[ch] || BASE[ch] || OUTLINE;
    } else if (opaque(r - 1, c) || opaque(r + 1, c) || opaque(r, c - 1) || opaque(r, c + 1)) col = OUTLINE;
    if (col) out.push({ x: c, y: r + 1, c: rgb(col) });
  }
  PX_CACHE[ck] = out;
  return out;
}

const normFrame = (f        )         => {
  const n = Math.floor(f) || 0;
  return n === 4 || n === 5 ? n : ((n % 4) + 4) % 4;
};

// ---- offscreen cache ----
const HAS_DOM = typeof document !== 'undefined';
const IMG_CACHE                      = {};

function image(d     , key        , team        , frame        , flash                    )      {
  const ck = key + '|' + team + '|' + frame + '|' + (flash || '');
  let cv = IMG_CACHE[ck];
  if (cv) return cv;
  const px = pixels(d, key, team, frame);
  cv = document.createElement('canvas');
  cv.width = SPRITE_W; cv.height = SPRITE_H;
  const c = cv.getContext('2d');
  for (const p of px) { c.fillStyle = p.c; c.fillRect(p.x, p.y, 1, 1); }
  if (flash) {
    c.globalAlpha = 0.6; c.fillStyle = flash;
    for (const p of px) c.fillRect(p.x, p.y, 1, 1);
    c.globalAlpha = 1;
  }
  IMG_CACHE[ck] = cv;
  return cv;
}

function render(g                          , d     , key        , x        , y        ,
  team        , px        , frame        , flip         , alpha        , flash                    )       {
  const f = normFrame(frame);
  // the whole image (including the outline row under the feet) ends exactly at y.
  const left = x - (SPRITE_W * px) / 2;
  const top = y - SPRITE_H * px;
  g.save();
  g.globalAlpha *= alpha;
  if (flip) { g.translate(x * 2, 0); g.scale(-1, 1); }
  if (HAS_DOM) {
    const prev = g.imageSmoothingEnabled;
    g.imageSmoothingEnabled = false;
    g.drawImage(image(d, key, team, f, flash), left, top, SPRITE_W * px, SPRITE_H * px);
    g.imageSmoothingEnabled = prev;
  } else {
    const list = pixels(d, key, team, f);
    for (const p of list) { g.fillStyle = p.c; g.fillRect(left + p.x * px, top + p.y * px, px, px); }
    if (flash) {
      g.globalAlpha *= 0.6; g.fillStyle = flash;
      for (const p of list) g.fillRect(left + p.x * px, top + p.y * px, px, px);
    }
  }
  g.restore();
}

export function drawSprite(g                          , type        , x        , y        ,
  opt                                                                                                )       {
  const key = DEFS[type] ? type : 'RIF';
  render(g, DEFS[key], key, x, y, opt.team, opt.px, opt.frame, !!opt.flip,
    opt.alpha === undefined ? 1 : opt.alpha, opt.flash);
}

/** Draws an externally built grid (pixel people). key must be unique per definition: it keys the image cache. */
                            
export function drawDef(g                          , key        , d     , x        , y        ,
  opt                                                                                                )       {
  render(g, d, key, x, y, opt.team, opt.px, opt.frame, !!opt.flip, opt.alpha === undefined ? 1 : opt.alpha, opt.flash);
}

export function drawUnknown(g                          , x        , y        ,
  opt                                                                )       {
  // gentle sway: only idle/breathe frames, the signpost board bobs on its post
  const f = normFrame(opt.frame) % 2;
  render(g, UNKNOWN, '?', x, y, opt.team, opt.px, f, false, opt.alpha === undefined ? 1 : opt.alpha, undefined);
}
