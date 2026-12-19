// Construcción de los tres escenarios y su guion (objetivos, sustos y radio).
import * as THREE from 'three';
import { getTex, bloodTex, writingTex, glowTex, sigilTex } from './textures.js';
import * as M from './models.js';
import { buildCamino } from './camino.js';

function mulberry(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function rep(tex, rx, ry = rx) { const t = tex.clone(); t.repeat.set(rx, ry); t.needsUpdate = true; return t; }
function pbr(name, q, rx, ry, o = {}) {
  const t = getTex(name, q);
  return new THREE.MeshStandardMaterial({ map: rep(t.map, rx, ry), normalMap: rep(t.normalMap, rx, ry), roughnessMap: rep(t.roughnessMap, rx, ry), ...o });
}
function shadowed(m, cast = true) { m.castShadow = cast; m.receiveShadow = true; return m; }

let _blood, _glow;
function decalBlood(scene, x, z, s, y = 0.012) {
  _blood = _blood || bloodTex();
  const m = new THREE.Mesh(new THREE.PlaneGeometry(s, s), new THREE.MeshStandardMaterial({ map: _blood, transparent: true, roughness: 0.15, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }));
  m.rotation.x = -Math.PI / 2; m.rotation.z = Math.random() * 6; m.position.set(x, y, z); m.receiveShadow = true;
  scene.add(m); return m;
}
function glowSprite(color, size) {
  _glow = _glow || glowTex();
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: _glow, color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  s.scale.set(size, size, 1); return s;
}
function writing(scene, text, x, y, z, rotY, w = 2.6) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 4), new THREE.MeshStandardMaterial({ map: writingTex(text), transparent: true, roughness: 0.3, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }));
  m.position.set(x, y, z); m.rotation.y = rotY; scene.add(m); return m;
}

// Caja con rotación en cuartos de vuelta, registrada como colisionador
function localBox(ctx, ox, oz, quarter, lx, lz, w, d, h, y0 = 0, mat = null, parent = null) {
  const c = [[1, 0, 0, 1], [0, 1, -1, 0], [-1, 0, 0, -1], [0, -1, 1, 0]][((quarter % 4) + 4) % 4];
  const wx = ox + c[0] * lx + c[1] * lz, wz = oz + c[2] * lx + c[3] * lz;
  const odd = quarter % 2 !== 0;
  const W = odd ? d : w, D = odd ? w : d;
  ctx.world.box(wx - W / 2, y0, wz - D / 2, wx + W / 2, y0 + h, wz + D / 2);
  if (mat) {
    const m = shadowed(new THREE.Mesh(new THREE.BoxGeometry(W, h, D), mat));
    m.position.set(wx, y0 + h / 2, wz); (parent || ctx.scene).add(m);
    return m;
  }
}
function gableRoof(w, d, h, mat) {
  const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.lineTo(-w / 2, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }); g.translate(0, 0, -d / 2);
  return shadowed(new THREE.Mesh(g, mat));
}

// ============================================================
// MISIÓN 1 — CEMENTERIO
// ============================================================

// Capilla / altar: lugar sagrado donde las criaturas no pueden entrar
function shrine(ctx, fixtures, g, p, H) {
  const { scene, world } = ctx;
  const wd = g.wallDir(p.c, p.r) || { dc: 0, dr: -1, ry: 0 };
  const cell = 3, wx = p.x + wd.dc * (cell / 2 - 0.45), wz = p.z + wd.dr * (cell / 2 - 0.45);
  const grp = new THREE.Group(); grp.position.set(wx, 0, wz); grp.rotation.y = wd.ry; scene.add(grp);
  const altarM = M.mats().wood;
  const altar = shadowed(new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.95, 0.6), altarM)); altar.position.y = 0.475; grp.add(altar);
  const cloth = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.04, 0.66), M.mats().sheet); cloth.position.y = 0.97; grp.add(cloth);
  const hw = Math.abs(wd.dc) ? 0.32 : 0.78, hd = Math.abs(wd.dc) ? 0.78 : 0.32;
  world.box(wx - hw, 0, wz - hd, wx + hw, 1, wz + hd);
  // cruz dorada en la pared con un leve resplandor
  const gold = new THREE.MeshStandardMaterial({ color: 0x8a6a2a, metalness: 0.9, roughness: 0.35, emissive: 0x3a2408, emissiveIntensity: 1 });
  const v = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.8, 0.04), gold); v.position.set(0, 1.75, -0.28); grp.add(v);
  const h = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.07, 0.04), gold); h.position.set(0, 1.95, -0.28); grp.add(h);
  // virgen: figura de bulto con manto azul
  const robe = new THREE.MeshStandardMaterial({ color: 0x2a4a6a, roughness: 0.6 });
  const fig = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.12, 0], [0.1, 0.25], [0.07, 0.42], [0.05, 0.47], [0, 0.5]].map(([x, y]) => new THREE.Vector2(x, y)), 14), robe);
  fig.position.set(0.5, 0.99, 0); grp.add(fig);
  const hd2 = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 8), M.mats().candle); hd2.position.set(0.5, 1.52, 0.01); grp.add(hd2);
  // veladoras
  let flame = null;
  for (let i = 0; i < 7; i++) { const c = M.makeCandle(0.08 + (i % 3) * 0.05); c.position.set(-0.6 + i * 0.13, 0.99, 0.12 + (i % 2) * 0.1); grp.add(c); flame = flame || c.userData.flame; }
  for (let i = 0; i < 2; i++) { const k = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.35, 0.3), altarM); k.position.set(0, 0.17, 1.2 + i * 0.7); grp.add(k); }
  const fp = new THREE.Vector3(-0.2, 1.3, 0.4).applyAxisAngle(new THREE.Vector3(0, 1, 0), wd.ry).add(grp.position);
  fixtures.push({ pos: fp, color: 0xffa050, intensity: 7, distance: 10, flicker: 'candle', glow: flame });
  writing(scene, 'SANTUARIO', p.x + wd.dc * (cell / 2 - 0.02), 2.35, p.z + wd.dr * (cell / 2 - 0.02), wd.ry, 1.8);
  return { x: p.x, z: p.z, r: 3.3, name: 'Capilla' };
}

