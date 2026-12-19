// Modelos procedurales: criaturas, soldado, armas y utilería de escenarios.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { getTex } from './textures.js';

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
    hair: new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.55, side: THREE.DoubleSide }),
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
// Criatura ("Hueco"): humanoide deformado con extremidades articuladas
// ------------------------------------------------------------
export function makeGhoul(type = 'walker') {
  const M = MATS;
  const root = new THREE.Group();
  const body = new THREE.Group(); root.add(body);
  const P = { body }; const hit = [];
  const skin = type === 'brute' ? M.skinDark : M.skin;
  const add = (parent, m, part) => { parent.add(m); m.userData.part = part; hit.push(m); return m; };

  const hips = grp(0, 0.95, 0); body.add(hips); P.hips = hips;
  const spine = grp(); hips.add(spine); P.spine = spine;
  const torso = mesh(geo('g_torso', () => new THREE.CapsuleGeometry(0.2, 0.42, 4, 12)), skin);
  torso.position.y = 0.36; torso.scale.set(1.15, 1, 0.72); add(spine, torso, 'body');
  // costillas marcadas
  const ribs = mesh(geo('g_ribs', () => new THREE.TorusGeometry(0.17, 0.015, 4, 12, Math.PI)), skin);
  for (let i = 0; i < 3; i++) { const r = ribs.clone(); r.position.set(0, 0.32 + i * 0.08, 0.06); r.rotation.set(Math.PI / 2 + 0.3, 0, Math.PI); r.scale.set(1.1, 0.8, 1); spine.add(r); }
  if (type !== 'brute') {
    const gown = mesh(geo('g_gown', () => tattered(new THREE.CylinderGeometry(0.25, 0.34, 0.85, 14, 5, true), -0.15, 0.25)), M.gown);
    gown.position.y = 0.22; spine.add(gown);
  }
  const neck = grp(0, 0.72, 0.02); spine.add(neck); P.neck = neck;
  const neckM = mesh(geo('g_neck', () => new THREE.CylinderGeometry(0.05, 0.06, 0.14, 8)), skin); neckM.position.y = 0.04; neck.add(neckM);
  const head = mesh(geo('g_head', () => {
    const g = new THREE.SphereGeometry(0.15, 20, 16);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { // cráneo alargado y hundido
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      p.setXYZ(i, x * (1 - Math.max(0, -y) * 1.2), y * 1.2, z + (z > 0.08 && Math.abs(x) < 0.07 && y > 0 ? -0.02 : 0));
    }
    g.computeVertexNormals(); return g;
  }), skin);
  head.position.y = 0.17; add(neck, head, 'head');
  const sock = geo('g_sock', () => new THREE.SphereGeometry(0.038, 10, 8));
  const eyeG = geo('g_eye', () => new THREE.SphereGeometry(0.014, 8, 6));
  for (const s of [-1, 1]) {
    const so = mesh(sock, M.black, false); so.position.set(s * 0.05, 0.2, 0.105); so.scale.set(1, 1.2, 0.6); neck.add(so);
    const e = mesh(eyeG, type === 'brute' ? M.eyeRed : M.eye, false); e.position.set(s * 0.05, 0.2, 0.125); neck.add(e);
  }
  const mouth = mesh(geo('g_mouth', () => new THREE.SphereGeometry(0.05, 10, 8)), M.black, false);
  mouth.position.set(0, 0.07, 0.1); mouth.scale.set(0.8, 1.5, 0.5); neck.add(mouth); P.mouth = mouth;
  if (type === 'walker' && Math.random() < 0.6) { // cabello largo, sucio, cubriendo el rostro
    const strand = geo('g_hair', () => new THREE.PlaneGeometry(0.035, 0.55).translate(0, -0.27, 0));
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2, front = Math.cos(a) > 0;
      const h = mesh(strand, M.hair, false);
      h.position.set(Math.sin(a) * 0.12, 0.3, Math.cos(a) * 0.11);
      h.rotation.set(front ? -0.12 : 0.15, a, (Math.random() - 0.5) * 0.2);
      h.scale.y = front ? 0.8 + Math.random() * 0.6 : 1 + Math.random() * 0.5;
      neck.add(h);
    }
  }
  const jaw = mesh(geo('g_jaw', () => new THREE.BoxGeometry(0.11, 0.04, 0.1)), skin);
  jaw.position.set(0, 0.03, 0.06); add(neck, jaw, 'head'); P.jaw = jaw;

  const upper = geo('g_upper', () => new THREE.CapsuleGeometry(0.05, 0.3, 3, 8));
  const fore = geo('g_fore', () => new THREE.CapsuleGeometry(0.04, 0.36, 3, 8));
  const hand = geo('g_hand', () => new THREE.BoxGeometry(0.07, 0.1, 0.03));
  const claw = geo('g_claw', () => new THREE.ConeGeometry(0.008, 0.11, 4));
  const thigh = geo('g_thigh', () => new THREE.CapsuleGeometry(0.07, 0.36, 3, 8));
  const shin = geo('g_shin', () => new THREE.CapsuleGeometry(0.055, 0.36, 3, 8));
  const foot = geo('g_foot', () => new THREE.BoxGeometry(0.09, 0.06, 0.22));
  for (const s of [-1, 1]) {
    const L = s < 0 ? 'l' : 'r';
    const sh = grp(s * 0.27, 0.6, 0); spine.add(sh); P[L + 'Sh'] = sh;
    const u = mesh(upper, skin); u.position.y = -0.18; add(sh, u, 'body');
    const el = grp(0, -0.36, 0); sh.add(el); P[L + 'El'] = el;
    const f = mesh(fore, skin); f.position.y = -0.21; add(el, f, 'body');
    const h = mesh(hand, skin); h.position.y = -0.44; el.add(h);
    for (let k = 0; k < 4; k++) { const c = mesh(claw, M.bone, false); c.position.set(-0.025 + k * 0.017, -0.53, 0.01); c.rotation.x = Math.PI; el.add(c); }
    const hp = grp(s * 0.12, -0.02, 0); hips.add(hp); P[L + 'Hip'] = hp;
    const th = mesh(thigh, skin); th.position.y = -0.22; add(hp, th, 'body');
    const kn = grp(0, -0.46, 0); hp.add(kn); P[L + 'Kn'] = kn;
    const sn = mesh(shin, skin); sn.position.y = -0.22; add(kn, sn, 'body');
    const ft = mesh(foot, skin); ft.position.set(0, -0.46, 0.05); kn.add(ft);
  }
  if (type === 'brute') { root.scale.setScalar(1.38); torso.scale.set(1.5, 1.1, 1.0); }
  return { root, P, hit };
}

