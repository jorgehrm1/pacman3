// «EL CAMINO» — escenario de historia: el carro se arruina en el monte y hay que caminar
// hasta San Martín. Rancho (Sombrerón) → cementerio (Llorona) → río (Siguanaba) →
// granja (Chupacabras) → entrada del pueblo (Cadejo).
// Todo es procedural: bosque instanciado por tramos, pasto con viento, agua, neblina y cielo.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { getTex, glowTex, needleTex, leafTex, fernTex, mistTex, kiteTex, signTex, mossTex } from './textures.js';
import * as M from './models.js';

const V3 = THREE.Vector3;
function mulberry(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function rep(tex, rx, ry = rx) { const t = tex.clone(); t.repeat.set(rx, ry); t.needsUpdate = true; return t; }
function pbr(name, q, rx, ry, o = {}) {
  const t = getTex(name, q);
  return new THREE.MeshStandardMaterial({ map: rep(t.map, rx, ry), normalMap: rep(t.normalMap, rx, ry), roughnessMap: rep(t.roughnessMap, rx, ry), ...o });
}
function sh(m, cast = true) { m.castShadow = cast; m.receiveShadow = true; return m; }
function n2(x, z) { // ruido de valor 2D barato (para relieve y colocación)
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi;
  const h = (a, b) => { let t = Math.imul(a, 374761393) ^ Math.imul(b, 668265263); t = Math.imul(t ^ (t >>> 13), 1274126177); return ((t ^ (t >>> 16)) >>> 0) / 4294967296; };
  const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  const a = h(xi, zi), b = h(xi + 1, zi), c = h(xi, zi + 1), d = h(xi + 1, zi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

// ------------------------------------------------------------ Trazado
const curve = (z) => 4.5 * Math.sin(z / 38) + 2.2 * Math.sin(z / 97 + 1.3);
const RX_T = curve(-140);
export const roadX = (z) => { const k = sstep(-122, -140, z); return curve(z) * (1 - k) + RX_T * k; };
const riverZ = (x) => -16 + 1.6 * Math.sin(x / 9) + 0.8 * Math.sin(x / 4.3);
const Z = { car: 186, rancho: 112, ermita1: 84, cem: 40, river: -16, farm: -84, ermita2: -112, gate: -134, church: -200 };
const BX = roadX(Z.river); // puente
const RAN = { x: roadX(Z.rancho) + 18, z: Z.rancho };
const FARM = { x: roadX(Z.farm) - 19, z: Z.farm };
const CEM = { x: roadX(Z.cem) - 3, z: Z.cem, w: 44, d: 42 };

// ------------------------------------------------------------ Viento compartido
const windU = { value: 0 };
function windy(mat, k, mode) {
  mat.onBeforeCompile = (s) => {
    s.uniforms.uWind = windU;
    s.vertexShader = 'uniform float uWind;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec2 ip = vec2(instanceMatrix[3][0], instanceMatrix[3][2]);
      #else
        vec2 ip = vec2(0.0);
      #endif
      float ph = ip.x * 0.21 + ip.y * 0.17;
      float hk = ${mode === 'grass' ? 'position.y * position.y * 2.2' : 'max(position.y - 2.5, 0.0) * 0.018'};
      float gust = 0.6 + 0.4 * sin(uWind * 0.31 + ip.y * 0.02);
      transformed.x += sin(uWind * 1.7 + ph + position.y * 0.5) * ${k.toFixed(3)} * hk * gust;
      transformed.z += cos(uWind * 1.3 + ph * 1.3) * ${(k * 0.7).toFixed(3)} * hk * gust;`);
  };
  mat.customProgramCacheKey = () => 'wind-' + mode + k;
}

// ------------------------------------------------------------ Musgo y humedad en la base de troncos y raíces (por altura local)
function mossyBase(mat, h) {
  mat.onBeforeCompile = (s) => {
    s.vertexShader = 'varying vec3 vObjP;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vObjP = position;');
    s.fragmentShader = 'varying vec3 vObjP;\n' + s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      float mn = fract(sin(dot(floor(vObjP * 9.0), vec3(12.9898, 78.233, 37.719))) * 43758.5453);
      float sideM = 0.55 + 0.45 * sin(atan(vObjP.z, vObjP.x) * 3.0 + vObjP.y * 4.0);
      float mh = 1.0 - smoothstep(0.1, ${h.toFixed(2)}, vObjP.y);
      float mm = clamp(mh * sideM * (0.7 + 0.6 * mn), 0.0, 1.0);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.13, 0.16, 0.085) * (0.75 + 0.5 * mn), mm * 0.85);
      diffuseColor.rgb *= 1.0 - 0.4 * (1.0 - smoothstep(0.0, ${(h * 0.4).toFixed(2)}, vObjP.y));`);
  };
  mat.customProgramCacheKey = () => 'moss' + h;
}
// raíz serpenteante semienterrada a lo largo de +x, con ramificación y grosor decreciente
function rootGeo(seed) {
  const r = mulberry(seed), parts = [];
  const tube = (pts, r0, seg) => {
    const c = new THREE.CatmullRomCurve3(pts), g = new THREE.TubeGeometry(c, seg, r0, 7, false), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const t = Math.floor(i / 8) / seg, cp = c.getPointAt(t), k = 1 - 0.8 * t;
      p.setXYZ(i, cp.x + (p.getX(i) - cp.x) * k, cp.y + (p.getY(i) - cp.y) * k * 0.75, cp.z + (p.getZ(i) - cp.z) * k); }
    g.computeVertexNormals(); parts.push(g); return c;
  };
  const pts = []; let z = 0;
  for (let i = 0; i <= 6; i++) { z += (r() - 0.5) * 0.35; pts.push(new V3(i * 0.55, 0.06 + (i ? (r() - 0.6) * 0.07 : 0.06), z)); }
  const main = tube(pts, 0.075 + r() * 0.03, 26);
  for (let b = 0; b < 2; b++) { const t0 = 0.2 + r() * 0.4, s = main.getPointAt(t0), sd = r() < 0.5 ? -1 : 1, q2 = [s.clone()];
    for (let i = 1; i <= 3; i++) q2.push(new V3(s.x + i * 0.35, 0.03 + (r() - 0.6) * 0.04, s.z + sd * i * 0.22 + (r() - 0.5) * 0.1));
    tube(q2, 0.035, 12); }
  return mergeGeometries(parts.map((g) => g.toNonIndexed()));
}
// ramas secas tiradas
function sticksGeo() {
  const r = mulberry(77), parts = [];
  for (let i = 0; i < 6; i++) { const L = 0.3 + r() * 0.7, g = new THREE.CylinderGeometry(0.008 + r() * 0.01, 0.012 + r() * 0.012, L, 5); g.rotateZ(Math.PI / 2 + (r() - 0.5) * 0.15); g.rotateY(r() * 6.28); g.translate((r() - 0.5) * 1.2, 0.015, (r() - 0.5) * 1.2); parts.push(g.toNonIndexed()); }
  return mergeGeometries(parts);
}
// hojas muertas, semillas y ramitas pintadas en una tarjeta de suelo
let _litT = null;
function litterTex() {
  if (_litT) return _litT;
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), r = mulberry(5);
  const cols = ['#5a3e24', '#6e4a28', '#7a5a30', '#4a3420', '#3a2a1a', '#806838', '#5a5030', '#2e2418'];
  for (let i = 0; i < 260; i++) {
    const a = r() * 6.28, d = Math.sqrt(r()) * S * 0.46, x = S / 2 + Math.cos(a) * d, y = S / 2 + Math.sin(a) * d, L = 10 + r() * 22;
    g.save(); g.translate(x, y); g.rotate(r() * 6.28);
    g.fillStyle = cols[(r() * cols.length) | 0]; g.beginPath(); g.moveTo(-L, 0); g.quadraticCurveTo(0, -L * (0.35 + r() * 0.2), L, 0); g.quadraticCurveTo(0, L * (0.35 + r() * 0.2), -L, 0); g.fill();
    g.strokeStyle = 'rgba(20,14,8,0.6)'; g.lineWidth = 1; g.beginPath(); g.moveTo(-L, 0); g.lineTo(L * 1.15, 0); g.stroke();
    if (r() < 0.4) { g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.arc((r() - 0.5) * L, (r() - 0.5) * 4, 2 + r() * 4, 0, 7); g.fill(); }
    g.restore();
  }
  for (let i = 0; i < 18; i++) { g.strokeStyle = '#3a2c1e'; g.lineWidth = 1.5 + r() * 2; const x = S * (0.15 + r() * 0.7), y = S * (0.15 + r() * 0.7), a = r() * 6.28, L = 20 + r() * 50; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L); g.stroke(); }
  _litT = new THREE.CanvasTexture(c); _litT.colorSpace = THREE.SRGBColorSpace; _litT.anisotropy = 4;
  return _litT;
}
// sombra de contacto radial (oclusión ambiental falsa)
let _aoT = null;
function aoTex() {
  if (_aoT) return _aoT;
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, '#fff'); gr.addColorStop(0.35, '#b0b0b0'); gr.addColorStop(1, '#000');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128); _aoT = new THREE.CanvasTexture(c);
  return _aoT;
}

