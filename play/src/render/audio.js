// HEXFRONT 暗阵 — 合成音效与生成式背景音乐（纯 Web Audio，无任何素材文件）。
// 所有接口在 Web Audio 不可用时静默失效。

                                                                                                                                                                                                                                       

                                                          
                

const KEY = 'hexfront.audio';
const MAX_VOICES = 16;
const FADE = 1.5;
const vol      = { master: 0.8, music: 0.45, sfx: 0.8 };

let ctx      = null;
let failed = false;
let unlocked = false;
let comp      = null;
let masterG      = null;
let musicBus      = null;
let sfxBus      = null;
let noiseBuf      = null;
let voices = 0;
let wantStyle                = null;
let cur               = null;
let noiseSeed = 0x2f6b1a3d;

function clamp(x        , lo        , hi        )         { return x < lo ? lo : x > hi ? hi : x; }
function num01(x         , d        )         { return typeof x === 'number' && isFinite(x) ? clamp(x, 0, 1) : d; }
function mtof(m        )         { return 440 * Math.pow(2, (m - 69) / 12); }
function hidden()          { try { return typeof document !== 'undefined' && !!document.hidden; } catch { return false; } }
function quiet(p     )       { try { if (p && typeof p.catch === 'function') p.catch(() => {}); } catch { /* ignore */ } }

function rngFrom(seed        )               {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const nrand = rngFrom(0x51ed27);

// ---------- 音量持久化 ----------
function loadVol()       {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(KEY) : null;
    if (!raw) return;
    const o = JSON.parse(raw);
    if (o && typeof o === 'object') {
      vol.master = num01(o.master, vol.master);
      vol.music = num01(o.music, vol.music);
      vol.sfx = num01(o.sfx, vol.sfx);
    }
  } catch { /* ignore */ }
}
function saveVol()       {
  try { if (typeof localStorage !== 'undefined') localStorage.setItem(KEY, JSON.stringify(vol)); } catch { /* ignore */ }
}
loadVol();

function applyVolumes()       {
  if (!ctx) return;
  try {
    const t = ctx.currentTime;
    masterG.gain.setTargetAtTime(vol.master, t, 0.05);
    musicBus.gain.setTargetAtTime(vol.music * 0.8, t, 0.05);
    sfxBus.gain.setTargetAtTime(vol.sfx, t, 0.05);
  } catch { /* ignore */ }
}

export function setVolumes(v                                                   )       {
  if (!v || typeof v !== 'object') return;
  vol.master = num01(v.master, vol.master);
  vol.music = num01(v.music, vol.music);
  vol.sfx = num01(v.sfx, vol.sfx);
  saveVol();
  applyVolumes();
}

export function getVolumes()                                                 {
  return { master: vol.master, music: vol.music, sfx: vol.sfx };
}

// ---------- 初始化 ----------
function onVis()       {
  if (!ctx) return;
  try {
    if (hidden()) quiet(ctx.suspend());
    else if (unlocked) quiet(ctx.resume());
  } catch { /* ignore */ }
}

export function unlockAudio()       {
  if (failed) return;
  try {
    if (!ctx) {
      const g      = globalThis       ;
      const AC = g.AudioContext || g.webkitAudioContext;
      if (!AC) { failed = true; return; }
      const c = new AC();
      const k = c.createDynamicsCompressor();
      try {
        k.threshold.value = -14; k.knee.value = 10; k.ratio.value = 6;
        k.attack.value = 0.003; k.release.value = 0.15;
      } catch { /* ignore */ }
      const m = c.createGain(); const mb = c.createGain(); const sb = c.createGain();
      m.gain.value = vol.master; mb.gain.value = vol.music * 0.8; sb.gain.value = vol.sfx;
      mb.connect(k); sb.connect(k); k.connect(m); m.connect(c.destination);
      const len = Math.floor(c.sampleRate);
      const buf = c.createBuffer(1, len, c.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        noiseSeed = (Math.imul(noiseSeed, 1664525) + 1013904223) >>> 0;
        d[i] = noiseSeed / 2147483648 - 1;
      }
      ctx = c; comp = k; masterG = m; musicBus = mb; sfxBus = sb; noiseBuf = buf;
      try { if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('visibilitychange', onVis); } catch { /* ignore */ }
      setInterval(tick, 100);
    }
    unlocked = true;
    if (ctx.state === 'suspended' && !hidden()) quiet(ctx.resume());
    if (wantStyle && (!cur || cur.style !== wantStyle)) startTrack(wantStyle);
  } catch {
    failed = true; ctx = null;
  }
}

