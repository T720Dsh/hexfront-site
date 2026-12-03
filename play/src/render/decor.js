// Scene detail (user 2026-11-29): per-style pixel decoration drawn over the plain extruded tiles.
// Pure drawing; variation comes from the integer cell id (seed), motion from the time argument.
                  
                                                                                                                                                                   
const PAL                           = {
  CLASSICAL: { ground: ['#efe6d0', '#e2d7bd', '#d8ccb0'], seam: '#c4b797', grass: '#7f9a55', leaf: ['#5d7446', '#7f9a55', '#a6bd72'], stone: ['#cfc6b3', '#b3aa98', '#8f877a'], accent: '#c9a45a', wallProp: ['#f3ecdc', '#d9cfba', '#a99f8c'], light: '#fff4d0', mortar: '#d6ccb6', water: '#9fb7c4', far: 'rgba(255,248,230,0.22)' },
  CHINESE: { ground: ['#cdb894', '#bfa982', '#b09a72'], seam: '#7a6a52', grass: '#5f7a45', leaf: ['#3f5a33', '#5a7a45', '#7f9a5f'], stone: ['#b8ad98', '#9a8e78', '#6f6656'], accent: '#c9a03a', wallProp: ['#a8322a', '#8e2a22', '#2a2a2e'], light: '#ffd27a', mortar: '#5a2a20', water: '#7f9aa0', far: 'rgba(255,220,180,0.16)' },
  PERSIAN: { ground: ['#e3cfa2', '#d6c090', '#c8b07e'], seam: '#a8925f', grass: '#6a8a45', leaf: ['#4f7040', '#6a8a50', '#8fb06a'], stone: ['#d8c8a2', '#bfae88', '#8f7f60'], accent: '#e0b84a', wallProp: ['#3a86b8', '#2f6f9a', '#e8dcc0'], light: '#fff0c0', mortar: '#c8b890', water: '#5aa0c0', far: 'rgba(120,190,230,0.16)' },
  BAROQUE: { ground: ['#d9b779', '#c9a160', '#b88d4f'], seam: '#8a5f2e', grass: '#5f7a35', leaf: ['#40562a', '#5f7a35', '#86a24a'], stone: ['#a98a64', '#8e7050', '#6c5238'], accent: '#e0b25c', wallProp: ['#8c3434', '#6e2b2b', '#e0b25c'], light: '#ffd98a', mortar: '#4a1d1a', water: '#7c8f8a', far: 'rgba(224,178,92,0.16)' },
  GOTHIC: { ground: ['#a29cad', '#8f899b', '#7d7789'], seam: '#5d5868', grass: '#4f6a52', leaf: ['#2f4033', '#3f5543', '#5b7461'], stone: ['#8b84a3', '#6b6580', '#4b4660'], accent: '#c06080', wallProp: ['#4a4360', '#383247', '#26213a'], light: '#ffc76a', mortar: '#211c30', water: '#5a6680', far: 'rgba(170,160,220,0.14)' },
  MEGA: { ground: ['#b5b8bb', '#a4a8ac', '#94989c'], seam: '#6f7378', grass: '#6b7f62', leaf: ['#4f6149', '#6b7f62', '#8ca07f'], stone: ['#9a9da2', '#7e8186', '#5f6267'], accent: '#e8a33a', wallProp: ['#5b6068', '#43484f', '#2f3338'], light: '#ffc35a', mortar: '#2a2d31', water: '#6d7c86', far: 'rgba(255,190,90,0.10)' },
  KHMER: { ground: ['#c6bca2', '#b7ad92', '#a79e84'], seam: '#857c62', grass: '#6f8a42', leaf: ['#3f5a2a', '#5c7a38', '#86a455'], stone: ['#c0b89e', '#9f9880', '#78725d'], accent: '#b8a05a', wallProp: ['#cbc3a8', '#a9a189', '#7d7664'], light: '#ffe6a8', mortar: '#8d856a', water: '#6f8a74', far: 'rgba(188,198,160,0.17)' },
  MESO: { ground: ['#d2bb98', '#c3aa86', '#b49a74'], seam: '#8f6f4a', grass: '#6f8a45', leaf: ['#3d5a2a', '#5c7a3a', '#88a455'], stone: ['#e4dcc6', '#c2b59a', '#8e7f66'], accent: '#c8502c', wallProp: ['#c25a33', '#a8442a', '#6e2c1c'], light: '#ffd49a', mortar: '#8a4a2e', water: '#5f8a86', far: 'rgba(206,112,70,0.17)' },
  NORDIC: { ground: ['#cdd6db', '#bcc6cc', '#a8b3ba'], seam: '#6b5a46', grass: '#5a7a52', leaf: ['#24402f', '#34563c', '#4f7054'], stone: ['#aeb6ba', '#8d9498', '#6a7074'], accent: '#d8c070', wallProp: ['#8a6440', '#6b4c34', '#3a2a1c'], light: '#ffd27a', mortar: '#4a3626', water: '#6a8ea0', far: 'rgba(206,226,238,0.18)' },
  ART_DECO: { ground: ['#e6e0cc', '#d8d1bb', '#c8c1aa'], seam: '#9a9074', grass: '#4f8a72', leaf: ['#2c5a4a', '#3f7a64', '#5fa087'], stone: ['#efe9d6', '#cfc8b4', '#9a9382'], accent: '#d9b64a', wallProp: ['#3a4766', '#2a3450', '#19203a'], light: '#ffe9a0', mortar: '#1b2236', water: '#4a7a96', far: 'rgba(217,182,74,0.17)' },
  BRUTALIST: { ground: ['#bab8b2', '#aaa8a2', '#9a9892'], seam: '#7a7872', grass: '#6a7a5e', leaf: ['#49573f', '#64745a', '#879478'], stone: ['#b4b2ac', '#94928c', '#6e6c67'], accent: '#a8613a', wallProp: ['#c0beb8', '#9a988f', '#6a6863'], light: '#ffd9a0', mortar: '#6e6c67', water: '#6e7a7c', far: 'rgba(152,152,146,0.18)' },
};
const pal = (style        ) => PAL[style] ?? PAL.CLASSICAL;
/** Small deterministic integer hash -> [0, 1). */
function rnd(seed        , k        )         { let h = (seed * 374761393 + k * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
const SQ = 0.62;
/** True when (dx,dy) from the tile centre lies inside the squashed hex top (radius r). */
function inHex(dx        , dy        , r        )          { const y = Math.abs(dy) / SQ, x = Math.abs(dx); return y <= r * 0.866 && x * 0.866 + y * 0.5 <= r * 0.866; }
function px(g                          , x        , y        , w        , h        , c     )       { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); }

export function drawTileTop(g                          , terrain        , style        , cx        , cy        , seed        , time        )       {
  const p = pal(style);
  if (terrain === 'PLAIN') {
    if (style === 'CLASSICAL') { // marble slabs with seams
      for (let k = -2; k <= 2; k++) px(g, cx - 34, cy + k * 7.5, 68, 1, p.seam);
      for (let r = -2; r <= 2; r++) for (let c = -3; c <= 3; c++) { const x = cx + c * 12 + (r & 1) * 6, y = cy + r * 7.5; if (inHex(x - cx, y - cy, 38)) px(g, x, y - 6, 1, 6, p.seam); }
    } else if (style === 'BAROQUE') { // parquet diamonds + gold specks
      g.strokeStyle = p.seam; g.lineWidth = 1; g.globalAlpha = 0.5;
      for (let k = -4; k <= 4; k++) { g.beginPath(); g.moveTo(cx + k * 10 - 14, cy - 18); g.lineTo(cx + k * 10 + 14, cy + 18); g.stroke(); }
      g.globalAlpha = 1;
      for (let k = 0; k < 5; k++) { const x = cx - 28 + rnd(seed, k) * 56, y = cy - 16 + rnd(seed, k + 9) * 32; if (inHex(x - cx, y - cy, 36)) px(g, x, y, 2, 2, p.accent); }
    } else if (style === 'CHINESE') { // grey brick paving in a herringbone, a fallen leaf now and then
      for (let r = -3; r <= 3; r++) for (let c = -4; c <= 4; c++) { const x = cx + c * 9 + (r & 1) * 4, y = cy + r * 6; if (!inHex(x - cx, y - cy, 36)) continue; px(g, x, y, 7, 1, p.seam); if ((r + c) & 1) px(g, x + 3, y - 5, 1, 5, p.seam); }
      if (rnd(seed, 2) < 0.3) px(g, cx - 12 + rnd(seed, 3) * 24, cy - 6 + rnd(seed, 4) * 12, 3, 2, '#c9682a');
    } else if (style === 'PERSIAN') { // glazed tile star pattern
      for (let k = -1; k <= 1; k++) for (const s of [-1, 1]) { const x = cx + k * 20, y = cy + s * 7; g.fillStyle = k === 0 && s < 0 ? p.accent : '#3a86b8'; g.globalAlpha = 0.55; g.beginPath(); g.moveTo(x, y - 4); g.lineTo(x + 5, y); g.lineTo(x, y + 4); g.lineTo(x - 5, y); g.closePath(); g.fill(); g.globalAlpha = 1; }
      px(g, cx - 34, cy, 68, 1, p.seam);
    } else if (style === 'GOTHIC') { // cobbles + moss
      for (let k = 0; k < 14; k++) { const x = cx - 30 + rnd(seed, k) * 60, y = cy - 18 + rnd(seed, k + 30) * 36; if (!inHex(x - cx, y - cy, 36)) continue; px(g, x, y, 6, 4, p.ground[1 + (k & 1)]); px(g, x, y + 4, 6, 1, p.seam); }
      for (let k = 0; k < 4; k++) { const x = cx - 26 + rnd(seed, k + 60) * 52, y = cy - 14 + rnd(seed, k + 70) * 28; if (inHex(x - cx, y - cy, 34)) px(g, x, y, 3, 2, p.grass); }
    } else if (style === 'KHMER') { // sandstone slabs split by a vine-filled crack, moss in the joints
      for (let r = -2; r <= 2; r++) px(g, cx - 32, cy + r * 8, 64, 1, p.seam);
      for (let r = -2; r <= 2; r++) for (let c = -2; c <= 2; c++) { const x = cx + c * 14 + (r & 1) * 7, y = cy + r * 8; if (inHex(x - cx, y - cy, 34)) px(g, x, y - 7, 1, 7, p.seam); }
      let vx = cx - 24, vy = cy - 10 + rnd(seed, 1) * 8;
      for (let k = 0; k < 10; k++) { if (!inHex(vx - cx, vy - cy, 33)) break; px(g, vx, vy, 3, 1, p.stone[2]); if (k & 1) px(g, vx + 1, vy - 2, 2, 2, p.leaf[1]); vx += 5; vy += Math.round((rnd(seed, k + 12) - 0.5) * 7); }
      for (let k = 0; k < 3; k++) { const x = cx - 24 + rnd(seed, k + 40) * 48, y = cy - 12 + rnd(seed, k + 50) * 24; if (inHex(x - cx, y - cy, 30)) { px(g, x, y, 4, 2, p.leaf[2]); px(g, x + 1, y + 2, 2, 1, p.leaf[0]); } }
    } else if (style === 'MESO') { // lime-plaster step-fret stamps on packed red earth
      for (let r = -2; r <= 2; r++) px(g, cx - 31, cy + r * 8 + 4, 62, 1, p.seam);
      for (let r = -1; r <= 1; r++) for (let c = -1; c <= 1; c++) {
        const x = cx + c * 22, y = cy + r * 11; if (!inHex(x - cx, y - cy, 30)) continue;
        for (let s = 0; s < 3; s++) { px(g, x - 9 + s * 3, y - s * 2, 4, 2, p.stone[0]); px(g, x + s * 3, y - 4 + s * 2, 4, 2, p.stone[1]); }
      }
      if (rnd(seed, 2) < 0.3) px(g, cx - 10 + rnd(seed, 3) * 20, cy - 4 + rnd(seed, 4) * 10, 3, 2, p.accent);
    } else if (style === 'NORDIC') { // planked deck, snow drifted along the joints
      for (let r = -3; r <= 3; r++) { const y = cy + r * 6; for (let x = cx - 32; x < cx + 32; x += 2) { if (!inHex(x - cx, y - cy, 35)) continue; px(g, x, y, 2, 1, p.seam); px(g, x, y + 1, 2, 1, '#e8f0f5'); } }
      for (let c = -2; c <= 2; c++) for (let y = cy - 20; y < cy + 20; y += 2) { const x = cx + c * 13 + (c & 1) * 4; if (inHex(x - cx, y - cy, 34)) px(g, x, y, 1, 2, p.seam); }
      for (let k = 0; k < 4; k++) { const x = cx - 24 + rnd(seed, k) * 48, y = cy - 12 + rnd(seed, k + 7) * 24; if (!inHex(x - cx, y - cy, 30)) continue; px(g, x, y, 7, 3, '#f4f9fc'); px(g, x + 1, y + 3, 5, 1, '#cddce6'); }
    } else if (style === 'ART_DECO') { // symmetric inlay: brass chevrons around a central lozenge
      px(g, cx - 32, cy, 64, 1, p.seam);
      for (const s of [-1, 1]) for (let k = 0; k < 4; k++) { const y = cy + s * (5 + k * 4), ww = 24 - k * 5; if (inHex(0, y - cy, 34)) px(g, cx - ww, y, ww * 2, 1, k & 1 ? p.accent : p.seam); }
      g.fillStyle = p.accent; g.beginPath(); g.moveTo(cx, cy - 7); g.lineTo(cx + 11, cy); g.lineTo(cx, cy + 7); g.lineTo(cx - 11, cy); g.closePath(); g.fill();
      px(g, cx - 3, cy - 2, 6, 4, p.stone[0]);
      for (const s of [-1, 1]) { px(g, cx + s * 24 - 1, cy - 5, 2, 10, p.stone[2]); px(g, cx + s * 19 - 1, cy - 3, 2, 6, p.stone[2]); }
    } else if (style === 'BRUTALIST') { // board-formed concrete: formwork grain, tie holes, a drainage groove
      for (let r = -3; r <= 3; r++) { const y = cy + r * 6; for (let x = cx - 32; x < cx + 32; x += 2) if (inHex(x - cx, y - cy, 35)) px(g, x, y, 2, 1, r & 1 ? p.seam : p.ground[2]); }
      for (let y = cy - 18; y < cy + 18; y += 2) if (inHex(0, y - cy, 34)) px(g, cx - 1, y, 2, 2, p.stone[2]);
      for (let k = 0; k < 6; k++) { const x = cx - 22 + (k % 3) * 20, y = cy - 10 + Math.floor(k / 3) * 16; if (inHex(x - cx, y - cy, 30)) px(g, x, y, 2, 2, p.stone[2]); }
      if (rnd(seed, 4) < 0.35) for (let k = 0; k < 5; k++) px(g, cx + 8 + k, cy - 6 + k * 3, 1, 4, 'rgba(168,97,58,0.45)');
    } else { // MEGA steel deck plates with rivets, hazard paint on some tiles
      px(g, cx - 34, cy, 68, 1, p.seam); px(g, cx, cy - 20, 1, 40, p.seam);
      for (const [dx, dy] of [[-16, -9], [16, -9], [-16, 9], [16, 9]]) px(g, cx + dx, cy + dy, 2, 2, p.stone[2]);
      if (rnd(seed, 3) < 0.18) for (let k = 0; k < 4; k++) { px(g, cx - 18 + k * 10, cy + 12, 5, 3, '#e8a33a'); px(g, cx - 13 + k * 10, cy + 12, 5, 3, '#2a2d31'); }
    }
    if (style !== 'MEGA' && style !== 'ART_DECO' && rnd(seed, 5) < 0.45) { // grass tufts, gently swaying
      const x = cx - 22 + rnd(seed, 6) * 44, y = cy - 8 + rnd(seed, 7) * 18; const sw = Math.round(Math.sin(time * 1.6 + seed) * 1);
      px(g, x, y - 3, 1, 3, p.grass); px(g, x + 2 + sw, y - 5, 1, 5, p.grass); px(g, x + 4, y - 3, 1, 3, p.grass);
    }
  } else if (terrain === 'COVER') {
    if (style === 'MEGA') { // crate stack + barrier
      px(g, cx - 20, cy - 14, 16, 14, '#8a6a3c'); px(g, cx - 20, cy - 14, 16, 2, '#a88552'); px(g, cx - 13, cy - 14, 2, 14, '#5f4826');
      px(g, cx - 2, cy - 22, 14, 22, '#7a5c33'); px(g, cx - 2, cy - 22, 14, 2, '#9c7a48'); px(g, cx + 4, cy - 22, 2, 22, '#5f4826');
      for (let k = 0; k < 4; k++) px(g, cx + 12 + k * 4, cy - 8, 4, 8, k & 1 ? '#2a2d31' : '#e8a33a');
    } else if (style === 'CHINESE') { // bamboo clump + stone lantern
      for (let k = 0; k < 6; k++) { const x = cx - 18 + k * 5, h = 22 + (k % 3) * 6; const sw = Math.round(Math.sin(time * 1.4 + k + seed) * 1); px(g, x + sw, cy - h, 2, h, k % 2 ? '#6a8a3a' : '#7fa04a'); for (let j = 6; j < h; j += 7) px(g, x + sw, cy - j, 2, 1, '#3f5a22'); px(g, x + sw + 2, cy - h + 2, 4, 2, '#8fb05a'); }
      px(g, cx + 12, cy - 6, 10, 6, p.stone[1]); px(g, cx + 14, cy - 14, 6, 8, p.stone[0]); px(g, cx + 15, cy - 12, 4, 3, p.light); px(g, cx + 10, cy - 17, 14, 3, p.stone[2]);
    } else if (style === 'PERSIAN') { // cypress pair + fountain basin
      for (const dx of [-16, -4]) { for (let yy = 0; yy < 26; yy++) { const w = Math.round(1 + Math.sin(yy / 26 * Math.PI) * 4); px(g, cx + dx - w, cy - 4 - yy, w * 2, 1, yy % 5 ? p.leaf[1] : p.leaf[0]); } }
      g.fillStyle = p.stone[0]; g.beginPath(); g.ellipse(cx + 14, cy - 2, 11, 6, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = p.water; g.beginPath(); g.ellipse(cx + 14, cy - 3, 8, 4, 0, 0, Math.PI * 2); g.fill();
      const jet = 6 + Math.round((Math.sin(time * 5 + seed) + 1) * 2); px(g, cx + 13, cy - 3 - jet, 2, jet, '#cfeaf5');
    } else if (style === 'GOTHIC') { // brambles + gravestone
      px(g, cx + 6, cy - 22, 12, 20, p.stone[1]); px(g, cx + 7, cy - 25, 10, 3, p.stone[1]); px(g, cx + 9, cy - 27, 6, 2, p.stone[1]); px(g, cx + 11, cy - 20, 2, 9, p.stone[2]); px(g, cx + 8, cy - 17, 8, 2, p.stone[2]);
      for (let k = 0; k < 9; k++) { const a = k * 0.7, x = cx - 14 + Math.cos(a) * (6 + k), y = cy - 6 + Math.sin(a) * 4; px(g, x, y - 6, 4, 4, p.leaf[k % 3]); px(g, x + 3, y - 8, 1, 1, '#c8c0d8'); }
    } else if (style === 'KHMER') { // buttress roots over a toppled lintel block
      px(g, cx - 20, cy - 12, 22, 12, p.stone[1]); px(g, cx - 20, cy - 12, 22, 2, p.stone[0]); px(g, cx - 20, cy - 2, 22, 2, p.stone[2]);
      for (let k = 0; k < 4; k++) px(g, cx - 17 + k * 5, cy - 9, 3, 5, p.stone[2]);
      px(g, cx + 2, cy - 7, 13, 7, p.stone[1]); px(g, cx + 2, cy - 7, 13, 2, p.stone[0]);
      const sway = Math.round(Math.sin(time * 1.1 + seed) * 1);
      px(g, cx + 10, cy - 30, 5, 24, '#6b5a3c'); px(g, cx + 10, cy - 30, 2, 24, '#8a7550');
      for (const s of [-1, 1]) for (let k = 0; k < 5; k++) { const x = cx + 12 + s * (3 + k * 3), y = cy - 8 - k * 3; px(g, x, y, 3, 2, '#6b5a3c'); }
      for (let k = 0; k < 7; k++) { const x = cx + 4 + rnd(seed, k + 3) * 18 + (k & 1 ? sway : 0), y = cy - 34 + rnd(seed, k + 11) * 12; px(g, x, y, 4, 3, p.leaf[k % 3]); }
    } else if (style === 'MESO') { // carved stela beside a low rubble wall
      px(g, cx + 4, cy - 26, 12, 24, p.stone[1]); px(g, cx + 4, cy - 26, 12, 2, p.stone[0]); px(g, cx + 14, cy - 26, 2, 24, p.stone[2]);
      for (let k = 0; k < 5; k++) { px(g, cx + 6, cy - 23 + k * 4, 8, 1, p.stone[2]); px(g, cx + 6 + (k & 1 ? 4 : 0), cy - 22 + k * 4, 3, 2, p.accent); }
      px(g, cx + 2, cy - 2, 16, 3, p.stone[2]);
      for (let r = 0; r < 2; r++) for (let c = 0; c < 5; c++) { const x = cx - 24 + c * 6, y = cy - 6 - r * 5 + (c & 1) * 1; px(g, x, y, 6, 5, p.stone[(c + r) % 3]); px(g, x, y, 6, 1, p.stone[0]); }
      for (let k = 0; k < 3; k++) px(g, cx - 22 + k * 7, cy - 18 + (k & 1) * 3, 4, 3, p.leaf[k % 3]);
    } else if (style === 'NORDIC') { // split-log stack and a painted shield wall
      for (let r = 0; r < 3; r++) for (let c = 0; c < 4 - r; c++) { const x = cx - 22 + c * 6 + r * 3, y = cy - 6 - r * 5; px(g, x, y, 6, 5, r & 1 ? '#7a5a3a' : '#8c6a44'); px(g, x, y, 6, 1, '#a88556'); px(g, x + 2, y + 1, 2, 3, '#5a4028'); }
      px(g, cx - 24, cy - 21, 13, 2, '#f2f8fb');
      for (let k = 0; k < 3; k++) { const x = cx + 2 + k * 8, y = cy - 20 + (k & 1) * 2; px(g, x, y, 9, 2, '#6b4c34');
        for (let yy = 0; yy < 14; yy++) { const w = Math.round(Math.sin((yy + 1) / 15 * Math.PI) * 4.5); px(g, x + 4 - w, y + 2 + yy, w * 2, 1, yy % 6 < 3 ? (k & 1 ? '#b85a3a' : '#d8c070') : '#e8eef2'); }
        px(g, x + 3, y + 7, 3, 3, '#6b4c34'); }
      px(g, cx + 2, cy - 4, 25, 2, '#5a4130');
    } else if (style === 'ART_DECO') { // streamlined planter with a brass rail
      px(g, cx - 22, cy - 12, 30, 12, p.stone[1]); px(g, cx - 22, cy - 14, 30, 3, p.stone[0]); px(g, cx - 22, cy - 2, 30, 2, p.wallProp[1]);
      for (let k = 0; k < 4; k++) px(g, cx - 20 + k * 8, cy - 11, 1, 9, p.accent);
      const sway = Math.sin(time * 1.3 + seed) * 0.9;
      for (let k = 0; k < 7; k++) { const x = cx - 19 + k * 4.5, h = 9 + (k % 3) * 4; px(g, x + (k & 1 ? sway : 0), cy - 14 - h, 2, h, p.leaf[k % 3]); px(g, x - 1, cy - 15 - h, 4, 2, p.leaf[2]); }
      px(g, cx + 10, cy - 16, 2, 16, p.accent); px(g, cx + 22, cy - 16, 2, 16, p.accent);
      for (let k = 0; k < 3; k++) px(g, cx + 10, cy - 16 + k * 6, 14, 2, k === 0 ? p.accent : p.stone[2]);
    } else if (style === 'BRUTALIST') { // cast concrete blocks, one tipped, rust streaks
      px(g, cx - 22, cy - 16, 18, 16, p.stone[0]); px(g, cx - 22, cy - 18, 18, 3, p.stone[1]); px(g, cx - 22, cy - 16, 3, 16, p.stone[1]); px(g, cx - 7, cy - 16, 3, 16, p.stone[2]);
      for (let k = 0; k < 3; k++) px(g, cx - 19 + k * 6, cy - 12, 2, 2, p.stone[2]);
      px(g, cx - 2, cy - 11, 16, 11, p.stone[1]); px(g, cx - 2, cy - 13, 16, 3, p.stone[0]); px(g, cx + 11, cy - 11, 3, 11, p.stone[2]);
      px(g, cx + 15, cy - 6, 11, 6, p.stone[2]); px(g, cx + 15, cy - 8, 11, 3, p.stone[1]);
      for (let k = 0; k < 4; k++) px(g, cx - 20 + k * 5, cy - 15 + (k & 1) * 2, 1, 5 + (k & 1) * 3, 'rgba(168,97,58,0.5)');
      px(g, cx - 2, cy - 10, 1, 9, 'rgba(168,97,58,0.45)');
    } else { // CLASSICAL laurel hedge / BAROQUE topiary balls
      const sway = Math.sin(time * 1.2 + seed) * 0.8;
      const balls                             = style === 'BAROQUE' ? [[-14, -10, 9], [10, -12, 10], [-1, -2, 7]] : [[-16, -6, 8], [-4, -10, 9], [9, -7, 8], [18, -3, 6]];
      for (const [dx, dy, r] of balls) {
        for (let yy = -r; yy <= r; yy += 2) for (let xx = -r; xx <= r; xx += 2) { if (xx * xx + yy * yy > r * r) continue; const shade = yy < -r / 3 ? 2 : yy > r / 3 ? 0 : 1; px(g, cx + dx + xx + sway * (yy < 0 ? 1 : 0), cy + dy + yy, 2, 2, p.leaf[shade]); }
        if (style === 'BAROQUE') px(g, cx + dx - 1, cy + dy + r, 2, 4, '#5a3a1c');
      }
      if (style === 'BAROQUE') px(g, cx - 2, cy - 24, 2, 2, p.accent);
    }
  } else if (terrain === 'HIGH') { // plinth top with ledge lines and a pennant/statue base
    g.strokeStyle = p.stone[2]; g.lineWidth = 1; g.globalAlpha = 0.6;
    g.beginPath(); g.ellipse(cx, cy, 30, 18, 0, 0, Math.PI * 2); g.stroke(); g.beginPath(); g.ellipse(cx, cy, 20, 12, 0, 0, Math.PI * 2); g.stroke(); g.globalAlpha = 1;
    px(g, cx + 14, cy - 30, 2, 26, '#3a3226');
    const wave = Math.round(Math.sin(time * 3 + seed) * 2);
    g.fillStyle = p.accent; g.beginPath(); g.moveTo(cx + 16, cy - 30); g.lineTo(cx + 30 + wave, cy - 26); g.lineTo(cx + 16, cy - 21); g.closePath(); g.fill();
  } else if (terrain === 'MUD') { // puddles with shimmer
    for (let k = 0; k < 3; k++) {
      const x = cx - 18 + rnd(seed, k) * 36, y = cy - 8 + rnd(seed, k + 4) * 16, r = 6 + rnd(seed, k + 8) * 6;
      g.fillStyle = p.water; g.globalAlpha = 0.75; g.beginPath(); g.ellipse(x, y, r, r * SQ, 0, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1;
      const sh = (Math.sin(time * 2 + k + seed) + 1) / 2; px(g, x - r / 2 + sh * r * 0.6, y - 1, 3, 1, 'rgba(255,255,255,0.75)');
    }
  } else if (terrain === 'RUBBLE') {
    for (let k = 0; k < 8; k++) { const x = cx - 26 + rnd(seed, k) * 52, y = cy - 14 + rnd(seed, k + 20) * 28; if (!inHex(x - cx, y - cy, 34)) continue; const w = 4 + Math.floor(rnd(seed, k + 40) * 8); px(g, x, y - 4, w, 5, p.stone[k % 3]); px(g, x, y - 4, w, 1, p.stone[0]); px(g, x, y + 1, w, 1, '#3a3631'); }
  } else if (terrain === 'WALL') drawWallProp(g, style, cx, cy, seed, time);
}
function drawWallProp(g                          , style        , cx        , cy        , seed        , time        )       {
  const p = pal(style); const v = Math.floor(rnd(seed, 1) * 3); const [hi, mid, lo] = p.wallProp;
  if (style === 'CLASSICAL') { // fluted column with capital (variant: broken column / statue plinth)
    const h = v === 1 ? 24 : 40; px(g, cx - 12, cy - 6, 24, 6, mid); px(g, cx - 14, cy - 3, 28, 3, lo);
    px(g, cx - 8, cy - 6 - h, 16, h, hi); for (let k = -6; k <= 6; k += 3) px(g, cx + k, cy - 6 - h, 1, h, mid);
    px(g, cx - 8, cy - 6 - h, 3, h, '#ffffff');
    if (v !== 1) { px(g, cx - 12, cy - 12 - h, 24, 6, hi); px(g, cx - 12, cy - 8 - h, 24, 2, lo); px(g, cx - 14, cy - 14 - h, 28, 3, mid); }
    else for (let k = 0; k < 4; k++) px(g, cx - 8 + k * 4, cy - 8 - h - (k % 2) * 3, 4, 3, hi);
  } else if (style === 'BAROQUE') { // gilded urn / volute pedestal
    px(g, cx - 12, cy - 10, 24, 10, mid); px(g, cx - 12, cy - 10, 24, 2, p.accent); px(g, cx - 14, cy - 2, 28, 2, lo);
    if (v === 2) { for (let k = 0; k < 6; k++) px(g, cx - 10 + k * 4, cy - 26 + Math.abs(k - 2.5) * 2, 4, 16, k % 2 ? hi : mid); px(g, cx - 12, cy - 30, 24, 4, p.accent); }
    else {
      px(g, cx - 3, cy - 16, 6, 6, p.accent);
      for (let yy = 0; yy < 18; yy++) { const w = Math.round(6 + Math.sin(yy / 17 * Math.PI) * 9); px(g, cx - w, cy - 34 + yy, w * 2, 1, yy < 3 ? p.accent : yy % 6 === 0 ? '#b8862e' : hi); }
      px(g, cx - 8, cy - 37, 16, 3, p.accent); px(g, cx - 2, cy - 42, 4, 5, p.accent);
      if (v === 1) { const fl = Math.sin(time * 9 + seed) > 0 ? 1 : 0; px(g, cx - 1, cy - 47 - fl, 2, 4, '#ffcf6a'); }
    }
  } else if (style === 'CHINESE') { // red pillar pavilion with an upturned tiled roof / pagoda tier
    px(g, cx - 14, cy - 6, 28, 6, '#6f6656');
    px(g, cx - 11, cy - 30, 4, 24, hi); px(g, cx + 7, cy - 30, 4, 24, hi); px(g, cx - 11, cy - 30, 1, 24, '#d0483a');
    if (v === 2) { px(g, cx - 7, cy - 22, 14, 3, p.accent); }
    const roof = (y        , w        ) => { px(g, cx - w, y, w * 2, 4, lo); px(g, cx - w - 3, y - 2, 4, 3, lo); px(g, cx + w - 1, y - 2, 4, 3, lo); px(g, cx - w + 2, y - 3, w * 2 - 4, 2, '#4a4a52'); for (let k = -w + 3; k < w - 2; k += 3) px(g, cx + k, y, 1, 4, '#1a1a1e'); };
    roof(cy - 34, 18); if (v !== 1) { px(g, cx - 8, cy - 44, 16, 10, hi); roof(cy - 46, 13); px(g, cx - 1, cy - 54, 2, 6, p.accent); }
    const glow = 0.6 + 0.4 * Math.sin(time * 3 + seed); g.globalAlpha = glow; px(g, cx - 2, cy - 27, 4, 5, '#ff6a3a'); g.globalAlpha = 1;
  } else if (style === 'PERSIAN') { // turquoise iwan arch / onion dome on a plinth
    px(g, cx - 14, cy - 6, 28, 6, mid);
    if (v === 1) { // dome
      px(g, cx - 12, cy - 22, 24, 16, lo);
      for (let yy = 0; yy < 18; yy++) { const w = Math.round(Math.sin((yy + 2) / 20 * Math.PI) * 13); px(g, cx - w, cy - 40 + yy, w * 2, 1, yy % 4 ? hi : p.accent); }
      px(g, cx - 1, cy - 46, 2, 6, p.accent); px(g, cx - 2, cy - 47, 4, 2, p.accent);
    } else { // iwan: tiled frame with a pointed arch opening
      px(g, cx - 13, cy - 40, 26, 34, hi);
      for (let yy = 0; yy < 34; yy += 4) for (let xx = 0; xx < 26; xx += 4) if (((xx + yy) >> 2) & 1) px(g, cx - 13 + xx, cy - 40 + yy, 2, 2, '#e8dcc0');
      for (let yy = 0; yy < 26; yy++) { const w = yy < 8 ? Math.round(yy * 0.9) : 7; px(g, cx - w, cy - 32 + yy, w * 2, 1, '#1f3a50'); }
      px(g, cx - 13, cy - 42, 26, 2, p.accent); if (v === 2) { px(g, cx - 17, cy - 50, 3, 44, lo); px(g, cx + 14, cy - 50, 3, 44, lo); px(g, cx - 18, cy - 52, 5, 2, p.accent); px(g, cx + 13, cy - 52, 5, 2, p.accent); }
    }
  } else if (style === 'GOTHIC') { // pinnacle spire with a lit lancet window
    const h = v === 0 ? 44 : 36; px(g, cx - 12, cy - 8, 24, 8, mid);
    px(g, cx - 9, cy - 8 - h, 18, h, mid); px(g, cx - 9, cy - 8 - h, 3, h, hi); px(g, cx + 6, cy - 8 - h, 3, h, lo);
    for (let k = 0; k < 10; k++) px(g, cx - 9 + k, cy - 8 - h - k * 1.6, 18 - k * 2, 2, k < 9 ? mid : hi);
    const flick = 0.75 + 0.25 * Math.sin(time * 7 + seed * 3);
    g.globalAlpha = flick; px(g, cx - 3, cy - h + 4, 6, 14, p.light); px(g, cx - 2, cy - h + 2, 4, 2, p.light); g.globalAlpha = 1;
    px(g, cx - 3, cy - h + 10, 6, 1, lo); px(g, cx, cy - h + 2, 1, 16, lo);
    px(g, cx - 12, cy - 16, 3, 8, hi); px(g, cx + 9, cy - 16, 3, 8, lo);
  } else if (style === 'KHMER') { // prasat tower with a corncob finial / carved doorframe (max 44px up)
    px(g, cx - 15, cy - 7, 30, 7, lo); px(g, cx - 13, cy - 9, 26, 3, mid);
    if (v === 1) { // relief doorframe with a lintel and guardian pilasters
      px(g, cx - 13, cy - 32, 26, 25, mid); px(g, cx - 13, cy - 34, 26, 3, hi);
      px(g, cx - 9, cy - 26, 18, 19, '#3f3a2c');
      for (let yy = 0; yy < 7; yy++) { const w = Math.round(9 - yy * 1.2); px(g, cx - w, cy - 33 + yy, w * 2, 1, hi); }
      for (const s of [-1, 1]) { px(g, cx + s * 11 - 1, cy - 30, 3, 23, hi); for (let k = 0; k < 4; k++) px(g, cx + s * 11 - 1, cy - 28 + k * 6, 3, 2, lo); }
      px(g, cx - 13, cy - 37, 26, 3, lo); px(g, cx - 4, cy - 40, 8, 3, mid);
      for (let k = 0; k < 3; k++) px(g, cx - 7 + k * 5, cy - 24, 2, 2, p.leaf[k % 3]);
    } else { // stepped tower: four shrinking tiers topped by a lotus-bud finial
      const tiers = v === 2 ? 4 : 3;
      for (let k = 0; k < tiers; k++) { const w = 13 - k * 2, y = cy - 12 - k * 6; px(g, cx - w, y, w * 2, 6, k & 1 ? mid : hi); px(g, cx - w, y, w * 2, 2, hi); px(g, cx + w - 3, y, 3, 6, lo);
        for (let j = -w + 2; j < w - 2; j += 4) px(g, cx + j, y + 2, 1, 4, lo); }
      const top = cy - 12 - tiers * 6;
      for (let yy = 0; yy < 6; yy++) { const w = Math.round(Math.sin((6 - yy) / 7 * Math.PI) * 5 + 1); px(g, cx - w, top - yy, w * 2, 1, yy % 3 ? hi : mid); }
      px(g, cx - 1, top - 8, 2, 3, p.accent);
      for (let k = 0; k < 4; k++) { const x = cx - 14 + rnd(seed, k + 5) * 28, y = cy - 12 - rnd(seed, k + 15) * 10; px(g, x, y, 3, 2, p.leaf[k % 3]); }
    }
  } else if (style === 'MESO') { // step pyramid with a central stair / feathered-serpent column (max 44px up)
    px(g, cx - 16, cy - 6, 32, 6, lo);
    if (v === 2) { // serpent column: banded shaft, fanged head capital
      px(g, cx - 6, cy - 34, 12, 28, mid); px(g, cx - 6, cy - 34, 3, 28, hi);
      for (let k = 0; k < 7; k++) px(g, cx - 6, cy - 32 + k * 4, 12, 2, k & 1 ? p.stone[0] : lo);
      px(g, cx - 9, cy - 42, 18, 8, mid); px(g, cx - 9, cy - 42, 18, 2, hi);
      for (let k = 0; k < 4; k++) px(g, cx - 8 + k * 5, cy - 36, 3, 2, p.stone[0]);
      for (const s of [-1, 1]) { px(g, cx + s * 6 - 1, cy - 40, 2, 2, '#2a1a12'); for (let k = 0; k < 3; k++) px(g, cx + s * (10 + k * 2), cy - 44 + k * 2, 2, 5, p.accent); }
    } else { // four-tier pyramid, central stair, small temple on top
      const tiers = v === 1 ? 3 : 4;
      for (let k = 0; k < tiers; k++) { const w = 17 - k * 3, y = cy - 6 - (k + 1) * 6;
        px(g, cx - w, y, w * 2, 6, k & 1 ? mid : hi); px(g, cx - w, y, w * 2, 2, p.stone[0]); px(g, cx + w - 3, y, 3, 6, lo); }
      const top = cy - 6 - tiers * 6;
      for (let k = 0; k < tiers * 6; k += 2) px(g, cx - 4, cy - 8 - k, 8, 1, p.stone[0]);
      px(g, cx - 5, cy - 7, 10, 1, p.stone[1]);
      px(g, cx - 7, top - 9, 14, 9, mid); px(g, cx - 7, top - 9, 14, 2, p.stone[0]); px(g, cx - 2, top - 6, 4, 6, '#2a1a12');
      for (let k = 0; k < 4; k++) px(g, cx - 7 + k * 4, top - 12, 3, 3, p.accent);
      const glow = 0.5 + 0.5 * Math.sin(time * 2.6 + seed); g.globalAlpha = glow; px(g, cx - 1, top - 5, 2, 3, p.light); g.globalAlpha = 1;
    }
  } else if (style === 'NORDIC') { // dragon-head post / stave-church shingled spire (max 44px up)
    px(g, cx - 15, cy - 6, 30, 6, lo); px(g, cx - 13, cy - 8, 26, 3, mid);
    if (v === 1) { // carved dragon post
      px(g, cx - 4, cy - 30, 8, 24, mid); px(g, cx - 4, cy - 30, 3, 24, hi);
      for (let k = 0; k < 5; k++) px(g, cx - 4, cy - 28 + k * 5, 8, 1, lo);
      px(g, cx - 7, cy - 37, 14, 8, mid); px(g, cx - 7, cy - 37, 14, 2, hi); px(g, cx + 5, cy - 35, 7, 4, mid);
      px(g, cx + 10, cy - 34, 2, 2, p.accent); px(g, cx - 9, cy - 41, 4, 5, mid); px(g, cx + 3, cy - 41, 4, 5, mid);
      px(g, cx - 7, cy - 39, 14, 2, '#f2f8fb');
    } else { // stave church: shingled tiers rising to a spire
      px(g, cx - 11, cy - 22, 22, 16, mid); px(g, cx - 11, cy - 22, 3, 16, hi); px(g, cx + 8, cy - 22, 3, 16, lo);
      px(g, cx - 2, cy - 16, 4, 10, '#2a1c12');
      const shingles = (y        , w        ) => { for (let r = 0; r < 3; r++) { const ww = w - r * 2; px(g, cx - ww, y + r * 3, ww * 2, 3, r & 1 ? lo : mid); for (let j = -ww; j < ww; j += 4) px(g, cx + j, y + r * 3, 1, 3, '#2a1c12'); } px(g, cx - w, y - 1, w * 2, 1, '#f2f8fb'); };
      shingles(cy - 31, 14); px(g, cx - 7, cy - 35, 14, 5, mid); shingles(cy - 38, 8);
      const h = v === 2 ? 4 : 2; px(g, cx - 1, cy - 38 - h, 2, h, mid); px(g, cx - 2, cy - 39 - h, 4, 2, p.accent);
      px(g, cx - 11, cy - 23, 22, 2, '#f2f8fb');
    }
  } else if (style === 'ART_DECO') { // setback spire / sunburst fan screen (max 44px up)
    px(g, cx - 16, cy - 6, 32, 6, lo); px(g, cx - 14, cy - 8, 28, 3, p.accent);
    if (v === 2) { // fan screen: brass rays over a dark ground
      px(g, cx - 14, cy - 30, 28, 24, mid); px(g, cx - 14, cy - 30, 28, 2, p.accent);
      for (let k = 0; k <= 6; k++) { const a = Math.PI * (0.15 + k * 0.117); for (let t = 3; t < 16; t++) px(g, cx - Math.cos(a) * t, cy - 8 - Math.sin(a) * t, 2, 2, k & 1 ? p.accent : p.stone[0]); }
      for (let k = 0; k < 3; k++) { const w = 14 - k * 4; px(g, cx - w, cy - 33 - k * 3, w * 2, 3, k & 1 ? p.accent : hi); }
      px(g, cx - 2, cy - 42, 4, 3, p.accent);
    } else { // ziggurat setbacks, fluted shaft, finial
      const tiers = v === 1 ? 4 : 5;
      for (let k = 0; k < tiers; k++) { const w = 14 - k * 2, y = cy - 6 - (k + 1) * 5;
        px(g, cx - w, y, w * 2, 5, k & 1 ? mid : hi); px(g, cx - w, y, w * 2, 1, p.accent); px(g, cx + w - 2, y, 2, 5, lo);
        for (let j = -w + 2; j < w - 2; j += 4) px(g, cx + j, y + 1, 1, 4, lo); }
      const top = cy - 6 - tiers * 5;
      for (let k = 0; k < 3; k++) px(g, cx - 4 + k, top - 3 - k * 3, 8 - k * 2, 3, k & 1 ? p.accent : hi);
      px(g, cx - 1, top - 12, 2, 4, p.accent);
      const lit = 0.55 + 0.45 * Math.sin(time * 2.2 + seed); g.globalAlpha = lit; px(g, cx - 1, top - 13, 2, 2, p.light); g.globalAlpha = 1;
      for (let r = 0; r < tiers - 1; r++) px(g, cx - 3, cy - 10 - r * 5, 6, 2, p.stone[2]);
    }
  } else if (style === 'BRUTALIST') { // cantilevered box on a pilotis / heavy fluted pier (max 44px up)
    px(g, cx - 16, cy - 6, 32, 6, lo);
    if (v === 1) { // broad fluted pier
      px(g, cx - 12, cy - 40, 24, 34, mid); px(g, cx - 12, cy - 40, 24, 3, hi); px(g, cx + 9, cy - 40, 3, 34, lo);
      for (let k = -10; k <= 8; k += 4) px(g, cx + k, cy - 37, 2, 31, lo);
      for (let r = 0; r < 4; r++) px(g, cx - 12, cy - 34 + r * 8, 24, 1, p.stone[2]);
      px(g, cx - 14, cy - 44, 28, 4, hi); px(g, cx - 14, cy - 41, 28, 1, lo);
      for (let k = 0; k < 3; k++) px(g, cx - 10 + k * 9, cy - 33, 1, 7, 'rgba(168,97,58,0.5)');
    } else { // two stacked slabs cantilevering opposite ways on a narrow core
      px(g, cx - 5, cy - 30, 10, 24, lo); px(g, cx - 5, cy - 30, 3, 24, mid);
      const slab = (y        , x0        , w        ) => { px(g, cx + x0, y, w, 9, mid); px(g, cx + x0, y, w, 2, hi); px(g, cx + x0, y + 7, w, 2, lo);
        for (let k = 2; k < w - 2; k += 5) px(g, cx + x0 + k, y + 3, 3, 3, '#3a3d3e'); };
      slab(cy - 24, -18, 26); slab(cy - 38, -6, 24);
      if (v === 2) { px(g, cx - 6, cy - 44, 20, 6, hi); px(g, cx - 6, cy - 44, 20, 2, p.stone[0]); }
      for (let k = 0; k < 4; k++) px(g, cx - 16 + k * 6, cy - 22, 1, 5 + (k & 1) * 4, 'rgba(168,97,58,0.45)');
      px(g, cx + 12, cy - 36, 1, 8, 'rgba(168,97,58,0.5)');
    }
  } else { // MEGA concrete monolith with rows of tiny lit windows
    const h = 30 + v * 8; px(g, cx - 14, cy - 6, 28, 6, lo);
    px(g, cx - 11, cy - 6 - h, 22, h, mid); px(g, cx - 11, cy - 6 - h, 22, 2, hi); px(g, cx + 8, cy - 6 - h, 3, h, lo);
    for (let r = 0; r * 6 < h - 8; r++) for (let c = 0; c < 4; c++) { const on = rnd(seed * 7 + r, c + Math.floor(time / 3)) < 0.45; px(g, cx - 8 + c * 4, cy - 2 - h + 6 + r * 6, 2, 3, on ? p.light : '#24272c'); }
    if (v === 2) { px(g, cx - 1, cy - 14 - h, 2, 8, lo); px(g, cx - 1, cy - 15 - h, 2, 2, Math.sin(time * 4 + seed) > 0 ? '#ff4a3a' : '#5a1a16'); }
  }
}
/** Texture on the three camera-facing side faces, clipped to the prism outline. */
export function drawTileSides(g                          , terrain        , style        , cx        , cy        , h        , seed        )       {
  const p = pal(style); const s = 43;
  const vx = (k        )                   => { const a = Math.PI / 180 * (60 * k - 30); return [cx + s * Math.cos(a), cy + s * Math.sin(a) * SQ]; };
  const v0 = vx(0), v1 = vx(1), v2 = vx(2), v3 = vx(3);
  g.save(); g.beginPath(); g.moveTo(v0[0], v0[1]); g.lineTo(v1[0], v1[1]); g.lineTo(v2[0], v2[1]); g.lineTo(v3[0], v3[1]);
  g.lineTo(v3[0], v3[1] + h); g.lineTo(v2[0], v2[1] + h); g.lineTo(v1[0], v1[1] + h); g.lineTo(v0[0], v0[1] + h); g.closePath(); g.clip();
  const x0 = v3[0], x1 = v0[0]; const yAt = (x        ) => x < v2[0] ? v3[1] + (v2[1] - v3[1]) * (x - v3[0]) / (v2[0] - v3[0]) : x < v1[0] ? v2[1] + (v1[1] - v2[1]) * (x - v2[0]) / (v1[0] - v2[0]) : v1[1] + (v0[1] - v1[1]) * (x - v1[0]) / (v0[0] - v1[0]);
  if (terrain === 'WALL') { // brick courses
    for (let r = 0; r * 6 < h; r++) {
      for (let x = x0; x < x1; x += 2) { const y = yAt(x) + r * 6; px(g, x, y + 5, 2, 1, p.mortar); }
      for (let x = x0 + (r & 1) * 6; x < x1; x += 12) { const y = yAt(x) + r * 6; px(g, x, y, 1, 6, p.mortar); }
    }
  } else if (terrain === 'HIGH') { // strata
    for (let r = 1; r * 7 < h; r++) for (let x = x0; x < x1; x += 2) px(g, x, yAt(x) + r * 7 + Math.round(Math.sin(x * 0.2 + r) * 1.2), 2, 1, 'rgba(0,0,0,0.18)');
  } else if (terrain === 'MUD') {
    for (let k = 0; k < 6; k++) { const x = x0 + rnd(seed, k) * (x1 - x0); px(g, x, yAt(x) + 2, 1, 4 + rnd(seed, k + 5) * 10, 'rgba(40,30,20,0.35)'); }
  } else { // earth and root specks
    for (let k = 0; k < 10; k++) { const x = x0 + rnd(seed, k + 11) * (x1 - x0); const y = yAt(x) + 4 + rnd(seed, k + 23) * (h - 6); px(g, x, y, 2, 1, k % 3 ? 'rgba(0,0,0,0.16)' : 'rgba(255,255,255,0.12)'); }
    for (let x = x0; x < x1; x += 2) px(g, x, yAt(x) + 3, 2, 1, 'rgba(0,0,0,0.12)');
  }
  g.restore();
}
/** End-zone tile: team-coloured chevrons on top; the target (enemy) zone gets a pulsing gold rim and a waving pennant. */
export function drawEndZone(g                          , owner           , cx        , cy        , time        , isMine         )       {
  const col = owner === 'A' ? '61,123,217' : '217,83,61';
  const dir = owner === 'A' ? -1 : 1; // chevrons point away from the owner's side (toward the attacker)
  g.save(); g.lineWidth = 3;
  for (let k = -1; k <= 1; k++) {
    g.strokeStyle = 'rgba(' + col + ',' + (isMine ? 0.45 : 0.6) + ')';
    g.beginPath(); g.moveTo(cx - 14, cy + k * 9 - dir * 4); g.lineTo(cx, cy + k * 9 + dir * 2); g.lineTo(cx + 14, cy + k * 9 - dir * 4); g.stroke();
  }
  const s = 40; const pts                     = []; for (let k = 0; k < 6; k++) { const a = Math.PI / 180 * (60 * k - 30); pts.push([cx + s * Math.cos(a), cy + s * Math.sin(a) * SQ]); }
  g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath();
  if (!isMine) { const pulse = 0.55 + 0.35 * Math.sin(time * 3.2); g.strokeStyle = 'rgba(242,194,48,' + pulse + ')'; g.lineWidth = 3; g.stroke(); g.fillStyle = 'rgba(242,194,48,' + (0.10 + 0.06 * Math.sin(time * 3.2)) + ')'; g.fill(); }
  else { g.strokeStyle = 'rgba(' + col + ',0.55)'; g.lineWidth = 2; g.setLineDash([5, 4]); g.stroke(); g.setLineDash([]); }
  // Pennant at the back edge.
  const bx = cx - 4, by = cy - 14;
  px(g, bx, by - 26, 2, 26, '#2a2420');
  const w = Math.sin(time * 4 + cx * 0.05);
  g.fillStyle = isMine ? 'rgb(' + col + ')' : '#f2c230';
  g.beginPath(); g.moveTo(bx + 2, by - 26); g.lineTo(bx + 16, by - 22 + w * 2); g.lineTo(bx + 2, by - 17); g.closePath(); g.fill();
  g.restore();
}
/** Low-contrast silhouettes along the far edge of the board. */
export function drawBackdropProps(g                          , style        , x0        , y0        , w        , time        )       {
  const p = pal(style); g.save(); g.fillStyle = p.far;
  if (style === 'CLASSICAL') {
    g.fillRect(x0, y0 - 14, w, 10); g.beginPath(); g.moveTo(x0 + w * 0.3, y0 - 14); g.lineTo(x0 + w * 0.5, y0 - 40); g.lineTo(x0 + w * 0.7, y0 - 14); g.fill();
    for (let x = x0 + 12; x < x0 + w - 10; x += 34) g.fillRect(x, y0 - 4, 10, 40);
  } else if (style === 'BAROQUE') {
    const mx = x0 + w / 2; g.beginPath(); g.ellipse(mx, y0 - 4, 70, 58, 0, Math.PI, 0); g.fill(); g.fillRect(mx - 6, y0 - 82, 12, 22);
    for (const s of [-1, 1]) { g.beginPath(); g.ellipse(mx + s * 160, y0 + 4, 40, 32, 0, Math.PI, 0); g.fill(); g.fillRect(mx + s * 160 - 4, y0 - 40, 8, 14); }
    g.fillRect(x0, y0, w, 20);
  } else if (style === 'CHINESE') { // city wall with gate towers and distant pagoda
    g.fillRect(x0, y0 - 10, w, 18); for (let x = x0; x < x0 + w; x += 18) g.fillRect(x, y0 - 16, 10, 6);
    for (const fx of [0.25, 0.75]) { const mx = x0 + w * fx; g.fillRect(mx - 30, y0 - 40, 60, 30); g.beginPath(); g.moveTo(mx - 44, y0 - 40); g.lineTo(mx, y0 - 58); g.lineTo(mx + 44, y0 - 40); g.fill(); }
    const px0 = x0 + w * 0.5; for (let k = 0; k < 5; k++) { const ww = 22 - k * 3, yy = y0 - 30 - k * 16; g.fillRect(px0 - ww / 2, yy, ww, 12); g.fillRect(px0 - ww / 2 - 6, yy - 3, ww + 12, 3); }
  } else if (style === 'PERSIAN') { // colonnade of tall columns and a great dome
    for (let x = x0 + 16; x < x0 + w - 10; x += 30) { g.fillRect(x, y0 - 70, 8, 80); g.fillRect(x - 5, y0 - 74, 18, 6); }
    const mx = x0 + w / 2; g.beginPath(); g.ellipse(mx, y0 - 60, 56, 50, 0, Math.PI, 0); g.fill(); g.fillRect(mx - 56, y0 - 60, 112, 70); g.fillRect(mx - 3, y0 - 124, 6, 16);
  } else if (style === 'GOTHIC') {
    for (let k = 0; k < 7; k++) { const x = x0 + 40 + k * (w - 80) / 6, h = 40 + (k % 3) * 26 + (k === 3 ? 50 : 0); g.fillRect(x - 10, y0 - h, 20, h + 20); g.beginPath(); g.moveTo(x - 12, y0 - h); g.lineTo(x, y0 - h - 30); g.lineTo(x + 12, y0 - h); g.fill(); }
    g.fillStyle = 'rgba(255,199,106,' + (0.18 + 0.08 * Math.sin(time * 2)) + ')'; const cx = x0 + w / 2; g.beginPath(); g.arc(cx, y0 - 70, 9, 0, Math.PI * 2); g.fill();
  } else if (style === 'KHMER') { // quincunx of five towers over a jungle treeline
    g.fillRect(x0, y0 - 12, w, 26);
    const mx = x0 + w / 2;
    for (const [fx, hh, ww] of [[0.5, 104, 15], [0.3, 76, 12], [0.7, 76, 12], [0.14, 58, 10], [0.86, 58, 10]]                              ) {
      const tx = x0 + w * fx; g.fillRect(tx - ww - 4, y0 - 24, (ww + 4) * 2, 34);
      for (let k = 0; k < 5; k++) { const tw = ww - k * (ww / 6), ty = y0 - 24 - (k + 1) * (hh / 6); g.fillRect(tx - tw, ty, tw * 2, hh / 6 + 1); }
      g.fillRect(tx - 2, y0 - 24 - hh, 4, hh / 7);
    }
    for (let x = x0; x < x0 + w; x += 26) { g.beginPath(); g.ellipse(x, y0 - 6, 16, 12, 0, Math.PI, 0); g.fill(); }
    g.fillRect(mx - 3, y0 - 118, 6, 16);
  } else if (style === 'MESO') { // pyramid cluster and the twin walls of a ball court
    g.fillRect(x0, y0 - 8, w, 22);
    for (const [fx, hh, bw] of [[0.5, 96, 78], [0.22, 62, 54], [0.78, 70, 60]]                              ) {
      const tx = x0 + w * fx;
      for (let k = 0; k < 6; k++) { const ww = bw / 2 - k * (bw / 14), ty = y0 - 8 - (k + 1) * (hh / 6); g.fillRect(tx - ww, ty, ww * 2, hh / 6 + 1); }
      g.fillRect(tx - 8, y0 - 8 - hh - 12, 16, 13);
    }
    for (const s of [-1, 1]) { const bx = x0 + w * 0.5 + s * 190; g.fillRect(bx - 30, y0 - 30, 60, 12); g.fillRect(bx - 30, y0 - 18, 8, 28); g.fillRect(bx + 22, y0 - 18, 8, 28); }
    g.fillStyle = 'rgba(255,200,140,' + (0.16 + 0.07 * Math.sin(time * 1.8)) + ')';
    const cx0 = x0 + w / 2; g.fillRect(cx0 - 4, y0 - 8 - 96 - 16, 8, 5);
  } else if (style === 'NORDIC') { // longhouses on the shore, fjord cliffs behind
    for (const s of [-1, 1]) { const cx0 = x0 + w / 2 + s * 250; g.beginPath(); g.moveTo(cx0 - 110, y0 + 14); g.lineTo(cx0 - 40, y0 - 128); g.lineTo(cx0 + 20, y0 - 96); g.lineTo(cx0 + 96, y0 + 14); g.fill(); }
    g.fillRect(x0, y0 - 6, w, 20);
    for (const fx of [0.3, 0.52, 0.72]) {
      const hx = x0 + w * fx, hw = fx === 0.52 ? 52 : 36;
      g.fillRect(hx - hw, y0 - 24, hw * 2, 30);
      g.beginPath(); g.moveTo(hx - hw - 8, y0 - 24); g.lineTo(hx, y0 - 52); g.lineTo(hx + hw + 8, y0 - 24); g.fill();
      g.fillRect(hx - 2, y0 - 62, 4, 12);
    }
    for (let x = x0 + 10; x < x0 + w; x += 21) { g.beginPath(); g.moveTo(x - 7, y0 - 4); g.lineTo(x, y0 - 34); g.lineTo(x + 7, y0 - 4); g.fill(); }
  } else if (style === 'ART_DECO') { // setback skyline, the tallest tower with a crown and beacon
    g.fillRect(x0, y0 + 2, w, 18);
    for (let k = 0; k < 8; k++) {
      const bw = w / 8, bx = x0 + k * bw, base = 42 + ((k * 53) % 4) * 26 + (k === 3 ? 72 : 0);
      for (let t = 0; t < 4; t++) { const tw = bw - 12 - t * 9, th = base - t * (base / 5); if (tw <= 4) break; g.fillRect(bx + (bw - tw) / 2, y0 - th, tw, th + 20); }
      g.fillRect(bx + bw / 2 - 2, y0 - base - 16, 4, 18);
    }
    g.fillStyle = 'rgba(255,233,160,' + (0.2 + 0.12 * Math.sin(time * 2.4)) + ')';
    const tx = x0 + 3 * (w / 8) + w / 16; g.fillRect(tx - 2, y0 - 42 - 72 - 26, 4, 8);
  } else if (style === 'BRUTALIST') { // vast cantilevered masses on sparse pilotis
    g.fillRect(x0, y0 + 4, w, 16);
    for (let k = 0; k < 4; k++) {
      const bw = w / 4, bx = x0 + k * bw, h = 70 + ((k * 29) % 3) * 30;
      g.fillRect(bx + 10, y0 - h, bw - 26, h * 0.52);
      g.fillRect(bx - 6, y0 - h * 0.46, bw - 4, h * 0.3);
      for (let j = 0; j < 3; j++) g.fillRect(bx + 24 + j * (bw - 70) / 2, y0 - h * 0.16, 10, h * 0.16 + 20);
    }
    g.fillStyle = 'rgba(168,97,58,0.12)';
    for (let k = 0; k < 4; k++) { const bw = w / 4, bx = x0 + k * bw, h = 70 + ((k * 29) % 3) * 30; g.fillRect(bx + 10, y0 - h * 0.48, bw - 26, 3); }
  } else {
    for (let k = 0; k < 9; k++) { const x = x0 + k * w / 9, h = 50 + ((k * 37) % 5) * 22; g.fillRect(x + 6, y0 - h, w / 9 - 14, h + 20); }
    g.fillStyle = 'rgba(255,170,60,' + (0.25 + 0.2 * Math.sin(time * 2.5)) + ')';
    for (let k = 0; k < 9; k++) { const x = x0 + k * w / 9 + w / 18, h = 50 + ((k * 37) % 5) * 22; g.fillRect(x - 1, y0 - h - 4, 3, 3); }
  }
  g.restore();
}
