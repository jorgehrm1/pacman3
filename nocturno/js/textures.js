// Generador procedural de texturas PBR (color + normal + rugosidad).
// Todo se genera en tiempo de carga: no se necesitan imágenes externas.
import * as THREE from 'three';

function hash(x, y, s) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
const wrap = (i, n) => ((i % n) + n) % n;

// Ruido de valor periódico (la textura repite sin costuras)
export function vnoise(u, v, cx, cy, seed) {
  const x = u * cx, y = v * cy;
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const x0 = wrap(xi, cx), y0 = wrap(yi, cy), x1 = wrap(xi + 1, cx), y1 = wrap(yi + 1, cy);
  const sx = xf * xf * (3 - 2 * xf), sy = yf * yf * (3 - 2 * yf);
  const a = hash(x0, y0, seed), b = hash(x1, y0, seed), c = hash(x0, y1, seed), d = hash(x1, y1, seed);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}
export function fbm(u, v, cx, cy, oct, seed) {
  let s = 0, amp = 0.5, norm = 0;
  for (let i = 0; i < oct; i++) {
    s += amp * vnoise(u, v, cx, cy, seed + i * 101);
    norm += amp; amp *= 0.5; cx *= 2; cy *= 2;
  }
  return s / norm;
}
export function ridged(u, v, c, oct, seed) {
  let s = 0, amp = 0.5, norm = 0;
  for (let i = 0; i < oct; i++) {
    const n = 1 - Math.abs(vnoise(u, v, c, c, seed + i * 57) * 2 - 1);
    s += amp * n * n * n * n; norm += amp; amp *= 0.5; c *= 2;
  }
  return s / norm;
}
// Voronoi periódico -> devuelve [F1, F2, id]
function worley(u, v, cells, seed) {
  const x = u * cells, y = v * cells;
  const xi = Math.floor(x), yi = Math.floor(y);
  let f1 = 9, f2 = 9, id = 0;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const cx = xi + i, cy = yi + j;
    const wx = wrap(cx, cells), wy = wrap(cy, cells);
    const px = cx + hash(wx, wy, seed), py = cy + hash(wx, wy, seed + 7);
    const d = Math.hypot(px - x, py - y);
    if (d < f1) { f2 = f1; f1 = d; id = hash(wx, wy, seed + 13); } else if (d < f2) f2 = d;
  }
  return [f1, f2, id];
}
const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;

function dataTex(data, size, srgb) {
  const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

function normalFromHeight(h, size, str) {
  const d = new Uint8Array(size * size * 4);
  const k = str * size / 256;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const l = h[y * size + wrap(x - 1, size)], r = h[y * size + wrap(x + 1, size)];
    const up = h[wrap(y - 1, size) * size + x], dn = h[wrap(y + 1, size) * size + x];
    let nx = (l - r) * k, ny = (up - dn) * k, nz = 1;
    const len = Math.hypot(nx, ny, nz); nx /= len; ny /= len; nz /= len;
    const i = (y * size + x) * 4;
    d[i] = (nx * 0.5 + 0.5) * 255; d[i + 1] = (ny * 0.5 + 0.5) * 255; d[i + 2] = (nz * 0.5 + 0.5) * 255; d[i + 3] = 255;
  }
  return d;
}

function build(size, fn, normalStrength = 2) {
  const col = new Uint8Array(size * size * 4);
  const rough = new Uint8Array(size * size * 4);
  const h = new Float32Array(size * size);
  const o = { r: 0, g: 0, b: 0, h: 0, ro: 0.9 };
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    o.ro = 0.9; o.h = 0;
    fn(x / size, y / size, o);
    const i = y * size + x, j = i * 4;
    col[j] = clamp01(o.r) * 255; col[j + 1] = clamp01(o.g) * 255; col[j + 2] = clamp01(o.b) * 255; col[j + 3] = 255;
    const r = clamp01(o.ro) * 255;
    rough[j] = r; rough[j + 1] = r; rough[j + 2] = r; rough[j + 3] = 255;
    h[i] = o.h;
  }
  return {
    map: dataTex(col, size, true),
    normalMap: dataTex(normalFromHeight(h, size, normalStrength), size, false),
    roughnessMap: dataTex(rough, size, false),
  };
}
const set = (o, r, g, b) => { o.r = r; o.g = g; o.b = b; };

