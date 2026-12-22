{
const $ = id => document.getElementById(id);
const TAU = Math.PI * 2;
const LILAC = '#beacef', PURPLE = '#502fa3', BLACK = '#0b0a0f';

/* ---------- animation loop: only draws scenes that are on screen ---------- */
let moving = !matchMedia('(prefers-reduced-motion: reduce)').matches;
const scenes = [];
const watcher = new IntersectionObserver(es => es.forEach(e => {
  const s = scenes.find(s => s.el === e.target); s.seen = e.isIntersecting;
}), {rootMargin: '80px'});
function scene(el, draw) {
  const s = {el, draw, seen: false, dirty: true, t: 0};
  if (el.getContext) {
    s.c = el.getContext('2d');
    const size = () => {
      const r = Math.min(devicePixelRatio || 1, 2);
      s.w = el.clientWidth; s.h = el.clientHeight;
      el.width = s.w * r; el.height = s.h * r; s.c.setTransform(r, 0, 0, r, 0, 0); s.dirty = true;
    };
    s.sizer = new ResizeObserver(size); s.sizer.observe(el); size();
  }
  scenes.push(s); watcher.observe(el); return s;
}
let last = 0;
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  for (const s of scenes) if (s.seen && (moving || s.dirty)) {
    const step = moving ? dt : 0; s.t += step; s.dirty = false; s.draw(s, step);
  }
  requestAnimationFrame(frame);
}
const showMotion = () => $('motion').textContent = moving ? 'Pause motion' : 'Play motion';
$('motion').onclick = () => { moving = !moving; showMotion(); };
showMotion();

/* turn a canvas by dragging sideways */
function drag(el, move) {
  let x = null;
  el.addEventListener('pointerdown', e => { x = e.clientX; el.setPointerCapture(e.pointerId); });
  el.addEventListener('pointermove', e => { if (x !== null) { move(e.clientX - x); x = e.clientX; } });
  for (const n of ['pointerup', 'pointercancel']) el.addEventListener(n, () => x = null);
}
/* a shaded ball, drawn once and reused */
function ball(light, mid, dark) {
  const b = document.createElement('canvas'); b.width = b.height = 96;
  const c = b.getContext('2d'), g = c.createRadialGradient(34, 30, 3, 48, 48, 46);
  g.addColorStop(0, light); g.addColorStop(.45, mid); g.addColorStop(1, dark);
  c.fillStyle = g; c.beginPath(); c.arc(48, 48, 46, 0, TAU); c.fill(); return b;
}
const balls = {white: ball('#ffffff', '#d9d3ea', '#5d5670'), lilac: ball('#f0eafc', '#a189e2', '#371f74'),
  purple: ball('#bbabe6', '#6541bb', '#20104c'), dim: ball('#544978', '#302651', '#140e22')};
const stamp = (c, b, x, y, r) => c.drawImage(b, x - r, y - r, r * 2, r * 2);