// ---------- 合成基元 ----------
function env(g     , t        , peak        , a        , dur        )       {
  const p = g.gain;
  p.setValueAtTime(0.0001, t);
  p.linearRampToValueAtTime(Math.max(peak, 0.0002), t + a);
  p.exponentialRampToValueAtTime(0.0001, t + Math.max(dur, a + 0.01));
}

// 缓慢起落的包络（风琴、持续音）
function swell(g     , t        , peak        , a        , dur        , r        )       {
  const p = g.gain;
  const pk = Math.max(peak, 0.0002);
  p.setValueAtTime(0.0001, t);
  p.linearRampToValueAtTime(pk, t + a);
  p.setValueAtTime(pk, t + Math.max(a, dur - r));
  p.linearRampToValueAtTime(0.0001, t + dur);
}

function tone(dest      , t        , type        , f0        , f1        , dur        , peak        , a = 0.005)      {
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  if (f1 > 0 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur * 0.9);
  const g = ctx.createGain();
  env(g, t, peak, a, dur);
  o.connect(g); g.connect(dest);
  o.start(t); o.stop(t + dur + 0.05);
  return o;
}

function noise(dest      , t        , dur        , peak        , ftype        , f0        , f1        , q = 1, a = 0.002)       {
  const s = ctx.createBufferSource();
  s.buffer = noiseBuf; s.loop = true;
  const f = ctx.createBiquadFilter();
  f.type = ftype;
  f.frequency.setValueAtTime(f0, t);
  if (f1 > 0 && f1 !== f0) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  f.Q.value = q;
  const g = ctx.createGain();
  env(g, t, peak, a, dur);
  s.connect(f); f.connect(g); g.connect(dest);
  s.start(t, nrand() * 0.4); s.stop(t + dur + 0.05);
}

function pluck(dest      , t        , f        , type        , peak        , decay        , cut0        , cut1        )      {
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  const fl = ctx.createBiquadFilter();
  fl.type = 'lowpass';
  fl.frequency.setValueAtTime(cut0, t);
  fl.frequency.exponentialRampToValueAtTime(cut1, t + decay);
  const g = ctx.createGain();
  env(g, t, peak, 0.003, decay);
  o.connect(fl); fl.connect(g); g.connect(dest);
  o.start(t); o.stop(t + decay + 0.05);
  return o;
}

// ---------- 音效 ----------
                                                       

function crack(d      , t        , p        , dur        , peak        )       {
  noise(d, t, dur, peak, 'bandpass', 2400 * p, 700 * p, 0.8, 0.002);
  tone(d, t, 'sine', 200 * p, 60 * p, dur * 0.55, peak * 0.5, 0.002);
}

function thud(d      , t        , p        , peak        )       {
  tone(d, t, 'sine', 170 * p, 62 * p, 0.15, peak, 0.003);
  noise(d, t, 0.07, peak * 0.38, 'lowpass', 700 * p, 300 * p, 0.7, 0.002);
}

function notes(d      , t        , p        , list            , type        , peak        )       {
  // list: [midi, 起始偏移, 时长]
  for (const n of list) {
    const f = mtof(n[0]) * p;
    tone(d, t + n[1], type, f, f, n[2], peak, 0.008);
    tone(d, t + n[1], 'sine', f * 2, f * 2, n[2] * 0.6, peak * 0.25, 0.008);
  }
}