const GEN = {
  // Lodo y pasto muerto con charcos (cementerio)
  ground: (S) => build(S, (u, v, o) => {
    const n = fbm(u, v, 4, 4, 6, 1);
    const fine = fbm(u, v, 64, 64, 2, 2);
    const blades = vnoise(u, v, 256, 48, 3);
    const grass = smooth(0.42, 0.62, fbm(u, v, 8, 8, 4, 4) + (n - 0.5) * 0.4);
    const puddle = smooth(0.64, 0.7, fbm(u, v, 3, 3, 4, 5));
    let r = mix(0.16, 0.19, grass), g = mix(0.12, 0.19, grass), b = mix(0.09, 0.10, grass);
    const k = 0.6 + n * 0.6 + (fine - 0.5) * 0.3 + grass * (blades - 0.5) * 0.5;
    r *= k; g *= k; b *= k;
    r = mix(r, 0.05, puddle * 0.8); g = mix(g, 0.055, puddle * 0.8); b = mix(b, 0.065, puddle * 0.8);
    set(o, r, g, b);
    o.ro = mix(0.97, 0.08, puddle) - grass * 0.05;
    o.h = n * 0.5 + fine * 0.25 + grass * blades * 0.35 - puddle * 0.6;
  }, 3),
  // Piedra de lápida con líquenes y grietas
  stone: (S) => build(S, (u, v, o) => {
    const n = fbm(u, v, 6, 6, 6, 11);
    const lichen = smooth(0.6, 0.78, fbm(u, v, 3, 3, 6, 12)) * 0.7;
    const crack = smooth(0.55, 0.8, ridged(u, v, 3, 3, 13));
    const streak = fbm(u, v, 24, 2, 3, 14);
    let base = 0.36 + n * 0.22 - streak * 0.12;
    let r = base, g = base * 0.98, b = base * 0.95;
    r = mix(r, 0.30, lichen); g = mix(g, 0.32, lichen); b = mix(b, 0.18, lichen);
    r *= 1 - crack * 0.7; g *= 1 - crack * 0.7; b *= 1 - crack * 0.7;
    set(o, r, g, b);
    o.ro = 0.85 + lichen * 0.1;
    o.h = n * 0.7 - crack * 0.8 + lichen * 0.15;
  }, 4),
  bark: (S) => build(S, (u, v, o) => {
    const s = fbm(u, v, 20, 2, 4, 21);
    const rr = ridged(u, v, 6, 3, 22);
    const k = 0.5 + s * 0.6;
    set(o, 0.12 * k, 0.09 * k, 0.07 * k);
    o.ro = 0.95; o.h = s - rr * 0.6;
  }, 5),
  dirt: (S) => build(S, (u, v, o) => {
    const n = fbm(u, v, 8, 8, 6, 31);
    const pebble = smooth(0.7, 0.8, vnoise(u, v, 40, 40, 32));
    const k = 0.5 + n * 0.7;
    set(o, 0.17 * k + pebble * 0.06, 0.12 * k + pebble * 0.05, 0.08 * k + pebble * 0.04);
    o.ro = 0.95; o.h = n + pebble * 0.5;
  }, 4),
  // Baldosa de hospital sucia y húmeda
  tile: (S) => build(S, (u, v, o) => {
    const tu = u * 6, tv = v * 6;
    const fx = tu - Math.floor(tu), fy = tv - Math.floor(tv);
    const grout = 1 - smooth(0.0, 0.035, Math.min(fx, fy, 1 - fx, 1 - fy));
    const id = hash(Math.floor(tu), Math.floor(tv), 41);
    const checker = (Math.floor(tu) + Math.floor(tv)) % 2 === 0;
    const grime = fbm(u, v, 5, 5, 6, 42);
    const stain = smooth(0.6, 0.78, fbm(u, v, 3, 3, 5, 43));
    const crack = smooth(0.7, 0.9, ridged(u, v, 4, 3, 44)) * (id > 0.7 ? 1 : 0);
    let r = checker ? 0.58 : 0.30, g = checker ? 0.59 : 0.37, b = checker ? 0.55 : 0.34;
    const k = (0.55 + grime * 0.55) * (0.92 + id * 0.16);
    r *= k; g *= k; b *= k;
    r = mix(r, 0.22, stain * 0.7); g = mix(g, 0.15, stain * 0.7); b = mix(b, 0.08, stain * 0.7);
    r = mix(r, 0.07, grout); g = mix(g, 0.07, grout); b = mix(b, 0.06, grout);
    r *= 1 - crack * 0.6; g *= 1 - crack * 0.6; b *= 1 - crack * 0.6;
    set(o, r, g, b);
    o.ro = mix(0.18 + grime * 0.35, 0.95, grout);
    o.h = 1 - grout - crack * 0.5 + grime * 0.08;
  }, 3),
  // Pared de hospital: zócalo verde, franja y pintura crema con humedad
  wall: (S) => build(S, (u, v, o) => {
    const peel = smooth(0.66, 0.69, fbm(u, v, 5, 4, 5, 51));
    const drip = fbm(u, v, 22, 1.5, 4, 52) * smooth(0.25, 1.0, v);
    const grime = fbm(u, v, 6, 6, 5, 53);
    const mold = smooth(0.62, 0.8, fbm(u, v, 7, 7, 5, 54)) * (1 - v * 0.6);
    let r, g, b;
    if (v < 0.36) { r = 0.20; g = 0.32; b = 0.29; }
    else if (v < 0.39) { r = 0.10; g = 0.14; b = 0.13; }
    else { r = 0.60; g = 0.56; b = 0.46; }
    const k = 0.7 + grime * 0.45;
    r *= k; g *= k; b *= k;
    const d = smooth(0.55, 0.85, drip);
    r = mix(r, 0.22, d * 0.75); g = mix(g, 0.17, d * 0.75); b = mix(b, 0.10, d * 0.75);
    r = mix(r, 0.30, peel); g = mix(g, 0.30, peel); b = mix(b, 0.29, peel);
    r = mix(r, 0.04, mold); g = mix(g, 0.06, mold); b = mix(b, 0.04, mold);
    if (v < 0.06) { r *= 0.5; g *= 0.5; b *= 0.5; }
    set(o, r, g, b);
    o.ro = 0.75 - d * 0.3 + peel * 0.2;
    o.h = 1 - peel * 0.6 + grime * 0.1 + (v > 0.36 && v < 0.39 ? 0.3 : 0);
  }, 3),
  ceiling: (S) => build(S, (u, v, o) => {
    const tu = u * 2, tv = v * 2;
    const fx = tu - Math.floor(tu), fy = tv - Math.floor(tv);
    const grid = 1 - smooth(0, 0.025, Math.min(fx, fy, 1 - fx, 1 - fy));
    const dots = vnoise(u, v, 160, 160, 61);
    const stain = smooth(0.55, 0.75, fbm(u, v, 3, 3, 5, 62));
    const ring = Math.abs(Math.sin(fbm(u, v, 3, 3, 4, 62) * 60)) * stain;
    let base = 0.5 + dots * 0.08;
    let r = base, g = base * 0.97, b = base * 0.9;
    r = mix(r, 0.28, stain * 0.8 + ring * 0.1); g = mix(g, 0.2, stain * 0.8); b = mix(b, 0.1, stain * 0.8);
    r = mix(r, 0.18, grid); g = mix(g, 0.18, grid); b = mix(b, 0.18, grid);
    set(o, r, g, b);
    o.ro = mix(0.95, 0.4, grid);
    o.h = 1 - grid + dots * 0.2;
  }, 2),
  // Muro de ladrillo/piedra de catacumbas
  brick: (S) => build(S, (u, v, o) => {
    const rows = 10, cols = 4;
    const row = Math.floor(v * rows);
    const off = (row % 2) * 0.5;
    const cu = u * cols + off;
    const col = Math.floor(cu);
    const fx = cu - col, fy = v * rows - row;
    const id = hash(wrap(col, cols), row, 71);
    const dEdge = Math.min(Math.min(fx, 1 - fx) / cols, Math.min(fy, 1 - fy) / rows) * rows;
    const mortar = 1 - smooth(0.03, 0.1, dEdge + (fbm(u, v, 16, 16, 3, 72) - 0.5) * 0.06);
    const n = fbm(u, v, 12, 12, 5, 73);
    const damp = smooth(0.5, 0.8, fbm(u, v, 3, 2, 4, 74)) * (1 - v);
    let k = (0.55 + id * 0.35) * (0.7 + n * 0.5);
    let r = 0.30 * k, g = 0.26 * k, b = 0.22 * k;
    r = mix(r, 0.08, mortar); g = mix(g, 0.075, mortar); b = mix(b, 0.07, mortar);
    r = mix(r, r * 0.4, damp); g = mix(g, g * 0.5, damp); b = mix(b, b * 0.45, damp);
    set(o, r, g, b);
    o.ro = mix(0.85, 0.35, damp) + mortar * 0.1;
    o.h = (1 - mortar) * (0.8 + n * 0.3);
  }, 5),
  flagstone: (S) => build(S, (u, v, o) => {
    const [f1, f2, id] = worley(u, v, 5, 81);
    const edge = 1 - smooth(0.02, 0.09, f2 - f1);
    const n = fbm(u, v, 10, 10, 5, 82);
    const wet = smooth(0.6, 0.75, fbm(u, v, 3, 3, 4, 83));
    let k = (0.55 + id * 0.3) * (0.7 + n * 0.5);
    let r = 0.27 * k, g = 0.25 * k, b = 0.23 * k;
    r = mix(r, 0.05, edge); g = mix(g, 0.05, edge); b = mix(b, 0.05, edge);
    r *= 1 - wet * 0.4; g *= 1 - wet * 0.4; b *= 1 - wet * 0.35;
    set(o, r, g, b);
    o.ro = mix(0.85, 0.12, wet) + edge * 0.1;
    o.h = (1 - edge) * (0.7 + n * 0.4);
  }, 4),
  skin: (S) => build(S, (u, v, o) => {
    const n = fbm(u, v, 6, 6, 5, 91);
    const vein = smooth(0.55, 0.9, ridged(u, v, 5, 3, 92));
    const bruise = smooth(0.6, 0.8, fbm(u, v, 4, 4, 4, 93));
    const blood = smooth(0.7, 0.78, fbm(u, v, 5, 5, 5, 94));
    let r = 0.52 + n * 0.12, g = 0.50 + n * 0.1, b = 0.45 + n * 0.08;
    r = mix(r, 0.25, vein * 0.6); g = mix(g, 0.22, vein * 0.6); b = mix(b, 0.35, vein * 0.6);
    r = mix(r, 0.28, bruise * 0.6); g = mix(g, 0.26, bruise * 0.6); b = mix(b, 0.30, bruise * 0.6);
    r = mix(r, 0.25, blood); g = mix(g, 0.02, blood); b = mix(b, 0.02, blood);
    set(o, r, g, b);
    o.ro = 0.55 - blood * 0.3;
    o.h = n * 0.5 + vein * 0.6;
  }, 3),
  gown: (S) => build(S, (u, v, o) => {
    const weave = (Math.sin(u * 600) * Math.sin(v * 600)) * 0.5 + 0.5;
    const dirt = fbm(u, v, 5, 5, 5, 101);
    const blood = smooth(0.62, 0.72, fbm(u, v, 4, 4, 5, 102));
    let r = 0.55, g = 0.60, b = 0.62;
    const k = 0.6 + dirt * 0.5;
    r *= k; g *= k; b *= k;
    r = mix(r, 0.22, blood); g = mix(g, 0.02, blood); b = mix(b, 0.02, blood);
    set(o, r, g, b); o.ro = 0.95 - blood * 0.4; o.h = weave * 0.3 + dirt * 0.3;
  }, 2),
  camo: (S) => build(S, (u, v, o) => {
    const a = fbm(u, v, 4, 4, 4, 111), b2 = fbm(u, v, 6, 6, 4, 112);
    const weave = (Math.sin(u * 700) + Math.sin(v * 700)) * 0.25 + 0.5;
    let r = 0.16, g = 0.17, b = 0.12;
    if (a > 0.55) { r = 0.09; g = 0.10; b = 0.07; }
    if (b2 > 0.6) { r = 0.22; g = 0.20; b = 0.15; }
    const k = 0.85 + weave * 0.2;
    set(o, r * k, g * k, b * k); o.ro = 0.95; o.h = weave * 0.4;
  }, 2),
  metal: (S) => build(S, (u, v, o) => {
    const n = fbm(u, v, 8, 8, 4, 121);
    const scratch = smooth(0.8, 0.95, vnoise(u, v, 4, 200, 122));
    const k = 0.2 + n * 0.1 + scratch * 0.25;
    set(o, k, k, k * 1.02); o.ro = 0.45 - scratch * 0.2 + n * 0.1; o.h = n * 0.3 - scratch * 0.3;
  }, 1),
  wood: (S) => build(S, (u, v, o) => {
    const n = fbm(u, v, 3, 12, 4, 131);
    const grain = Math.sin((u * 30 + n * 6) * Math.PI) * 0.5 + 0.5;
    const k = 0.55 + grain * 0.3 + n * 0.2;
    set(o, 0.26 * k, 0.16 * k, 0.09 * k); o.ro = 0.8; o.h = grain * 0.5;
  }, 2),
  robe: (S) => build(S, (u, v, o) => {
    const n = fbm(u, v, 8, 3, 5, 141);
    const k = 0.03 + n * 0.05;
    set(o, k, k, k * 1.1); o.ro = 1; o.h = n;
  }, 2),
};
const SIZES = { skin: 256, gown: 256, camo: 256, metal: 256, wood: 256, robe: 128, bark: 256, dirt: 256 };
const cache = {};
export function getTex(name, quality = 'high') {
  if (cache[name]) return cache[name];
  let s = SIZES[name] || 512;
  if (quality === 'low') s = Math.max(128, s / 2);
  cache[name] = GEN[name](s);
  return cache[name];
}