/* ---------- hero: DNA helix ---------- */
let spin = 0;
const helix = scene($('helix'), (s, dt) => {
  const {c, w, h} = s, small = w < 800; spin += dt * .35;
  c.fillStyle = BLACK; c.fillRect(0, 0, w, h);
  const len = small ? Math.hypot(w, 420) * 1.15 : Math.hypot(w * .5, h) * 1.25;
  const R = small ? Math.min(74, w * .19) : Math.min(150, w * .105), rise = R * .3;
  const n = 2 * Math.ceil(len / rise / 2) + 20, cx = small ? w * .55 : w * .73, cy = small ? Math.min(w * .5, 210) : h * .5;
  const tilt = small ? 1.08 : .5, ct = Math.cos(tilt), st = Math.sin(tilt), shapes = [];
  const place = (a, u) => { // right-handed helix: front strands climb to the right
    const X = R * Math.cos(a), D = -Math.sin(a), k = 1 + D * .13;
    return {x: cx + (X * k) * ct + u * st, y: cy + (X * k) * st - u * ct, d: D, k};
  };
  for (let i = 0; i < n; i++) {
    const u = (i - n / 2) * rise, a = i * TAU / 10.5 + spin, p = place(a, u), q = place(a + 2.5, u);
    shapes.push({z: (p.d + q.d) / 2, p, q}, {z: p.d + .05, b: p, strand: 0}, {z: q.d + .05, b: q, strand: 1});
    for (const [k, o] of [[0, 0], [1, 2.5]]) { const m = place(a + o + TAU / 21, u + rise / 2); shapes.push({z: m.d, b: m, strand: k, half: true}); }
  }
  shapes.sort((a, b) => a.z - b.z);
  for (const o of shapes) {
    const f = (o.z + 1) / 2; c.globalAlpha = .32 + .68 * f;
    if (o.b) stamp(c, o.strand ? balls.lilac : balls.white, o.b.x, o.b.y, R * (o.half ? .125 : .16) * o.b.k * (.8 + .3 * f));
    else {
      const {p, q} = o, mx = (p.x + q.x) / 2, my = (p.y + q.y) / 2; c.lineCap = 'round'; c.lineWidth = R * .06;
      c.strokeStyle = '#8f86a8'; c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(mx, my); c.stroke();
      c.strokeStyle = '#684db6'; c.beginPath(); c.moveTo(mx, my); c.lineTo(q.x, q.y); c.stroke();
    }
  }
  c.globalAlpha = 1;
});
drag($('helix'), d => { spin += d * .012; helix.dirty = true; });

/* ---------- BioNova: concept smartwatch ---------- */
const bump = (x, at, wide, tall) => tall * Math.exp(-(((x - at) / wide) ** 2));
const beat = p => bump(p, .2, .035, 9) - bump(p, .315, .012, 9) + bump(p, .345, .013, 58) - bump(p, .378, .014, 17) + bump(p, .58, .055, 14);
let screen = 0, picked = false, since = 0;
const layers = [...$('watch').querySelectorAll('[data-s]')], tabs = [...$('screens').children];
const watch = scene($('watch'), (s, dt) => {
  since += dt; if (!picked && since > 5) { screen = (screen + 1) % 3; since = 0; show(); }
  if (screen === 0) {
    const d = new Date(), a = (d.getSeconds() + d.getMilliseconds() / 1000) / 60 * TAU;
    $('clock').textContent = d.toLocaleTimeString([], {hour: 'numeric', minute: '2-digit'}).replace(/\s?[AP]M/i, '');
    $('day').textContent = d.toLocaleDateString([], {weekday: 'long'});
    $('sec').setAttribute('d', `M180 182A98 98 0 ${a > Math.PI ? 1 : 0} 1 ${180 + 98 * Math.sin(a)} ${280 - 98 * Math.cos(a)}`);
  } else if (screen === 1) {
    let d = ''; const y = x => 288 - beat((((x / 150 + s.t * 1.2) % 1) + 1) % 1);
    for (let x = 64; x <= 262; x += 1.5) d += (d ? 'L' : 'M') + x + ' ' + y(x).toFixed(1);
    $('ecg').setAttribute('d', d); $('ecgdot').setAttribute('cx', 262); $('ecgdot').setAttribute('cy', y(262));
  } else {
    const p = (s.t / 8) % 1, r = .5 - .5 * Math.cos(p * TAU);
    $('b1').setAttribute('r', 38 + 48 * r); $('b2').setAttribute('r', 30 + 32 * r); $('b3').setAttribute('r', 22 + 14 * r);
    $('breath').textContent = p < .5 ? 'Breathe in' : 'Breathe out';
  }
});
function show() {
  layers.forEach((l, i) => l.style.display = i === screen ? '' : 'none');
  tabs.forEach((b, i) => b.setAttribute('aria-pressed', i === screen)); watch.dirty = true;
}
tabs.forEach((b, i) => b.onclick = () => { screen = i; picked = true; show(); });
$('watch').onclick = () => { screen = (screen + 1) % 3; picked = true; show(); };
$('watch').onpointermove = e => {
  if (!moving || e.pointerType !== 'mouse') return; const r = $('watch').getBoundingClientRect();
  $('watch').style.transform = `rotateY(${((e.clientX - r.left) / r.width - .5) * 26}deg) rotateX(${(.5 - (e.clientY - r.top) / r.height) * 16}deg)`;
};
$('watch').onpointerleave = () => $('watch').style.transform = '';
show();

