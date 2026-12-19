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

const $ = (id) => document.getElementById(id);
const V3 = THREE.Vector3;
const clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp;
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[Math.floor(Math.random() * a.length)];

// ------------------------------------------------------------ Ajustes
const settings = Object.assign({ sens: 1.0, quality: 'high', reduceFlash: false, volume: 0.8, fov: 75 }, JSON.parse(localStorage.getItem('nocturno_settings') || '{}'));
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
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, fear: { value: 0 }, damage: { value: 0 }, warp: { value: 0 }, grain: { value: 0.07 }, black: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float time, fear, damage, warp, grain, black; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
    void main(){
      vec2 uv = vUv;
      uv += warp * vec2(sin(uv.y*18.0 + time*2.3), cos(uv.x*14.0 + time*1.7)) * 0.006;
      vec2 d = uv - 0.5;
      float ca = 0.0012 + fear*0.0035 + damage*0.012;
      vec3 col = vec3(texture2D(tDiffuse, uv + d*ca).r, texture2D(tDiffuse, uv).g, texture2D(tDiffuse, uv - d*ca).b);
      float l = dot(col, vec3(0.299,0.587,0.114));
      col = mix(vec3(l), col, 0.72 - fear*0.25);
      col *= vec3(0.94, 1.0, 1.06);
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
  flow(tx, tz) {
    const { w, h, blocked, dist, queue } = this; dist.fill(-1);
    let s = this.idx(tx, tz); if (s < 0) return;
    if (blocked[s]) { for (const o of [1, -1, w, -w, w + 1, w - 1, -w + 1, -w - 1]) if (s + o >= 0 && !blocked[s + o]) { s = s + o; break; } }
    let qh = 0, qt = 0; dist[s] = 0; queue[qt++] = s;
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
  weapons: { pistol: { mag: 12, size: 12, reserve: 60 }, shotgun: { mag: 6, size: 6, reserve: 18 } }, cur: 'pistol',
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

// ------------------------------------------------------------ Enemigos
const ETYPES = {
  walker: { hp: 100, wander: 0.8, hunt: 2.3, dmg: 14, range: 1.35, sight: 18, r: 0.35 },
  runner: { hp: 80, wander: 1.0, hunt: 4.4, dmg: 12, range: 1.35, sight: 22, r: 0.35 },
  crawler: { hp: 60, wander: 0.9, hunt: 3.3, dmg: 10, range: 1.25, sight: 14, r: 0.4 },
  brute: { hp: 380, wander: 0.7, hunt: 1.9, dmg: 32, range: 1.9, sight: 22, r: 0.55 },
};
const hitMeshes = [];
const tmpV = new V3(), tmpV2 = new V3(), tmpV3 = new V3();

class Enemy {
  constructor(type, x, z, opts = {}) {
    this.type = type; this.cfg = ETYPES[type];
    this.m = M.makeGhoul(type === 'runner' ? 'walker' : type);
    scene.add(this.m.root);
    this.m.hit.forEach((h) => { h.userData.enemy = this; hitMeshes.push(h); });
    this.pos = new V3(x, 0, z); this.yaw = Math.random() * 6; this.hp = this.cfg.hp;
    this.state = opts.rise ? 'rise' : 'idle'; this.alert = !!opts.alert; this.lostT = 0; this.lastSeen = new V3();
    this.phase = Math.random() * 10; this.attackT = 0; this.atkCd = 0; this.stagger = 0; this.twitchT = rand(0.5, 3); this.twitch = 0;
    this.groanT = rand(2, 8); this.losT = 0; this.sees = false; this.wanderDir = Math.random() * 6; this.wanderT = 0;
    this.speedK = rand(0.85, 1.25); this.deadT = 0; this.vel = new V3();
    if (opts.rise) { this.pos.y = -1.7; this.alert = true; }
    this.m.root.position.copy(this.pos);
  }
  get eye() { return tmpV3.set(this.pos.x, this.pos.y + (this.type === 'crawler' ? 0.5 : this.type === 'brute' ? 2.3 : 1.7), this.pos.z); }
  damage(n, part, dir) {
    if (this.state === 'dead') return false;
    this.hp -= n; this.stagger = 0.25; this.alert = true; this.lastSeen.copy(player.pos);
    this.pos.addScaledVector(dir, this.type === 'brute' ? 0.05 : 0.18);
    if (this.hp <= 0) { this.die(); return true; }
    if (Math.random() < 0.3) audio.groan(this.eye, this.type === 'brute' ? 0.6 : 1.3, 0.6);
    return false;
  }
  die() {
    this.state = 'dead'; this.deadT = 0; audio.die(this.eye); G.stats.kills++;
    this.m.hit.forEach((h) => { const i = hitMeshes.indexOf(h); if (i >= 0) hitMeshes.splice(i, 1); });
  }
  remove() { scene.remove(this.m.root); this.removed = true; }
  update(dt) {
    const P = this.m.P, cfg = this.cfg;
    this.phase += dt;
    if (this.state === 'dead') {
      this.deadT += dt;
      const k = Math.min(1, this.deadT / 0.6);
      if (this.type === 'crawler') P.hips.position.y = lerp(0.32, 0.12, k);
      else { P.body.rotation.x = -k * k * Math.PI / 2; P.body.position.y = k * 0.05; }
      if (this.deadT > 10) this.m.root.position.y -= dt * 0.2;
      if (this.deadT > 15) this.remove();
      return;
    }
    if (this.state === 'rise') {
      this.pos.y = Math.min(0, this.pos.y + dt * 0.9);
      P.lSh.rotation.x = -2.8 + Math.sin(this.phase * 3) * 0.3; P.rSh.rotation.x = -2.6 + Math.cos(this.phase * 3) * 0.3;
      if (Math.random() < dt * 8) dust.emit(tmpV.set(this.pos.x, 0.05, this.pos.z), tmpV2.set(0, 1.2, 0), 0.8, 0x3a2a1c, 1.0, 1);
      this.m.root.position.copy(this.pos);
      if (this.pos.y >= 0) this.state = 'hunt';
      return;
    }
    const toP = tmpV.subVectors(player.pos, this.pos); toP.y = 0;
    const dist = toP.length();
    // percepción
    this.losT -= dt;
    if (this.losT <= 0) {
      this.losT = 0.2 + Math.random() * 0.1;
      const sight = cfg.sight * (player.flash && player.battery > 0 ? 1.4 : 1) * (player.crouch > 0.5 ? 0.6 : 1);
      this.sees = false;
      if (dist < sight && !player.dead) {
        const e = this.eye.clone(); const pe = tmpV2.set(player.pos.x, player.pos.y + 1.4, player.pos.z);
        const d = pe.sub(e); const len = d.length(); d.divideScalar(len);
        const fwd = Math.sin(this.yaw) * d.x + Math.cos(this.yaw) * d.z;
        if ((fwd > -0.2 || dist < 4 || this.alert) && world.raycast(e, d, len) >= len - 0.3) this.sees = true;
      }
    }
    if (this.sees) {
      if (!this.alert) { this.alert = true; if (Math.random() < 0.6) audio.scream(this.eye, 0.7); }
      this.lostT = 0; this.lastSeen.copy(player.pos);
    } else if (this.alert) { this.lostT += dt; if (this.lostT > 14) this.alert = false; }
    if (player.dead) this.alert = false;

    // movimiento
    let speed = 0; const mv = tmpV2.set(0, 0, 0);
    this.atkCd -= dt;
    if (this.stagger > 0) this.stagger -= dt;
    else if (this.attackT > 0) {
      this.attackT += dt;
      if (this.attackT > 0.45 && !this.struck) {
        this.struck = true;
        if (dist < cfg.range + 0.4 && !player.dead) hurtPlayer(cfg.dmg, this.pos);
      }
      if (this.attackT > 0.9) { this.attackT = 0; this.atkCd = 0.6; }
    } else if (this.alert) {
      if (dist < cfg.range && this.atkCd <= 0 && !player.dead) { this.attackT = 0.001; this.struck = false; audio.swipe(this.eye); }
      else {
        speed = cfg.hunt * this.speedK;
        if (this.sees && dist < 7) mv.copy(toP).normalize();
        else if (!nav.dir(this.pos.x, this.pos.z, mv)) mv.copy(toP).normalize();
      }
    } else {
      this.wanderT -= dt;
      if (this.wanderT <= 0) { this.wanderT = rand(2, 6); this.wanderDir = Math.random() * Math.PI * 2; this.idle = Math.random() < 0.4; }
      if (!this.idle) { speed = cfg.wander; mv.set(Math.sin(this.wanderDir), 0, Math.cos(this.wanderDir)); }
    }
    // separación entre criaturas
    for (const o of G.enemies) {
      if (o === this || o.state === 'dead') continue;
      const dx = this.pos.x - o.pos.x, dz = this.pos.z - o.pos.z, d2 = dx * dx + dz * dz;
      if (d2 < 0.8 && d2 > 1e-6) { const d = Math.sqrt(d2); mv.x += (dx / d) * 0.8; mv.z += (dz / d) * 0.8; }
    }
    this.vel.lerp(mv.multiplyScalar(speed), Math.min(1, dt * 6));
    this.pos.addScaledVector(this.vel, dt);
    if (world.resolve(this.pos, cfg.r, 0, 1.8) && !this.alert) this.wanderT = 0;
    // giro
    let targetYaw = this.yaw;
    if (this.attackT > 0 || (this.alert && dist < 3)) targetYaw = Math.atan2(toP.x, toP.z);
    else if (this.vel.lengthSq() > 0.05) targetYaw = Math.atan2(this.vel.x, this.vel.z);
    let dy = targetYaw - this.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    this.yaw += dy * Math.min(1, dt * 6);
    this.m.root.position.copy(this.pos); this.m.root.rotation.y = this.yaw;
    this.animate(dt, this.vel.length());
    // voz
    this.groanT -= dt;
    if (this.groanT <= 0) {
      this.groanT = this.alert ? rand(2, 5) : rand(5, 12);
      if (dist < 40) audio.groan(this.eye, this.type === 'brute' ? 0.55 : this.type === 'crawler' ? 1.4 : 1, this.type === 'brute' ? 2.2 : 1.6);
    }
  }
  animate(dt, sp) {
    const P = this.m.P, t = this.phase;
    const ph = (this.walkPh = (this.walkPh || 0) + dt * (1.5 + sp * 2.4));
    const s = Math.sin(ph), c = Math.cos(ph);
    this.twitchT -= dt;
    if (this.twitchT <= 0) { this.twitchT = rand(0.3, 2.5); this.twitch = (Math.random() - 0.5) * 1.4; }
    this.twitch *= 1 - Math.min(1, dt * 5);
    P.jaw.rotation.x = (this.alert ? 0.6 : 0.3) + Math.sin(t * 9) * 0.25;
    if (this.type === 'crawler') {
      P.hips.position.y = 0.32; P.hips.rotation.x = 1.45;
      P.neck.rotation.x = -1.3; P.neck.rotation.z = this.twitch;
      P.lSh.rotation.x = -2.25 + s * 0.6; P.rSh.rotation.x = -2.25 - s * 0.6;
      P.lEl.rotation.x = -0.4 - Math.max(0, c) * 0.5; P.rEl.rotation.x = -0.4 - Math.max(0, -c) * 0.5;
      P.lHip.rotation.x = -0.2 + c * 0.25; P.rHip.rotation.x = -0.2 - c * 0.25;
      P.lKn.rotation.x = 0.4; P.rKn.rotation.x = 0.5;
    } else {
      const amp = Math.min(1, sp / 2) * 0.7 + 0.08;
      P.spine.rotation.x = (this.alert ? 0.3 : 0.15) + Math.sin(t * 1.3) * 0.04;
      P.spine.rotation.z = Math.sin(ph) * 0.08;
      P.neck.rotation.x = -0.25 + Math.sin(t * 0.7) * 0.1; P.neck.rotation.z = this.twitch;
      P.lHip.rotation.x = s * amp; P.rHip.rotation.x = -s * amp;
      P.lKn.rotation.x = Math.max(0, -s) * amp * 1.3 + 0.1; P.rKn.rotation.x = Math.max(0, s) * amp * 1.3 + 0.1;
      if (this.attackT > 0) {
        const k = this.attackT / 0.9, a = k < 0.5 ? lerp(-1.4, -2.9, k * 2) : lerp(-2.9, -0.5, (k - 0.5) * 2);
        P.lSh.rotation.x = a; P.rSh.rotation.x = a + 0.2; P.lEl.rotation.x = -0.3; P.rEl.rotation.x = -0.3;
      } else if (this.alert) {
        P.lSh.rotation.x = -1.35 + s * 0.15; P.rSh.rotation.x = -1.25 - s * 0.15;
        P.lSh.rotation.z = -0.15; P.rSh.rotation.z = 0.15; P.lEl.rotation.x = -0.2; P.rEl.rotation.x = -0.35;
      } else {
        P.lSh.rotation.x = -s * amp * 0.5; P.rSh.rotation.x = s * amp * 0.5; P.lSh.rotation.z = -0.05; P.rSh.rotation.z = 0.05;
        P.lEl.rotation.x = -0.3; P.rEl.rotation.x = -0.25;
      }
      P.body.rotation.x = this.stagger > 0 ? -this.stagger : 0;
    }
  }
}

// Aparición
class Specter {
  constructor() { this.root = M.makeSpecter(); this.root.visible = false; scene.add(this.root); this.active = false; this.mats = this.root.userData.mats; }
  show(x, z, mode, dur = 4) {
    this.active = true; this.mode = mode; this.t = 0; this.dur = dur; this.lit = 0;
    this.root.position.set(x, 0, z); this.root.visible = true; this.setOpacity(0);
  }
  setOpacity(o) { this.mats.forEach((m) => { m.opacity = o; m.depthWrite = o > 0.9; }); }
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
  hemi = new THREE.HemisphereLight(0x8090b0, 0x202018, 0.05); scene.add(hemi);
  moon = new THREE.DirectionalLight(0x8aa0d0, 0); moon.position.set(-30, 60, 20); scene.add(moon);
  flashlight = new THREE.SpotLight(0xfff1dc, 0, 38, 0.48, 0.6, 1.5);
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
  vm.pistol = M.makePistol(); vm.shotgun = M.makeShotgun();
  vm.hands = M.makeHands();
  vm.root.add(vm.pistol, vm.shotgun, vm.hands);
  vm.flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: flashTex(), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, color: 0xffd9a0 }));
  vm.flash.scale.set(0.25, 0.25, 1); vm.flash.visible = false; scene.add(vm.flash);
  soldier = M.makeSoldier(); scene.add(soldier.root);
  tpsGuns = { pistol: M.makePistol(), shotgun: M.makeShotgun() };
  for (const k in tpsGuns) { tpsGuns[k].rotation.y = Math.PI; soldier.P.gunMount.add(tpsGuns[k]); }
  specter = new Specter();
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
  const L = def.build({ scene, world, q: settings.quality, utils: { mergeGeometries } });
  G.level = L;
  world.ceiling = L.ceiling;
  scene.fog = new THREE.FogExp2(L.fog.color, L.fog.density);
  scene.background = new THREE.Color(L.fog.color);
  renderer.toneMappingExposure = L.exposure;
  hemi.intensity = L.hemi; moon.intensity = L.moon ? 0.2 : 0;
  rain = L.rain ? makeRain() : null; if (rain) scene.add(rain);
  $('load-bar').style.width = '75%'; await new Promise((r) => setTimeout(r, 30));
  nav.build(L.bounds);
  G.fixtures = L.fixtures.map((f, i) => ({ ...f, seed: Math.random() * 100, val: 1, flickT: 0, i, base: f.intensity, baseColor: new THREE.Color(f.color), glowBase: f.glow?.material?.emissiveIntensity }));
  G.power = L.fixtures.some((f) => f.power === false) ? 0 : 1;
  G.enemies = L.enemies.map((e) => new Enemy(e.type, e.x, e.z));
  G.items = L.items.map((it) => { if (it.mesh) scene.add(it.mesh); return { ...it, done: false, progress: 0 }; });
  G.pickups = (L.pickups || []).map((p) => { const m = M.makePickup(p.type); m.position.set(p.x + rand(-0.6, 0.6), 0.15, p.z + rand(-0.6, 0.6)); scene.add(m); return { type: p.type, mesh: m, taken: false }; });
  G.triggers = L.triggers.map((t) => ({ ...t, fired: false }));
  Object.assign(player, { health: 100, stamina: 100, sanity: 100, battery: 100, flash: true, crouch: 0, vy: 0, dead: false, deathT: 0, reloadT: 0, fireCd: 0, recoil: 0, ads: 0, cur: 'pistol', yaw: L.spawn.yaw, pitch: 0 });
  player.weapons.pistol.mag = 12; player.weapons.pistol.reserve = 60; player.weapons.shotgun.mag = 6; player.weapons.shotgun.reserve = 18;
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
  showScreen('briefing');
  G.state = 'briefing';
}