// Aparición (espectro): túnica rasgada, rostro pálido, brazos larguísimos
export function makeSpecter() {
  const M = MATS;
  const root = new THREE.Group();
  const robeMat = M.robe.clone(); robeMat.opacity = 1;
  const faceMat = new THREE.MeshStandardMaterial({ color: 0xc9c5b8, emissive: 0x6a675e, emissiveIntensity: 1.1, roughness: 0.6, transparent: true });
  const robe = mesh(tattered(new THREE.ConeGeometry(0.5, 2.3, 16, 8, true), -0.7, 0.5), robeMat);
  robe.position.y = 1.15; root.add(robe);
  const hood = mesh(new THREE.SphereGeometry(0.22, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.7), robeMat);
  hood.position.y = 2.25; hood.scale.set(1, 1.2, 1.1); root.add(hood);
  const face = mesh(new THREE.SphereGeometry(0.14, 16, 12), faceMat); face.position.set(0, 2.18, 0.08); face.scale.set(0.85, 1.25, 0.8); root.add(face);
  for (const s of [-1, 1]) {
    const e = mesh(new THREE.SphereGeometry(0.035, 8, 6), M.black, false); e.position.set(s * 0.045, 2.22, 0.19); e.scale.set(1, 1.6, 0.5); root.add(e);
    const arm = mesh(new THREE.CapsuleGeometry(0.035, 1.25, 3, 6), faceMat); arm.position.set(s * 0.33, 1.35, 0.05); arm.rotation.z = s * 0.08; root.add(arm);
    for (let k = 0; k < 4; k++) { const f = mesh(new THREE.CapsuleGeometry(0.008, 0.16, 2, 4), faceMat); f.position.set(s * 0.33 + (k - 1.5) * 0.015, 0.62, 0.05); root.add(f); }
  }
  const mouth = mesh(new THREE.SphereGeometry(0.04, 8, 6), M.black, false); mouth.position.set(0, 2.08, 0.18); mouth.scale.set(0.8, 2.4, 0.5); root.add(mouth);
  root.userData.mats = [robeMat, faceMat];
  return root;
}