/* ---------- rover with rocker-bogie suspension ---------- */
let rocks = [{x: 9.5, h: .85, w: 1.1}, {x: 14.5, h: .5, w: .8}, {x: 19, h: 1.05, w: 1.35}], travel = 0, part = '';
const ground = x => .16 * Math.sin(x * .55) + .09 * Math.sin(x * 1.37 + 1)
  + rocks.reduce((m, r) => { const u = (x - r.x) / r.w; return Math.abs(u) < 1 ? Math.max(m, r.h * Math.sqrt(1 - u * u)) : m; }, 0);
const axle = x => { let m = -9; for (let d = -1; d <= 1.001; d += .1) m = Math.max(m, ground(x + d) + Math.sqrt(Math.max(0, 1 - d * d))); return m; };
const rover = scene($('rover'), (s, dt) => {
  const {c, w, h} = s, r = s.r = Math.min(h * .098, w * .062), base = s.base = h * .8, home = s.home = w / r * .43;
  travel += dt * $('speed').value / 100 * 3.6;
  while (rocks.length && rocks[0].x < travel - 3) rocks.shift();
  const far = rocks.length ? Math.max(...rocks.map(k => k.x)) : travel;
  if (far < travel + w / r) rocks.push({x: Math.max(far, travel + w / r) + 3 + Math.random() * 5, h: .35 + Math.random() * .75, w: .8 + Math.random() * .7});
  rocks.sort((a, b) => a.x - b.x);
  const P = (x, y) => [(x - travel) * r, base - y * r], line = (a, wide, col) => { c.strokeStyle = col; c.lineWidth = wide * r; c.lineCap = c.lineJoin = 'round'; c.beginPath(); a.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](...P(...p))); c.stroke(); };
  c.fillStyle = PURPLE; c.fillRect(0, 0, w, h);
  c.fillStyle = '#8166c4'; c.beginPath(); c.arc(w * .84, h * .2, h * .1, 0, TAU); c.fill();
  for (const [col, y, amp, k, f] of [['#6243b2', .5, .11, .12, .006], ['#41248c', .62, .08, .3, .011]]) {
    c.fillStyle = col; c.beginPath(); c.moveTo(0, h);
    for (let x = 0; x <= w + 8; x += 8) { const q = x + travel * r * k; c.lineTo(x, h * y - h * amp * (Math.sin(q * f) + .5 * Math.sin(q * f * 2.3 + 2))); }
    c.lineTo(w, h); c.fill();
  }
  const X = travel + home, wx = [X - 2.6, X - .1, X + 2.6], wy = wx.map(axle);
  const mid = [(wx[0] + wx[1]) / 2, (wy[0] + wy[1]) / 2 + 1.05];                       // bogie pivot
  const t = .52, pv = [mid[0] + (wx[2] - mid[0]) * t, mid[1] + (wy[2] + .35 - mid[1]) * t + 1.05]; // body pivot
  const tilt = Math.atan2(wy[2] + .7 - mid[1], wx[2] - mid[0]) * .5;
  const B = (x, y) => [pv[0] + x * Math.cos(tilt) - y * Math.sin(tilt), pv[1] + x * Math.sin(tilt) + y * Math.cos(tilt)];
  const poly = (a, col) => { c.fillStyle = col; c.beginPath(); a.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](...P(...B(...p)))); c.closePath(); c.fill(); };
  const cam = part === 'camera', whl = part === 'wheels';
  c.globalAlpha = part ? .55 : 1;
  poly([[-2.1, -.25], [1.9, -.25], [2.15, .1], [2.15, .75], [-2.1, .75]], BLACK); poly([[-2.3, .75], [2.3, .75], [2.3, .93], [-2.3, .93]], '#fff');
  poly([[-1.8, .05], [1.7, .05], [1.7, .17], [-1.8, .17]], '#4a4458');
  line([B(1.5, .9), B(1.5, 3)], .17, '#fff'); line([B(-1.7, .9), B(-1.7, 2.1)], .06, '#fff');
  c.globalAlpha = part && !cam ? .55 : 1;
  poly([[.95, 2.95], [2.2, 2.95], [2.2, 3.65], [.95, 3.65]], cam ? '#fff' : BLACK);
  for (const x of [1.4, 1.9]) { const [a, b] = P(...B(x, 3.3)); c.fillStyle = cam ? PURPLE : LILAC; c.beginPath(); c.arc(a, b, r * .16, 0, TAU); c.fill(); }
  c.globalAlpha = part ? .55 : 1;
  line([[wx[0], wy[0]], [mid[0] - .7, mid[1]], [mid[0] + .7, mid[1]], [wx[1], wy[1]]], .2, '#19122a');
  line([mid, pv, [wx[2] - .5, wy[2] + 1.3], [wx[2], wy[2]]], .24, '#19122a');
  for (const p of [mid, pv]) { c.fillStyle = '#fff'; c.beginPath(); c.arc(...P(...p), r * .15, 0, TAU); c.fill(); }
  c.globalAlpha = part && !whl ? .55 : 1;
  wx.forEach((x, i) => {
    const [a, b] = P(x, wy[i]); c.save(); c.translate(a, b); c.rotate(x);
    c.fillStyle = BLACK; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill();
    c.strokeStyle = whl ? '#fff' : LILAC; c.lineWidth = r * .2; c.beginPath(); c.arc(0, 0, r * .86, 0, TAU); c.stroke();
    c.lineWidth = r * .09; for (let k = 0; k < 24; k++) { const q = k / 24 * TAU; c.beginPath(); c.moveTo(Math.cos(q) * r * .84, Math.sin(q) * r * .84); c.lineTo(Math.cos(q + .1) * r, Math.sin(q + .1) * r); c.stroke(); }
    c.lineWidth = r * .13; for (let k = 0; k < 6; k++) { const q = k / 6 * TAU; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(Math.cos(q + .5) * r * .5, Math.sin(q + .5) * r * .5, Math.cos(q) * r * .8, Math.sin(q) * r * .8); c.stroke(); }
    c.fillStyle = '#fff'; c.beginPath(); c.arc(0, 0, r * .17, 0, TAU); c.fill(); c.restore();
  });
  c.globalAlpha = 1; c.fillStyle = BLACK; c.beginPath(); c.moveTo(0, h);
  for (let x = 0; x <= w + 2; x += 2) c.lineTo(x, base - ground(travel + x / r) * r);
  c.lineTo(w, h); c.fill();
  if (part) {
    const [x, y] = cam ? P(...B(1.6, 4.1)) : P(wx[1], -1); c.font = '600 17px Figtree,sans-serif'; c.textAlign = 'center'; c.fillStyle = '#fff'; c.fillText(cam ? 'Camera case' : 'Wheels', x, y);
  }
});
const drop = x => { rocks.push({x, h: .55 + Math.random() * .55, w: .85 + Math.random() * .5}); rocks.sort((a, b) => a.x - b.x); rover.dirty = true; };
$('rover').onclick = e => { const x = travel + e.offsetX / rover.r; if (Math.abs(x - travel - rover.home) > 4.6) drop(x); else drop(travel + rover.home + 5); };
$('rock').onclick = () => drop(travel + rover.home + 5);
const parts = [...document.querySelectorAll('.part')];
parts.forEach(b => { b.setAttribute('aria-pressed', false); b.onclick = () => { part = part === b.dataset.p ? '' : b.dataset.p; parts.forEach(x => x.setAttribute('aria-pressed', x.dataset.p === part)); rover.dirty = true; }; });