function startMission() {
  audio.init(); audio.startAmbient(G.level.ambient); audio.setReverb(G.level.reverb); audio.setVolume(settings.volume);
  hideScreens(); $('hud').classList.remove('hidden');
  G.state = 'playing';
  lockPointer();
  queueRadio(G.level.intro);
  nextStage();
}

// ------------------------------------------------------------ Guion de misión
const api = {
  radio: (l) => queueRadio(l),
  scare: (k, o) => scare(k, o),
  spawnWave: (n) => { for (let i = 0; i < n; i++) spawnAtPoint(pick(['walker', 'walker', 'runner', 'crawler']), true); },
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
  if (G.stageIdx >= L.stages.length) return winMission();
  const st = G.stage = L.stages[G.stageIdx];
  G.stageCount = 0; G.surviveT = st.time || 0; G.spawnT = 1;
  if (G.stageIdx > 0) { audio.objective(); flashObjective(); }
  st.onStart?.(api);
  updateObjectiveText();
}
function updateObjectiveText() {
  const st = G.stage; if (!st) return;
  $('obj-text').textContent = st.type === 'survive' ? st.text(Math.ceil(G.surviveT)) : st.text(G.stageCount);
  $('obj-mission').textContent = MISSIONS[G.missionIdx].title;
}
function flashObjective() { const o = $('obj'); o.classList.remove('flash'); void o.offsetWidth; o.classList.add('flash'); }
function updateStage(dt) {
  const st = G.stage; if (!st) return;
  if (st.type === 'reach') {
    if (Math.hypot(player.pos.x - st.pos.x, player.pos.z - st.pos.z) < st.r) nextStage();
  } else if (st.type === 'survive') {
    const before = Math.ceil(G.surviveT);
    G.surviveT -= dt; G.spawnT -= dt;
    if (Math.ceil(G.surviveT) !== before) updateObjectiveText();
    const alive = G.enemies.filter((e) => e.state !== 'dead').length;
    if (G.spawnT <= 0 && alive < st.maxAlive) { G.spawnT = st.spawnEvery * rand(0.7, 1.3); spawnAtPoint(pick(st.types), true); }
    if (G.surviveT <= 0) nextStage();
  }
}
function collectItem(it) {
  it.done = true;
  if (it.mesh) scene.remove(it.mesh);
  if (it.extra) scene.remove(it.extra);
  audio.pickup();
  if (G.stage && G.stage.type === 'collect' && G.stage.item === it.id) {
    G.stageCount++;
    G.stage.onItem?.(api, G.stageCount, it);
    updateObjectiveText(); flashObjective();
    if (G.stageCount >= G.stage.need) nextStage();
  }
}
function spawnAtPoint(type, alert) {
  const cands = G.level.spawnPoints.filter((p) => { const d = Math.hypot(p.x - player.pos.x, p.z - player.pos.z); return d > 12 && d < 45; });
  if (!cands.length) return;
  const camDir = camera.getWorldDirection(tmpV2);
  const hidden = cands.filter((p) => { const dx = p.x - player.pos.x, dz = p.z - player.pos.z, d = Math.hypot(dx, dz); return (dx * camDir.x + dz * camDir.z) / d < 0.2; });
  const p = pick(hidden.length ? hidden : cands);
  const e = new Enemy(type, p.x + rand(-0.5, 0.5), p.z + rand(-0.5, 0.5), { alert });
  G.enemies.push(e);
  return e;
}

