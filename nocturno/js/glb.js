// Modelos 3D externos (.glb). Si existe nocturno/models/<criatura>.glb se usa en lugar del modelo procedural.
// Nombres: llorona.glb, cadejo.glb, chupacabras.glb, siguanaba.glb, sombreron.glb  (cadejo_negro usa cadejo.glb, más grande).
// Animaciones opcionales dentro del .glb, por nombre: idle, walk, run, attack, death (también en inglés/español: caminar, correr, ataque, muerte).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as skClone } from 'three/addons/utils/SkeletonUtils.js';

const HEIGHT = { llorona: 1.95, siguanaba: 1.95, cadejo: 1.25, cadejo_negro: 1.85, chupacabras: 1.3, sombreron: 1.3 };
const SRC = { cadejo_negro: 'cadejo' };
const ALIASES = { idle: ['idle', 'reposo', 'quieto', 'breath'], walk: ['walk', 'caminar', 'stalk'], run: ['run', 'correr', 'sprint', 'gallop'], attack: ['attack', 'ataque', 'bite', 'claw', 'hit'], death: ['death', 'die', 'muerte', 'dead'] };
export const GLB = {};
let loader = null;

export async function preloadGLB() {
  loader = loader || new GLTFLoader();
  const names = [...new Set(Object.keys(HEIGHT).map((t) => SRC[t] || t))].filter((n) => GLB[n] === undefined);
  await Promise.all(names.map(async (n) => {
    try {
      const r = await fetch(`./models/${n}.glb`, { method: 'HEAD', cache: 'no-cache' });
      if (!r.ok || !/model|octet|gltf/.test(r.headers.get('content-type') || 'model')) { GLB[n] = null; return; }
      GLB[n] = await loader.loadAsync(`./models/${n}.glb`);
    } catch (e) { GLB[n] = null; }
  }));
}

export function makeFromGLB(type) {
  const g = GLB[SRC[type] || type];
  if (!g) return null;
  const model = skClone(g.scene);
  const box = new THREE.Box3().setFromObject(model);
  const s = HEIGHT[type] / Math.max(0.01, box.max.y - box.min.y);
  model.scale.setScalar(s);
  model.position.set(-(box.min.x + box.max.x) / 2 * s, -box.min.y * s, -(box.min.z + box.max.z) / 2 * s);
  const root = new THREE.Group(), body = new THREE.Group(); body.add(model); root.add(body);
  const hit = [], mats = [];
  model.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false;
    o.material = Array.isArray(o.material) ? o.material.map((m) => m.clone()) : o.material.clone();
    for (const m of [].concat(o.material)) { m.transparent = true; mats.push(m); }
    o.userData.part = 'body'; hit.push(o);
  });
  const head = new THREE.Mesh(new THREE.SphereGeometry(HEIGHT[type] * 0.1, 8, 6), new THREE.MeshBasicMaterial({ visible: false }));
  const quad = /cadejo|chupa/.test(type);
  head.position.set(0, HEIGHT[type] * (quad ? 0.75 : 0.9), quad ? 0.45 * HEIGHT[type] : 0.05);
  head.userData.part = 'head'; body.add(head); hit.push(head);
  const clips = {};
  for (const c of g.animations) {
    const n = c.name.toLowerCase();
    for (const [k, al] of Object.entries(ALIASES)) if (!clips[k] && al.some((a) => n.includes(a))) clips[k] = c;
  }
  if (!clips.idle && g.animations.length) clips.idle = g.animations[0];
  return { root, P: { body }, hit, mats, glb: { mixer: new THREE.AnimationMixer(model), clips, action: null, cur: '' } };
}
