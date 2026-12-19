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
  // Suelo de bosque: hojarasca, agujas de pino, musgo y tierra húmeda
  forest: (S) => build(S, (u, v, o) => {
    const n = fbm(u, v, 4, 4, 6, 301);
    const moss = smooth(0.45, 0.7, fbm(u, v, 6, 6, 5, 302) + (n - 0.5) * 0.3);
    const [f1, , id] = worley(u, v, 22, 303);
    const leaf = smooth(0.42, 0.18, f1) * (id < 0.55 ? 1 : 0);
    const needle = Math.pow(vnoise(u * 1.0 + v * 0.3, v, 180, 30, 304), 6) + Math.pow(vnoise(v, u * 0.8 + v * 0.2, 150, 26, 305), 6);
    const fine = fbm(u, v, 64, 64, 2, 306);
    let r = 0.13, g = 0.10, b = 0.07;
    r = mix(r, 0.10, moss); g = mix(g, 0.15, moss); b = mix(b, 0.06, moss);
    const lc = 0.5 + id * 0.9;
    r = mix(r, 0.24 * lc, leaf * 0.85); g = mix(g, 0.13 * lc, leaf * 0.85); b = mix(b, 0.06 * lc, leaf * 0.85);
    r = mix(r, 0.30, clamp01(needle) * 0.6); g = mix(g, 0.19, clamp01(needle) * 0.6); b = mix(b, 0.09, clamp01(needle) * 0.6);
    const k = 0.62 + n * 0.55 + (fine - 0.5) * 0.25;
    set(o, r * k, g * k, b * k);
    o.ro = 0.9 - leaf * 0.15 + moss * 0.05;
    o.h = n * 0.5 + leaf * 0.5 + clamp01(needle) * 0.35 + fine * 0.2;
  }, 3),
  // Camino de terracería: roderas, grava y lodo
  road: (S) => build(S, (u, v, o) => {
    const n = fbm(u, v, 3, 6, 6, 311);
    const rut = Math.exp(-Math.pow((u - 0.27) / 0.07, 2)) + Math.exp(-Math.pow((u - 0.73) / 0.07, 2));
    const [f1, , id] = worley(u, v, 46, 312);
    const pebble = smooth(0.32, 0.12, f1) * (id < 0.4 ? 1 : 0);
    const wet = smooth(0.55, 0.75, fbm(u, v, 3, 5, 4, 313)) * (0.4 + rut * 0.6);
    const fine = fbm(u, v, 64, 96, 2, 314);
    const k = 0.55 + n * 0.6 + (fine - 0.5) * 0.3 - rut * 0.12;
    let r = 0.22 * k, g = 0.16 * k, b = 0.11 * k;
    const pc = 0.28 + id * 0.5;
    r = mix(r, pc, pebble); g = mix(g, pc * 0.92, pebble); b = mix(b, pc * 0.85, pebble);
    r = mix(r, 0.07, wet * 0.7); g = mix(g, 0.055, wet * 0.7); b = mix(b, 0.045, wet * 0.7);
    set(o, r, g, b);
    o.ro = mix(0.95, 0.15, wet) - pebble * 0.1;
    o.h = n * 0.6 - rut * 0.5 + pebble * 0.6 + fine * 0.15 - wet * 0.3;
  }, 4),
  // Corteza de pino: placas profundas
  pinebark: (S) => build(S, (u, v, o) => {
    const [f1, f2, id] = worley(u * 1.0, v * 0.35, 9, 321);
    const plate = smooth(0.0, 0.18, f2 - f1);
    const n = fbm(u, v, 12, 4, 4, 322);
    const k = (0.35 + plate * 0.55 + n * 0.35) * (0.8 + id * 0.4);
    set(o, 0.20 * k, 0.13 * k, 0.09 * k);
    o.ro = 0.95; o.h = plate * 0.9 + n * 0.3;
  }, 6),
  // Adobe encalado: cal descascarada que deja ver los bloques
  adobe: (S) => build(S, (u, v, o) => {
    const n = fbm(u, v, 5, 5, 6, 331);
    const peel = smooth(0.58, 0.63, fbm(u, v, 4, 4, 5, 332) + (1 - v) * 0.12);
    const by = v * 6, bx = u * 3 + (Math.floor(by) % 2) * 0.5;
    const mortar = Math.max(smooth(0.06, 0.0, Math.abs(by - Math.round(by))), smooth(0.04, 0.0, Math.abs(bx - Math.round(bx))));
    const stain = smooth(0.3, 1.0, v) * fbm(u, v, 16, 2, 3, 333);
    const fine = fbm(u, v, 48, 48, 2, 334);
    let w = 0.78 + n * 0.12 + (fine - 0.5) * 0.08;
    let r = w, g = w * 0.97, b = w * 0.92;
    const ab = 0.32 + n * 0.12;
    r = mix(r, mix(ab * 1.0, 0.18, mortar), peel); g = mix(g, mix(ab * 0.74, 0.16, mortar), peel); b = mix(b, mix(ab * 0.55, 0.13, mortar), peel);
    const s = smooth(0.4, 0.8, stain) * 0.5;
    r = mix(r, 0.2, s); g = mix(g, 0.17, s); b = mix(b, 0.12, s);
    set(o, r, g, b);
    o.ro = 0.92; o.h = (1 - peel) * 0.5 + n * 0.3 + fine * 0.15 - mortar * peel * 0.4;
  }, 3),
  // Teja de barro
  teja: (S) => build(S, (u, v, o) => {
    const cols = 8, rows = 6;
    const cu = u * cols, row = Math.floor(v * rows), fv = v * rows - row;
    const fu = (cu + (row % 2) * 0.5) % 1;
    const curve = Math.sin(fu * Math.PI);
    const id = hash(Math.floor(cu + (row % 2) * 0.5), row, 341);
    const n = fbm(u, v, 8, 8, 4, 342);
    const lip = smooth(0.85, 1.0, fv);
    const moss = smooth(0.6, 0.8, fbm(u, v, 5, 5, 4, 343)) * (1 - curve * 0.5);
    const k = (0.5 + curve * 0.45) * (0.75 + id * 0.45) * (0.8 + n * 0.4) * (1 - lip * 0.5);
    let r = 0.52 * k, g = 0.24 * k, b = 0.14 * k;
    r = mix(r, 0.12, moss); g = mix(g, 0.14, moss); b = mix(b, 0.07, moss);
    set(o, r, g, b);
    o.ro = 0.8; o.h = curve * 0.8 - lip * 0.5 + n * 0.15;
  }, 5),
  // Tablones gastados (rancho, granero, puente)
  plank: (S) => build(S, (u, v, o) => {
    const boards = 5, bi = Math.floor(u * boards), fu = u * boards - bi;
    const id = hash(bi, 0, 351);
    const grain = fbm(u * 0.2 + id, v, 3, 30, 4, 352 + bi);
    const gap = smooth(0.04, 0.0, Math.min(fu, 1 - fu));
    const knot = smooth(0.08, 0.0, Math.hypot((fu - 0.5) * 0.6, (v - id) * 2) - 0.02) * (id > 0.6 ? 1 : 0);
    const k = (0.4 + grain * 0.55) * (0.7 + id * 0.5) * (1 - gap * 0.85) * (1 - knot * 0.5);
    set(o, 0.30 * k, 0.24 * k, 0.18 * k);
    o.ro = 0.88; o.h = grain * 0.5 - gap * 0.9 - knot * 0.3;
  }, 3),
  // Ondas de agua (solo normal)
  water: (S) => build(S, (u, v, o) => {
    const n = fbm(u, v, 6, 6, 5, 361) * 0.6 + fbm(u, v, 14, 10, 3, 362) * 0.4;
    set(o, 0, 0, 0); o.ro = 0.05; o.h = n;
  }, 3),
  robe: (S) => build(S, (u, v, o) => {
    const n = fbm(u, v, 8, 3, 5, 141);
    const k = 0.03 + n * 0.05;
    set(o, k, k, k * 1.1); o.ro = 1; o.h = n;
  }, 2),
};
const SIZES = { water: 256, pinebark: 256, plank: 256, skin: 256, gown: 256, camo: 256, metal: 256, wood: 256, robe: 128, bark: 256, dirt: 256 };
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