// ------------------------------------------------------------ Radio / subtítulos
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
      if (Math.random() < 0.5) setTimeout(() => { if (G.state === 'playing') { const p = behindPlayer(5); G.enemies.push(new Enemy('walker', p.x, p.z, { alert: true })); } }, 2300);
      break;
    }
    case 'specterHall': { const p = aheadClear(18); if (p && !specter.active) { specter.show(p.x, p.z, 'stand', 4); audio.whisper(p, 1.2); } break; }
    case 'specterRush': { const p = aheadClear(14, 5); if (p && !specter.active) { specter.show(p.x, p.z, 'rush'); audio.scream(p, 1); } else faceScare(true); break; }
    case 'faceFlash': faceScare(true); player.sanity -= 15; break;
    case 'stinger': audio.stinger(0.8); G.shake = 0.4; break;
    case 'slam': audio.slam(behindPlayer(3)); G.shake = 0.5; player.sanity -= 5; break;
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
        G.enemies.push(new Enemy(Math.random() < 0.5 ? 'crawler' : 'walker', p.x, p.z, { alert: true }));
      }
      audio.scream(behindPlayer(5), 1); G.shake = 0.3;
      break;
    }
    case 'riseGraves': {
      const graves = G.level.graves; if (!graves) return scare('ambush');
      const near = graves.filter((g) => { const d = Math.hypot(g.x - player.pos.x, g.z - player.pos.z); return d > 5 && d < 16 && !nav.blocked[nav.idx(g.x, g.z)]; });
      const n = Math.min(o.count || 3, near.length);
      for (let i = 0; i < n; i++) { const g = near.splice(Math.floor(Math.random() * near.length), 1)[0]; const e = new Enemy(Math.random() < 0.3 ? 'crawler' : 'walker', g.x, g.z, { rise: true }); G.enemies.push(e); setTimeout(() => audio.groan(e.eye, 0.8, 2), i * 300); }
      if (n) { audio.stinger(0.6); G.shake = 0.3; }
      break;
    }
  }
}
function director(dt) {
  G.directorT -= dt * (player.sanity < 35 ? 2 : 1);
  if (G.directorT > 0) return;
  G.directorT = rand(22, 45);
  const r = Math.random();
  if (r < 0.25) scare('whisper');
  else if (r < 0.45) scare('footsteps');
  else if (r < 0.6) scare('scream');
  else if (r < 0.72) { audio.metal(behindPlayer(rand(8, 15))); }
  else if (r < 0.85) scare('specterHall');
  else player.flashFlicker = 1.2;
}

