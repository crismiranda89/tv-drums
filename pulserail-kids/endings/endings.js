/* Pulse Rail Kids: end-of-song celebration previews (K24 review). Shared: canvas, scenery, Boppers, particles, sound, result card.
   Each ending page calls E.setup({ id, title, blurb, next, card, start(), music(at), frame(t, dt) }).
   ?t=6.5 freezes the scene at 6.5 s (no sound) for screenshots. */
'use strict';
const E = (() => {
  const TV = /Tizen|Web0S|webOS|SMART-TV|SmartTV|NetCast|HbbTV|BRAVIA|VIDAA|AFT[A-Z]|CrKey|GoogleTV|Android TV/i.test(navigator.userAgent);
  const cv = document.getElementById('cv'), ctx = cv.getContext('2d');
  const E = { ctx, TV, W: 1, H: 1, S: 1, hy: 1, portrait: false };
  let DPR = 1;

  // ---------- maths & colour ----------
  const lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const ease = t => t <= 0 ? 0 : t >= 1 ? 1 : 1 - Math.pow(1 - t, 3);
  const easeBack = t => { t = clamp(t); const c = 1.9; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
  const HX = {}; const hex = c => HX[c] || (HX[c] = c[0] === '#' ? [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)) : c.match(/\d+/g).slice(0, 3).map(Number));
  const mix = (a, b, t) => { const A = hex(a), B = hex(b); return 'rgb(' + Math.round(lerp(A[0], B[0], t)) + ',' + Math.round(lerp(A[1], B[1], t)) + ',' + Math.round(lerp(A[2], B[2], t)) + ')'; };
  const shade = (c, k) => k < 0 ? mix(c, '#000000', -k) : mix(c, '#ffffff', k);
  const seeded = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
  Object.assign(E, { lerp, clamp, ease, easeBack, mix, shade, seeded, rand: Math.random });

  // ---------- scenery (same world as the game: sunny forest road with a candy kerb) ----------
  const SKY = { day: ['#4fb0ff', '#c8ecff'], sunset: ['#5a4fc4', '#ffb08a'], night: ['#0b1040', '#2f2c78'] };
  const LAND = {
    day:    { far: '#a3dcb0', near: '#6fcf7f', grass: '#5cc66a', road: '#ddd2f2', tree: '#2f9e55', tree2: '#48b968', trunk: '#8a5a3b', kerb: '#ff5a7a' },
    sunset: { far: '#a47db8', near: '#6b9a72', grass: '#4f9a5c', road: '#cdaecd', tree: '#2e6f4f', tree2: '#3f8a5a', trunk: '#5e3b2e', kerb: '#e8506e' },
    night:  { far: '#2b3170', near: '#1f3a5a', grass: '#1c3f4a', road: '#3e3d78', tree: '#12304a', tree2: '#1a3d52', trunk: '#2a2440', kerb: '#8a3a6a' },
  };
  let trees = [], hills = [];
  function buildScenery() {
    const { W, H, hy, S } = E, r = seeded(11); trees = [];
    const rw = W * (E.portrait ? 0.46 : 0.3);
    for (const side of [-1, 1]) for (let i = 0; i < 11; i++) {   // far row along the horizon
      const x = W / 2 + side * (W * 0.05 + i * W * 0.05 + r() * W * 0.02); trees.push({ x, y: hy + S * (2 + r() * 6), s: S * (26 + r() * 16), v: r() < 0.5 });
    }
    for (const side of [-1, 1]) for (let i = 0; i < 4; i++) {    // a few big ones nearer, outside the road
      const u = 0.18 + i * 0.2, y = lerp(hy, E.H, u), edge = lerp(W * 0.012, rw, u);
      trees.push({ x: W / 2 + side * (edge + S * 60 + r() * W * 0.06 + u * W * 0.08), y, s: S * (40 + u * 90), v: r() < 0.5 });
    }
    trees.sort((a, b) => a.y - b.y);
    hills = [0, 1].map(k => { const ph = r() * 6, pts = []; for (let i = 0; i <= 24; i++) { const x = i / 24 * W; pts.push([x, hy - H * (k ? 0.025 : 0.075) - Math.sin(i * 0.55 + ph) * H * 0.025 - Math.sin(i * 1.3 + ph) * H * 0.01]); } return pts; });
    E.roadW = rw;
  }
  function sky(k = 0, mode = 'sunset') {
    const T = SKY[mode], g = ctx.createLinearGradient(0, 0, 0, E.hy);
    g.addColorStop(0, mix(SKY.day[0], T[0], k)); g.addColorStop(1, mix(SKY.day[1], T[1], k));
    ctx.fillStyle = g; ctx.fillRect(0, 0, E.W, E.hy + 4);
  }
  function landCol(k, mode) { const A = LAND.day, B = LAND[mode], o = {}; for (const n in A) o[n] = mix(A[n], B[n], k); return o; }
  function land(k = 0, mode = 'sunset') {
    const { W, H, hy, S } = E, C = landCol(k, mode);
    hills.forEach((pts, i) => { ctx.fillStyle = i ? C.near : C.far; ctx.beginPath(); ctx.moveTo(0, hy + 2); pts.forEach(p => ctx.lineTo(p[0], p[1])); ctx.lineTo(W, hy + 2); ctx.fill(); });
    ctx.fillStyle = C.grass; ctx.fillRect(0, hy, W, H - hy);
    const rw = E.roadW, top = W * 0.012;
    ctx.fillStyle = C.road; ctx.beginPath(); ctx.moveTo(W / 2 - top, hy); ctx.lineTo(W / 2 + top, hy); ctx.lineTo(W / 2 + rw, H); ctx.lineTo(W / 2 - rw, H); ctx.fill();
    const N = 16, white = mix('#ffffff', LAND[mode].road, k * 0.6);
    for (const side of [-1, 1]) for (let i = 0; i < N; i++) {   // candy kerb
      const u0 = Math.pow(i / N, 1.7), u1 = Math.pow((i + 1) / N, 1.7);
      const x0 = W / 2 + side * lerp(top, rw, u0), x1 = W / 2 + side * lerp(top, rw, u1), y0 = lerp(hy, H, u0), y1 = lerp(hy, H, u1);
      const w0 = lerp(S, W * 0.03, u0), w1 = lerp(S, W * 0.03, u1);
      ctx.fillStyle = i % 2 ? white : C.kerb; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.lineTo(x1 + side * w1, y1); ctx.lineTo(x0 + side * w0, y0); ctx.fill();
    }
    for (const t of trees) {
      ctx.fillStyle = C.trunk; ctx.fillRect(t.x - t.s * 0.12, t.y - t.s * 0.9, t.s * 0.24, t.s * 0.9);
      ctx.fillStyle = t.v ? C.tree2 : C.tree; circ(t.x, t.y - t.s * 1.5, t.s * 0.75); circ(t.x - t.s * 0.42, t.y - t.s * 1.05, t.s * 0.5); circ(t.x + t.s * 0.42, t.y - t.s * 1.05, t.s * 0.5);
      ctx.fillStyle = 'rgba(255,255,255,' + (0.18 * (1 - k)) + ')'; circ(t.x - t.s * 0.25, t.y - t.s * 1.75, t.s * 0.25);
    }
    return C;
  }
  function circ(x, y, r) { ctx.beginPath(); ctx.arc(x, y, Math.max(0.1, r), 0, Math.PI * 2); ctx.fill(); }
  function ellipse(x, y, rx, ry, rot = 0) { ctx.beginPath(); ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot, 0, Math.PI * 2); ctx.fill(); }
  function starPath(x, y, R, r, rot = -Math.PI / 2, n = 5) { ctx.beginPath(); for (let i = 0; i < n * 2; i++) { const a = rot + i * Math.PI / n, q = i % 2 ? r : R; i ? ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q) : ctx.moveTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } ctx.closePath(); }
  const GL = {};
  function glowSprite(c) {
    if (GL[c]) return GL[c];
    const g = document.createElement('canvas'); g.width = g.height = 64; const x = g.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    const [r, gg, b] = hex(c); gr.addColorStop(0, 'rgba(' + r + ',' + gg + ',' + b + ',1)'); gr.addColorStop(0.35, 'rgba(' + r + ',' + gg + ',' + b + ',.45)'); gr.addColorStop(1, 'rgba(' + r + ',' + gg + ',' + b + ',0)');
    x.fillStyle = gr; x.fillRect(0, 0, 64, 64); return (GL[c] = g);
  }
  function glow(x, y, size, c, a = 1) { ctx.globalAlpha = a; ctx.drawImage(glowSprite(c), x - size / 2, y - size / 2, size, size); ctx.globalAlpha = 1; }
  function sun(x, y, r, k = 0, face = true) {
    glow(x, y, r * 5, mix('#fff3a0', '#ffb070', k), 0.75);
    ctx.fillStyle = mix('#fff27a', '#ffb15c', k); circ(x, y, r);
    if (face) { ctx.fillStyle = 'rgba(150,80,20,.75)'; circ(x - r * 0.3, y - r * 0.1, r * 0.09); circ(x + r * 0.3, y - r * 0.1, r * 0.09);
      ctx.strokeStyle = 'rgba(150,80,20,.75)'; ctx.lineWidth = r * 0.08; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(x, y + r * 0.05, r * 0.32, 0.2 * Math.PI, 0.8 * Math.PI); ctx.stroke();
      ctx.fillStyle = 'rgba(255,120,120,.35)'; circ(x - r * 0.5, y + r * 0.2, r * 0.14); circ(x + r * 0.5, y + r * 0.2, r * 0.14); }
  }
  function cloud(x, y, s, a = 1) { ctx.globalAlpha = a; ctx.fillStyle = '#ffffff'; circ(x, y, s); circ(x - s * 1.1, y + s * 0.3, s * 0.7); circ(x + s * 1.1, y + s * 0.3, s * 0.75); ctx.fillRect(x - s * 1.1, y + s * 0.3, s * 2.2, s * 0.7); ctx.globalAlpha = 1; }

  // ---------- Boppers (the round friends from the game). y = feet ----------
  const BOP = ['#ff6fae', '#5ec8ff', '#ffd34d', '#9b7bff', '#5fe08a', '#ff9a5a'];
  function bopper(x, y, r, col, o = {}) {
    const sq = o.squash || 0, arms = o.arms || 0, lx = o.lookX || 0, ly = o.lookY || 0, dim = o.dim || 0;
    const c = dim ? mix(col, '#1c2260', dim) : col;
    ctx.save(); ctx.translate(x, y); ctx.scale(1 + sq * 0.18, 1 - sq * 0.18);
    if (o.shadow !== false) { ctx.fillStyle = 'rgba(0,0,40,.18)'; ellipse(0, 0, r * 0.9, r * 0.18); }
    ctx.fillStyle = shade(c, -0.22); ellipse(-r * 0.42, -r * 0.1, r * 0.3, r * 0.17); ellipse(r * 0.42, -r * 0.1, r * 0.3, r * 0.17);
    for (const s of [-1, 1]) { ctx.save(); ctx.translate(s * r * 0.8, -r * 1.05); ctx.rotate(-s * (0.5 + arms * 2.1)); ctx.fillStyle = shade(c, -0.1); ellipse(0, r * 0.32, r * 0.16, r * 0.34); ctx.restore(); }
    ctx.fillStyle = c; circ(0, -r, r);
    ctx.fillStyle = 'rgba(255,255,255,.35)'; circ(-r * 0.38, -r * 1.4, r * 0.28);
    const eo = o.sleepy ? 0.45 : 1;
    ctx.fillStyle = '#fff'; ellipse(-r * 0.33, -r * 1.12, r * 0.23, r * 0.27 * eo); ellipse(r * 0.33, -r * 1.12, r * 0.23, r * 0.27 * eo);
    ctx.fillStyle = '#26203a'; circ(-r * 0.33 + lx * r * 0.08, -r * 1.12 + ly * r * 0.1 * eo, r * 0.12 * (o.sleepy ? 0.7 : 1)); circ(r * 0.33 + lx * r * 0.08, -r * 1.12 + ly * r * 0.1 * eo, r * 0.12 * (o.sleepy ? 0.7 : 1));
    ctx.fillStyle = '#fff'; circ(-r * 0.29 + lx * r * 0.08, -r * 1.17 + ly * r * 0.1, r * 0.04); circ(r * 0.37 + lx * r * 0.08, -r * 1.17 + ly * r * 0.1, r * 0.04);
    ctx.fillStyle = 'rgba(255,90,130,.45)'; ellipse(-r * 0.6, -r * 0.82, r * 0.14, r * 0.09); ellipse(r * 0.6, -r * 0.82, r * 0.14, r * 0.09);
    ctx.fillStyle = '#7a2140'; ctx.beginPath(); const mo = o.mouth == null ? 1 : o.mouth;
    ctx.ellipse(0, -r * 0.76, r * 0.26, r * 0.18 * mo, 0, 0, Math.PI); ctx.fill();
    ctx.restore();
  }

  // ---------- particles ----------
  const parts = [];
  function add(p) { if (parts.length > 1400) return; parts.push(Object.assign({ x: 0, y: 0, vx: 0, vy: 0, g: 0, drag: 0, life: 1, age: 0, size: 4, color: '#ffffff', shape: 'dot', rot: 0, vr: 0, glow: 0, fade: 0.35, sway: 0, swayA: 0, ph: 0, flip: 0, a: 1 }, p)); }
  function step(dt) {
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i]; p.age += dt; if (p.age >= p.life) { parts[i] = parts[parts.length - 1]; parts.pop(); continue; }
      const d = Math.exp(-p.drag * dt); p.vx *= d; p.vy *= d; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
      if (p.sway) p.x += Math.cos(p.age * p.sway + p.ph) * p.swayA * dt;
    }
  }
  function draw() {
    for (const p of parts) {
      const a = p.a * clamp((p.life - p.age) / (p.life * p.fade)) * clamp(p.age / 0.06);
      if (a <= 0.01) continue;
      if (p.glow) glow(p.x, p.y, p.size * p.glow, p.color, a * 0.6);
      ctx.globalAlpha = a; ctx.fillStyle = p.color;
      if (p.shape === 'dot') circ(p.x, p.y, p.size);
      else if (p.shape === 'star') { starPath(p.x, p.y, p.size * 1.6, p.size * 0.7, p.rot); ctx.fill(); }
      else { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        if (p.shape === 'rect') { ctx.scale(1, Math.cos(p.age * p.flip + p.ph)); ctx.fillRect(-p.size, -p.size * 0.55, p.size * 2, p.size * 1.1); }
        else if (p.shape === 'petal') ellipse(0, 0, p.size * 1.4, p.size * 0.7);
        else if (p.shape === 'heart') { const s = p.size; ctx.beginPath(); ctx.moveTo(0, s * 0.9); ctx.bezierCurveTo(-s * 1.6, -s * 0.2, -s * 0.6, -s * 1.3, 0, -s * 0.4); ctx.bezierCurveTo(s * 0.6, -s * 1.3, s * 1.6, -s * 0.2, 0, s * 0.9); ctx.fill(); }
        ctx.restore(); }
    }
    ctx.globalAlpha = 1;
  }
  function confetti(x, y, n, dir, spread = 0.6, speed = 900) {   // dir = angle (radians), screen space
    const C = ['#ff6fae', '#ffd34d', '#5ec8ff', '#9b7bff', '#5fe08a', '#ffffff', '#ff9a5a'];
    for (let i = 0; i < n; i++) { const a = dir + (Math.random() - 0.5) * spread, v = E.S * speed * (0.5 + Math.random() * 0.6);
      add({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: E.S * 520, drag: 1.6, life: 3 + Math.random() * 1.5, size: E.S * (6 + Math.random() * 5), color: C[i % C.length],
        shape: i % 5 === 0 ? 'star' : 'rect', rot: Math.random() * 6, vr: (Math.random() - 0.5) * 8, flip: 5 + Math.random() * 6, ph: Math.random() * 6, sway: 3, swayA: E.S * 60, fade: 0.25 }); }
  }

  // ---------- sound (WebAudio; starts on the first press, like the game) ----------
  let ac = null, master = null;
  function audio() {
    if (!ac) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return null; ac = new A(); master = ac.createGain(); master.gain.value = 0.55;
      const comp = ac.createDynamicsCompressor(); master.connect(comp); comp.connect(ac.destination); }
    if (ac.state === 'suspended') ac.resume(); return ac;
  }
  const mf = m => 440 * Math.pow(2, (m - 69) / 12);
  function tone(m, t, dur, type = 'triangle', vol = 0.2, att = 0.006) {
    if (!E.out) return; const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = mf(m);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + att); g.gain.exponentialRampToValueAtTime(0.0008, t + Math.max(att + 0.02, dur));
    o.connect(g); g.connect(E.out); o.start(t); o.stop(t + dur + 0.05);
  }
  const bell = (m, t, vol = 0.14, dur = 1.6) => { tone(m, t, dur, 'sine', vol, 0.003); tone(m + 12, t, dur * 0.45, 'sine', vol * 0.3, 0.003); tone(m + 19, t, dur * 0.2, 'sine', vol * 0.1, 0.002); };
  const pad = (ms, t, dur, vol = 0.04) => ms.forEach(m => tone(m, t, dur, 'triangle', vol, Math.min(0.5, dur * 0.3)));
  function kick(t, vol = 0.5) { if (!E.out) return; const o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.28); o.connect(g); g.connect(E.out); o.start(t); o.stop(t + 0.3); }
  let nb = null;
  function noise(t, dur, vol, f = 6000, type = 'highpass', f2 = 0) {
    if (!E.out) return; if (!nb) { nb = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const s = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = nb; fl.type = type; fl.frequency.setValueAtTime(f, t); if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(0.01, dur / 3) + (f2 ? dur * 0.6 : 0)); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(fl); fl.connect(g); g.connect(E.out); s.start(t); s.stop(t + dur + 0.02);
  }
  const hat = (t, v = 0.05) => noise(t, 0.05, v, 7500), clap = (t, v = 0.18) => noise(t, 0.14, v, 1600, 'bandpass');
  Object.assign(E, { sky, land, circ, ellipse, starPath, glow, sun, cloud, bopper, BOP, add, step, draw, parts, confetti, tone, bell, pad, kick, noise, hat, clap });

  // ---------- page: start screen, card, loop ----------
  let scene = null, t0 = 0, last = 0, running = false, cardShown = false, frozen = null;
  const q = new URLSearchParams(location.search);
  function size() {
    DPR = Math.min(window.devicePixelRatio || 1, TV ? 1 : 2);
    E.W = innerWidth; E.H = innerHeight; E.S = Math.min(E.W, E.H) / 1000; E.portrait = E.H > E.W;
    E.hy = E.H * (E.portrait ? 0.62 : 0.6);
    cv.width = Math.round(E.W * DPR); cv.height = Math.round(E.H * DPR); buildScenery();
  }
  function play() {
    if (frozen == null) audio();
    if (E.out) { const o = E.out; o.gain.setTargetAtTime(0, ac.currentTime, 0.05); setTimeout(() => o.disconnect(), 500); E.out = null; }
    if (ac && frozen == null) { E.out = ac.createGain(); E.out.connect(master); }
    parts.length = 0; cardShown = false; $('card').classList.add('hidden'); $('start').classList.add('hidden'); $('tag').classList.remove('hidden');
    E.at = ac ? ac.currentTime + 0.08 : 0; scene.start && scene.start();
    if (E.out && scene.music) scene.music(E.at);
    t0 = performance.now() + 80; running = true;
  }
  function showCard() {
    cardShown = true; $('card').classList.remove('hidden'); setTimeout(() => $('again').focus(), 50);
    const el = $('score'), goal = 12480, s0 = performance.now();
    (function up() { const k = clamp((performance.now() - s0) / 1200); el.textContent = Math.round(goal * ease(k)).toLocaleString('en'); if (k < 1) requestAnimationFrame(up); })();
    if (E.out) { const at = ac.currentTime + 0.15; [0, 4, 7, 12].forEach((d, i) => bell(84 + d, at + 0.15 + i * 0.3, 0.09, 1.2)); }
  }
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now;
    const t = frozen != null ? frozen : running ? Math.max(0, (now - t0) / 1000) : 0;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    if (frozen == null) scene.frame(t, dt);
    else { ctx.save(); scene.frame(t, 0); ctx.restore(); }
    if (running && !cardShown && t >= scene.card) showCard();
  }
  const $ = id => document.getElementById(id);
  E.setup = s => {
    scene = s; size(); addEventListener('resize', size);
    document.title = 'Ending ' + s.id.toUpperCase() + ' · ' + s.title;
    document.body.insertAdjacentHTML('beforeend',
      '<div id="tag" class="hidden">Ending ' + s.id.toUpperCase() + ' · ' + s.title + '</div>' +
      '<div id="start" class="ov"><div class="k">PULSE RAIL KIDS · SONG ENDING ' + s.id.toUpperCase() + '</div><h1>' + s.title + '</h1><p>' + s.blurb + '</p>' +
      '<div><button class="btn main" id="go">▶ Play the ending</button><a class="btn" href="./">All endings</a></div></div>' +
      '<div id="card" class="ov hidden"><div class="box"><div class="stars"><b>★</b><b>★</b><b>★</b></div><div class="cheer">SUPER STAR!</div>' +
      '<div class="score" id="score">0</div><div class="sub">Boppers popped 18 / 18</div>' +
      '<div><button class="btn main" id="again">↻ Again</button><a class="btn" href="' + s.next + '">Next ending →</a><a class="btn" href="./">All endings</a></div></div></div>');
    $('go').onclick = play; $('again').onclick = play;
    addEventListener('keydown', e => {   // TV remote: arrows move between buttons, OK presses
      const bs = [...document.querySelectorAll('.ov:not(.hidden) .btn')]; if (!bs.length) return;
      const i = bs.indexOf(document.activeElement);
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); bs[(i + 1) % bs.length].focus(); }
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); bs[(i - 1 + bs.length) % bs.length].focus(); }
    });
    if (q.has('t')) {   // screenshot mode: simulate up to t at 30 fps, then hold
      const T = +q.get('t'); play(); let tt = 0; const dt = 1 / 30;
      for (; tt < T; tt += dt) { ctx.setTransform(DPR, 0, 0, DPR, 0, 0); scene.frame(tt, dt); }
      frozen = T; if (T >= s.card) { $('card').classList.remove('hidden'); $('score').textContent = '12,480'; document.querySelectorAll('#card *').forEach(n => n.style.animation = 'none'); }
    } else setTimeout(() => $('go').focus(), 50);
    requestAnimationFrame(frame);
  };
  return E;
})();