// ---------- Follaje y atmósfera (tarjetas con alfa) ----------
function seededRnd(seed) { let s = seed; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
function foliageTex(draw, size = 256) {
  const t = canvasTex(size, size, draw);
  t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4;
  return t;
}
// Rama de pino: tallo con agujas largas en abanico
export function needleTex() {
  return foliageTex((g, w, h) => {
    const r = seededRnd(77);
    const twigs = [[w / 2, h, w / 2 + 6, 8, 0]];
    for (let i = 0; i < 7; i++) { const t = 0.2 + i * 0.1; twigs.push([w / 2 + 3 * t, h * (1 - t * 0.9), w / 2 + (i % 2 ? -1 : 1) * (60 + r() * 40), h * (1 - t * 0.9) - 50 - r() * 30, 1]); }
    for (const [x0, y0, x1, y1, side] of twigs) {
      g.strokeStyle = 'rgb(48,34,22)'; g.lineWidth = side ? 2 : 4; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
      const n = side ? 26 : 50, dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy), ux = dx / len, uy = dy / len;
      for (let i = 0; i < n; i++) {
        const t = i / n, px = x0 + dx * t, py = y0 + dy * t;
        for (const s of [-1, 1]) {
          const a = Math.atan2(uy, ux) + s * (0.45 + r() * 0.35), L = (side ? 26 : 34) * (0.6 + r() * 0.5) * (1 - t * 0.35);
          const k = 0.55 + r() * 0.5;
          g.strokeStyle = `rgb(${(22 + r() * 18) * k | 0},${(48 + r() * 30) * k | 0},${(26 + r() * 14) * k | 0})`;
          g.lineWidth = 1.4 + r() * 0.8; g.beginPath(); g.moveTo(px, py); g.lineTo(px + Math.cos(a) * L, py + Math.sin(a) * L); g.stroke();
        }
      }
    }
  });
}
// Racimo de hojas de encino
export function leafTex() {
  return foliageTex((g, w, h) => {
    const r = seededRnd(91);
    g.strokeStyle = 'rgb(46,32,20)'; g.lineWidth = 3;
    const tips = [];
    for (let i = 0; i < 6; i++) { const a = -Math.PI / 2 + (r() - 0.5) * 2.2, L = 70 + r() * 50; const x1 = w / 2 + Math.cos(a) * L, y1 = h * 0.85 + Math.sin(a) * L; g.beginPath(); g.moveTo(w / 2, h * 0.85); g.lineTo(x1, y1); g.stroke(); tips.push([x1, y1]); }
    for (let i = 0; i < 150; i++) {
      const [tx, ty] = tips[i % tips.length], d = r() * 60, a = r() * Math.PI * 2;
      const x = tx + Math.cos(a) * d * 0.8, y = ty + Math.sin(a) * d * 0.7;
      if (x < 12 || x > w - 12 || y < 12 || y > h - 12) continue;
      const k = 0.5 + r() * 0.6, yel = r() < 0.12;
      g.fillStyle = yel ? `rgb(${92 * k | 0},${74 * k | 0},${28 * k | 0})` : `rgb(${(28 + r() * 16) * k | 0},${(52 + r() * 26) * k | 0},${(22 + r() * 12) * k | 0})`;
      g.save(); g.translate(x, y); g.rotate(r() * 6.28); g.beginPath(); g.ellipse(0, 0, 11 + r() * 6, 5 + r() * 3, 0, 0, 7); g.fill();
      g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 1; g.beginPath(); g.moveTo(-10, 0); g.lineTo(10, 0); g.stroke(); g.restore();
    }
  });
}
// Helecho
export function fernTex() {
  return foliageTex((g, w, h) => {
    const r = seededRnd(55);
    for (let f = 0; f < 5; f++) {
      const a0 = -Math.PI / 2 + (f - 2) * 0.42 + (r() - 0.5) * 0.2, L = 180 + r() * 50;
      let x = w / 2, y = h, a = a0;
      for (let i = 0; i < 40; i++) {
        const t = i / 40, step = L / 40;
        const nx = x + Math.cos(a) * step, ny = y + Math.sin(a) * step;
        g.strokeStyle = 'rgb(40,58,26)'; g.lineWidth = 2.2 * (1 - t) + 0.6; g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke();
        const ll = 26 * Math.sin(Math.min(1, t * 1.3) * Math.PI) * (0.8 + r() * 0.3);
        for (const s of [-1, 1]) {
          const la = a + s * 1.2, k = 0.6 + r() * 0.5;
          g.fillStyle = `rgb(${34 * k | 0},${70 * k | 0},${26 * k | 0})`;
          g.save(); g.translate(nx, ny); g.rotate(la); g.beginPath(); g.ellipse(ll / 2, 0, ll / 2, 3.2 * (1 - t * 0.5), 0, 0, 7); g.fill(); g.restore();
        }
        x = nx; y = ny; a += (a0 < -Math.PI / 2 ? -1 : 1) * 0.018;
      }
    }
  });
}
// Bocanada de neblina
export function mistTex() {
  return canvasTex(256, 256, (g, w, h) => {
    const r = seededRnd(13);
    for (let i = 0; i < 40; i++) {
      const x = w / 2 + (r() - 0.5) * 120, y = h / 2 + (r() - 0.5) * 60, rad = 30 + r() * 70;
      const gr = g.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, 'rgba(255,255,255,0.10)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
    }
  });
}
// Barrilete gigante (cometa guatemalteca de papel de china)
export function kiteTex() {
  return canvasTex(512, 512, (g, w, h) => {
    const cx = w / 2, cy = h / 2, R = 240;
    const cols = ['#c0263a', '#f2b632', '#1f7fb8', '#3aa655', '#8e3fa6', '#f07c22', '#e8e0d0'];
    for (let ring = 6; ring >= 0; ring--) {
      const rr = R * (ring + 1) / 7;
      for (let s = 0; s < 16; s++) {
        g.fillStyle = cols[(s + ring * 3) % cols.length];
        g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, rr, (s / 16) * Math.PI * 2, ((s + 1) / 16) * Math.PI * 2); g.closePath(); g.fill();
      }
    }
    g.fillStyle = '#f5efe2'; g.beginPath(); g.arc(cx, cy, 52, 0, 7); g.fill();
    g.fillStyle = '#1f2a44'; g.font = 'bold 30px serif'; g.textAlign = 'center'; g.fillText('Q.E.P.D.', cx, cy + 10);
    const r = seededRnd(5);
    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 14; i++) { g.beginPath(); g.arc(cx + (r() - 0.5) * 400, cy + (r() - 0.5) * 400, 10 + r() * 30, 0, 7); g.fill(); }
    g.globalCompositeOperation = 'source-over';
    g.strokeStyle = 'rgba(30,20,10,0.6)'; g.lineWidth = 4;
    for (let s = 0; s < 8; s++) { g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(s * Math.PI / 4) * R, cy + Math.sin(s * Math.PI / 4) * R); g.stroke(); }
    g.globalCompositeOperation = 'destination-in';
    g.beginPath(); g.arc(cx, cy, R, 0, 7); g.fill();
  });
}
// Letrero pintado a mano
export function signTex(lines, bg = '#d8cfb8', fg = '#2a1a10') {
  return canvasTex(512, 256, (g, w, h) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    const r = seededRnd(lines[0].length * 31 + 7);
    for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '255,255,255'},${r() * 0.08})`; g.fillRect(r() * w, r() * h, 2 + r() * 6, 1 + r() * 3); }
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    lines.forEach((l, i) => { g.font = `bold ${i ? 46 : 72}px Georgia, serif`; g.fillText(l, w / 2, h / 2 + (i - (lines.length - 1) / 2) * 80); });
    g.fillStyle = 'rgba(60,30,10,0.35)'; for (let i = 0; i < 6; i++) g.fillRect(r() * w, 0, 3 + r() * 4, h * r());
  });
}
// Musgo colgante (barba de viejo) para los árboles de hoja ancha
export function mossTex() {
  return foliageTex((g, w, h) => {
    const r = seededRnd(311);
    for (let i = 0; i < 140; i++) {
      let x = 10 + r() * (w - 20), y = r() * 12;
      const L = h * (0.35 + r() * 0.65), k = 0.5 + r() * 0.5;
      g.strokeStyle = `rgba(${110 * k | 0},${125 * k | 0},${96 * k | 0},${0.75 + r() * 0.25})`; g.lineWidth = 0.8 + r() * 1.6;
      g.beginPath(); g.moveTo(x, y);
      for (let s = 0; s < 20; s++) { x += (r() - 0.5) * 3; y += L / 20; g.lineTo(x, y); }
      g.stroke();
    }
  }, 256);
}
