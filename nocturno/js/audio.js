// Motor de audio 100% procedural (Web Audio API) con sonido posicional HRTF.
export class Sound {
  constructor() { this.ctx = null; this.volume = 0.8; this.ambNodes = []; this.fear = 0; }

  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const ctx = this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    this.master = ctx.createGain(); this.master.gain.value = this.volume;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.25;
    this.master.connect(comp).connect(ctx.destination);
    this.reverb = ctx.createConvolver(); this.reverb.buffer = this.makeIR(3.2, 2.6);
    this.revSend = ctx.createGain(); this.revSend.gain.value = 0.35;
    this.revSend.connect(this.reverb).connect(this.master);
    this.sfx = ctx.createGain(); this.sfx.connect(this.master); this.sfx.connect(this.revSend);
    this.amb = ctx.createGain(); this.amb.gain.value = 0.7; this.amb.connect(this.master);
    this.white = this.makeNoise('white', 3);
    this.brown = this.makeNoise('brown', 4);
  }
  setVolume(v) { this.volume = v; if (this.master) this.master.gain.value = v; }
  setReverb(a) { if (this.revSend) this.revSend.gain.value = a; }

  makeIR(dur, decay) {
    const ctx = this.ctx, rate = ctx.sampleRate, len = Math.floor(rate * dur);
    const buf = ctx.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    return buf;
  }
  makeNoise(type, dur) {
    const ctx = this.ctx, len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      if (type === 'brown') { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w;
    }
    return buf;
  }
  get t() { return this.ctx.currentTime; }

  dest(pos, out) {
    out = out || this.sfx;
    if (!pos) return out;
    const p = this.ctx.createPanner();
    p.panningModel = 'HRTF'; p.distanceModel = 'inverse';
    p.refDistance = 2; p.maxDistance = 80; p.rolloffFactor = 1.1;
    p.positionX.value = pos.x; p.positionY.value = pos.y ?? 1.5; p.positionZ.value = pos.z;
    p.connect(out);
    return p;
  }
  noise(buf, t, dur) {
    const s = this.ctx.createBufferSource(); s.buffer = buf || this.white; s.loop = true;
    s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.1);
    return s;
  }
  env(t, a, peak, d) {
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
    return g;
  }
  filt(type, f, q = 1) { const b = this.ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; }
  osc(type, f, t, dur) { const o = this.ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.start(t); o.stop(t + dur + 0.05); return o; }

  // ---------------- Armas ----------------
  gunshot(kind = 'pistol') {
    if (!this.ctx) return;
    const t = this.t, big = kind === 'shotgun';
    const n = this.noise(this.white, t, 0.6), hp = this.filt('highpass', 1000);
    n.connect(hp).connect(this.env(t, 0.001, big ? 1.1 : 0.85, big ? 0.3 : 0.16)).connect(this.sfx);
    const n2 = this.noise(this.brown, t, 1.2), lp = this.filt('lowpass', 2200);
    lp.frequency.setValueAtTime(2200, t); lp.frequency.exponentialRampToValueAtTime(300, t + 0.5);
    n2.connect(lp).connect(this.env(t, 0.002, big ? 1.6 : 1.1, big ? 0.9 : 0.5)).connect(this.sfx);
    const o = this.osc('sine', big ? 110 : 150, t, 0.4);
    o.frequency.exponentialRampToValueAtTime(32, t + 0.28);
    o.connect(this.env(t, 0.002, big ? 1.2 : 0.8, 0.3)).connect(this.master);
    // eco lejano extra
    const e = this.env(t + 0.01, 0.01, big ? 0.5 : 0.3, 1.5); n2.connect(e).connect(this.revSend);
  }
  dryFire() { if (!this.ctx) return; const t = this.t; const n = this.noise(this.white, t, 0.05); n.connect(this.filt('bandpass', 3000, 3)).connect(this.env(t, 0.001, 0.3, 0.03)).connect(this.sfx); }
  reload(kind) {
    if (!this.ctx) return;
    const t = this.t, times = kind === 'shotgun' ? [0.1, 0.5, 0.9, 1.3] : [0.15, 0.7, 1.1];
    times.forEach((dt, i) => {
      const n = this.noise(this.white, t + dt, 0.1);
      n.connect(this.filt('bandpass', i % 2 ? 1800 : 3200, 4)).connect(this.env(t + dt, 0.002, 0.35, 0.07)).connect(this.sfx);
    });
  }
  click() { if (!this.ctx) return; const t = this.t; const o = this.osc('square', 2400, t, 0.03); o.connect(this.env(t, 0.001, 0.08, 0.02)).connect(this.sfx); }

  // ---------------- Jugador ----------------
  footstep(surface, vol = 1, pos) {
    if (!this.ctx) return;
    const t = this.t;
    const cfg = { mud: [500, 0.8, 0.16], tile: [2600, 1.4, 0.06], stone: [1500, 1.0, 0.08] }[surface] || [900, 1, 0.1];
    const n = this.noise(this.white, t, 0.3);
    n.connect(this.filt('bandpass', cfg[0] * (0.85 + Math.random() * 0.3), cfg[1])).connect(this.env(t, 0.005, 0.22 * vol, cfg[2])).connect(this.dest(pos));
    const o = this.osc('sine', 80, t, 0.12); o.frequency.exponentialRampToValueAtTime(40, t + 0.1);
    o.connect(this.env(t, 0.004, 0.18 * vol, 0.08)).connect(this.dest(pos));
  }
  hurt() {
    if (!this.ctx) return;
    const t = this.t;
    const o = this.osc('sawtooth', 160, t, 0.35); o.frequency.exponentialRampToValueAtTime(90, t + 0.3);
    const f = this.filt('bandpass', 700, 3);
    o.connect(f).connect(this.env(t, 0.01, 0.4, 0.3)).connect(this.master);
    const n = this.noise(this.brown, t, 0.3); n.connect(this.env(t, 0.002, 0.8, 0.2)).connect(this.master);
  }
  breath(vol) {
    if (!this.ctx) return;
    const t = this.t;
    const n = this.noise(this.white, t, 1.4), f = this.filt('bandpass', 1100, 1.2);
    const g = this.ctx.createGain(); g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.06 * vol, t + 0.35); g.gain.linearRampToValueAtTime(0.0001, t + 0.6);
    g.gain.linearRampToValueAtTime(0.08 * vol, t + 0.9); g.gain.linearRampToValueAtTime(0.0001, t + 1.3);
    n.connect(f).connect(g).connect(this.master);
  }
  heartbeat(vol) {
    if (!this.ctx || vol < 0.02) return;
    const t = this.t;
    [[0, 1], [0.27, 0.7]].forEach(([dt, k]) => {
      const o = this.osc('sine', 58, t + dt, 0.2); o.frequency.exponentialRampToValueAtTime(38, t + dt + 0.15);
      o.connect(this.env(t + dt, 0.01, 0.9 * vol * k, 0.16)).connect(this.master);
    });
  }
  pickup() { if (!this.ctx) return; const t = this.t; const o = this.osc('sine', 700, t, 0.2); o.frequency.exponentialRampToValueAtTime(1300, t + 0.12); o.connect(this.env(t, 0.005, 0.2, 0.15)).connect(this.sfx); }
  objective() {
    if (!this.ctx) return;
    const t = this.t;
    [440, 554, 659].forEach((f, i) => { const o = this.osc('triangle', f, t + i * 0.12, 0.6); o.connect(this.env(t + i * 0.12, 0.01, 0.15, 0.5)).connect(this.sfx); });
  }
  radio() {
    if (!this.ctx) return;
    const t = this.t;
    const n = this.noise(this.white, t, 0.5); n.connect(this.filt('bandpass', 1600, 1.5)).connect(this.env(t, 0.005, 0.25, 0.35)).connect(this.master);
    const o = this.osc('sine', 1200, t, 0.1); o.connect(this.env(t, 0.003, 0.12, 0.07)).connect(this.master);
  }

  // ---------------- Criaturas ----------------
  groan(pos, pitch = 1, dur = 1.6) {
    if (!this.ctx) return;
    const t = this.t, d = dur * (0.7 + Math.random() * 0.6);
    const f0 = (65 + Math.random() * 40) * pitch;
    const o = this.osc('sawtooth', f0, t, d);
    o.frequency.linearRampToValueAtTime(f0 * 1.35, t + d * 0.3);
    o.frequency.linearRampToValueAtTime(f0 * 0.7, t + d);
    const lfo = this.osc('sine', 5 + Math.random() * 4, t, d), lg = this.ctx.createGain(); lg.gain.value = f0 * 0.06;
    lfo.connect(lg).connect(o.frequency);
    const out = this.dest(pos);
    const g = this.ctx.createGain(); g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.5, t + 0.25); g.gain.setValueAtTime(0.5, t + d * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    [[480, 6, 1], [1150, 7, 0.6], [2400, 8, 0.25]].forEach(([f, q, k]) => {
      const b = this.filt('bandpass', f * (0.9 + Math.random() * 0.2), q), kg = this.ctx.createGain(); kg.gain.value = k * 2.2;
      o.connect(b).connect(kg).connect(g);
    });
    const n = this.noise(this.white, t, d); n.connect(this.filt('bandpass', 900, 2)).connect(this.env(t, 0.2, 0.12, d)).connect(g);
    g.connect(out);
  }
  scream(pos, vol = 1) {
    if (!this.ctx) return;
    const t = this.t, d = 1.1 + Math.random() * 0.5;
    const out = this.dest(pos);
    const g = this.ctx.createGain(); g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.7 * vol, t + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    for (let i = 0; i < 3; i++) {
      const f = 520 + i * 37 + Math.random() * 60;
      const o = this.osc('sawtooth', f, t, d);
      o.frequency.linearRampToValueAtTime(f * 1.6, t + 0.15); o.frequency.linearRampToValueAtTime(f * 0.8, t + d);
      const l = this.osc('sine', 9 + i, t, d), lg = this.ctx.createGain(); lg.gain.value = 35; l.connect(lg).connect(o.frequency);
      o.connect(this.filt('bandpass', 1300 + i * 900, 4)).connect(g);
    }
    const n = this.noise(this.white, t, d); n.connect(this.filt('highpass', 2500)).connect(this.env(t, 0.02, 0.25, d)).connect(g);
    g.connect(out);
  }
  die(pos) {
    if (!this.ctx) return;
    const t = this.t;
    const o = this.osc('sawtooth', 110, t, 1.2); o.frequency.exponentialRampToValueAtTime(35, t + 1.1);
    o.connect(this.filt('lowpass', 600, 4)).connect(this.env(t, 0.02, 0.6, 1.1)).connect(this.dest(pos));
    const n = this.noise(this.brown, t, 0.6); n.connect(this.env(t, 0.01, 1.0, 0.5)).connect(this.dest(pos));
  }
  flesh(pos) {
    if (!this.ctx) return;
    const t = this.t;
    const n = this.noise(this.brown, t, 0.2); n.connect(this.filt('lowpass', 900)).connect(this.env(t, 0.002, 1.0, 0.15)).connect(this.dest(pos));
  }
  swipe(pos) {
    if (!this.ctx) return;
    const t = this.t;
    const n = this.noise(this.white, t, 0.3), f = this.filt('bandpass', 800, 2);
    f.frequency.setValueAtTime(400, t); f.frequency.exponentialRampToValueAtTime(3000, t + 0.2);
    n.connect(f).connect(this.env(t, 0.05, 0.4, 0.15)).connect(this.dest(pos));
  }

  // ---------------- Voces de leyenda ----------------
  // Lamento de la Llorona: "¡aaay!" que sube y se quiebra en un descenso sollozante
  wail(pos, vol = 1, far = false) {
    if (!this.ctx) return;
    const t = this.t, d = 2.8 + Math.random() * 0.8;
    const out = far ? this.revSend : this.dest(pos);
    const g = this.ctx.createGain(); g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.55 * vol, t + 0.25); g.gain.setValueAtTime(0.5 * vol, t + d * 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    const f0 = 560 + Math.random() * 80;
    [['triangle', 1, 1], ['sawtooth', 1.006, 0.25]].forEach(([type, k, lv]) => {
      const o = this.osc(type, f0 * k, t, d);
      o.frequency.linearRampToValueAtTime(f0 * 1.25 * k, t + 0.35);
      o.frequency.linearRampToValueAtTime(f0 * 1.1 * k, t + d * 0.45);
      o.frequency.exponentialRampToValueAtTime(f0 * 0.55 * k, t + d);
      const l = this.osc('sine', 5.5, t, d), lg = this.ctx.createGain(); lg.gain.value = 16; l.connect(lg).connect(o.frequency);
      const sob = this.osc('sine', 3.2, t, d), sg = this.ctx.createGain(); sg.gain.value = 0.35; // sollozo: temblor de amplitud
      const ag = this.ctx.createGain(); ag.gain.value = lv; sob.connect(sg).connect(ag.gain);
      [[850, 5, 1], [1250, 6, 0.7], [2800, 8, 0.2]].forEach(([f, q, kk]) => { const b = this.filt('bandpass', f, q), kg = this.ctx.createGain(); kg.gain.value = kk * 2.5; o.connect(b).connect(kg).connect(ag); });
      ag.connect(g);
    });
    const n = this.noise(this.white, t, d); n.connect(this.filt('bandpass', 2600, 2)).connect(this.env(t, 0.3, 0.06, d)).connect(g);
    if (far) { const lp = this.filt('lowpass', 900); g.connect(lp).connect(out); } else g.connect(out);
  }
  growl(pos, vol = 1) {
    if (!this.ctx) return;
    const t = this.t, d = 1.2 + Math.random() * 0.8, out = this.dest(pos);
    const o = this.osc('sawtooth', 52 + Math.random() * 20, t, d);
    const am = this.ctx.createGain(); am.gain.value = 0.5;
    const l = this.osc('square', 16 + Math.random() * 6, t, d), lg = this.ctx.createGain(); lg.gain.value = 0.45; l.connect(lg).connect(am.gain);
    o.connect(this.filt('lowpass', 420, 3)).connect(am).connect(this.env(t, 0.2, 0.9 * vol, d)).connect(out);
    const n = this.noise(this.brown, t, d); n.connect(this.filt('bandpass', 300, 2)).connect(this.env(t, 0.2, 0.5 * vol, d)).connect(out);
  }
  howl(pos) {
    if (!this.ctx) return;
    const t = this.t, d = 3, out = this.dest(pos);
    const o = this.osc('sine', 280, t, d);
    o.frequency.linearRampToValueAtTime(520, t + 0.8); o.frequency.linearRampToValueAtTime(470, t + 2); o.frequency.exponentialRampToValueAtTime(300, t + d);
    const l = this.osc('sine', 6, t, d), lg = this.ctx.createGain(); lg.gain.value = 9; l.connect(lg).connect(o.frequency);
    const o2 = this.osc("triangle", 283, t, d); o2.frequency.linearRampToValueAtTime(525, t + 0.8);
    const g = this.env(t, 0.5, 0.45, d - 0.5); o.connect(g); o2.connect(this.filt('bandpass', 900, 3)).connect(g); g.connect(out); g.connect(this.revSend);
  }
  bark(pos) {
    if (!this.ctx) return;
    const t0 = this.t, out = this.dest(pos);
    for (const dt of [0, 0.22]) {
      const t = t0 + dt;
      const o = this.osc('sawtooth', 240, t, 0.2); o.frequency.exponentialRampToValueAtTime(120, t + 0.16);
      o.connect(this.filt('bandpass', 700, 2)).connect(this.env(t, 0.005, 0.8, 0.15)).connect(out);
      const n = this.noise(this.white, t, 0.2); n.connect(this.filt('bandpass', 1200, 1.5)).connect(this.env(t, 0.004, 0.5, 0.12)).connect(out);
    }
  }
  chain(pos) {
    if (!this.ctx) return;
    const t0 = this.t, out = this.dest(pos);
    for (let i = 0; i < 3; i++) {
      const t = t0 + i * (0.07 + Math.random() * 0.08);
      [1850, 2730, 4110, 5600].forEach((f, k) => { const o = this.osc('sine', f * (0.95 + Math.random() * 0.1), t, 0.4); o.connect(this.env(t, 0.001, 0.08 / (k + 1), 0.3)).connect(out); });
    }
  }
  // el Sombrerón: rasgueo desafinado de guitarra en la oscuridad
  guitar(pos, vol = 1) {
    if (!this.ctx) return;
    const t0 = this.t, out = this.dest(pos);
    const chord = [[82, 123, 165, 196, 247, 330], [87, 131, 175, 208, 262, 349], [73, 110, 147, 185, 220, 294]][Math.floor(Math.random() * 3)];
    chord.forEach((f, i) => {
      const t = t0 + i * 0.028, d = 1.6;
      for (const [type, k, g] of [['sawtooth', 1, 0.05], ['triangle', 2.003, 0.04]]) {
        const o = this.osc(type, f * k * (1 + (Math.random() - 0.5) * 0.012), t, d);
        o.connect(this.filt('lowpass', 1800, 1)).connect(this.env(t, 0.003, g * vol, d)).connect(out);
      }
    });
  }
  laugh(pos) { // risita aguda y entrecortada
    if (!this.ctx) return;
    const t0 = this.t, out = this.dest(pos);
    for (let i = 0; i < 6; i++) {
      const t = t0 + i * 0.13, o = this.osc('sawtooth', 520 - i * 25, t, 0.1);
      o.frequency.linearRampToValueAtTime(380 - i * 20, t + 0.1);
      o.connect(this.filt('bandpass', 1100, 4)).connect(this.env(t, 0.01, 0.18, 0.09)).connect(out);
    }
  }
  clicks(pos) {
    if (!this.ctx) return;
    const t0 = this.t, out = this.dest(pos);
    for (let i = 0; i < 9; i++) {
      const t = t0 + i * 0.055 + Math.random() * 0.01;
      const n = this.noise(this.white, t, 0.03); n.connect(this.filt('bandpass', 3200, 9)).connect(this.env(t, 0.001, 0.4, 0.015)).connect(out);
    }
  }
  screech(pos, vol = 1) {
    if (!this.ctx) return;
    const t = this.t, d = 0.7, out = this.dest(pos);
    const o = this.osc('sawtooth', 900, t, d);
    o.frequency.linearRampToValueAtTime(1700, t + 0.12); o.frequency.exponentialRampToValueAtTime(650, t + d);
    const l = this.osc('sine', 27, t, d), lg = this.ctx.createGain(); lg.gain.value = 90; l.connect(lg).connect(o.frequency);
    o.connect(this.filt('bandpass', 2100, 2)).connect(this.env(t, 0.01, 0.7 * vol, d)).connect(out);
    const n = this.noise(this.white, t, d); n.connect(this.filt('highpass', 3000)).connect(this.env(t, 0.01, 0.25 * vol, d * 0.8)).connect(out);
  }
  whoosh(pos) {
    if (!this.ctx) return;
    const t = this.t, out = this.dest(pos);
    const n = this.noise(this.white, t, 0.6), f = this.filt('bandpass', 300, 1.5);
    f.frequency.setValueAtTime(250, t); f.frequency.exponentialRampToValueAtTime(2400, t + 0.35);
    n.connect(f).connect(this.env(t, 0.15, 0.6, 0.3)).connect(out);
  }

  // ---------------- Sustos ----------------
  stinger(vol = 1) {
    if (!this.ctx) return;
    const t = this.t;
    const g = this.ctx.createGain(); g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.5 * vol, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.4);
    g.connect(this.master); g.connect(this.revSend);
    [880, 932, 987, 1046, 1108, 1480, 1568].forEach((f) => {
      const o = this.osc('sawtooth', f * (1 + (Math.random() - 0.5) * 0.01), t, 2.4);
      o.frequency.linearRampToValueAtTime(f * 0.94, t + 2.4);
      o.connect(this.filt('lowpass', 5000)).connect(g);
    });
    const b = this.osc('sine', 55, t, 1.5); b.frequency.exponentialRampToValueAtTime(30, t + 1.4);
    b.connect(this.env(t, 0.01, 1.0 * vol, 1.4)).connect(this.master);
    const n = this.noise(this.white, t, 0.5); n.connect(this.env(t, 0.005, 0.6 * vol, 0.4)).connect(this.master);
  }
  whisper(pos, dur = 2.2) {
    if (!this.ctx) return;
    const t = this.t, out = this.dest(pos);
    const n = this.noise(this.white, t, dur);
    const g = this.ctx.createGain(); g.gain.value = 0;
    const fs = [this.filt('bandpass', 600, 8), this.filt('bandpass', 1500, 9), this.filt('bandpass', 2600, 10)];
    fs.forEach((f) => n.connect(f).connect(g));
    for (let s = 0; s < dur; s += 0.09) {
      const on = Math.random() < 0.7;
      g.gain.setTargetAtTime(on ? 0.5 + Math.random() * 0.6 : 0.02, t + s, 0.02);
      fs[0].frequency.setTargetAtTime(300 + Math.random() * 600, t + s, 0.03);
      fs[1].frequency.setTargetAtTime(900 + Math.random() * 1400, t + s, 0.03);
      fs[2].frequency.setTargetAtTime(2200 + Math.random() * 1200, t + s, 0.03);
    }
    g.gain.setTargetAtTime(0, t + dur, 0.05);
    g.connect(out);
  }
  slam(pos) {
    if (!this.ctx) return;
    const t = this.t, out = this.dest(pos);
    const n = this.noise(this.brown, t, 1.2); n.connect(this.filt('lowpass', 700)).connect(this.env(t, 0.003, 2.0, 0.9)).connect(out);
    const o = this.osc('sine', 70, t, 0.5); o.frequency.exponentialRampToValueAtTime(30, t + 0.4); o.connect(this.env(t, 0.002, 1.2, 0.4)).connect(out);
  }
  metal(pos) {
    if (!this.ctx) return;
    const t = this.t, out = this.dest(pos);
    [211, 563, 1201, 1873, 2711].forEach((f, i) => { const o = this.osc('sine', f, t, 3); o.connect(this.env(t, 0.002, 0.25 / (i + 1), 2.5 - i * 0.3)).connect(out); });
  }
  thunder(delay = 0, k = 1) {
    if (!this.ctx) return;
    const t = this.t + delay;
    const n = this.noise(this.brown, t, 6), f = this.filt('lowpass', 400);
    const g = this.ctx.createGain(); g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(1.6 * k, t + 0.08);
    for (let i = 1; i < 6; i++) g.gain.exponentialRampToValueAtTime((0.5 + Math.random()) * k * (1 - i / 7), t + i * 0.6);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 5.5);
    n.connect(f).connect(g).connect(this.amb);
    if (delay < 0.6) { const c = this.noise(this.white, t, 0.3); c.connect(this.filt('highpass', 1500)).connect(this.env(t, 0.002, 0.7 * k, 0.25)).connect(this.amb); }
  }
  drip(pos) {
    if (!this.ctx) return;
    const t = this.t;
    const o = this.osc('sine', 1800 + Math.random() * 900, t, 0.15); o.frequency.exponentialRampToValueAtTime(500, t + 0.08);
    o.connect(this.env(t, 0.001, 0.12, 0.08)).connect(this.dest(pos));
  }
  buzz(dur = 0.4) {
    if (!this.ctx) return;
    const t = this.t;
    const o = this.osc('square', 120, t, dur); o.connect(this.filt('lowpass', 900)).connect(this.env(t, 0.005, 0.08, dur)).connect(this.sfx);
  }

  // ---------------- Ambiente ----------------
  stopAmbient() { this.critBus = null; this.ambNodes.forEach((n) => { try { n.stop(); } catch (e) {} }); this.ambNodes = []; }
  loopNoise(buf, chain, gain) {
    const s = this.ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.start();
    let node = s; chain.forEach((c) => { node.connect(c); node = c; });
    const g = this.ctx.createGain(); g.gain.value = gain; node.connect(g).connect(this.amb);
    this.ambNodes.push(s); return g;
  }
  // Fuente sonora en bucle fija en el mundo (río, motor del carro...)
  loopAt(pos, kind = 'river', vol = 1) {
    if (!this.ctx) return null;
    const s = this.ctx.createBufferSource(); s.buffer = kind === 'river' ? this.white : this.brown; s.loop = true; s.start();
    const chain = kind === 'river' ? [this.filt('lowpass', 1400), this.filt('highpass', 180)] : [this.filt('bandpass', 90, 3)];
    let node = s; chain.forEach((c) => { node.connect(c); node = c; });
    const g = this.ctx.createGain(); g.gain.value = 0.5 * vol;
    const p = this.ctx.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = 4; p.maxDistance = 90; p.rolloffFactor = 1.2;
    p.positionX.value = pos.x; p.positionY.value = pos.y ?? 0.5; p.positionZ.value = pos.z;
    node.connect(g).connect(p).connect(this.amb);
    this.ambNodes.push(s); return p;
  }
  startAmbient(type) {
    if (!this.ctx) return;
    this.stopAmbient();
    const ctx = this.ctx;
    if (type === 'rain') {
      this.loopNoise(this.white, [this.filt('highpass', 500), this.filt('lowpass', 5000)], 0.16);
      const wind = this.loopNoise(this.brown, [this.filt('bandpass', 350, 0.8)], 0.5);
      const l = ctx.createOscillator(); l.frequency.value = 0.07; const lg = ctx.createGain(); lg.gain.value = 0.35; l.connect(lg).connect(wind.gain); l.start(); this.ambNodes.push(l);
    } else if (type === 'hospital') {
      [60, 120, 180].forEach((f, i) => { const o = ctx.createOscillator(); o.frequency.value = f; const g = ctx.createGain(); g.gain.value = 0.02 / (i + 1); o.connect(g).connect(this.amb); o.start(); this.ambNodes.push(o); });
      this.loopNoise(this.brown, [this.filt('lowpass', 250)], 0.25);
    } else if (type === 'forest') {
      // viento entre pinos + grillos y ranas
      const wind = this.loopNoise(this.brown, [this.filt('bandpass', 520, 0.6)], 0.42);
      const l = ctx.createOscillator(); l.frequency.value = 0.06; const lg = ctx.createGain(); lg.gain.value = 0.3; l.connect(lg).connect(wind.gain); l.start(); this.ambNodes.push(l);
      this.loopNoise(this.white, [this.filt('highpass', 2500), this.filt('lowpass', 7000)], 0.018);
      const bus = ctx.createGain(); bus.gain.value = 1; bus.connect(this.amb); this.critBus = bus;
      [[4300, 16, 0.55], [4650, 19, 0.42], [3900, 13, 0.7], [5100, 22, 0.33]].forEach(([f, rate, slow], i) => {
        const o = ctx.createOscillator(); o.frequency.value = f;
        const g = ctx.createGain(); g.gain.value = 0;
        const am = ctx.createOscillator(); am.type = 'square'; am.frequency.value = rate; const amg = ctx.createGain(); amg.gain.value = 0.006; am.connect(amg).connect(g.gain);
        const gate = ctx.createOscillator(); gate.type = 'square'; gate.frequency.value = slow; const gg = ctx.createGain(); gg.gain.value = 0.5;
        const vca = ctx.createGain(); vca.gain.value = 0.5; gate.connect(gg).connect(vca.gain);
        const pan = ctx.createStereoPanner(); pan.pan.value = [-0.8, 0.6, -0.2, 0.9][i];
        o.connect(g).connect(vca).connect(pan).connect(bus);
        o.start(); am.start(); gate.start(); this.ambNodes.push(o, am, gate);
      });
      [180, 240].forEach((f, i) => { // ranas lejanas
        const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f;
        const bp = this.filt('bandpass', f * 3, 4); const g = ctx.createGain(); g.gain.value = 0;
        const gate = ctx.createOscillator(); gate.type = 'square'; gate.frequency.value = 1.3 + i * 0.7; const gg = ctx.createGain(); gg.gain.value = 0.012;
        gate.connect(gg).connect(g.gain); o.connect(bp).connect(g).connect(bus); o.start(); gate.start(); this.ambNodes.push(o, gate);
      });
    } else if (type === 'catacomb') {
      const wind = this.loopNoise(this.brown, [this.filt('bandpass', 260, 2.5)], 0.6);
      const l = ctx.createOscillator(); l.frequency.value = 0.05; const lg = ctx.createGain(); lg.gain.value = 0.45; l.connect(lg).connect(wind.gain); l.start(); this.ambNodes.push(l);
    }
    // Dron disonante común + capa de miedo
    const lp = this.filt('lowpass', 160, 2);
    const dg = ctx.createGain(); dg.gain.value = 0.16; lp.connect(dg).connect(this.amb);
    [41.2, 43.65, 61.7, 82.4].forEach((f) => { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = (Math.random() - 0.5) * 12; o.connect(lp); o.start(); this.ambNodes.push(o); });
    const l2 = ctx.createOscillator(); l2.frequency.value = 0.09; const l2g = ctx.createGain(); l2g.gain.value = 60; l2.connect(l2g).connect(lp.frequency); l2.start(); this.ambNodes.push(l2);
    this.droneLP = lp;
    const fg = ctx.createGain(); fg.gain.value = 0; fg.connect(this.amb); this.fearGain = fg;
    [1975, 2093, 2217].forEach((f) => {
      const o = ctx.createOscillator(); o.frequency.value = f;
      const tr = ctx.createOscillator(); tr.frequency.value = 7 + Math.random() * 3; const tg = ctx.createGain(); tg.gain.value = 12; tr.connect(tg).connect(o.frequency); tr.start();
      o.connect(fg); o.start(); this.ambNodes.push(o, tr);
    });
  }
  setFear(f) {
    if (!this.ctx || !this.fearGain) return;
    this.fear = f;
    this.fearGain.gain.setTargetAtTime(f * f * 0.035, this.t, 0.5);
    if (this.critBus) this.critBus.gain.setTargetAtTime(f > 0.35 ? 0 : 1, this.t, f > 0.35 ? 0.15 : 2.5); // los grillos se callan
    this.droneLP.frequency.setTargetAtTime(140 + f * 380, this.t, 0.5);
  }
  updateListener(pos, fwd, up) {
    if (!this.ctx) return;
    const L = this.ctx.listener;
    if (L.positionX) {
      L.positionX.value = pos.x; L.positionY.value = pos.y; L.positionZ.value = pos.z;
      L.forwardX.value = fwd.x; L.forwardY.value = fwd.y; L.forwardZ.value = fwd.z;
      L.upX.value = up.x; L.upY.value = up.y; L.upZ.value = up.z;
    } else { L.setPosition(pos.x, pos.y, pos.z); L.setOrientation(fwd.x, fwd.y, fwd.z, up.x, up.y, up.z); }
  }
}