// ---------- Texturas de lienzo (decals, sprites) ----------
function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
let rngS = 12345;
const rnd = () => { rngS = (rngS * 16807) % 2147483647; return rngS / 2147483647; };

export function bloodTex() {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = 'rgba(70,0,0,0.95)';
    for (let i = 0; i < 26; i++) {
      const r = 10 + rnd() * 50 * (i < 3 ? 1.6 : 0.6);
      const a = rnd() * Math.PI * 2, d = i < 3 ? 0 : 30 + rnd() * 80;
      g.beginPath(); g.arc(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, r * (i < 3 ? 1 : 0.4), 0, Math.PI * 2); g.fill();
    }
    g.fillStyle = 'rgba(40,0,0,0.9)';
    for (let i = 0; i < 60; i++) { g.beginPath(); g.arc(rnd() * w, rnd() * h, rnd() * 4, 0, 7); g.fill(); }
  });
}
export function writingTex(text) {
  return canvasTex(1024, 256, (g, w, h) => {
    g.font = 'bold 120px "Times New Roman", serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = 'rgba(95,4,2,0.92)';
    g.save(); g.translate(w / 2, h / 2 - 20); g.rotate(-0.03);
    g.fillText(text, 0, 0); g.restore();
    // chorreones
    const m = g.measureText(text).width;
    for (let i = 0; i < 28; i++) {
      const x = w / 2 - m / 2 + rnd() * m, y = h / 2 + 10 + rnd() * 20, len = 20 + rnd() * 90;
      g.fillRect(x, y, 2 + rnd() * 4, len);
      g.beginPath(); g.arc(x + 2, y + len, 3 + rnd() * 2, 0, 7); g.fill();
    }
  });
}
export function glowTex() {
  return canvasTex(128, 128, (g) => {
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,220,160,0.6)'); gr.addColorStop(1, 'rgba(255,160,60,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  });
}
export function flashTex() {
  return canvasTex(128, 128, (g) => {
    g.translate(64, 64);
    for (let i = 0; i < 7; i++) {
      g.rotate((Math.PI * 2) / 7 + rnd() * 0.3);
      const gr = g.createLinearGradient(0, 0, 60, 0);
      gr.addColorStop(0, 'rgba(255,240,200,1)'); gr.addColorStop(1, 'rgba(255,140,40,0)');
      g.fillStyle = gr; g.beginPath(); g.moveTo(0, -6); g.lineTo(60, 0); g.lineTo(0, 6); g.fill();
    }
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, 30);
    gr.addColorStop(0, 'rgba(255,255,230,1)'); gr.addColorStop(1, 'rgba(255,180,80,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 30, 0, 7); g.fill();
  });
}
export function dotTex() {
  return canvasTex(32, 32, (g) => {
    const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
  });
}
export function sigilTex() {
  return canvasTex(512, 512, (g, w) => {
    g.strokeStyle = 'rgba(120,10,5,0.95)'; g.lineWidth = 6; g.translate(w / 2, w / 2);
    g.beginPath(); g.arc(0, 0, 220, 0, 7); g.stroke();
    g.beginPath(); g.arc(0, 0, 180, 0, 7); g.stroke();
    for (let i = 0; i < 12; i++) {
      g.save(); g.rotate((i / 12) * Math.PI * 2); g.translate(0, -200);
      g.beginPath(); g.moveTo(-8, -10); g.lineTo(8, 10); g.moveTo(8, -10); g.lineTo(-8, 10); g.moveTo(0, -14); g.lineTo(0, 14); g.stroke();
      g.restore();
    }
    g.beginPath();
    for (let i = 0; i <= 7; i++) { const a = (i * 3 / 7) * Math.PI * 2; g.lineTo(Math.sin(a) * 175, -Math.cos(a) * 175); }
    g.stroke();
    g.beginPath(); g.arc(0, 0, 40, 0, 7); g.stroke();
  });
}