function buildCemetery(ctx) {
  const { scene, world, q } = ctx;
  const rng = mulberry(1337);
  const stone = pbr('stone', q, 1, 1, { color: 0xb8b8b0 });
  const stoneBig = pbr('stone', q, 3, 2, { color: 0xa8a8a0 });

  const ground = shadowed(new THREE.Mesh(new THREE.PlaneGeometry(170, 170), pbr('ground', q, 34, 34, { normalScale: new THREE.Vector2(1.6, 1.6) })), false);
  ground.rotation.x = -Math.PI / 2; scene.add(ground);
  const path = shadowed(new THREE.Mesh(new THREE.PlaneGeometry(3.4, 100), pbr('dirt', q, 2, 50)), false);
  path.rotation.x = -Math.PI / 2; path.position.set(0, 0.01, 5); scene.add(path);

  // Reja perimetral de hierro
  const L = 58;
  world.box(-L - 1, 0, -L - 1, L + 1, 4, -L); world.box(-L - 1, 0, L, L + 1, 4, L + 1);
  world.box(-L - 1, 0, -L, -L, 4, L); world.box(L, 0, -L, L + 1, 4, L);
  const barG = new THREE.CylinderGeometry(0.025, 0.025, 2.4, 5);
  const bars = new THREE.InstancedMesh(barG, M.mats().metal, Math.ceil(L * 2 / 0.25) * 4);
  const dm = new THREE.Object3D(); let bi = 0;
  for (let i = -L; i <= L; i += 0.25) {
    for (const [x, z] of [[i, -L], [i, L], [-L, i], [L, i]]) {
      if (bi >= bars.count) break;
      dm.position.set(x, 1.2, z); dm.rotation.set((rng() - 0.5) * 0.06, 0, (rng() - 0.5) * 0.06); dm.updateMatrix(); bars.setMatrixAt(bi++, dm.matrix);
    }
  }
  bars.count = bi; bars.castShadow = true; scene.add(bars);
  for (const [w, d, x, z] of [[L * 2, 0.06, 0, -L], [L * 2, 0.06, 0, L], [0.06, L * 2, -L, 0], [0.06, L * 2, L, 0]]) {
    for (const y of [0.4, 2.2]) { const r = new THREE.Mesh(new THREE.BoxGeometry(w, 0.06, d), M.mats().metal); r.position.set(x, y, z); scene.add(r); }
  }

  // Capilla de extracción
  const CH = { x: 0, z: -46 };
  const chW = 10, chD = 14, chH = 5;
  const chGroup = new THREE.Group(); scene.add(chGroup);
  localBox(ctx, CH.x, CH.z, 0, 0, -chD / 2, chW, 0.5, chH, 0, stoneBig);
  localBox(ctx, CH.x, CH.z, 0, -chW / 2, 0, 0.5, chD, chH, 0, stoneBig);
  localBox(ctx, CH.x, CH.z, 0, chW / 2, 0, 0.5, chD, chH, 0, stoneBig);
  localBox(ctx, CH.x, CH.z, 0, -3.1, chD / 2, 3.8, 0.5, chH, 0, stoneBig);
  localBox(ctx, CH.x, CH.z, 0, 3.1, chD / 2, 3.8, 0.5, chH, 0, stoneBig);
  const lintel = shadowed(new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.6, 0.5), stoneBig)); lintel.position.set(CH.x, chH - 0.8, CH.z + chD / 2); scene.add(lintel);
  const roof = gableRoof(chW + 1, chD + 1, 3.2, pbr('stone', q, 4, 4, { color: 0x58584f })); roof.position.set(CH.x, chH, CH.z); scene.add(roof);
  const tower = shadowed(new THREE.Mesh(new THREE.BoxGeometry(2.4, 4, 2.4), stoneBig)); tower.position.set(CH.x, chH + 3.5, CH.z + chD / 2 - 1.5); scene.add(tower);
  const crossM = shadowed(new THREE.Mesh(M.tombGeos().cross, stone)); crossM.position.set(CH.x, chH + 5.5, CH.z + chD / 2 - 1.5); crossM.scale.setScalar(1.3); crossM.rotation.z = 0.25; scene.add(crossM);
  const floorC = new THREE.Mesh(new THREE.PlaneGeometry(chW, chD), pbr('flagstone', q, 2, 3)); floorC.rotation.x = -Math.PI / 2; floorC.position.set(CH.x, 0.02, CH.z); floorC.receiveShadow = true; scene.add(floorC);
  localBox(ctx, CH.x, CH.z, 0, 0, -chD / 2 + 1.5, 3, 1.2, 1.1, 0, stoneBig);
  for (let r = 0; r < 4; r++) for (const s of [-1, 1]) localBox(ctx, CH.x, CH.z, 0, s * 2.6, -2 + r * 2.2, 3, 0.5, 0.8, 0, M.mats().wood);
  const fixtures = [];
  for (const s of [-1, 1]) {
    const c = M.makeCandle(0.4); c.position.set(CH.x + s * 1.2, 1.1, CH.z - chD / 2 + 1.5); scene.add(c);
    fixtures.push({ pos: new THREE.Vector3(CH.x + s * 1.2, 1.7, CH.z - chD / 2 + 1.6), color: 0xff9a40, intensity: 6, distance: 14, flicker: 'candle', glow: c.userData.flame });
  }

  // Mausoleos
  const mausoleums = [[-30, -12, 0], [32, 14, 2], [-26, 30, 0], [28, -26, 2], [-44, -36, 0]];
  const ERM = { x: 30, z: 42 };
  const keep = (x, z, r) => mausoleums.every(([mx, mz]) => Math.hypot(x - mx, z - mz) > r) && Math.hypot(x - CH.x, z - CH.z) > 14 && Math.hypot(x - ERM.x, z - ERM.z) > 7;
  { // ermita: capillita abierta con veladoras
    const w = 4.4, d = 5, h = 3.4, x = ERM.x, z = ERM.z;
    localBox(ctx, x, z, 0, 0, -d / 2, w, 0.4, h, 0, stoneBig);
    localBox(ctx, x, z, 0, -w / 2, 0, 0.4, d, h, 0, stoneBig);
    localBox(ctx, x, z, 0, w / 2, 0, 0.4, d, h, 0, stoneBig);
    const rf = gableRoof(w + 0.8, d + 0.8, 1.6, pbr('stone', q, 3, 3, { color: 0x4f5a58 })); rf.position.set(x, h, z); scene.add(rf);
    const cr = shadowed(new THREE.Mesh(M.tombGeos().cross, stone)); cr.position.set(x, h + 1.5, z + d / 2); scene.add(cr);
    localBox(ctx, x, z, 0, 0, -d / 2 + 0.7, 1.6, 0.6, 1.0, 0, M.mats().wood);
    const robe = new THREE.MeshStandardMaterial({ color: 0x2a4a6a, roughness: 0.6 });
    const fig = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.16, 0], [0.13, 0.35], [0.09, 0.6], [0.06, 0.66], [0, 0.7]].map(([a, b]) => new THREE.Vector2(a, b)), 14), robe); fig.position.set(x, 1.0, z - d / 2 + 0.6); scene.add(fig);
    let fl = null;
    for (let i = 0; i < 9; i++) { const c = M.makeCandle(0.08 + (i % 3) * 0.06); c.position.set(x - 0.7 + i * 0.17, 1.0, z - d / 2 + 0.95 + (i % 2) * 0.12); scene.add(c); fl = fl || c.userData.flame; }
    const floorE = new THREE.Mesh(new THREE.PlaneGeometry(w, d), pbr('flagstone', q, 1, 1)); floorE.rotation.x = -Math.PI / 2; floorE.position.set(x, 0.02, z); floorE.receiveShadow = true; scene.add(floorE);
    fixtures.push({ pos: new THREE.Vector3(x, 1.5, z - d / 2 + 1.3), color: 0xffa050, intensity: 7, distance: 12, flicker: 'candle', glow: fl });
  }
  for (const [x, z, qd] of mausoleums) {
    const w = 5, d = 6, h = 3.6;
    localBox(ctx, x, z, qd, 0, -d / 2, w, 0.4, h, 0, stoneBig);
    localBox(ctx, x, z, qd, -w / 2, 0, 0.4, d, h, 0, stoneBig);
    localBox(ctx, x, z, qd, w / 2, 0, 0.4, d, h, 0, stoneBig);
    localBox(ctx, x, z, qd, -1.65, d / 2, 1.7, 0.4, h, 0, stoneBig);
    localBox(ctx, x, z, qd, 1.65, d / 2, 1.7, 0.4, h, 0, stoneBig);
    const top = shadowed(new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.0, 0.4), stoneBig)); top.position.set(x, h - 0.5, z + (qd ? -d / 2 : d / 2)); scene.add(top);
    const rf = gableRoof(w + 0.8, d + 0.8, 1.4, stoneBig); rf.position.set(x, h, z); scene.add(rf);
    const cap = shadowed(new THREE.Mesh(new THREE.BoxGeometry(w + 0.6, 0.25, d + 0.6), stoneBig)); cap.position.set(x, h, z); scene.add(cap);
    for (const s of [-1, 1]) {
      const col = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, h, 12), stone)); col.position.set(x + s * 1.1, h / 2, z + (qd ? -1 : 1) * (d / 2 + 0.5)); scene.add(col);
      world.box(col.position.x - 0.22, 0, col.position.z - 0.22, col.position.x + 0.22, h, col.position.z + 0.22);
    }
    const co = M.makeCoffin(stone); co.position.set(x, 0, z); scene.add(co);
    world.box(x - 0.5, 0, z - 1.1, x + 0.5, 0.9, z + 1.1);
  }

  // Tumbas en hileras irregulares
  const tg = M.tombGeos();
  const lists = { slab: [], cross: [], obel: [], flat: [] };
  const graves = [];
  for (let x = -52; x <= 52; x += 3.6) {
    if (Math.abs(x) < 4) continue;
    for (let z = -36; z <= 52; z += 4.4) {
      const px = x + (rng() - 0.5) * 1.2, pz = z + (rng() - 0.5) * 1.4;
      if (!keep(px, pz, 6) || rng() < 0.12) continue;
      const r = rng();
      const type = r < 0.5 ? 'slab' : r < 0.72 ? 'cross' : r < 0.86 ? 'flat' : 'obel';
      const ry = (rng() - 0.5) * 0.35 + (rng() < 0.04 ? Math.PI : 0);
      lists[type].push({ x: px, z: pz, ry, tx: (rng() - 0.5) * 0.25, tz: (rng() - 0.5) * 0.18, s: 0.85 + rng() * 0.35 });
      graves.push({ x: px, z: pz + 1.2 });
      const hw = type === 'flat' ? 0.55 : type === 'obel' ? 0.35 : 0.42, hd = type === 'flat' ? 1.1 : 0.25;
      const ho = type === 'flat' ? -1.0 : 0;
      world.box(px - hw, 0, pz - hd + (type === 'flat' ? 0 : 0) + (type === 'flat' ? 0 : 0), px + hw, type === 'obel' ? 2.4 : type === 'cross' ? 1.5 : 1.0, pz + hd);
      void ho;
    }
  }
  const dm2 = new THREE.Object3D();
  for (const k of Object.keys(lists)) {
    const arr = lists[k]; if (!arr.length) continue;
    const im = new THREE.InstancedMesh(tg[k], stone, arr.length);
    arr.forEach((t, i) => { dm2.position.set(t.x, -0.03, t.z); dm2.rotation.set(t.tx, t.ry, t.tz); dm2.scale.setScalar(t.s); dm2.updateMatrix(); im.setMatrixAt(i, dm2.matrix); });
    im.castShadow = true; im.receiveShadow = true; scene.add(im);
  }

  // Árboles muertos
  for (let i = 0; i < 22; i++) {
    const x = (rng() - 0.5) * 108, z = (rng() - 0.5) * 100;
    if (Math.abs(x) < 4 || !keep(x, z, 7)) continue;
    const t = M.makeTree(rng); t.position.set(x, 0, z); t.rotation.y = rng() * 6; t.scale.setScalar(1.1 + rng() * 0.7); scene.add(t);
    world.box(x - 0.35, 0, z - 0.35, x + 0.35, 6, z + 0.35);
  }

  // Fosas abiertas, montículos y cuerpos
  const dirtMat = pbr('dirt', q, 2, 2);
  const holeMat = new THREE.MeshBasicMaterial({ color: 0x020202 });
  const openGraves = [[-18, 8], [14, 26], [-40, 0], [22, -12], [-8, 40], [44, 34], [-14, -30]];
  openGraves.forEach(([x, z]) => {
    const h = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 2.1), holeMat); h.rotation.x = -Math.PI / 2; h.position.set(x, 0.015, z); scene.add(h);
    const mound = shadowed(new THREE.Mesh(new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), dirtMat)); mound.scale.set(0.8, 0.5, 1.3); mound.position.set(x + 1.3, 0, z); scene.add(mound);
    world.box(x + 0.6, 0, z - 1.2, x + 2.0, 0.5, z + 1.2);
  });
  [[6, 30], [-22, -4], [36, 4], [-34, 44]].forEach(([x, z]) => { const b = M.makeBody(); b.position.set(x, 0, z); b.rotation.y = rng() * 6; scene.add(b); decalBlood(scene, x + 0.4, z, 2.2); });

  // Placas de identificación junto a soldados caídos con bengalas rojas
  const tagPos = [[-38, 22], [40, -6], [-12, -24]];
  const items = tagPos.map(([x, z], i) => {
    const s = M.makeDeadSoldier(); s.position.set(x, 0, z); s.rotation.y = i * 2.1; scene.add(s);
    decalBlood(scene, x, z, 3.2);
    const tag = M.makeTag(); tag.position.set(x + 0.8, 0.35, z + 0.5);
    const flare = glowSprite(0xff2a1a, 1.4); flare.position.set(x - 0.9, 0.12, z + 0.4); scene.add(flare);
    fixtures.push({ pos: new THREE.Vector3(x - 0.9, 0.3, z + 0.4), color: 0xff2a10, intensity: 5, distance: 12, flicker: 'flare', glow: flare });
    return { id: 'tag', mesh: tag, pos: tag.position.clone(), label: 'Recoger placas de identificación', hold: 0 };
  });

  // Velas de tumba (luces cálidas tenues)
  [[-6, 18], [9, -8], [-28, -20], [26, 34], [-46, 12]].forEach(([x, z]) => {
    const c = M.makeCandle(0.18); c.position.set(x, 0, z); scene.add(c);
    const g = glowSprite(0xffa050, 0.5); g.position.set(x, 0.25, z); scene.add(g);
    fixtures.push({ pos: new THREE.Vector3(x, 0.45, z), color: 0xff9030, intensity: 2.5, distance: 7, flicker: 'candle', glow: g });
  });

  const spawnPoints = [];
  for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; spawnPoints.push({ x: Math.cos(a) * 50, z: Math.sin(a) * 45 }); }
  const enemies = [[-20, 14, 'cadejo'], [18, 6, 'llorona'], [-34, 30, 'sombreron'], [38, -14, 'cadejo'], [-10, -16, 'siguanaba'], [24, 30, 'chupacabras'], [-44, -10, 'chupacabras'], [12, -30, 'cadejo'], [42, 20, 'llorona'], [-40, 44, 'sombreron']].map(([x, z, type]) => ({ x, z, type }));

  return {
    surface: 'mud', ambient: 'rain', reverb: 0.25, rain: true, lightning: true, moon: true,
    fog: { color: 0x0b1e24, density: 0.045 }, exposure: 1.1, hemi: 0.14, ceiling: null,
    bounds: { minX: -L, maxX: L, minZ: -L, maxZ: L },
    spawn: { x: 0, z: 52, yaw: 0 },
    sanctuaries: [{ x: CH.x, z: CH.z, r: 6.6, name: 'Capilla de San Judas' }, { x: ERM.x, z: ERM.z, r: 3.4, name: 'Ermita de la Virgen' }],
    fixtures, items, enemies, spawnPoints, graves,
    triggers: [
      { x: 0, z: 36, r: 5, kind: 'whisper' },
      { x: -20, z: 20, r: 7, kind: 'specterHall' },
      { x: 30, z: 0, r: 7, kind: 'footsteps' },
      { x: -10, z: -8, r: 6, kind: 'riseGraves' },
      { x: 0, z: -30, r: 6, kind: 'faceFlash' },
    ],
    intro: [
      ['MANDO', 'Sargento, aquí Mando. El escuadrón Bravo dejó de transmitir hace dos horas en el camposanto de San Judas.'],
      ['MANDO', 'Recupere sus placas de identificación. Busque las bengalas rojas.'],
      ['MANDO', 'Los vecinos hablan de un perro negro de ojos rojos que arrastra cadenas... el Cadejo. Y de una mujer de blanco que llora entre las tumbas.'],
      ['MANDO', 'Dicen que un hombrecito de sombrero enorme toca guitarra entre las tumbas. Y que una mujer de pelo largo llama a los hombres... no le vea la cara.'],
      ['MANDO', 'Solo lleva un machete y su celular. Si oye cadenas, llanto o una guitarra... corra a la capilla o a la ermita. Ahí no entran.'],
    ],
    stages: [
      {
        type: 'collect', item: 'tag', need: 3, text: (n) => `Recupera las placas del Escuadrón Bravo (${n}/3)`,
        onItem(api, n) {
          if (n === 1) { api.radio([['MANDO', 'Placa de Ramírez confirmada. Que descanse en paz.']]); api.scare('whisper'); }
          if (n === 2) { api.radio([['MANDO', '¡Movimiento en las tumbas! ¡Sargento, salga de ahí!']]); api.scare('riseGraves', { count: 5, force: true }); }
          if (n === 3) api.radio([['MANDO', 'Las tres placas. Diríjase a la capilla, el helicóptero va en camino.']]);
        },
      },
      { type: 'reach', pos: { x: CH.x, z: CH.z + 3 }, r: 5, text: () => 'Llega a la capilla para la extracción', onStart(api) { api.spawnWave(4); } },
      {
        type: 'survive', time: 60, spawnEvery: 2.8, maxAlive: 12, types: ['cadejo', 'cadejo', 'chupacabras', 'llorona', 'sombreron', 'siguanaba'],
        text: (t) => `Resiste hasta que llegue el helicóptero: ${t}s`,
        onStart(api) { api.radio([['PILOTO', 'Eco-Uno a tierra: sesenta segundos. ¡Aguanten!'], ['MANDO', 'Están saliendo de la tierra, sargento. Todos ellos.']]); api.scare('scream'); },
      },
    ],
    outro: 'El helicóptero se eleva sobre San Judas. Bajo la lluvia, cientos de figuras pálidas miran hacia arriba... y sonríen.',
  };
}

