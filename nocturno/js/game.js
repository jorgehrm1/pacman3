// NOCTURNO — Operación Réquiem
// Juego de supervivencia y terror en primera / tercera persona.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Sound } from './audio.js';
import { flashTex, dotTex, drawScareFace } from './textures.js';
import * as M from './models.js';
import { MISSIONS } from './levels.js';
import { net } from './net.js';
import { preloadGLB, makeFromGLB } from './glb.js';

const $ = (id) => document.getElementById(id);
const V3 = THREE.Vector3;
const clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp;
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[Math.floor(Math.random() * a.length)];

// ------------------------------------------------------------ Ajustes
const settings = Object.assign({ sens: 1.0, quality: matchMedia('(pointer: coarse)').matches ? 'low' : 'high', reduceFlash: false, volume: 0.8, fov: 75, gender: 'hombre' }, JSON.parse(localStorage.getItem('nocturno_settings') || '{}'));
const saveSettings = () => localStorage.setItem('nocturno_settings', JSON.stringify(settings));
let progress = +(localStorage.getItem('nocturno_progress') || 0);

// ------------------------------------------------------------ Render
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const camera = new THREE.PerspectiveCamera(settings.fov, innerWidth / innerHeight, 0.04, 220);
camera.rotation.order = 'YXZ';
let scene = new THREE.Scene();

