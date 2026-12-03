// Step-by-step tutorial overlay: spotlight + Bauhaus callout card + arrow.
// Self-contained: no imports, no randomness or clock reads.

                              
                                                                                
                               
                                                   
 

                                 
                                                             
// target: CSS selector (union of all visible matches), a rect function, or null = centred card, no spotlight.
                                                                                                           

const KEY = 'hexfront.tut.';
const PAD = 6;
const GAP = 22;
const MARGIN = 8;

function union(rs        )              {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const r of rs) {
    if (!r || !(r.w > 0) || !(r.h > 0)) continue;
    x0 = Math.min(x0, r.x); y0 = Math.min(y0, r.y);
    x1 = Math.max(x1, r.x + r.w); y1 = Math.max(y1, r.y + r.h);
  }
  return x1 > x0 && y1 > y0 ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : null;
}

function cellsRect(ctx             , cells          )              {
  const rs         = [];
  for (const c of cells) { const r = ctx.cellRect(c); if (r) rs.push(r); }
  return union(rs);
}

function zone(which                   )                                    {
  return (ctx) => cellsRect(ctx, ctx.endZoneCells(which));
}

function ownUnit(ctx             )              {
  const c = ctx.ownUnitCell();
  return c === null ? null : cellsRect(ctx, [c]);
}

const DEPLOY         = [
  { title: '欢迎来到暗阵', text: '先部署军队，再开战。下面逐一介绍页面上的每个部分。', target: null },
  { title: '部署区', text: '把你的单位放在高亮的底部格子上。敌人看不到你的部署。', target: zone('mine') },
  { title: '敌方达阵区', text: '远端发金光的一排是敌方底线。让任一单位进入并守到下回合结束即可获胜。', target: zone('theirs') },
  { title: '单位信息', text: '这里显示选中的单位和操作提示。', target: '#unitinfo' },
  { title: '部署按钮', text: '「撤销」退回上一步，「自动补齐」放好剩余单位。准备好后点「开始作战 ▶」。', target: '#actions' },
  { title: '顶部信息栏', text: '回合、军令点、达阵状态、兵力和关卡都显示在这里。', target: '#hud' },
  { title: '战报', text: '左侧是战报，记录每回合发生的事。点「战报」可以收起或展开。', target: '#logPanel' },
  { title: '菜单', text: '点 ☰ 返回主菜单。', target: '#menuBtn' },
  { title: '教程入口', text: '对局中随时点顶部「? 教程」重新打开本引导；主菜单的「游戏教程」里有完整规则说明。', target: '#helpBtn' },
  { title: '准备就绪', text: '布好阵，点「开始作战 ▶」吧！', target: null },
];