const SFX                     = {
  click: (d, t, p) => { tone(d, t, 'sine', 1400 * p, 900 * p, 0.05, 0.14, 0.002); return 0.06; },
  select: (d, t, p) => {
    tone(d, t, 'triangle', 660 * p, 660 * p, 0.08, 0.13, 0.003);
    tone(d, t + 0.05, 'triangle', 990 * p, 990 * p, 0.09, 0.12, 0.003);
    return 0.15;
  },
  deploy: (d, t, p) => {
    tone(d, t, 'sine', 320 * p, 640 * p, 0.14, 0.16, 0.005);
    noise(d, t, 0.05, 0.06, 'highpass', 3000 * p, 0, 0.7);
    return 0.15;
  },
  move: (d, t, p) => {
    noise(d, t, 0.09, 0.14, 'lowpass', 500 * p, 250 * p, 0.7, 0.004);
    tone(d, t, 'sine', 110 * p, 75 * p, 0.09, 0.1, 0.004);
    return 0.1;
  },
  shot: (d, t, p) => { crack(d, t, p, 0.13, 0.26); return 0.14; },
  beam: (d, t, p) => {
    tone(d, t, 'sine', 700 * p, 2600 * p, 0.28, 0.14, 0.01);
    tone(d, t, 'sine', 1400 * p, 5200 * p, 0.22, 0.05, 0.01);
    return 0.3;
  },
  burst: (d, t, p) => {
    crack(d, t, p, 0.08, 0.22);
    crack(d, t + 0.085, p * 1.07, 0.08, 0.2);
    crack(d, t + 0.17, p * 0.95, 0.09, 0.22);
    return 0.27;
  },
  lob: (d, t, p) => {
    tone(d, t, 'sine', 450 * p, 1500 * p, 0.45, 0.11, 0.04);
    noise(d, t, 0.3, 0.03, 'bandpass', 1500 * p, 2500 * p, 2, 0.05);
    return 0.46;
  },
  boom: (d, t, p) => {
    tone(d, t, 'sine', 110 * p, 32 * p, 0.55, 0.26, 0.004);
    noise(d, t, 0.55, 0.16, 'lowpass', 1200 * p, 150, 0.7, 0.003);
    return 0.56;
  },
  melee: (d, t, p) => {
    noise(d, t, 0.14, 0.13, 'bandpass', 500 * p, 2600 * p, 1.2, 0.03);
    tone(d, t + 0.11, 'sine', 150 * p, 55 * p, 0.16, 0.26, 0.003);
    noise(d, t + 0.11, 0.06, 0.1, 'lowpass', 800 * p, 300, 0.7);
    return 0.3;
  },
  hit: (d, t, p) => { thud(d, t, p, 0.26); return 0.16; },
  crit: (d, t, p) => {
    thud(d, t, p, 0.24);
    tone(d, t + 0.02, 'sine', 2350 * p, 2350 * p, 0.4, 0.07, 0.002);
    tone(d, t + 0.02, 'sine', 3240 * p, 3240 * p, 0.3, 0.045, 0.002);
    return 0.45;
  },
  death: (d, t, p) => {
    tone(d, t, 'triangle', 520 * p, 110 * p, 0.52, 0.16, 0.01);
    noise(d, t, 0.5, 0.08, 'lowpass', 1500 * p, 200, 0.7, 0.01);
    return 0.55;
  },
  heal: (d, t, p) => {
    const m = [72, 76, 79, 84];
    for (let i = 0; i < m.length; i++) {
      const f = mtof(m[i]) * p;
      tone(d, t + i * 0.07, 'sine', f, f, 0.3, 0.09, 0.02);
    }
    return 0.55;
  },
  reveal: (d, t, p) => {
    tone(d, t, 'triangle', 988 * p, 988 * p, 0.12, 0.13, 0.004);
    tone(d, t + 0.12, 'triangle', 1319 * p, 1319 * p, 0.16, 0.13, 0.004);
    return 0.3;
  },
  flag: (d, t, p) => { notes(d, t, p, [[67, 0, 0.14], [72, 0.11, 0.14], [76, 0.22, 0.42]], 'triangle', 0.13); return 0.66; },
  touchdown: (d, t, p) => {
    notes(d, t, p, [[72, 0, 0.16], [76, 0.12, 0.16], [79, 0.24, 0.18], [84, 0.38, 1.0]], 'triangle', 0.13);
    for (const m of [64, 67, 72]) { const f = mtof(m) * p; tone(d, t + 0.38, 'sine', f, f, 1.0, 0.05, 0.02); }
    return 1.45;
  },
  collapse: (d, t, p) => {
    noise(d, t, 0.58, 0.24, 'lowpass', 320 * p, 120, 0.8, 0.03);
    tone(d, t, 'sine', 55 * p, 30 * p, 0.55, 0.18, 0.02);
    noise(d, t + 0.05, 0.25, 0.06, 'bandpass', 900 * p, 400, 1.5, 0.01);
    return 0.62;
  },
  turn: (d, t, p) => {
    tone(d, t, 'sine', 1600 * p, 1600 * p, 0.035, 0.09, 0.001);
    tone(d, t + 0.16, 'sine', 1100 * p, 1100 * p, 0.04, 0.08, 0.001);
    return 0.22;
  },
  win: (d, t, p) => {
    notes(d, t, p, [[72, 0, 0.18], [76, 0.13, 0.18], [79, 0.26, 0.18]], 'triangle', 0.12);
    for (const m of [72, 76, 79, 84]) { const f = mtof(m) * p; tone(d, t + 0.42, 'triangle', f, f, 1.3, 0.06, 0.01); }
    return 1.8;
  },
  lose: (d, t, p) => {
    notes(d, t, p, [[76, 0, 0.3], [74, 0.22, 0.3], [72, 0.44, 0.3], [69, 0.66, 1.1]], 'triangle', 0.12);
    const f = mtof(57) * p;
    tone(d, t + 0.66, 'sine', f, f, 1.1, 0.07, 0.05);
    return 1.85;
  },
  error: (d, t, p) => {
    for (const o of [0, 0.12]) {
      tone(d, t + o, 'triangle', 180 * p, 170 * p, 0.1, 0.1, 0.003);
      tone(d, t + o, 'triangle', 191 * p, 180 * p, 0.1, 0.07, 0.003);
    }
    return 0.24;
  },
};

