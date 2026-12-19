// Modelos procedurales: criaturas, soldado, armas y utilería de escenarios.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { getTex, glowTex } from './textures.js';

const G = {};
const geo = (k, fn) => G[k] || (G[k] = fn());
let MATS = null;

export function initMaterials(q) {
  const t = (n) => getTex(n, q);
  const std = (n, o = {}) => new THREE.MeshStandardMaterial({ map: t(n).map, normalMap: t(n).normalMap, roughnessMap: t(n).roughnessMap, ...o });
  MATS = {
    skin: std('skin', { color: 0x9a948a }),
    skinDark: std('skin', { color: 0x6a645a }),
    gown: std('gown', { side: THREE.DoubleSide, color: 0x7a7266 }),
    hair: new THREE.MeshStandardMaterial({ color: 0x040404, roughness: 0.5, side: THREE.DoubleSide }),
    fur: std('robe', { color: 0x4a4a4a, roughness: 1 }),
    dress: std('gown', { color: 0x6e695a, emissive: 0x0a0c0c, roughness: 0.95, side: THREE.DoubleSide }),
    paleSkin: std('skin', { color: 0xc8c6bc, emissive: 0x1a1a18 }),
    chupaSkin: std('skin', { color: 0x6a3430, roughness: 0.55 }),
    quill: new THREE.MeshStandardMaterial({ color: 0x3a1a14, roughness: 0.45 }),
    glossEye: new THREE.MeshStandardMaterial({ color: 0x100000, roughness: 0.1, emissive: 0xff1a0a, emissiveIntensity: 5 }),
    gore: new THREE.MeshStandardMaterial({ color: 0x2a0303, roughness: 0.25 }),
    hide: std('skin', { color: 0x3a2522, roughness: 0.85, roughnessMap: null, metalness: 0 }),
    furStrand: new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.9 }),
    noseMat: new THREE.MeshStandardMaterial({ color: 0x0a0909, roughness: 0.15 }),
    tooth: new THREE.MeshStandardMaterial({ color: 0xc9b88a, roughness: 0.35 }),
    eyeAmber: new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xff2a10, emissiveIntensity: 6 }),
    earOut: std('skin', { color: 0x262422, roughness: 0.9, roughnessMap: null, side: THREE.DoubleSide }),
    earIn: std('skin', { color: 0x4a2c28, roughness: 0.55, side: THREE.DoubleSide }),
    ghostSkin: std('skin', { color: 0x8a8580, emissive: 0x0b0e10, roughness: 0.7, roughnessMap: null, vertexColors: true }),
    eyeWhite: new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xe8f4ff, emissiveIntensity: 4 }),
    nail: new THREE.MeshStandardMaterial({ color: 0x1a1210, roughness: 0.4 }),
    horseBone: std('stone', { color: 0xb8aa8c, roughness: 0.8 }),
    spike: new THREE.MeshStandardMaterial({ color: 0xb5a586, roughness: 0.55 }),
    charro: std('robe', { color: 0x2a2420, roughness: 0.9 }),
    leather: std('wood', { color: 0x3a2618, roughness: 0.6 }),
    rope: std('robe', { color: 0x8a7650 }),
    straw: std('bark', { color: 0x6a5a40, roughness: 1, side: THREE.DoubleSide }),
    sombSkin: std('skin', { color: 0x7a6a5a, roughness: 0.7, roughnessMap: null }),
    eyeYellow: new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xf0e060, emissiveIntensity: 5 }),
    hairStrand: new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.32, metalness: 0.1 }),
    deadEye: new THREE.MeshStandardMaterial({ color: 0x050607, roughness: 0.05, metalness: 0.3 }),
    jacket: std('robe', { color: 0x3b3326, roughness: 0.85 }),
    jeans: std('gown', { color: 0x2c3e4e, roughness: 0.9 }),
    handSkin: std('skin', { color: 0x6e5444, roughness: 0.75, roughnessMap: null }),
    blade: new THREE.MeshStandardMaterial({ color: 0x8f9594, metalness: 0.92, roughness: 0.38 }),
    rust: new THREE.MeshStandardMaterial({ color: 0x4a2a18, metalness: 0.4, roughness: 0.85 }),
    phone: new THREE.MeshStandardMaterial({ color: 0x0b0c0e, metalness: 0.6, roughness: 0.3 }),
    screen: new THREE.MeshStandardMaterial({ color: 0x050a0d, emissive: 0x3d7c98, emissiveIntensity: 0.3, roughness: 0.1 }),
    led: new THREE.MeshBasicMaterial({ color: 0xffffff }),
    camo: std('camo'),
    camoDark: std('camo', { color: 0x777777 }),
    metal: std('metal', { metalness: 0.85 }),
    wood: std('wood'),
    robe: std('robe', { side: THREE.DoubleSide, transparent: true }),
    bark: std('bark'),
    dirt: std('dirt'),
    glove: new THREE.MeshStandardMaterial({ color: 0x1a1a18, roughness: 0.8 }),
    face: new THREE.MeshStandardMaterial({ color: 0x8a7a6a, roughness: 0.7 }),
    black: new THREE.MeshBasicMaterial({ color: 0x000000 }),
    eye: new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xfff1d0, emissiveIntensity: 3.5 }),
    eyeRed: new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xff2a10, emissiveIntensity: 4 }),
    bone: new THREE.MeshStandardMaterial({ color: 0xb8ab90, roughness: 0.85 }),
    sheet: std('gown', { color: 0xbfb8a8 }),
    tag: new THREE.MeshStandardMaterial({ color: 0xd0d0c8, metalness: 1, roughness: 0.3, emissive: 0x403820, emissiveIntensity: 1.5 }),
    relic: new THREE.MeshStandardMaterial({ color: 0x401010, emissive: 0xff3010, emissiveIntensity: 2.5, roughness: 0.4 }),
    green: new THREE.MeshStandardMaterial({ color: 0x103018, emissive: 0x20ff60, emissiveIntensity: 2 }),
    red: new THREE.MeshStandardMaterial({ color: 0x300808, emissive: 0xff2010, emissiveIntensity: 2 }),
    white: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 2 }),
    medkit: new THREE.MeshStandardMaterial({ color: 0xd8d8d0, roughness: 0.5 }),
    ammo: new THREE.MeshStandardMaterial({ color: 0x3a4a2a, roughness: 0.7 }),
    battery: new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.4, metalness: 0.5 }),
    mattress: std('gown', { color: 0xa09888 }),
    candle: new THREE.MeshStandardMaterial({ color: 0xd8cfb0, roughness: 0.6, emissive: 0x302010, emissiveIntensity: 0.5 }),
    flame: new THREE.MeshBasicMaterial({ color: 0xffb060 }),
  };
  return MATS;
}
export const mats = () => MATS;

function mesh(g, m, shadow = true) { const x = new THREE.Mesh(g, m); x.castShadow = shadow; x.receiveShadow = true; return x; }
function grp(x = 0, y = 0, z = 0) { const g = new THREE.Group(); g.position.set(x, y, z); return g; }

function tattered(geo, yLimit, amt) {
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    if (y < yLimit) {
      p.setY(i, y - Math.random() * amt);
      p.setX(i, p.getX(i) * (1 + (Math.random() - 0.5) * 0.25));
      p.setZ(i, p.getZ(i) * (1 + (Math.random() - 0.5) * 0.25));
    }
  }
  geo.computeVertexNormals();
  return geo;
}

// ------------------------------------------------------------
// CRIATURAS DE LEYENDA
// ------------------------------------------------------------
const orient = (g, dir) => g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize()));