const BATTLE         = [
  { title: '战斗开始', text: '单位按常驻指令自动行动。你只需在需要时调整。', target: null },
  { title: '你的单位', text: '点击自己的单位即可选中，修改它的指令。手机上可以双指缩放、单指拖动棋盘，双击复原。', target: ownUnit },
  { title: '我方侧栏', text: '底部是我方全部单位：头像、兵种、血量和状态。点头像与点战场上的单位效果相同。', target: '#allyBar' },
  { title: '敌方侧栏', text: '顶部是敌方单位。「?」是还没发现的敌人，「✖」是已击毁。点已发现的敌人可查看当前已知情报。', target: '#enemyBar' },
  { title: '揭旗模式', text: '设置里可切换「揭旗」：开局暗中选一名单位扛帅旗，帅旗被击毁即败。敌人只有贴身才能认出帅旗；没被发现的单位开火有「伏击」+50% 伤害。', target: null },
  { title: '围剿', text: '一个单位旁边贴着 2 个以上敌人时会被围剿：每多 1 个敌人，它受到的伤害 +50%。侧栏会标出「被围剿×N」，攻击动画会弹出加成数值。', target: null },
  { title: '常驻指令', text: '前进：自动攻击射程内最佳目标，否则向敌方底线推进。固守：原地加固，在营地会回血；回营：走回营地，每回合回 1 血。', target: '#actions .stance' },
  { title: '一回合指令', text: '花军令点下达：撤退(2) 后退一步（仅限敌方半场），集火(1) 指定目标，技能(2)，虚张(1) 放置诱饵。', target: '#actions button:not(.stance)' },
  { title: '军令点', text: '一回合指令消耗的军令点预算。', target: '#hud .h-cp' },
  { title: '达阵获胜', text: '让任一单位进入金色的敌方底线，并坚持到下回合结束。全歼敌军也算胜利。', target: zone('theirs') },
  { title: '守住己方底线', text: '蓝色的是你的底线。别让敌人在这里站稳。', target: zone('mine') },
  { title: '达阵状态', text: '这里提示谁正在达阵、还差多久。', target: '#hud .h-td' },
  { title: '兵力', text: '我军与可见敌人数量。看得见的敌人显示为人物模型，「?」路牌表示敌人最后出现的位置。', target: '#hud .h-army' },
  { title: '本回合指令', text: '这里列出你这回合下达的所有指令。', target: '#orderBox' },
  { title: '结束回合', text: '没事可做也没关系，直接点「结束回合 ▶」或按空格。', target: '#end' },
  { title: '回放速度', text: '每回合结束后会逐个回放单位行动。可切换 1×/2×/4× 或跳过。', target: '#speed' },
  { title: '战报', text: '左侧战报记录每回合的交火、阵亡和达阵，可收起。', target: '#logPanel' },
  { title: '指令面板', text: '右侧显示选中单位的信息和可用指令。', target: '#cmdPanel' },
  { title: '菜单与帮助', text: '☰ 返回主菜单，「?」重新打开本教程。', target: '#helpBtn' },
  { title: '出发！', text: '祝你武运昌隆。', target: null },
];

const CSS = [
  '#tut-root{position:fixed;inset:0;z-index:50;cursor:default;}',
  '#tut-root .tut-block{position:absolute;inset:0;}',
  '#tut-root .tut-spot{position:absolute;border-radius:6px;box-shadow:0 0 0 9999px rgba(0,0,0,.6);outline:3px solid #f2c230;pointer-events:none;transition:left .18s,top .18s,width .18s,height .18s;}',
  '#tut-root .tut-spot.tut-none{left:50%;top:50%;width:0;height:0;outline:none;}',
  '#tut-root svg.tut-arrow{position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none;overflow:visible;}',
  '#tut-root .tut-card{position:absolute;box-sizing:border-box;width:min(340px,calc(100vw - 16px));background:#f1ece1;color:#111;border:3px solid #111;box-shadow:6px 6px 0 #111;padding:14px 16px 12px;font-size:14px;line-height:1.5;text-align:left;}',
  '#tut-root .tut-acc{position:absolute;top:-3px;right:-3px;display:flex;}',
  '#tut-root .tut-acc i{display:block;width:14px;height:14px;border:3px solid #111;margin-left:-3px;}',
  '#tut-root .tut-acc i:nth-child(1){background:#d9533d;}#tut-root .tut-acc i:nth-child(2){background:#3d7bd9;}#tut-root .tut-acc i:nth-child(3){background:#f2c230;}',
  '#tut-root .tut-title{font-weight:800;font-size:17px;letter-spacing:.04em;margin:0 56px 6px 0;}',
  '#tut-root .tut-text{margin:0 0 12px;}',
  '#tut-root .tut-foot{display:flex;align-items:center;gap:6px;flex-wrap:wrap;}',
  '#tut-root .tut-count{font-weight:700;font-variant-numeric:tabular-nums;margin-right:auto;}',
  '#tut-root .tut-foot button{font:inherit;font-size:13px;font-weight:700;padding:4px 10px;border:2px solid #111;border-radius:0;background:#fff;color:#111;cursor:pointer;box-shadow:2px 2px 0 #111;}',
  '#tut-root .tut-foot button:active{transform:translate(2px,2px);box-shadow:none;}',
  '#tut-root .tut-foot button.tut-next{background:#d9533d;color:#fff;}',
  '#tut-root .tut-foot button.tut-skip{background:transparent;box-shadow:none;border-color:transparent;text-decoration:underline;font-weight:400;padding:4px 4px;}',
  '#tut-root .tut-foot button:disabled{opacity:.35;cursor:default;}',
].join('\n');

                 
                                                                                  
                                                                                         
                                                                                                                        
                           
                                                          
 