export function sfx(name     , opt                                   )       {
  if (!ctx || !unlocked || failed) return;
  if (vol.master <= 0 || vol.sfx <= 0 || hidden()) return;
  if (voices >= MAX_VOICES) return;
  const fn = SFX[name];
  if (!fn) return;
  try {
    const pitch = opt && typeof opt.pitch === 'number' && isFinite(opt.pitch) ? clamp(opt.pitch, 0.5, 2) : 1;
    const pan = opt && typeof opt.pan === 'number' && isFinite(opt.pan) ? clamp(opt.pan, -1, 1) : 0;
    let out     ;
    if (typeof ctx.createStereoPanner === 'function') { out = ctx.createStereoPanner(); out.pan.value = pan; }
    else out = ctx.createGain();
    out.connect(sfxBus);
    const dur = fn(out, ctx.currentTime + 0.005, pitch);
    voices++;
    setTimeout(() => { voices--; try { out.disconnect(); } catch { /* ignore */ } }, (dur + 0.25) * 1000);
  } catch { /* ignore */ }
}

// ---------- 生成式音乐 ----------
              
                                                                   
                                                
  
              
                                                                                                    
                                                                      
                                                                 
                                                                           
  

function dm(c       , deg        , oct        )         {
  const n = c.scale.length;
  const o = Math.floor(deg / n);
  return c.root + c.scale[deg - o * n] + 12 * (o + oct);
}
function df(c       , deg        , oct        )         { return mtof(dm(c, deg, oct)); }

