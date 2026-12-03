// Pixel people (user 2026-11-30): every character is composed from its Look (skin, hair, hat, outfit, build)
// plus a class-specific weapon/prop, on the same 14x17 grid the sprite renderer animates (idle, step,
// attack, hurt). Team colour is the neck scarf (T/t), so either side can field any character.
import { SKIN_TONES, character,                           } from '../campaign/roster.js';
import { drawDef,                } from './sprites.js';
                                                

                                    
const W = 14, H = 17;
const hex = (h        )      => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mul = (c     , f        )      => c.map(v => Math.max(0, Math.min(255, Math.round(v * f))))       ;

/** Builds the sprite grid and palette for one character. Pure and deterministic. */
export function buildPerson(look      , unitType                   )            {
  const g             = []; for (let r = 0; r < H; r++) { const row           = []; for (let c = 0; c < W; c++) row.push('.'); g.push(row); }
  const set = (r        , c        , ch        ) => { if (r >= 0 && r < H && c >= 0 && c < W) g[r][c] = ch; };
  const fill = (r0        , r1        , c0        , c1        , ch        ) => { for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) set(r, c, ch); };
  const build = look.build ?? 'normal';
  const [t0, t1] = build === 'heavy' ? [2, 10] : build === 'slim' ? [4, 8] : [3, 9];
  // Back props drawn first (cape, parachute pack, antenna) so the body overlaps them.
  if (unitType === 'CMD') fill(8, 14, t0 - 1, t0 - 1, 'a');
  if (unitType === 'PAR') fill(8, 12, t0 - 2, t0 - 1, 'a');
  if (unitType === 'JAM') { fill(3, 9, t0 - 1, t0 - 1, 'k'); set(2, t0 - 1, 'r'); }
  // 渗透兵: dark hooded cloak hanging down the back.
  if (unitType === 'INF') { fill(8, 14, t0 - 1, t0 - 1, 'q'); fill(10, 15, t0 - 2, t0 - 2, 'Q'); }
  // 迫击炮: the tube slung upright on the back, muzzle above the shoulder, base plate at the heels.
  if (unitType === 'MOR') { fill(3, 13, t0 - 2, t0 - 1, 'm'); fill(3, 13, t0 - 2, t0 - 2, 'M'); fill(2, 2, t0 - 2, t0 - 1, 'k'); fill(14, 14, t0 - 3, t0, 'k'); set(15, t0 - 3, 'k'); }
  // Legs and boots.
  const lA = build === 'slim' ? 4 : 4, lB = build === 'heavy' ? 8 : build === 'slim' ? 7 : 7;
  fill(13, 15, lA, lA + 1, 'p'); fill(13, 15, lB, lB + 1, 'p'); set(15, lA + 1, 'P'); set(15, lB + 1, 'P');
  fill(16, 16, lA - 1, lA + 1, 'b'); fill(16, 16, lB, lB + 2, 'b');
  if (build === 'heavy') { fill(13, 15, lA - 1, lA - 1, 'p'); fill(13, 15, lB + 2, lB + 2, 'p'); }
  // Torso, belt, shading, team scarf.
  fill(8, 12, t0, t1, 'o'); fill(8, 12, t1, t1, 'O'); fill(12, 12, t0, t1, 'k');
  set(12, (t0 + t1) >> 1, 'y');
  fill(8, 8, t0 + 1, t1 - 1, 'T'); set(8, t1 - 1, 't'); set(9, t0 + 1, 't');
  if (unitType === 'MED') { set(10, t0 + 2, 'r'); set(9, t0 + 2, 'w'); set(11, t0 + 2, 'w'); set(10, t0 + 1, 'w'); set(10, t0 + 3, 'w'); }
  if (unitType === 'CMD') { set(8, t1, 'y'); set(8, t0, 'y'); }
  if (unitType === 'SUP') for (let k = 0; k < 4; k++) set(9 + (k >> 1), t0 + 1 + k, 'y');
  // Front arm and hand.
  set(9, t1 + 1, 'o'); set(10, t1 + 1, 'o'); set(10, t1 + 2, 's');
  set(11, t0 - 1, 's'); set(10, t0 - 1, 'o');
  // Neck and head (cols 4..9, rows 3..6), eye looks right.
  fill(7, 7, 5, 7, 's'); set(7, 7, 'S');
  fill(3, 6, 4, 9, 's'); fill(3, 6, 9, 9, 'S'); set(4, 8, 'e'); set(5, 9, 's'); set(5, 10, 'S'); set(6, 4, '.'); set(6, 9, '.');
  set(6, 7, 'S');
  if (look.beard) { fill(5, 6, 5, 8, 'h'); set(5, 9, 'h'); set(4, 8, 'e'); }
  // Hair.
  const hs = look.hairStyle;
  if (hs !== 'bald') {
    if (hs === 'buzz') { fill(2, 2, 4, 9, 'h'); set(3, 4, 'h'); }
    else if (hs === 'mohawk') { fill(0, 1, 6, 7, 'h'); fill(2, 2, 5, 8, 'h'); }
    else if (hs === 'curly') { fill(1, 2, 3, 10, 'h'); set(0, 5, 'h'); set(0, 8, 'h'); fill(3, 5, 3, 3, 'h'); set(3, 4, 'h'); set(3, 10, 'h'); }
    else {
      fill(1, 1, 4, 8, 'h'); fill(2, 2, 3, 9, 'h'); fill(3, 5, 3, 3, 'h'); set(3, 4, 'h');
      if (hs === 'long') { fill(3, 9, 2, 3, 'h'); }
      if (hs === 'ponytail') { fill(3, 4, 2, 2, 'h'); fill(4, 7, 1, 1, 'h'); }
      if (hs === 'bun') { fill(0, 0, 4, 6, 'h'); }
    }
  } else { fill(2, 2, 4, 9, 's'); fill(3, 3, 3, 3, 's'); }
  // Hat (over hair).
  switch (look.hat) {
    case 'helmet': fill(1, 1, 4, 9, 'H'); fill(2, 2, 3, 10, 'H'); set(3, 3, 'H'); set(3, 10, 'H'); set(1, 5, 'I'); break;
    case 'beret': fill(1, 1, 3, 8, 'A'); fill(2, 2, 3, 9, 'A'); set(1, 9, 'y'); break;
    case 'cap': fill(1, 1, 4, 9, 'H'); fill(2, 2, 4, 9, 'H'); fill(2, 2, 10, 11, 'k'); break;
    case 'hood': fill(1, 1, 4, 9, 'H'); fill(2, 2, 3, 10, 'H'); fill(3, 8, 3, 3, 'H'); set(3, 10, 'H'); break;
    case 'bandana': fill(2, 2, 3, 9, 'A'); set(3, 2, 'A'); set(4, 1, 'A'); break;
    case 'officer': fill(0, 0, 4, 9, 'H'); fill(1, 1, 3, 10, 'H'); fill(2, 2, 4, 11, 'k'); set(0, 7, 'y'); set(1, 7, 'y'); break;
    case 'goggles': fill(3, 3, 4, 9, 'g'); set(3, 8, 'c'); set(3, 6, 'c'); break;
    case 'medcap': fill(1, 2, 4, 9, 'w'); set(1, 7, 'r'); set(2, 7, 'r'); set(2, 6, 'r'); set(2, 8, 'r'); break;
    case 'headset': fill(1, 1, 4, 9, 'k'); fill(3, 4, 4, 4, 'k'); set(5, 9, 'k'); set(5, 10, 'c'); break;
    case 'beanie': fill(0, 2, 4, 9, 'A'); fill(2, 2, 4, 9, 'H'); set(0, 6, 'w'); break;
    default: break;
  }
  // 渗透兵 hood is part of the class look and is drawn over any hat; the scarf stays visible for team colour.
  if (unitType === 'INF') { fill(1, 1, 4, 9, 'q'); fill(2, 2, 3, 10, 'q'); fill(3, 7, 3, 3, 'q'); set(3, 10, 'Q'); set(3, 4, 'Q'); fill(9, 12, t0, t0, 'q'); }
  // Class weapon / prop in front (to the right).
  const hand = t1 + 2;
  switch (unitType) {
    case 'RIF': fill(10, 10, t1 - 2, 13, 'g'); set(10, t1 - 3, 'k'); set(11, t1, 'g'); set(9, 12, 'k'); break;
    case 'SKI': fill(10, 10, t1, Math.min(13, hand + 1), 'g'); set(11, t1 + 1, 'g'); break;
    case 'SNP': fill(10, 10, t1 - 3, 13, 'g'); fill(9, 9, t1, t1 + 1, 'k'); set(10, t1 - 4, 'k'); break;
    case 'SUP': fill(10, 10, t1 - 1, 13, 'g'); fill(11, 11, t1, 12, 'k'); set(12, t1 + 1, 'k'); break;
    case 'JUG': fill(7, 14, hand - 1, hand + 1, 'a'); fill(7, 14, hand + 1, hand + 1, 'g'); set(7, hand - 1, 'g'); set(14, hand - 1, 'g'); set(10, hand, 'y'); break;
    case 'DEM': fill(9, 11, hand, hand + 2, 'k'); set(9, hand, 'g'); set(8, hand + 2, 'y'); set(7, hand + 3, 'r'); break;
    case 'SAP': fill(8, 12, hand, hand, 'g'); fill(7, 7, hand - 1, hand + 1, 'g'); set(8, hand + 1, 'g'); break;
    case 'JAM': fill(10, 11, hand - 1, hand + 1, 'k'); set(10, hand, 'c'); set(10, hand - 1, 'c'); break;
    case 'SCT': fill(4, 4, 9, 11, 'k'); set(3, 11, 'k'); set(9, t1 + 1, 's'); break;
    case 'PAR': fill(10, 10, t1 + 1, hand + 1, 'g'); break;
    case 'MED': fill(11, 12, hand - 1, hand + 1, 'w'); set(11, hand, 'r'); set(12, hand, 'r'); break;
    case 'CMD': fill(10, 10, t1 + 1, hand + 1, 'g'); set(9, hand + 1, 'g'); break;
    case 'INF': set(9, hand, 'k'); set(9, hand - 1, 'k'); fill(7, 8, hand, hand, 'w'); set(6, Math.min(13, hand + 1), 'w'); break; // short knife held up
    case 'MOR': fill(9, 11, hand, hand, 'm'); set(8, hand, 'y'); set(11, hand - 1, 'k'); break; // a mortar round in hand
  }
  const skin = SKIN_TONES[Math.max(0, Math.min(SKIN_TONES.length - 1, look.skin))];
  const outfit = hex(look.outfit), accent = hex(look.accent);
  const pal                      = {
    s: skin, S: mul(skin, 0.82), h: hex(look.hair), o: outfit, O: mul(outfit, 0.72), p: hex(look.pants), P: mul(hex(look.pants), 0.7), b: hex(look.boots),
    H: mul(outfit, 0.78), I: mul(outfit, 1.15), a: accent, A: accent, y: [232, 194, 72], r: [214, 52, 52], c: [80, 210, 230], g: [112, 118, 128], k: [36, 32, 38], w: [244, 244, 240],
    q: [42, 40, 54], Q: [26, 24, 34], m: [92, 100, 78], M: [62, 68, 52],
  };
  return { rows: g.map(r => r.join('')), pal, legs: 4 };
}