let cur               = null;

function isShown(el         )          {
  if (el.closest('#tut-root')) return false;
  const cs = getComputedStyle(el);
  return cs.display !== 'none' && cs.visibility !== 'hidden';
}

function resolve(s      , ctx             )              {
  const t = s.target;
  if (t === null) return null;
  let r              = null;
  try {
    if (typeof t === 'string') {
      const rs         = [];
      document.querySelectorAll(t).forEach((el) => {
        if (!isShown(el)) return;
        const b = el.getBoundingClientRect();
        rs.push({ x: b.left, y: b.top, w: b.width, h: b.height });
      });
      r = union(rs);
    } else r = t(ctx);
  } catch (_e) { r = null; }
  if (!r || !(r.w > 0) || !(r.h > 0)) return null;
  // Clip to the viewport; a target fully offscreen counts as missing.
  const vw = window.innerWidth, vh = window.innerHeight;
  const x0 = Math.max(0, r.x), y0 = Math.max(0, r.y);
  const x1 = Math.min(vw, r.x + r.w), y1 = Math.min(vh, r.y + r.h);
  return x1 > x0 && y1 > y0 ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : null;
}

function available(st       , i        )          {
  const s = st.steps[i];
  return s.target === null || resolve(s, st.ctx) !== null;
}

function layout(st       )       {
  const s = st.steps[st.idx];
  const vw = window.innerWidth, vh = window.innerHeight;
  const r0 = resolve(s, st.ctx);
  const cw = st.card.offsetWidth, ch = st.card.offsetHeight;
  let cx        , cy        ;
  if (!r0) {
    st.spot.classList.add('tut-none');
    st.spot.style.left = ''; st.spot.style.top = ''; st.spot.style.width = ''; st.spot.style.height = '';
    cx = (vw - cw) / 2; cy = (vh - ch) / 2;
    st.line.style.display = 'none';
  } else {
    const r = { x: r0.x - PAD, y: r0.y - PAD, w: r0.w + PAD * 2, h: r0.h + PAD * 2 };
    st.spot.classList.remove('tut-none');
    st.spot.style.left = r.x + 'px'; st.spot.style.top = r.y + 'px';
    st.spot.style.width = r.w + 'px'; st.spot.style.height = r.h + 'px';
    // Side with most free room after placing the card (negative = card would not fit).
    const room = {
      bottom: vh - (r.y + r.h) - GAP - ch, top: r.y - GAP - ch,
      right: vw - (r.x + r.w) - GAP - cw, left: r.x - GAP - cw,
    };
    let side                                      = 'bottom';
    let best = -Infinity;
    for (const k of ['bottom', 'top', 'right', 'left']         ) if (room[k] > best) { best = room[k]; side = k; }
    const mx = r.x + r.w / 2, my = r.y + r.h / 2;
    if (side === 'top') { cx = mx - cw / 2; cy = r.y - GAP - ch; }
    else if (side === 'bottom') { cx = mx - cw / 2; cy = r.y + r.h + GAP; }
    else if (side === 'left') { cx = r.x - GAP - cw; cy = my - ch / 2; }
    else { cx = r.x + r.w + GAP; cy = my - ch / 2; }
    cx = Math.max(MARGIN, Math.min(vw - cw - MARGIN, cx));
    cy = Math.max(MARGIN, Math.min(vh - ch - MARGIN, cy));
    // Arrow from the card edge nearest the target to the spotlight edge nearest the card.
    const ccx = cx + cw / 2, ccy = cy + ch / 2;
    const tx = Math.max(r.x, Math.min(r.x + r.w, ccx)), ty = Math.max(r.y, Math.min(r.y + r.h, ccy));
    const sx = Math.max(cx, Math.min(cx + cw, tx)), sy = Math.max(cy, Math.min(cy + ch, ty));
    const dx = tx - sx, dy = ty - sy, d = Math.hypot(dx, dy);
    if (d > 14) {
      const ex = tx - (dx / d) * 5, ey = ty - (dy / d) * 5;
      st.line.setAttribute('x1', String(sx)); st.line.setAttribute('y1', String(sy));
      st.line.setAttribute('x2', String(ex)); st.line.setAttribute('y2', String(ey));
      st.line.style.display = '';
    } else st.line.style.display = 'none';
  }
  st.card.style.left = Math.round(cx) + 'px';
  st.card.style.top = Math.round(cy) + 'px';
}