/* ---------- AAV capsid: 60 proteins in icosahedral symmetry ---------- */
const G = (1 + Math.sqrt(5)) / 2, unit = v => { const l = Math.hypot(...v); return v.map(a => a / l); }, add = (...v) => v[0].map((_, i) => v.reduce((t, a) => t + a[i], 0));
const corners = []; for (const a of [-1, 1]) for (const b of [-G, G]) corners.push(unit([0, a, b]), unit([a, b, 0]), unit([b, 0, a]));
const near = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 1.1, beads = [], sites = [];
corners.forEach((a, i) => { beads.push({v: a, r: .15, b: 'dim', k: .93}); corners.forEach((b, j) => { if (j <= i || !near(a, b)) return;
  beads.push({v: unit(add(a, b)), r: .16, b: 'dim', k: .93});
  corners.forEach((d, k) => { if (k <= j || !near(a, d) || !near(b, d)) return; const m = add(a, b, d); sites.push(unit(m));
    for (const t of [a, b, d]) { beads.push({v: unit(add(m, t.map(q => q * .95))), r: .17, b: 'lilac', k: 1.03}, {v: unit(add(m, t.map(q => q * 3.1))), r: .15, b: 'purple', k: .98}); } }); }); });
const order = sites.map((_, i) => (i * 7) % sites.length); let bound = [], turn = .4;
const capsid = scene($('capsid'), (s, dt) => {
  const {c, w, h} = s, R = w * .29, cx = w / 2, cy = h / 2; turn += dt * .28; c.clearRect(0, 0, w, h);
  const ca = Math.cos(turn), sa = Math.sin(turn), cb = Math.cos(.42), sb = Math.sin(.42);
  const rot = ([x, y, z]) => { const X = x * ca + z * sa, Z = z * ca - x * sa; return [X, y * cb - Z * sb, y * sb + Z * cb]; };
  const all = beads.map(b => ({b, p: rot(b.v), k: b.k})).map(o => ({...o, z: o.p[2] * o.k}));
  all.push({core: true, z: -.05});
  for (const a of bound) { a.far += (0 - a.far) * (moving ? 1 - Math.exp(-dt * 3) : 1); const p = rot(sites[a.site]); all.push({y: a, p, z: p[2] * 1.3}); }
  all.sort((a, b) => a.z - b.z);
  for (const o of all) {
    if (o.core) { c.fillStyle = '#19122a'; c.beginPath(); c.arc(cx, cy, R * .97, 0, TAU); c.fill(); continue; }
    if (o.b) { c.globalAlpha = .45 + .55 * (o.p[2] + 1) / 2; stamp(c, balls[o.b.b], cx + o.p[0] * R * o.k, cy + o.p[1] * R * o.k, R * o.b.r * (1 + o.p[2] * .1)); c.globalAlpha = 1; continue; }
    const base = R * (1.16 + o.y.far), X = cx + o.p[0] * base, Y = cy + o.p[1] * base, len = R * .3, flat = Math.max(.35, Math.hypot(o.p[0], o.p[1]));
    c.save(); c.translate(X, Y); c.rotate(Math.atan2(o.p[1], o.p[0]) + Math.PI / 2); c.scale(1, flat); // tip touches the shell, stem points outward
    c.globalAlpha = Math.max(0, 1 - o.y.far / 1.6) * (.45 + .55 * (o.p[2] + 1) / 2); c.lineCap = c.lineJoin = 'round';
    for (const [col, lw] of [[BLACK, .15], ['#fff', .085]]) { c.strokeStyle = col; c.lineWidth = R * lw; c.beginPath(); c.moveTo(-len * .55, 0); c.lineTo(0, -len * .55); c.lineTo(len * .55, 0); c.moveTo(0, -len * .55); c.lineTo(0, -len * 1.35); c.stroke(); }
    c.restore();
  }
  c.globalAlpha = 1;
});
drag($('capsid'), d => { turn += d * .01; capsid.dirty = true; });
const count = () => { const n = bound.length; capsid.dirty = true; $('addab').disabled = n >= 20;
  $('abnote').textContent = n ? `${n} ${n === 1 ? 'antibody is' : 'antibodies are'} attached. When enough of the right ones bind, the virus can’t deliver its gene.` : 'No antibodies are attached, so the virus is free to reach a cell and deliver its gene.'; };