function organ(d      , t        , f        , peak        , dur        )       {
  const parts = [[1, 1], [2, 0.45], [3, 0.25], [0.5, 0.35]];
  for (const pr of parts) {
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(f * pr[0], t);
    const g = ctx.createGain();
    swell(g, t, peak * pr[1], Math.min(1.4, dur * 0.4), dur, Math.min(1.6, dur * 0.4));
    o.connect(g); g.connect(d);
    o.start(t); o.stop(t + dur + 0.05);
  }
}

function drone(d      , t        , f        , type        , peak        , dur        , cutoff        )       {
  const fl = ctx.createBiquadFilter();
  fl.type = 'lowpass'; fl.frequency.value = cutoff; fl.Q.value = 0.5;
  const g = ctx.createGain();
  swell(g, t, peak, Math.min(2, dur * 0.35), dur, Math.min(2, dur * 0.35));
  fl.connect(g); g.connect(d);
  for (const det of [1, 1.004]) {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f * det, t);
    o.connect(fl);
    o.start(t); o.stop(t + dur + 0.05);
  }
}

function bell(d      , t        , f        , peak        , decay        )       {
  tone(d, t, 'sine', f, f, decay, peak, 0.003);
  tone(d, t, 'sine', f * 2.76, f * 2.76, decay * 0.5, peak * 0.35, 0.003);
}