const DEF_CACHE = new Map                   ();
function defFor(c           )            { let d = DEF_CACHE.get(c.id); if (!d) { d = buildPerson(c.look, c.unitType); DEF_CACHE.set(c.id, d); } return d; }
/** Default faces for classes that have no roster character yet (new classes are added before their art). */
const CLASS_LOOK                       = {
  INF: { skin: 2, hair: '#1a1410', hairStyle: 'short', hat: 'hood', outfit: '#2e2c38', pants: '#23222c', boots: '#141318', accent: '#3a3646', build: 'slim' },
  MOR: { skin: 1, hair: '#3a2e24', hairStyle: 'buzz', hat: 'helmet', outfit: '#5c5c3e', pants: '#46462f', boots: '#2a2a1c', accent: '#6a6a48' },
};
/** Draws a character by id at (x,y) = point between the feet. Unknown ids fall back to the first character.
 *  opt.unitType: the unit's real class; when the character belongs to another class (or the id is a
 *  'class:XXX' placeholder) the class default look is drawn with that class's weapon. */
export function drawPerson(g                          , id        , x        , y        , opt                                                                                                                   )       {
  const c = character(id);
  const type = opt.unitType ?? (id.startsWith('class:') ? id.slice(6) : c?.unitType);
  if (c && (!type || c.unitType === type)) { drawDef(g, 'p:' + c.id, defFor(c), x, y, opt); return; }
  if (!type) { const d = character('chen-feng') ; drawDef(g, 'p:' + d.id, defFor(d), x, y, opt); return; }
  const look = CLASS_LOOK[type] ?? c?.look ?? character('chen-feng') .look;
  const key = 'p:' + (CLASS_LOOK[type] || !c ? 'class' : c.id) + ':' + type;
  let d = DEF_CACHE.get(key); if (!d) { d = buildPerson(look, type); DEF_CACHE.set(key, d); }
  drawDef(g, key, d, x, y, opt);
}
/** Portrait for menus: draws the idle frame centred in a canvas element. */
export function drawPortrait(cv                   , id        , team            = 'A')       {
  const g = cv.getContext('2d') ; g.clearRect(0, 0, cv.width, cv.height); g.imageSmoothingEnabled = false;
  const px = Math.floor(Math.min(cv.width / 18, cv.height / 19));
  drawPerson(g, id, cv.width / 2, cv.height - (cv.height - 19 * px) / 2, { team, px, frame: 0 });
}