const HorrorShader = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, fear: { value: 0 }, damage: { value: 0 }, warp: { value: 0 }, grain: { value: 0.07 }, black: { value: 0 }, sat: { value: 1.08 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float time, fear, damage, warp, grain, black, sat; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
    void main(){
      vec2 uv = vUv;
      uv += warp * vec2(sin(uv.y*18.0 + time*2.3), cos(uv.x*14.0 + time*1.7)) * 0.006;
      vec2 d = uv - 0.5;
      float ca = 0.0012 + fear*0.0035 + damage*0.012;
      vec3 col = vec3(texture2D(tDiffuse, uv + d*ca).r, texture2D(tDiffuse, uv).g, texture2D(tDiffuse, uv - d*ca).b);
      float l = dot(col, vec3(0.299,0.587,0.114));
      // saturación baja en verdes/grises; los tonos cálidos (sangre, ojos, velas, luz del celular) conservan color
      float warm = smoothstep(0.03, 0.2, col.r - max(col.g, col.b));
      col = mix(vec3(l), col, mix(sat, 1.15, warm) - fear*0.3);
      // sombras verde-azuladas, luces cálidas (velas, ojos, celular)
      col *= mix(vec3(0.62, 0.98, 1.12), vec3(1.07, 1.0, 0.9), smoothstep(0.02, 0.45, l));
      col += vec3(0.0, 0.010, 0.014) * (1.0 - smoothstep(0.0, 0.12, l));
      float v = smoothstep(0.95, 0.25, length(d) * (1.0 + fear*0.5 + damage*0.4));
      col *= mix(0.25, 1.0, v);
      col = mix(col, vec3(0.35,0.0,0.0), damage * (1.0 - v) * 0.9);
      float n = h(uv*vec2(1920.0,1080.0) + fract(time*13.1)*100.0);
      col += (n - 0.5) * grain * (1.0 + fear);
      col *= 1.0 - 0.03 * sin(uv.y*900.0 + time*40.0) * fear;
      col *= 1.0 - black;
      gl_FragColor = vec4(col, 1.0);
    }`,
};
const composer = new EffectComposer(renderer);
const renderPass = new RenderPass(scene, camera);
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.4, 0.5, 0.9);
const horror = new ShaderPass(HorrorShader);
composer.addPass(renderPass); composer.addPass(bloom); composer.addPass(new OutputPass()); composer.addPass(horror);

function applyQuality() {
  const hi = settings.quality === 'high';
  renderer.setPixelRatio(hi ? Math.min(devicePixelRatio, 1.5) : Math.min(devicePixelRatio, 1) * 0.8);
  bloom.enabled = hi;
  renderer.setSize(innerWidth, innerHeight);
  composer.setPixelRatio(renderer.getPixelRatio());
  composer.setSize(innerWidth, innerHeight);
}
applyQuality();
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); applyQuality(); });

const audio = new Sound();

// ------------------------------------------------------------ Mundo: colisiones y rayos
const world = {
  boxes: [], hash: new Map(), cs: 4,
  reset() { this.boxes = []; this.hash.clear(); this.ceiling = null; },
  key(ix, iz) { return (ix + 512) * 4096 + (iz + 512); },
  box(minX, minY, minZ, maxX, maxY, maxZ) {
    const b = { minX, minY, minZ, maxX, maxY, maxZ, off: false };
    this.boxes.push(b);
    for (let ix = Math.floor(minX / this.cs); ix <= Math.floor(maxX / this.cs); ix++)
      for (let iz = Math.floor(minZ / this.cs); iz <= Math.floor(maxZ / this.cs); iz++) {
        const k = this.key(ix, iz); let a = this.hash.get(k); if (!a) this.hash.set(k, (a = [])); a.push(b);
      }
    return b;
  },
  near(x, z, r, out) {
    out.length = 0; const seen = out._seen || (out._seen = new Set()); seen.clear();
    for (let ix = Math.floor((x - r) / this.cs); ix <= Math.floor((x + r) / this.cs); ix++)
      for (let iz = Math.floor((z - r) / this.cs); iz <= Math.floor((z + r) / this.cs); iz++) {
        const a = this.hash.get(this.key(ix, iz)); if (a) for (const b of a) if (!seen.has(b)) { seen.add(b); out.push(b); }
      }
    return out;
  },
  resolve(p, r, y0, y1) {
    const list = this.near(p.x, p.z, r + 0.5, this._tmp || (this._tmp = []));
    let hit = false;
    for (let it = 0; it < 2; it++) for (const b of list) {
      if (b.off || b.maxY <= y0 + 0.35 || b.minY >= y1) continue;
      const cx = clamp(p.x, b.minX, b.maxX), cz = clamp(p.z, b.minZ, b.maxZ);
      const dx = p.x - cx, dz = p.z - cz, d2 = dx * dx + dz * dz;
      if (d2 >= r * r) continue;
      hit = true;
      if (d2 > 1e-9) { const d = Math.sqrt(d2); p.x += (dx / d) * (r - d); p.z += (dz / d) * (r - d); }
      else {
        const pl = p.x - b.minX, pr = b.maxX - p.x, pb = p.z - b.minZ, pf = b.maxZ - p.z, m = Math.min(pl, pr, pb, pf);
        if (m === pl) p.x = b.minX - r; else if (m === pr) p.x = b.maxX + r; else if (m === pb) p.z = b.minZ - r; else p.z = b.maxZ + r;
      }
    }
    return hit;
  },
  raycast(o, d, maxD = 200) {
    let best = maxD;
    if (d.y < -1e-6) { const t = -o.y / d.y; if (t > 0 && t < best) best = t; }
    if (this.ceiling && d.y > 1e-6) { const t = (this.ceiling - o.y) / d.y; if (t > 0 && t < best) best = t; }
    const ix = 1 / d.x, iy = 1 / d.y, iz = 1 / d.z;
    for (const b of this.boxes) {
      if (b.off) continue;
      let t1 = (b.minX - o.x) * ix, t2 = (b.maxX - o.x) * ix;
      let tmin = Math.min(t1, t2), tmax = Math.max(t1, t2);
      t1 = (b.minY - o.y) * iy; t2 = (b.maxY - o.y) * iy;
      tmin = Math.max(tmin, Math.min(t1, t2)); tmax = Math.min(tmax, Math.max(t1, t2));
      t1 = (b.minZ - o.z) * iz; t2 = (b.maxZ - o.z) * iz;
      tmin = Math.max(tmin, Math.min(t1, t2)); tmax = Math.min(tmax, Math.max(t1, t2));
      if (tmax >= Math.max(tmin, 0) && tmin < best) best = Math.max(tmin, 0);
    }
    return best;
  },
};

// ------------------------------------------------------------ Navegación: campo de flujo BFS (celdas de 1 m)
const nav = {
  build(bounds) {
    this.minX = Math.floor(bounds.minX) - 1; this.minZ = Math.floor(bounds.minZ) - 1;
    this.w = Math.ceil(bounds.maxX - this.minX) + 2; this.h = Math.ceil(bounds.maxZ - this.minZ) + 2;
    this.blocked = new Uint8Array(this.w * this.h); this.dist = new Int32Array(this.w * this.h).fill(-1);
    this.queue = new Int32Array(this.w * this.h);
    for (const b of world.boxes) {
      if (b.off || b.maxY < 0.5) continue;
      for (let x = Math.floor(b.minX - 0.3 - this.minX); x <= Math.floor(b.maxX + 0.3 - this.minX); x++)
        for (let z = Math.floor(b.minZ - 0.3 - this.minZ); z <= Math.floor(b.maxZ + 0.3 - this.minZ); z++) {
          if (x < 0 || z < 0 || x >= this.w || z >= this.h) continue;
          const cx = x + 0.5 + this.minX, cz = z + 0.5 + this.minZ;
          if (cx > b.minX - 0.3 && cx < b.maxX + 0.3 && cz > b.minZ - 0.3 && cz < b.maxZ + 0.3) this.blocked[z * this.w + x] = 1;
        }
    }
  },
  idx(x, z) { const cx = Math.floor(x - this.minX), cz = Math.floor(z - this.minZ); if (cx < 0 || cz < 0 || cx >= this.w || cz >= this.h) return -1; return cz * this.w + cx; },
  flow(pts) { // BFS desde todos los jugadores: cada criatura sigue al más cercano
    const { w, h, blocked, dist, queue } = this; dist.fill(-1);
    let qh = 0, qt = 0;
    for (const [tx, tz] of pts) {
      let s = this.idx(tx, tz); if (s < 0) continue;
      if (blocked[s]) { for (const o of [1, -1, w, -w, w + 1, w - 1, -w + 1, -w - 1]) if (s + o >= 0 && !blocked[s + o]) { s = s + o; break; } }
      if (dist[s] < 0) { dist[s] = 0; queue[qt++] = s; }
    }
    while (qh < qt) {
      const c = queue[qh++], cx = c % w, cz = (c / w) | 0, d = dist[c] + 1;
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dz) continue;
        const nx = cx + dx, nz = cz + dz; if (nx < 0 || nz < 0 || nx >= w || nz >= h) continue;
        const n = nz * w + nx; if (blocked[n] || dist[n] >= 0) continue;
        if (dx && dz && (blocked[cz * w + nx] || blocked[nz * w + cx])) continue;
        dist[n] = d; queue[qt++] = n;
      }
    }
  },
  dir(x, z, out) {
    const { w, h, dist } = this; const c = this.idx(x, z); if (c < 0) return null;
    const cx = c % w, cz = (c / w) | 0; let best = dist[c] >= 0 ? dist[c] : 1e9, bn = -1;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      const nx = cx + dx, nz = cz + dz; if (nx < 0 || nz < 0 || nx >= w || nz >= h) continue;
      const n = nz * w + nx; if (dist[n] >= 0 && dist[n] < best) { best = dist[n]; bn = n; }
    }
    if (bn < 0) return null;
    out.set((bn % w) + 0.5 + this.minX - x, 0, ((bn / w) | 0) + 0.5 + this.minZ - z);
    return out.normalize();
  },
};

// ------------------------------------------------------------ Estado
const G = {
  state: 'menu', missionIdx: 0, level: null, time: 0, fixtures: [], enemies: [], items: [], pickups: [], triggers: [],
  blackout: 0, power: 1, shake: 0, damageFx: 0, fear: 0, stats: null, stageIdx: 0, stage: null, stageCount: 0, surviveT: 0, spawnT: 0,
  radioQ: [], radioT: 0, directorT: 25, hbT: 0, breathT: 0, flowT: 0, lightningT: 15, flashT: 0, pointerFallback: false,
};
const player = {
  pos: new V3(), vel: new V3(), yaw: 0, pitch: 0, health: 100, stamina: 100, sanity: 100, battery: 100,
  flash: true, crouch: 0, vy: 0, onGround: true, view: 'fps', ads: 0, bob: 0, stepAcc: 0, recoil: 0,
  cur: 'machete', swingT: 0, swingHit: false, swingSide: 1,
  fireCd: 0, reloadT: 0, switchT: 0, holdT: 0, dead: false, deathT: 0, flashFlicker: 0,
};
const keys = {}; let mouseDown = false, mouseRight = false, ePressed = false;

// ------------------------------------------------------------ Objetos persistentes de la escena
let flashlight, flashBounce, fillLight, moon, hemi, muzzleLight, lightPool = [], rain = null, specter = null, soldier = null;
const vm = { root: new THREE.Group(), pistol: null, shotgun: null, hands: null };
let tpsGuns = {};
let blood, sparks, dust;

class Particles {
  constructor(n, size, additive, gravity) {
    this.n = n; this.i = 0; this.g = gravity;
    this.pos = new Float32Array(n * 3).fill(-999); this.col = new Float32Array(n * 3); this.vel = new Float32Array(n * 3); this.life = new Float32Array(n);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    this.points = new THREE.Points(geo, new THREE.PointsMaterial({ size, map: dotTex(), vertexColors: true, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, sizeAttenuation: true }));
    this.points.frustumCulled = false;
  }
  emit(p, v, spread, color, life, count) {
    for (let k = 0; k < count; k++) {
      const i = this.i; this.i = (this.i + 1) % this.n;
      this.pos[i * 3] = p.x; this.pos[i * 3 + 1] = p.y; this.pos[i * 3 + 2] = p.z;
      this.vel[i * 3] = v.x + rand(-spread, spread); this.vel[i * 3 + 1] = v.y + rand(-spread, spread); this.vel[i * 3 + 2] = v.z + rand(-spread, spread);
      const c = color.r !== undefined ? color : new THREE.Color(color);
      const k2 = rand(0.6, 1.1);
      this.col[i * 3] = c.r * k2; this.col[i * 3 + 1] = c.g * k2; this.col[i * 3 + 2] = c.b * k2;
      this.life[i] = life * rand(0.6, 1.2);
    }
  }
  update(dt) {
    for (let i = 0; i < this.n; i++) {
      if (this.life[i] <= 0) continue;
      this.life[i] -= dt;
      if (this.life[i] <= 0) { this.pos[i * 3 + 1] = -999; continue; }
      this.vel[i * 3 + 1] -= this.g * dt;
      this.pos[i * 3] += this.vel[i * 3] * dt; this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt; this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
      if (this.pos[i * 3 + 1] < 0.01) { this.pos[i * 3 + 1] = 0.01; this.vel[i * 3] *= 0.3; this.vel[i * 3 + 1] = 0; this.vel[i * 3 + 2] *= 0.3; }
    }
    this.points.geometry.attributes.position.needsUpdate = true; this.points.geometry.attributes.color.needsUpdate = true;
  }
}

// ------------------------------------------------------------ Criaturas de leyenda
// Cada criatura alterna: ACECHO lento → QUIETUD absoluta → ARRANQUE brusco.
const ETYPES = {
  llorona: { hp: 150, wander: 0.45, stalk: 0.75, burst: 0, dmg: 18, range: 1.5, sight: 20, r: 0.35, eye: 2.0, stalkDur: [2, 4.5], freezeDur: [0.8, 2.2], burstDur: 0.35, windup: 0.5 },
  cadejo: { hp: 90, wander: 0.8, stalk: 1.2, burst: 8.5, dmg: 14, range: 1.7, sight: 24, r: 0.45, eye: 1.0, stalkDur: [1.5, 3.5], freezeDur: [0.6, 1.6], burstDur: 0.75, windup: 0.3 },
  chupacabras: { hp: 70, wander: 0.6, stalk: 1.0, burst: 9.5, dmg: 12, range: 1.4, sight: 16, r: 0.4, eye: 1.0, stalkDur: [1, 2.6], freezeDur: [1, 2.6], burstDur: 0.55, windup: 0.28 },
  siguanaba: { hp: 170, wander: 0.5, stalk: 0.95, burst: 0, dmg: 20, range: 1.6, sight: 22, r: 0.35, eye: 2.1, stalkDur: [1.6, 3.6], freezeDur: [0.6, 1.8], burstDur: 0.35, windup: 0.42 },
  sombreron: { hp: 85, wander: 0.7, stalk: 1.1, burst: 9, dmg: 13, range: 1.4, sight: 18, r: 0.4, eye: 1.0, stalkDur: [1, 2.4], freezeDur: [0.8, 2.2], burstDur: 0.5, windup: 0.3 },
  cadejo_negro: { hp: 420, wander: 0.6, stalk: 1.1, burst: 7, dmg: 30, range: 2.4, sight: 26, r: 0.75, eye: 1.6, stalkDur: [2, 4], freezeDur: [1, 2], burstDur: 0.9, windup: 0.45 },
};
const MAKERS = { llorona: () => M.makeLlorona(), cadejo: () => M.makeCadejo(false), chupacabras: () => M.makeChupacabras(), cadejo_negro: () => M.makeCadejo(true), siguanaba: () => M.makeSiguanaba(), sombreron: () => M.makeSombreron() };
const KIND = { cadejo_negro: 'cadejo', siguanaba: 'llorona', sombreron: 'chupacabras' };
const SIGUA_LINES = ['«Ven... ven conmigo...»', '«¿Me buscabas?»', '«No voltees...»'];
const LEGEND_LINES = ['«¡Aaay, mis hijos!»', '«¿Dónde están mis hijos?»', '«¡Aaaay...!»'];
const hitMeshes = [];
const tmpV = new V3(), tmpV2 = new V3(), tmpV3 = new V3();
const damp = (a, b, k, dt) => a + (b - a) * Math.min(1, k * dt);

class Enemy {
  static nextId = 1;
  constructor(type, x, z, opts = {}) {
    this.type = type; this.cfg = ETYPES[type]; this.nid = opts.nid ?? Enemy.nextId++;
    this.kind = KIND[type] || type;
    this.m = makeFromGLB(type) || MAKERS[type]();
    scene.add(this.m.root);
    this.m.hit.forEach((h) => { h.userData.enemy = this; hitMeshes.push(h); });
    this.pos = new V3(x, 0, z); this.yaw = Math.random() * 6; this.hp = this.cfg.hp;
    this.state = opts.rise ? 'rise' : 'idle'; this.alert = !!opts.alert; this.lostT = 0; this.lastSeen = new V3();
    this.phase = Math.random() * 10; this.walkPh = 0; this.attackT = 0; this.atkCd = 0; this.stagger = 0;
    this.voiceT = rand(2, 7); this.losT = 0; this.sees = false; this.wanderDir = Math.random() * 6; this.wanderT = 0;
    this.speedK = rand(0.9, 1.15); this.deadT = 0; this.vel = new V3(); this.opacity = 1; this.flick = 0;
    this.mode = 'stalk'; this.modeT = rand(1, 3); this.burstT = 0;
    this.snapT = 0; this.hx = 0; this.hz = 0; this.thx = 0; this.thz = 0; // ángulos de cabeza (con giros bruscos)
    if (opts.rise) { this.riseT = 0; if (this.kind !== 'llorona') this.pos.y = -1.6; this.alert = true; }
    // historia: zona propia, bañista (Siguanaba) y seguidor (Cadejo)
    this.home = opts.home || null; this.bather = opts.bather || null; this.follower = !!opts.follower;
    if (opts.yaw != null) this.yaw = opts.yaw;
    if (this.bather) { this.pos.y = this.bather.y; this.revealT = -1; }
    this.m.root.position.copy(this.pos); this.m.root.rotation.y = this.yaw;
  }
  get eye() { return tmpV3.set(this.pos.x, this.pos.y + this.cfg.eye, this.pos.z); }
  setOpacity(o) { if (this.m.mats && Math.abs(o - this.opacity) > 0.005) { this.opacity = o; this.m.mats.forEach((m) => { m.opacity = o * (m.userData.base ?? 1); m.depthWrite = !m.userData.noDepth && o > 0.95; }); } }
  voice(kind) {
    const p = this.eye.clone(), d = this.pos.distanceTo(player.pos);
    if (d > 45) return;
    if (this.type === 'siguanaba') {
      if (kind === 'attack' || kind === 'alert') audio.scream(p, 1);
      else if (kind === 'burst') audio.whoosh(p);
      else if (kind === 'die') audio.screech(p, 1);
      else { audio.whisper(p, 1); if (d < 22) legend(pick(SIGUA_LINES)); }
    } else if (this.type === 'sombreron') {
      if (kind === 'idle' || kind === 'alert') { audio.guitar(p, kind === 'alert' ? 1.3 : 0.8); if (kind === 'alert' && d < 20) legend('«¿Bailamos, mi reina?»'); }
      else if (kind === 'die') audio.die(p);
      else audio.laugh(p);
    } else if (this.kind === 'llorona') {
      if (kind === 'attack') audio.scream(p, 1);
      else if (kind === 'burst') { audio.whoosh(p); if (Math.random() < 0.5) audio.whisper(p, 1); }
      else if (kind === 'die') audio.wail(p, 1);
      else { audio.wail(p, kind === 'alert' ? 1 : 0.55); if (d < 26) legend(pick(LEGEND_LINES)); }
    } else if (this.kind === 'cadejo') {
      if (kind === 'alert') audio.howl(p);
      else if (kind === 'burst' || kind === 'attack') audio.bark(p);
      else if (kind === 'die') audio.die(p);
      else audio.growl(p, this.type === 'cadejo_negro' ? 1.4 : 1);
    } else {
      if (kind === 'idle') audio.clicks(p);
      else if (kind === 'die') audio.die(p);
      else audio.screech(p, kind === 'attack' ? 0.7 : 1);
    }
  }
  damage(n, part, dir) {
    if (this.state === 'dead') return false;
    if (G.level?.story && this.kind === 'llorona') { // los espectros no mueren con machete: solo retroceden
      this.alert = true; this.lastSeen.copy(player.pos); this.stagger = 0.6; this.flick = 0.4; this.pos.addScaledVector(dir, 0.7);
      if (this.mode === 'burst') { this.mode = 'freeze'; this.modeT = 0.8; }
      if (Math.random() < 0.6) this.voice('hurt');
      return false;
    }
    if (G.level?.story && this.kind === 'chupacabras') { this.pos.addScaledVector(dir, 1.1); this.mode = 'freeze'; this.modeT = rand(0.8, 1.5); this.atkCd = 1.2; }
    this.hp -= n; this.alert = true; this.lastSeen.copy(player.pos);
    if (this.mode !== 'burst') this.stagger = this.type === 'cadejo_negro' ? 0.08 : 0.2;
    this.pos.addScaledVector(dir, this.type === 'cadejo_negro' ? 0.04 : 0.15);
    if (this.hp <= 0) { this.die(); return true; }
    if (Math.random() < 0.35) this.voice('hurt');
    // al recibir daño a menudo reacciona con un arranque inmediato
    if (Math.random() < 0.4 && this.mode !== 'burst') { this.mode = 'freeze'; this.modeT = 0; }
    return false;
  }
  target() {
    if (!net.on) return player;
    let best = player.dead || player.away ? null : player, bd = best ? this.pos.distanceTo(player.pos) : 1e9;
    for (const p of net.peers.values()) if (p.pos && !p.dead && p.mis === G.missionIdx) { const d = this.pos.distanceTo(p.pos); if (d < bd) { bd = d; best = p; } }
    return best || player;
  }
  hurt(T, dmg) { if (T === player) hurtPlayer(dmg, this.pos, this.type); else net.send({ t: 'hurt', to: T.id, dmg, x: this.pos.x, z: this.pos.z, src: this.type }); }
  puppet(dt) { // en los clientes la criatura solo imita lo que simula el anfitrión
    const n = this.net;
    if (!n) { this.m.root.position.copy(this.pos); this.animate(dt, 0); return; }
    const px = this.pos.x, pz = this.pos.z, k = Math.min(1, dt * 12);
    if (Math.hypot(n.x - px, n.z - pz) > 2.5) { this.pos.set(n.x, n.y, n.z); if (this.kind === 'llorona') this.flick = 0.45; }
    else { this.pos.x += (n.x - px) * k; this.pos.z += (n.z - pz) * k; this.pos.y += (n.y - this.pos.y) * k; }
    let dy = n.yaw - this.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); this.yaw += dy * Math.min(1, dt * 15);
    if (n.mode !== this.mode && n.mode === 'burst') { this.voice('burst'); this.burstT = 0; this.snapT = 0; }
    if (n.atk > 0 && !(this.attackT > 0)) this.voice('attack');
    if (!this.alert && n.alert) this.voice('alert');
    this.mode = n.mode; this.alert = n.alert; this.attackT = n.atk; this.stagger = n.stg; this.burstT = (this.burstT || 0) + dt;
    const sp = Math.hypot(this.pos.x - px, this.pos.z - pz) / Math.max(dt, 1e-4);
    this.vel.set((this.pos.x - px) / Math.max(dt, 1e-4), 0, (this.pos.z - pz) / Math.max(dt, 1e-4));
    this.m.root.position.copy(this.pos); this.m.root.rotation.y = this.yaw;
    if (this.kind === 'llorona') { this.flick = Math.max(0, (this.flick || 0) - dt); this.setOpacity(this.flick > 0 ? (Math.random() < 0.5 ? 0.08 : 0.6) : 1); }
    this.animate(dt, sp);
    this.voiceT -= dt;
    if (this.voiceT <= 0) { this.voiceT = this.alert ? rand(3, 7) : rand(6, 14); this.voice('idle'); }
    if (this.kind === 'cadejo' && sp > 0.5 && Math.random() < dt * 0.8) audio.chain(this.pos.clone().setY(0.3));
  }
  // La Siguanaba: se baña de espaldas en el río hasta que te acercas o la alumbras
  bathe(dt) {
    const d = Math.hypot(player.pos.x - this.pos.x, player.pos.z - this.pos.z);
    if (this.revealT < 0) {
      this.m.root.position.copy(this.pos); this.m.root.rotation.y = this.yaw; this.animate(dt, 0);
      const fwd = camera.getWorldDirection(tmpV2), to = tmpV.set(this.pos.x - camera.position.x, this.pos.y + 1.2 - camera.position.y, this.pos.z - camera.position.z).normalize();
      const lit = player.flash && player.battery > 0 && d < 17 && fwd.dot(to) > 0.97;
      if (Math.random() < dt * 0.25 && d < 30) audio.drip(this.pos.clone().setY(0));
      if (d < 9.5 || lit) {
        this.revealT = 0; this.alert = true; this.voice('alert'); G.shake = 0.5; player.sanity -= 12;
        legend(settings.gender === 'mujer' ? '«¿Y vos qué venís a ver?»' : '«Vení, mi amor... vení al agua»');
        this.mode = 'freeze'; this.modeT = 1.2; this.snapT = 0;
      }
      return true;
    }
    if (this.revealT < 1.3) { // se voltea y sale del agua
      this.revealT += dt;
      const want = Math.atan2(player.pos.x - this.pos.x, player.pos.z - this.pos.z);
      let dy = want - this.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); this.yaw += dy * Math.min(1, dt * 9);
      this.pos.y = this.bather.y * Math.max(0, 1 - this.revealT / 1.3);
      this.m.root.position.copy(this.pos); this.m.root.rotation.y = this.yaw; this.animate(dt, 0);
      if (this.revealT >= 1.3) {
        this.pos.y = 0;
        if (settings.gender === 'mujer' && !net.on) { this.spare = 0.001; legend('«Andate... vos no sos para mí»'); audio.whisper(this.eye.clone(), 2); player.sanity -= 20; }
      }
      return true;
    }
    if (this.spare) { // a las mujeres las deja ir: se hunde en el río y desaparece
      this.spare += dt; this.pos.y = -Math.min(1.8, this.spare * 0.9); this.setOpacity(Math.max(0, 1 - this.spare / 2));
      this.m.root.position.copy(this.pos); this.animate(dt, 0);
      if (this.spare > 2.1) { this.state = 'dead'; this.m.hit.forEach((h) => { const i = hitMeshes.indexOf(h); if (i >= 0) hitMeshes.splice(i, 1); }); this.remove(); }
      return true;
    }
    return false;
  }
  die() {
    this.state = 'dead'; this.deadT = 0; this.voice('die'); G.stats.kills++;
    this.m.hit.forEach((h) => { const i = hitMeshes.indexOf(h); if (i >= 0) hitMeshes.splice(i, 1); });
  }
  remove() { scene.remove(this.m.root); this.removed = true; }
  nextMode(dist) {
    const c = this.cfg;
    const canBurst = dist > c.range + 1 && dist < 32;
    if (this.mode === 'burst') { this.mode = Math.random() < 0.45 ? 'freeze' : 'stalk'; }
    else if (this.mode === 'freeze') this.mode = canBurst ? 'burst' : 'stalk';
    else this.mode = canBurst && Math.random() < 0.6 ? 'burst' : 'freeze';
    if (this.mode === 'burst') {
      this.modeT = c.burstDur; this.burstT = 0; this.voice('burst');
      this.snapT = 0; // la cabeza se clava en el jugador
      if (this.kind === 'llorona') this.teleport(dist);
      if (this.kind === 'chupacabras') G.shake = Math.max(G.shake, dist < 10 ? 0.2 : 0);
    } else this.modeT = rand(...(this.mode === 'stalk' ? c.stalkDur : c.freezeDur));
  }
  // La Llorona no corre: se desvanece y reaparece varios metros más cerca
  teleport(dist) {
    const steps = Math.min(Math.floor((dist - 2.2) / 0.5), 12);
    const d = new V3();
    for (let i = 0; i < steps; i++) {
      if (!nav.dir(this.pos.x, this.pos.z, d)) d.subVectors(player.pos, this.pos).setY(0).normalize();
      this.pos.addScaledVector(d, 0.5); world.resolve(this.pos, this.cfg.r, 0, 1.8);
    }
    this.flick = 0.45;
    this.yaw = Math.atan2(player.pos.x - this.pos.x, player.pos.z - this.pos.z);
  }
  update(dt) {
    const cfg = this.cfg;
    this.phase += dt;
    if (this.state === 'dead') return this.deathAnim(dt);
    if (this.state === 'rise') {
      this.riseT += dt;
      if (this.kind === 'llorona') { this.setOpacity(Math.min(1, this.riseT / 1.6) * (Math.random() < 0.15 ? 0.3 : 1)); if (this.riseT > 1.6) { this.state = 'hunt'; this.setOpacity(1); } }
      else {
        this.pos.y = Math.min(0, this.pos.y + dt * 0.8);
        if (Math.random() < dt * 8) dust.emit(tmpV.set(this.pos.x, 0.05, this.pos.z), tmpV2.set(0, 1.2, 0), 0.8, 0x3a2a1c, 1.0, 1);
        if (this.pos.y >= 0) this.state = 'hunt';
      }
      this.m.root.position.copy(this.pos); this.animate(dt, 0);
      return;
    }
    if (net.client) return this.puppet(dt);
    if (this.bather && this.bathe(dt)) return;
    const T = this.target();
    const toP = tmpV.subVectors(T.pos, this.pos); toP.y = 0;
    const dist = toP.length();
    // percepción
    this.losT -= dt;
    if (this.losT <= 0) {
      this.losT = 0.2 + Math.random() * 0.1;
      const sight = cfg.sight * (T.flash && T.battery > 0 ? 1.4 : 1) * (T.crouch > 0.5 ? 0.6 : 1);
      this.sees = false;
      if (dist < sight && !T.dead) {
        const e = this.eye.clone(); const d = tmpV2.set(T.pos.x, T.pos.y + 1.4, T.pos.z).sub(e);
        const len = d.length(); d.divideScalar(len);
        const fwd = Math.sin(this.yaw) * d.x + Math.cos(this.yaw) * d.z;
        if ((fwd > -0.2 || dist < 4 || this.alert) && world.raycast(e, d, len) >= len - 0.3) this.sees = true;
      }
    }
    if (this.sees && sanctAt(T.pos.x, T.pos.z) && dist > 3) this.sees = false; // dentro de la iglesia te pierden
    if (this.home) { // cada leyenda cuida su lugar: fuera de su zona te deja ir
      const hx = T.pos.x - this.home.x, hz = T.pos.z - this.home.z;
      if (hx * hx + hz * hz > this.home.r * this.home.r) { this.sees = false; if (this.alert) this.lostT += dt * 4; }
    }
    if (this.follower) { this.sees = false; this.alert = !!G.cadejoOn && !T.dead; }
    if (this.sees) {
      if (!this.alert) { this.alert = true; this.voice('alert'); this.mode = 'freeze'; this.modeT = rand(0.6, 1.4); }
      this.lostT = 0; this.lastSeen.copy(T.pos);
    } else if (this.alert) { this.lostT += dt; if (this.lostT > 15) this.alert = false; }
    if (T.dead) this.alert = false;

    let speed = 0, turn = 3;
    const mv = tmpV2.set(0, 0, 0);
    this.atkCd -= dt;
    if (this.stagger > 0) this.stagger -= dt;
    else if (this.attackT > 0) {
      this.attackT += dt; turn = 12;
      if (this.attackT > cfg.windup && !this.struck) {
        this.struck = true;
        if (dist < cfg.range + 0.5 && !T.dead && !sanctAt(T.pos.x, T.pos.z)) this.hurt(T, cfg.dmg);
      }
      if (this.attackT > cfg.windup + 0.5) { this.attackT = 0; this.atkCd = 0.5; this.mode = 'freeze'; this.modeT = rand(0.3, 0.9); }
    } else if (this.alert) {
      if (this.follower) { // el Cadejo no ataca: te sigue a distancia, se detiene cuando te detienes
        if (!nav.dir(this.pos.x, this.pos.z, mv)) mv.copy(toP).normalize();
        this.mode = dist < 5.5 ? 'freeze' : 'stalk';
        speed = dist > 22 ? 6.5 : dist > 10 ? 3.2 : dist > 6.5 ? 1.3 : 0; turn = 4;
        if (dist > 34) { const p = behindPlayer(14); if (!nav.blocked[nav.idx(p.x, p.z)]) { this.pos.set(p.x, 0, p.z); } }
        if (T.sprint && dist < 14 && Math.random() < dt * 0.8) this.voice('burst');
      } else if (dist < cfg.range && this.atkCd <= 0 && !T.dead && !sanctAt(T.pos.x, T.pos.z)) { this.attackT = 0.001; this.struck = false; this.voice('attack'); }
      else {
        this.modeT -= dt;
        if (this.modeT <= 0) this.nextMode(dist);
        if (this.sees && dist < 7) mv.copy(toP).normalize();
        else if (!nav.dir(this.pos.x, this.pos.z, mv)) mv.copy(toP).normalize();
        if (this.mode === 'stalk') { speed = cfg.stalk * this.speedK; turn = 2.2; }
        else if (this.mode === 'freeze') { speed = 0; turn = 0.6; }
        else { this.burstT += dt; speed = cfg.burst * this.speedK; turn = 25; }
      }
    } else {
      this.wanderT -= dt;
      if (this.wanderT <= 0) {
        this.wanderT = rand(2, 6); this.wanderDir = Math.random() * Math.PI * 2; this.idle = Math.random() < 0.45;
        if (this.home && Math.hypot(this.pos.x - this.home.x, this.pos.z - this.home.z) > this.home.r * 0.45) { this.wanderDir = Math.atan2(this.home.x - this.pos.x, this.home.z - this.pos.z); this.idle = false; }
      }
      if (this.follower) this.idle = true;
      if (!this.idle) { speed = cfg.wander; mv.set(Math.sin(this.wanderDir), 0, Math.cos(this.wanderDir)); }
      turn = 1.5;
    }
    for (const o of G.enemies) {
      if (o === this || o.state === 'dead') continue;
      const dx = this.pos.x - o.pos.x, dz = this.pos.z - o.pos.z, d2 = dx * dx + dz * dz;
      if (d2 < 1 && d2 > 1e-6) { const d = Math.sqrt(d2); mv.x += (dx / d) * 0.8; mv.z += (dz / d) * 0.8; }
    }
    const bursting = this.mode === 'burst' && this.alert && this.attackT <= 0;
    this.vel.lerp(mv.multiplyScalar(speed), Math.min(1, dt * (bursting ? 16 : speed === 0 ? 10 : 3)));
    this.pos.addScaledVector(this.vel, dt);
    // salto del chupacabras
    this.pos.y = bursting && this.kind === 'chupacabras' ? Math.sin(Math.min(1, this.burstT / cfg.burstDur) * Math.PI) * 1.2 : 0;
    if (world.resolve(this.pos, cfg.r, 0, 1.8) && !this.alert) this.wanderT = 0;
    const sc = sanctAt(this.pos.x, this.pos.z, cfg.r + 0.4);
    if (sc) { // tierra santa: los repele al borde
      const dx = this.pos.x - sc.x, dz = this.pos.z - sc.z, d = Math.hypot(dx, dz) || 1, R = sc.r + cfg.r + 0.4;
      this.pos.x = sc.x + dx / d * R; this.pos.z = sc.z + dz / d * R;
      if (this.mode === 'burst') { this.mode = 'freeze'; this.modeT = rand(0.8, 1.6); }
      if (Math.random() < dt * 0.4) this.voice('hurt');
    }
    let targetYaw = this.yaw;
    if (this.attackT > 0 || (this.alert && (dist < 4 || this.mode !== 'stalk'))) targetYaw = Math.atan2(toP.x, toP.z);
    else if (this.follower && !this.alert && dist < 30) targetYaw = Math.atan2(toP.x, toP.z);
    else if (this.vel.lengthSq() > 0.05) targetYaw = Math.atan2(this.vel.x, this.vel.z);
    let dy = targetYaw - this.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    this.yaw += dy * Math.min(1, dt * turn);
    this.m.root.position.copy(this.pos); this.m.root.rotation.y = this.yaw;
    // parpadeo espectral de la Llorona
    if (this.kind === 'llorona') { this.flick = Math.max(0, this.flick - dt); this.setOpacity(this.flick > 0 ? (Math.random() < 0.5 ? 0.08 : 0.6) : 1); }
    this.animate(dt, this.vel.length());
    this.voiceT -= dt;
    if (this.voiceT <= 0) {
      this.voiceT = this.alert ? rand(3, 7) : rand(6, 14);
      this.voice('idle');
    }
    if (this.kind === 'cadejo' && this.vel.length() > 0.5 && Math.random() < dt * 0.8) audio.chain(this.pos.clone().setY(0.3));
  }
  deathAnim(dt) {
    const P = this.m.P;
    this.deadT += dt;
    if (this.m.glb) {
      this.animGLB(dt, 0);
      if (!this.m.glb.clips.death) P.body.rotation.z = Math.min(1, this.deadT / 0.6) * Math.PI / 2 * (this.kind === 'llorona' ? 0 : 1);
      if (this.kind === 'llorona') this.setOpacity(Math.max(0, 1 - this.deadT / 1.8));
      if (this.deadT > (this.kind === 'llorona' ? 1.9 : 12)) this.remove();
      return;
    }
    const k = Math.min(1, this.deadT / 0.7), e = k * k;
    if (this.kind === 'llorona') { // se disuelve en el aire
      this.setOpacity(Math.max(0, 1 - this.deadT / 1.8));
      P.body.position.y += dt * 0.5; P.neck.rotation.x = -0.8 * k;
      if (this.deadT > 1.9) this.remove();
      return;
    }
    if (this.kind === 'cadejo') { P.body.rotation.z = e * Math.PI / 2; P.body.position.y = -0.55 * e * (this.type === 'cadejo_negro' ? 1 : 0.9); P.jaw.rotation.x = 0.5; }
    else { P.body.rotation.x = e * Math.PI / 2 * 0.95; }
    if (this.deadT > 10) this.m.root.position.y -= dt * 0.2;
    if (this.deadT > 15) this.remove();
  }
  animGLB(dt, sp) { // modelo .glb: usa sus animaciones si las trae
    const g = this.m.glb, P = this.m.P;
    const want = this.state === 'dead' ? 'death' : this.attackT > 0 ? 'attack' : sp > 3 ? 'run' : sp > 0.25 ? 'walk' : 'idle';
    if (g.cur !== want) {
      g.cur = want;
      const c = g.clips[want] || (want === 'run' && g.clips.walk) || (want !== 'death' && g.clips.idle);
      if (c && (!g.action || g.action.getClip() !== c)) {
        const a = g.mixer.clipAction(c); a.reset();
        if (want === 'death' || want === 'attack') { a.setLoop(THREE.LoopOnce); a.clampWhenFinished = true; }
        a.fadeIn(0.15).play(); if (g.action) g.action.fadeOut(0.15); g.action = a;
      }
    }
    if (g.action) g.action.timeScale = want === 'walk' ? clamp(sp / 1.2, 0.5, 2) : want === 'run' ? clamp(sp / 7, 0.8, 1.6) : 1;
    g.mixer.update(dt);
    if (!g.clips.walk) { // sin animaciones: balanceo, inclinación y chasquidos de cabeza en el cuerpo entero
      P.body.position.y = Math.abs(Math.sin(this.phase * (2 + sp * 1.5))) * 0.05 * Math.min(1, sp) + (this.kind === 'llorona' ? 0.1 + Math.sin(this.phase * 1.3) * 0.05 : 0);
      P.body.rotation.x = Math.min(0.3, sp * 0.035) + (this.attackT > 0 ? 0.35 : 0) - (this.stagger > 0 ? this.stagger : 0);
      P.body.rotation.y = this.hz * 0.35; P.body.rotation.z = Math.sin(this.phase * 3) * 0.03 * Math.min(1, sp);
    }
  }
  animate(dt, sp) {
    if (this.m.glb) {
      this.snapT -= dt;
      if (this.snapT <= 0) { this.snapT = rand(0.4, 2.2); this.thz = rand(-0.5, 0.5); }
      this.hz = damp(this.hz || 0, this.thz || 0, 18, dt);
      return this.animGLB(dt, sp);
    }
    const P = this.m.P, t = this.phase;
    const bursting = this.mode === 'burst' && this.alert;
    const freeze = this.mode === 'freeze' && this.alert && this.attackT <= 0;
    // giros de cabeza: deriva lenta y, de pronto, un chasquido seco
    this.snapT -= dt;
    if (this.snapT <= 0) {
      const ch = this.kind === 'chupacabras';
      this.snapT = ch ? rand(0.08, 0.5) : freeze ? rand(0.9, 2.2) : rand(0.6, 2.8);
      this.thx = rand(-0.25, 0.25); this.thz = (freeze ? rand(-0.9, 0.9) : rand(-0.45, 0.45)) * (this.kind === 'cadejo' ? 0.5 : 1);
      if (bursting) { this.thx = 0; this.thz = 0; }
    }
    const snapK = this.kind === 'chupacabras' ? 40 : 18;
    this.hx = damp(this.hx, this.thx, snapK, dt); this.hz = damp(this.hz, this.thz, snapK, dt);
    if (this.kind === 'llorona') this.animLlorona(P, dt, t, sp, freeze, bursting);
    else if (this.kind === 'cadejo') this.animCadejo(P, dt, t, sp, freeze, bursting);
    else this.animChupa(P, dt, t, sp, freeze, bursting);
  }
  animLlorona(P, dt, t, sp, freeze, bursting) {
    P.body.position.y = 0.1 + Math.sin(t * 1.3) * 0.05; // flota
    P.skirt.rotation.z = Math.sin(t * 0.9) * 0.04; P.skirt.rotation.x = -Math.min(0.25, sp * 0.15);
    const sob = this.alert ? 0 : Math.sin(t * 11) * 0.025;
    P.spine.rotation.x = (this.alert ? 0.05 : 0.14) + sob;
    P.neck.rotation.x = (this.alert ? -0.05 : 0.55) + this.hx;
    P.neck.rotation.z = this.hz + (freeze ? Math.sin(t * 0.4) * 0.3 : 0);
    P.mouth.scale.y = this.alert ? 2.2 + Math.sin(t * 6) * 0.4 : 1.2;
    if (this.attackT > 0) {
      const k = Math.min(1, this.attackT / this.cfg.windup);
      P.lSh.rotation.x = P.rSh.rotation.x = lerp(-1.4, -2.0, k) + (k >= 1 ? 1.2 : 0); P.lEl.rotation.x = P.rEl.rotation.x = -0.1;
    } else if (this.alert) { // brazos extendidos hacia ti
      P.lSh.rotation.x = -1.45 + Math.sin(t * 0.8) * 0.06; P.rSh.rotation.x = -1.35 + Math.cos(t * 0.7) * 0.06;
      P.lSh.rotation.z = -0.12; P.rSh.rotation.z = 0.12; P.lEl.rotation.x = -0.15; P.rEl.rotation.x = -0.25;
    } else { // se cubre el rostro llorando
      P.lSh.rotation.x = P.rSh.rotation.x = -0.55 + sob; P.lSh.rotation.z = 0.45; P.rSh.rotation.z = -0.45;
      P.lEl.rotation.x = P.rEl.rotation.x = -2.0;
    }
  }
  animCadejo(P, dt, t, sp, freeze, bursting) {
    this.walkPh += dt * (bursting ? 14 : 1.2 + sp * 2.2);
    const amp = bursting ? 0.85 : Math.min(1, sp / 1.5) * 0.45;
    P.legs.forEach((L) => {
      const s = Math.sin(this.walkPh + L.off);
      L.hip.rotation.x = s * amp + (freeze ? (L.front ? -0.3 : 0.5) : 0);
      L.knee.rotation.x = (L.front ? -1 : 1) * (Math.max(0, Math.sin(this.walkPh + L.off + 0.6)) * amp * 1.3 + (freeze ? 0.7 : 0.15));
    });
    const crouch = freeze ? -0.2 : this.alert ? -0.08 : 0;
    P.torso.position.y = damp(P.torso.position.y, 0.8 + crouch + (bursting ? Math.abs(Math.sin(this.walkPh)) * 0.08 : 0), 10, dt);
    P.torso.rotation.x = freeze ? 0.12 : bursting ? Math.sin(this.walkPh) * 0.08 : 0;
    P.neck.rotation.x = (freeze ? 0.55 : this.alert ? 0.25 : 0.45) + this.hx + (freeze ? Math.sin(t * 25) * 0.01 : 0);
    P.neck.rotation.z = this.hz;
    P.tail.rotation.x = 0.5 + (freeze ? 0.4 : 0) + Math.sin(t * 2) * 0.05;
    let jaw = this.alert ? 0.2 + Math.max(0, Math.sin(t * 3)) * 0.15 : 0.05;
    if (freeze) jaw = 0.35 + Math.sin(t * 30) * 0.03; // gruñido mostrando dientes
    if (this.attackT > 0) { const k = this.attackT / (this.cfg.windup + 0.5); jaw = k < 0.5 ? 0.8 : 0.05; P.neck.rotation.x = k < 0.5 ? -0.2 : 0.4; }
    P.jaw.rotation.x = jaw;
    P.body.rotation.x = this.stagger > 0 ? -this.stagger * 0.8 : 0;
  }
  animChupa(P, dt, t, sp, freeze, bursting) {
    this.walkPh += dt * (1.5 + sp * 2.6);
    const s = Math.sin(this.walkPh), amp = Math.min(1, sp / 1.5) * 0.4;
    const leap = bursting ? Math.sin(Math.min(1, this.burstT / this.cfg.burstDur) * Math.PI) : 0;
    const crouch = freeze ? 1 : 0.6;
    P.hips.position.y = damp(P.hips.position.y, 0.72 - crouch * 0.18 + Math.sin(t * 3) * 0.015, 12, dt);
    P.spine.rotation.x = 0.75 + crouch * 0.15 - leap * 0.4 + Math.sin(t * 3) * 0.02;
    for (const [L, k] of [['l', 1], ['r', -1]]) {
      P[L + 'Hip'].rotation.x = -0.75 - crouch * 0.3 + s * amp * k + leap * 0.6;
      P[L + 'Kn'].rotation.x = 1.5 + crouch * 0.3 - leap * 0.9 + Math.max(0, -s * k) * amp;
      P[L + 'An'].rotation.x = -0.9 - crouch * 0.1 + leap * 0.4;
      if (this.attackT > 0) { const a = this.attackT / (this.cfg.windup + 0.5); P[L + 'Sh'].rotation.x = a < 0.5 ? -2.6 : -0.6; P[L + 'El'].rotation.x = -0.3; }
      else if (bursting) { P[L + 'Sh'].rotation.x = -2.2; P[L + 'El'].rotation.x = -0.2; }
      else { P[L + 'Sh'].rotation.x = -0.9 + Math.sin(t * 1.5 + k) * 0.08 - s * amp * k * 0.5; P[L + 'El'].rotation.x = -0.9; }
      P[L + 'Sh'].rotation.z = k * -0.25;
    }
    P.neck.rotation.x = -0.85 - P.spine.rotation.x + 0.75 + this.hx;
    P.neck.rotation.z = this.hz;
    P.neck.rotation.y = this.hz * 0.6;
    P.mouth.scale.y = this.alert ? 0.9 + Math.sin(t * 9) * 0.3 : 0.5;
    const flare = this.alert ? (bursting || freeze ? 1.35 : 1.1) : 1; // las púas se erizan
    P.quills.forEach((q, i) => { q.rotation.x = damp(q.rotation.x, i < 10 ? -0.9 + (flare - 1) * 1.6 : q.rotation.x, 8, dt); });
    P.body.rotation.x = this.stagger > 0 ? -this.stagger : 0;
  }
}

// Aparición
class Specter {
  constructor() { this.root = M.makeSpecter(); this.root.visible = false; scene.add(this.root); this.active = false; this.mats = this.root.userData.mats; }
  show(x, z, mode, dur = 4) {
    this.active = true; this.mode = mode; this.t = 0; this.dur = dur; this.lit = 0;
    this.root.position.set(x, 0, z); this.root.visible = true; this.setOpacity(0);
  }
  setOpacity(o) { this.mats.forEach((m) => { m.opacity = o * (m.userData.base ?? 1); m.depthWrite = !m.userData.noDepth && o > 0.9; }); }
  hide() { this.active = false; this.root.visible = false; }
  update(dt) {
    if (!this.active) return;
    this.t += dt;
    const to = tmpV.subVectors(player.pos, this.root.position); to.y = 0; const d = to.length();
    this.root.rotation.y = Math.atan2(to.x, to.z);
    let o = Math.min(1, this.t * 3) * (Math.random() < 0.06 ? 0.3 : 1);
    if (this.mode === 'reveal') { o = G.flashT > 0 ? 1 : 0; if (this.t > 1.2) this.hide(); }
    if (this.mode === 'rush') {
      if (this.t > 0.6) this.root.position.addScaledVector(to.normalize(), Math.min(d, dt * 11));
      this.root.position.y = Math.sin(this.t * 20) * 0.03;
      if (d < 1.3) { this.hide(); faceScare(true); player.sanity -= 18; }
    }
    if (this.mode === 'stand') {
      // si el haz de la linterna lo alcanza, se desvanece
      const camDir = camera.getWorldDirection(tmpV2);
      const toS = tmpV3.copy(this.root.position).setY(1.8).sub(camera.position).normalize();
      if (player.flash && player.battery > 0 && camDir.dot(toS) > 0.94) this.lit += dt;
      if (this.lit > 0.35 || this.t > this.dur) { this.hide(); audio.whisper(this.root.position, 1.5); player.sanity -= 12; G.shake = 0.3; }
      if (d < 3) { this.hide(); faceScare(false); }
    }
    this.setOpacity(o);
    if (this.t > 8) this.hide();
  }
}

// ------------------------------------------------------------ Carga de misión
function setupPersistent() {
  camera.clear();
  hemi = new THREE.HemisphereLight(0x5f9aa8, 0x14201a, 0.05); scene.add(hemi);
  moon = new THREE.DirectionalLight(0x78b4c4, 0); moon.position.set(-30, 60, 20); scene.add(moon);
  flashlight = new THREE.SpotLight(0xe4f0ff, 0, 26, 0.78, 0.9, 1.6); // flash LED del celular: abierto y frío
  flashlight.castShadow = settings.quality === 'high';
  flashlight.shadow.mapSize.set(1024, 1024); flashlight.shadow.camera.near = 0.3; flashlight.shadow.camera.far = 38;
  flashlight.shadow.bias = -0.0004; flashlight.shadow.normalBias = 0.03;
  scene.add(flashlight); scene.add(flashlight.target);
  flashBounce = new THREE.PointLight(0xffe0c0, 0, 7, 2); scene.add(flashBounce);
  muzzleLight = new THREE.PointLight(0xffb060, 0, 9, 2); scene.add(muzzleLight);
  fillLight = new THREE.PointLight(0xd8dcff, 0.5, 3.5, 2); scene.add(fillLight);
  lightPool = [];
  for (let i = 0; i < 5; i++) { const l = new THREE.PointLight(0xffffff, 0, 10, 2); scene.add(l); lightPool.push(l); }
  scene.add(camera);
  blood = new Particles(500, 0.07, false, 9); sparks = new Particles(200, 0.05, true, 6); dust = new Particles(300, 0.12, false, 1.5);
  scene.add(blood.points, sparks.points, dust.points);
  // modelo en primera persona
  vm.root = new THREE.Group(); camera.add(vm.root);
  vm.machete = M.makeMachete(); vm.phone = M.makePhone(); vm.hands = M.makeHands();
  // mano derecha empuña el machete (construida en el marco del mango); el giro base deja la hoja hacia arriba y el antebrazo hacia la cámara
  vm.machete.add(M.makeHand('grip'));
  vm.mHold = new THREE.Group(); vm.mHold.quaternion.setFromAxisAngle(new V3(0, 1, -1).normalize(), Math.PI); vm.mHold.add(vm.machete);
  vm.mGrip = new THREE.Group(); vm.mGrip.add(vm.mHold);
  // mano izquierda sostiene el celular por detrás, pantalla hacia la cámara
  vm.pGrip = new THREE.Group(); vm.pGrip.add(vm.phone, M.makeHand('phone', true));
  vm.hands.visible = false;
  { const sm = M.mats().screen; sm.color.setHex(0x000000); sm.map = phoneTex; sm.emissiveMap = phoneTex; sm.emissive.setHex(0xffffff); sm.needsUpdate = true; drawPhone(); }
  vm.root.add(vm.mGrip, vm.pGrip, vm.hands);
  vm.flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: flashTex(), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, color: 0xffd9a0 }));
  vm.flash.scale.set(0.25, 0.25, 1); vm.flash.visible = false; scene.add(vm.flash);
  buildBody();
  specter = new Specter();
}

// Pantalla del celular: SIN SEÑAL, hora, batería y estática cuando algo se acerca
const phoneCv = document.createElement('canvas'); phoneCv.width = 128; phoneCv.height = 256;
const phoneTex = new THREE.CanvasTexture(phoneCv); phoneTex.colorSpace = THREE.SRGBColorSpace;
let phoneT = 0;
function drawPhone() {
  const g = phoneCv.getContext('2d'), w = 128, h = 256, b = Math.max(0, Math.round(player.battery));
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#0e2230'); gr.addColorStop(1, '#020507'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.fillStyle = '#d6dee2'; g.font = 'bold 12px sans-serif'; g.textAlign = 'left'; g.fillText('SIN SEÑAL', 8, 18);
  g.strokeStyle = '#d6dee2'; g.lineWidth = 1.5; g.strokeRect(w - 34, 8, 24, 11); g.fillRect(w - 10, 11, 2, 5);
  g.fillStyle = b < 20 ? '#e0302a' : '#d6dee2'; g.fillRect(w - 32, 10, 20 * b / 100, 7);
  const base = G.level?.story ? 23 * 60 + 12 : 2 * 60 + 47, mins = (base + Math.floor(G.time / 12)) % 1440;
  const hh = Math.floor(mins / 60), mm = mins % 60, h12 = ((hh + 11) % 12) + 1;
  g.textAlign = 'center'; g.font = 'bold 34px sans-serif'; g.fillStyle = '#eef3f5'; g.fillText(`${h12}:${String(mm).padStart(2, '0')}`, w / 2, 104);
  g.font = '13px sans-serif'; g.fillStyle = '#9fb0b8'; g.fillText(hh >= 12 ? 'PM' : 'AM', w / 2, 124);
  g.font = '12px sans-serif'; g.fillStyle = b < 20 ? '#ff5a50' : '#9fb0b8'; g.fillText(`Batería ${b}%`, w / 2, 210);
  if (G.fear > 0.4) { // interferencia espectral
    for (let i = 0; i < 12 * G.fear; i++) { g.fillStyle = `rgba(${200 + Math.random() * 55},${Math.random() * 255},${Math.random() * 255},${0.15 + Math.random() * 0.4})`; g.fillRect(0, Math.random() * h, w, 1 + Math.random() * 6); }
    const img = g.getImageData(0, 0, w, h), d = img.data; for (let i = 0; i < d.length; i += 4) { const n = (Math.random() - 0.5) * 120 * G.fear; d[i] += n; d[i + 1] += n; d[i + 2] += n; } g.putImageData(img, 0, 0);
  }
  phoneTex.needsUpdate = true;
}
function buildBody() { // cuerpo en tercera persona según el género elegido
  if (soldier) scene.remove(soldier.root);
  soldier = M.makeSoldier({ female: settings.gender === 'mujer' }); scene.add(soldier.root);
  tpsGuns = { machete: M.makeMachete(), phone: M.makePhone() };
  tpsGuns.machete.rotation.x = -0.9; soldier.P.gunMount.add(tpsGuns.machete);
  tpsGuns.phone.rotation.set(-0.3, Math.PI, 0); soldier.P.phoneMount.add(tpsGuns.phone);
}
function makeRain() {
  const n = 2200, pos = new Float32Array(n * 6);
  for (let i = 0; i < n; i++) { const x = rand(-22, 22), y = rand(0, 16), z = rand(-22, 22); pos.set([x, y, z, x + 0.03, y + 0.55, z], i * 6); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const r = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0x6a7684, transparent: true, opacity: 0.16 }));
  r.frustumCulled = false; return r;
}

async function loadMission(idx) {
  G.missionIdx = idx; G.state = 'loading';
  if (document.pointerLockElement) document.exitPointerLock();
  const def = MISSIONS[idx];
  showScreen('loading'); $('load-title').textContent = def.title; $('load-bar').style.width = '5%';
  await new Promise((r) => setTimeout(r, 60));
  M.initMaterials(settings.quality);
  $('load-bar').style.width = '40%'; await new Promise((r) => setTimeout(r, 30));
  scene = new THREE.Scene(); renderPass.scene = scene;
  world.reset(); hitMeshes.length = 0;
  setupPersistent();
  const L = def.build({ scene, world, q: settings.quality, utils: { mergeGeometries }, renderer });
  G.level = L;
  world.ceiling = L.ceiling;
  scene.fog = new THREE.FogExp2(L.fog.color, L.fog.density);
  scene.background = new THREE.Color(L.fog.color);
  renderer.toneMappingExposure = L.exposure;
  horror.uniforms.sat.value = L.saturation ?? 1.08;
  hemi.intensity = L.hemi; moon.intensity = L.moon ? (L.moonI ?? 0.2) : 0;
  scene.add(moon.target);
  if (L.moonDir) moon.position.copy(L.moonDir).multiplyScalar(80);
  moon.castShadow = !!L.moonShadow;
  if (L.moonShadow) { const c = moon.shadow.camera; c.left = c.bottom = -34; c.right = c.top = 34; c.near = 1; c.far = 200; moon.shadow.mapSize.set(2048, 2048); moon.shadow.bias = -0.0006; moon.shadow.normalBias = 0.04; c.updateProjectionMatrix(); }
  rain = L.rain ? makeRain() : null; if (rain) scene.add(rain);
  $('load-bar').style.width = '75%'; await new Promise((r) => setTimeout(r, 30));
  nav.build(L.bounds);
  G.fixtures = L.fixtures.map((f, i) => ({ ...f, seed: Math.random() * 100, val: 1, flickT: 0, i, base: f.intensity, baseColor: new THREE.Color(f.color), glowBase: f.glow?.material?.emissiveIntensity }));
  G.power = L.fixtures.some((f) => f.power === false) ? 0 : 1;
  await preloadGLB();
  Enemy.nextId = 1; G.enemies = L.enemies.map((e) => new Enemy(e.type, e.x, e.z, e));
  G.lostT = 0; G.cadejoOn = false; G.loops = 0; G.deathCause = null; G.lastHit = null;
  for (const p of net.peers.values()) p.av = null;
  G.items = L.items.map((it) => { if (it.mesh) scene.add(it.mesh); return { ...it, done: false, progress: 0 }; });
  G.pickups = (L.pickups || []).map((p) => { if (p.type === 'ammo') p = { ...p, type: 'battery' }; const m = M.makePickup(p.type); m.position.set(p.x + rand(-0.6, 0.6), 0.15, p.z + rand(-0.6, 0.6)); scene.add(m); return { type: p.type, mesh: m, taken: false }; });
  G.triggers = L.triggers.map((t) => ({ ...t, fired: false }));
  Object.assign(player, { health: 100, stamina: 100, sanity: 100, battery: 100, flash: true, crouch: 0, vy: 0, dead: false, deathT: 0, reloadT: 0, fireCd: 0, recoil: 0, ads: 0, cur: 'machete', swingT: 0, yaw: L.spawn.yaw, pitch: 0 });
  G.sanct = L.sanctuaries || []; G.sanctOn = true; G.inSanct = null;
  player.pos.set(L.spawn.x, 0, L.spawn.z); player.vel.set(0, 0, 0);
  G.stats = { kills: 0, shots: 0, hits: 0, time: 0 };
  G.time = 0; G.blackout = 0; G.radioQ = []; G.radioT = 0; G.directorT = rand(25, 40); G.lightningT = rand(8, 15); G.stageIdx = -1; G.flowT = 0; G.gateOpen = 0;
  G.markersOverride = null;
  $('load-bar').style.width = '100%';
  updateCamera(0);
  renderer.compile(scene, camera);
  composer.render();
  // briefing
  $('brief-title').textContent = def.title; $('brief-place').textContent = def.place; $('brief-time').textContent = def.time;
  $('brief-text').textContent = L.intro.map((l) => l[1]).join(' ');
  $('brief-threats').textContent = def.threats || '';
  $('gender-pick').classList.toggle('hidden', !L.story); markGender();
  showScreen('briefing');
  G.state = 'briefing';
}

function startMission() {
  audio.init(); audio.startAmbient(G.level.ambient); audio.setReverb(G.level.reverb); audio.setVolume(settings.volume);
  for (const sd of G.level.sounds || []) audio.loopAt(sd.pos, sd.kind, sd.vol);
  hideScreens(); $('hud').classList.remove('hidden');
  G.state = 'playing';
  lockPointer();
  queueRadio(G.level.intro);
  nextStage();
  if (net.client) net.toHost({ t: 'sync' });
}

// ------------------------------------------------------------ Guion de misión
const api = {
  radio: (l) => queueRadio(l),
  legend: (t) => legend(t),
  scare: (k, o) => scare(k, o),
  spawnWave: (n) => { for (let i = 0; i < n; i++) spawnAtPoint(pick(['cadejo', 'chupacabras', 'llorona', 'cadejo', 'sombreron', 'siguanaba']), true); },
  power: (f) => { G.power = f; audio.buzz(0.8); },
  unlock: (id) => G.items.forEach((i) => { if (i.id === id) i.locked = false; }),
  altar: () => {
    const g = G.level.altarGlow; if (g) g.scale.set(4, 4, 1);
    G.fixtures.forEach((f) => { f.baseColor.set(0xff2a10); });
    audio.stinger(0.8); G.shake = 0.6;
  },
  openGate: () => { G.level.gateBox.off = true; G.gateOpen = 0.001; nav.build(G.level.bounds); audio.metal(G.level.gate.children[0].getWorldPosition(new V3())); },
};
function nextStage() {
  const L = G.level;
  if (G.stage?.onComplete) G.stage.onComplete(api);
  G.stageIdx++;
  if (net.host) net.send({ t: 'stage', idx: G.stageIdx });
  if (G.stageIdx >= L.stages.length) return winMission();
  const st = G.stage = L.stages[G.stageIdx];
  G.stageCount = 0; G.surviveT = st.time || 0; G.spawnT = 1;
  if (G.stageIdx > 0) { audio.objective(); flashObjective(); }
  const was = G.sanctOn; G.sanctOn = st.type !== 'survive';
  if (was && !G.sanctOn && G.sanct.length) { legend('Las velas se apagan... no hay refugio'); G.fixtures.forEach((f) => { if (f.flicker === 'candle') f.base *= 0.15; }); }
  if (!was && G.sanctOn) G.fixtures.forEach((f) => { if (f.flicker === 'candle') f.base = f.intensity; });
  st.onStart?.(api);
  updateObjectiveText();
}
// ------------------------------------------------------------ Historia: el Cadejo y el monte que te regresa al carro
function updateStory(dt) {
  const L = G.level; if (!L?.story) return;
  if (G.lostT > 0) {
    G.lostT += dt; horror.uniforms.black.value = Math.min(1, G.lostT / 1.4);
    if (G.lostT > 3.4 && !net.client) restartLoop();
    return;
  }
  const st = G.stage; if (!st?.cadejo || player.dead || net.client) return;
  if (!G.cadejoOn && player.pos.z < L.townGate + 6) { G.cadejoOn = true; legend('El Cadejo se levanta... y te sigue'); audio.growl(G.enemies.find((e) => e.follower)?.pos.clone().setY(0.8) || player.pos, 1.5); }
  if (!G.cadejoOn) return;
  const off = Math.abs(player.pos.x - L.roadX(player.pos.z));
  if (player.pos.z > L.townGate + 16 || off > 15) {
    G.lostT = 0.001; legend('Corriste hacia el monte... y el monte te tragó');
    audio.howl(behindPlayer(10)); audio.stinger(0.7); G.shake = 0.5;
    if (net.host) net.send({ t: 'loop' });
  }
}
function restartLoop(fromNet) { // el recorrido empieza de nuevo junto al carro
  const L = G.level;
  G.lostT = 0; G.cadejoOn = false; G.loops = (G.loops || 0) + 1;
  if (!net.client) {
    for (const e of G.enemies) { e.m.hit.forEach((h) => { const i = hitMeshes.indexOf(h); if (i >= 0) hitMeshes.splice(i, 1); }); e.remove(); }
    G.enemies = L.enemies.map((e) => new Enemy(e.type, e.x, e.z, e));
  }
  player.pos.set(L.spawn.x, 0, L.spawn.z); player.vel.set(0, 0, 0); player.yaw = L.spawn.yaw; player.pitch = 0;
  Object.assign(player, { health: 100, stamina: 100, sanity: Math.max(40, player.sanity - 10), battery: Math.max(player.battery, 60), dead: false });
  G.triggers.forEach((t) => (t.fired = false));
  G.stageIdx = -1; G.stage = null; nextStage(); void fromNet;
  horror.uniforms.black.value = 0;
  toast(`Vuelta ${G.loops + 1}`);
  queueRadio([['TÚ', 'No... otra vez el carro. Las intermitentes siguen encendidas.'], ['TÚ', 'Caminé en círculo. El monte me regresó.']]);
}
function updateObjectiveText() {
  const st = G.stage; if (!st) return;
  $('obj-text').textContent = st.type === 'survive' ? st.text(Math.ceil(G.surviveT)) : st.text(G.stageCount);
  $('obj-mission').textContent = MISSIONS[G.missionIdx].title;
}
function flashObjective() { const o = $('obj'); o.classList.remove('flash'); void o.offsetWidth; o.classList.add('flash'); }
function updateStage(dt) {
  const st = G.stage; if (!st) return;
  if (st.type === 'pass') {
    if (!net.client && targets(true).some((t) => t.pos.z < st.z)) nextStage();
  } else if (st.type === 'reach') {
    if (!net.client && targets(true).some((t) => Math.hypot(t.pos.x - st.pos.x, t.pos.z - st.pos.z) < st.r)) nextStage();
  } else if (st.type === 'survive') {
    const before = Math.ceil(G.surviveT);
    G.surviveT -= dt; G.spawnT -= dt;
    if (Math.ceil(G.surviveT) !== before) updateObjectiveText();
    const alive = G.enemies.filter((e) => e.state !== 'dead').length;
    if (G.spawnT <= 0 && alive < st.maxAlive) { G.spawnT = st.spawnEvery * rand(0.7, 1.3); spawnAtPoint(pick(st.types), true); }
    if (G.surviveT <= 0 && !net.client) nextStage();
  }
}
function collectItem(it, fromNet) {
  if (net.client && !fromNet) { if (!it.sent) { it.sent = true; net.toHost({ t: 'collect', i: G.items.indexOf(it) }); } return; }
  if (it.done) return;
  it.done = true;
  if (net.host) net.send({ t: 'item', i: G.items.indexOf(it) });
  if (it.mesh) scene.remove(it.mesh);
  if (it.extra) scene.remove(it.extra);
  audio.pickup();
  if (G.stage && G.stage.type === 'collect' && G.stage.item === it.id) {
    G.stageCount++;
    G.stage.onItem?.(api, G.stageCount, it);
    updateObjectiveText(); flashObjective();
    if (G.stageCount >= G.stage.need && !net.client) nextStage();
  }
}
function addEnemy(type, x, z, opts = {}) {
  if (net.client) return null;
  const e = new Enemy(type, x, z, opts); G.enemies.push(e); return e;
}
function spawnAtPoint(type, alert) {
  if (net.client) return null;
  const cands = G.level.spawnPoints.filter((p) => { const d = Math.hypot(p.x - player.pos.x, p.z - player.pos.z); return d > 12 && d < 45; });
  if (!cands.length) return;
  const camDir = camera.getWorldDirection(tmpV2);
  const hidden = cands.filter((p) => { const dx = p.x - player.pos.x, dz = p.z - player.pos.z, d = Math.hypot(dx, dz); return (dx * camDir.x + dz * camDir.z) / d < 0.2; });
  const p = pick(hidden.length ? hidden : cands);
  return addEnemy(type, p.x + rand(-0.5, 0.5), p.z + rand(-0.5, 0.5), { alert });
}

// ------------------------------------------------------------ Radio / subtítulos
let legendT = 0;
function legend(t) { const el = $('legend'); el.textContent = t; el.style.opacity = 1; clearTimeout(legendT); legendT = setTimeout(() => (el.style.opacity = 0), 2600); }
function queueRadio(lines) { for (const l of lines) G.radioQ.push(l); }
function updateRadio(dt) {
  G.radioT -= dt;
  if (G.radioT <= 0) {
    if (G.radioQ.length) {
      const [who, text] = G.radioQ.shift();
      $('subs').innerHTML = `<b>[${who}]</b> ${text}`; $('subs').style.opacity = 1;
      G.radioT = Math.max(3.2, text.length * 0.065);
      audio.radio();
    } else $('subs').style.opacity = 0;
  }
}

// ------------------------------------------------------------ Sustos y director de miedo
function behindPlayer(dist) {
  const f = camera.getWorldDirection(new V3()); f.y = 0; f.normalize();
  return player.pos.clone().addScaledVector(f, -dist).setY(1.5);
}
function aheadClear(maxD, minD = 6) {
  const f = camera.getWorldDirection(new V3()); f.y = 0; f.normalize();
  const o = player.pos.clone().setY(1.5);
  const t = world.raycast(o, f, maxD);
  if (t < minD) return null;
  return o.addScaledVector(f, t - 1.2);
}
function faceScare(withFace) {
  audio.stinger(1); G.shake = 1; G.damageFx = Math.max(G.damageFx, 0.3);
  if (withFace && !settings.reduceFlash) {
    const f = $('face'); f.classList.remove('hidden'); f.style.transform = `scale(${rand(1.0, 1.25)}) rotate(${rand(-6, 6)}deg)`;
    setTimeout(() => f.classList.add('hidden'), 200);
  }
}
function scare(kind, o = {}) {
  switch (kind) {
    case 'whisper': audio.whisper(behindPlayer(rand(1.5, 3)).add(new V3(rand(-2, 2), 0, rand(-2, 2)))); player.sanity -= 5; break;
    case 'footsteps': {
      for (let i = 0; i < 5; i++) setTimeout(() => { if (G.state === 'playing') audio.footstep(G.level.surface, 1.6, behindPlayer(6 - i)); }, i * 420);
      if (Math.random() < 0.5) setTimeout(() => { if (G.state === 'playing') { const p = behindPlayer(5); if (!nav.blocked[nav.idx(p.x, p.z)]) { const e = addEnemy('cadejo', p.x, p.z, { alert: true }); if (e) { e.mode = 'freeze'; e.modeT = 1.2; } audio.growl(p, 1.3); } } }, 2300);
      break;
    }
    case 'specterHall': { const p = aheadClear(18); if (p && !specter.active) { specter.show(p.x, p.z, 'stand', 4); audio.whisper(p, 1.2); } break; }
    case 'specterRush': { const p = aheadClear(14, 5); if (p && !specter.active) { specter.show(p.x, p.z, 'rush'); audio.scream(p, 1); } else faceScare(true); break; }
    case 'faceFlash': faceScare(true); player.sanity -= 15; break;
    case 'stinger': audio.stinger(0.8); G.shake = 0.4; break;
    case 'slam': audio.slam(behindPlayer(3)); G.shake = 0.5; player.sanity -= 5; break;
    case 'wail': { // "si se oye lejos, está cerca"
      audio.wail(null, 0.9, true); legend('«¡Aaaay, mis hijos!»'); player.sanity -= 6;
      if (Math.random() < 0.6) setTimeout(() => { if (G.state !== 'playing') return; const p = behindPlayer(rand(6, 9)); if (!nav.blocked[nav.idx(p.x, p.z)]) addEnemy('llorona', p.x, p.z, { rise: true }); }, 3000);
      break;
    }
    case 'scream': { const a = Math.random() * 6; audio.scream(new V3(player.pos.x + Math.cos(a) * 25, 2, player.pos.z + Math.sin(a) * 25), 1); break; }
    case 'lightsOut':
      audio.buzz(0.6); G.blackout = 7; player.flashFlicker = 1.4; player.sanity -= 8;
      setTimeout(() => { if (G.state === 'playing') scare('ambush', { count: 1, dist: 4 }); }, 3500);
      break;
    case 'ambush': {
      const n = o.count || 2;
      for (let i = 0; i < n; i++) {
        const p = behindPlayer(o.dist || 6).add(new V3(rand(-1.5, 1.5), 0, rand(-1.5, 1.5)));
        const t = tmpV.set(p.x, 0, p.z);
        if (nav.blocked[nav.idx(t.x, t.z)]) continue;
        addEnemy(Math.random() < 0.5 ? 'chupacabras' : 'cadejo', p.x, p.z, { alert: true });
      }
      audio.scream(behindPlayer(5), 1); G.shake = 0.3;
      break;
    }
    case 'riseGraves': {
      const graves = G.level.graves; if (!graves) return scare('ambush');
      const near = graves.filter((g) => { const d = Math.hypot(g.x - player.pos.x, g.z - player.pos.z); return d > 5 && d < 16 && !nav.blocked[nav.idx(g.x, g.z)]; });
      const n = Math.min(o.count || 3, near.length);
      for (let i = 0; i < n; i++) { const g = near.splice(Math.floor(Math.random() * near.length), 1)[0]; const e = addEnemy(Math.random() < 0.6 ? 'chupacabras' : 'llorona', g.x, g.z, { rise: true }); if (e) setTimeout(() => e.voice('alert'), i * 400); }
      if (n) { audio.stinger(0.6); G.shake = 0.3; }
      break;
    }
  }
}
function director(dt) {
  if (G.inSanct) return;
  G.directorT -= dt * (player.sanity < 35 ? 2 : 1);
  if (G.directorT > 0) return;
  G.directorT = rand(22, 45);
  const r = Math.random();
  if (G.level.story) { // en la historia las criaturas no aparecen de la nada: solo se escuchan
    if (r < 0.3) scare('whisper'); else if (r < 0.5) audio.wail(null, 0.7, true); else if (r < 0.65) audio.howl(behindPlayer(rand(25, 40))); else if (r < 0.8) scare('specterHall'); else player.flashFlicker = 1.2;
    return;
  }
  if (r < 0.18) scare('whisper');
  else if (r < 0.32) scare('wail');
  else if (r < 0.45) scare('footsteps');
  else if (r < 0.6) scare('scream');
  else if (r < 0.72) { audio.metal(behindPlayer(rand(8, 15))); }
  else if (r < 0.85) scare('specterHall');
  else player.flashFlicker = 1.2;
}

// ------------------------------------------------------------ Jugador
function respawn() {
  let p = G.level.spawn, bd = 1e9;
  for (const s of G.sanct) { const d = Math.hypot(s.x - player.pos.x, s.z - player.pos.z); if (d < bd) { bd = d; p = s; } }
  player.pos.set(p.x + rand(-0.8, 0.8), 0, p.z + rand(-0.8, 0.8)); player.vel.set(0, 0, 0);
  Object.assign(player, { dead: false, health: 60, sanity: 70, stamina: 100, deathT: 0 });
  horror.uniforms.black.value = 0; toast('Despiertas en tierra santa');
}
function hurtPlayer(n, from, src) {
  if (player.dead) return;
  if (src) G.lastHit = src;
  player.health -= n; G.damageFx = Math.min(1, G.damageFx + n / 30); G.shake = Math.max(G.shake, 0.45);
  audio.hurt(); audio.flesh(player.pos.clone().setY(1.3));
  blood.emit(player.pos.clone().setY(1.3), new V3(0, 1, 0), 1.5, 0x5a0000, 0.8, 12);
  if (player.health <= 0) killPlayer(src);
}
function killPlayer(cause) {
  G.deathCause = cause || G.lastHit || null;
  if (net.on) {
    player.dead = true; player.health = 0; player.deathT = 0; player.respawnT = 8;
    audio.stinger(0.6); legend('Caíste... reaparecerás en la iglesia'); sendState(true);
    return;
  }
  player.dead = true; player.health = 0; player.deathT = 0; G.state = 'dying';
  audio.stinger(0.6);
}
// santuarios: iglesias y capillas donde las criaturas no pueden entrar
function sanctAt(x, z, pad = 0) { if (!G.sanctOn) return null; for (const s of G.sanct) if (Math.hypot(x - s.x, z - s.z) < s.r + pad) return s; return null; }
const playerSafe = () => !!sanctAt(player.pos.x, player.pos.z);
const raycaster = new THREE.Raycaster();
// machete: tajo con preparación, golpe y recuperación; cuesta estamina
function swing() {
  if (player.swingT > 0 || player.stamina < 8) return;
  player.swingT = 0.62; player.swingHit = false; player.swingSide = -player.swingSide;
  player.stamina -= 10; G.stats.shots++;
}
function swingStrike() {
  audio.whoosh(player.pos.clone().setY(1.4));
  const origin = camera.getWorldPosition(new V3()), fwd = camera.getWorldDirection(new V3());
  let best = null, bd = 1e9;
  for (const e of G.enemies) {
    if (e.state === 'dead' || e.state === 'rise') continue;
    const c = tmpV3.copy(e.pos).setY(e.pos.y + (e.kind === 'cadejo' ? 0.8 : 1.1)), to = c.clone().sub(origin);
    const d = to.length(), reach = 2.3 + (e.cfg.r - 0.35);
    if (d > reach + 0.5) continue;
    to.divideScalar(d);
    const flat = Math.hypot(to.x, to.z) > 0 ? (to.x * fwd.x + to.z * fwd.z) / (Math.hypot(to.x, to.z) * Math.hypot(fwd.x, fwd.z)) : 1;
    if (flat < 0.5 || world.raycast(origin, to, d) < d - 0.4) continue;
    if (d < bd) { bd = d; best = { e, to, c }; }
  }
  if (best) {
    const { e, to, c } = best, crit = Math.random() < 0.22;
    const dmg = (e.type === 'cadejo_negro' ? 26 : 34) * (crit ? 1.7 : 1);
    const dir = to.clone().setY(0).normalize();
    let killed = false;
    if (net.client) net.toHost({ t: 'hit', nid: e.nid, dmg, crit, dx: dir.x, dz: dir.z });
    else killed = e.damage(dmg, crit ? 'head' : 'body', dir);
    G.stats.hits++; hitMarker(killed);
    audio.flesh(c); if (crit) audio.flesh(c);
    blood.emit(c, to.clone().multiplyScalar(2.5).setY(1.2), 1.6, 0x6a0000, 0.9, crit ? 18 : 10);
    G.shake = Math.max(G.shake, 0.25); player.recoil = 0.5;
    if (e.kind === 'llorona' && !killed) e.teleport?.(bd);
  } else {
    const t = world.raycast(origin, fwd, 2.1);
    if (t < 2.1) { const p = origin.clone().addScaledVector(fwd, t - 0.03); sparks.emit(p, fwd.clone().multiplyScalar(-1.5), 1.2, 0xffc070, 0.25, 6); audio.metal(p); G.shake = Math.max(G.shake, 0.15); }
  }
  for (const e of G.enemies) if (e.state !== 'dead' && e.pos.distanceTo(player.pos) < 10) { e.alert = true; e.lastSeen.copy(player.pos); }
}
function hitMarker(kill) { const h = $('hitmarker'); h.className = kill ? 'kill' : 'hit'; void h.offsetWidth; h.classList.add('show'); }

function updatePlayer(dt) {
  if (player.dead) {
    if (net.on) {
      player.deathT += dt; player.respawnT -= dt;
      horror.uniforms.black.value = player.respawnT > 1 ? Math.min(0.85, player.deathT * 0.4) : 0;
      if (player.respawnT <= 0) respawn();
    }
    return;
  }
  // estamina / agacharse / correr
  const moving = keys.KeyW || keys.KeyA || keys.KeyS || keys.KeyD;
  const crouching = keys.ControlLeft || keys.KeyC;
  player.crouch = lerp(player.crouch, crouching ? 1 : 0, Math.min(1, dt * 10));
  const sprint = keys.ShiftLeft && moving && player.stamina > 1 && !crouching && keys.KeyW;
  player.stamina = clamp(player.stamina + (sprint ? -16 : player.swingT > 0 ? 0 : 15) * dt, 0, 100);
  const speed = sprint ? 6.6 : crouching ? 1.7 : 3.5; player.sprint = sprint;
  const fwd = tmpV.set(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));
  const right = tmpV2.set(Math.cos(player.yaw), 0, -Math.sin(player.yaw));
  const wish = new V3();
  if (keys.KeyW) wish.add(fwd); if (keys.KeyS) wish.sub(fwd); if (keys.KeyD) wish.add(right); if (keys.KeyA) wish.sub(right);
  if (wish.lengthSq()) wish.normalize().multiplyScalar(speed);
  player.vel.lerp(wish, Math.min(1, dt * (player.onGround ? 10 : 2)));
  player.pos.addScaledVector(player.vel, dt);
  // salto y gravedad
  if (keys.Space && player.onGround && !crouching) { player.vy = 4.6; player.onGround = false; }
  player.vy -= 13 * dt; player.pos.y += player.vy * dt;
  if (player.pos.y <= 0) { if (!player.onGround && player.vy < -3) audio.footstep(G.level.surface, 1.3); player.pos.y = 0; player.vy = 0; player.onGround = true; }
  world.resolve(player.pos, 0.35, player.pos.y, player.pos.y + 1.7);
  // pasos
  const hs = Math.hypot(player.vel.x, player.vel.z);
  if (player.onGround && hs > 0.5) {
    player.bob += dt * hs * 2.3;
    player.stepAcc += hs * dt;
    const stride = sprint ? 2.0 : 1.6;
    if (player.stepAcc > stride) {
      player.stepAcc = 0;
      audio.footstep(G.level.surface, crouching ? 0.35 : sprint ? 1.3 : 0.9);
      const loud = crouching ? 0 : sprint ? 11 : 5;
      for (const e of G.enemies) if (!e.alert && e.state !== 'dead' && e.pos.distanceTo(player.pos) < loud) { e.alert = true; }
    }
  }
  // armas
  if (mouseDown && G.state === 'playing') swing();
  if (player.swingT > 0) { player.swingT -= dt; if (!player.swingHit && player.swingT < 0.4) { player.swingHit = true; swingStrike(); } }
  player.ads = 0;
  player.recoil = Math.max(0, player.recoil - dt * 5);
  // iglesias: refugio, curación y recarga lenta del celular
  const sa = sanctAt(player.pos.x, player.pos.z);
  if (sa !== G.inSanct) {
    if (sa) { legend(sa.name.toUpperCase()); toast('REFUGIO: aquí no pueden entrar'); audio.objective(); }
    else if (G.inSanct) toast('Saliste del refugio');
    G.inSanct = sa;
  }
  if (sa) { player.health = Math.min(100, player.health + 6 * dt); player.sanity = Math.min(100, player.sanity + 9 * dt); player.battery = Math.min(100, player.battery + 1.5 * dt); }
  // linterna
  if (player.flash) player.battery = Math.max(0, player.battery - dt * 0.45);
  player.flashFlicker = Math.max(0, player.flashFlicker - dt);
  // cordura
  let lit = player.flash && player.battery > 0;
  if (!lit) for (const f of G.fixtures) if (f.val > 0.4 && f.pos.distanceTo(player.pos) < f.distance * 0.45) { lit = true; break; }
  player.sanity = clamp(player.sanity + (lit ? 0.5 : -1.4) * dt, 0, 100);
  if (player.sanity <= 0) { player.health -= 1.5 * dt; if (player.health <= 0) killPlayer(); }
  // recolectar
  for (const p of G.pickups) {
    if (p.taken) continue;
    p.mesh.rotation.y += dt; p.mesh.position.y = 0.2 + Math.sin(G.time * 2 + p.mesh.position.x) * 0.05;
    if (p.mesh.position.distanceTo(tmpV.copy(player.pos).setY(0.2)) < 1.3) {
      let ok = false;
      if (p.type === 'health' && player.health < 100) { player.health = Math.min(100, player.health + 40); ok = true; }
      if (p.type === 'battery' && player.battery < 95) { player.battery = Math.min(100, player.battery + 45); ok = true; }
      if (ok) { p.taken = true; scene.remove(p.mesh); audio.pickup(); toast({ health: '+40 SALUD', battery: '+BATERÍA CELULAR' }[p.type]); }
    }
  }
  // interacción
  let best = null, bd = 1e9;
  for (const it of G.items) {
    if (it.done || it.locked || it.sent) continue;
    if (it.mesh) { it.mesh.rotation.y += dt * 1.5; it.mesh.position.y = it.pos.y + Math.sin(G.time * 2) * 0.05; }
    const d = Math.hypot(it.pos.x - player.pos.x, it.pos.z - player.pos.z);
    if (d < (it.static ? 2.3 : 1.9) && d < bd) { bd = d; best = it; }
  }
  const pr = $('prompt'), pb = $('progress');
  if (best) {
    pr.textContent = best.hold ? best.label : `[E] ${best.label}`; pr.style.opacity = 1;
    if (best.hold) {
      if (keys.KeyE) {
        best.progress += dt; pb.style.opacity = 1; pb.firstElementChild.style.width = `${(best.progress / best.hold) * 100}%`;
        if (Math.random() < dt * 2) for (const e of G.enemies) if (e.state !== 'dead' && e.pos.distanceTo(player.pos) < 30) e.alert = true;
        if (best.progress >= best.hold) { pb.style.opacity = 0; collectItem(best); }
      } else { best.progress = Math.max(0, best.progress - dt * 0.5); pb.style.opacity = best.progress > 0 ? 0.5 : 0; pb.firstElementChild.style.width = `${(best.progress / best.hold) * 100}%`; }
    } else if (ePressed) collectItem(best);
  } else { pr.style.opacity = 0; pb.style.opacity = 0; }
  ePressed = false;
}

const camTarget = new V3(), aimPoint = new V3();
function updateCamera(dt) {
  const eye = lerp(1.65, 1.05, player.crouch);
  const shake = G.shake * G.shake;
  const sx = (Math.random() - 0.5) * shake * 0.08, sy = (Math.random() - 0.5) * shake * 0.08;
  const bobY = Math.sin(player.bob * 2) * 0.035 * (1 - player.ads * 0.8), bobX = Math.cos(player.bob) * 0.025 * (1 - player.ads * 0.8);
  const pitch = player.pitch + player.recoil * 0.06 + sy;
  camera.rotation.set(pitch, player.yaw + sx, player.dead ? Math.min(1.2, player.deathT * 1.5) : 0);
  if (player.view === 'fps' || player.dead) {
    camera.position.set(player.pos.x, player.pos.y + (player.dead ? Math.max(0.25, eye - player.deathT * 2) : eye) + bobY, player.pos.z);
    camera.position.x += Math.cos(player.yaw) * bobX; camera.position.z -= Math.sin(player.yaw) * bobX;
  } else {
    camTarget.set(player.pos.x, player.pos.y + eye - 0.05, player.pos.z);
    const off = new V3(lerp(0.65, 0.5, player.ads), 0.2, lerp(2.6, 1.3, player.ads)).applyEuler(new THREE.Euler(pitch, player.yaw, 0, 'YXZ'));
    const len = off.length(); off.divideScalar(len);
    const t = world.raycast(camTarget, off, len + 0.3);
    camera.position.copy(camTarget).addScaledVector(off, Math.max(0.3, Math.min(len, t - 0.25)));
  }
  const fov = lerp(settings.fov, settings.fov * 0.72, player.ads);
  if (Math.abs(camera.fov - fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); }
  camera.updateMatrixWorld();
}

function updateViewModel(dt) {
  const fps = player.view === 'fps' && !player.dead;
  vm.root.visible = fps;
  soldier.root.visible = !fps && !player.dead;
  const hs = Math.hypot(player.vel.x, player.vel.z), run = keys.ShiftLeft && hs > 4;
  const bx = Math.cos(player.bob) * (run ? 0.03 : 0.012), by = Math.abs(Math.sin(player.bob)) * (run ? 0.035 : 0.012);
  vm.root.position.set(bx, by - (run ? 0.03 : 0), 0);
  // machete: reposo -> preparación (atrás, arriba) -> tajo diagonal -> recuperación
  const S = player.swingT, side = player.swingSide;
  // en el marco de mHold: +y = hoja, +z = antebrazo. reposo: hoja arriba-adelante, como en la referencia
  const RP = new V3(0.21, -0.165, -0.38), RR = [-0.45, 0.75, -0.05];
  let mp = RP.clone(), mr = new THREE.Euler(RR[0], RR[1], RR[2], 'YXZ');
  if (S > 0) {
    const t = 1 - S / 0.62;
    const WP = new V3(0.26 * side, -0.02, -0.28), WR = [0.5, 0.7 + 0.3 * side, -0.5 * side];   // preparación: hoja atrás sobre el hombro
    const XP = new V3(-0.2 * side, -0.28, -0.42), XR = [-1.6, 0.7 - 0.5 * side, 1.1 * side];  // tajo diagonal hacia abajo
    const mix = (A, B, k) => mr.set(lerp(A[0], B[0], k), lerp(A[1], B[1], k), lerp(A[2], B[2], k));
    if (t < 0.32) { const k = t / 0.32, e = k * k * (3 - 2 * k); mp.lerp(WP, e); mix(RR, WR, e); }
    else if (t < 0.55) { const k = (t - 0.32) / 0.23; mp.copy(WP).lerp(XP, k); mp.z -= Math.sin(k * Math.PI) * 0.12; mix(WR, XR, k); }
    else { const k = (t - 0.55) / 0.45, e = k * k * (3 - 2 * k); mp.copy(XP).lerp(RP, e); mix(XR, RR, e); }
  }
  if (run && S <= 0) { mp.y -= 0.06; mr.x -= 0.35; }
  vm.mGrip.position.lerp(mp, Math.min(1, dt * (S > 0 ? 30 : 12)));
  vm.mGrip.quaternion.slerp(new THREE.Quaternion().setFromEuler(mr), Math.min(1, dt * (S > 0 ? 30 : 12)));
  // celular: levantado, con temblor de nervios (más cuando hay miedo)
  const trem = (0.0015 + G.fear * 0.004) * (Math.random() - 0.5);
  vm.pGrip.position.set(-0.15 + trem, -0.14 + (run ? -0.05 : 0) + trem, -0.34);
  vm.pGrip.rotation.set(-0.28 + (run ? 0.35 : 0), 0.38, 0.1);
  M.mats().screen.emissiveIntensity = player.battery > 0 ? 0.35 + player.battery / 400 : 0.02;
  phoneT -= dt; if (phoneT <= 0) { phoneT = G.fear > 0.4 ? 0.08 : 0.5; drawPhone(); }
  muzzleLight.intensity = 0;
  // soldado en tercera persona
  if (!fps) {
    const s = soldier;
    s.root.position.copy(player.pos); s.root.rotation.y = player.yaw + Math.PI;
    const a = Math.sin(player.bob) * Math.min(1, hs / 3) * 0.7;
    s.P.lHip.rotation.x = a; s.P.rHip.rotation.x = -a;
    s.P.lKn.rotation.x = Math.max(0, -a) * 1.2; s.P.rKn.rotation.x = Math.max(0, a) * 1.2;
    s.P.arms.rotation.x = player.pitch * -1 * 0.6 + (player.swingT > 0 ? Math.sin((1 - player.swingT / 0.62) * Math.PI * 2) * 0.8 : 0);
    s.P.hips.position.y = lerp(0.95, 0.6, player.crouch) + Math.abs(Math.sin(player.bob)) * 0.03;
    s.P.lKn.rotation.x += player.crouch * 1.2; s.P.rKn.rotation.x += player.crouch * 1.2; s.P.lHip.rotation.x -= player.crouch * 0.9; s.P.rHip.rotation.x -= player.crouch * 0.9;
  }
}

function updateFlashlight(dt) {
  const fwd = camera.getWorldDirection(tmpV);
  const camPos = camera.getWorldPosition(tmpV2);
  const t = world.raycast(camPos, fwd, 40);
  aimPoint.copy(camPos).addScaledVector(fwd, Math.min(t, 40));
  if (player.view === 'fps' || player.dead) {
    const right = tmpV3.set(Math.cos(player.yaw), 0, -Math.sin(player.yaw));
    flashlight.position.copy(camPos).addScaledVector(right, -0.17).addScaledVector(fwd, 0.45).add(new V3(0, -0.1, 0));
  } else {
    flashlight.position.set(player.pos.x, player.pos.y + lerp(1.4, 0.95, player.crouch), player.pos.z).addScaledVector(fwd, 0.45);
    flashlight.position.x -= Math.cos(player.yaw) * 0.2; flashlight.position.z += Math.sin(player.yaw) * 0.2;
  }
  flashlight.target.position.copy(aimPoint);
  // luz de relleno muy tenue para que el arma / el soldado no sean una silueta negra
  if (player.view === 'fps') { fillLight.position.copy(camPos).add(new V3(0, 0.25, 0)); fillLight.distance = 1.2; fillLight.intensity = 0.35; }
  else { fillLight.position.copy(camera.position).add(new V3(0, 0.6, 0)); fillLight.distance = 4.5; fillLight.intensity = 1.2; }
  let on = player.flash && player.battery > 0 && G.state !== 'dying';
  let k = 1;
  if (player.battery < 15) k = Math.random() < 0.08 ? 0.1 : 0.55 + player.battery / 40;
  if (player.flashFlicker > 0) k = Math.random() < 0.5 ? 0 : 0.4;
  const I = on ? 48 * k * clamp(t / 4, 0.3, 1) : 0; // adaptación: evita quemar superficies muy cercanas
  flashlight.intensity = I;
  // luz rebotada en la superficie iluminada (simula iluminación indirecta)
  flashBounce.position.copy(aimPoint).addScaledVector(fwd, -0.6);
  flashBounce.intensity = on ? k * clamp(1.2 - t / 30, 0, 1) * 1.3 : 0;
}

// ------------------------------------------------------------ Iluminación: luces de escenario con parpadeo
let poolT = 0;
function updateFixtures(dt) {
  const T = G.time;
  G.blackout = Math.max(0, G.blackout - dt);
  for (const f of G.fixtures) {
    let v = 1;
    const powered = f.power === false ? (f.i % 3) / 3 < G.power || G.power >= 1 : true;
    if (f.power === false && !powered) {
      // iluminación de emergencia roja tenue
      v = f.i % 3 === 0 ? 0.25 + 0.1 * Math.sin(T * 2 + f.seed) : 0;
      f.curColor = 0xff1808;
    } else {
      f.curColor = null;
      if (f.flicker === 'fluor') {
        f.flickT -= dt;
        if (f.flickT < -rand(3, 12)) f.flickT = rand(0.2, 1.2);
        if (f.flickT > 0) { v = Math.random() < 0.45 ? 0.05 : 1; if (Math.random() < dt * 4 && f.pos.distanceTo(player.pos) < 8) audio.buzz(0.1); }
      } else if (f.flicker === 'broken') {
        const n = Math.sin(T * 13 + f.seed) * Math.sin(T * 3.7 + f.seed * 2);
        v = n > 0.75 ? 1 : n > 0.6 ? 0.3 : 0.02;
      } else if (f.flicker === 'candle') v = 0.75 + Math.sin(T * 9 + f.seed) * 0.08 + Math.sin(T * 23 + f.seed) * 0.06 + Math.random() * 0.08;
      else if (f.flicker === 'flare') v = 0.8 + Math.random() * 0.25;
      else if (f.flicker === 'blink') v = (T * 1.6) % 1 < 0.5 ? 1 : 0.02;
      else if (f.flicker === 'steady') v = 0.94 + Math.sin(T * 31 + f.seed) * 0.03;
    }
    if (G.blackout > 0) v = G.blackout < 0.6 ? v * Math.random() : 0;
    f.val = v;
    const g = f.glow;
    if (g) {
      if (g.isSprite) g.material.opacity = Math.min(1, v);
      else if (g.material && g.material.emissiveIntensity !== undefined && f.glowBase !== undefined) { g.material.emissiveIntensity = f.glowBase * v; if (f.curColor) g.material.emissive.setHex(f.curColor); else g.material.emissive.setHex(0xd8f0ff); }
      else g.scale.setScalar(0.6 + v * 0.5);
    }
  }
  poolT -= dt;
  if (poolT <= 0) {
    poolT = 0.25;
    const sorted = G.fixtures.filter((f) => f.val > 0.01 || f.flicker === 'fluor').sort((a, b) => a.pos.distanceToSquared(player.pos) - b.pos.distanceToSquared(player.pos));
    lightPool.forEach((l, i) => { l.userData.f = sorted[i] || null; });
  }
  for (const l of lightPool) {
    const f = l.userData.f;
    if (!f) { l.intensity = 0; continue; }
    l.position.copy(f.pos); l.distance = f.distance;
    if (f.curColor) l.color.setHex(f.curColor); else l.color.copy(f.baseColor);
    l.intensity = f.base * f.val;
  }
}

// ------------------------------------------------------------ Clima
function updateWeather(dt) {
  if (rain) {
    rain.position.set(player.pos.x, 0, player.pos.z);
    const p = rain.geometry.attributes.position.array;
    for (let i = 0; i < p.length; i += 6) {
      p[i + 1] -= 17 * dt; p[i + 4] -= 17 * dt; p[i] += 1.5 * dt; p[i + 3] += 1.5 * dt;
      if (p[i + 1] < 0) { const x = rand(-22, 22), z = rand(-22, 22), y = 16 + Math.random() * 2; p[i] = x; p[i + 1] = y; p[i + 2] = z; p[i + 3] = x + 0.03; p[i + 4] = y + 0.55; p[i + 5] = z; }
    }
    rain.geometry.attributes.position.needsUpdate = true;
  }
  if (G.level.lightning) {
    G.lightningT -= dt;
    if (G.lightningT <= 0) {
      G.lightningT = rand(14, 32);
      const strong = !settings.reduceFlash;
      G.flashT = 0.18; G.flashSeq = strong ? [3.5, 0, 2.5, 0, 1.5] : [0.9];
      audio.thunder(rand(0.3, 2.2), rand(0.7, 1.2));
      if (Math.random() < 0.4 && !specter.active) { const p = aheadClear(30, 12); if (p) specter.show(p.x, p.z, 'reveal'); }
    }
    if (G.flashT > 0) {
      G.flashT -= dt;
      const seq = G.flashSeq, idx = Math.min(seq.length - 1, Math.floor((1 - G.flashT / 0.18) * seq.length));
      moon.intensity = (G.level.moonI ?? 0.2) + seq[idx] * 1.2; hemi.intensity = G.level.hemi + seq[idx] * 0.15;
    } else { moon.intensity = G.level.moonI ?? 0.2; hemi.intensity = G.level.hemi; }
  }
  if (G.level.curtains) G.level.curtains.forEach((c, i) => { c.rotation.z = Math.sin(G.time * 0.8 + i) * 0.03; });
  if (G.gateOpen > 0 && G.gateOpen < 1) { G.gateOpen = Math.min(1, G.gateOpen + dt * 0.4); G.level.gate.position.y = G.gateOpen * (G.level.ceiling - 0.3); }
}

// ------------------------------------------------------------ HUD
const markerEls = [];
let toastT = 0;
function toast(t) { const el = $('toast'); el.textContent = t; el.style.opacity = 1; toastT = 1.6; }
function updateHUD(dt) {
  $('hp-bar').style.width = `${Math.max(0, player.health)}%`;
  $('st-bar').style.width = `${player.stamina}%`;
  $('sa-bar').style.width = `${player.sanity}%`;
  $('bat-bar').style.width = `${player.battery}%`;
  $('bat-bar').style.background = player.battery < 15 ? '#a33' : '#cfc9a8';
  $('ammo').innerHTML = `${Math.round(player.battery)}<small>%</small>`;
  $('wname').textContent = 'MACHETE · CELULAR';
  $('ammo').classList.toggle('low', player.battery < 15);
  $('reload-hint').style.opacity = G.inSanct ? 1 : player.stamina < 10 ? 1 : 0;
  $('reload-hint').textContent = G.inSanct ? 'EN REFUGIO' : 'SIN ALIENTO';
  $('crosshair').style.opacity = 0.5;
  $('crosshair').style.setProperty('--gap', `${5 + Math.hypot(player.vel.x, player.vel.z)}px`);
  $('view-ind').textContent = player.view === 'fps' ? '1ª PERSONA [V]' : '3ª PERSONA [V]';
  $('sanity-warn').style.opacity = player.sanity < 25 ? 0.6 + Math.sin(G.time * 5) * 0.4 : 0;
  if (toastT > 0) { toastT -= dt; if (toastT <= 0) $('toast').style.opacity = 0; }
  // marcadores de objetivo (estilo militar)
  const targets = [];
  const st = G.stage;
  if (st?.type === 'collect') G.items.forEach((it) => { if (!it.done && !it.locked && it.id === st.item) targets.push(it.pos); });
  if ((st?.type === 'reach' || st?.type === 'pass') && st.pos) targets.push(new V3(st.pos.x, 1, st.pos.z));
  const wrap = $('markers');
  while (markerEls.length < targets.length) { const d = document.createElement('div'); d.className = 'marker'; d.innerHTML = '<i></i><span></span>'; wrap.appendChild(d); markerEls.push(d); }
  markerEls.forEach((el, i) => {
    const t = targets[i];
    if (!t) { el.style.display = 'none'; return; }
    el.style.display = 'block';
    const p = tmpV.copy(t).setY(t.y + 0.8).project(camera);
    let x = p.x, y = p.y;
    if (p.z > 1) { x = -x; y = -y; }
    const off = p.z > 1 || Math.abs(x) > 0.95 || Math.abs(y) > 0.9;
    if (off) { const m = Math.max(Math.abs(x) / 0.92, Math.abs(y) / 0.85); x /= m; y /= m; }
    el.style.transform = `translate(${(x * 0.5 + 0.5) * innerWidth}px, ${(-y * 0.5 + 0.5) * innerHeight}px)`;
    el.lastElementChild.textContent = `${Math.round(Math.hypot(t.x - player.pos.x, t.z - player.pos.z))} m`;
    el.classList.toggle('edge', off);
  });
}

// ------------------------------------------------------------ Bucle principal
let last = performance.now();
let hbT = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  const pl = G.state === 'playing'; if (pl !== frame.pl) { frame.pl = pl; document.body.classList.toggle('playing', pl); }
  if (!G.level) return;
  horror.uniforms.time.value = now / 1000;
  if (G.state === 'playing' || G.state === 'dying' || (net.on && G.state === 'paused')) {
    G.time += dt; G.stats.time += dt; M.creatureTime.value = G.time;
    if (G.state === 'playing') { updatePlayer(dt); updateStage(dt); director(dt); updateRadio(dt); }
    if (G.state === 'dying') {
      player.deathT += dt;
      horror.uniforms.black.value = Math.min(0.85, player.deathT * 0.4);
      if (player.deathT > 2.4) gameOver();
    }
    if (G.state !== 'dying' || player.deathT < 3) {
      G.flowT -= dt;
      if (G.flowT <= 0 && !net.client) { G.flowT = 0.35; nav.flow(targets().map((t) => [t.pos.x, t.pos.z])); }
      for (const e of G.enemies) e.update(dt);
      updateNet(dt);
      G.enemies = G.enemies.filter((e) => !e.removed);
      specter.update(dt);
    }
    // disparadores de sustos
    for (const t of G.triggers) if (!t.fired && Math.hypot(t.x - player.pos.x, t.z - player.pos.z) < t.r) { t.fired = true; scare(t.kind); }
    updateFixtures(dt); updateWeather(dt);
    if (G.level.update) { G.level.update(dt, { player, camera, moon, time: G.time }); if (moon.castShadow) { moon.target.position.set(player.pos.x, 0, player.pos.z); moon.position.copy(G.level.moonDir).multiplyScalar(80).add(moon.target.position); } }
    if (G.state === 'playing') updateStory(dt);
    blood.update(dt); sparks.update(dt); dust.update(dt);
    updateCamera(dt); updateViewModel(dt); updateFlashlight(dt);
    // miedo: proximidad de criaturas, salud y cordura
    let prox = 0;
    for (const e of G.enemies) { if (e.state === 'dead') continue; const d = e.pos.distanceTo(player.pos); prox = Math.max(prox, clamp(1 - (d - 2) / 16, 0, 1) * (e.alert ? 1 : 0.4)); }
    const fearT = Math.max(prox, (1 - player.health / 100) * 0.7, (1 - player.sanity / 100) * 0.75, G.blackout > 0 ? 0.6 : 0, specter.active ? 0.8 : 0);
    G.fear = lerp(G.fear, fearT, Math.min(1, dt * 2));
    audio.setFear(G.fear);
    G.hbT -= dt;
    if (G.hbT <= 0 && G.fear > 0.22) { audio.heartbeat((G.fear - 0.15) * 1.1); G.hbT = lerp(1.05, 0.4, G.fear); }
    G.breathT -= dt;
    if (G.breathT <= 0 && (player.stamina < 35 || G.fear > 0.7)) { audio.breath(player.stamina < 35 ? 1 : 0.6); G.breathT = 1.4; }
    G.shake = Math.max(0, G.shake - dt * 1.8);
    G.damageFx = Math.max(0, G.damageFx - dt * 0.6);
    horror.uniforms.fear.value = G.fear;
    horror.uniforms.damage.value = Math.max(G.damageFx, player.health < 30 ? 0.25 + Math.sin(G.time * 4) * 0.1 : 0);
    horror.uniforms.warp.value = player.sanity < 35 ? (35 - player.sanity) / 35 : 0;
    const up = new V3(0, 1, 0).applyQuaternion(camera.quaternion);
    audio.updateListener(camera.position, camera.getWorldDirection(tmpV), up);
    if (G.state === 'playing') updateHUD(dt);
  }
  composer.render();
}
requestAnimationFrame(frame);

// ------------------------------------------------------------ Entrada
function lockPointer() {
  if (G.pointerFallback) return;
  try { const r = canvas.requestPointerLock(); if (r && r.catch) r.catch(() => { G.pointerFallback = true; }); } catch (e) { G.pointerFallback = true; }
}
document.addEventListener('pointerlockerror', () => { G.pointerFallback = true; });
document.addEventListener('pointerlockchange', () => {
  if (!document.pointerLockElement && G.state === 'playing' && !G.pointerFallback) pause();
});
addEventListener('mousemove', (e) => {
  if (G.state !== 'playing' || player.dead) return;
  if (!document.pointerLockElement && !G.pointerFallback) return;
  if (Math.abs(e.movementX) > 250 || Math.abs(e.movementY) > 250) return; // descarta saltos espurios del navegador
  const s = 0.0022 * settings.sens * (1 - player.ads * 0.4);
  player.yaw -= e.movementX * s; player.pitch = clamp(player.pitch - e.movementY * s, -1.45, 1.45);
});
canvas.addEventListener('mousedown', (e) => {
  if (G.state !== 'playing') return;
  if (!document.pointerLockElement && !G.pointerFallback) { lockPointer(); return; }
  if (e.button === 0) mouseDown = true; if (e.button === 2) mouseRight = true;
});
addEventListener('mouseup', (e) => { if (e.button === 0) mouseDown = false; if (e.button === 2) mouseRight = false; });
addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (G.state === 'briefing' && (e.code === 'Enter' || e.code === 'Space')) { startMission(); return; }
  if (G.state !== 'playing') return;
  if (e.code === 'KeyE') ePressed = true;
  if (e.code === 'KeyF') { player.flash = !player.flash; audio.click(); }
  if (e.code === 'KeyV') player.view = player.view === 'fps' ? 'tps' : 'fps';
  if (e.code === 'Escape' && G.pointerFallback) pause();
  if (['Space', 'ControlLeft', 'Tab'].includes(e.code)) e.preventDefault();
});
addEventListener('keyup', (e) => { keys[e.code] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; mouseDown = mouseRight = false; });

// ------------------------------------------------------------ Cooperativo en Wi-Fi local
const MODES = ['stalk', 'freeze', 'burst'], STATES = ['idle', 'rise', 'hunt', 'dead'], TYPES = Object.keys(ETYPES);
let netT = 0, esT = 0;
// jugadores vivos en esta misión (el local y los remotos)
function targets(all) {
  const out = [];
  if (!player.dead || all) out.push(player);
  if (net.on) for (const p of net.peers.values()) if (p.pos && (!p.dead || all) && p.mis === G.missionIdx) out.push(p);
  if (!out.length) out.push(player);
  return out;
}
function sendState(now) {
  if (!net.on || !G.level) return;
  net.send({ t: 'p', mis: G.missionIdx, x: +player.pos.x.toFixed(2), y: +player.pos.y.toFixed(2), z: +player.pos.z.toFixed(2), yaw: +player.yaw.toFixed(3), pitch: +player.pitch.toFixed(3),
    fl: player.flash && player.battery > 0 ? 1 : 0, cr: +player.crouch.toFixed(2), sw: player.swingT > 0 ? 1 : 0, hp: Math.round(player.health), dead: player.dead ? 1 : 0, now: now ? 1 : 0 });
}
function makeAvatar(p) {
  const s = M.makeSoldier();
  const mach = M.makeMachete(); mach.rotation.x = -0.9; s.P.gunMount.add(mach);
  const ph = M.makePhone(); ph.rotation.set(-0.3, Math.PI, 0); s.P.phoneMount.add(ph);
  const light = new THREE.SpotLight(0xe4f0ff, 0, 24, 0.78, 0.9, 1.6); scene.add(light, light.target);
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64;
  const g = cv.getContext('2d'); g.font = 'bold 30px Georgia'; g.textAlign = 'center'; g.fillStyle = '#cfe6ee'; g.shadowColor = '#000'; g.shadowBlur = 8; g.fillText(p.name, 128, 42);
  const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false, opacity: 0.8 }));
  tag.scale.set(1.2, 0.3, 1); tag.position.y = 2.05; s.root.add(tag);
  scene.add(s.root);
  return { s, light, bob: 0, swing: 0, last: new V3() };
}
function updateNet(dt) {
  if (!net.on) return;
  netT -= dt; if (netT <= 0) { netT = 0.066; sendState(); }
  // anfitrión: estado de las criaturas ~10 Hz
  if (net.host) {
    esT -= dt;
    if (esT <= 0) {
      esT = 0.1;
      net.send({ t: 'es', mis: G.missionIdx, sv: +G.surviveT.toFixed(1), e: G.enemies.filter((e) => !e.removed).map((e) => [e.nid, TYPES.indexOf(e.type), +e.pos.x.toFixed(2), +e.pos.y.toFixed(2), +e.pos.z.toFixed(2), +e.yaw.toFixed(2), Math.max(0, MODES.indexOf(e.mode)), e.alert ? 1 : 0, +(e.attackT || 0).toFixed(2), +Math.max(0, e.stagger).toFixed(2), Math.max(0, STATES.indexOf(e.state))]) });
      // ¿cayeron todos?
      if (player.dead && targets(true).every((t) => t.dead)) { net.send({ t: 'wipe' }); gameOver(); }
    }
  }
  // avatares de los compañeros
  for (const p of net.peers.values()) {
    if (!p.pos || p.mis !== G.missionIdx) { if (p.av) p.av.s.root.visible = false; continue; }
    if (!p.av) p.av = makeAvatar(p);
    const a = p.av, r = a.s.root, P = a.s.P;
    r.visible = true;
    r.position.lerp(p.pos, Math.min(1, dt * 12));
    let dy = p.yaw + Math.PI - r.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); r.rotation.y += dy * Math.min(1, dt * 12);
    const hs = a.last.distanceTo(r.position) / Math.max(dt, 1e-4); a.last.copy(r.position);
    a.bob += dt * Math.min(hs, 7) * 2.3;
    const sw = Math.sin(a.bob) * Math.min(1, hs / 3) * 0.7;
    P.lHip.rotation.x = sw - p.cr * 0.9; P.rHip.rotation.x = -sw - p.cr * 0.9;
    P.lKn.rotation.x = Math.max(0, -sw) * 1.2 + p.cr * 1.2; P.rKn.rotation.x = Math.max(0, sw) * 1.2 + p.cr * 1.2;
    P.hips.position.y = lerp(0.95, 0.6, p.cr) + Math.abs(Math.sin(a.bob)) * 0.03;
    a.swing = p.sw ? Math.min(1, a.swing + dt * 3) : 0;
    P.arms.rotation.x = -p.pitch * 0.6 + (p.sw ? Math.sin(a.swing * Math.PI * 2) * 0.8 : 0);
    r.rotation.z = p.dead ? damp(r.rotation.z, Math.PI / 2, 4, dt) : damp(r.rotation.z, 0, 8, dt);
    // luz del celular del compañero
    const fwd = tmpV3.set(-Math.sin(p.yaw) * Math.cos(p.pitch), Math.sin(p.pitch), -Math.cos(p.yaw) * Math.cos(p.pitch));
    a.light.position.set(r.position.x - Math.cos(p.yaw) * 0.2, r.position.y + lerp(1.35, 0.9, p.cr), r.position.z + Math.sin(p.yaw) * 0.2).addScaledVector(fwd, 0.4);
    a.light.target.position.copy(a.light.position).addScaledVector(fwd, 10);
    a.light.intensity = p.fl && !p.dead ? 40 : 0;
  }
}
// ---- mensajes
net.onMsg('p', (m) => {
  const p = net.peers.get(m.from); if (!p) return;
  if (!p.pos) p.pos = new V3();
  p.pos.set(m.x, m.y, m.z); Object.assign(p, { yaw: m.yaw, pitch: m.pitch, fl: m.fl, flash: !!m.fl, battery: 100, cr: m.cr, crouch: m.cr, sw: m.sw, hp: m.hp, dead: !!m.dead, mis: m.mis });
});
net.onMsg('es', (m) => {
  if (!net.client || !G.level || m.mis !== G.missionIdx) return;
  G.surviveT = m.sv; if (G.stage?.type === 'survive') updateObjectiveText();
  const seen = new Set();
  for (const [nid, ti, x, y, z, yaw, mo, al, atk, stg, st] of m.e) {
    seen.add(nid);
    let e = G.enemies.find((q) => q.nid === nid);
    if (!e) { if (STATES[st] === 'dead') continue; e = new Enemy(TYPES[ti], x, z, { nid, rise: STATES[st] === 'rise' }); if (STATES[st] !== 'rise') e.pos.y = y; G.enemies.push(e); }
    e.net = { x, y, z, yaw, mode: MODES[mo], alert: !!al, atk, stg };
    e.missing = 0;
    if (STATES[st] === 'dead' && e.state !== 'dead') e.die();
    if (STATES[st] === 'hunt' && e.state === 'idle') e.state = 'hunt';
  }
  for (const e of G.enemies) if (!seen.has(e.nid) && e.state !== 'dead') { e.missing = (e.missing || 0) + 1; if (e.missing > 15) { e.die(); e.remove(); } }
});
net.onMsg('hit', (m) => { if (!net.host) return; const e = G.enemies.find((q) => q.nid === m.nid); if (e && e.state !== 'dead') e.damage(m.dmg, m.crit ? 'head' : 'body', new V3(m.dx, 0, m.dz)); });
net.onMsg('hurt', (m) => { if (G.state === 'playing' && !player.dead) hurtPlayer(m.dmg, new V3(m.x, 0, m.z), m.src); });
net.onMsg('loop', () => { if (net.client && G.level?.story) restartLoop(true); });
net.onMsg('collect', (m) => { if (net.host && G.items[m.i]) collectItem(G.items[m.i]); });
net.onMsg('item', (m) => { if (net.client && G.items[m.i] && !G.items[m.i].done) collectItem(G.items[m.i], true); });
net.onMsg('stage', (m) => { if (!net.client || !G.level) return; while (G.stageIdx < m.idx && (G.state === 'playing' || G.state === 'paused')) nextStage(); });
net.onMsg('items', (m) => { if (!net.client) return; for (const i of m.done) { const it = G.items[i]; if (it && !it.done) { it.done = true; if (it.mesh) scene.remove(it.mesh); if (it.extra) scene.remove(it.extra); } } });
net.onMsg('sync', (m) => { if (!net.host || !G.level) return; net.send({ t: 'items', to: m.from, done: G.items.map((it, i) => (it.done ? i : -1)).filter((i) => i >= 0) }); net.send({ t: 'stage', to: m.from, idx: G.stageIdx }); });
net.onMsg('start', (m) => { if (net.client) { audio.init(); loadMission(m.idx); } });
net.onMsg('wipe', () => { if (net.client && G.level) gameOver(); });
net.onMsg('join', (m) => { if (net.host && G.level && ['playing', 'paused', 'dying'].includes(G.state)) net.send({ t: 'start', to: m.id, idx: G.missionIdx }); if (G.level) toast(`${m.name} se unió`); });
net.onMsg('leave', (m) => { if (m.peer?.av) { scene.remove(m.peer.av.s.root, m.peer.av.light, m.peer.av.light.target); } if (G.level) toast(`${m.peer?.name || 'Alguien'} se fue`); });
net.onMsg('host', () => { if (net.host && G.level) { toast('Ahora eres el anfitrión'); G.enemies.forEach((e) => { if (e.net) { e.pos.set(e.net.x, e.net.y, e.net.z); e.yaw = e.net.yaw; } e.state = e.state === 'idle' ? 'hunt' : e.state; }); } });
net.onMsg('roster', () => renderRoster());
net.onMsg('close', () => { toast('Conexión perdida con el servidor'); renderRoster(); });
function renderRoster() {
  const st = $('coop-status'), list = $('coop-list');
  if (!st) return;
  if (!net.on) { st.textContent = 'Sin conexión'; list.innerHTML = ''; $('btn-coop-missions').classList.add('hidden'); $('btn-coop-connect').textContent = 'Conectar'; return; }
  st.textContent = net.host ? 'Conectado — eres el ANFITRIÓN (tú eliges la misión)' : 'Conectado — esperando al anfitrión';
  const all = [{ id: net.id, name: net.name + ' (tú)' }, ...net.peers.values()];
  list.innerHTML = all.map((p) => `<div class="pl">${p.id === net.hostId ? '★ ' : '• '}${p.name.replace(/[<>&]/g, '')}</div>`).join('');
  $('btn-coop-missions').classList.toggle('hidden', !net.host);
  $('btn-coop-connect').textContent = 'Desconectar';
}

// ------------------------------------------------------------ Controles táctiles (celular / app Android)
const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
if (isTouch) {
  document.body.classList.add('touch');
  G.pointerFallback = true;
  if (!localStorage.getItem('nocturno_settings')) settings.quality = 'low';
  const T = $('touch'), joy = $('joy'), knob = $('joy-knob');
  let joyId = null, jx = 0, jy = 0, lookId = null, lx = 0, ly = 0, atkLook = null;
  const R = 62;
  const setMove = (dx, dy) => {
    const m = Math.min(1, Math.hypot(dx, dy) / R), a = Math.atan2(dy, dx);
    const nx = Math.cos(a) * m, ny = Math.sin(a) * m;
    keys.KeyW = ny < -0.3; keys.KeyS = ny > 0.3; keys.KeyA = nx < -0.3; keys.KeyD = nx > 0.3;
    keys.ShiftLeft = m > 0.92 && ny < -0.6; // empujar al borde = correr
    knob.style.transform = `translate(${nx * R}px, ${ny * R}px)`;
    joy.classList.toggle('run', keys.ShiftLeft);
  };
  const look = (dx, dy) => { const s = 0.0055 * settings.sens; player.yaw -= dx * s; player.pitch = clamp(player.pitch - dy * s, -1.45, 1.45); };
  T.addEventListener('touchstart', (e) => {
    if (G.state !== 'playing') return;
    for (const t of e.changedTouches) {
      const b = t.target.closest('[data-k]');
      if (b) {
        const k = b.dataset.k; b.classList.add('on');
        if (k === 'atk') { mouseDown = true; atkLook = { id: t.identifier, x: t.clientX, y: t.clientY }; }
        else if (k === 'use') { keys.KeyE = true; ePressed = true; }
        else if (k === 'light') { player.flash = !player.flash; audio.click(); }
        else if (k === 'crouch') { keys.KeyC = !keys.KeyC; b.classList.toggle('lock', keys.KeyC); }
        else if (k === 'jump') keys.Space = true;
        else if (k === 'view') player.view = player.view === 'fps' ? 'tps' : 'fps';
        else if (k === 'pause') pause();
        continue;
      }
      if (t.clientX < innerWidth * 0.42 && joyId === null) {
        joyId = t.identifier; jx = t.clientX; jy = t.clientY;
        joy.style.left = `${jx - 70}px`; joy.style.top = `${jy - 70}px`; joy.classList.add('act');
      } else if (lookId === null) { lookId = t.identifier; lx = t.clientX; ly = t.clientY; }
    }
    e.preventDefault();
  }, { passive: false });
  T.addEventListener('touchmove', (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === joyId) setMove(t.clientX - jx, t.clientY - jy);
      else if (t.identifier === lookId) { look(t.clientX - lx, t.clientY - ly); lx = t.clientX; ly = t.clientY; }
      else if (atkLook && t.identifier === atkLook.id) { look(t.clientX - atkLook.x, t.clientY - atkLook.y); atkLook.x = t.clientX; atkLook.y = t.clientY; }
    }
    e.preventDefault();
  }, { passive: false });
  const end = (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === joyId) { joyId = null; setMove(0, 0); joy.classList.remove('act'); }
      if (t.identifier === lookId) lookId = null;
      if (atkLook && t.identifier === atkLook.id) { atkLook = null; mouseDown = false; }
      const b = t.target.closest && t.target.closest('[data-k]');
      if (b) { b.classList.remove('on'); if (b.dataset.k === 'use') keys.KeyE = false; if (b.dataset.k === 'jump') keys.Space = false; }
    }
  };
  T.addEventListener('touchend', end); T.addEventListener('touchcancel', end);
  // pantalla completa y horizontal al tocar cualquier botón de menú
  document.addEventListener('click', (e) => {
    if (!e.target.closest('button')) return;
    const de = document.documentElement;
    if (!document.fullscreenElement && de.requestFullscreen) de.requestFullscreen({ navigationUI: 'hide' }).then(() => screen.orientation?.lock?.('landscape').catch(() => {})).catch(() => {});
  }, true);
}

// ------------------------------------------------------------ Pantallas y menús
const screens = ['warning', 'menu', 'missions', 'settings', 'loading', 'briefing', 'pause', 'dead', 'win', 'controls', 'coop'];
function showScreen(id) { screens.forEach((s) => $(s).classList.toggle('hidden', s !== id)); }
function hideScreens() { screens.forEach((s) => $(s).classList.add('hidden')); }
function pause() {
  if (G.state !== 'playing') return;
  G.state = 'paused'; mouseDown = mouseRight = false; for (const k in keys) keys[k] = false;
  audio.ctx?.suspend(); showScreen('pause');
}
function resume() { hideScreens(); G.state = 'playing'; audio.ctx?.resume(); lockPointer(); }
// Destino según la leyenda que te atrapó (texto según el género elegido)
const FATES = {
  sombreron: (w) => w ? ['TE LLEVÓ EL SOMBRERÓN', 'Te trenzó el cabello con hilos de plata y te llevó a su cueva cantándote al oído. Nadie volvió a verte.'] : ['EL SOMBRERÓN NO PERDONA', 'A los hombres que rondan su rancho no les canta: los deja tirados en la milpa con el cuello torcido.'],
  llorona: (w) => [w ? 'TE LLEVÓ LA LLORONA' : 'TE LLEVÓ LA LLORONA', 'Te confundió con uno de sus hijos. Te arrastró hasta el río y desde entonces se oyen dos llantos en el camino.'],
  siguanaba: (w) => w ? ['TE DEJÓ IR...', 'La Siguanaba te miró con su cara de yegua y te soltó. Pero ya no encontraste el camino.'] : ['DEVORADO POR LA SIGUANABA', 'Te volteó a ver con su cara de yegua... y del hombre que caminaba al pueblo solo quedó la ropa en la orilla del río.'],
  chupacabras: (w) => [w ? 'DESANGRADA' : 'DESANGRADO', 'El Chupacabras te dejó seco, con dos agujeros en el cuello, junto a las cabras de la granja.'],
  cadejo_negro: () => ['PERDIDO EN EL MONTE', 'El Cadejo te siguió hasta que el monte te tragó.'],
  cadejo: () => ['DESPEDAZADO', 'Las cadenas del Cadejo fue lo último que oíste.'],
};
function gameOver() {
  G.state = 'dead'; document.exitPointerLock?.();
  const fate = G.level?.story && FATES[G.deathCause];
  const f = fate ? fate(settings.gender === 'mujer') : null;
  $('dead-title').textContent = f ? f[0] : 'HAS MUERTO';
  $('dead-text').textContent = f ? f[1] : pick(['Nadie vendrá a buscarte.', 'Ahora eres uno de ellos.', 'La oscuridad siempre gana.', 'Escucha... ya no estás solo.']);
  showScreen('dead'); $('hud').classList.add('hidden');
}
function winMission() {
  G.state = 'won'; document.exitPointerLock?.();
  progress = Math.max(progress, G.missionIdx + 1); localStorage.setItem('nocturno_progress', progress);
  const s = G.stats;
  $('win-title').textContent = MISSIONS[G.missionIdx].title + ' — COMPLETADA';
  $('win-text').textContent = G.level.outro;
  $('win-stats').innerHTML = `<div><b>${s.kills}</b>Bajas</div><div><b>${s.shots ? Math.round((s.hits / s.shots) * 100) : 0}%</b>Precisión</div><div><b>${Math.floor(s.time / 60)}:${String(Math.floor(s.time % 60)).padStart(2, '0')}</b>Tiempo</div>`;
  $('btn-next').style.display = G.missionIdx < MISSIONS.length - 1 ? '' : 'none';
  $('win-final').style.display = G.missionIdx < MISSIONS.length - 1 ? 'none' : '';
  audio.objective();
  showScreen('win'); $('hud').classList.add('hidden');
}
function buildMissionList() {
  const list = $('mission-list'); list.innerHTML = '';
  if (net.client) { list.innerHTML = '<div class="panel">Conectado. Esperando a que el anfitrión elija la misión...</div>'; return; }
  MISSIONS.forEach((m, i) => {
    const b = document.createElement('button'); b.className = 'mission';
    const locked = i > progress && !net.on;
    b.innerHTML = `<span class="mt">${m.title}</span><span class="mp">${m.place} · ${m.time}</span>${i < progress ? '<span class="done">✔ COMPLETADA</span>' : locked ? '<span class="lock">BLOQUEADA</span>' : ''}`;
    b.disabled = locked;
    b.disabled = locked && !net.on;
    b.onclick = () => { audio.init(); if (net.client) return; if (net.host) net.send({ t: 'start', idx: i }); loadMission(i); };
    list.appendChild(b);
  });
}
function bindSettings() {
  const s = $('set-sens'), q = $('set-quality'), r = $('set-flash'), v = $('set-vol'), f = $('set-fov');
  s.value = settings.sens; q.value = settings.quality; r.checked = settings.reduceFlash; v.value = settings.volume; f.value = settings.fov;
  const upd = () => {
    settings.sens = +s.value; settings.reduceFlash = r.checked; settings.volume = +v.value; settings.fov = +f.value;
    if (settings.quality !== q.value) { settings.quality = q.value; applyQuality(); }
    audio.setVolume(settings.volume); saveSettings();
    $('sens-val').textContent = settings.sens.toFixed(2); $('fov-val').textContent = settings.fov;
  };
  [s, q, r, v, f].forEach((el) => el.addEventListener('input', upd)); upd();
}
let settingsBack = 'menu';
$('btn-accept').onclick = () => { audio.init(); showScreen('menu'); };
$('btn-play').onclick = () => { audio.init(); buildMissionList(); showScreen('missions'); };
$('btn-settings').onclick = () => { settingsBack = 'menu'; showScreen('settings'); };
$('btn-controls').onclick = () => showScreen('controls');
$('btn-coop').onclick = () => {
  audio.init();
  $('coop-name').value = $('coop-name').value || localStorage.getItem('nocturno_name') || `Jugador${Math.floor(Math.random() * 90 + 10)}`;
  if (!$('coop-addr').value) $('coop-addr').value = localStorage.getItem('nocturno_server') || (location.protocol === 'http:' && location.port ? location.host : '');
  renderRoster(); showScreen('coop');
};
$('btn-coop-connect').onclick = async () => {
  if (net.on) { net.disconnect(); renderRoster(); return; }
  const name = $('coop-name').value.trim() || 'Jugador', addr = $('coop-addr').value.trim();
  if (!addr) { $('coop-status').textContent = 'Escribe la dirección del servidor (ej. 192.168.1.10:8080)'; return; }
  localStorage.setItem('nocturno_name', name); localStorage.setItem('nocturno_server', addr);
  $('coop-status').textContent = 'Conectando...';
  try { await net.connect(addr, name); renderRoster(); } catch (e) { $('coop-status').textContent = `${e.message}. Revisa que el servidor esté abierto y que estén en la misma Wi-Fi.`; }
};
$('btn-coop-missions').onclick = () => { buildMissionList(); showScreen('missions'); };
document.querySelectorAll('.back').forEach((b) => (b.onclick = () => showScreen(b.dataset.to === 'auto' ? settingsBack : b.dataset.to)));
$('btn-start').onclick = () => startMission();
function markGender() { document.querySelectorAll('#gender-pick button').forEach((b) => b.classList.toggle('sel', b.dataset.g === settings.gender)); }
document.querySelectorAll('#gender-pick button').forEach((b) => { b.onclick = () => { settings.gender = b.dataset.g; saveSettings(); markGender(); if (G.level) buildBody(); }; });
$('btn-resume').onclick = () => resume();
$('btn-pause-settings').onclick = () => { settingsBack = 'pause'; showScreen('settings'); };
$('btn-quit').onclick = () => { G.state = 'menu'; if (document.pointerLockElement) document.exitPointerLock(); audio.stopAmbient(); audio.ctx?.resume(); $('hud').classList.add('hidden'); horror.uniforms.black.value = 0; showScreen('menu'); };
$('btn-retry').onclick = () => { horror.uniforms.black.value = 0; audio.stopAmbient(); loadMission(G.missionIdx); };
$('btn-dead-menu').onclick = () => { horror.uniforms.black.value = 0; audio.stopAmbient(); G.state = 'menu'; showScreen('menu'); };
$('btn-next').onclick = () => { audio.stopAmbient(); loadMission(G.missionIdx + 1); };
$('btn-win-menu').onclick = () => { audio.stopAmbient(); G.state = 'menu'; showScreen('menu'); };
bindSettings();
drawScareFace($('facecv'));
showScreen('warning');

// Gancho de depuración para pruebas automatizadas
window.__nocturno = { Enemy, G, player, loadMission, startMission, scare, settings, camera, renderer, THREE, net, get scene() { return scene; } };