const STYLES                        = {
  // 包豪斯式极简：干净的正弦/三角脉冲
  MENU: {
    bpm: 96, root: 60, scale: [0, 2, 4, 7, 9, 11], density: 0.3, barsPerChord: 2, prog: [0, 4, 3, 1],
    lead: (_tr, d, t, f, v) => {
      tone(d, t, 'triangle', f, f, 0.45, 0.07 * v, 0.008);
      tone(d, t, 'sine', f * 2, f * 2, 0.25, 0.015 * v, 0.008);
    },
    onStep: (tr, d, t, pos) => {
      if (pos === 0 || pos === 4) { const f = df(tr.cfg, tr.chord, -2); tone(d, t, 'sine', f, f, 0.35, 0.07, 0.01); }
    },
    onChord: (tr, d, t, dur) => {
      for (const k of [0, 2]) { const f = df(tr.cfg, tr.chord + k, -1); tone(d, t, 'sine', f, f, dur, 0.018, 0.6); }
    },
  },
  // 古典：大调竖琴式拨弦
  CLASSICAL: {
    bpm: 80, root: 60, scale: [0, 2, 4, 5, 7, 9, 11], density: 0.32, barsPerChord: 1, prog: [0, 5, 3, 4, 0, 3, 4, 4],
    lead: (_tr, d, t, f, v) => {
      tone(d, t, 'triangle', f, f, 1.5, 0.08 * v, 0.004);
      tone(d, t, 'sine', f * 2, f * 2, 0.8, 0.025 * v, 0.004);
    },
    onStep: (tr, d, t, pos) => {
      const c = tr.cfg;
      if (pos === 0) { const f = df(c, tr.chord, -2); tone(d, t, 'triangle', f, f, 1.8, 0.07, 0.005); }
      else if (pos === 2 || pos === 4 || pos === 6) {
        const f = df(c, tr.chord + (pos === 4 ? 4 : 2), -1);
        tone(d, t, 'triangle', f, f, 1.0, 0.03, 0.004);
      }
    },
  },
  // 中国：宫调五声，古筝式拨弦带推弦滑音
  CHINESE: {
    bpm: 72, root: 62, scale: [0, 2, 4, 7, 9], density: 0.3, barsPerChord: 2, prog: [0, 3, 4, 0, 2, 3],
    lead: (tr, d, t, f, v) => {
      const o = pluck(d, t, f, 'sawtooth', 0.05 * v, 1.8, 2600, 500);
      o.frequency.setValueAtTime(f * 0.985, t);
      o.frequency.linearRampToValueAtTime(f, t + 0.05);
      if (tr.rng() < 0.3) {
        o.frequency.setValueAtTime(f, t + 0.3);
        o.frequency.linearRampToValueAtTime(f * 1.059, t + 0.5);
        o.frequency.linearRampToValueAtTime(f, t + 0.95);
      }
      tone(d, t, 'triangle', f, f, 1.2, 0.035 * v, 0.003);
    },
    onStep: (tr, d, t, pos) => {
      if (pos === 0 && tr.rng() < 0.6) {
        const f = df(tr.cfg, tr.chord, -1);
        pluck(d, t, f, 'triangle', 0.06, 2.2, 1500, 300);
      }
    },
  },
  // 波斯：希贾兹音阶（增二度），桑图尔式击弦 + 柔和持续音
  PERSIAN: {
    bpm: 84, root: 62, scale: [0, 1, 4, 5, 7, 8, 10], density: 0.34, barsPerChord: 2, prog: [0, 0, 6, 0],
    lead: (tr, d, t, f, v) => {
      pluck(d, t, f, 'sawtooth', 0.035 * v, 0.9, 4000, 900);
      pluck(d, t, f * 1.003, 'sawtooth', 0.03 * v, 0.9, 4000, 900);
      if (tr.rng() < 0.25) pluck(d, t + 0.09, f, 'sawtooth', 0.02 * v, 0.6, 3500, 800);
    },
    onChord: (tr, d, t, dur) => {
      const c = tr.cfg;
      drone(d, t, mtof(c.root - 24), 'triangle', 0.05, dur + 1.5, 900);
      drone(d, t, mtof(c.root - 17), 'sine', 0.025, dur + 1.5, 900);
    },
  },
  // 巴洛克：羽管键琴式方波拨弦 + 固定低音
  BAROQUE: {
    bpm: 90, root: 62, scale: [0, 2, 3, 5, 7, 8, 11], density: 0.36, barsPerChord: 1, prog: [0, 6, 5, 4, 3, 2, 4, 4],
    lead: (_tr, d, t, f, v) => { pluck(d, t, f, 'square', 0.045 * v, 0.45, 3500, 1100); },
    onStep: (tr, d, t, pos) => {
      if (pos % 2 !== 0) return;
      const off = [0, 2, 4, 2][pos / 2];
      const f = df(tr.cfg, tr.chord + off, -2);
      pluck(d, t, f, 'square', 0.04, 0.5, 1800, 500);
    },
  },
  // 哥特：小调，管风琴式叠加正弦的缓慢起伏
  GOTHIC: {
    bpm: 60, root: 57, scale: [0, 2, 3, 5, 7, 8, 10], density: 0.14, barsPerChord: 2, prog: [0, 5, 3, 4, 0, 2, 6, 4],
    lead: (_tr, d, t, f, v) => { organ(d, t, f, 0.03 * v, 1.8); },
    onChord: (tr, d, t, dur) => {
      const c = tr.cfg;
      const len = dur + 1.2;
      organ(d, t, df(c, tr.chord, -1), 0.03, len);
      organ(d, t, df(c, tr.chord + 2, -1), 0.022, len);
      organ(d, t, df(c, tr.chord + 4, -1), 0.022, len);
      organ(d, t, df(c, tr.chord, -2), 0.025, len);
    },
  },
  // 巨构：小调，低频合成器持续音 + 稀疏金属音
  MEGA: {
    bpm: 100, root: 57, scale: [0, 2, 3, 5, 7, 8, 10], density: 0.12, barsPerChord: 2, prog: [0, 0, 5, 3],
    lead: (_tr, d, t, f, v) => { bell(d, t, f * 2, 0.045 * v, 1.4); },
    onChord: (tr, d, t, dur) => {
      drone(d, t, df(tr.cfg, tr.chord, -2), 'sawtooth', 0.045, dur + 1.5, 320);
      drone(d, t, mtof(tr.cfg.root - 36), 'sine', 0.05, dur + 1.5, 200);
    },
    onStep: (tr, d, t, pos) => {
      if (pos === 4 && tr.rng() < 0.25) noise(d, t, 0.08, 0.03, 'highpass', 6000, 0, 0.7, 0.002);
    },
  },
};