// ------------------------------------------------------------
// Soldado (vista en tercera persona)
// ------------------------------------------------------------
export function makeSoldier() {
  const M = MATS;
  const root = new THREE.Group(); const P = {};
  const hips = grp(0, 0.95, 0); root.add(hips); P.hips = hips;
  const torso = mesh(new THREE.BoxGeometry(0.4, 0.55, 0.24), M.camo); torso.position.y = 0.33; hips.add(torso); P.torso = torso;
  const vest = mesh(new THREE.BoxGeometry(0.44, 0.4, 0.3), M.camoDark); vest.position.y = 0.36; hips.add(vest);
  for (let i = 0; i < 3; i++) { const pouch = mesh(new THREE.BoxGeometry(0.1, 0.12, 0.06), M.camoDark); pouch.position.set(-0.13 + i * 0.13, 0.25, 0.17); hips.add(pouch); }
  const radio = mesh(new THREE.BoxGeometry(0.08, 0.16, 0.05), M.metal); radio.position.set(0.18, 0.5, 0.16); hips.add(radio);
  const head = mesh(new THREE.SphereGeometry(0.12, 14, 10), M.face); head.position.y = 0.78; hips.add(head);
  const helmet = mesh(new THREE.SphereGeometry(0.15, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), M.camoDark); helmet.position.y = 0.8; hips.add(helmet);
  const goggles = mesh(new THREE.BoxGeometry(0.16, 0.05, 0.06), M.glove); goggles.position.set(0, 0.84, 0.12); hips.add(goggles);
  const pack = mesh(new THREE.BoxGeometry(0.34, 0.42, 0.16), M.camoDark); pack.position.set(0, 0.36, -0.2); hips.add(pack);
  const thigh = new THREE.CapsuleGeometry(0.08, 0.36, 3, 8), shin = new THREE.CapsuleGeometry(0.065, 0.36, 3, 8);
  for (const s of [-1, 1]) {
    const L = s < 0 ? 'l' : 'r';
    const hp = grp(s * 0.11, 0, 0); hips.add(hp); P[L + 'Hip'] = hp;
    const th = mesh(thigh, M.camo); th.position.y = -0.22; hp.add(th);
    const kn = grp(0, -0.46, 0); hp.add(kn); P[L + 'Kn'] = kn;
    const sn = mesh(shin, M.camo); sn.position.y = -0.22; kn.add(sn);
    const boot = mesh(new THREE.BoxGeometry(0.11, 0.1, 0.26), M.glove); boot.position.set(0, -0.46, 0.05); kn.add(boot);
  }
  // brazos en posición de apuntar
  const arms = grp(0, 0.55, 0); hips.add(arms); P.arms = arms;
  for (const s of [-1, 1]) {
    const up = mesh(new THREE.CapsuleGeometry(0.055, 0.26, 3, 8), M.camo);
    up.position.set(s * 0.25, -0.08, 0.12); up.rotation.set(-1.2, 0, s * 0.35); arms.add(up);
    const fo = mesh(new THREE.CapsuleGeometry(0.048, 0.26, 3, 8), M.camo);
    fo.position.set(s * 0.12, -0.12, 0.36); fo.rotation.set(-1.45, 0, s * -0.9); arms.add(fo);
    const gl = mesh(new THREE.SphereGeometry(0.05, 8, 6), M.glove); gl.position.set(s * 0.03, -0.1, 0.48); arms.add(gl);
  }
  const gunMount = grp(0.02, -0.08, 0.5); arms.add(gunMount); P.gunMount = gunMount;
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
export function makeHands() { // antebrazos enguantados para la vista en primera persona
  const M = MATS, g = new THREE.Group();
  const sleeve = new THREE.CapsuleGeometry(0.045, 0.3, 3, 8);
  const r = mesh(sleeve, M.camo, false); r.position.set(0.05, -0.12, 0.22); r.rotation.x = -1.3; g.add(r);
  const rg = mesh(new THREE.SphereGeometry(0.042, 10, 8), M.glove, false); rg.position.set(0.0, -0.07, 0.08); rg.scale.set(1, 1.2, 1.3); g.add(rg);
  const l = mesh(sleeve, M.camo, false); l.position.set(-0.1, -0.12, 0.05); l.rotation.set(-1.2, 0.5, 0); g.add(l);
  const lg = mesh(new THREE.SphereGeometry(0.04, 10, 8), M.glove, false); lg.position.set(-0.02, -0.05, -0.06); lg.scale.set(1, 1.1, 1.4); g.add(lg);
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