// ============================================================
// Constructor de niveles en cuadrícula (hospital y catacumbas)
// ============================================================
function buildGrid(ctx, map, cell, wallH, wallMat, floorMat, ceilMat) {
  const { scene, world } = ctx;
  const rows = map.length, cols = map[0].length;
  const ox = -cols * cell / 2, oz = -rows * cell / 2;
  const center = (c, r) => ({ x: ox + (c + 0.5) * cell, z: oz + (r + 0.5) * cell });
  const isWall = (c, r) => r < 0 || c < 0 || r >= rows || c >= cols || map[r][c] === '#';
  const geos = [];
  const markers = {};
  for (let r = 0; r < rows; r++) {
    let runStart = -1;
    for (let c = 0; c <= cols; c++) {
      const w = c < cols && map[r][c] === '#';
      if (w && runStart < 0) runStart = c;
      if (!w && runStart >= 0) { // fusiona tramos horizontales en un único colisionador
        const a = center(runStart, r), b = center(c - 1, r);
        world.box(a.x - cell / 2, 0, a.z - cell / 2, b.x + cell / 2, wallH, b.z + cell / 2);
        runStart = -1;
      }
      if (c < cols) {
        const ch = map[r][c];
        const p = center(c, r);
        if (ch === '#') {
          // solo genera la pared si toca algún espacio transitable
          if (!isWall(c + 1, r) || !isWall(c - 1, r) || !isWall(c, r + 1) || !isWall(c, r - 1)) geos.push(new THREE.BoxGeometry(cell, wallH, cell).translate(p.x, wallH / 2, p.z));
        } else (markers[ch] = markers[ch] || []).push({ x: p.x, z: p.z, c, r });
      }
    }
  }
  const { mergeGeometries } = ctx.utils;
  const walls = shadowed(new THREE.Mesh(mergeGeometries(geos), wallMat)); scene.add(walls);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(cols * cell, rows * cell), floorMat); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(cols * cell, rows * cell), ceilMat); ceil.rotation.x = Math.PI / 2; ceil.position.y = wallH; ceil.receiveShadow = true; scene.add(ceil);
  // dirección hacia la pared más cercana (para escritos en muros)
  const wallDir = (c, r) => { for (const [dc, dr, ry] of [[0, -1, 0], [0, 1, Math.PI], [-1, 0, Math.PI / 2], [1, 0, -Math.PI / 2]]) if (isWall(c + dc, r + dr)) return { dc, dr, ry }; return null; };
  return { markers, center, isWall, wallDir, rows, cols, bounds: { minX: ox, maxX: -ox, minZ: oz, maxZ: -oz } };
}