const attach = far => { if (bound.length < 20) bound.push({site: order[bound.length], far}); count(); };
$('addab').onclick = () => attach(1.4); $('clearab').onclick = () => { bound = []; count(); };
for (let i = 0; i < 6; i++) attach(0);

/* ---------- held-out study, as people out of a hundred ---------- */
const held = [[24.9, 72.4], [75.2, 25.3]], people = [...Array(100).keys()];
for (const id of ['pd', 'ad']) $(id).innerHTML = '<i></i>'.repeat(100);
const holds = [...$('hold').children], hide = k => {
  holds.forEach((b, i) => b.setAttribute('aria-pressed', i === k));
  [['pn', 'pd'], ['an', 'ad']].forEach(([n, d], j) => { const v = held[k][j]; $(n).textContent = v + '%';
    people.forEach(i => { const dot = $(d).children[i]; dot.style.transitionDelay = i * 5 + 'ms'; dot.classList.toggle('on', i < Math.round(v)); }); });
};
holds.forEach((b, i) => b.onclick = () => hide(i)); hide(0);

/* ---------- antibodies by age ---------- */
const ages = [['Newborns, 2 days or under', 5, 7, 'Newborns carry antibodies passed on by their mothers. This group is only seven babies.'], ['Ages 2 to 3', 0, 7, 'By age two or three, the mother’s antibodies have faded. None of these seven children had any.'],
  ['Healthy children', 38, 107, 'Children start meeting the virus in everyday life, and about a third have antibodies.'], ['Adults 19 to 90', 122, 163, 'After years of exposure, about three in four adults have antibodies.']];