// ------------------------------------------------------------ Jugador
function hurtPlayer(n, from) {
  if (player.dead) return;
  player.health -= n; G.damageFx = Math.min(1, G.damageFx + n / 30); G.shake = Math.max(G.shake, 0.45);
  audio.hurt(); audio.flesh(player.pos.clone().setY(1.3));
  blood.emit(player.pos.clone().setY(1.3), new V3(0, 1, 0), 1.5, 0x5a0000, 0.8, 12);
  if (player.health <= 0) killPlayer();
}
function killPlayer() {
  player.dead = true; player.health = 0; player.deathT = 0; G.state = 'dying';
  audio.stinger(0.6);
}
function weapon() { return player.weapons[player.cur]; }
function reload() {
  const w = weapon();
  if (player.reloadT > 0 || w.mag >= w.size || w.reserve <= 0) return;
  player.reloadT = player.cur === 'shotgun' ? 1.6 : 1.25; audio.reload(player.cur);
}
function finishReload() {
  const w = weapon(); const n = Math.min(w.size - w.mag, w.reserve); w.mag += n; w.reserve -= n;
}
const raycaster = new THREE.Raycaster();
function shoot() {
  const w = weapon();
  if (player.reloadT > 0 || player.switchT > 0) return;
  if (w.mag <= 0) { audio.dryFire(); player.fireCd = 0.3; if (w.reserve > 0) reload(); return; }
  w.mag--; G.stats.shots++;
  const sg = player.cur === 'shotgun';
  player.fireCd = sg ? 0.85 : 0.2;
  audio.gunshot(player.cur);
  player.recoil += sg ? 1 : 0.45;
  G.shake = Math.max(G.shake, sg ? 0.35 : 0.12);
  // destello
  muzzleLight.intensity = sg ? 60 : 35; vm.flash.visible = true; vm.flashT = 0.05; vm.flash.material.rotation = Math.random() * 6;
  const origin = camera.getWorldPosition(new V3());
  const fwd = camera.getWorldDirection(new V3());
  const spread = (sg ? 0.07 : 0.012) * (1 - player.ads * 0.6) * (player.vel.length() > 3 ? 1.8 : 1);
  const pellets = sg ? 9 : 1;
  let hitAny = false, killed = false;
  // eco: alerta a criaturas cercanas
  for (const e of G.enemies) if (e.state !== 'dead' && e.pos.distanceTo(player.pos) < 38) { e.alert = true; e.lastSeen.copy(player.pos); }
  for (let i = 0; i < pellets; i++) {
    const d = fwd.clone().add(new V3(rand(-spread, spread), rand(-spread, spread), rand(-spread, spread))).normalize();
    const wt = world.raycast(origin, d, 120);
    raycaster.set(origin, d); raycaster.far = wt;
    const hits = raycaster.intersectObjects(hitMeshes, false);
    if (hits.length) {
      const h = hits[0], e = h.object.userData.enemy, head = h.object.userData.part === 'head';
      const dmg = (sg ? 15 : 36) * (head ? (sg ? 1.6 : 2.6) : 1) * (h.distance > 18 && sg ? 0.5 : 1);
      if (e.damage(dmg, h.object.userData.part, d)) killed = true;
      hitAny = true;
      blood.emit(h.point, d.clone().multiplyScalar(2).setY(1), 1.4, 0x6a0000, 0.9, head ? 16 : 8);
      if (Math.random() < 0.3) audio.flesh(h.point);
    } else if (wt < 120) {
      const p = origin.clone().addScaledVector(d, wt - 0.02);
      sparks.emit(p, d.clone().multiplyScalar(-1.5), 1.2, 0xffa050, 0.25, 3);
      dust.emit(p, d.clone().multiplyScalar(-0.5), 0.3, 0x555048, 0.8, 2);
    }
  }
  if (hitAny) { G.stats.hits++; hitMarker(killed); }
}
function hitMarker(kill) { const h = $('hitmarker'); h.className = kill ? 'kill' : 'hit'; void h.offsetWidth; h.classList.add('show'); }