// ---------- utilidades de escultura procedural ----------
function hash3(x, y, z) { const h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return h - Math.floor(h); }
function vnoise(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const fx = x - xi, fy = y - yi, fz = z - zi;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy), sz = fz * fz * (3 - 2 * fz);
  const L = (a, b, t) => a + (b - a) * t;
  const c = (i, j, k) => hash3(xi + i, yi + j, zi + k);
  return L(L(L(c(0, 0, 0), c(1, 0, 0), sx), L(c(0, 1, 0), c(1, 1, 0), sx), sy), L(L(c(0, 0, 1), c(1, 0, 1), sx), L(c(0, 1, 1), c(1, 1, 1), sx), sy), sz);
}
const fbm3 = (x, y, z) => vnoise(x, y, z) * 0.55 + vnoise(x * 2.13, y * 2.13, z * 2.13) * 0.3 + vnoise(x * 4.37, y * 4.37, z * 4.37) * 0.15;
const gauss = (d2, s) => Math.exp(-d2 / (s * s));
function displace(g, fn) {
  const p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); fn(v); p.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals(); return g;
}
// tubo paramétrico: fn(u, v) -> Vector3, u a lo largo, v alrededor
function tube(nu, nv, fn) {
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const p = fn(i / nu, j / nv); pos.push(p.x, p.y, p.z); uv.push(j / nv * 2, i / nu * 2); }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals(); return g;
}
// mechones / pelos: cintas que se afinan, con color por vértice (raíz oscura, punta más clara)
function strandsGeo(list) {
  const pos = [], col = [], nor = [], idx = []; let base = 0;
  const d = new THREE.Vector3(), side = new THREE.Vector3();
  for (const s of list) {
    const n = s.pts.length;
    for (let k = 0; k < n; k++) {
      const p = s.pts[k];
      d.subVectors(s.pts[Math.min(n - 1, k + 1)], s.pts[Math.max(0, k - 1)]).normalize();
      side.crossVectors(d, s.out).normalize();
      const w = s.w * (1 - k / (n - 1) * 0.92) * 0.5, t = k / (n - 1);
      pos.push(p.x - side.x * w, p.y - side.y * w, p.z - side.z * w, p.x + side.x * w, p.y + side.y * w, p.z + side.z * w);
      const c = s.c0.clone().lerp(s.c1, t);
      col.push(c.r, c.g, c.b, c.r, c.g, c.b);
      nor.push(s.out.x, s.out.y, s.out.z, s.out.x, s.out.y, s.out.z);
      if (k < n - 1) { const a = base + k * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    }
    base += n * 2;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx); return g;
}
function seeded(seed) { let s = seed; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
// pelo que crece sobre una superficie paramétrica: dirección = normal + peinado + gravedad
function growFur(surf, count, seed, opts) {
  const r = seeded(seed), list = [];
  const e = 0.004, p = new THREE.Vector3(), n = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    const u = opts.u0 + r() * (opts.u1 - opts.u0), v = r();
    if (opts.skip && opts.skip(u, v)) continue;
    p.copy(surf(u, v));
    a.copy(surf(Math.min(1, u + e), v)).sub(p); b.copy(surf(u, (v + e) % 1)).sub(p);
    n.crossVectors(a, b).normalize(); if (opts.flip) n.negate();
    const len = opts.len(u, v) * (0.6 + r() * 0.7), segs = 4;
    const dir = n.clone().multiplyScalar(opts.lift).add(opts.comb.clone()).add(new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(0.7)).normalize();
    const pts = [p.clone().addScaledVector(n, -0.01)]; const q = pts[0].clone();
    for (let k = 1; k <= segs; k++) { dir.y -= opts.grav; dir.normalize(); q.addScaledVector(dir, len / segs); pts.push(q.clone()); }
    const g = 0.05 + r() * 0.04;
    list.push({ pts, out: n.clone(), w: opts.w * (0.8 + r() * 0.6), c0: new THREE.Color(g * 0.35, g * 0.33, g * 0.31), c1: new THREE.Color(g * 0.9, g * 0.88, g * 0.85) });
  }
  return strandsGeo(list);
}
function interp(prof, z) {
  if (z <= prof[0][0]) return prof[0][1];
  for (let i = 1; i < prof.length; i++) if (z <= prof[i][0]) { const [z0, r0] = prof[i - 1], [z1, r1] = prof[i]; const t = (z - z0) / (z1 - z0); return r0 + (r1 - r0) * (t * t * (3 - 2 * t)); }
  return prof[prof.length - 1][1];
}
let GLOW = null;
const glowMat = (color) => new THREE.SpriteMaterial({ map: GLOW || (GLOW = glowTex()), color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
// tiempo compartido para la tela que ondea (velo de la Llorona)
export const creatureTime = { value: 0 };

// ------------------------------------------------------------
// EL CADEJO: bestia canina famélica, orejas enormes de murciélago, hocico arrugado
// con colmillos largos, ojos ámbar que brillan y pelaje negro desgreñado
// ------------------------------------------------------------
const C_PROF = [[-0.62, 0.02], [-0.58, 0.12], [-0.48, 0.19], [-0.36, 0.2], [-0.2, 0.14], [-0.05, 0.145], [0.12, 0.22], [0.3, 0.27], [0.45, 0.265], [0.58, 0.2], [0.66, 0.11], [0.7, 0.02]];
function cadejoTorsoSurf(u, v) {
  const z = -0.62 + u * 1.32, a = v * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
  let r = interp(C_PROF, z);
  // costillas marcadas y piel pegada al hueso
  if (z > 0.02 && z < 0.5 && ca < 0.5) r *= 1 + Math.pow(Math.max(0, Math.sin(z * 52)), 2) * 0.07 * Math.abs(sa);
  r *= 1 + (fbm3(z * 9, ca * 3, sa * 3) - 0.5) * 0.12;
  let x = sa * r * 0.78, y = ca * r;
  y += 0.07 * gauss((z - 0.4) ** 2, 0.22); // joroba de los hombros
  if (ca < 0) y += 0.08 * gauss((z + 0.12) ** 2, 0.16) * -ca; // vientre hundido
  if (ca > 0.85) y += 0.014 * Math.max(0, Math.sin(z * 70)); // vértebras
  const blade = gauss((z - 0.38) ** 2 + (ca - 0.75) ** 2, 0.12) * 0.035; // omóplatos
  const hipb = gauss((z + 0.42) ** 2 + (ca - 0.55) ** 2, 0.1) * 0.03; // huesos de la cadera
  x += Math.sign(sa) * (blade + hipb) * Math.abs(sa); y += (blade + hipb) * 0.5;
  return new THREE.Vector3(x, y, z);
}
function limbSurf(len, r0, r1, knob) {
  return (u, v) => {
    const a = v * Math.PI * 2, y = -u * len;
    let r = r0 + (r1 - r0) * u;
    r += knob * gauss((u - 1) ** 2, 0.12) + knob * 0.6 * gauss(u ** 2, 0.1);
    r *= 1 + (fbm3(u * 8, Math.cos(a) * 2, Math.sin(a) * 2) - 0.5) * 0.25;
    if (u < 0.02 || u > 0.98) r *= 0.5;
    return new THREE.Vector3(Math.sin(a) * r, y, Math.cos(a) * r * 1.1);
  };
}
export function makeCadejo(big = false) {
  const M = MATS;
  const root = new THREE.Group(); const body = new THREE.Group(); root.add(body);
  const P = { body, legs: [] }; const hit = [];
  const add = (parent, m, part) => { parent.add(m); if (part) { m.userData.part = part; hit.push(m); } return m; };
  const hide = M.hide, furM = M.furStrand;
  const torso = grp(0, 0.8, 0); body.add(torso); P.torso = torso;
  add(torso, mesh(geo('c2_torso', () => tube(44, 28, cadejoTorsoSurf)), hide), 'body');
  // pelaje desgreñado: largo en lomo y hombros, colgando bajo el vientre
  torso.add(mesh(geo('c2_fur', () => growFur(cadejoTorsoSurf, 900, 11, {
    u0: 0.03, u1: 0.97, lift: 0.9, comb: new THREE.Vector3(0, -0.15, -1), grav: 0.18, w: 0.035,
    len: (u, v) => { const top = Math.cos(v * Math.PI * 2); return 0.1 + Math.max(0, top) * 0.14 + (u > 0.6 ? 0.08 : 0) + (top < -0.6 ? 0.06 : 0); },
  })), furM));
  // cuello con melena
  const neck = grp(0, 0.12, 0.55); torso.add(neck); P.neck = neck;
  const neckSurf = (u, v) => { const a = v * Math.PI * 2, t = u; const r = 0.15 - t * 0.06; return new THREE.Vector3(Math.sin(a) * r * 0.85, Math.cos(a) * r + t * 0.1 - 0.02, t * 0.26 - 0.05); };
  add(neck, mesh(geo('c2_neck', () => tube(10, 18, neckSurf)), hide), 'body');
  neck.add(mesh(geo('c2_mane', () => growFur(neckSurf, 320, 23, { u0: 0, u1: 1, lift: 1, comb: new THREE.Vector3(0, -0.5, -0.6), grav: 0.22, w: 0.04, len: (u, v) => 0.16 + Math.max(0, Math.cos(v * Math.PI * 2)) * 0.12 })), furM));
  // cabeza: cráneo esculpido + hocico largo y arrugado
  const head = grp(0, 0.1, 0.22); neck.add(head); P.head = head;
  add(head, mesh(geo('c2_skull', () => displace(new THREE.SphereGeometry(0.12, 32, 24), (p) => {
    p.x *= 0.88; p.y *= 0.82;
    for (const s of [-1, 1]) {
      p.y += 0.022 * gauss((p.x - s * 0.05) ** 2 + (p.y - 0.05) ** 2 + (p.z - 0.09) ** 2, 0.035); // ceja ósea
      const k = gauss((p.x - s * 0.052) ** 2 + (p.y - 0.018) ** 2 + (p.z - 0.1) ** 2, 0.03); p.z -= k * 0.03; // cuenca del ojo
      p.x += s * 0.02 * gauss((p.x - s * 0.08) ** 2 + (p.y + 0.03) ** 2 + (p.z - 0.03) ** 2, 0.05); // pómulo
    }
    p.addScaledVector(p.clone().normalize(), (fbm3(p.x * 40, p.y * 40, p.z * 40) - 0.5) * 0.012);
  })), hide), 'head');
  const snoutSurf = (u, v) => {
    const a = v * Math.PI * 2, z = 0.04 + u * 0.3, ca = Math.cos(a), sa = Math.sin(a);
    const rx = 0.072 - u * 0.036, ry = (ca > 0 ? 0.062 - u * 0.03 : 0.03 - u * 0.012);
    let y = ca * ry - 0.012 - u * 0.02;
    if (ca > 0.2) y += Math.sin(z * 140 + sa * 3) * 0.004 * (1 - u) * ca; // arrugas del gruñido
    y += (fbm3(z * 30, sa * 4, ca * 4) - 0.5) * 0.008;
    return new THREE.Vector3(sa * rx, y, z);
  };
  add(head, mesh(geo('c2_snout', () => tube(16, 20, snoutSurf)), hide), 'head');
  const nose = mesh(geo('c2_nose', () => displace(new THREE.SphereGeometry(0.03, 12, 10), (p) => { p.x *= 1.3; p.z *= 0.8; if (p.z > 0.01) p.y -= Math.abs(p.x) < 0.006 ? 0.004 : 0; })), M.noseMat, false);
  nose.position.set(0, -0.005, 0.345); head.add(nose);
  // encías y dientes superiores
  const gum = mesh(geo('c2_gum', () => tube(10, 10, (u, v) => { const a = v * Math.PI, z = 0.06 + u * 0.27; const r = 0.06 - u * 0.03; return new THREE.Vector3(Math.cos(a) * r, -0.032 - Math.sin(a) * 0.01 - u * 0.02, z); })), M.gore, false); head.add(gum);
  const toothG = geo('c2_tooth', () => new THREE.ConeGeometry(0.0075, 1, 5).translate(0, -0.5, 0));
  const fangG = geo('c2_fang', () => displace(new THREE.ConeGeometry(0.012, 1, 6).translate(0, -0.5, 0), (p) => { p.z += p.y * p.y * 0.4; }));
  const teeth = (parent, up, y0, rad0, rad1, zA, zB, fangZ, fangLen) => {
    for (let i = 0; i < 7; i++) for (const s of [-1, 1]) {
      const k = i / 6, z = zA + (zB - zA) * k, x = s * (rad0 + (rad1 - rad0) * k);
      const t = mesh(toothG, M.tooth, false); t.position.set(x, y0, z); t.scale.y = 0.025 + Math.random() * 0.02; if (up) t.rotation.x = Math.PI; parent.add(t);
    }
    for (const s of [-1, 1]) { const f = mesh(fangG, M.tooth, false); f.position.set(s * rad1 * 1.1, y0, fangZ); f.scale.y = fangLen; if (up) f.rotation.x = Math.PI; f.rotation.z = s * (up ? -0.12 : 0.12); parent.add(f); }
  };
  teeth(head, false, -0.035, 0.05, 0.03, 0.08, 0.3, 0.28, 0.075);
  const mouthIn = mesh(geo('c2_mouthIn', () => new THREE.BoxGeometry(0.075, 0.05, 0.26)), M.gore, false); mouthIn.position.set(0, -0.045, 0.18); head.add(mouthIn);
  // mandíbula inferior
  const jaw = grp(0, -0.05, 0.05); head.add(jaw); P.jaw = jaw;
  add(jaw, mesh(geo('c2_jaw', () => tube(12, 14, (u, v) => { const a = v * Math.PI * 2, z = -0.02 + u * 0.27, ca = Math.cos(a); const r = 0.05 - u * 0.022; return new THREE.Vector3(Math.sin(a) * r, (ca > 0 ? 0.008 : ca * 0.035) - u * 0.01, z); })), hide), 'head');
  teeth(jaw, true, 0.006, 0.04, 0.026, 0.04, 0.24, 0.22, 0.055);
  const tongue = mesh(geo('c2_tongue', () => new THREE.SphereGeometry(0.03, 10, 8).scale(1, 0.35, 3)), M.gore, false); tongue.position.set(0, -0.004, 0.13); jaw.add(tongue);
  // ojos ámbar hundidos con resplandor
  for (const s of [-1, 1]) {
    const e = mesh(geo('c2_eye', () => new THREE.SphereGeometry(0.019, 12, 10)), M.eyeAmber, false); e.position.set(s * 0.05, 0.022, 0.1); head.add(e);
    const gl = new THREE.Sprite(glowMat(0xff3a18)); gl.scale.setScalar(0.12); gl.position.set(s * 0.05, 0.022, 0.115); head.add(gl);
    // orejas enormes, cóncavas y puntiagudas
    const earG = (inner) => geo(inner ? 'c2_earIn' : 'c2_ear', () => {
      const g = new THREE.PlaneGeometry(1, 1, 8, 16), pp = g.attributes.position;
      for (let i = 0; i < pp.count; i++) {
        const uu = pp.getX(i) * 2, vv = pp.getY(i) + 0.5;
        const w = 0.085 * Math.pow(1 - vv, 0.75) * (1 + 0.25 * Math.sin(vv * 3)) * (inner ? 0.8 : 1);
        const x = uu * w, y = vv * 0.36 * (inner ? 0.92 : 1);
        const zc = -(1 - uu * uu) * w * 0.9 + vv * vv * -0.05 + (inner ? 0.006 : 0) + (fbm3(x * 50, y * 50, 0) - 0.5) * 0.006;
        pp.setXYZ(i, x, y, zc);
      }
      g.computeVertexNormals(); return g;
    });
    const ear = grp(s * 0.07, 0.08, -0.01); ear.rotation.set(-0.35, s * 0.35, s * -0.32); ear.scale.setScalar(0.72); head.add(ear);
    ear.add(mesh(earG(false), M.earOut)); ear.add(mesh(earG(true), M.earIn, false));
  }
  // espinas de hueso a lo largo del lomo y la nuca
  const spikeG = geo('c3_spike', () => displace(new THREE.ConeGeometry(0.022, 1, 6).translate(0, 0.5, 0), (p) => { p.z -= p.y * p.y * 0.25; }));
  for (let i = 0; i < 11; i++) {
    const u = 0.15 + i * 0.075, pt = cadejoTorsoSurf(u, 0);
    const sp = mesh(spikeG, M.spike, false); sp.position.copy(pt).add(new THREE.Vector3(0, -0.01, 0)); sp.scale.set(1, 0.08 + Math.sin(u * Math.PI) * 0.12, 1); sp.rotation.x = -0.6; torso.add(sp);
    if (i % 3 === 1) for (const s of [-1, 1]) { const p2 = cadejoTorsoSurf(u, s > 0 ? 0.09 : 0.91); const s2 = mesh(spikeG, M.spike, false); s2.position.copy(p2); s2.scale.set(0.8, 0.09, 0.8); s2.rotation.set(-0.6, 0, -s * 0.6); torso.add(s2); }
  }
  for (let i = 0; i < 3; i++) { const sp = mesh(spikeG, M.spike, false); sp.position.set(0, 0.13 - i * 0.01, 0.0 + i * 0.08); sp.scale.set(0.9, 0.1, 0.9); sp.rotation.x = -0.8; neck.add(sp); }
  // mechones ralos en la cabeza
  head.add(mesh(geo('c2_headfur', () => growFur((u, v) => { const a = v * Math.PI * 2; return new THREE.Vector3(Math.sin(a) * 0.1 * 0.88, Math.cos(a) * 0.08 + 0.02, -0.06 + u * 0.12); }, 140, 31, { u0: 0, u1: 1, lift: 1.2, comb: new THREE.Vector3(0, 0.1, -1), grav: 0.08, w: 0.018, len: () => 0.09, skip: (u, v) => Math.cos(v * Math.PI * 2) < -0.2 })), furM));
  // patas: largas, huesudas; las delanteras terminan en garras como dedos
  const legGeo = (front) => ({
    up: geo(front ? 'c2_upF' : 'c2_upB', () => tube(10, 12, limbSurf(0.42, front ? 0.065 : 0.085, 0.035, 0.014))),
    lo: geo(front ? 'c2_loF' : 'c2_loB', () => tube(10, 10, limbSurf(0.42, 0.034, 0.024, 0.01))),
    fur: geo(front ? 'c2_lfurF' : 'c2_lfurB', () => growFur(limbSurf(0.42, front ? 0.065 : 0.085, 0.035, 0.014), 120, front ? 41 : 43, { u0: 0, u1: 0.7, lift: 0.8, comb: new THREE.Vector3(0, -1, -0.3), grav: 0.1, w: 0.03, len: () => 0.11 })),
  });
  const finger = geo('c2_finger', () => tube(6, 6, limbSurf(0.09, 0.012, 0.008, 0.004)));
  const claw = geo('c2_claw', () => displace(new THREE.ConeGeometry(0.007, 0.06, 5).translate(0, -0.03, 0), (p) => { p.z += p.y * p.y * 6; }));
  for (const front of [true, false]) for (const side of [-1, 1]) {
    const L = legGeo(front);
    const hip = grp(side * 0.16, -0.05, front ? 0.36 : -0.42); torso.add(hip);
    add(hip, mesh(L.up, hide), 'body'); hip.add(mesh(L.fur, furM));
    const knee = grp(0, -0.4, 0); hip.add(knee);
    add(knee, mesh(L.lo, hide), 'body');
    const hand = grp(0, -0.4, 0.01); knee.add(hand);
    for (let k = 0; k < 4; k++) {
      const f = mesh(finger, hide, false); f.position.set((k - 1.5) * 0.018, 0, 0.005); f.rotation.set(-1.25, 0, (k - 1.5) * 0.18); hand.add(f);
      const c = mesh(claw, M.tooth, false); c.position.set((k - 1.5) * 0.026, -0.03, 0.09); c.rotation.x = -1.0; hand.add(c);
    }
    P.legs.push({ hip, knee, front, off: (front ? 0 : Math.PI) + (side > 0 ? Math.PI : 0) });
  }
  // cola de rata con pelos ralos
  const tail = grp(0, 0.06, -0.58); torso.add(tail); P.tail = tail;
  const tailSurf = limbSurf(0.62, 0.045, 0.01, 0);
  tail.add(mesh(geo('c2_tail', () => tube(12, 8, tailSurf)), hide));
  tail.add(mesh(geo('c2_tailfur', () => growFur(tailSurf, 90, 51, { u0: 0, u1: 1, lift: 0.6, comb: new THREE.Vector3(0, -1, 0), grav: 0.1, w: 0.025, len: () => 0.12 })), furM));
  tail.rotation.x = 0.5;
  // grilletes en las patas delanteras
  const cuff = geo('c3_cuff', () => new THREE.CylinderGeometry(0.05, 0.05, 0.06, 10, 1, true));
  P.legs.filter((L) => L.front).forEach((L) => { const c = mesh(cuff, M.metal, false); c.position.y = -0.3; L.knee.add(c); });
  // cadenas que arrastra (la leyenda)
  const link = geo('c_link', () => new THREE.TorusGeometry(0.035, 0.009, 4, 10));
  const collar = mesh(geo('c_collar', () => new THREE.TorusGeometry(0.15, 0.025, 6, 16)), M.metal); collar.rotation.x = 1.1; collar.position.set(0, 0.02, 0.1); neck.add(collar);
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; const st = mesh(geo('c3_stud', () => new THREE.ConeGeometry(0.012, 0.05, 5)), M.metal, false); st.position.set(Math.cos(a) * 0.17, 0.02 + Math.sin(a) * 0.17 * Math.cos(1.1), 0.1 - Math.sin(a) * 0.17 * Math.sin(1.1)); st.lookAt(neck.localToWorld ? new THREE.Vector3(Math.cos(a) * 2, Math.sin(a) * 2, 0) : st.position); st.rotateX(Math.PI / 2); neck.add(st); }
  for (let i = 0; i < 12; i++) {
    const l = mesh(link, M.metal, false), k = i / 11;
    l.position.set(0.06 + k * 0.08, -0.08 - Math.sin(k * 1.6) * 0.78, 0.55 - k * 0.55);
    l.rotation.set(0, i % 2 ? Math.PI / 2 : 0, 0.3); torso.add(l);
  }
  root.scale.setScalar(big ? 1.65 : 1.18);
  return { root, P, hit };
}

// ------------------------------------------------------------
// LA LLORONA: velo blanco translúcido de la cabeza al suelo, cabello negro larguísimo,
// rostro pálido azulado con cuencas oscuras; el velo ondea como si estuviera bajo el agua
// ------------------------------------------------------------
function veilMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: 0x76726a, emissive: 0x0e1214, roughness: 0.95, transparent: true, opacity: 0.78, side: THREE.DoubleSide, depthWrite: false });
  m.userData.base = 0.78; m.userData.noDepth = true;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = creatureTime;
    sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      float fl = clamp(uv.y, 0.0, 1.0); fl = fl * fl;
      transformed.x += sin(uTime * 1.1 + position.y * 2.7 + position.z * 4.0) * 0.045 * fl;
      transformed.z += cos(uTime * 0.9 + position.y * 2.1 + position.x * 5.0) * 0.045 * fl;
      transformed.y += sin(uTime * 1.7 + position.x * 7.0) * 0.012 * fl;`);
  };
  m.customProgramCacheKey = () => 'veil';
  return m;
}
// superficie de tela abierta por delante: open(v) = medio ancho de la abertura (rad)
function clothSurf(nu, nv, fn) {
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const p = fn(i / nu, j / nv); pos.push(p.x, p.y, p.z); uv.push(j / nv, i / nu); }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals(); return g;
}
export function makeLlorona(opts = {}) {
  const M = MATS, horse = !!opts.horse;
  const dress = M.dress.clone(), skin = M.ghostSkin.clone(), hair = M.hairStrand.clone(), veil = veilMaterial(), veil2 = veilMaterial(), eyes = M.eyeWhite.clone();
  const mats = [dress, skin, hair, veil, veil2, eyes];
  [dress, skin, hair, eyes].forEach((m) => { m.transparent = true; m.opacity = 1; });
  const root = new THREE.Group(); const body = new THREE.Group(); root.add(body);
  const P = { body }; const hit = [];
  const add = (parent, m, part) => { parent.add(m); if (part) { m.userData.part = part; hit.push(m); } return m; };
  // vestido plisado hasta el suelo
  const skirt = add(body, mesh(geo('l3_skirt', () => displace(new THREE.CylinderGeometry(0.17, 0.5, 1.62, 64, 10, true), (p) => {
    const a = Math.atan2(p.x, p.z), h = (0.81 - p.y) / 1.62, k = 1 + Math.sin(a * 22) * 0.035 * (0.3 + h) + (fbm3(a * 3, p.y * 2, 0) - 0.5) * 0.08 * h;
    p.x *= k; p.z *= k; if (h > 0.6) { const cut = Math.pow(fbm3(a * 7, 0, 1), 2.2) * 1.4; p.y += Math.max(0, cut - (1 - h)) * 0.5; p.y -= fbm3(a * 13, 2, 1) * 0.14 * h; }
  })), dress), 'body');
  skirt.position.y = 0.8; P.skirt = skirt;
  const spine = grp(0, 1.5, 0); body.add(spine); P.spine = spine;
  add(spine, mesh(geo('l2_bodice', () => displace(new THREE.CylinderGeometry(0.14, 0.18, 0.5, 32, 4), (p) => { const a = Math.atan2(p.x, p.z); const k = 1 + Math.sin(a * 16) * 0.02; p.x *= k * 1.05; p.z *= k * 0.8; })), dress), 'body').position.y = 0.12;
  const neck = grp(0, 0.38, 0); spine.add(neck); P.neck = neck;
  add(neck, mesh(geo('l2_neck', () => new THREE.CylinderGeometry(0.034, 0.045, 0.16, 10)), skin), 'body').position.y = 0.03;
  if (!horse) {
  // rostro esculpido: mentón fino, pómulos, cuencas hundidas y oscuras
  const face = add(neck, mesh(geo('l2_face', () => {
    const g = displace(new THREE.SphereGeometry(1, 48, 36), (p) => {
      const yy = p.y; p.x *= 0.083 * (0.78 + 0.22 * Math.min(1, (yy + 1) * 0.8)); p.y *= 0.112; p.z *= 0.092;
      if (yy < -0.3) p.z -= (yy + 0.3) * 0.012; // mentón
      for (const s of [-1, 1]) {
        p.z -= 0.014 * gauss((p.x - s * 0.031) ** 2 + (p.y - 0.012) ** 2, 0.02) * (p.z > 0 ? 1 : 0);
        p.x += s * 0.006 * gauss((p.x - s * 0.06) ** 2 + (p.y + 0.008) ** 2, 0.025);
      }
      p.z += 0.013 * gauss(p.x * p.x * 6 + (p.y + 0.006) ** 2 * 0.6, 0.012) * (p.z > 0 ? 1 : 0); // nariz
    });
    const p = g.attributes.position, col = [];
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i); let c = 1;
      for (const s of [-1, 1]) c -= 0.85 * gauss((x - s * 0.031) ** 2 + (y - 0.012) ** 2, 0.022) * (z > 0 ? 1 : 0);
      c -= 0.35 * gauss(x * x + (y + 0.05) ** 2 * 4, 0.022) * (z > 0 ? 1 : 0); // labios oscuros
      c = Math.max(0.05, c); col.push(c, c, c * 1.03);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return g;
  }), skin), 'head');
  face.position.y = 0.17;
  for (const s of [-1, 1]) { const e = mesh(geo('l2_eye', () => new THREE.SphereGeometry(0.012, 10, 8)), eyes, false); e.position.set(s * 0.031, 0.181, 0.074); neck.add(e); const gl = new THREE.Sprite(glowMat(0xd8ecff)); gl.scale.setScalar(0.07); gl.position.set(s * 0.031, 0.181, 0.085); neck.add(gl); }
  const mouth = mesh(geo('l_mouth', () => new THREE.SphereGeometry(0.03, 8, 6)), M.black, false); mouth.position.set(0, 0.118, 0.083); mouth.scale.set(0.55, 0.5, 0.3); neck.add(mouth); P.mouth = mouth;
  const tth = geo('l3_tooth', () => new THREE.ConeGeometry(0.0035, 0.014, 4));
  for (let i = 0; i < 6; i++) { const t = mesh(tth, M.tooth, false); t.position.set((i - 2.5) * 0.0055, 0.128, 0.087); t.rotation.x = Math.PI; mouth.parent.add(t); P.teeth = P.teeth || []; P.teeth.push(t); }
  } else { // LA SIGUANABA: calavera de caballo con ojos que brillan
    const boneM = M.horseBone;
    const skull = add(neck, mesh(geo('s_skull', () => tube(18, 18, (u, v) => {
      const a = v * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), z = -0.08 + u * 0.36;
      let rx = 0.075 - u * 0.04, ry = (ca > 0 ? 0.07 - u * 0.035 : 0.045 - u * 0.02);
      if (u < 0.25) { rx += 0.015 * (1 - u / 0.25); ry += 0.02 * (1 - u / 0.25); }
      let x = sa * rx, y = ca * ry + 0.02 - u * 0.03;
      for (const s of [-1, 1]) { const k = gauss((x - s * 0.06) ** 2 + (y - 0.035) ** 2 + (z - 0.02) ** 2, 0.03); x -= s * k * 0.02; }
      y += (fbm3(z * 40, sa * 3, ca * 3) - 0.5) * 0.008;
      return new THREE.Vector3(x, y, z);
    })), boneM), 'head');
    skull.position.y = 0.17;
    const jawS = mesh(geo('s_jaw', () => tube(10, 10, (u, v) => { const a = v * Math.PI * 2, z = -0.04 + u * 0.3; const r = 0.04 - u * 0.018; return new THREE.Vector3(Math.sin(a) * r, Math.min(0, Math.cos(a)) * 0.025, z); })), boneM, false);
    jawS.position.set(0, 0.12, 0.0); jawS.rotation.x = 0.35; neck.add(jawS); P.mouth = jawS;
    const tooth = geo('s_tooth', () => new THREE.BoxGeometry(0.009, 0.018, 0.008));
    for (let i = 0; i < 7; i++) for (const s of [-1, 1]) { const t = mesh(tooth, M.tooth, false); t.position.set(s * (0.03 - i * 0.002), 0.155 - i * 0.004, 0.08 + i * 0.026); neck.add(t); }
    for (const s of [-1, 1]) {
      const e = mesh(geo('l2_eye', () => new THREE.SphereGeometry(0.012, 10, 8)), eyes, false); e.position.set(s * 0.058, 0.205, 0.045); neck.add(e);
      const gl = new THREE.Sprite(glowMat(0xe8f2ff)); gl.scale.setScalar(0.08); gl.position.set(s * 0.062, 0.205, 0.055); neck.add(gl);
      const ear = mesh(geo('s_ear', () => new THREE.ConeGeometry(0.03, 0.12, 6).scale(1, 1, 0.5)), M.earOut); ear.position.set(s * 0.06, 0.29, -0.04); ear.rotation.set(-0.3, 0, s * -0.3); neck.add(ear);
    }
  }
  // cabello negro larguísimo, raya al medio, enmarcando la cara y cayendo sobre el pecho
  neck.add(mesh(geo('l2_hair', () => {
    const r = seeded(77), list = [], cH = new THREE.Vector3(0, 0.17, 0);
    for (let i = 0; i < 170; i++) {
      const s = i % 2 ? 1 : -1, cross = i < 10;
      const phi = s * (cross ? 0.28 + r() * 0.12 : 0.45 + r() * 2.6);
      const front = Math.abs(phi) < 1.3, L = 0.55 + r() * 0.4, seed = r() * 6, pts = [];
      const rad = 0.118 + r() * 0.012;
      for (let k = 0; k <= 14; k++) {
        const t = k / 14; let p;
        if (t < 0.3) { // sobre el cráneo, desde la raya hacia abajo
          const th = 0.12 + (t / 0.3) * 1.45;
          p = new THREE.Vector3(Math.sin(th) * Math.sin(phi) * rad, Math.cos(th) * rad * 1.05, Math.sin(th) * Math.cos(phi) * rad).add(cH);
        } else { // cae, con ondas
          const f = (t - 0.3) / 0.7, out = rad + f * 0.06;
          const ph = phi + (front ? Math.sign(phi) * f * 0.25 : 0);
          p = new THREE.Vector3(Math.sin(ph) * out, cH.y + Math.cos(1.57) * rad - f * L, Math.cos(ph) * out + (front ? f * 0.06 : -f * 0.03));
          p.x += Math.sin(f * 9 + seed) * 0.018 * f; p.z += Math.cos(f * 7 + seed) * 0.012 * f;
        }
        pts.push(p);
      }
      const out = new THREE.Vector3(Math.sin(phi), 0, Math.cos(phi));
      list.push({ pts, out, w: 0.028 + r() * 0.02, c0: new THREE.Color(0.012, 0.012, 0.014), c1: new THREE.Color(0.03, 0.03, 0.035) });
    }
    return strandsGeo(list);
  }), hair, false));
  // capucha del velo: cubre la coronilla y deja ver el rostro
  if (!horse) neck.add(mesh(geo('l2_hood', () => clothSurf(18, 40, (v, u) => {
    const open = v < 0.15 ? 0.001 : Math.min(0.95, (v - 0.15) * 3.2) - Math.max(0, v - 0.6) * 0.5;
    const a = open + u * (Math.PI * 2 - open * 2);
    const y = 0.33 - v * 0.5;
    let r = v < 0.38 ? 0.145 * Math.sqrt(Math.max(0, 1 - (1 - v / 0.38) ** 2)) : 0.145 + (v - 0.38) * 0.22;
    r += Math.sin(a * 9 + v * 3) * 0.008 * v;
    return new THREE.Vector3(Math.sin(a) * r, y, Math.cos(a) * r + 0.005);
  })), veil, false));
  // velo raído que cae por la espalda hasta media pierna
  if (!horse) body.add(mesh(geo('l3_veil', () => clothSurf(24, 56, (v, u) => {
    const open = 0.95 + v * 0.35;
    const a = open + u * (Math.PI * 2 - open * 2), ca = Math.cos(a);
    let r = 0.24 + 0.2 * Math.pow(v, 1.2);
    r *= 1 + Math.sin(a * 11 + fbm3(a, v * 3, 0) * 4) * 0.06 * v;
    let y = 1.98 - v * 1.05;
    y += Math.max(0, Math.pow(fbm3(a * 6, 3, 1), 2) * 1.6 - (1 - v)) * 0.6; // jirones
    return new THREE.Vector3(Math.sin(a) * r, y, ca * r - v * v * 0.08);
  })), veil2, false));
  // brazos: mangas de gasa colgantes, antebrazos pálidos, dedos larguísimos
  const sleeve = geo('l3_sleeve', () => displace(new THREE.CylinderGeometry(0.05, 0.075, 0.3, 14, 4, true).translate(0, -0.15, 0), (p) => { if (p.y < -0.12) p.y += Math.pow(fbm3(p.x * 40, p.z * 40, 0), 2) * 0.2; }));
  const upArm = geo('l3_up', () => tube(8, 8, limbSurf(0.36, 0.035, 0.028, 0.008)));
  const nail = geo('l3_nail', () => new THREE.ConeGeometry(0.004, 0.03, 4).translate(0, -0.015, 0));
  const fore = geo('l2_fore', () => tube(8, 8, limbSurf(0.38, 0.03, 0.02, 0.006)));
  const finger = geo('l3_finger', () => tube(5, 5, limbSurf(0.17, 0.008, 0.004, 0.002)));
  for (const s of [-1, 1]) {
    const L = s < 0 ? 'l' : 'r';
    const sh = grp(s * 0.19, 0.3, 0); spine.add(sh); P[L + 'Sh'] = sh;
    add(sh, mesh(upArm, skin), 'body'); sh.add(mesh(sleeve, dress, false));
    const el = grp(0, -0.36, 0); sh.add(el); P[L + 'El'] = el;
    add(el, mesh(fore, skin), 'body');
    for (let k = 0; k < 5; k++) { const f = mesh(finger, skin, false); f.position.set((k - 2) * 0.012, -0.38, 0.005 + (k === 0 ? 0.015 : 0)); f.rotation.set(0.25, 0, (k - 2) * 0.08); el.add(f); const n = mesh(nail, M.nail, false); n.position.y = -0.17; f.add(n); }
  }
  root.scale.setScalar(1.08);
  return { root, P, hit, mats };
}

// EL CHUPACABRAS: bípedo encorvado de piel correosa, ojos negros enormes y púas en el lomo
export function makeChupacabras() {
  const M = MATS;
  const root = new THREE.Group(); const body = new THREE.Group(); root.add(body);
  const P = { body, quills: [] }; const hit = [];
  const add = (parent, m, part) => { parent.add(m); if (part) { m.userData.part = part; hit.push(m); } return m; };
  const skin = M.chupaSkin;
  const hips = grp(0, 0.72, 0); body.add(hips); P.hips = hips;
  const spine = grp(); hips.add(spine); P.spine = spine; spine.rotation.x = 0.75;
  add(spine, mesh(geo('ch_torso', () => new THREE.CapsuleGeometry(0.16, 0.42, 4, 10).scale(1, 1, 0.8)), skin), 'body').position.y = 0.3;
  const ribs = geo('ch_rib', () => new THREE.TorusGeometry(0.14, 0.012, 4, 10, Math.PI));
  for (let i = 0; i < 4; i++) { const r = mesh(ribs, skin); r.position.set(0, 0.22 + i * 0.07, 0.04); r.rotation.set(Math.PI / 2 + 0.2, 0, Math.PI); spine.add(r); }
  const quill = geo('ch_quill', () => new THREE.ConeGeometry(0.025, 1, 5).translate(0, 0.5, 0));
  for (let i = 0; i < 10; i++) {
    const q = mesh(quill, M.quill); const len = 0.16 + Math.sin((i / 9) * Math.PI) * 0.3;
    q.scale.set(1, len, 1); q.position.set(0, 0.05 + i * 0.07, -0.13); q.rotation.x = -0.9; spine.add(q); P.quills.push(q);
  }
  const neck = grp(0, 0.62, 0.02); spine.add(neck); P.neck = neck; neck.rotation.x = -0.85;
  add(neck, mesh(geo('ch_head', () => new THREE.SphereGeometry(0.13, 16, 12).scale(0.88, 0.85, 1.2)), skin), 'head').position.set(0, 0.1, 0.05);
  for (const s of [-1, 1]) {
    const e = mesh(geo('ch_eye', () => new THREE.SphereGeometry(0.05, 12, 10)), M.glossEye, false);
    e.position.set(s * 0.055, 0.13, 0.13); e.scale.set(1.25, 0.75, 0.55); e.rotation.z = s * -0.45; neck.add(e);
    const f = mesh(geo('ch_fang', () => new THREE.ConeGeometry(0.008, 0.06, 4)), M.bone, false); f.position.set(s * 0.02, 0.01, 0.19); f.rotation.x = Math.PI; neck.add(f);
    const gl = new THREE.Sprite(glowMat(0xff2010)); gl.scale.setScalar(0.12); gl.position.set(s * 0.06, 0.13, 0.16); neck.add(gl);
    const ear = mesh(geo('ch_ear', () => new THREE.ConeGeometry(0.035, 0.16, 5).scale(1, 1, 0.45)), skin); ear.position.set(s * 0.08, 0.24, -0.02); ear.rotation.set(-0.5, 0, s * -0.45); neck.add(ear);
    const qh = mesh(quill, M.quill); qh.scale.set(0.8, 0.18, 0.8); qh.position.set(s * 0.04, 0.2, -0.02); qh.rotation.set(-1.1, 0, s * 0.3); neck.add(qh); P.quills.push(qh);
  }
  const mouth = mesh(geo('ch_mouth', () => new THREE.SphereGeometry(0.035, 8, 6)), M.gore, false); mouth.position.set(0, 0.035, 0.17); mouth.scale.set(1.3, 0.5, 0.5); neck.add(mouth); P.mouth = mouth;
  const upper = geo('ch_up', () => new THREE.CapsuleGeometry(0.038, 0.28, 3, 6)), fore = geo('ch_fo', () => new THREE.CapsuleGeometry(0.032, 0.3, 3, 6));
  const claw = geo('ch_claw', () => new THREE.ConeGeometry(0.01, 0.16, 4));
  const thigh = geo('ch_th', () => new THREE.CapsuleGeometry(0.07, 0.28, 3, 8)), shin = geo('ch_sh', () => new THREE.CapsuleGeometry(0.048, 0.3, 3, 6));
  const meta = geo('ch_me', () => new THREE.CapsuleGeometry(0.035, 0.2, 3, 6));
  for (const s of [-1, 1]) {
    const L = s < 0 ? 'l' : 'r';
    const sh = grp(s * 0.19, 0.55, 0.04); spine.add(sh); P[L + 'Sh'] = sh;
    add(sh, mesh(upper, skin), 'body').position.y = -0.17;
    const el = grp(0, -0.34, 0); sh.add(el); P[L + 'El'] = el;
    add(el, mesh(fore, skin), 'body').position.y = -0.18;
    for (let k = 0; k < 3; k++) { const c = mesh(claw, M.bone, false); c.position.set((k - 1) * 0.02, -0.42, 0.02); c.rotation.x = Math.PI - 0.3; el.add(c); }
    const hp = grp(s * 0.12, 0, 0); hips.add(hp); P[L + 'Hip'] = hp;
    add(hp, mesh(thigh, skin), 'body').position.y = -0.18;
    const kn = grp(0, -0.36, 0); hp.add(kn); P[L + 'Kn'] = kn;
    add(kn, mesh(shin, skin), 'body').position.y = -0.19;
    const an = grp(0, -0.38, 0); kn.add(an); P[L + 'An'] = an;
    add(an, mesh(meta, skin), 'body').position.y = -0.13;
    const toe = mesh(geo('ch_toe', () => new THREE.BoxGeometry(0.08, 0.03, 0.12)), skin); toe.position.set(0, -0.26, 0.04); an.add(toe);
  }
  return { root, P, hit };
}

// LA SIGUANABA: cuerpo de mujer con vestido podrido y cabeza de calavera de caballo
export function makeSiguanaba() { const m = makeLlorona({ horse: true }); m.root.scale.setScalar(1.12); return m; }

// EL SOMBRERÓN: hombrecito encorvado de traje charro negro, sombrero enorme y guitarra a la espalda
export function makeSombreron() {
  const M = MATS;
  const root = new THREE.Group(); const body = new THREE.Group(); root.add(body);
  const P = { body, quills: [] }; const hit = [];
  const add = (parent, m, part) => { parent.add(m); if (part) { m.userData.part = part; hit.push(m); } return m; };
  const suit = M.charro, skin = M.sombSkin;
  const hips = grp(0, 0.72, 0); body.add(hips); P.hips = hips;
  const spine = grp(); hips.add(spine); P.spine = spine; spine.rotation.x = 0.75;
  const lean = grp(); lean.rotation.x = -0.5; spine.add(lean);
  add(lean, mesh(geo('sb_torso', () => displace(new THREE.CapsuleGeometry(0.15, 0.3, 4, 12), (p) => { p.z *= 0.75; if (p.y < -0.1) p.x *= 1.05; })), suit), 'body').position.y = 0.26;
  const belt = mesh(geo('sb_belt', () => new THREE.TorusGeometry(0.15, 0.02, 6, 16)), M.leather, false); belt.rotation.x = Math.PI / 2; belt.position.y = 0.08; belt.scale.z = 0.75; lean.add(belt);
  const rope = mesh(geo('sb_rope', () => new THREE.TorusGeometry(0.08, 0.012, 6, 14)), M.rope, false); rope.position.set(0.16, 0.05, 0.02); rope.rotation.y = Math.PI / 2; lean.add(rope);
  // guitarra a la espalda
  const guitar = grp(0.02, 0.3, -0.17); guitar.rotation.set(0.15, 0, 0.5); lean.add(guitar);
  for (const [y, r] of [[-0.12, 0.13], [0.06, 0.1]]) { const b = mesh(geo('sb_gb' + r, () => new THREE.CylinderGeometry(r, r, 0.08, 18).rotateX(Math.PI / 2)), M.wood); b.position.y = y; guitar.add(b); }
  const hole = mesh(geo('sb_hole', () => new THREE.CircleGeometry(0.035, 12)), M.black, false); hole.position.set(0, -0.02, -0.041); hole.rotation.y = Math.PI; guitar.add(hole);
  const gneck = mesh(geo('sb_gn', () => new THREE.BoxGeometry(0.04, 0.42, 0.025)), M.wood); gneck.position.y = 0.33; guitar.add(gneck);
  const ghead = mesh(geo('sb_gh', () => new THREE.BoxGeometry(0.055, 0.1, 0.03)), M.wood); ghead.position.y = 0.58; ghead.rotation.x = -0.25; guitar.add(ghead);
  // cabeza: rostro cadavérico, ojos amarillos, sonrisa de dientes, orejas puntiagudas
  const neck = grp(0, 0.48, -0.25); spine.add(neck); P.neck = neck; neck.rotation.x = -0.85;
  add(neck, mesh(geo('sb_head', () => displace(new THREE.SphereGeometry(0.11, 24, 18), (p) => {
    p.y *= 1.1; if (p.y < -0.02) { p.x *= 0.85 + (p.y + 0.11) * 1.2; }
    for (const s of [-1, 1]) p.z -= 0.025 * gauss((p.x - s * 0.04) ** 2 + (p.y - 0.02) ** 2, 0.03) * (p.z > 0 ? 1 : 0);
    p.z += 0.015 * gauss(p.x * p.x * 4 + (p.y + 0.01) ** 2, 0.02) * (p.z > 0 ? 1 : 0);
    p.addScaledVector(p.clone().normalize(), (fbm3(p.x * 50, p.y * 50, p.z * 50) - 0.5) * 0.01);
  })), skin), 'head').position.set(0, 0.12, 0.04);
  for (const s of [-1, 1]) {
    const e = mesh(geo('sb_eye', () => new THREE.SphereGeometry(0.014, 10, 8)), M.eyeYellow, false); e.position.set(s * 0.04, 0.145, 0.135); neck.add(e);
    const gl = new THREE.Sprite(glowMat(0xf0e060)); gl.scale.setScalar(0.08); gl.position.set(s * 0.04, 0.145, 0.15); neck.add(gl);
    const ear = mesh(geo('sb_ear', () => new THREE.ConeGeometry(0.025, 0.1, 5).scale(1, 1, 0.4)), skin); ear.position.set(s * 0.11, 0.15, 0.02); ear.rotation.set(0, 0, s * -1.2); neck.add(ear);
  }
  const mouth = mesh(geo('sb_mouth', () => new THREE.SphereGeometry(0.04, 10, 6)), M.gore, false); mouth.position.set(0, 0.07, 0.125); mouth.scale.set(1.2, 0.5, 0.4); neck.add(mouth); P.mouth = mouth;
  const tooth = geo('sb_tooth', () => new THREE.BoxGeometry(0.009, 0.016, 0.006));
  for (let i = 0; i < 8; i++) for (const r of [0, 1]) { const t = mesh(tooth, M.tooth, false); const a = (i - 3.5) * 0.17; t.position.set(Math.sin(a) * 0.05, 0.085 - r * 0.028, 0.12 + Math.cos(a) * 0.02); neck.add(t); }
  // cabello ralo y largo bajo el sombrero
  neck.add(mesh(geo('sb_hair', () => growFur((u, v) => { const a = v * Math.PI * 2; return new THREE.Vector3(Math.sin(a) * 0.105, 0.19, Math.cos(a) * 0.1 + 0.03); }, 70, 61, { u0: 0, u1: 1, lift: 0.3, comb: new THREE.Vector3(0, -1, 0), grav: 0.05, w: 0.02, len: () => 0.22, skip: (u, v) => Math.cos(v * Math.PI * 2) > 0.5 })), M.furStrand));
  // sombrero enorme de palma vieja
  const hat = add(neck, mesh(geo('sb_hat', () => {
    const pts = [[0.001, 0.36], [0.06, 0.355], [0.1, 0.32], [0.12, 0.2], [0.13, 0.12], [0.2, 0.1], [0.33, 0.085], [0.43, 0.1], [0.46, 0.13], [0.455, 0.14]].map(([x, y]) => new THREE.Vector2(x, y));
    return displace(new THREE.LatheGeometry(pts, 40), (p) => { const r = Math.hypot(p.x, p.z); if (r > 0.3) { const a = Math.atan2(p.x, p.z); p.y += (fbm3(a * 4, 0, 0) - 0.5) * 0.06 * (r - 0.3) * 6; if (r > 0.42) { const k = 1 - Math.pow(fbm3(a * 15, 1, 0), 2) * 0.12; p.x *= k; p.z *= k; } } });
  }), M.straw), 'head');
  hat.position.set(0, 0.13, 0.03); hat.rotation.x = -0.08;
  // brazos largos con garras
  const upper = geo('sb_up', () => new THREE.CapsuleGeometry(0.045, 0.24, 3, 8)), fore = geo('sb_fo', () => new THREE.CapsuleGeometry(0.04, 0.26, 3, 8));
  const finger = geo('sb_fi', () => tube(5, 5, limbSurf(0.11, 0.009, 0.005, 0.002)));
  for (const s of [-1, 1]) {
    const L = s < 0 ? 'l' : 'r';
    const sh = grp(s * 0.19, 0.38, -0.19); spine.add(sh); P[L + 'Sh'] = sh;
    add(sh, mesh(upper, suit), 'body').position.y = -0.15;
    const el = grp(0, -0.3, 0); sh.add(el); P[L + 'El'] = el;
    add(el, mesh(fore, suit), 'body').position.y = -0.15;
    const hand = mesh(geo('sb_hand', () => new THREE.SphereGeometry(0.035, 8, 6).scale(1, 1.2, 0.7)), skin, false); hand.position.y = -0.33; el.add(hand);
    for (let k = 0; k < 4; k++) { const f = mesh(finger, skin, false); f.position.set((k - 1.5) * 0.015, -0.35, 0.01); f.rotation.x = 0.3; el.add(f); }
  }
  // piernas con botas y espuelas
  const thigh = geo('sb_th', () => new THREE.CapsuleGeometry(0.06, 0.26, 3, 8)), shin = geo('sb_sh', () => new THREE.CapsuleGeometry(0.05, 0.28, 3, 8));
  for (const s of [-1, 1]) {
    const L = s < 0 ? 'l' : 'r';
    const hp = grp(s * 0.1, 0, 0); hips.add(hp); P[L + 'Hip'] = hp;
    add(hp, mesh(thigh, suit), 'body').position.y = -0.18;
    const kn = grp(0, -0.36, 0); hp.add(kn); P[L + 'Kn'] = kn;
    add(kn, mesh(shin, suit), 'body').position.y = -0.19;
    const an = grp(0, -0.38, 0); kn.add(an); P[L + 'An'] = an;
    const boot = mesh(geo('sb_boot', () => new THREE.CylinderGeometry(0.06, 0.055, 0.22, 10)), M.leather); boot.position.y = -0.08; an.add(boot);
    const toe = mesh(geo('sb_toe', () => new THREE.BoxGeometry(0.09, 0.06, 0.2)), M.leather); toe.position.set(0, -0.2, 0.06); an.add(toe);
    const spur = mesh(geo('sb_spur', () => new THREE.TorusGeometry(0.025, 0.005, 4, 10)), M.metal, false); spur.position.set(0, -0.18, -0.07); spur.rotation.y = Math.PI / 2; an.add(spur);
  }
  root.scale.setScalar(1.05);
  return { root, P, hit };
}

// Aparición: la misma Llorona, pero etérea (para sustos que no se pueden matar)
export function makeSpecter() {
  const m = makeLlorona();
  m.mats[0].emissive = new THREE.Color(0x3a3a38);
  m.P.lSh.rotation.x = m.P.rSh.rotation.x = -1.5; m.P.lEl.rotation.x = m.P.rEl.rotation.x = -0.15;
  m.P.neck.rotation.z = 0.5;
  m.root.userData.mats = m.mats;
  return m.root;
}

// ------------------------------------------------------------
// Soldado (vista en tercera persona)
// ------------------------------------------------------------
export function makeSoldier(opts = {}) { // el protagonista: civil con chamarra, jeans, machete y celular
  const M = MATS;
  const root = new THREE.Group(); const P = {};
  if (opts.female) root.scale.set(0.94, 0.96, 0.94);
  const hips = grp(0, 0.95, 0); root.add(hips); P.hips = hips;
  const torso = mesh(new THREE.CapsuleGeometry(0.19, 0.3, 4, 12).scale(1, 1, 0.65), M.jacket); torso.position.y = 0.33; hips.add(torso); P.torso = torso;
  const collar = mesh(new THREE.TorusGeometry(0.09, 0.03, 6, 12), M.jacket); collar.rotation.x = Math.PI / 2; collar.position.y = 0.62; hips.add(collar);
  const head = mesh(new THREE.SphereGeometry(0.115, 16, 12).scale(0.9, 1.08, 1), M.handSkin); head.position.y = 0.78; hips.add(head);
  const hair = mesh(new THREE.SphereGeometry(0.122, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), M.hair); hair.position.y = 0.8; hair.rotation.x = -0.2; hips.add(hair);
  const bag = mesh(new THREE.BoxGeometry(0.28, 0.34, 0.12), M.jeans); bag.position.set(0, 0.36, -0.18); hips.add(bag);
  if (opts.female) { // cabello largo hasta media espalda
    const lh = mesh(new THREE.CylinderGeometry(0.115, 0.15, 0.5, 14, 1, true, Math.PI * 0.6, Math.PI * 1.8), M.hair); lh.position.set(0, 0.6, -0.02); lh.rotation.y = Math.PI; hips.add(lh);
    torso.scale.set(0.88, 1, 0.95);
  }
  const thigh = new THREE.CapsuleGeometry(0.075, 0.36, 3, 8), shin = new THREE.CapsuleGeometry(0.06, 0.36, 3, 8);
  for (const s of [-1, 1]) {
    const L = s < 0 ? 'l' : 'r';
    const hp = grp(s * 0.1, 0, 0); hips.add(hp); P[L + 'Hip'] = hp;
    const th = mesh(thigh, M.jeans); th.position.y = -0.22; hp.add(th);
    const kn = grp(0, -0.46, 0); hp.add(kn); P[L + 'Kn'] = kn;
    const sn = mesh(shin, M.jeans); sn.position.y = -0.22; kn.add(sn);
    const boot = mesh(new THREE.BoxGeometry(0.1, 0.09, 0.25), M.glove); boot.position.set(0, -0.46, 0.05); kn.add(boot);
  }
  const arms = grp(0, 0.55, 0); hips.add(arms); P.arms = arms;
  for (const s of [-1, 1]) {
    const up = mesh(new THREE.CapsuleGeometry(0.05, 0.26, 3, 8), M.jacket);
    up.position.set(s * 0.23, -0.12, 0.08); up.rotation.set(-0.9, 0, s * 0.25); arms.add(up);
    const fo = mesh(new THREE.CapsuleGeometry(0.043, 0.24, 3, 8), M.jacket);
    fo.position.set(s * 0.2, -0.2, 0.3); fo.rotation.set(-1.4, 0, s * -0.2); arms.add(fo);
    const gl = mesh(new THREE.SphereGeometry(0.045, 8, 6), M.handSkin); gl.position.set(s * 0.19, -0.21, 0.44); arms.add(gl);
  }
  const gunMount = grp(0.19, -0.21, 0.44); arms.add(gunMount); P.gunMount = gunMount;
  const phoneMount = grp(-0.19, -0.18, 0.46); arms.add(phoneMount); P.phoneMount = phoneMount;
  return { root, P };
}

// ------------------------------------------------------------
// Armas
// ------------------------------------------------------------
export function makePistol() {
  const M = MATS, g = new THREE.Group();
  const slide = mesh(new THREE.BoxGeometry(0.034, 0.038, 0.2), M.metal); slide.position.set(0, 0.02, 0); g.add(slide);
  const frame = mesh(new THREE.BoxGeometry(0.03, 0.03, 0.17), M.glove); frame.position.set(0, -0.012, 0.01); g.add(frame);
  const grip = mesh(new THREE.BoxGeometry(0.032, 0.11, 0.05), M.glove); grip.position.set(0, -0.07, 0.07); grip.rotation.x = -0.25; g.add(grip);
  const sight = mesh(new THREE.BoxGeometry(0.006, 0.01, 0.01), M.white, false); sight.position.set(0, 0.044, -0.09); g.add(sight);
  const muzzle = new THREE.Object3D(); muzzle.position.set(0, 0.02, -0.12); g.add(muzzle);
  g.userData.muzzle = muzzle; g.userData.slide = slide;
  return g;
}
export function makeShotgun() {
  const M = MATS, g = new THREE.Group();
  const barrel = mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.62, 10), M.metal); barrel.rotation.x = Math.PI / 2; barrel.position.set(0, 0.03, -0.22); g.add(barrel);
  const tube = mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.5, 10), M.metal); tube.rotation.x = Math.PI / 2; tube.position.set(0, 0.0, -0.18); g.add(tube);
  const pump = mesh(new THREE.BoxGeometry(0.045, 0.04, 0.16), M.wood); pump.position.set(0, 0.0, -0.25); g.add(pump);
  const recv = mesh(new THREE.BoxGeometry(0.048, 0.07, 0.2), M.metal); recv.position.set(0, 0.02, 0.1); g.add(recv);
  const stock = mesh(new THREE.BoxGeometry(0.04, 0.08, 0.28), M.wood); stock.position.set(0, -0.02, 0.33); stock.rotation.x = 0.12; g.add(stock);
  const grip = mesh(new THREE.BoxGeometry(0.035, 0.09, 0.04), M.wood); grip.position.set(0, -0.05, 0.18); grip.rotation.x = -0.3; g.add(grip);
  const muzzle = new THREE.Object3D(); muzzle.position.set(0, 0.03, -0.54); g.add(muzzle);
  g.userData.muzzle = muzzle; g.userData.pump = pump;
  return g;
}
export function makeHands() { // manos desnudas y mangas de chamarra (primera persona)
  const M = MATS, g = new THREE.Group();
  const sleeve = new THREE.CapsuleGeometry(0.042, 0.3, 3, 8);
  const r = mesh(sleeve, M.jacket, false); r.position.set(0.2, -0.27, 0.0); r.rotation.set(-1.25, 0, 0.15); g.add(r); g.userData.r = r;
  const l = mesh(sleeve, M.jacket, false); l.position.set(-0.2, -0.28, -0.12); l.rotation.set(-1.1, -0.35, 0); g.add(l); g.userData.l = l;
  return g;
}
export function makeFist() { // mano cerrada: palma y dedos doblados
  const M = MATS, g = new THREE.Group();
  const palm = mesh(new THREE.BoxGeometry(0.03, 0.06, 0.045), M.handSkin, false); palm.position.set(0.012, -0.005, 0.01); g.add(palm);
  const fg = new THREE.CapsuleGeometry(0.0085, 0.028, 2, 6);
  for (let k = 0; k < 4; k++) { const f = mesh(fg, M.handSkin, false); f.position.set(-0.008, 0.02 - k * 0.014, 0.0); f.rotation.z = Math.PI / 2; g.add(f); }
  const th = mesh(fg, M.handSkin, false); th.position.set(-0.005, 0.025, 0.022); th.rotation.set(0.6, 0, 0.4); g.add(th);
  return g;
}

// Mano realista en primera persona: palma, falanges, uñas, muñeca y manga.
// pose 'grip': empuña un mango a lo largo de z (dedos alrededor, palma en +x)
// pose 'phone': sostiene el celular por detrás (pantalla en +z), dedos sobre el borde derecho, pulgar al izquierdo
let _skinV = null;
function skinMats() {
  if (_skinV) return _skinV;
  const t = getTex('skin', 'high');
  const nm = t.normalMap.clone(); nm.repeat.set(5, 5); nm.needsUpdate = true;
  const skin = new THREE.MeshPhysicalMaterial({ color: 0x9a6c54, roughness: 0.58, normalMap: nm, normalScale: new THREE.Vector2(0.35, 0.35), sheen: 0.35, sheenColor: new THREE.Color(0xd09070), sheenRoughness: 0.55, emissive: 0x140603 });
  const nail = new THREE.MeshStandardMaterial({ color: 0xb89482, roughness: 0.3 });
  const dirt = new THREE.MeshStandardMaterial({ color: 0x4a3a2c, roughness: 0.95, transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  _skinV = { skin, nail, dirt };
  return _skinV;
}
export function makeHand(pose = 'grip', left = false) {
  const S = skinMats(), M = MATS, g = new THREE.Group();
  const V = THREE.Vector3, up = new V(0, 1, 0);
  const sph = (p, r, m = S.skin) => { const x = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), m); x.position.copy(p); g.add(x); return x; };
  const seg = (a, b, r0, r1, m = S.skin) => {
    const d = new V().subVectors(b, a), len = d.length();
    const c = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, len, 12, 1, true), m);
    c.position.copy(a).addScaledVector(d, 0.5); c.quaternion.setFromUnitVectors(up, d.normalize()); g.add(c); return c;
  };
  const finger = (pts, r) => { // cadena de falanges con nudillos redondeados y uña
    for (let i = 0; i < pts.length - 1; i++) { const r0 = r * (1 - i * 0.1), r1 = r * (1 - (i + 1) * 0.1); seg(pts[i], pts[i + 1], r0, r1); sph(pts[i], r0 * (i ? 1.02 : 1.08)); }
    const tip = pts[pts.length - 1], prev = pts[pts.length - 2], rt = r * (1 - (pts.length - 1) * 0.1);
    sph(tip, rt);
    const dir = new V().subVectors(tip, prev).normalize();
    const nl = new THREE.Mesh(new THREE.SphereGeometry(rt * 0.85, 10, 6), S.nail); nl.scale.set(1, 0.35, 1.25);
    nl.position.copy(tip).addScaledVector(dir, -rt * 0.55); nl.userData.dir = dir; g.add(nl);
    return nl;
  };
  const ell = (p, sx, sy, sz, rot, m = S.skin) => { const e = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), m); e.scale.set(sx, sy, sz); e.position.copy(p); e.rotation.copy(rot); g.add(e); return e; };
  if (pose === 'grip') {
    const R = 0.026;
    const zs = [0.026, 0.048, 0.069, 0.089], rs = [0.0092, 0.0095, 0.009, 0.0078];
    zs.forEach((z, k) => {
      const a0 = 1.15, span = k === 3 ? 3.0 : 3.5, n = 3;
      const pts = []; for (let i = 0; i <= n; i++) { const a = a0 + (span * i) / n, rr = R + (i === 0 ? 0.004 : 0); pts.push(new V(Math.cos(a) * rr, Math.sin(a) * rr, z)); }
      const nl = finger(pts, rs[k]); nl.lookAt(nl.position.clone().add(new V(Math.cos(a0 + span), Math.sin(a0 + span), 0)));
    });
    // palma y dorso
    ell(new V(0.032, -0.006, 0.057), 0.02, 0.05, 0.05, new THREE.Euler(0, 0, -0.32));
    ell(new V(0.024, 0.02, 0.057), 0.016, 0.022, 0.05, new THREE.Euler(0, 0, 0.6));
    // pulgar por encima de los dedos
    finger([new V(0.03, -0.02, 0.012), new V(0.02, -0.036, -0.004), new V(0.0, -0.038, 0.004), new V(-0.016, -0.03, 0.014)], 0.0115);
    // muñeca y antebrazo
    const w0 = new V(0.04, -0.05, 0.07), w1 = new V(0.055, -0.17, 0.155), w2 = new V(0.075, -0.3, 0.245);
    seg(w0, w1, 0.027, 0.03); sph(w0, 0.027); sph(w1, 0.03);
    seg(w1, w2, 0.034, 0.038, M.jacket);
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.009, 8, 18), M.jacket); cuff.position.copy(w1).lerp(w2, 0.04); cuff.quaternion.setFromUnitVectors(new V(0, 0, 1), new V().subVectors(w2, w1).normalize()); g.add(cuff);
    for (let i = 0; i < 5; i++) { const d = new THREE.Mesh(new THREE.CircleGeometry(0.006 + Math.random() * 0.01, 8), S.dirt); d.position.set(0.046, -0.02 + Math.random() * 0.03, 0.035 + Math.random() * 0.045); d.rotation.y = Math.PI / 2; g.add(d); }
  } else {
    const ys = [-0.012, -0.034, -0.056, -0.076], rs = [0.009, 0.0093, 0.0088, 0.0075];
    ys.forEach((y, k) => {
      const reach = k === 3 ? 0.85 : 1;
      finger([new V(0.026, y, -0.025), new V(0.047, y, -0.017), new V(0.051, y + 0.002, 0.0), new V(0.051 - 0.012 * reach, y + 0.003, 0.012 * reach)], rs[k]);
    });
    ell(new V(0.0, -0.045, -0.024), 0.048, 0.045, 0.016, new THREE.Euler(0, 0, 0.12)); // palma por detrás del teléfono
    finger([new V(-0.03, -0.075, -0.016), new V(-0.046, -0.058, -0.004), new V(-0.05, -0.033, 0.007), new V(-0.043, -0.012, 0.014)], 0.0115);
    ell(new V(-0.028, -0.07, -0.014), 0.022, 0.026, 0.017, new THREE.Euler(0, 0, 0.7));
    const w0 = new V(0.005, -0.085, -0.03), w1 = new V(0.04, -0.2, 0.03), w2 = new V(0.08, -0.33, 0.1);
    seg(w0, w1, 0.027, 0.03); sph(w0, 0.028); sph(w1, 0.03);
    seg(w1, w2, 0.034, 0.039, M.jacket);
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.009, 8, 18), M.jacket); cuff.position.copy(w1).lerp(w2, 0.04); cuff.quaternion.setFromUnitVectors(new V(0, 0, 1), new V().subVectors(w2, w1).normalize()); g.add(cuff);
    for (let i = 0; i < 4; i++) { const d = new THREE.Mesh(new THREE.CircleGeometry(0.006 + Math.random() * 0.01, 8), S.dirt); d.position.set(-0.01 + Math.random() * 0.03, -0.06 + Math.random() * 0.03, -0.041); d.rotation.y = Math.PI; g.add(d); }
  }
  if (left) g.scale.x = -1;
  g.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = true; o.renderOrder = 2; } });
  return g;
}

// hoja de acero gastado con óxido en manchas, filo brillante y suciedad cerca del mango (UV = coordenadas de la forma)
let _bladeM = null;
function bladeMat() {
  if (_bladeM) return _bladeM;
  const W = 512, H = 96, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const c = cv.getContext('2d'), rc = document.createElement('canvas'); rc.width = W; rc.height = H; const r = rc.getContext('2d');
  const gr = c.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#7d7c78'); gr.addColorStop(0.5, '#a3a19b'); gr.addColorStop(0.82, '#c9c6be'); gr.addColorStop(1, '#efece4');
  c.fillStyle = gr; c.fillRect(0, 0, W, H);
  for (let i = 0; i < 900; i++) { c.strokeStyle = `rgba(${Math.random() < 0.5 ? '255,255,255' : '40,40,40'},${0.04 + Math.random() * 0.06})`; const x = Math.random() * W, y = Math.random() * H; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 6 + Math.random() * 30, y + (Math.random() - 0.5) * 2); c.stroke(); }
  r.fillStyle = '#d8d8d8'; r.fillRect(0, 0, W, H);
  const blot = (x, y, s, a) => { for (let k = 0; k < 26; k++) { const px = x + (Math.random() - 0.5) * s * 2, py = y + (Math.random() - 0.5) * s, rr = s * (0.15 + Math.random() * 0.45);
    const gg = c.createRadialGradient(px, py, 0, px, py, rr); const col = Math.random() < 0.5 ? '120,52,22' : '84,38,18'; gg.addColorStop(0, `rgba(${col},${a})`); gg.addColorStop(1, `rgba(${col},0)`); c.fillStyle = gg; c.fillRect(px - rr, py - rr, rr * 2, rr * 2);
    r.fillStyle = `rgba(255,255,255,${a * 0.5})`; r.beginPath(); r.arc(px, py, rr * 0.7, 0, 7); r.fill(); } };
  for (let i = 0; i < 14; i++) blot(Math.random() * W, Math.random() * H * 0.7, 10 + Math.random() * 26, 0.35 + Math.random() * 0.4);
  blot(W * 0.04, H * 0.5, 30, 0.7); blot(W * 0.1, H * 0.3, 22, 0.6);
  c.fillStyle = 'rgba(30,22,14,0.35)'; c.fillRect(0, 0, W * 0.06, H); // suciedad junto al mango
  r.fillStyle = 'rgba(0,0,0,0.6)'; r.fillRect(0, H * 0.86, W, H * 0.14); // filo pulido
  const map = new THREE.CanvasTexture(cv); map.colorSpace = THREE.SRGBColorSpace; const rough = new THREE.CanvasTexture(rc);
  for (const t of [map, rough]) { t.repeat.set(1 / 0.52, 1 / 0.076); t.offset.set(0, 0.5); t.anisotropy = 4; }
  _bladeM = new THREE.MeshStandardMaterial({ map, roughnessMap: rough, roughness: 1, metalness: 0.75, envMapIntensity: 0.6 });
  return _bladeM;
}

export function makeMachete() { // hoja larga y gastada, mango de madera con remaches
  const M = MATS, g = new THREE.Group();
  const sh = new THREE.Shape();
  sh.moveTo(0, -0.022); sh.lineTo(0.3, -0.034); sh.quadraticCurveTo(0.47, -0.038, 0.52, 0.004); sh.quadraticCurveTo(0.48, 0.034, 0.4, 0.036); sh.lineTo(0, 0.02); sh.lineTo(0, -0.022);
  const bladeG = new THREE.ExtrudeGeometry(sh, { depth: 0.003, bevelEnabled: true, bevelThickness: 0.0015, bevelSize: 0.002, bevelSegments: 1 });
  bladeG.rotateY(Math.PI / 2); bladeG.translate(-0.0015, 0, 0); // a lo largo de -z
  const blade = mesh(bladeG, bladeMat(), false); g.add(blade);
  const handle = mesh(new THREE.BoxGeometry(0.02, 0.032, 0.13), M.wood, false); handle.position.z = 0.065; g.add(handle);
  const guard = mesh(new THREE.BoxGeometry(0.024, 0.045, 0.01), M.metal, false); guard.position.z = 0.002; g.add(guard);
  for (const z of [0.035, 0.095]) { const rv = mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.024, 6), M.metal, false); rv.rotation.z = Math.PI / 2; rv.position.z = z; g.add(rv); }
  const tip = new THREE.Object3D(); tip.position.set(0, 0, -0.45); g.add(tip); g.userData.tip = tip;
  return g;
}
export function makePhone() { // celular: pantalla hacia el jugador, flash trasero hacia delante
  const M = MATS, g = new THREE.Group();
  const body = mesh(new THREE.BoxGeometry(0.072, 0.15, 0.009), M.phone, false); g.add(body);
  const scr = mesh(new THREE.PlaneGeometry(0.064, 0.138), M.screen, false); scr.position.z = 0.0047; g.add(scr);
  const cam = mesh(new THREE.BoxGeometry(0.028, 0.03, 0.004), M.phone, false); cam.position.set(-0.016, 0.052, -0.006); g.add(cam);
  const led = mesh(new THREE.CircleGeometry(0.004, 10), M.led, false); led.position.set(-0.006, 0.06, -0.0085); led.rotation.y = Math.PI; g.add(led);
  g.userData.led = led;
  return g;
}

// ------------------------------------------------------------
// Utilería
// ------------------------------------------------------------
export function tombGeos() {
  return geo('tombs', () => {
    const slab = mergeGeometries([
      new THREE.BoxGeometry(0.7, 0.75, 0.16).translate(0, 0.375, 0),
      new THREE.CylinderGeometry(0.35, 0.35, 0.16, 18, 1, false, Math.PI / 2, Math.PI).rotateX(Math.PI / 2).translate(0, 0.75, 0),
      new THREE.BoxGeometry(0.85, 0.12, 0.3).translate(0, 0.06, 0),
    ]);
    const cross = mergeGeometries([
      new THREE.BoxGeometry(0.13, 1.35, 0.12).translate(0, 0.8, 0),
      new THREE.BoxGeometry(0.62, 0.12, 0.12).translate(0, 1.15, 0),
      new THREE.BoxGeometry(0.5, 0.2, 0.4).translate(0, 0.1, 0),
    ]);
    const obel = mergeGeometries([
      new THREE.BoxGeometry(0.6, 0.4, 0.6).translate(0, 0.2, 0),
      new THREE.CylinderGeometry(0.12, 0.22, 1.7, 4, 1).rotateY(Math.PI / 4).translate(0, 1.25, 0),
      new THREE.ConeGeometry(0.17, 0.3, 4).rotateY(Math.PI / 4).translate(0, 2.25, 0),
    ]);
    const flat = mergeGeometries([
      new THREE.BoxGeometry(0.95, 0.22, 2.0).translate(0, 0.11, 0),
      new THREE.BoxGeometry(0.9, 0.9, 0.14).translate(0, 0.45, -1.0),
    ]);
    return { slab, cross, obel, flat };
  });
}

export function makeTree(rng) {
  const parts = [];
  const up = new THREE.Vector3(0, 1, 0);
  function branch(start, dir, len, rad, depth) {
    const g = new THREE.CylinderGeometry(rad * 0.65, rad, len, 6, 1);
    g.translate(0, len / 2, 0);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, dir));
    g.translate(start.x, start.y, start.z);
    parts.push(g);
    const end = start.clone().addScaledVector(dir, len);
    if (depth <= 0) return;
    const n = depth > 2 ? 2 : 3;
    for (let i = 0; i < n; i++) {
      const d = dir.clone();
      d.x += (rng() - 0.5) * 1.6; d.z += (rng() - 0.5) * 1.6; d.y += 0.15 + (rng() - 0.3) * 0.5;
      d.normalize();
      branch(end, d, len * (0.6 + rng() * 0.2), rad * 0.6, depth - 1);
    }
  }
  branch(new THREE.Vector3(0, -0.3, 0), new THREE.Vector3((rng() - 0.5) * 0.2, 1, (rng() - 0.5) * 0.2).normalize(), 3 + rng() * 1.5, 0.28, 4);
  const m = mesh(mergeGeometries(parts), MATS.bark);
  return m;
}

export function makeBody(mat) { // cadáver cubierto por una sábana
  const g = new THREE.Group();
  const b = mesh(geo('bodyG', () => tattered(new THREE.CapsuleGeometry(0.25, 1.3, 4, 12).rotateZ(Math.PI / 2).scale(1, 0.55, 1), -0.08, 0.04)), mat || MATS.sheet);
  b.position.y = 0.14; g.add(b);
  const head = mesh(geo('bodyH', () => new THREE.SphereGeometry(0.17, 12, 10)), mat || MATS.sheet); head.position.set(0.95, 0.15, 0); head.scale.set(1, 0.8, 1); g.add(head);
  const foot = mesh(geo('bodyF', () => new THREE.CapsuleGeometry(0.06, 0.1, 2, 6)), MATS.skin); foot.position.set(-1.0, 0.1, 0.1); foot.rotation.z = 1.4; g.add(foot);
  return g;
}
export function makeDeadSoldier() {
  const s = makeSoldier();
  s.root.rotation.z = Math.PI / 2; s.root.position.y = 0.2;
  s.P.lHip.rotation.x = 0.4; s.P.rKn.rotation.x = 0.8; s.P.arms.rotation.x = 1.2;
  return s.root;
}

export function makeBed() {
  const M = MATS, g = new THREE.Group();
  const frame = mesh(new THREE.BoxGeometry(0.95, 0.06, 2.0), M.metal); frame.position.y = 0.5; g.add(frame);
  for (const x of [-0.44, 0.44]) for (const z of [-0.95, 0.95]) { const l = mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.5, 6), M.metal); l.position.set(x, 0.25, z); g.add(l); }
  const mat = mesh(new THREE.BoxGeometry(0.9, 0.14, 1.9), M.mattress); mat.position.y = 0.6; g.add(mat);
  const head = mesh(new THREE.BoxGeometry(0.95, 0.6, 0.04), M.metal); head.position.set(0, 0.8, -1.0); g.add(head);
  const strap = mesh(new THREE.BoxGeometry(0.95, 0.02, 0.08), M.glove); strap.position.set(0, 0.68, 0.2); g.add(strap);
  return g;
}
export function makeWheelchair() {
  const M = MATS, g = new THREE.Group();
  const seat = mesh(new THREE.BoxGeometry(0.5, 0.05, 0.45), M.glove); seat.position.y = 0.5; g.add(seat);
  const back = mesh(new THREE.BoxGeometry(0.5, 0.5, 0.04), M.glove); back.position.set(0, 0.78, -0.22); back.rotation.x = -0.15; g.add(back);
  for (const s of [-1, 1]) { const w = mesh(new THREE.TorusGeometry(0.3, 0.02, 6, 20), M.metal); w.position.set(s * 0.28, 0.3, -0.05); w.rotation.y = Math.PI / 2; g.add(w); }
  return g;
}
export function makeIV() {
  const M = MATS, g = new THREE.Group();
  const pole = mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.9, 6), M.metal); pole.position.y = 0.95; g.add(pole);
  const bag = mesh(new THREE.BoxGeometry(0.14, 0.22, 0.04), new THREE.MeshStandardMaterial({ color: 0x601010, roughness: 0.2, transparent: true, opacity: 0.8 })); bag.position.set(0.08, 1.75, 0); g.add(bag);
  const base = mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.03, 5), M.metal); base.position.y = 0.03; g.add(base);
  return g;
}
export function makeCurtain() {
  const g = new THREE.PlaneGeometry(2.2, 2.4, 24, 6);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 6) * 0.08);
  g.computeVertexNormals();
  const m = mesh(g, new THREE.MeshStandardMaterial({ color: 0x7c9488, roughness: 0.9, side: THREE.DoubleSide, transparent: true, opacity: 0.88 }));
  m.position.y = 1.3;
  return m;
}
export function makeCabinet() {
  const M = MATS, g = new THREE.Group();
  const b = mesh(new THREE.BoxGeometry(0.9, 1.9, 0.45), M.metal); b.position.y = 0.95; g.add(b);
  return g;
}
export function makeGenerator() {
  const M = MATS, g = new THREE.Group();
  const b = mesh(new THREE.BoxGeometry(1.2, 1.1, 0.8), M.metal); b.position.y = 0.55; g.add(b);
  const p = mesh(new THREE.BoxGeometry(0.5, 0.35, 0.05), M.glove); p.position.set(0, 0.75, 0.42); g.add(p);
  const lamp = mesh(new THREE.SphereGeometry(0.05, 8, 6), M.red.clone(), false); lamp.position.set(0.15, 0.8, 0.45); g.add(lamp);
  const lever = mesh(new THREE.BoxGeometry(0.04, 0.2, 0.04), M.glove); lever.position.set(-0.12, 0.8, 0.46); g.add(lever);
  for (let i = 0; i < 5; i++) { const fin = mesh(new THREE.BoxGeometry(1.0, 0.03, 0.05), M.glove); fin.position.set(0, 0.2 + i * 0.08, 0.42); g.add(fin); }
  g.userData.lamp = lamp;
  return g;
}
export function makeCoffin(stoneMat) {
  const g = new THREE.Group();
  const b = mesh(new THREE.BoxGeometry(0.9, 0.7, 2.1), stoneMat); b.position.y = 0.35; g.add(b);
  const lid = mesh(new THREE.BoxGeometry(1.0, 0.14, 2.2), stoneMat); lid.position.set(0.08, 0.77, 0.05); lid.rotation.y = 0.12; g.add(lid);
  return g;
}
export function makeCandle(h = 0.25) {
  const M = MATS, g = new THREE.Group();
  const c = mesh(new THREE.CylinderGeometry(0.03, 0.035, h, 8), M.candle); c.position.y = h / 2; g.add(c);
  const f = mesh(geo('flame', () => new THREE.ConeGeometry(0.015, 0.06, 6)), M.flame, false); f.position.y = h + 0.035; g.add(f);
  g.userData.flame = f;
  return g;
}
export function skullGeo() {
  return geo('skull', () => mergeGeometries([
    new THREE.SphereGeometry(0.1, 10, 8).scale(0.85, 0.9, 1.05),
    new THREE.BoxGeometry(0.1, 0.06, 0.09).translate(0, -0.08, 0.03),
  ]));
}
export function makeTag() {
  const g = new THREE.Group();
  const t = mesh(new THREE.BoxGeometry(0.06, 0.09, 0.006), MATS.tag); t.rotation.x = -0.4; g.add(t);
  const t2 = t.clone(); t2.position.set(0.03, -0.01, 0.01); t2.rotation.z = 0.3; g.add(t2);
  const chain = mesh(new THREE.TorusGeometry(0.06, 0.004, 4, 16), MATS.tag); chain.position.y = 0.05; g.add(chain);
  return g;
}
export function makeRelic() {
  const g = new THREE.Group();
  const r = mesh(new THREE.OctahedronGeometry(0.12, 0), MATS.relic); r.scale.y = 1.6; g.add(r);
  return g;
}
export function makePickup(type) {
  const M = MATS, g = new THREE.Group();
  if (type === 'health') {
    const b = mesh(new THREE.BoxGeometry(0.36, 0.2, 0.26), M.medkit); g.add(b);
    const c1 = mesh(new THREE.BoxGeometry(0.2, 0.01, 0.06), M.red, false); c1.position.y = 0.105; g.add(c1);
    const c2 = mesh(new THREE.BoxGeometry(0.06, 0.01, 0.2), M.red, false); c2.position.y = 0.105; g.add(c2);
  } else if (type === 'ammo') {
    const b = mesh(new THREE.BoxGeometry(0.36, 0.2, 0.2), M.ammo); g.add(b);
    const s = mesh(new THREE.BoxGeometry(0.3, 0.01, 0.05), new THREE.MeshStandardMaterial({ color: 0xc8a040, emissive: 0x403010 }), false); s.position.y = 0.105; g.add(s);
  } else if (type === 'battery') {
    const b = mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.22, 10), M.battery); b.rotation.z = Math.PI / 2; g.add(b);
    const s = mesh(new THREE.CylinderGeometry(0.051, 0.051, 0.06, 10), M.green, false); s.rotation.z = Math.PI / 2; s.position.x = 0.06; g.add(s);
  }
  return g;
}