function hashStr(s        )         {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

function fadeOut(tr       , secs        )       {
  try {
    const p = tr.gain.gain; const t = ctx.currentTime;
    const v = p.value;
    p.cancelScheduledValues(t);
    p.setValueAtTime(v, t);
    p.linearRampToValueAtTime(0, t + secs);
    const g = tr.gain;
    setTimeout(() => { try { g.disconnect(); } catch { /* ignore */ } }, (secs + 2.5) * 1000);
  } catch { /* ignore */ }
}

function startTrack(style        )       {
  if (!ctx) return;
  try {
    const cfg = STYLES[style] || STYLES.MENU;
    const t = ctx.currentTime;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(1, t + FADE);
    g.connect(musicBus);
    if (cur) fadeOut(cur, FADE);
    cur = {
      style, cfg, gain: g, next: t + 0.1, step: 0, rng: rngFrom(hashStr(style)),
      pos: cfg.scale.length, chord: cfg.prog[0],
    };
  } catch { /* ignore */ }
}

function scheduleStep(tr       , t        )       {
  const c = tr.cfg; const s = tr.step; const d = tr.gain;
  const e = 30 / c.bpm; // 八分音符时长
  const pos = s % 8; const bar = Math.floor(s / 8);
  const chordSteps = 8 * c.barsPerChord;
  if (s % chordSteps === 0) {
    tr.chord = c.prog[Math.floor(s / chordSteps) % c.prog.length];
    if (c.onChord) c.onChord(tr, d, t, chordSteps * e);
  }
  if (c.onStep) c.onStep(tr, d, t, pos, e);
  let dens = c.density * (pos % 2 === 0 ? 1 : 0.45);
  if (bar % 4 === 3) dens *= 0.35; // 乐句呼吸
  if (tr.rng() < dens) {
    const n = c.scale.length;
    if (s % chordSteps === 0 && tr.rng() < 0.5) {
      tr.pos = n + tr.chord + [0, 2, 4][Math.floor(tr.rng() * 3)] % n;
    } else {
      const r = tr.rng();
      let mv = r < 0.33 ? -1 : r < 0.66 ? 1 : r < 0.78 ? -2 : r < 0.9 ? 2 : 0;
      if (tr.pos > n * 1.6) mv = -Math.abs(mv) || -1;
      if (tr.pos < n * 0.5) mv = Math.abs(mv) || 1;
      tr.pos += mv;
    }
    tr.pos = clamp(tr.pos, 0, n * 2);
    const v = (pos === 0 ? 1 : 0.75) * (0.8 + tr.rng() * 0.2);
    c.lead(tr, d, t, df(c, tr.pos, 0), v);
  }
}

function tick()       {
  if (!ctx || !cur || hidden()) return;
  try {
    const tr = cur;
    const now = ctx.currentTime;
    if (tr.next < now) tr.next = now + 0.05;
    const e = 30 / tr.cfg.bpm;
    let guard = 0;
    while (tr.next < now + 0.5 && guard++ < 32) {
      if (vol.music > 0 && vol.master > 0) scheduleStep(tr, tr.next);
      tr.next += e;
      tr.step++;
    }
  } catch { /* ignore */ }
}

export function playMusic(style        )       {
  wantStyle = style;
  if (cur && cur.style === style) return;
  if (!ctx || !unlocked) return;
  startTrack(style);
}

export function stopMusic()       {
  wantStyle = null;
  if (cur && ctx) fadeOut(cur, 1.0);
  cur = null;
}