function updatePlayer(dt) {
  if (player.dead) return;
  const w = weapon();
  // estamina / agacharse / correr
  const moving = keys.KeyW || keys.KeyA || keys.KeyS || keys.KeyD;
  const crouching = keys.ControlLeft || keys.KeyC;
  player.crouch = lerp(player.crouch, crouching ? 1 : 0, Math.min(1, dt * 10));
  const sprint = keys.ShiftLeft && moving && player.stamina > 1 && !crouching && player.ads < 0.3 && keys.KeyW;
  player.stamina = clamp(player.stamina + (sprint ? -22 : 14) * dt, 0, 100);
  const speed = sprint ? 5.6 : crouching ? 1.7 : player.ads > 0.5 ? 2.2 : 3.4;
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
  player.fireCd -= dt; player.switchT -= dt;
  if (player.reloadT > 0) { player.reloadT -= dt; if (player.reloadT <= 0) finishReload(); }
  if (mouseDown && player.fireCd <= 0 && G.state === 'playing') shoot();
  player.ads = lerp(player.ads, mouseRight && !sprint ? 1 : 0, Math.min(1, dt * 12));
  player.recoil = Math.max(0, player.recoil - dt * 5);
  if (w.mag === 0 && w.reserve > 0 && player.reloadT <= 0 && player.fireCd <= 0) reload();
  // linterna
  if (player.flash) player.battery = Math.max(0, player.battery - dt * 0.5);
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
      if (p.type === 'ammo') { player.weapons.pistol.reserve += 24; player.weapons.shotgun.reserve += 8; ok = true; }
      if (p.type === 'battery' && player.battery < 95) { player.battery = Math.min(100, player.battery + 60); ok = true; }
      if (ok) { p.taken = true; scene.remove(p.mesh); audio.pickup(); toast({ health: '+40 SALUD', ammo: '+MUNICIÓN', battery: '+BATERÍA' }[p.type]); }
    }
  }
  // interacción
  let best = null, bd = 1e9;
  for (const it of G.items) {
    if (it.done || it.locked) continue;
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
  const sg = player.cur === 'shotgun';
  vm.pistol.visible = !sg; vm.shotgun.visible = sg;
  tpsGuns.pistol.visible = !sg; tpsGuns.shotgun.visible = sg;
  // posición del arma (cadera / apuntando)
  const hip = sg ? new V3(0.2, -0.22, -0.42) : new V3(0.17, -0.19, -0.36);
  const ads = sg ? new V3(0, -0.145, -0.34) : new V3(0, -0.118, -0.3);
  const p = hip.lerp(ads, player.ads);
  const hs = Math.hypot(player.vel.x, player.vel.z);
  p.x += Math.cos(player.bob) * 0.012 * (1 - player.ads * 0.8);
  p.y += Math.abs(Math.sin(player.bob)) * 0.012 * (1 - player.ads * 0.8) - (keys.ShiftLeft && hs > 4 ? 0.05 : 0);
  p.z += player.recoil * 0.06;
  let rx = player.recoil * 0.25, rz = 0;
  if (player.reloadT > 0) { const k = Math.sin(Math.min(1, player.reloadT / (sg ? 1.6 : 1.25)) * Math.PI); p.y -= k * 0.12; rx -= k * 0.6; rz = k * 0.4; }
  if (player.switchT > 0) p.y -= player.switchT * 0.6;
  vm.root.position.lerp(p, Math.min(1, dt * 18));
  vm.root.rotation.set(rx, 0, rz);
  vm.hands.position.set(0, 0, sg ? -0.05 : 0);
  // destello de boca de cañón
  const gun = fps ? (sg ? vm.shotgun : vm.pistol) : tpsGuns[player.cur];
  gun.userData.muzzle.getWorldPosition(vm.flash.position);
  if (vm.flashT > 0) { vm.flashT -= dt; if (vm.flashT <= 0) vm.flash.visible = false; }
  muzzleLight.position.copy(vm.flash.position);
  muzzleLight.intensity = Math.max(0, muzzleLight.intensity - dt * 900);
  // soldado en tercera persona
  if (!fps) {
    const s = soldier;
    s.root.position.copy(player.pos); s.root.rotation.y = player.yaw + Math.PI;
    const a = Math.sin(player.bob) * Math.min(1, hs / 3) * 0.7;
    s.P.lHip.rotation.x = a; s.P.rHip.rotation.x = -a;
    s.P.lKn.rotation.x = Math.max(0, -a) * 1.2; s.P.rKn.rotation.x = Math.max(0, a) * 1.2;
    s.P.arms.rotation.x = player.pitch * -1 + player.recoil * -0.2;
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
    flashlight.position.copy(camPos).addScaledVector(right, 0.1).addScaledVector(fwd, 0.5).add(new V3(0, -0.08, 0));
  } else {
    flashlight.position.set(player.pos.x, player.pos.y + lerp(1.4, 0.95, player.crouch), player.pos.z).addScaledVector(fwd, 0.45);
    flashlight.position.x += Math.cos(player.yaw) * 0.15; flashlight.position.z -= Math.sin(player.yaw) * 0.15;
  }
  flashlight.target.position.copy(aimPoint);
  // luz de relleno muy tenue para que el arma / el soldado no sean una silueta negra
  if (player.view === 'fps') { fillLight.position.copy(camPos).add(new V3(0, 0.25, 0)); fillLight.distance = 1.2; fillLight.intensity = 0.35; }
  else { fillLight.position.copy(camera.position).add(new V3(0, 0.6, 0)); fillLight.distance = 4.5; fillLight.intensity = 1.2; }
  let on = player.flash && player.battery > 0 && G.state !== 'dying';
  let k = 1;
  if (player.battery < 15) k = Math.random() < 0.08 ? 0.1 : 0.55 + player.battery / 40;
  if (player.flashFlicker > 0) k = Math.random() < 0.5 ? 0 : 0.4;
  const I = on ? 70 * k * clamp(t / 4.5, 0.3, 1) : 0; // adaptación: evita quemar superficies muy cercanas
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
      moon.intensity = 0.2 + seq[idx] * 1.2; hemi.intensity = G.level.hemi + seq[idx] * 0.15;
    } else { moon.intensity = 0.2; hemi.intensity = G.level.hemi; }
  }
  if (G.level.curtains) G.level.curtains.forEach((c, i) => { c.rotation.z = Math.sin(G.time * 0.8 + i) * 0.03; });
  if (G.gateOpen > 0 && G.gateOpen < 1) { G.gateOpen = Math.min(1, G.gateOpen + dt * 0.4); G.level.gate.position.y = G.gateOpen * (G.level.ceiling - 0.3); }
}