// ============================================================
// MISIÓN 2 — HOSPITAL
// ============================================================
const HOSPITAL = [
  '########################',
  '#S....#.....b...#..A..G#',
  '#.P...D..B...B..#.L....#',
  '#..L..#....L....D......#',
  '#.....#..B...B..#..M...#',
  '##D####....Z....###D####',
  '#.....###D#######.....K#',
  '#.L..X.....L.......L...#',
  '#....M##D######D###....#',
  '###D###..U...H.#.#####D#',
  '#..M..#...L..G.#.#..Z..#',
  '#..G..D........D.D..L..#',
  '#.....#..B..B..#.#..W..#',
  '#..L..####D#####.#.....#',
  '##D##.....X......#X##D##',
  '#H...Z..L.....A...Z....#',
  '#.PK.............#..L.E#',
  '########################',
];
function buildHospital(ctx) {
  const { scene, q } = ctx;
  const cell = 3, H = 3.2;
  const g = buildGrid(ctx, HOSPITAL, cell, H,
    pbr('wall', q, 1, 1), pbr('tile', q, HOSPITAL[0].length / 2, HOSPITAL.length / 2), pbr('ceiling', q, HOSPITAL[0].length, HOSPITAL.length));
  const mk = (k) => g.markers[k] || [];
  const rng = mulberry(99);
  const fixtures = [];
  const panelGeo = new THREE.BoxGeometry(1.3, 0.06, 0.35);
  mk('L').forEach((p, i) => {
    const mat = new THREE.MeshStandardMaterial({ color: 0x222222, emissive: 0xd8f0ff, emissiveIntensity: 2 });
    const m = new THREE.Mesh(panelGeo, mat); m.position.set(p.x, H - 0.03, p.z); scene.add(m);
    fixtures.push({ pos: new THREE.Vector3(p.x, H - 0.35, p.z), color: 0xcfe6ff, intensity: 14, distance: 13, flicker: i % 3 === 1 ? 'broken' : 'fluor', glow: m, power: false });
  });
  mk('B').forEach((p) => { const b = M.makeBed(); b.position.set(p.x, 0, p.z); b.rotation.y = rng() < 0.5 ? 0 : Math.PI; scene.add(b); ctx.world.box(p.x - 0.5, 0, p.z - 1.0, p.x + 0.5, 0.9, p.z + 1.0); if (rng() < 0.5) { const bd = M.makeBody(); bd.rotation.y = Math.PI / 2; bd.position.set(p.x, 0.62, p.z); scene.add(bd); } });
  mk('U').forEach((p) => { const b = M.makeBed(); b.scale.set(0.7, 1, 1); b.position.set(p.x, 0, p.z); b.rotation.y = 0.4; scene.add(b); ctx.world.box(p.x - 0.6, 0, p.z - 0.9, p.x + 0.6, 0.9, p.z + 0.9); const bd = M.makeBody(); bd.rotation.y = Math.PI / 2 + 0.4; bd.position.set(p.x, 0.62, p.z); scene.add(bd); decalBlood(scene, p.x + 0.5, p.z + 0.6, 2.5); });
  mk('W').forEach((p) => { const w = M.makeWheelchair(); w.position.set(p.x, 0, p.z); w.rotation.y = 2.4; scene.add(w); ctx.world.box(p.x - 0.35, 0, p.z - 0.35, p.x + 0.35, 1, p.z + 0.35); });
  mk('b').forEach((p) => decalBlood(scene, p.x, p.z, 3));
  const curtains = [];
  // utilería distribuida: cortinas, sueros, gabinetes y sangre
  ['.', 'Z'].forEach((k) => mk(k).forEach((p) => {
    const r = rng();
    if (r < 0.05) { const c = M.makeCurtain(); c.position.x = p.x; c.position.z = p.z; c.rotation.y = rng() * 3; scene.add(c); curtains.push(c); }
    else if (r < 0.09) { const iv = M.makeIV(); iv.position.set(p.x + 0.8, 0, p.z - 0.6); scene.add(iv); }
    else if (r < 0.15) decalBlood(scene, p.x + (rng() - 0.5), p.z + (rng() - 0.5), 1.5 + rng() * 2);
    else if (r < 0.18) { const wd = g.wallDir(p.c, p.r); if (wd) { const cb = M.makeCabinet(); cb.position.set(p.x + wd.dc * (cell / 2 - 0.3), 0, p.z + wd.dr * (cell / 2 - 0.3)); cb.rotation.y = wd.ry; scene.add(cb); ctx.world.box(cb.position.x - 0.45, 0, cb.position.z - 0.45, cb.position.x + 0.45, 1.9, cb.position.z + 0.45); } }
  }));
  const msgs = ['NO ESTÁS SOLO', 'ELLOS OYEN TUS PASOS', 'APAGA LA LUZ', 'PABELLÓN 13'];
  mk('M').forEach((p, i) => { const wd = g.wallDir(p.c, p.r); if (wd) writing(scene, msgs[i % msgs.length], p.x + wd.dc * (cell / 2 - 0.02), 1.7, p.z + wd.dr * (cell / 2 - 0.02), wd.ry); });

  const items = mk('G').map((p) => {
    const gen = M.makeGenerator(); gen.position.set(p.x, 0, p.z); scene.add(gen); ctx.world.box(p.x - 0.6, 0, p.z - 0.4, p.x + 0.6, 1.1, p.z + 0.4);
    return { id: 'gen', mesh: null, obj: gen, pos: new THREE.Vector3(p.x, 0.8, p.z + 0.6), label: 'Mantén [E] para activar el generador', hold: 4, static: true };
  });
  const exit = mk('E')[0];
  const lift = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.6, 0.1), M.mats().metal); lift.position.set(exit.x, 1.3, exit.z + cell / 2 - 0.06); scene.add(lift);

  const pickups = [...mk('H').map((p) => ({ type: 'health', ...p })), ...mk('A').map((p) => ({ type: 'battery', ...p })), ...mk('K').map((p) => ({ type: 'battery', ...p }))];
  const kinds = ['lightsOut', 'specterRush', 'ambush', 'slam'];
  const triggers = mk('X').map((p, i) => ({ x: p.x, z: p.z, r: 2.5, kind: kinds[i % kinds.length] }));
  const s = mk('S')[0];
  return {
    surface: 'tile', ambient: 'hospital', reverb: 0.55, fog: { color: 0x06120f, density: 0.065 }, exposure: 1.1, hemi: 0.06, ceiling: H,
    bounds: g.bounds, spawn: { x: s.x, z: s.z, yaw: Math.PI }, fixtures, items, pickups, triggers, curtains,
    sanctuaries: mk('P').map((p) => shrine(ctx, fixtures, g, p, H)),
    enemies: mk('Z').map((p, i) => ({ x: p.x, z: p.z, type: ['llorona', 'cadejo', 'chupacabras', 'siguanaba', 'sombreron', 'llorona', 'cadejo'][i % 7] })),
    spawnPoints: [...mk('Z'), ...mk('.').filter((_, i) => i % 9 === 0)].map((p) => ({ x: p.x, z: p.z })),
    intro: [
      ['MANDO', 'El rastro nos lleva al Hospital Santa Lucía. La plaga empezó en el Pabellón 13.'],
      ['MANDO', 'No hay electricidad. Active los tres generadores de emergencia para abrir el ascensor de carga.'],
      ['MANDO', 'Las enfermeras que escaparon juran que una mujer de blanco recorre los pasillos buscando a sus hijos.'],
      ['MANDO', 'Los generadores hacen ruido, sargento. Mucho ruido.'],
    ],
    stages: [
      {
        type: 'collect', item: 'gen', need: 3, text: (n) => `Activa los generadores de emergencia (${n}/3)`,
        onItem(api, n, item) {
          api.power(n / 3);
          if (item.obj) item.obj.userData.lamp.material = M.mats().green;
          api.spawnWave(2 + n);
          if (n === 1) api.radio([['MANDO', 'Uno en línea. Algo ha respondido al ruido...']]);
          if (n === 2) { api.radio([['MANDO', 'Dos de tres. ¡Las luces del pabellón vuelven!']]); api.scare('lightsOut'); }
          if (n === 3) api.radio([['MANDO', 'Energía restablecida. Vaya al ascensor de carga, ¡ya!']]);
        },
      },
      { type: 'reach', pos: { x: exit.x, z: exit.z }, r: 2.5, text: () => 'Llega al ascensor de carga', onStart(api) { api.scare('wail'); } },
      {
        type: 'survive', time: 40, spawnEvery: 2.5, maxAlive: 10, types: ['llorona', 'cadejo', 'chupacabras', 'siguanaba', 'sombreron'],
        text: (t) => `Defiende la posición hasta que baje el ascensor: ${t}s`,
        onStart(api) { api.radio([['MANDO', 'El ascensor está en el sótano. Cuarenta segundos.']]); api.scare('lightsOut'); },
      },
    ],
    outro: 'Las puertas del ascensor se cierran. En el reflejo del metal, por un instante, hay alguien detrás de ti.',
  };
}