function signature(st       )         {
  const r = resolve(st.steps[st.idx], st.ctx);
  return st.idx + ':' + window.innerWidth + 'x' + window.innerHeight + ':' +
    (r ? Math.round(r.x) + ',' + Math.round(r.y) + ',' + Math.round(r.w) + ',' + Math.round(r.h) : '-');
}

function render(st       )       {
  const s = st.steps[st.idx];
  st.title.textContent = s.title;
  st.text.textContent = s.text;
  const list           = [];
  for (let i = 0; i < st.steps.length; i++) if (available(st, i)) list.push(i);
  const pos = Math.max(0, list.indexOf(st.idx));
  st.count.textContent = (pos + 1) + ' / ' + Math.max(1, list.length);
  st.prev.disabled = pos <= 0;
  st.next.textContent = pos >= list.length - 1 ? '完成 ✓' : '下一步 ▶';
  layout(st);
  st.sig = signature(st);
}

function go(st       , dir        )       {
  let i = st.idx + dir;
  while (i >= 0 && i < st.steps.length && !available(st, i)) i += dir;
  if (i >= st.steps.length) { finish(); return; }
  if (i < 0) return;
  st.idx = i;
  render(st);
}

function teardown(st       )       {
  cancelAnimationFrame(st.raf);
  window.removeEventListener('keydown', st.onKey, true);
  window.removeEventListener('keyup', st.onKey, true);
  window.removeEventListener('resize', st.onResize);
  st.root.remove();
}

function finish()       {
  const st = cur;
  if (!st) return;
  cur = null;
  try { localStorage.setItem(KEY + st.phase, '1'); } catch (_e) { /* storage unavailable */ }
  teardown(st);
  if (st.onDone) { try { st.onDone(); } catch (_e) { /* integrator callback */ } }
}

function ensureStyle()       {
  if (document.getElementById('tut-style')) return;
  const el = document.createElement('style');
  el.id = 'tut-style';
  el.textContent = CSS;
  document.head.appendChild(el);
}

export function tutorialSeen(phase                     )          {
  try { return localStorage.getItem(KEY + phase) === '1'; } catch (_e) { return false; }
}

export function isTutorialOpen()          { return cur !== null; }