// ------------------------------------------------------------ HUD
const markerEls = [];
let toastT = 0;
function toast(t) { const el = $('toast'); el.textContent = t; el.style.opacity = 1; toastT = 1.6; }
function updateHUD(dt) {
  const w = weapon();
  $('hp-bar').style.width = `${Math.max(0, player.health)}%`;
  $('st-bar').style.width = `${player.stamina}%`;
  $('sa-bar').style.width = `${player.sanity}%`;
  $('bat-bar').style.width = `${player.battery}%`;
  $('bat-bar').style.background = player.battery < 15 ? '#a33' : '#cfc9a8';
  $('ammo').innerHTML = `${w.mag}<small> / ${w.reserve}</small>`;
  $('wname').textContent = player.cur === 'shotgun' ? 'ESCOPETA M-87' : 'PISTOLA 9MM';
  $('ammo').classList.toggle('low', w.mag <= Math.ceil(w.size / 4));
  $('reload-hint').style.opacity = player.reloadT > 0 ? 1 : w.mag === 0 && w.reserve === 0 ? 1 : 0;
  $('reload-hint').textContent = player.reloadT > 0 ? 'RECARGANDO...' : 'SIN MUNICIÓN';
  $('crosshair').style.opacity = player.ads > 0.6 ? 0.25 : 0.85;
  $('crosshair').style.setProperty('--gap', `${6 + Math.hypot(player.vel.x, player.vel.z) * 2 + player.recoil * 8}px`);
  $('view-ind').textContent = player.view === 'fps' ? '1ª PERSONA [V]' : '3ª PERSONA [V]';
  $('sanity-warn').style.opacity = player.sanity < 25 ? 0.6 + Math.sin(G.time * 5) * 0.4 : 0;
  if (toastT > 0) { toastT -= dt; if (toastT <= 0) $('toast').style.opacity = 0; }
  // marcadores de objetivo (estilo militar)
  const targets = [];
  const st = G.stage;
  if (st?.type === 'collect') G.items.forEach((it) => { if (!it.done && !it.locked && it.id === st.item) targets.push(it.pos); });
  if (st?.type === 'reach') targets.push(new V3(st.pos.x, 1, st.pos.z));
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
  if (!G.level) return;
  horror.uniforms.time.value = now / 1000;
  if (G.state === 'playing' || G.state === 'dying') {
    G.time += dt; G.stats.time += dt;
    if (G.state === 'playing') { updatePlayer(dt); updateStage(dt); director(dt); updateRadio(dt); }
    if (G.state === 'dying') {
      player.deathT += dt;
      horror.uniforms.black.value = Math.min(0.85, player.deathT * 0.4);
      if (player.deathT > 2.4) gameOver();
    }
    if (G.state !== 'dying' || player.deathT < 3) {
      G.flowT -= dt;
      if (G.flowT <= 0) { G.flowT = 0.35; nav.flow(player.pos.x, player.pos.z); }
      for (const e of G.enemies) e.update(dt);
      G.enemies = G.enemies.filter((e) => !e.removed);
      specter.update(dt);
    }
    // disparadores de sustos
    for (const t of G.triggers) if (!t.fired && Math.hypot(t.x - player.pos.x, t.z - player.pos.z) < t.r) { t.fired = true; scare(t.kind); }
    updateFixtures(dt); updateWeather(dt);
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
  if (e.code === 'KeyR') reload();
  if (e.code === 'KeyF') { player.flash = !player.flash; audio.click(); }
  if (e.code === 'KeyV') player.view = player.view === 'fps' ? 'tps' : 'fps';
  if ((e.code === 'Digit1' && player.cur !== 'pistol') || (e.code === 'Digit2' && player.cur !== 'shotgun') || e.code === 'KeyQ') {
    player.cur = e.code === 'Digit1' ? 'pistol' : e.code === 'Digit2' ? 'shotgun' : player.cur === 'pistol' ? 'shotgun' : 'pistol';
    player.reloadT = 0; player.switchT = 0.35; audio.reload('pistol');
  }
  if (e.code === 'Escape' && G.pointerFallback) pause();
  if (['Space', 'ControlLeft', 'Tab'].includes(e.code)) e.preventDefault();
});
addEventListener('keyup', (e) => { keys[e.code] = false; });
addEventListener('wheel', (e) => {
  if (G.state !== 'playing') return;
  player.cur = player.cur === 'pistol' ? 'shotgun' : 'pistol'; player.reloadT = 0; player.switchT = 0.35;
});
addEventListener('blur', () => { for (const k in keys) keys[k] = false; mouseDown = mouseRight = false; });