$('age').innerHTML = ages.map(([n, k, t]) => `<button type="button"><strong>${(k / t * 100).toFixed(k ? 1 : 0)}%</strong><i style="height:${Math.max(3, k / t * 340)}px"></i><span>${n}<br>${k} of ${t}</span></button>`).join('');
const bars = [...$('age').children], pickAge = k => { bars.forEach((b, i) => b.setAttribute('aria-pressed', i === k)); $('agenote').textContent = ages[k][3]; };
bars.forEach((b, i) => b.onclick = () => pickAge(i)); pickAge(3);

/* ---------- superposition ---------- */
const waves = scene($('waves'), s => {
  const {c, w, h} = s, p = $('phase').value * TAU / 360, f = $('freq').value / 100, A = h * .2, k = TAU * Math.max(1.5, w / 380) / w;
  const one = x => A * Math.sin(k * x - s.t * 1.6), two = x => A * Math.sin(k * f * x - s.t * 1.6 * f + p);
  c.clearRect(0, 0, w, h);
  const trace = (fn, col, lw) => { c.strokeStyle = col; c.lineWidth = lw; c.lineJoin = 'round'; c.beginPath(); for (let x = -4; x <= w + 4; x += 3) c.lineTo(x, h / 2 - fn(x)); c.stroke(); };
  trace(one, '#bbabe6', 2.5); trace(two, '#e8e0f9', 2.5); trace(x => one(x) + two(x), '#fff', 7);
});
for (const id of ['phase', 'freq']) $(id).addEventListener('input', () => waves.dirty = true);
drag($('waves'), d => { $('phase').value = ((+$('phase').value + d * .8) % 360 + 360) % 360; waves.dirty = true; });

$('copy').onclick = async () => { try { await navigator.clipboard.writeText('selenaak@uw.edu'); $('copy').textContent = 'Copied'; } catch { $('copy').textContent = 'Copy didn’t work'; } setTimeout(() => $('copy').textContent = 'Copy email', 2000); };
document.fonts?.ready.then(() => scenes.forEach(s => s.dirty = true));
requestAnimationFrame(frame);
}