// Rostro para el susto de pantalla (dibujado proceduralmente)
export function drawScareFace(canvas) {
  const w = canvas.width = 900, h = canvas.height = 900, g = canvas.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
  const gr = g.createRadialGradient(450, 420, 40, 450, 450, 380);
  gr.addColorStop(0, '#d8d4c8'); gr.addColorStop(0.55, '#8d8a80'); gr.addColorStop(1, 'rgba(0,0,0,1)');
  g.fillStyle = gr;
  g.beginPath(); g.ellipse(450, 450, 290, 400, 0, 0, Math.PI * 2); g.fill();
  // venas
  g.strokeStyle = 'rgba(60,30,70,0.5)'; g.lineWidth = 2;
  for (let i = 0; i < 40; i++) {
    g.beginPath(); let x = 200 + rnd() * 500, y = 150 + rnd() * 600; g.moveTo(x, y);
    for (let k = 0; k < 6; k++) { x += (rnd() - 0.5) * 60; y += (rnd() - 0.5) * 60; g.lineTo(x, y); }
    g.stroke();
  }
  // ojos vacíos
  for (const ex of [330, 570]) {
    const eg = g.createRadialGradient(ex, 380, 5, ex, 380, 95);
    eg.addColorStop(0, '#000'); eg.addColorStop(0.7, '#050000'); eg.addColorStop(1, 'rgba(20,0,0,0)');
    g.fillStyle = eg; g.beginPath(); g.ellipse(ex, 380, 85, 105, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(255,240,230,0.9)'; g.beginPath(); g.arc(ex + 6, 390, 6, 0, 7); g.fill();
    g.fillStyle = 'rgba(40,0,0,0.9)';
    for (let k = 0; k < 4; k++) g.fillRect(ex - 40 + rnd() * 80, 440, 4 + rnd() * 5, 80 + rnd() * 160);
  }
  // boca desencajada
  const mg = g.createRadialGradient(450, 690, 10, 450, 690, 170);
  mg.addColorStop(0, '#000'); mg.addColorStop(0.8, '#120000'); mg.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = mg; g.beginPath(); g.ellipse(450, 680, 110, 190, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#b9b19a';
  for (let k = 0; k < 9; k++) { g.beginPath(); g.moveTo(370 + k * 20, 520); g.lineTo(380 + k * 20, 560 + rnd() * 30); g.lineTo(390 + k * 20, 520); g.fill(); }
  // cabello negro, mojado, cayendo sobre el rostro (la Llorona)
  g.strokeStyle = 'rgba(0,0,0,0.92)';
  for (let i = 0; i < 260; i++) {
    const side = rnd() < 0.5 ? -1 : 1, x0 = 450 + side * (40 + rnd() * 260) * (rnd() < 0.15 ? 0.4 : 1);
    g.lineWidth = 2 + rnd() * 5; g.beginPath(); g.moveTo(450 + (x0 - 450) * 0.3, 40);
    g.bezierCurveTo(x0, 250, x0 + (rnd() - 0.5) * 60, 600, x0 + (rnd() - 0.5) * 80, 900); g.stroke();
  }
}