// ------------------------------------------------------------ Geometrías de follaje
// Constructor manual de tarjetas: posición, normal "esférica" (luz suave de copa) y UV
class CardBuilder {
  constructor() { this.p = []; this.n = []; this.uv = []; this.i = []; }
  quad(a, b, c, d, center, flat = 0.55) {
    const base = this.p.length / 3, tmp = new V3();
    for (const [v, u, w] of [[a, 0, 0], [b, 1, 0], [c, 1, 1], [d, 0, 1]]) {
      this.p.push(v.x, v.y, v.z);
      tmp.subVectors(v, center); tmp.y *= flat; tmp.y += 0.45 * tmp.length() + 0.15; tmp.normalize();
      this.n.push(tmp.x, tmp.y, tmp.z); this.uv.push(u, w);
    }
    this.i.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  geo() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.i); return g;
  }
}
const UP = new V3(0, 1, 0);
function limb(start, dir, len, r0, r1, seg = 5) {
  const g = new THREE.CylinderGeometry(r1, r0, len, seg, 1, true);
  g.translate(0, len / 2, 0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, dir.clone().normalize()));
  g.translate(start.x, start.y, start.z);
  return g;
}
function barkTrunk(H, r0, rng, segH = 8) {
  const g = new THREE.CylinderGeometry(r0 * 0.12, r0, H, 10, segH, true);
  g.translate(0, H / 2, 0);
  const p = g.attributes.position, uv = g.attributes.uv;
  const bx = (rng() - 0.5) * 0.9, bz = (rng() - 0.5) * 0.9;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i), t = y / H;
    const flare = 1 + Math.max(0, 0.25 - t) * 2.2 * (0.8 + 0.4 * Math.sin(Math.atan2(p.getZ(i), p.getX(i)) * 5));
    p.setX(i, p.getX(i) * flare + bx * t * t); p.setZ(i, p.getZ(i) * flare + bz * t * t);
    uv.setXY(i, uv.getX(i) * 2, uv.getY(i) * H / 2.2);
  }
  g.computeVertexNormals();
  return { g, at: (y) => { const t = y / H; return new V3(bx * t * t, y, bz * t * t); } };
}
// Pino: tronco con placas, verticilos de ramas que caen y tarjetas de agujas
function pineGeo(seed, H, narrow = false) {
  const rng = mulberry(seed), bark = [], cb = new CardBuilder();
  const tr = barkTrunk(H, 0.3 * H / 14 + 0.08, rng); bark.push(tr.g);
  const start = H * (narrow ? 0.1 : 0.38);
  for (let y = start; y < H - 0.5; y += (narrow ? 0.45 : 0.75) + rng() * 0.55) {
    const t = (y - start) / (H - start);
    const len = (narrow ? 1.5 : 3.8) * Math.pow(1 - t, 0.9) * (0.7 + rng() * 0.5) + 0.45;
    const n = 4 + ((rng() * 3) | 0), a0 = rng() * 6.28, base = tr.at(y);
    for (let k = 0; k < n; k++) {
      const a = a0 + (k / n) * 6.28 + (rng() - 0.5) * 0.6;
      const dir = new V3(Math.cos(a), -0.12 + rng() * 0.22 - (1 - t) * 0.12, Math.sin(a)).normalize();
      if (len > 0.9) bark.push(limb(base, dir, len * 0.9, 0.05 * (1 - t) + 0.02, 0.012, 4));
      const side = new V3().crossVectors(dir, UP).normalize(), upish = new V3().crossVectors(side, dir).normalize();
      const W = 0.55 + len * 0.55, L = len * 1.15;
      const tip = base.clone().addScaledVector(dir, L).addScaledVector(UP, -0.22 * L);
      const ctr = tr.at(y + 0.3);
      for (const S of [side, side.clone().multiplyScalar(0.45).addScaledVector(upish, 0.89).normalize()]) {
        const a1 = base.clone().addScaledVector(S, -W * 0.25), b1 = base.clone().addScaledVector(S, W * 0.25);
        const c1 = tip.clone().addScaledVector(S, W / 2), d1 = tip.clone().addScaledVector(S, -W / 2);
        cb.quad(a1, b1, c1, d1, ctr);
      }
    }
  }
  const top = tr.at(H - 0.2);
  for (let k = 0; k < 3; k++) {
    const a = k * 2.1, S = new V3(Math.cos(a), 0, Math.sin(a));
    cb.quad(top.clone().addScaledVector(S, -0.5).setY(H - 1.3), top.clone().addScaledVector(S, 0.5).setY(H - 1.3), top.clone().addScaledVector(S, 0.35).setY(H + 0.6), top.clone().addScaledVector(S, -0.35).setY(H + 0.6), top.clone().setY(H - 1.5));
  }
  return { bark: mergeGeometries(bark), fol: cb.geo() };
}
// Encino: tronco torcido, ramas recursivas y racimos de hojas
function oakGeo(seed, S = 1) {
  const rng = mulberry(seed), bark = [], tips = [];
  const H0 = (4 + rng() * 2.5) * S;
  const tr = barkTrunk(H0 + 0.6, 0.38 * S, rng, 4); bark.push(tr.g);
  function branch(start, dir, len, rad, depth) {
    bark.push(limb(start, dir, len, rad, rad * 0.62, 6));
    const end = start.clone().addScaledVector(dir, len);
    if (depth <= 0) { tips.push(end); return; }
    const n = depth > 2 ? 2 : 3;
    for (let i = 0; i < n; i++) {
      const d = dir.clone(); d.x += (rng() - 0.5) * 1.5; d.z += (rng() - 0.5) * 1.5; d.y += 0.05 + (rng() - 0.45) * 0.5; d.normalize();
      branch(end, d, len * (0.62 + rng() * 0.2), rad * 0.62, depth - 1);
    }
    if (depth <= 2 && rng() < 0.6) tips.push(end);
  }
  const top = tr.at(H0);
  for (let i = 0; i < 3; i++) { const a = i * 2.1 + rng(); branch(top, new V3(Math.cos(a) * 0.7, 1, Math.sin(a) * 0.7).normalize(), 2.4 * S, 0.2 * S, 3); }
  const ctr = tips.reduce((a, b) => a.add(b), new V3()).divideScalar(tips.length);
  const cb = new CardBuilder(), mb = new CardBuilder();
  for (const t of tips) if (rng() < 0.55) { // barbas de musgo que cuelgan de las ramas
    const L = (0.9 + rng() * 1.8) * S, W = 0.45 + rng() * 0.3, a = rng() * 3.14;
    const top = t.clone().add(new V3((rng() - 0.5) * 0.8, -0.3, (rng() - 0.5) * 0.8));
    for (const da of [0, 1.57]) { const s2 = new V3(Math.cos(a + da), 0, Math.sin(a + da)).multiplyScalar(W / 2);
      mb.quad(top.clone().sub(s2).setY(top.y - L), top.clone().add(s2).setY(top.y - L), top.clone().add(s2), top.clone().sub(s2), top.clone().setY(top.y - L - 2), 1); }
  }
  for (const t of tips) {
    const s = (1.5 + rng() * 1.1) * S;
    for (let k = 0; k < 3; k++) {
      const a = rng() * 6.28, e = (rng() - 0.3) * 1.2;
      const U = new V3(Math.cos(a), e, Math.sin(a)).normalize(), Vv = new V3().crossVectors(U, new V3(rng() - 0.5, 1, rng() - 0.5).normalize()).normalize();
      const c = t.clone().add(new V3((rng() - 0.5) * 0.6, (rng() - 0.3) * 0.5, (rng() - 0.5) * 0.6));
      cb.quad(c.clone().addScaledVector(U, -s / 2).addScaledVector(Vv, -s / 2), c.clone().addScaledVector(U, s / 2).addScaledVector(Vv, -s / 2), c.clone().addScaledVector(U, s / 2).addScaledVector(Vv, s / 2), c.clone().addScaledVector(U, -s / 2).addScaledVector(Vv, s / 2), ctr, 0.8);
    }
  }
  return { bark: mergeGeometries(bark), fol: cb.geo(), moss: mb.geo() };
}
// Árbol seco (cementerio)
function deadGeo(seed) {
  const rng = mulberry(seed), bark = [];
  const tr = barkTrunk(3.2, 0.26, rng, 4); bark.push(tr.g);
  function br(s, d, len, r, depth) {
    bark.push(limb(s, d, len, r, r * 0.6, 5)); const e = s.clone().addScaledVector(d, len); if (!depth) return;
    for (let i = 0; i < 2 + (rng() < 0.4 ? 1 : 0); i++) { const nd = d.clone(); nd.x += (rng() - 0.5) * 1.8; nd.z += (rng() - 0.5) * 1.8; nd.y += (rng() - 0.4) * 0.6; nd.normalize(); br(e, nd, len * 0.68, r * 0.6, depth - 1); }
  }
  for (let i = 0; i < 3; i++) { const a = i * 2.2 + rng(); br(tr.at(2.8), new V3(Math.cos(a) * 0.8, 1, Math.sin(a) * 0.8).normalize(), 2.2, 0.15, 3); }
  return { bark: mergeGeometries(bark), fol: null };
}
// Mata de pasto: hojas curvas con degradado de color
function grassGeo(seed, n, hMin, hMax, dry) {
  const rng = mulberry(seed), P = [], N = [], C = [], I = [];
  const SEG = 4;
  for (let b = 0; b < n; b++) {
    const a = rng() * 6.28, r = Math.sqrt(rng()) * 0.22, ox = Math.cos(a) * r, oz = Math.sin(a) * r;
    const h = hMin + rng() * (hMax - hMin), w = 0.025 + rng() * 0.03, face = rng() * 6.28;
    const lean = new V3(Math.cos(a), 0, Math.sin(a)).multiplyScalar(0.25 + rng() * 0.35);
    const sx = Math.cos(face), sz = Math.sin(face), base = P.length / 3;
    const tipDry = rng() < dry;
    for (let s = 0; s <= SEG; s++) {
      const t = s / SEG, y = h * t, bend = t * t;
      const cx = ox + lean.x * bend * h, cz = oz + lean.z * bend * h, ww = w * (1 - t * 0.92);
      P.push(cx - sx * ww, y, cz - sz * ww, cx + sx * ww, y, cz + sz * ww);
      for (let k = 0; k < 2; k++) { N.push(lean.x * 0.6, 1, lean.z * 0.6); }
      const g0 = [0.035, 0.05, 0.025], g1 = tipDry ? [0.36, 0.31, 0.15] : [0.17, 0.24, 0.09];
      const c = g0.map((v, i) => v + (g1[i] - v) * Math.pow(t, 0.8));
      C.push(...c, ...c);
      if (s < SEG) { const q = base + s * 2; I.push(q, q + 1, q + 3, q, q + 3, q + 2); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  const nn = new THREE.Float32BufferAttribute(N, 3); g.setAttribute('normal', nn); g.normalizeNormals();
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I);
  return g;
}
// Helecho en roseta (tarjetas inclinadas)
function fernGeo() {
  const cb = new CardBuilder(), c = new V3(0, -0.3, 0);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * 6.28, d = new V3(Math.cos(a), 0, Math.sin(a)), s = new V3(-d.z, 0, d.x);
    const tip = d.clone().multiplyScalar(0.75).setY(0.55);
    cb.quad(s.clone().multiplyScalar(-0.06), s.clone().multiplyScalar(0.06), tip.clone().addScaledVector(s, 0.42), tip.clone().addScaledVector(s, -0.42), c, 1);
  }
  return cb.geo();
}
// Milpa seca: caña con hojas largas que cuelgan
function cornGeo(seed) {
  const rng = mulberry(seed), P = [], C = [], I = [];
  const H = 1.9 + rng() * 0.6;
  const push = (x, y, z, c) => { P.push(x, y, z); C.push(...c); return P.length / 3 - 1; };
  for (let s = 0; s < 6; s++) { // caña (cinta cruzada)
    const y0 = (s / 6) * H, y1 = ((s + 1) / 6) * H, w = 0.025;
    for (const [ax, az] of [[1, 0], [0, 1]]) { const c0 = [0.24, 0.19, 0.11], a = push(-ax * w, y0, -az * w, c0), b = push(ax * w, y0, az * w, c0), cc = push(ax * w, y1, az * w, c0), d = push(-ax * w, y1, -az * w, c0); I.push(a, b, cc, a, cc, d); }
  }
  for (let l = 0; l < 7; l++) {
    const y = 0.4 + (l / 7) * (H - 0.5), a = rng() * 6.28, L = 0.7 + rng() * 0.5, dir = new V3(Math.cos(a), 0, Math.sin(a)), sd = new V3(-dir.z, 0, dir.x);
    const col = rng() < 0.5 ? [0.36, 0.3, 0.16] : [0.26, 0.24, 0.12];
    let prev = null;
    for (let s = 0; s <= 5; s++) {
      const t = s / 5, w = 0.06 * Math.sin(Math.min(1, t * 1.6 + 0.1) * Math.PI) + 0.005;
      const px = dir.x * L * t, py = y + Math.sin(t * 2.2) * 0.35 - t * t * 0.7, pz = dir.z * L * t;
      const a1 = push(px - sd.x * w, py, pz - sd.z * w, col), b1 = push(px + sd.x * w, py, pz + sd.z * w, col);
      if (prev) I.push(prev[0], prev[1], b1, prev[0], b1, a1);
      prev = [a1, b1];
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals();
  return g;
}
function rockGeo(seed) {
  const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position, r = mulberry(seed);
  const o = [r() * 10, r() * 10, r() * 10];
  for (let i = 0; i < p.count; i++) {
    const v = new V3(p.getX(i), p.getY(i), p.getZ(i));
    const k = 0.75 + 0.45 * n2(v.x * 1.7 + o[0], v.z * 1.7 + o[1]) + 0.2 * n2(v.y * 3 + o[2], v.x * 3);
    v.multiplyScalar(k); v.y = v.y < 0 ? v.y * 0.4 : v.y * 0.75; p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals(); return g;
}

// ------------------------------------------------------------ Cielo nocturno
function skyMaterial(horizon) {
  return new THREE.ShaderMaterial({
    uniforms: { uMoon: { value: new V3(-0.28, 0.32, -1).normalize() }, uHor: { value: new THREE.Color(horizon) }, uZen: { value: new THREE.Color(0x01040a) }, uTime: { value: 0 } },
    vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position = p.xyww; }',
    fragmentShader: `
      uniform vec3 uMoon, uHor, uZen; uniform float uTime; varying vec3 vD;
      float h3(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7))) * 43758.5453); }
      float nz(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
        float a=h3(vec3(i,0.0)), b=h3(vec3(i+vec2(1,0),0.0)), c=h3(vec3(i+vec2(0,1),0.0)), d=h3(vec3(i+vec2(1,1),0.0));
        return mix(mix(a,b,f.x), mix(c,d,f.x), f.y); }
      void main(){
        vec3 d = normalize(vD); float h = max(d.y, 0.0);
        vec3 col = mix(uHor, uZen, pow(h, 0.5));
        float md = max(dot(d, uMoon), 0.0);
        col += vec3(0.30,0.46,0.52) * pow(md, 24.0) * 0.5 + vec3(0.22,0.36,0.42) * pow(md, 4.0) * 0.08;
        // nubes deshilachadas que cruzan la luna
        vec2 cp = d.xz / (d.y + 0.25) * 2.0 + vec2(uTime * 0.012, 0.0);
        float cl = nz(cp) * 0.55 + nz(cp * 2.3) * 0.3 + nz(cp * 5.1) * 0.15;
        cl = smoothstep(0.45, 0.85, cl) * smoothstep(0.0, 0.25, h);
        float disc = smoothstep(0.99955, 0.99975, md);
        vec2 mp = (d.xy - uMoon.xy) * 900.0;
        float crater = 0.78 + 0.22 * nz(mp * 0.35);
        col += vec3(1.0, 0.97, 0.88) * disc * 2.6 * crater * (1.0 - cl * 0.6);
        vec3 c = floor(d * 380.0); float s = h3(c);
        col += vec3(0.75,0.82,1.0) * step(0.9982, s) * smoothstep(0.05, 0.35, h) * (0.55 + 0.45 * sin(uTime * 3.0 + s * 80.0)) * (1.0 - cl);
        col = mix(col, uHor * 1.6 + vec3(0.02,0.03,0.035) * pow(md, 3.0) * 4.0, cl * 0.85);
        gl_FragColor = vec4(col, 1.0);
      }`,
    side: THREE.BackSide, depthWrite: false, fog: false,
  });
}

// ------------------------------------------------------------ Bloques de construcción
function adobeMats(q) {
  const cache = {};
  return (color, w = 3, h = 1) => { const k = color + ':' + w + ':' + h; return cache[k] || (cache[k] = pbr('adobe', q, w, h, { color })); };
}
// Techo de dos aguas con teja; caballete sobre el eje x local
function tejaRoof(g, w, d, h, ovF, ovB, ovS, mat, y0, gableMat) {
  const slope = Math.atan2(h, d / 2);
  for (const s of [1, -1]) {
    const ov = s > 0 ? ovF : ovB, run = d / 2 + ov, len = run / Math.cos(slope);
    const m = sh(new THREE.Mesh(new THREE.BoxGeometry(w + ovS * 2, 0.09, len), mat));
    m.rotation.x = s * slope; m.position.set(0, y0 + h - (len / 2) * Math.sin(slope) + 0.05, s * (len / 2) * Math.cos(slope));
    g.add(m);
  }
  const ridge = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, w + ovS * 2, 8, 1, false, 0, Math.PI), mat));
  ridge.rotation.z = Math.PI / 2; ridge.position.y = y0 + h + 0.05; g.add(ridge);
  if (gableMat) {
    const s = new THREE.Shape(); s.moveTo(-d / 2, 0); s.lineTo(d / 2, 0); s.lineTo(0, h); s.closePath();
    const gg = new THREE.ExtrudeGeometry(s, { depth: 0.3, bevelEnabled: false });
    for (const x of [-w / 2, w / 2 - 0.3]) { const m = sh(new THREE.Mesh(gg, gableMat)); m.rotation.y = Math.PI / 2; m.position.set(x, y0, 0); g.add(m); }
  }
}