export function startTutorial(phase                     , ctx             , onDone             )       {
  if (cur) { const old = cur; cur = null; teardown(old); }
  ensureStyle();
  const NS = 'http://www.w3.org/2000/svg';
  const root = document.createElement('div'); root.id = 'tut-root';
  root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true');
  const block = document.createElement('div'); block.className = 'tut-block';
  const spot = document.createElement('div'); spot.className = 'tut-spot tut-none';
  const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('class', 'tut-arrow');
  const defs = document.createElementNS(NS, 'defs');
  const marker = document.createElementNS(NS, 'marker');
  marker.setAttribute('id', 'tut-head'); marker.setAttribute('viewBox', '0 0 10 10');
  marker.setAttribute('refX', '7'); marker.setAttribute('refY', '5');
  marker.setAttribute('markerWidth', '4'); marker.setAttribute('markerHeight', '4');
  marker.setAttribute('orient', 'auto');
  const head = document.createElementNS(NS, 'path');
  head.setAttribute('d', 'M0,0 L10,5 L0,10 z'); head.setAttribute('fill', '#f2c230');
  marker.appendChild(head); defs.appendChild(marker); svg.appendChild(defs);
  const line = document.createElementNS(NS, 'line')                  ;
  line.setAttribute('stroke', '#f2c230'); line.setAttribute('stroke-width', '4');
  line.setAttribute('stroke-linecap', 'round'); line.setAttribute('marker-end', 'url(#tut-head)');
  line.style.filter = 'drop-shadow(2px 2px 0 #111)';
  line.style.display = 'none';
  svg.appendChild(line);

  const card = document.createElement('div'); card.className = 'tut-card';
  const acc = document.createElement('div'); acc.className = 'tut-acc';
  for (let i = 0; i < 3; i++) acc.appendChild(document.createElement('i'));
  const title = document.createElement('div'); title.className = 'tut-title';
  const text = document.createElement('div'); text.className = 'tut-text';
  const foot = document.createElement('div'); foot.className = 'tut-foot';
  const count = document.createElement('span'); count.className = 'tut-count';
  const skip = document.createElement('button'); skip.className = 'tut-skip'; skip.textContent = '跳过教程';
  const prev = document.createElement('button'); prev.className = 'tut-prev'; prev.textContent = '◀ 上一步';
  const next = document.createElement('button'); next.className = 'tut-next'; next.textContent = '下一步 ▶';
  for (const b of [skip, prev, next]) b.type = 'button';
  foot.append(count, skip, prev, next);
  card.append(acc, title, text, foot);
  root.append(block, spot, svg, card);

  // Swallow pointer/mouse/wheel/touch events so nothing reaches the game underneath.
  for (const ev of ['pointerdown', 'pointerup', 'pointermove', 'mousedown', 'mouseup', 'mousemove', 'click', 'dblclick', 'contextmenu', 'wheel', 'touchstart', 'touchmove', 'touchend']) {
    root.addEventListener(ev, (e) => {
      e.stopPropagation();
      if (ev === 'contextmenu' || ev === 'wheel') e.preventDefault();
    }, { passive: false });
  }

  const st        = {
    steps: phase === 'deploy' ? DEPLOY : BATTLE, idx: 0, ctx, phase, onDone,
    root, spot, card, line, title, text, count, prev, next, raf: 0, sig: '',
    onKey: (e               ) => {
      // Capture phase on window: keep every key (Space, shortcuts) away from the game while open.
      e.stopPropagation();
      if (e.type !== 'keydown') return;
      if (e.key === 'ArrowRight' || e.key === 'Enter') { e.preventDefault(); go(st, 1); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); go(st, -1); }
      else if (e.key === 'Escape') { e.preventDefault(); finish(); }
      else if (e.key === ' ' || e.key === 'Tab') e.preventDefault();
    },
    onResize: () => { if (cur === st) layout(st); },
  };
  next.addEventListener('click', () => go(st, 1));
  prev.addEventListener('click', () => go(st, -1));
  skip.addEventListener('click', () => finish());

  document.body.appendChild(root);
  window.addEventListener('keydown', st.onKey, true);
  window.addEventListener('keyup', st.onKey, true);
  window.addEventListener('resize', st.onResize);
  cur = st;
  render(st);
  // Follow targets that move (camera pan, dock reflow, late-rendered buttons) without a resize event.
  const tick = () => {
    if (cur !== st) return;
    const sig = signature(st);
    if (sig !== st.sig) { st.sig = sig; layout(st); }
    st.raf = requestAnimationFrame(tick);
  };
  st.raf = requestAnimationFrame(tick);
}