// ============================================================
// MISIÓN 3 — CATACUMBAS (OSARIO)
// ============================================================
const OSSUARY = [
  '##########################',
  '#S..c#.......k......#...F#',
  '#....D...c......c...D.Pc.#',
  '#..k.#..####.####...#....#',
  '###.##..#..k...#....###.##',
  '#......X#.......#.X......#',
  '#.c.....D...R...D.....c..#',
  '#...k...#.......#...k....#',
  '###.##..#..c.c..#...##.###',
  '#....#..####D####...#....#',
  '#.FP.D......X.......D..c.#',
  '#..c.#..k........k..#....#',
  '######.####.##.####.######',
  '#.......c.......c....F..E#',
  '##########################',
];
function buildOssuary(ctx) {
  const { scene, q } = ctx;
  const cell = 3, H = 2.8;
  const g = buildGrid(ctx, OSSUARY, cell, H, pbr('brick', q, 1, 1), pbr('flagstone', q, OSSUARY[0].length / 2, OSSUARY.length / 2), pbr('brick', q, OSSUARY[0].length / 2, OSSUARY.length / 2, { color: 0x666666 }));
  const mk = (k) => g.markers[k] || [];
  const rng = mulberry(4242);
  const stone = pbr('stone', q, 1, 1, { color: 0x8a8578 });
  const fixtures = [];
  mk('c').forEach((p) => {
    const n = 3 + Math.floor(rng() * 3);
    let fl = null;
    for (let i = 0; i < n; i++) { const c = M.makeCandle(0.12 + rng() * 0.25); c.position.set(p.x + (rng() - 0.5) * 0.6, 0, p.z + (rng() - 0.5) * 0.6); scene.add(c); fl = fl || c.userData.flame; }
    const gl = glowSprite(0xff9040, 0.9); gl.position.set(p.x, 0.4, p.z); scene.add(gl);
    fixtures.push({ pos: new THREE.Vector3(p.x, 0.7, p.z), color: 0xff8a30, intensity: 5, distance: 11, flicker: 'candle', glow: gl });
  });
  // pilas de cráneos (instanciadas) a lo largo de los muros
  const skG = M.skullGeo();
  const skulls = [];
  for (const k of ['k', '.', 'c']) mk(k).forEach((p) => {
    const wd = g.wallDir(p.c, p.r);
    const n = k === 'k' ? 40 : wd && rng() < 0.35 ? 12 : 0;
    for (let i = 0; i < n; i++) {
      let x = p.x + (rng() - 0.5) * 2.4, z = p.z + (rng() - 0.5) * 2.4;
      if (wd && k !== 'k') { x = p.x + wd.dc * 1.3 + (wd.dc ? 0 : (rng() - 0.5) * 2.6); z = p.z + wd.dr * 1.3 + (wd.dr ? 0 : (rng() - 0.5) * 2.6); }
      skulls.push([x, k === 'k' ? rng() * 0.5 * (1 - i / n) * 2 : rng() * 0.6, z, rng() * 6]);
    }
  });
  const im = new THREE.InstancedMesh(skG, M.mats().bone, skulls.length);
  const eyes = new THREE.InstancedMesh(new THREE.SphereGeometry(0.03, 6, 4), M.mats().black, skulls.length * 2);
  const d = new THREE.Object3D(), e = new THREE.Object3D();
  skulls.forEach(([x, y, z, ry], i) => {
    d.position.set(x, y + 0.09, z); d.rotation.set((rng() - 0.5) * 0.5, ry, (rng() - 0.5) * 0.5); d.updateMatrix(); im.setMatrixAt(i, d.matrix);
    for (const s of [-1, 1]) { e.position.set(s * 0.035, 0.01, 0.085); e.updateMatrix(); const mtx = d.matrix.clone().multiply(e.matrix); eyes.setMatrixAt(i * 2 + (s > 0 ? 1 : 0), mtx); }
  });
  im.castShadow = true; im.receiveShadow = true; scene.add(im); scene.add(eyes);
  // sarcófagos en algunas celdas
  mk('.').forEach((p) => { if (rng() < 0.06) { const co = M.makeCoffin(stone); co.position.set(p.x, 0, p.z); co.rotation.y = rng() < 0.5 ? 0 : Math.PI / 2; scene.add(co); const w = co.rotation.y ? 1.1 : 0.5, dd = co.rotation.y ? 0.5 : 1.1; ctx.world.box(p.x - w, 0, p.z - dd, p.x + w, 0.85, p.z + dd); } else if (rng() < 0.05) decalBlood(scene, p.x, p.z, 2); });
  const msgs = ['YA ES TARDE', '¿POR QUÉ VINISTE?', 'ÉL DESPIERTA', 'NO MIRES ATRÁS'];
  let mi = 0;
  mk('.').forEach((p) => { if (rng() < 0.03) { const wd = g.wallDir(p.c, p.r); if (wd) writing(scene, msgs[mi++ % msgs.length], p.x + wd.dc * (cell / 2 - 0.02), 1.5, p.z + wd.dr * (cell / 2 - 0.02), wd.ry); } });
  // altar ritual
  const R = mk('R')[0];
  const altar = new THREE.Group(); altar.position.set(R.x, 0, R.z); scene.add(altar);
  const ab = shadowed(new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.0, 1.2), stone)); ab.position.y = 0.5; altar.add(ab);
  ctx.world.box(R.x - 1.1, 0, R.z - 0.6, R.x + 1.1, 1.0, R.z + 0.6);
  const sig = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 5.5), new THREE.MeshStandardMaterial({ map: sigilTex(), transparent: true, depthWrite: false, emissive: 0x300000, emissiveMap: null, polygonOffset: true, polygonOffsetFactor: -4 }));
  sig.rotation.x = -Math.PI / 2; sig.position.set(R.x, 0.015, R.z); scene.add(sig);
  for (const s of [-1, 1]) { const c = M.makeCandle(0.5); c.position.set(R.x + s * 0.9, 1.0, R.z); scene.add(c); }
  fixtures.push({ pos: new THREE.Vector3(R.x, 1.8, R.z), color: 0xff5020, intensity: 7, distance: 12, flicker: 'candle', glow: null });
  const altarGlow = glowSprite(0xff2010, 0.01); altarGlow.position.set(R.x, 1.4, R.z); scene.add(altarGlow);

  const items = [
    ...mk('F').map((p) => { const r = M.makeRelic(); r.position.set(p.x, 0.9, p.z); const gl = glowSprite(0xff3010, 1.2); gl.position.copy(r.position); scene.add(gl); return { id: 'frag', mesh: r, pos: r.position.clone(), label: 'Tomar fragmento del sello', hold: 0, extra: gl }; }),
    { id: 'altar', mesh: null, pos: new THREE.Vector3(R.x, 1, R.z + 1), label: 'Mantén [E] para colocar los fragmentos', hold: 3, static: true, locked: true },
  ];
  const exit = mk('E')[0];
  const gate = new THREE.Group(); scene.add(gate);
  const gx = exit.x - cell / 2 + 0.1;
  for (let i = 0; i < 9; i++) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, H, 6), M.mats().metal); b.position.set(gx, H / 2, exit.z - 1.4 + i * 0.35); b.castShadow = true; gate.add(b); }
  for (const y of [0.3, H - 0.3]) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, cell), M.mats().metal); r.position.set(gx, y, exit.z); gate.add(r); }
  const gateBox = ctx.world.box(gx - 0.15, 0, exit.z - cell / 2, gx + 0.15, H, exit.z + cell / 2);
  const s = mk('S')[0];
  const kinds = ['specterHall', 'ambush', 'faceFlash', 'whisper', 'specterRush'];
  return {
    surface: 'stone', ambient: 'catacomb', reverb: 0.8, fog: { color: 0x0a0d0d, density: 0.08 }, exposure: 1.1, hemi: 0.05, ceiling: H,
    bounds: g.bounds, spawn: { x: s.x, z: s.z, yaw: Math.PI }, fixtures, items,
    sanctuaries: mk('P').map((p) => shrine(ctx, fixtures, g, p, H)),
    pickups: [...mk('.').filter((_, i) => i % 23 === 5).map((p, i) => ({ type: ['battery', 'health', 'battery'][i % 3], x: p.x, z: p.z }))],
    triggers: mk('X').map((p, i) => ({ x: p.x, z: p.z, r: 2.5, kind: kinds[i % kinds.length] })),
    enemies: [...mk('k').map((p, i) => ({ x: p.x, z: p.z + 0.5, type: ['cadejo', 'chupacabras', 'sombreron', 'siguanaba'][i % 4] })), { x: R.x, z: R.z + 3, type: 'cadejo_negro' }],
    spawnPoints: mk('.').filter((_, i) => i % 7 === 0).map((p) => ({ x: p.x, z: p.z })),
    altarGlow,
    intro: [
      ['MANDO', 'Bajo la iglesia de San Judas hay un osario del siglo XVII. Todo empezó ahí.'],
      ['MANDO', 'Encuentre los tres fragmentos del sello y devuélvalos al altar. Hay que cerrarlo.'],
      ['MANDO', 'Los campesinos encontraron cabras desangradas con dos agujeros en el cuello. Lo llaman Chupacabras.'],
      ['MANDO', 'Y algo más grande duerme junto al altar. Aquí abajo la radio falla, sargento. Desde ahora está solo.'],
    ],
    stages: [
      {
        type: 'collect', item: 'frag', need: 3, text: (n) => `Recupera los fragmentos del sello (${n}/3)`,
        onItem(api, n) {
          api.scare(n === 3 ? 'stinger' : 'whisper');
          if (n === 2) api.spawnWave(4);
          if (n === 3) api.radio([['???', 'Devuélvelos... devuélvelos... DEVUÉLVELOS.']]);
        },
        onComplete(api) { api.unlock('altar'); },
      },
      { type: 'collect', item: 'altar', need: 1, text: () => 'Coloca los fragmentos en el altar', onItem(api) { api.altar(); } },
      {
        type: 'survive', time: 60, spawnEvery: 2.2, maxAlive: 12, types: ['chupacabras', 'cadejo', 'llorona', 'cadejo_negro', 'siguanaba', 'sombreron'],
        text: (t) => `Resiste mientras el sello se cierra: ${t}s`,
        onStart(api) { api.radio([['???', 'NO PUEDES CERRAR LO QUE YA ESTÁ ABIERTO.']]); api.scare('specterRush'); },
        onComplete(api) { api.openGate(); },
      },
      { type: 'reach', pos: { x: exit.x, z: exit.z }, r: 2.5, text: () => 'Escapa del osario', onStart(api) { api.radio([['MANDO', '...rgento... ¿me oye? ...salida este... ¡corra!']]); api.spawnWave(5); } },
    ],
    gate, gateBox,
    outro: 'Sales a la luz gris del amanecer. El sello está cerrado. Pero en tu radio, muy bajo, alguien sigue susurrando tu nombre.',
  };
}

export const MISSIONS = [
  { id: 'camino', story: true, title: 'HISTORIA · EL CAMINO', place: 'Camino de terracería a San Martín', time: '23:12 — Luna llena', threats: 'El Sombrerón · La Llorona · La Siguanaba · El Chupacabras · El Cadejo', build: buildCamino },
  { id: 'cementerio', title: 'I · CAMPOSANTO', place: 'Cementerio de San Judas', time: '02:47 — Tormenta', threats: 'El Cadejo · La Llorona · El Chupacabras · El Sombrerón · La Siguanaba', build: buildCemetery },
  { id: 'hospital', title: 'II · PABELLÓN 13', place: 'Hospital Santa Lucía', time: '03:31 — Sin electricidad', threats: 'La Llorona · La Siguanaba · El Cadejo · El Chupacabras · El Sombrerón', build: buildHospital },
  { id: 'osario', title: 'III · OSARIO', place: 'Catacumbas bajo la iglesia', time: '04:58 — Bajo tierra', threats: 'El Chupacabras · El Cadejo · El Sombrerón · La Siguanaba · El Cadejo Negro (gigante)', build: buildOssuary },
];
export const MAPS = { HOSPITAL, OSSUARY };