export function buildCamino(ctx) {
  const { scene, world, q, renderer } = ctx;
  const LOW = q === 'low';
  const rng = mulberry(4242);
  const fixtures = [];
  const anim = []; // funciones de animación del nivel
  const _glow = glowTex();
  const glow = (color, size, op = 1) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: _glow, color, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false })); s.scale.set(size, size, 1); return s; };
  const adobe = adobeMats(q);
  const MT = M.mats();

  // ---------------- cielo + mapa de entorno (reflejos de luna en agua y charcos)
  const FOG = 0x0c1d22;
  const skyMat = skyMaterial(FOG);
  const sky = new THREE.Mesh(new THREE.SphereGeometry(150, 32, 16), skyMat); sky.renderOrder = -10; sky.frustumCulled = false; scene.add(sky);
  let env = null;
  if (renderer) {
    const es = new THREE.Scene(); const s2 = new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), skyMaterial(0x1a3038)); s2.material.uniforms.uMoon.value.copy(skyMat.uniforms.uMoon.value); es.add(s2);
    const pm = new THREE.PMREMGenerator(renderer); env = pm.fromScene(es, 0, 0.1, 300).texture; pm.dispose();
  }

  // ---------------- terreno
  const TW = 150, TD = 450, T0 = -6;
  const tg = new THREE.PlaneGeometry(TW, TD, LOW ? 75 : 120, LOW ? 220 : 360); tg.rotateX(-Math.PI / 2);
  const tp = tg.attributes.position, tuv = tg.attributes.uv, tcol = [];
  const groundH = (x, z) => {
    const dr = Math.abs(x - roadX(z));
    let h = ((n2(x * 0.35, z * 0.35) - 0.5) * 0.32 + (n2(x * 1.3 + 7, z * 1.3) - 0.5) * 0.08) * sstep(3.5, 8, dr);
    if (z > -128) h += 0.3 * sstep(2.9, 4.3, dr) * (1 - 0.55 * sstep(5, 10, dr)) * (0.7 + 0.6 * n2(z * 0.2, 3)); // bordes del camino hundido
    const ax = Math.abs(x);
    if (ax > 44) h += (ax - 44) * 0.4 + n2(x * 0.08, z * 0.08) * 3 * sstep(44, 60, ax);
    const rd = Math.abs(z - riverZ(x)); h -= 1.0 * sstep(4.6, 2.6, rd);
    return h;
  };
  for (let i = 0; i < tp.count; i++) {
    const x = tp.getX(i), z = tp.getZ(i) + T0; tp.setZ(i, z);
    tp.setY(i, groundH(x, z));
    tuv.setXY(i, x / 3.2, z / 3.2);
    const dr = Math.abs(x - roadX(z)), k = 0.75 + n2(x * 0.15, z * 0.15) * 0.4, wet = sstep(4.8, 3.2, Math.abs(z - riverZ(x)));
    const mud = sstep(2.6, 3.4, dr) * sstep(5.5, 3.6, dr) * (z > -128 ? 1 : 0);
    const r0 = k * (1 - wet * 0.45), g0 = k * (1 - wet * 0.35), b0 = k * (1 - wet * 0.3);
    tcol.push(r0 * (1 - mud * 0.38), g0 * (1 - mud * 0.45), b0 * (1 - mud * 0.5));
  }
  tg.setAttribute('color', new THREE.Float32BufferAttribute(tcol, 3));
  tg.computeVertexNormals();
  const terrainMat = pbr('forest', q, 1, 1, { vertexColors: true, normalScale: new THREE.Vector2(1.4, 1.4) });
  terrainMat.onBeforeCompile = (sh0) => {
    sh0.fragmentShader = sh0.fragmentShader.replace('#include <map_fragment>', `#ifdef USE_MAP
      vec4 t1 = texture2D(map, vMapUv);
      vec2 uv2 = mat2(0.8, -0.6, 0.6, 0.8) * vMapUv * 0.43 + vec2(0.37, 0.71);
      vec4 t2 = texture2D(map, uv2);
      float bn = texture2D(map, vMapUv * 0.061 + 0.3).g;
      float bl = smoothstep(0.38, 0.62, bn + (t1.g - t2.g) * 0.6);
      vec4 sampledDiffuseColor = mix(t1, t2, bl);
      sampledDiffuseColor.rgb *= 0.8 + 0.4 * texture2D(map, vMapUv * 0.013).g;
      diffuseColor *= sampledDiffuseColor;
    #endif`);
  };
  terrainMat.customProgramCacheKey = () => 'terrain-at';
  const terrain = new THREE.Mesh(tg, terrainMat); terrain.receiveShadow = true; scene.add(terrain);

  // ---------------- camino de terracería (cinta con bordes difuminados)
  const edge = (() => { const c = document.createElement('canvas'); c.width = 128; c.height = 64; const g = c.getContext('2d'); const r = mulberry(9);
    for (let x = 0; x < 128; x++) for (let y = 0; y < 64; y++) { const u = x / 127, a = sstep(0, 0.2, u) * sstep(1, 0.8, u) * (0.75 + r() * 0.25); const v = Math.max(0, Math.min(255, a * 255)); g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, y, 1, 1); }
    const t = new THREE.CanvasTexture(c); t.wrapT = THREE.RepeatWrapping; return t; })();
  const ribbon = (z0, z1, w, y, mat, vScale) => {
    const P = [], UV = [], I = [];
    for (let z = z0, k = 0; z >= z1; z -= 1, k++) {
      const cx = roadX(z);
      P.push(cx - w / 2, y, z, cx + w / 2, y, z); UV.push(0, z / vScale, 1, z / vScale);
      if (k) { const b = (k - 1) * 2; I.push(b, b + 1, b + 3, b, b + 3, b + 2); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); g.setIndex(I); g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; scene.add(m); return m;
  };
  const roadMat = pbr('road', q, 1, 1, { alphaMap: edge, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, normalScale: new THREE.Vector2(1.3, 1.3) });
  ribbon(205, -150, 6.2, 0.01, roadMat, 6);
  const cobble = pbr('flagstone', q, 2, 1, { color: 0x8a8070, alphaMap: edge, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 });
  ribbon(-128, -206, 9, 0.02, cobble, 4);
  // charcos con reflejo del cielo
  const waterN = getTex('water', q).normalMap;
  const puddleN = rep(waterN, 0.5);
  const puddleMat = new THREE.MeshStandardMaterial({ color: 0x020304, roughness: 0.06, metalness: 0.1, envMap: env, envMapIntensity: 0.7, normalMap: puddleN, normalScale: new THREE.Vector2(0.15, 0.15), transparent: true, opacity: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6 });
  for (let i = 0; i < 34; i++) {
    const z = 200 - rng() * 330; if (Math.abs(z - Z.river) < 8) continue;
    const p = new THREE.Mesh(new THREE.CircleGeometry(1, 18), puddleMat);
    p.rotation.x = -Math.PI / 2; p.scale.set(0.5 + rng() * 1.1, 0.35 + rng() * 0.7, 1); p.rotation.z = rng() * 6;
    p.position.set(roadX(z) + (rng() < 0.5 ? -1.4 : 1.4) + (rng() - 0.5) * 0.4, 0.025, z); scene.add(p);
  }

  // ---------------- límites invisibles
  const BW = 44;
  world.box(-BW - 1, 0, -216, -BW, 6, 206); world.box(BW, 0, -216, BW + 1, 6, 206);
  world.box(-BW, 0, 205, BW, 6, 206); world.box(-BW, 0, -216, BW, 6, -215);

  // ---------------- zonas despejadas (sin árboles)
  const clear = [
    { x: roadX(Z.car), z: Z.car, r: 9 },
    { x: RAN.x - 2, z: RAN.z, r: 19 },
    { x: roadX(Z.ermita1) - 5, z: Z.ermita1, r: 4 },
    { x: CEM.x, z: CEM.z, rx: CEM.w / 2 + 2, rz: CEM.d / 2 + 2 },
    { x: FARM.x + 3, z: FARM.z, r: 19 },
    { x: roadX(Z.ermita2) + 5, z: Z.ermita2, r: 4 },
    { x: RX_T, z: -170, rx: 26, rz: 40 },
  ];
  const isClear = (x, z, pad = 0) => {
    if (Math.abs(x - roadX(z)) < 4.4 + pad) return true;
    if (Math.abs(z - riverZ(x)) < 4.8 + pad) return true;
    for (const c of clear) {
      if (c.r) { if (Math.hypot(x - c.x, z - c.z) < c.r + pad) return true; }
      else if (Math.abs(x - c.x) < c.rx + pad && Math.abs(z - c.z) < c.rz + pad) return true;
    }
    return false;
  };

  // ---------------- dispersión instanciada por tramos (cull por distancia)
  const CH = 30, CZ0 = 206, NCH = Math.ceil(430 / CH);
  const chunks = Array.from({ length: NCH }, (_, i) => { const g = new THREE.Group(); g.userData.z = CZ0 - (i + 0.5) * CH; scene.add(g); return g; });
  const chunkOf = (z) => Math.max(0, Math.min(NCH - 1, Math.floor((CZ0 - z) / CH)));
  const lists = new Map(); // key -> { parts:[{geo,mat,cast}], per chunk matrices/colors }
  const kind = (key, parts) => { if (!lists.has(key)) lists.set(key, { parts, by: Array.from({ length: NCH }, () => []) }); return lists.get(key); };
  const dm = new THREE.Object3D();
  const place = (key, x, y, z, ry, s, sy = s, color = null, tilt = 0) => {
    dm.position.set(x, y, z); dm.rotation.set(tilt * (rng() - 0.5), ry, tilt * (rng() - 0.5)); dm.scale.set(s, sy, s); dm.updateMatrix();
    lists.get(key).by[chunkOf(z)].push({ m: dm.matrix.clone(), c: color });
  };

  // materiales del bosque
  const barkMat = pbr('pinebark', q, 1, 1, { color: 0x8a7a6a, normalScale: new THREE.Vector2(2, 2) });
  const oakBark = pbr('bark', q, 1, 1, { color: 0x9a9080 });
  mossyBase(barkMat, 1.3); mossyBase(oakBark, 1.8);
  const needleMat = new THREE.MeshStandardMaterial({ map: needleTex(), alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.85, color: 0x96a29a });
  const leafMat = new THREE.MeshStandardMaterial({ map: leafTex(), alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.8, color: 0x9aa092 });
  windy(needleMat, 0.25, 'tree'); windy(leafMat, 0.35, 'tree');
  const pines = [pineGeo(11, 15), pineGeo(23, 18), pineGeo(37, 12.5), pineGeo(41, 16)];
  const cyp = pineGeo(55, 10, true);
  const oaks = [oakGeo(61, 1.1), oakGeo(73, 1.35), oakGeo(89, 0.95), oakGeo(113, 1.25)];
  const mossMat = new THREE.MeshStandardMaterial({ map: mossTex(), alphaTest: 0.35, side: THREE.DoubleSide, roughness: 1, color: 0x8a9480 }); windy(mossMat, 0.5, 'tree');
  const dead = [deadGeo(97), deadGeo(101)];
  pines.forEach((p, i) => kind('pine' + i, [{ geo: p.bark, mat: barkMat, cast: true }, { geo: p.fol, mat: needleMat, cast: true }]));
  kind('cyp', [{ geo: cyp.bark, mat: barkMat, cast: true }, { geo: cyp.fol, mat: needleMat, cast: true }]);
  oaks.forEach((p, i) => kind('oak' + i, [{ geo: p.bark, mat: oakBark, cast: true }, { geo: p.fol, mat: leafMat, cast: true }, { geo: p.moss, mat: mossMat }]));
  dead.forEach((p, i) => kind('dead' + i, [{ geo: p.bark, mat: oakBark, cast: true }]));
  const grassMat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.9 }); windy(grassMat, 0.18, 'grass');
  kind('grass', [{ geo: grassGeo(5, LOW ? 7 : 11, 0.25, 0.7, 0.35), mat: grassMat }]);
  kind('reed', [{ geo: grassGeo(6, 9, 0.9, 1.8, 0.5), mat: grassMat }]);
  const fernMat = new THREE.MeshStandardMaterial({ map: fernTex(), alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.85, color: 0x9aa890 }); windy(fernMat, 0.12, 'grass');
  kind('fern', [{ geo: fernGeo(), mat: fernMat }]);
  const cornMat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.95 }); windy(cornMat, 0.06, 'grass');
  kind('corn', [{ geo: cornGeo(3), mat: cornMat, cast: true }]);
  const rockMat = pbr('stone', q, 1, 1, { color: 0x8a8a80 });
  kind('rock', [{ geo: rockGeo(7), mat: rockMat, cast: true }]);
  kind('rock2', [{ geo: rockGeo(19), mat: rockMat, cast: true }]);

  const rootMat = pbr('bark', q, 1, 1, { color: 0x3e3228 }); mossyBase(rootMat, 0.25);
  [rootGeo(3), rootGeo(17), rootGeo(29)].forEach((g, i) => kind('root' + i, [{ geo: g, mat: rootMat, cast: true }]));
  const litterMat = new THREE.MeshStandardMaterial({ map: litterTex(), alphaTest: 0.5, roughness: 0.92, color: 0xb0a898, polygonOffset: true, polygonOffsetFactor: -1 });
  const litG = new THREE.PlaneGeometry(1.6, 1.6); litG.rotateX(-Math.PI / 2);
  kind('litter', [{ geo: litG, mat: litterMat }]);
  kind('sticks', [{ geo: sticksGeo(), mat: oakBark, cast: true }]);
  const aoMat = new THREE.MeshBasicMaterial({ color: 0x000000, alphaMap: aoTex(), transparent: true, opacity: 0.62, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });
  const aoG = new THREE.PlaneGeometry(1, 1); aoG.rotateX(-Math.PI / 2);
  kind('ao', [{ geo: aoG, mat: aoMat }]);
  const ao = (x, z, r) => place('ao', x, groundH(x, z) + 0.035, z, rng() * 6, r * 2, 1);
  const litC = () => { const k = 0.75 + rng() * 0.35; return new THREE.Color(k, k * (0.9 + rng() * 0.12), k * (0.8 + rng() * 0.1)); };

  // raíces que cruzan el camino (cada lado, hacia el centro) — sólo en la terracería
  for (let z = 200; z > -124; z -= 2.6) {
    if (Math.abs(z - Z.river) < 7 || Math.abs(z - Z.car) < 6) continue;
    if (rng() > 0.42) continue;
    const side = rng() < 0.5 ? -1 : 1, cx = roadX(z), d = 4.2 + rng() * 1.6, x0 = cx + side * d;
    if (isClear(x0, z) && Math.abs(x0 - cx) > 4.4) { /* zona despejada: igual se permite si es borde */ }
    const ry = (side < 0 ? 0 : Math.PI) + (rng() - 0.5) * 0.7;
    place('root' + ((rng() * 3) | 0), x0, groundH(x0, z) - 0.05, z, ry, 0.8 + rng() * 0.6, 1);
    ao(x0 - side * 0.6, z, 0.9);
  }
  // hojarasca y ramas en el bosque y sobre el camino
  for (let z = 204; z >= -212; z -= LOW ? 2.6 : 1.7) {
    const cx = roadX(z);
    for (let x = -42; x <= 42; x += LOW ? 2.6 : 1.7) {
      const px = x + (rng() - 0.5) * 1.7, pz = z + (rng() - 0.5) * 1.7, dr = Math.abs(px - cx);
      if (Math.abs(pz - riverZ(px)) < 3.5) continue;
      if (pz < -128 && Math.abs(px - RX_T) < 22) continue;
      const pr = dr < 3 ? 0.07 : dr < 5 ? 0.28 : 0.42;
      if (rng() < pr && !(dr > 4.4 && isClear(px, pz) && dr > 9)) place('litter', px, (dr < 3 ? 0.03 : groundH(px, pz) + 0.02), pz, rng() * 6.28, 0.7 + rng() * 0.8, 1, litC());
      if (rng() < (dr < 3 ? 0.012 : 0.05)) place('sticks', px, groundH(px, pz) + 0.01, pz, rng() * 6.28, 0.7 + rng() * 0.6, 1);
    }
  }

  // árboles
  const step = LOW ? 4.6 : 3.7;
  const colliders = [];
  for (let x = -60; x <= 60; x += step) for (let z = 204; z >= -214; z -= step) {
    const px = x + (rng() - 0.5) * step * 0.9, pz = z + (rng() - 0.5) * step * 0.9;
    if (isClear(px, pz, 0.8)) continue;
    const dr = Math.abs(px - roadX(pz));
    const dens = sstep(4.5, 11, dr) * (0.55 + 0.45 * n2(px * 0.06, pz * 0.06)) * (pz < -130 ? 0.6 : 1);
    if (rng() > dens) continue;
    const oakZone = n2(px * 0.03 + 10, pz * 0.03) > 0.3 || rng() < 0.3;
    const s = 0.8 + rng() * 0.5;
    const key = oakZone ? 'oak' + ((rng() * 4) | 0) : 'pine' + ((rng() * 4) | 0);
    const gy = groundH(px, pz);
    place(key, px, gy - 0.05, pz, rng() * 6.28, s, s * (0.9 + rng() * 0.25));
    ao(px, pz, (oakZone ? 1.9 : 1.4) * s);
    if (oakZone && dr < 16) for (let k = 0, n = 2 + ((rng() * 3) | 0); k < n; k++) { const a = rng() * 6.28; place('root' + ((rng() * 3) | 0), px + Math.cos(a) * 0.25 * s, gy - 0.06, pz - Math.sin(a) * 0.25 * s, a, 0.45 * s, 1.2); }
    if (Math.abs(px) < BW) colliders.push([px, pz, oakZone ? 0.42 * s : 0.3 * s]);
  }
  // cipreses y árboles secos dentro del cementerio
  for (const [dx, dz] of [[-18, 16], [-18, -6], [15, 14], [15, -12], [-6, 18], [5, -18]]) { place('cyp', CEM.x + dx, -0.05, CEM.z + dz, rng() * 6, 1 + rng() * 0.3); colliders.push([CEM.x + dx, CEM.z + dz, 0.3]); }
  for (const [x, z] of [[CEM.x - 12, CEM.z + 4], [CEM.x + 9, CEM.z - 2], [FARM.x + 12, FARM.z + 12], [RAN.x + 9, RAN.z - 13]]) { place('dead' + ((rng() * 2) | 0), x, -0.05, z, rng() * 6, 1.1 + rng() * 0.4); colliders.push([x, z, 0.3]); }
  for (const [x, z, r] of colliders) world.box(x - r, 0, z - r, x + r, 5, z + r);

  // pasto, helechos, piedras
  const gstep = LOW ? 1.7 : 1.05;
  for (let z = 204; z >= -212; z -= gstep) {
    const cx = roadX(z);
    for (let x = -42; x <= 42; x += gstep) {
      const px = x + (rng() - 0.5) * gstep, pz = z + (rng() - 0.5) * gstep;
      const dr = Math.abs(px - cx);
      if (dr < 2.4) { if (rng() < 0.05 && pz > -128) place('grass', px, 0, pz, rng() * 6, 0.5 + rng() * 0.3, 0.5 + rng() * 0.3); continue; } // matas en el centro del camino
      const rz = Math.abs(pz - riverZ(px));
      if (rz < 2.9) continue;
      if (pz < -128 && Math.abs(px - RX_T) < 20) { if (rng() < 0.12) place('grass', px, 0, pz, rng() * 6, 0.6 + rng() * 0.4); continue; }
      const nearRoad = sstep(9, 3, dr), pr = 0.08 + nearRoad * 0.75 + (rz < 6 ? 0.5 : 0);
      if (rng() < pr * (LOW ? 0.6 : 1)) {
        const dry = rng() < 0.3 ? 0.85 : 1;
        place(rz < 5.5 ? 'reed' : 'grass', px, groundH(px, pz), pz, rng() * 6.28, 0.8 + rng() * 0.6, 0.7 + rng() * 0.8, new THREE.Color(dry, 1, dry * 0.9));
      } else if (dr > 6 && rng() < 0.1 && !isClear(px, pz)) place('fern', px, groundH(px, pz), pz, rng() * 6.28, 0.8 + rng() * 0.7);
      else if (rng() < 0.02) { const rs = 0.25 + rng() * 0.5; place(rng() < 0.5 ? 'rock' : 'rock2', px, groundH(px, pz) - 0.04, pz, rng() * 6, rs, 0.25 + rng() * 0.4, null, 0.4); ao(px, pz, rs * 1.3); }
    }
  }
  // piedras del río
  for (let x = -60; x <= 60; x += 1.3) for (const s of [-1, 1]) if (rng() < 0.6) { const z = riverZ(x) + s * (2.6 + rng() * 1.6); if (Math.abs(x - BX) > 2.5) place(rng() < 0.5 ? 'rock' : 'rock2', x, -0.15 - rng() * 0.2, z, rng() * 6, 0.25 + rng() * 0.6, 0.25 + rng() * 0.4, null, 0.5); }

  // ---------------- carro averiado (inicio)
  const carX = roadX(Z.car) + 1.9, carZ = Z.car;
  const car = makeCar(env); car.position.set(carX, 0, carZ); car.rotation.y = 0.12; scene.add(car);
  world.box(carX - 1.15, 0, carZ - 2.4, carX + 1.15, 1.4, carZ + 2.4);
  fixtures.push({ pos: new V3(carX, 1.0, carZ), color: 0xff8418, intensity: 7, distance: 16, flicker: 'blink', glow: null });
  fixtures.push({ pos: new V3(carX - 0.3, 0.9, carZ - 3.2), color: 0xd8c890, intensity: 5, distance: 14, flicker: 'broken', glow: car.userData.head });
  const hz = car.userData.hazards;
  const steam = [];
  const mistT = mistTex();
  for (let i = 0; i < 7; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: mistT, color: 0xb0b8b8, transparent: true, opacity: 0, depthWrite: false })); s.userData.t = i / 7; scene.add(s); steam.push(s); }
  anim.push((dt, T) => {
    const on = (T * 1.6) % 1 < 0.5;
    hz.forEach((h) => { h.material.emissiveIntensity = on ? 3 : 0.05; });
    car.userData.hazGlow.forEach((g) => { g.material.opacity = on ? 0.9 : 0; });
    for (const s of steam) {
      s.userData.t = (s.userData.t + dt * 0.18) % 1; const t = s.userData.t;
      const hp = car.userData.hood.getWorldPosition(new V3());
      s.position.set(hp.x + Math.sin(t * 9 + s.id) * 0.2, 1.0 + t * 2.2, hp.z + t * 0.6); s.scale.setScalar(0.6 + t * 2.2); s.material.opacity = Math.sin(t * Math.PI) * 0.22;
    }
  });
  // bengala roja en el camino, detrás del carro
  { const fx = roadX(Z.car + 7) + 0.6, fz = Z.car + 7; const fl = glow(0xff2a10, 0.9); fl.position.set(fx, 0.12, fz); scene.add(fl);
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.25, 6), new THREE.MeshStandardMaterial({ color: 0xaa1010, emissive: 0x550000 })); stick.rotation.z = 1.4; stick.position.set(fx, 0.03, fz); scene.add(stick);
    fixtures.push({ pos: new V3(fx, 0.35, fz), color: 0xff2a10, intensity: 4, distance: 11, flicker: 'flare', glow: fl }); }
  // letrero de madera
  signPost(scene, roadX(176) - 3.6, 176, Math.PI / 2 - 0.2, ['SAN MARTÍN', '→ 3 km'], world);

  // ---------------- rancho (El Sombrerón)
  {
    const g = new THREE.Group(); g.position.set(RAN.x, 0, RAN.z); g.rotation.y = -Math.PI / 2; scene.add(g); // fachada hacia el camino (-x)
    const W = 10, D = 6.5, H = 2.9;
    const wall = adobe(0xd2c4aa, 3, 1), band = adobe(0x7a3a2c, 3, 0.4);
    const qd = 3;
    const lb = (lx, lz, w, d, h, mat) => { const m = sh(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat)); m.position.set(lx, h / 2, lz); g.add(m); localBoxW(world, RAN.x, RAN.z, qd, lx, lz, w, d, h); return m; };
    lb(0, -D / 2, W, 0.4, H, wall); lb(-W / 2, 0, 0.4, D, H, wall); lb(W / 2, 0, 0.4, D, H, wall);
    lb(-3.2, D / 2, 3.6, 0.4, H, wall); lb(2.4, D / 2, 5.2, 0.4, H, wall);
    const top = sh(new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.75, 0.4), wall)); top.position.set(-0.8, H - 0.37, D / 2); g.add(top);
    for (const [x, w] of [[-3.2, 3.6], [2.4, 5.2]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(w + 0.02, 0.8, 0.44), band); b.position.set(x, 0.4, D / 2); g.add(b); }
    const door = sh(new THREE.Mesh(new THREE.BoxGeometry(1.0, 2.1, 0.08), pbr('plank', q, 1, 1, { color: 0x6a5040 }))); door.position.set(-1.1, 1.05, D / 2 + 0.45); door.rotation.y = -1.1; g.add(door);
    const inside = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 2.2), new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xff8a30, emissiveIntensity: 0.35 })); inside.position.set(-0.8, 1.1, D / 2 - 0.15); g.add(inside);
    // ventana iluminada con postigos
    const win = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.8), new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xff9a40, emissiveIntensity: 1.4 })); win.position.set(1.6 + 0.0, 1.5, D / 2 + 0.21); g.add(win);
    for (let i = 0; i < 4; i++) { const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.8, 5), MT.metal); bar.position.set(1.28 + i * 0.21, 1.5, D / 2 + 0.24); g.add(bar); }
    for (const s of [-1, 1]) { const sh2 = sh(new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.85, 0.04), pbr('plank', q, 0.5, 1, { color: 0x3a5a5a }))); sh2.position.set(1.6 + s * 0.72, 1.5, D / 2 + 0.3); sh2.rotation.y = s * 0.7; g.add(sh2); }
    const winP = new V3(1.6, 1.5, D / 2 + 0.8).applyAxisAngle(UP, -Math.PI / 2).add(new V3(RAN.x, 0, RAN.z));
    fixtures.push({ pos: winP, color: 0xff8a30, intensity: 4, distance: 9, flicker: 'candle', glow: null });
    const tejaM = pbr('teja', q, 4, 2, { color: 0xb08070 });
    tejaRoof(g, W, D, 1.6, 2.8, 0.7, 0.6, tejaM, H, wall);
    // corredor: horcones y banca
    const wood = pbr('plank', q, 0.3, 1, { color: 0x6b5644 });
    for (const x of [-4.6, -1.6, 1.6, 4.6]) { const p = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 2.6, 7), wood)); p.position.set(x, 1.3, D / 2 + 2.4); g.add(p); localBoxW(world, RAN.x, RAN.z, qd, x, D / 2 + 2.4, 0.22, 0.22, 2.6); }
    const bench = sh(new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.08, 0.45), wood)); bench.position.set(3.2, 0.45, D / 2 + 0.6); g.add(bench);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(W + 0.6, 3), pbr('dirt', q, 3, 1, { color: 0x9a8a7a })); floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0.02, D / 2 + 1.5); floor.receiveShadow = true; g.add(floor);
    // farol colgado
    const lan = M.makeCandle(0.12); lan.position.set(-2.8, 2.15, D / 2 + 2.2); g.add(lan);
    const lanP = new V3(-2.8, 2.3, D / 2 + 2.2).applyAxisAngle(UP, -Math.PI / 2).add(new V3(RAN.x, 0, RAN.z));
    const lg = glow(0xffa050, 0.7); lg.position.copy(lanP); scene.add(lg);
    fixtures.push({ pos: lanP, color: 0xff9a40, intensity: 4, distance: 11, flicker: 'candle', glow: lg });
    // cerco de palos con alambre y tranquera abierta
    const postG = new THREE.CylinderGeometry(0.06, 0.08, 1.4, 6); const posts = [];
    const fx0 = RAN.x - 10;
    for (let z = RAN.z - 16; z <= RAN.z + 16; z += 2.2) { if (Math.abs(z - RAN.z + 1) < 2.5) continue; posts.push([fx0 + (rng() - 0.5) * 0.2, z]); }
    for (let x = fx0; x <= RAN.x + 9; x += 2.4) { posts.push([x, RAN.z - 16]); posts.push([x, RAN.z + 16]); }
    const pim = new THREE.InstancedMesh(postG, wood, posts.length);
    posts.forEach(([x, z], i) => { dm.position.set(x, 0.7, z); dm.rotation.set((rng() - 0.5) * 0.15, rng() * 6, (rng() - 0.5) * 0.15); dm.scale.setScalar(1); dm.updateMatrix(); pim.setMatrixAt(i, dm.matrix); world.box(x - 0.1, 0, z - 0.1, x + 0.1, 1.4, z + 0.1); });
    pim.castShadow = true; scene.add(pim);
    const wireM = new THREE.LineBasicMaterial({ color: 0x3a3a38, transparent: true, opacity: 0.7 });
    for (const y of [0.55, 0.95, 1.3]) {
      const pts = []; for (let z = RAN.z - 16; z <= RAN.z - 3.5; z += 2.2) pts.push(new V3(fx0, y - 0.04 * Math.sin(z), z));
      scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), wireM));
      const pts2 = []; for (let z = RAN.z + 1.5; z <= RAN.z + 16; z += 2.2) pts2.push(new V3(fx0, y, z));
      scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts2), wireM));
    }
    for (let z = RAN.z - 15; z < RAN.z - 3.6; z += 4.4) world.box(fx0 - 0.05, 0, z, fx0 + 0.05, 1.3, z + 4.4);
    for (let z = RAN.z + 1.5; z < RAN.z + 15.5; z += 4.4) world.box(fx0 - 0.05, 0, z, fx0 + 0.05, 1.3, z + 4.4);
    // pozo, carreta, leña
    const well = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.85, 0.8, 16, 1, true), rockMat)); well.position.set(RAN.x - 5, 0.4, RAN.z + 9); well.material.side = THREE.DoubleSide; scene.add(well);
    const wellIn = new THREE.Mesh(new THREE.CircleGeometry(0.78, 16), new THREE.MeshBasicMaterial({ color: 0x000000 })); wellIn.rotation.x = -Math.PI / 2; wellIn.position.set(RAN.x - 5, 0.3, RAN.z + 9); scene.add(wellIn);
    world.box(RAN.x - 5.85, 0, RAN.z + 8.15, RAN.x - 4.15, 0.8, RAN.z + 9.85);
    const wheel = sh(new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.06, 6, 16), wood)); wheel.position.set(RAN.x - 6.5, 0.5, RAN.z - 7); wheel.rotation.set(0.1, 0.6, 0.25); scene.add(wheel);
    for (let i = 0; i < 9; i++) { const l = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.1, 6), oakBark)); l.rotation.z = Math.PI / 2; l.rotation.y = 0.05 * i; l.position.set(RAN.x + 5.6, 0.07 + Math.floor(i / 4) * 0.13, RAN.z - 3 + (i % 4) * 0.15); scene.add(l); }
    // tendedero con ropa blanca
    const cloth = new THREE.MeshStandardMaterial({ color: 0xc8c4b8, side: THREE.DoubleSide, roughness: 1 });
    const clothes = [];
    for (let i = 0; i < 4; i++) { const c = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.8 + rng() * 0.3, 4, 4), cloth); c.position.set(RAN.x - 6.5, 1.35, RAN.z - 2 + i * 0.9); c.rotation.y = Math.PI / 2; c.castShadow = true; scene.add(c); clothes.push(c); }
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new V3(RAN.x - 6.5, 1.78, RAN.z - 3), new V3(RAN.x - 6.5, 1.72, RAN.z + 2)]), wireM); scene.add(line);
    anim.push((dt, T) => clothes.forEach((c, i) => { c.rotation.x = Math.sin(T * 1.3 + i) * 0.12; c.rotation.z = Math.sin(T * 0.9 + i * 2) * 0.05; }));
    // milpa seca detrás del rancho
    for (let x = RAN.x + 9; x < RAN.x + 24; x += 0.9) for (let z = RAN.z - 13; z < RAN.z + 13; z += 1.1) if (rng() < 0.9) place('corn', x + (rng() - 0.5) * 0.3, 0, z + (rng() - 0.5) * 0.3, rng() * 6, 0.85 + rng() * 0.3, 0.8 + rng() * 0.35, null, 0.15);
  }

  // ---------------- ermitas de camino (refugios)
  const sanctuaries = [];
  const ermita = (x, z, face, name) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = face; scene.add(g);
    const wh = adobe(0xe6e0d0, 1, 1), blue = new THREE.MeshStandardMaterial({ color: 0x24508a, roughness: 0.8 });
    const box = (w, h, d, m, px, py, pz) => { const b = sh(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m)); b.position.set(px, py, pz); g.add(b); return b; };
    box(1.6, 0.6, 1.0, wh, 0, 0.3, 0); box(1.4, 1.5, 0.9, wh, 0, 1.35, -0.05); box(0.9, 1.1, 0.1, blue, 0, 1.35, 0.36);
    const roof = sh(new THREE.Mesh(new THREE.ConeGeometry(1.1, 0.7, 4), pbr('teja', q, 1, 1, { color: 0xa07060 }))); roof.rotation.y = Math.PI / 4; roof.position.y = 2.45; g.add(roof);
    const cr = box(0.05, 0.4, 0.05, MT.metal, 0, 3.0, 0); box(0.25, 0.05, 0.05, MT.metal, 0, 3.05, 0); void cr;
    const robe = new THREE.MeshStandardMaterial({ color: 0x3a6a9a, roughness: 0.6 }), face2 = new THREE.MeshStandardMaterial({ color: 0xd8c0a8, roughness: 0.6 });
    const fig = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.16, 0], [0.13, 0.35], [0.1, 0.62], [0.07, 0.7], [0, 0.72]].map(([a, b]) => new THREE.Vector2(a, b)), 14), robe); fig.position.set(0, 0.85, 0.2); g.add(fig);
    const hd = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), face2); hd.position.set(0, 1.62, 0.22); g.add(hd);
    let fl = null;
    for (let i = 0; i < 7; i++) { const c = M.makeCandle(0.06 + (i % 3) * 0.05); c.position.set(-0.6 + i * 0.2, 0.6, 0.3 + (i % 2) * 0.1); g.add(c); fl = fl || c.userData.flame; }
    for (let i = 0; i < 10; i++) { const f = new THREE.Mesh(new THREE.IcosahedronGeometry(0.05, 0), new THREE.MeshStandardMaterial({ color: i % 2 ? 0xe07a10 : 0xc81a50, roughness: 0.7 })); f.position.set((rng() - 0.5) * 1.4, 0.05, 0.55 + rng() * 0.3); g.add(f); }
    const p = new V3(0, 1.0, 0.8).applyAxisAngle(UP, face).add(new V3(x, 0, z));
    fixtures.push({ pos: p, color: 0xffa050, intensity: 6, distance: 11, flicker: 'candle', glow: fl });
    localBoxW(world, x, z, Math.round(face / (Math.PI / 2)), 0, 0, 1.6, 1.0, 2.2);
    sanctuaries.push({ x: p.x, z: p.z, r: 3.2, name });
  };
  ermita(roadX(Z.ermita1) - 4.6, Z.ermita1, Math.PI / 2, 'Ermita del camino');
  ermita(roadX(Z.ermita2) + 4.6, Z.ermita2, -Math.PI / 2, 'Ermita de la Virgen');

  // ---------------- cementerio de colores (La Llorona)
  const graves = [];
  {
    const x0 = CEM.x - CEM.w / 2, x1 = CEM.x + CEM.w / 2, z0 = CEM.z - CEM.d / 2, z1 = CEM.z + CEM.d / 2;
    const wallM = pbr('stone', q, 6, 0.6, { color: 0x8a8a80 });
    const seg = (ax, az, bx, bz) => { const len = Math.hypot(bx - ax, bz - az), m = sh(new THREE.Mesh(new THREE.BoxGeometry(len, 1.7, 0.35), wallM)); m.position.set((ax + bx) / 2, 0.85, (az + bz) / 2); m.rotation.y = -Math.atan2(bz - az, bx - ax); scene.add(m); world.box(Math.min(ax, bx) - 0.18, 0, Math.min(az, bz) - 0.18, Math.max(ax, bx) + 0.18, 1.7, Math.max(az, bz) + 0.18); };
    const gN = roadX(z1), gS = roadX(z0);
    seg(x0, z1, gN - 3.2, z1); seg(gN + 3.2, z1, x1, z1); seg(x0, z0, gS - 3.2, z0); seg(gS + 3.2, z0, x1, z0);
    for (let z = z0; z < z1; z += 7) { seg(x0, z, x0, Math.min(z1, z + 7)); seg(x1, z, x1, Math.min(z1, z + 7)); }
    // arcos de entrada
    for (const [gx, gz] of [[gN, z1], [gS, z0]]) {
      for (const s of [-1, 1]) { const p = sh(new THREE.Mesh(new THREE.BoxGeometry(0.7, 3.4, 0.7), adobe(0xe8e2d2, 1, 2))); p.position.set(gx + s * 3.4, 1.7, gz); scene.add(p); world.box(gx + s * 3.4 - 0.35, 0, gz - 0.35, gx + s * 3.4 + 0.35, 3.4, gz + 0.35); }
      const arc = sh(new THREE.Mesh(new THREE.BoxGeometry(7.5, 0.7, 0.6), adobe(0xe8e2d2, 3, 1))); arc.position.set(gx, 3.6, gz); scene.add(arc);
      const sg = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 0.55), new THREE.MeshStandardMaterial({ map: signTex(['CEMENTERIO GENERAL'], '#e8e2d2', '#1d2a3a'), roughness: 0.9 })); sg.position.set(gx, 3.6, gz + 0.31); scene.add(sg);
      const sg2 = sg.clone(); sg2.rotation.y = Math.PI; sg2.position.z = gz - 0.31; scene.add(sg2);
      const cr = sh(new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.9, 0.12), MT.metal)); cr.position.set(gx, 4.4, gz); scene.add(cr);
      const cr2 = sh(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.1, 0.1), MT.metal)); cr2.position.set(gx, 4.55, gz); scene.add(cr2);
    }
    // tumbas pintadas: casitas, nichos y cruces
    const paints = [0x9a968c, 0x8a8a84, 0xa8a49a, 0x7c7e76, 0x9a9a90, 0x868a7c, 0xb0aca0, 0x6fa8a0, 0xc09aa0];
    const tombM = pbr('stone', q, 1, 1, { color: 0xffffff });
    const casita = (() => { const parts = [];
      const b = new THREE.BoxGeometry(1.3, 0.6, 2.3); b.translate(0, 0.3, 0); parts.push(b);
      const b2 = new THREE.BoxGeometry(1.0, 1.1, 1.0); b2.translate(0, 1.15, -0.55); parts.push(b2);
      const s = new THREE.Shape(); s.moveTo(-0.62, 0); s.lineTo(0.62, 0); s.lineTo(0, 0.5); s.closePath();
      const r = new THREE.ExtrudeGeometry(s, { depth: 1.1, bevelEnabled: false }); r.translate(0, 1.7, -1.1); parts.push(r.toNonIndexed().index ? r : r);
      const c1 = new THREE.BoxGeometry(0.1, 0.6, 0.1); c1.translate(0, 2.45, -0.55); parts.push(c1);
      const c2 = new THREE.BoxGeometry(0.36, 0.1, 0.1); c2.translate(0, 2.55, -0.55); parts.push(c2);
      return mergeGeometries(parts.map((p) => p.index ? p.toNonIndexed() : p)); })();
    const nicho = (() => { const parts = [];
      const b = new THREE.BoxGeometry(4.2, 2.6, 1.3); b.translate(0, 1.3, 0); parts.push(b);
      for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { const p = new THREE.BoxGeometry(0.85, 0.62, 0.06); p.translate(-1.5 + i * 1.0, 0.5 + j * 0.78, 0.67); parts.push(p); }
      const t = new THREE.BoxGeometry(4.5, 0.2, 1.5); t.translate(0, 2.7, 0); parts.push(t);
      return mergeGeometries(parts.map((p) => p.toNonIndexed())); })();
    const cruz = (() => { const a = new THREE.BoxGeometry(0.09, 1.2, 0.07); a.translate(0, 0.6, 0); const b = new THREE.BoxGeometry(0.55, 0.08, 0.07); b.translate(0, 0.88, 0); const m = new THREE.SphereGeometry(0.5, 10, 6, 0, 6.29, 0, Math.PI / 2); m.scale(0.7, 0.35, 1.2); m.translate(0, 0, 0.9); return mergeGeometries([a.toNonIndexed(), b.toNonIndexed(), m.toNonIndexed()]); })();
    const L = { casita: [], nicho: [], cruz: [] };
    const roadC = (z) => roadX(z);
    for (let x = x0 + 2.2; x < x1 - 1.5; x += 2.6) for (let z = z0 + 2.5; z < z1 - 2; z += 3.3) {
      const px = x + (rng() - 0.5) * 0.8, pz = z + (rng() - 0.5) * 0.8;
      if (Math.abs(px - roadC(pz)) < 3.6 || rng() < 0.1) continue;
      if (Math.hypot(px - (x0 + 6), pz - (z0 + 7)) < 6) continue; // capilla
      const r = rng(), t = r < 0.55 ? 'casita' : r < 0.9 ? 'cruz' : 'nicho';
      if (t === 'nicho' && (Math.abs(px - roadC(pz)) < 6 || px > x1 - 4 || px < x0 + 4)) continue;
      const col = new THREE.Color(paints[(rng() * (rng() < 0.85 ? 7 : paints.length)) | 0]).multiplyScalar(0.8 + rng() * 0.3);
      L[t].push({ x: px, z: pz, ry: (rng() - 0.5) * 0.2 + (px < roadC(pz) ? Math.PI / 2 : -Math.PI / 2), c: col });
      graves.push({ x: px, z: pz });
      const hw = t === 'nicho' ? 2.2 : 0.7;
      world.box(px - hw, 0, pz - hw, px + hw, t === 'cruz' ? 1.0 : 2.4, pz + hw);
    }
    for (const [k, geo] of [['casita', casita], ['nicho', nicho]]) {
      const arr = L[k]; if (!arr.length) continue;
      const im = new THREE.InstancedMesh(geo, tombM, arr.length);
      arr.forEach((t, i) => { dm.position.set(t.x, 0, t.z); dm.rotation.set(0, t.ry, 0); dm.scale.setScalar(1); dm.updateMatrix(); im.setMatrixAt(i, dm.matrix); im.setColorAt(i, t.c); });
      im.castShadow = true; im.receiveShadow = true; im.computeBoundingSphere(); scene.add(im);
    }
    { const arr = L.cruz; const im = new THREE.InstancedMesh(cruz, tombM, arr.length);
      arr.forEach((t, i) => { dm.position.set(t.x, 0, t.z); dm.rotation.set((rng() - 0.5) * 0.1, t.ry, (rng() - 0.5) * 0.12); dm.scale.set(1.3, 1.2, 1.3); dm.updateMatrix(); im.setMatrixAt(i, dm.matrix); im.setColorAt(i, t.c); });
      im.castShadow = true; im.receiveShadow = true; im.computeBoundingSphere(); scene.add(im); }
    // flores de cempasúchil y coronas
    const fl = []; for (const t of [...L.casita, ...L.cruz]) for (let i = 0; i < 6; i++) if (rng() < 0.7) fl.push([t.x + (rng() - 0.5) * 1.2, t.z + (rng() - 0.5) * 1.2]);
    const fim = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.06, 0), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 }), fl.length);
    fl.forEach(([x, z], i) => { dm.position.set(x, 0.05 + rng() * 0.08, z); dm.rotation.set(0, 0, 0); dm.scale.setScalar(0.8 + rng() * 0.6); dm.updateMatrix(); fim.setMatrixAt(i, dm.matrix); fim.setColorAt(i, new THREE.Color(rng() < 0.7 ? 0xe8740a : rng() < 0.5 ? 0xb01848 : 0xe8d8c0)); });
    fim.computeBoundingSphere(); scene.add(fim);
    // barrilete gigante roto
    { const kx = CEM.x + 14, kz = CEM.z + 6;
      const k = new THREE.Mesh(new THREE.CircleGeometry(2.6, 48), new THREE.MeshStandardMaterial({ map: kiteTex(), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.9 }));
      k.position.set(kx, 3.4, kz); k.rotation.set(-0.12, -Math.PI / 2 + 0.3, 0.05); k.castShadow = true; scene.add(k);
      for (const s of [-1, 1]) { const p = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 6.2, 6), new THREE.MeshStandardMaterial({ color: 0x8a7a50, roughness: 0.8 }))); p.position.set(kx + 0.3, 3.0, kz + s * 1.3); p.rotation.x = s * 0.25; scene.add(p); }
      world.box(kx - 0.3, 0, kz - 1.6, kx + 0.6, 3, kz + 1.6);
      anim.push((dt, T) => { k.rotation.z = 0.05 + Math.sin(T * 0.7) * 0.03; }); }
    // velas sobre tumbas
    for (let i = 0; i < 6; i++) {
      const t = L.casita[(i * 7) % Math.max(1, L.casita.length)]; if (!t) break;
      const c = M.makeCandle(0.14); const p = new V3(t.x, 0.6, t.z); c.position.copy(p); scene.add(c);
      const gg = glow(0xffa050, 0.45); gg.position.set(p.x, p.y + 0.22, p.z); scene.add(gg);
      fixtures.push({ pos: new V3(p.x, p.y + 0.4, p.z), color: 0xff9030, intensity: 2.6, distance: 7, flicker: 'candle', glow: gg });
    }
    // capilla del cementerio (refugio)
    { const cx = x0 + 6, cz = z0 + 7, g = new THREE.Group(); g.position.set(cx, 0, cz); g.rotation.y = Math.PI / 2; scene.add(g);
      const wm = adobe(0xe0d6c0, 2, 1), W = 5, D = 6, H = 3.4;
      const lb = (lx, lz, w, d, h) => { const m = sh(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wm)); m.position.set(lx, h / 2, lz); g.add(m); localBoxW(world, cx, cz, 1, lx, lz, w, d, h); };
      lb(0, -D / 2, W, 0.35, H); lb(-W / 2, 0, 0.35, D, H); lb(W / 2, 0, 0.35, D, H); lb(-1.7, D / 2, 1.6, 0.35, H); lb(1.7, D / 2, 1.6, 0.35, H);
      const t = sh(new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.8, 0.35), wm)); t.position.set(0, H - 0.4, D / 2); g.add(t);
      tejaRoof(g, W, D, 1.4, 0.5, 0.5, 0.4, pbr('teja', q, 2, 2, { color: 0x9a6a5a }), H, wm);
      const bell = sh(new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.4, 0.35), wm)); bell.position.set(0, H + 1.6, D / 2); g.add(bell);
      const cr = sh(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.6, 0.1), MT.metal)); cr.position.set(0, H + 2.6, D / 2); g.add(cr);
      const alt = sh(new THREE.Mesh(new THREE.BoxGeometry(1.6, 1, 0.6), wm)); alt.position.set(0, 0.5, -D / 2 + 0.6); g.add(alt);
      let fl2 = null; for (let i = 0; i < 6; i++) { const c = M.makeCandle(0.1 + (i % 3) * 0.06); c.position.set(-0.6 + i * 0.24, 1.0, -D / 2 + 0.6); g.add(c); fl2 = fl2 || c.userData.flame; }
      const fig = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.2, 0], [0.15, 0.45], [0.1, 0.8], [0, 0.9]].map(([a, b]) => new THREE.Vector2(a, b)), 14), new THREE.MeshStandardMaterial({ color: 0x6a2a2a, roughness: 0.6 })); fig.position.set(0, 1.0, -D / 2 + 0.45); g.add(fig);
      const fp = new V3(0, 1.5, -D / 2 + 1.2).applyAxisAngle(UP, Math.PI / 2).add(new V3(cx, 0, cz));
      fixtures.push({ pos: fp, color: 0xffa050, intensity: 6, distance: 12, flicker: 'candle', glow: fl2 });
      const floorC = new THREE.Mesh(new THREE.PlaneGeometry(W, D), pbr('flagstone', q, 1, 1)); floorC.rotation.x = -Math.PI / 2; floorC.position.y = 0.03; floorC.receiveShadow = true; g.add(floorC);
      sanctuaries.push({ x: cx, z: cz, r: 3.2, name: 'Capilla del cementerio' }); }
  }

  // ---------------- río y puente (La Siguanaba)
  const waterMat = new THREE.MeshStandardMaterial({ color: 0x06100f, roughness: 0.05, metalness: 0.1, envMap: env, envMapIntensity: 1.6, normalMap: rep(waterN, 40, 2.4), normalScale: new THREE.Vector2(0.35, 0.35), transparent: true, opacity: 0.93 });
  const wgeo = new THREE.PlaneGeometry(150, 9, 150, 1); wgeo.rotateX(-Math.PI / 2);
  { const p = wgeo.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + riverZ(p.getX(i))); }
  const water = new THREE.Mesh(wgeo, waterMat); water.position.y = -0.34; water.receiveShadow = true; scene.add(water);
  anim.push((dt) => { waterMat.normalMap.offset.x += dt * 0.035; waterMat.normalMap.offset.y += dt * 0.008; puddleN.offset.x += dt * 0.004; });
  for (let x = -60; x < 60; x += 2) { if (Math.abs(x + 1 - BX) < 2.6) continue; const zc = riverZ(x + 1); world.box(x, 0, zc - 4.1, x + 2, 1.2, zc + 4.1); }
  { // puente de tablones con barandas
    const g = new THREE.Group(); g.position.set(BX, 0, Z.river); scene.add(g);
    const plank = pbr('plank', q, 1, 4, { color: 0x7a6656 });
    const deck = sh(new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.14, 13), plank)); deck.position.y = -0.05; g.add(deck);
    for (const s of [-1, 1]) {
      const rail = sh(new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 13), plank)); rail.position.set(s * 1.55, 0.95, 0); g.add(rail);
      for (let z = -6; z <= 6; z += 1.5) { const p = sh(new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.1, 0.14), plank)); p.position.set(s * 1.55, 0.45, z); g.add(p); }
      for (let z = -6; z <= 6; z += 3) { const pl = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 1.6, 8), oakBark)); pl.position.set(s * 1.45, -0.8, z); g.add(pl); }
      world.box(BX + s * 1.55 - 0.1, 0, Z.river - 6.5, BX + s * 1.55 + 0.1, 1.1, Z.river + 6.5);
    }
  }
  // neblina sobre el agua y en el cementerio
  const mists = [];
  const mistMats = [0, 1, 2].map(() => new THREE.SpriteMaterial({ map: mistT, color: 0x8aa6aa, transparent: true, opacity: 0.0, depthWrite: false, fog: true }));
  const addMist = (x, z, s) => { const m = new THREE.Sprite(mistMats[mists.length % 3]); m.position.set(x, 0.6 + rng() * 0.6, z); m.scale.set(s, s * 0.45, 1); m.userData = { x, z, ph: rng() * 6 }; scene.add(m); mists.push(m); };
  for (let i = 0; i < (LOW ? 14 : 26); i++) { const x = BX + (rng() - 0.5) * 70; addMist(x, riverZ(x) + (rng() - 0.5) * 6, 7 + rng() * 6); }
  for (let i = 0; i < (LOW ? 10 : 20); i++) addMist(CEM.x + (rng() - 0.5) * CEM.w, CEM.z + (rng() - 0.5) * CEM.d, 8 + rng() * 6);
  for (let i = 0; i < (LOW ? 12 : 24); i++) { const z = 200 - rng() * 400; addMist(roadX(z) + (rng() - 0.5) * 30, z, 9 + rng() * 8); }
  mistMats.forEach((m, i) => { m.userData.base = 0.32 + i * 0.06; });
  anim.push((dt, T) => {
    mistMats.forEach((m, i) => { m.opacity = m.userData.base * (0.75 + 0.25 * Math.sin(T * 0.2 + i * 2)); });
    for (const m of mists) { const u = m.userData; m.position.x = u.x + Math.sin(T * 0.05 + u.ph) * 2.5; m.position.z = u.z + Math.cos(T * 0.04 + u.ph) * 1.5; }
  });
  // luciérnagas
  const FF = LOW ? 70 : 160, ffPos = new Float32Array(FF * 3), ffCol = new Float32Array(FF * 3), ffB = [];
  for (let i = 0; i < FF; i++) { const z = rng() < 0.5 ? Z.river + (rng() - 0.5) * 16 : 200 - rng() * 400; const x = roadX(z) + (rng() - 0.5) * 34; ffB.push([x, 0.4 + rng() * 2.2, z, rng() * 10]); }
  const ffG = new THREE.BufferGeometry(); ffG.setAttribute('position', new THREE.BufferAttribute(ffPos, 3)); ffG.setAttribute('color', new THREE.BufferAttribute(ffCol, 3));
  const ffly = new THREE.Points(ffG, new THREE.PointsMaterial({ map: _glow, size: 0.22, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true }));
  ffly.frustumCulled = false; scene.add(ffly);
  anim.push((dt, T) => {
    for (let i = 0; i < FF; i++) { const [x, y, z, p] = ffB[i]; ffPos[i * 3] = x + Math.sin(T * 0.3 + p) * 1.6; ffPos[i * 3 + 1] = y + Math.sin(T * 0.7 + p * 2) * 0.4; ffPos[i * 3 + 2] = z + Math.cos(T * 0.25 + p) * 1.6;
      const b = Math.max(0, Math.sin(T * 1.3 + p * 3)) ** 3; ffCol[i * 3] = 0.8 * b; ffCol[i * 3 + 1] = 1.0 * b; ffCol[i * 3 + 2] = 0.35 * b; }
    ffG.attributes.position.needsUpdate = true; ffG.attributes.color.needsUpdate = true;
  });
  // ropa de la Siguanaba en una piedra
  const SIG = { x: BX + 13, z: riverZ(BX + 13) + 2.7 };
  { const dress = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.6, 3, 3), new THREE.MeshStandardMaterial({ color: 0xbdb6a6, side: THREE.DoubleSide, roughness: 1 }));
    dress.position.set(SIG.x - 1.5, 0.08, riverZ(SIG.x - 1.5) + 4.6); dress.rotation.set(-Math.PI / 2 + 0.1, 0, 0.5); scene.add(dress);
    place('rock', SIG.x - 1.5, -0.1, riverZ(SIG.x - 1.5) + 4.6, 0.3, 0.7, 0.35); }

  // ---------------- granja (El Chupacabras)
  {
    const g = new THREE.Group(); g.position.set(FARM.x - 6, 0, FARM.z); g.rotation.y = Math.PI / 2; scene.add(g); // granero mirando al camino (+x)
    const plank = pbr('plank', q, 2, 1, { color: 0x6a4a3a });
    const tin = pbr('metal', q, 3, 3, { color: 0x6a5048, roughness: 0.7, metalness: 0.5 });
    const W = 10, D = 8, H = 4.2, ox = FARM.x - 6, oz = FARM.z;
    const lb = (lx, lz, w, d, h) => { const m = sh(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), plank)); m.position.set(lx, h / 2, lz); g.add(m); localBoxW(world, ox, oz, 1, lx, lz, w, d, h); };
    lb(0, -D / 2, W, 0.25, H); lb(-W / 2, 0, 0.25, D, H); lb(W / 2, 0, 0.25, D, H); lb(-3.4, D / 2, 3.2, 0.25, H); lb(3.4, D / 2, 3.2, 0.25, H);
    const over = sh(new THREE.Mesh(new THREE.BoxGeometry(3.6, 1.2, 0.25), plank)); over.position.set(0, H - 0.6, D / 2); g.add(over);
    const doorL = sh(new THREE.Mesh(new THREE.BoxGeometry(1.8, 2.9, 0.1), plank)); doorL.position.set(-2.6, 1.45, D / 2 + 0.9); doorL.rotation.y = 1.1; g.add(doorL);
    tejaRoof(g, W, D, 2.0, 0.5, 0.5, 0.4, tin, H, plank);
    const dark = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.0), new THREE.MeshBasicMaterial({ color: 0x010101 })); dark.position.set(0, 1.5, D / 2 - 0.6); g.add(dark);
    for (let i = 0; i < 6; i++) { const h = sh(new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.55, 0.6), MT.straw || plank)); h.position.set(-3.8 + (i % 3) * 1.15, 0.28 + Math.floor(i / 3) * 0.56, -2.5); g.add(h); }
    // corral con cabras muertas
    const cx = FARM.x + 6, cz = FARM.z, CW = 12, CD = 14;
    const postG = new THREE.CylinderGeometry(0.07, 0.09, 1.5, 6), railG = new THREE.BoxGeometry(0.06, 0.12, 2.35);
    const wood = pbr('plank', q, 0.3, 1, { color: 0x6b5644 });
    const pp = [], rails = [];
    const side = (ax, az, bx, bz, gap) => { const n = Math.round(Math.hypot(bx - ax, bz - az) / 2.4); for (let i = 0; i <= n; i++) { const t = i / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t; if (gap && Math.abs(t - 0.5) < 0.12) continue; pp.push([x, z]); if (i < n && !(gap && Math.abs(t + 0.5 / n - 0.5) < 0.12)) rails.push([x + (bx - ax) / n / 2, z + (bz - az) / n / 2, Math.atan2(bx - ax, bz - az)]); } world.box(Math.min(ax, bx) - 0.08, 0, Math.min(az, bz) - 0.08, Math.max(ax, bx) + 0.08, 1.4, Math.max(az, bz) + 0.08); };
    side(cx - CW / 2, cz - CD / 2, cx - CW / 2, cz + CD / 2); side(cx - CW / 2, cz - CD / 2, cx + CW / 2, cz - CD / 2); side(cx - CW / 2, cz + CD / 2, cx + CW / 2, cz + CD / 2);
    // lado del camino con tranquera abierta (sin colisión en el hueco)
    const gx = cx + CW / 2; for (const [a, b] of [[cz - CD / 2, cz - 1.6], [cz + 1.6, cz + CD / 2]]) { for (let z = a; z <= b; z += 2.4) pp.push([gx, z]); for (let z = a; z < b - 0.5; z += 2.4) rails.push([gx, z + 1.2, 0]); world.box(gx - 0.08, 0, a, gx + 0.08, 1.4, b); }
    const pim = new THREE.InstancedMesh(postG, wood, pp.length); pp.forEach(([x, z], i) => { dm.position.set(x, 0.75, z); dm.rotation.set(0, rng() * 6, (rng() - 0.5) * 0.1); dm.scale.setScalar(1); dm.updateMatrix(); pim.setMatrixAt(i, dm.matrix); }); pim.castShadow = true; scene.add(pim);
    const rim = new THREE.InstancedMesh(railG, wood, rails.length * 2); rails.forEach(([x, z, a], i) => { for (let k = 0; k < 2; k++) { dm.position.set(x, 0.55 + k * 0.5, z); dm.rotation.set(0, a, (rng() - 0.5) * 0.05); dm.updateMatrix(); rim.setMatrixAt(i * 2 + k, dm.matrix); } }); rim.castShadow = true; scene.add(rim);
    const gate = sh(new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.1, 3.0), wood)); gate.position.set(gx + 1.3, 0.6, cz + 1.6 + 0.2); gate.rotation.y = 1.2; scene.add(gate);
    const trough = sh(new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.5, 0.6), wood)); trough.position.set(cx - 3, 0.25, cz - 5.5); scene.add(trough); world.box(cx - 4.2, 0, cz - 5.8, cx - 1.8, 0.5, cz - 5.2);
    const bloodW = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.5), new THREE.MeshStandardMaterial({ color: 0x2a0303, roughness: 0.1 })); bloodW.rotation.x = -Math.PI / 2; bloodW.position.set(cx - 3, 0.47, cz - 5.5); scene.add(bloodW);
    const goats = [[cx - 2, cz + 2, 0.4], [cx + 1.5, cz - 1, 2.2], [cx - 3.5, cz - 2.5, 4], [cx + 2.5, cz + 4.5, 1.2], [cx - 0.5, cz + 5.6, 5.1]];
    const bloodT = M.mats().blood;
    goats.forEach(([x, z, r], i) => { const gt = makeGoat(i); gt.position.set(x, 0, z); gt.rotation.y = r; scene.add(gt); decal(scene, x + 0.3, z, 1.8 + rng()); void bloodT; });
    // poste de luz con foco que falla
    const lp = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 6, 8), oakBark)); lp.position.set(gx + 2.2, 3, cz + 6); scene.add(lp); world.box(gx + 2.05, 0, cz + 5.85, gx + 2.35, 6, cz + 6.15);
    const arm = sh(new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.08, 0.08), oakBark)); arm.position.set(gx + 1.6, 5.8, cz + 6); scene.add(arm);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), new THREE.MeshStandardMaterial({ color: 0x222222, emissive: 0xffc070, emissiveIntensity: 3 })); bulb.position.set(gx + 1.0, 5.65, cz + 6); scene.add(bulb);
    fixtures.push({ pos: new V3(gx + 1.0, 5.4, cz + 6), color: 0xffb060, intensity: 14, distance: 22, flicker: 'broken', glow: bulb });
  }

  // ---------------- pueblo de San Martín (El Cadejo)
  {
    const tejaM = pbr('teja', q, 3, 2, { color: 0xb07a68 });
    const colors = [0xd8c8a0, 0xa8c4c0, 0xe0b8a0, 0xc0b0d0, 0xe8e0cc, 0xb8c898, 0xd8a890];
    const bands = [0x2a5a7a, 0x7a2a2a, 0x2a6a4a, 0x5a3a6a, 0x8a6a2a];
    const house = (x, z, qd, w, d, h, lit, i) => {
      const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = qd * Math.PI / 2; scene.add(g);
      const wm = adobe(colors[i % colors.length], w / 3, h / 3), bm = adobe(bands[i % bands.length], w / 3, 0.3);
      const m = sh(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wm)); m.position.y = h / 2; g.add(m);
      localBoxW(world, x, z, qd, 0, 0, w, d, h);
      const b = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, 0.9, d + 0.04), bm); b.position.y = 0.45; g.add(b);
      tejaRoof(g, w, d, 1.3, 0.9, 0.5, 0.35, tejaM, h, wm);
      const door = sh(new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.2, 0.1), pbr('plank', q, 1, 1, { color: 0x5a3a28 }))); door.position.set(-w / 4, 1.1, d / 2 + 0.04); g.add(door);
      const wx = w / 4 + 0.3;
      const winMat = lit ? new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffa050, emissiveIntensity: 1.1 }) : new THREE.MeshBasicMaterial({ color: 0x030405 });
      const win = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.1), winMat); win.position.set(wx, 1.55, d / 2 + 0.02); g.add(win);
      for (let k = 0; k < 5; k++) { const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.15, 5), MT.metal); bar.position.set(wx - 0.4 + k * 0.2, 1.55, d / 2 + 0.07); g.add(bar); }
      const sill = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.08, 0.2), wm); sill.position.set(wx, 0.98, d / 2 + 0.08); g.add(sill);
      if (lit) { const p = new V3(wx, 1.5, d / 2 + 0.8).applyAxisAngle(UP, qd * Math.PI / 2).add(new V3(x, 0, z)); fixtures.push({ pos: p, color: 0xff9040, intensity: 2.5, distance: 7, flicker: 'candle', glow: null }); }
    };
    const streetHalf = 7;
    let hi = 0;
    for (let z = -140; z > -186; z -= 8.5 + rng() * 2) {
      for (const s of [-1, 1]) {
        if (rng() < 0.12) continue;
        const w = 6.5 + rng() * 2, d = 6 + rng() * 1.5, h = 3 + rng() * 0.6;
        house(RX_T + s * (streetHalf + d / 2), z, s < 0 ? 1 : 3, w, d, h, rng() < 0.3, hi++);
      }
    }
    // muros entre casas (no se puede salir del pueblo por los lados)
    for (const s of [-1, 1]) { const x = RX_T + s * (streetHalf + 7.6); world.box(x - 0.2, 0, -190, x + 0.2, 2.2, -136); const wm = new THREE.Mesh(new THREE.BoxGeometry(0.4, 2.2, 54), adobe(0xb8ac94, 18, 0.7)); wm.position.set(x, 1.1, -163); wm.castShadow = true; wm.receiveShadow = true; scene.add(wm); }
    // postes con cables de luz y fibra óptica
    const poles = [];
    for (let z = -136; z > -192; z -= 11) {
      const x = RX_T + 5.6;
      const p = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 7.5, 8), oakBark)); p.position.set(x, 3.75, z); scene.add(p); world.box(x - 0.15, 0, z - 0.15, x + 0.15, 7.5, z + 0.15);
      const arm = sh(new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.08, 0.08), MT.metal)); arm.position.set(x - 0.8, 6.6, z); scene.add(arm);
      const cross = sh(new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.08, 0.08), oakBark)); cross.position.set(x, 7.2, z); scene.add(cross);
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.14, 0.25), new THREE.MeshStandardMaterial({ color: 0x2a2a2a, roughness: 0.5 })); head.position.set(x - 1.6, 6.55, z); scene.add(head);
      const broken = poles.length === 2 || poles.length === 4;
      const bulb = glow(0xffb060, 1.4, 0.9); bulb.position.set(x - 1.6, 6.4, z); scene.add(bulb);
      fixtures.push({ pos: new V3(x - 1.6, 6.2, z), color: 0xffa850, intensity: 16, distance: 20, flicker: broken ? 'broken' : 'steady', glow: bulb });
      if (poles.length === 3) { const nap = sh(new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.5, 0.18), new THREE.MeshStandardMaterial({ color: 0x9aa0a0, roughness: 0.4 }))); nap.position.set(x + 0.15, 5.2, z); scene.add(nap); }
      poles.push(new V3(x, 0, z));
    }
    const cableM = new THREE.MeshStandardMaterial({ color: 0x0a0a0a, roughness: 0.6 });
    for (let i = 0; i < poles.length - 1; i++) for (const [dx, y, r] of [[-0.6, 7.25, 0.012], [0.6, 7.25, 0.012], [0.12, 6.0, 0.022], [0.12, 5.5, 0.014]]) {
      const a = poles[i], b = poles[i + 1], pts = [];
      for (let k = 0; k <= 10; k++) { const t = k / 10; pts.push(new V3(a.x + dx, y - Math.sin(t * Math.PI) * (0.45 + r * 10), a.z + (b.z - a.z) * t)); }
      scene.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 12, r, 4), cableM));
    }
    // letrero de bienvenida
    signPost(scene, RX_T - 5.2, -131, Math.PI / 2, ['BIENVENIDOS A', 'SAN MARTÍN'], world, 0xd8cfb8);
    // iglesia colonial (meta y refugio)
    const CX = RX_T, CZ = Z.church;
    const g = new THREE.Group(); g.position.set(CX, 0, CZ); scene.add(g);
    const fa = adobe(0xe2d2a8, 4, 4), wt = adobe(0xf0ead8, 2, 2);
    const fb = (w, h, d, m, x, y, z) => { const b = sh(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m)); b.position.set(x, y, z); g.add(b); return b; };
    fb(16, 11, 1.4, fa, 0, 5.5, 4); // fachada
    for (const s of [-1, 1]) {
      fb(4.4, 16, 4.4, fa, s * 7.6, 8, 3.2); fb(3.2, 3.2, 3.2, wt, s * 7.6, 17.6, 3.2);
      const dome = sh(new THREE.Mesh(new THREE.SphereGeometry(1.7, 16, 8, 0, 6.29, 0, Math.PI / 2), wt)); dome.position.set(s * 7.6, 19.2, 3.2); g.add(dome);
      const bo = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.8), new THREE.MeshBasicMaterial({ color: 0x020203 })); bo.position.set(s * 7.6, 17.4, 4.82); g.add(bo);
      const bell = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.45, 0.7, 12, 1, true), new THREE.MeshStandardMaterial({ color: 0x5a4a2a, metalness: 0.8, roughness: 0.4, side: THREE.DoubleSide }))); bell.position.set(s * 7.6, 17.4, 3.6); g.add(bell);
      for (let k = 0; k < 4; k++) { const col = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 7, 12), wt)); col.position.set(s * (2.4 + k % 2 * 1.6), 3.5 + Math.floor(k / 2) * 0, 4.85); if (k < 2) g.add(col); }
    }
    fb(12, 10, 26, fa, 0, 5, -10); // nave
    const nr = new THREE.Group(); nr.position.set(0, 0, -10); g.add(nr); tejaRoof(nr, 26, 12, 3, 0.4, 0.4, 0.2, tejaM, 10, fa); nr.rotation.y = Math.PI / 2;
    const ped = new THREE.Shape(); ped.moveTo(-8, 0); ped.lineTo(8, 0); ped.quadraticCurveTo(0, 5.5, -8, 0);
    const pg = sh(new THREE.Mesh(new THREE.ExtrudeGeometry(ped, { depth: 1.2, bevelEnabled: false }), fa)); pg.position.set(0, 11, 3.4); g.add(pg);
    const crs = fb(0.25, 2, 0.25, wt, 0, 15.2, 4); void crs; fb(1.1, 0.25, 0.25, wt, 0, 15.6, 4);
    const door = fb(3.2, 5, 0.3, pbr('plank', q, 1, 2, { color: 0x4a2e20 }), 0, 2.5, 4.75); void door;
    const arch = sh(new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 0.32, 16, 1, false, -Math.PI / 2, Math.PI), pbr('plank', q, 1, 1, { color: 0x4a2e20 }))); arch.rotation.x = -Math.PI / 2; arch.position.set(0, 5, 4.75); g.add(arch);
    const rose = new THREE.Mesh(new THREE.CircleGeometry(1.1, 24), new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffa040, emissiveIntensity: 0.9 })); rose.position.set(0, 8.4, 4.72); g.add(rose);
    for (let k = 0; k < 4; k++) fb(16 - k * 0.6, 0.18, 1.0, wt, 0, 0.09 + k * 0.18, 5.9 + (3 - k) * 0.5);
    world.box(CX - 9.8, 0, CZ - 23, CX + 9.8, 20, CZ + 5.4);
    // atrio con faroles y veladoras
    for (const s of [-1, 1]) {
      const ax = CX + s * 6.5, az = CZ + 11;
      const post = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 3, 8), MT.metal)); post.position.set(ax, 1.5, az); scene.add(post); world.box(ax - 0.12, 0, az - 0.12, ax + 0.12, 3, az + 0.12);
      const gl = glow(0xffb060, 1.0); gl.position.set(ax, 3.1, az); scene.add(gl);
      fixtures.push({ pos: new V3(ax, 3.0, az), color: 0xffa850, intensity: 8, distance: 14, flicker: 'candle', glow: gl });
    }
    let fl = null; for (let i = 0; i < 12; i++) { const c = M.makeCandle(0.08 + (i % 3) * 0.05); c.position.set(CX - 1.6 + (i % 6) * 0.65, 0.72, CZ + 6.2 + Math.floor(i / 6) * 0.4); scene.add(c); fl = fl || c.userData.flame; }
    fixtures.push({ pos: new V3(CX, 1.2, CZ + 7), color: 0xffa050, intensity: 7, distance: 12, flicker: 'candle', glow: fl });
    const atrio = new THREE.Mesh(new THREE.PlaneGeometry(18, 12), pbr('flagstone', q, 4, 3)); atrio.rotation.x = -Math.PI / 2; atrio.position.set(CX, 0.03, CZ + 11); atrio.receiveShadow = true; scene.add(atrio);
    sanctuaries.push({ x: CX, z: CZ + 10, r: 7.5, name: 'Iglesia de San Martín' });
  }

  // ---------------- instanciar dispersión por tramos
  for (const [, k] of lists) {
    k.by.forEach((arr, ci) => {
      if (!arr.length) return;
      for (const part of k.parts) {
        const im = new THREE.InstancedMesh(part.geo, part.mat, arr.length);
        arr.forEach((it, i) => { im.setMatrixAt(i, it.m); if (it.c) im.setColorAt(i, it.c); });
        if (arr.some((it) => it.c)) arr.forEach((it, i) => { if (!it.c) im.setColorAt(i, new THREE.Color(1, 1, 1)); });
        im.castShadow = !!part.cast && !LOW; im.receiveShadow = true; im.computeBoundingSphere();
        chunks[ci].add(im);
      }
    });
  }

  // ---------------- guion
  const P = (z, dx = 0) => ({ x: roadX(z) + dx, z });
  const level = {
    story: true, roadX, townGate: Z.gate,
    surface: 'mud', ambient: 'forest', reverb: 0.18, rain: false, lightning: false, moon: true, moonI: 0.42, moonShadow: !LOW,
    moonDir: skyMat.uniforms.uMoon.value.clone(),
    fog: { color: FOG, density: 0.028 }, exposure: 1.2, hemi: 0.16, saturation: 0.82, ceiling: null,
    bounds: { minX: -BW, maxX: BW, minZ: -215, maxZ: 205 },
    spawn: { x: roadX(Z.car - 5.5) - 0.8, z: Z.car - 5.5, yaw: Math.PI - 0.3 },
    sanctuaries, fixtures, graves,
    items: [],
    pickups: [
      { type: 'battery', ...P(150, 2.6) }, { type: 'health', ...P(95, -2.8) }, { type: 'battery', ...P(66, 2.8) },
      { type: 'battery', ...P(2, -3) }, { type: 'health', ...P(-40, 2.6) }, { type: 'battery', ...P(-120, -2.6) },
    ],
    sounds: [{ pos: new V3(BX - 8, 0, Z.river), kind: 'river', vol: 1 }, { pos: new V3(BX + 14, 0, Z.river), kind: 'river', vol: 0.8 }],
    enemies: [
      { type: 'sombreron', x: RAN.x - 6.6, z: RAN.z + 2.5, yaw: -Math.PI / 2, home: { x: RAN.x - 4, z: RAN.z, r: 25 } },
      { type: 'llorona', x: CEM.x - 12, z: CEM.z - 6, home: { x: CEM.x, z: CEM.z, r: 27 } },
      { type: 'siguanaba', x: SIG.x, z: SIG.z, yaw: 2.6, bather: { y: -0.78 } },
      { type: 'chupacabras', x: FARM.x + 5, z: FARM.z + 1, home: { x: FARM.x + 4, z: FARM.z, r: 24 } },
      { type: 'chupacabras', x: FARM.x - 4, z: FARM.z - 8, home: { x: FARM.x + 2, z: FARM.z, r: 24 } },
      { type: 'cadejo_negro', x: RX_T + 1.2, z: Z.gate - 3, yaw: 0, follower: true },
    ],
    spawnPoints: [P(150, 14), P(130, -14), P(60, 16), P(-50, -14), P(-90, 16)],
    triggers: [
      { x: roadX(165), z: 165, r: 5, kind: 'whisper' },
      { x: roadX(142), z: 142, r: 6, kind: 'specterHall' },
      { x: roadX(100), z: 100, r: 5, kind: 'slam' },
      { x: roadX(52), z: 52, r: 5, kind: 'whisper' },
      { x: roadX(26), z: 26, r: 5, kind: 'specterHall' },
      { x: roadX(-48), z: -48, r: 6, kind: 'whisper' },
      { x: roadX(-128), z: -128, r: 5, kind: 'stinger' },
    ],
    intro: [
      ['TÚ', 'No... no, no, no. Ahora no.'],
      ['TÚ', 'Sin señal. Solo me queda la linterna del celular... y el machete que andaba en la paila.'],
      ['TÚ', 'San Martín está a unos tres kilómetros. Si camino rápido llego antes de la medianoche.'],
      ['TÚ', 'Mi abuela decía que en este camino espantan. Que si oís cadenas, una guitarra o un llanto... corrás a la iglesia más cercana.'],
    ],
    stages: [
      { type: 'pass', z: 132, pos: P(132), text: () => 'Camina hacia San Martín · sigue el camino de tierra',
        onStart(api) { api.legend?.('El carro no arranca...'); } },
      { type: 'pass', z: 90, pos: P(90), text: () => 'Pasa frente al rancho sin despertar al Sombrerón',
        onStart(api) { api.radio([['TÚ', 'Un rancho... hay luz adentro. Alguien está tocando guitarra en el corredor.'], ['TÚ', 'Ese sombrero... no puede ser una persona.']]); } },
      { type: 'pass', z: 14, pos: P(14), text: () => 'Atraviesa el cementerio · no te detengas',
        onStart(api) { api.radio([['TÚ', 'El camino pasa por en medio del cementerio. Las tumbas están pintadas de colores...'], ['TÚ', 'Alguien está llorando allá adentro.']]); } },
      { type: 'pass', z: -24, pos: P(-24), text: () => 'Cruza el puente del río · no mires a la mujer',
        onStart(api) { api.radio([['TÚ', 'Se oye el río. Y alguien... cantando.'], ['TÚ', 'Una mujer bañándose sola a esta hora. De espaldas. Con el pelo hasta la cintura.']]); } },
      { type: 'pass', z: -108, pos: P(-108), text: () => 'Pasa la granja · algo mató a las cabras',
        onStart(api) { api.radio([['TÚ', 'Huele a sangre. Las cabras... están secas, con dos agujeros en el cuello.']]); } },
      { type: 'reach', cadejo: true, pos: { x: RX_T, z: Z.church + 11 }, r: 5, text: () => 'Llega a la iglesia de San Martín · no corras · no vuelvas al monte',
        onStart(api) { api.radio([['TÚ', 'Ya se ven las luces del pueblo...'], ['TÚ', 'Hay un perro enorme en la entrada. Negro. Con los ojos como brasas.'], ['TÚ', 'Mi abuela decía: al Cadejo no se le corre. Si corrés, te pierde en el monte.']]); } },
    ],
    outro: 'Las campanas de San Martín suenan solas. Detrás de ti, en la entrada del pueblo, el Cadejo se sienta a esperar al siguiente que se quede sin carro en el camino.',
    update(dt, o) {
      windU.value += dt;
      skyMat.uniforms.uTime.value += dt;
      sky.position.copy(o.camera.position);
      const cz = o.player.pos.z, far = LOW ? 70 : 92;
      for (const c of chunks) c.visible = Math.abs(c.userData.z - cz) < far;
      for (const f of anim) f(dt, o.time);
    },
  };
  return level;
}