// ------------------------------------------------------------ Pantallas y menús
const screens = ['warning', 'menu', 'missions', 'settings', 'loading', 'briefing', 'pause', 'dead', 'win', 'controls'];
function showScreen(id) { screens.forEach((s) => $(s).classList.toggle('hidden', s !== id)); }
function hideScreens() { screens.forEach((s) => $(s).classList.add('hidden')); }
function pause() {
  if (G.state !== 'playing') return;
  G.state = 'paused'; mouseDown = mouseRight = false; for (const k in keys) keys[k] = false;
  audio.ctx?.suspend(); showScreen('pause');
}
function resume() { hideScreens(); G.state = 'playing'; audio.ctx?.resume(); lockPointer(); }
function gameOver() {
  G.state = 'dead'; document.exitPointerLock?.();
  $('dead-text').textContent = pick(['Nadie vendrá a buscarte.', 'Ahora eres uno de ellos.', 'La oscuridad siempre gana.', 'Escucha... ya no estás solo.']);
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
  MISSIONS.forEach((m, i) => {
    const b = document.createElement('button'); b.className = 'mission';
    const locked = i > progress;
    b.innerHTML = `<span class="mt">${m.title}</span><span class="mp">${m.place} · ${m.time}</span>${i < progress ? '<span class="done">✔ COMPLETADA</span>' : locked ? '<span class="lock">BLOQUEADA</span>' : ''}`;
    b.disabled = locked;
    b.onclick = () => { audio.init(); loadMission(i); };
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
document.querySelectorAll('.back').forEach((b) => (b.onclick = () => showScreen(b.dataset.to === 'auto' ? settingsBack : b.dataset.to)));
$('btn-start').onclick = () => startMission();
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
window.__nocturno = { G, player, loadMission, startMission, scare, settings, camera, renderer };