// ------------------------------------------------------------ Piezas sueltas
function localBoxW(world, ox, oz, quarter, lx, lz, w, d, h) {
  const c = [[1, 0, 0, 1], [0, 1, -1, 0], [-1, 0, 0, -1], [0, -1, 1, 0]][((quarter % 4) + 4) % 4];
  const wx = ox + c[0] * lx + c[1] * lz, wz = oz + c[2] * lx + c[3] * lz;
  const odd = quarter % 2 !== 0, W = odd ? d : w, D = odd ? w : d;
  world.box(wx - W / 2, 0, wz - D / 2, wx + W / 2, h, wz + D / 2);
}
let _blood;
function decal(scene, x, z, s) {
  if (!_blood) { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); const r = mulberry(3);
    for (let i = 0; i < 18; i++) { g.fillStyle = `rgba(${50 + r() * 30},0,0,${0.6 + r() * 0.35})`; g.beginPath(); g.arc(64 + (r() - 0.5) * 60 * (i > 2), 64 + (r() - 0.5) * 60 * (i > 2), i < 3 ? 26 : 4 + r() * 9, 0, 7); g.fill(); }
    _blood = new THREE.CanvasTexture(c); _blood.colorSpace = THREE.SRGBColorSpace; }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(s, s), new THREE.MeshStandardMaterial({ map: _blood, transparent: true, roughness: 0.15, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }));
  m.rotation.x = -Math.PI / 2; m.rotation.z = Math.random() * 6; m.position.set(x, 0.03, z); scene.add(m);
}
function signPost(scene, x, z, ry, lines, world, bg = 0xc8b898) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g);
  const wood = new THREE.MeshStandardMaterial({ color: 0x5a4636, roughness: 0.9 });
  for (const s of [-1, 1]) { const p = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 2.2, 6), wood)); p.position.set(s * 0.8, 1.1, 0); g.add(p); }
  const board = sh(new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.0, 0.06), [wood, wood, wood, wood, new THREE.MeshStandardMaterial({ map: signTex(lines, '#' + bg.toString(16).padStart(6, '0')), roughness: 0.85 }), wood]));
  board.position.y = 1.7; board.rotation.z = 0.03; g.add(board);
  world.box(x - 0.9, 0, z - 0.9, x + 0.9, 2.2, z + 0.9);
}
function makeGoat(i) {
  const g = new THREE.Group();
  const hide = new THREE.MeshStandardMaterial({ color: [0xb8b0a0, 0x4a3a2c, 0x8a7050, 0xd0c8b8, 0x2a2420][i % 5], roughness: 0.95 });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.6, 4, 10), hide); body.rotation.z = Math.PI / 2; body.scale.set(1, 1, 0.8); body.position.y = 0.2; g.add(body);
  const neck = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.3, 3, 8), hide); neck.position.set(0.5, 0.16, 0.12); neck.rotation.set(1.1, 0, -0.9); g.add(neck);
  const head = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.18, 3, 8), hide); head.position.set(0.72, 0.1, 0.32); head.rotation.set(0.3, 0.4, 1.5); g.add(head);
  for (const s of [-1, 1]) { const horn = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.18, 5), new THREE.MeshStandardMaterial({ color: 0x3a3428 })); horn.position.set(0.68 + s * 0.04, 0.2, 0.42); horn.rotation.x = -1; g.add(horn); }
  for (let k = 0; k < 4; k++) { const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.025, 0.5, 5), hide); leg.position.set(k < 2 ? 0.3 : -0.3, 0.2, 0.25 + (k % 2) * 0.12); leg.rotation.x = 1.4 + (k % 2) * 0.3; g.add(leg); }
  const wound = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 4), new THREE.MeshStandardMaterial({ color: 0x300000, roughness: 0.1 })); wound.position.set(0.55, 0.24, 0.2); g.add(wound);
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}
// Sedán viejo con capó abierto, intermitentes y un faro tuerto
function makeCar(env) {
  const g = new THREE.Group();
  const paint = new THREE.MeshStandardMaterial({ color: 0x4a1814, roughness: 0.32, metalness: 0.55, envMap: env, envMapIntensity: 0.9 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x05080a, roughness: 0.05, metalness: 0.9, envMap: env, envMapIntensity: 1.5, side: THREE.DoubleSide });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x0c0c0c, roughness: 0.9 });
  const chrome = new THREE.MeshStandardMaterial({ color: 0x9a9a9a, roughness: 0.25, metalness: 1, envMap: env });
  const s = new THREE.Shape();
  s.moveTo(-2.15, 0.32); s.lineTo(-1.8, 0.32); s.absarc(-1.35, 0.33, 0.44, Math.PI, 0, true); s.lineTo(0.9, 0.32); s.absarc(1.35, 0.33, 0.44, Math.PI, 0, true);
  s.lineTo(2.12, 0.32); s.quadraticCurveTo(2.26, 0.42, 2.22, 0.78); s.lineTo(1.0, 0.88); s.lineTo(0.32, 1.33); s.lineTo(-1.05, 1.35); s.lineTo(-1.72, 0.94); s.lineTo(-2.18, 0.9); s.closePath();
  const bodyG = new THREE.ExtrudeGeometry(s, { depth: 1.56, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.06, bevelSegments: 3, curveSegments: 12 });
  bodyG.translate(0, 0, -0.78); bodyG.rotateY(Math.PI / 2);
  const body = sh(new THREE.Mesh(bodyG, paint)); g.add(body);
  // vidrios laterales y parabrisas
  const ws = new THREE.Shape(); ws.moveTo(0.92, 0.9); ws.lineTo(0.36, 1.27); ws.lineTo(-1.0, 1.29); ws.lineTo(-1.62, 0.95); ws.closePath();
  for (const sd of [-1, 1]) { const w = new THREE.Mesh(new THREE.ShapeGeometry(ws), glass); w.rotation.y = Math.PI / 2; w.position.x = sd * 0.87; g.add(w); }
  const wind = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.82), glass); wind.position.set(0, 1.11, -0.66); wind.rotation.x = 0.98; g.add(wind);
  const rear = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.78), glass); rear.position.set(0, 1.15, 1.385); rear.rotation.x = -0.98; g.add(rear);
  for (const [x, z] of [[-0.8, -1.35], [0.8, -1.35], [-0.8, 1.35], [0.8, 1.35]]) {
    const t = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.22, 20), rubber)); t.rotation.z = Math.PI / 2; t.position.set(x * 1.0, 0.33, z); g.add(t);
    const r = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.23, 12), chrome); r.rotation.z = Math.PI / 2; r.position.set(x * 1.0, 0.33, z); g.add(r);
  }
  const bump = (z) => { const b = sh(new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.16, 0.14), chrome)); b.position.set(0, 0.42, z); g.add(b); };
  bump(-2.28); bump(2.28);
  const grille = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.2, 0.05), new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.6 })); grille.position.set(0, 0.62, -2.27); g.add(grille);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.05), new THREE.MeshStandardMaterial({ color: 0x222222, emissive: 0xfff0c0, emissiveIntensity: 2 })); head.position.set(-0.6, 0.64, -2.27); g.add(head);
  const head2 = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.05), head.material); head2.position.set(0.6, 0.64, -2.27); g.add(head2);
  for (const x of [-0.6, 0.6]) { const hg = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: 0xffe6b0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); hg.scale.set(1.1, 1.1, 1); hg.position.set(x, 0.64, -2.36); g.add(hg); }
  const beam = new THREE.SpotLight(0xffdcaa, 40, 34, 0.55, 0.55, 1.4); beam.position.set(0, 0.7, -2.3); beam.target.position.set(0, -0.5, -14); g.add(beam, beam.target);
  const hazards = [], hazGlow = [];
  for (const [x, z] of [[-0.78, -2.26], [0.78, -2.26], [-0.72, 2.3], [0.72, 2.3]]) {
    const h = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.1, 0.05), new THREE.MeshStandardMaterial({ color: 0x331100, emissive: 0xff7a10, emissiveIntensity: 3 })); h.position.set(x, 0.62 + (z > 0 ? 0.12 : 0), z); g.add(h); hazards.push(h);
    const gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: 0xff8a20, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); gl.scale.set(0.9, 0.9, 1); gl.position.set(x, 0.65 + (z > 0 ? 0.12 : 0), z + Math.sign(z) * 0.1); g.add(gl); hazGlow.push(gl);
  }
  const tail = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.1, 0.04), new THREE.MeshStandardMaterial({ color: 0x220000, emissive: 0x880808, emissiveIntensity: 1 })); tail.position.set(0, 0.74, 2.3); g.add(tail);
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.16), new THREE.MeshStandardMaterial({ map: signTex(['P 404 NCT'], '#e8e8e0', '#1a2a6a'), roughness: 0.5 })); plate.position.set(0, 0.5, 2.37); g.add(plate);
  // capó levantado
  const hood = new THREE.Group(); hood.position.set(0, 0.92, -0.95); g.add(hood);
  const hp = sh(new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.05, 1.25), paint)); hp.position.set(0, 0, -0.62); hood.add(hp); hood.rotation.x = 0.95;
  const bay = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.06, 1.1), new THREE.MeshStandardMaterial({ color: 0x0a0a0a, roughness: 0.8 })); bay.position.set(0, 0.86, -1.6); g.add(bay);
  const engine = new THREE.Object3D(); engine.position.set(0, 1.0, -1.6); g.add(engine);
  g.userData = { hazards, hazGlow, head, hood: engine };
  return g;
}
