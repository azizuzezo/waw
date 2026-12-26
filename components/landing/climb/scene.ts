import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { createBird } from './bird';
import { FLAG_H, FLAG_W, paintFlag } from './flags';
import { TASKS } from './recorded';
import { useClimb } from './store';

/* The Waw mark as a mountain range. A small peacock climbs it while the page
   scrolls, from the camp on the first peak to the flag on the last, and at every
   stop one product of Sarvam does its work. Shapes come from Sculta, everything
   that moves is moved here. */

type Vec3 = [number, number, number];
interface Shot { eye: Vec3; at: Vec3; /** Where the subject sits, as a share of the screen from the middle. */ shift: [number, number]; tall?: { eye?: Vec3; at?: Vec3; shift?: [number, number] } }
interface Light { sun: Vec3; sunColor: string; sunPower: number; sky: string; ground: string; fill: number; lamp: number; stars: number; disc: [number, number, number]; discColor: string; cloud: string }

export const HERO = 0;
export const SUMMIT = 6;
export const FINALE = 7;
const FOV = 32;

const SHOTS: Shot[] = [
  { eye: [1.2, 6.2, 30], at: [1.2, 5.4, 0], shift: [0.1, -0.12], tall: { eye: [1.9, 6.5, 75], at: [1.9, 5, 0], shift: [0, -0.24] } },
  { eye: [-3.9, 5.7, 7.6], at: [-6.35, 4.75, 0.1], shift: [0.21, -0.03], tall: { eye: [-3.9, 6.6, 10.5], shift: [0, 0.31] } },
  { eye: [-5.2, 4.3, 9.2], at: [-3.45, 2.35, 0], shift: [-0.21, -0.02], tall: { eye: [-4.8, 5, 13], shift: [0, 0.31] } },
  { eye: [2.2, 6.1, 9.6], at: [0.35, 5.7, 0], shift: [0.21, -0.02], tall: { eye: [2, 6.8, 13.5], shift: [0, 0.31] } },
  { eye: [1.5, 5.2, 9.6], at: [2.3, 3.6, 0.4], shift: [-0.2, 0], tall: { eye: [1.6, 6, 13.5], shift: [0, 0.31] } },
  { eye: [4.9, 8.4, 12.2], at: [7.75, 8.75, 0], shift: [0.2, -0.02], tall: { eye: [5.4, 8.9, 14], at: [7.3, 8.8, 0], shift: [0, 0.3] } },
  { eye: [4, 8, 14.6], at: [7.7, 9.1, 0], shift: [0.2, 0.01], tall: { eye: [5, 8.4, 21], at: [7.9, 9.3, 0], shift: [0, 0.27] } },
  { eye: [0.8, 5.4, 33], at: [0.8, 5.2, 0], shift: [0.08, -0.14], tall: { eye: [1.9, 5.6, 75], at: [1.9, 5, 0], shift: [0, -0.18] } },
];
const FLAG_SHOT: Shot = { eye: [4.6, 8.6, 17], at: [8.8, 9.6, 0], shift: [0.24, 0.02], tall: { eye: [6.5, 9, 24], at: [8.8, 9.6, 0], shift: [0, -0.22] } };

const DAY: Light[] = [
  { sun: [-7, 10, 9], sunColor: '#fff0d4', sunPower: 2.7, sky: '#d3e6ff', ground: '#8fb0e6', fill: 1.55, lamp: 0, stars: 0, disc: [0.13, 0.33, 0.9], discColor: '#fff6df', cloud: '#ffffff' },
  { sun: [-10, 5, 7], sunColor: '#ffd49a', sunPower: 2.9, sky: '#d9e7ff', ground: '#9aa8dc', fill: 1.45, lamp: 0.5, stars: 0, disc: [-0.32, 0.22, 1.2], discColor: '#ffeec4', cloud: '#fff6ea' },
  { sun: [-5, 11, 8], sunColor: '#fff2dc', sunPower: 2.8, sky: '#d3e6ff', ground: '#8fb0e6', fill: 1.55, lamp: 0, stars: 0, disc: [0.3, 0.42, 1], discColor: '#fffaea', cloud: '#ffffff' },
  { sun: [2, 13, 8], sunColor: '#ffffff', sunPower: 2.8, sky: '#d6e9ff', ground: '#93b6ea', fill: 1.6, lamp: 0, stars: 0, disc: [-0.3, 0.6, 1], discColor: '#ffffff', cloud: '#ffffff' },
  { sun: [9, 9, 7], sunColor: '#ffdca8', sunPower: 3, sky: '#f3ead9', ground: '#9a9ad0', fill: 1.45, lamp: 0.1, stars: 0, disc: [0.3, 0.4, 1.2], discColor: '#fff0c4', cloud: '#fff6ea' },
  { sun: [10, 7, 7], sunColor: '#ffbd7c', sunPower: 3, sky: '#ffe2c9', ground: '#8b8bc8', fill: 1.35, lamp: 0.4, stars: 0, disc: [-0.02, 0.1, 1.9], discColor: '#ffe2a6', cloud: '#ffe9d6' },
  { sun: [-9, 4.5, 7], sunColor: '#ffa066', sunPower: 3, sky: '#ffcfb4', ground: '#6a64ad', fill: 1.25, lamp: 0.8, stars: 0.15, disc: [-0.05, -0.12, 2.6], discColor: '#ffdf9a', cloud: '#ffd2b8' },
  { sun: [-9, 5, 8], sunColor: '#ffbf8a', sunPower: 2.6, sky: '#aebcf5', ground: '#4b5aa3', fill: 1.3, lamp: 1.7, stars: 0.5, disc: [0.02, -0.2, 2.5], discColor: '#ffe3a8', cloud: '#ffd9c6' },
];
/* Dark theme: the same climb by moonlight, with a last glow of the sun at the top. */
const NIGHT: Light[] = DAY.map((d, i) => ({
  ...d, sunColor: i >= SUMMIT ? '#ffb48a' : '#b7ceff', sunPower: i >= SUMMIT ? 1.7 : 1.75, sky: i >= SUMMIT ? '#7d79b8' : '#6e92dd', ground: '#26355f',
  fill: 1.1, lamp: 1, stars: 1, disc: i >= SUMMIT ? d.disc : [d.disc[0], d.disc[1], 0.8], discColor: i >= SUMMIT ? '#ffcf96' : '#e8efff', cloud: i >= SUMMIT ? '#b08aa6' : '#7f9bd6',
}));

/** Where along the trail (by x) the climber stands at each stop. */
const STANDS = [-6.2, -6.2, -3.35, 0.4, 2.75, 6.85, 6.85, 6.85];
const lerp = THREE.MathUtils.lerp;
const clamp01 = (n: number) => Math.min(1, Math.max(0, n));
const smooth = (n: number) => { const x = clamp01(n); return x * x * (3 - 2 * x); };
/** The same easing at any frame rate. */
const ease = (from: number, to: number, speed: number, dt: number) => lerp(from, to, 1 - Math.exp(-speed * dt));
const noise = (a: number, b: number) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };

interface Shape { geometry: THREE.BufferGeometry; material: THREE.MeshStandardMaterial }

export interface ClimbScene {
  /** 0 is the first screen, 1 to 5 the stops, 6 the last screen. Fractions are on the way. */
  stage: (value: number, jump?: boolean) => void;
  visible: (on: boolean) => void;
  dark: (on: boolean) => void;
  resize: () => void;
  point: (x: number, y: number) => void;
  drag: (dx: number) => void;
  /** What is under a point of the screen, if it does something. */
  pick: (x: number, y: number) => 'flag' | 'bell' | 'bird' | null;
  touch: () => void;
  ring: () => void;
  dispose: () => void;
}

export async function createScene(canvas: HTMLCanvasElement, options: { calm: boolean; dark: boolean; onReady: () => void }): Promise<ClimbScene> {
  const loader = new GLTFLoader();
  const images = new THREE.TextureLoader();
  const [rangeFile, propsFile, letters, billPhoto] = await Promise.all([
    loader.loadAsync('/models/range.glb'), loader.loadAsync('/models/props.glb'), images.loadAsync('/models/letters.webp'), images.loadAsync('/shots/bill.webp'),
  ]);
  letters.colorSpace = billPhoto.colorSpace = THREE.SRGBColorSpace;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0, 0);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.5, 160);
  scene.add(camera);

  /* ---------- Shapes ---------- */
  // The files hold small integers to stay light. Turn them into plain metres once.
  const shapes = new Map<string, Shape[]>();
  for (const root of [rangeFile.scene, propsFile.scene]) {
    root.updateMatrixWorld(true);
    for (const part of root.children) part.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const from = o.geometry as THREE.BufferGeometry;
      const to = new THREE.BufferGeometry();
      for (const name of ['position', 'normal']) {
        const a = from.getAttribute(name);
        if (!a) continue;
        const plain = new Float32Array(a.count * 3);
        for (let i = 0; i < a.count; i++) { plain[i * 3] = a.getX(i); plain[i * 3 + 1] = a.getY(i); plain[i * 3 + 2] = a.getZ(i); }
        to.setAttribute(name, new THREE.BufferAttribute(plain, 3));
      }
      to.setIndex(from.index);
      to.applyMatrix4(o.matrixWorld);
      // A part with two materials arrives as a group of two meshes.
      shapes.set(part.name, [...(shapes.get(part.name) ?? []), { geometry: to, material: o.material as THREE.MeshStandardMaterial }]);
    });
  }
  const shape = (name: string) => {
    const found = shapes.get(name)?.[0];
    if (!found) throw new Error(`No shape called ${name}`);
    return found;
  };
  const make = (name: string, shadow = true) => {
    const group = new THREE.Group();
    for (const { geometry, material } of shapes.get(name) ?? [shape(name)]) {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.castShadow = shadow;
      mesh.receiveShadow = true;
      group.add(mesh);
    }
    return group;
  };
  const many = (name: string, count: number, shadow = true) => {
    const mesh = new THREE.InstancedMesh(shape(name).geometry, shape(name).material, count);
    mesh.castShadow = shadow;
    mesh.receiveShadow = shadow;
    mesh.frustumCulled = false;
    return mesh;
  };

  /* ---------- The range ---------- */
  const land = shape('range').geometry.toNonIndexed();
  land.computeVertexNormals();
  {
    const p = land.getAttribute('position'), n = land.getAttribute('normal');
    const paint = new Float32Array(p.count * 3);
    const [snow, shade, rock, deep, grass, moss] = ['#ffffff', '#e6e8ff', '#a9aee8', '#7076c4', '#9be3bd', '#54bd98'].map((c) => new THREE.Color(c));
    const c = new THREE.Color();
    for (let i = 0; i < p.count; i += 3) {
      const y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3, x = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, up = n.getY(i);
      const r = noise(i, 3);
      const snowline = (x > 4 ? 4.3 : 2.95) + Math.sin(x * 2.3 + p.getZ(i) * 1.7) * 0.35;
      if (y > snowline && up > 0.4) c.lerpColors(shade, snow, 0.35 + r * 0.65);
      else if (y < 0.75 + Math.sin(x * 1.3 + p.getZ(i)) * 0.45 && up > 0.45) c.lerpColors(moss, grass, r);
      else c.lerpColors(deep, rock, 0.25 + r * 0.6 + (up - 0.6) * 0.5);
      for (let k = 0; k < 3; k++) c.toArray(paint, (i + k) * 3);
    }
    land.setAttribute('color', new THREE.BufferAttribute(paint, 3));
  }
  const landMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95, transparent: true });
  // The foot of the range melts into the sky, so it never ends in an edge.
  landMaterial.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLand;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLand = position;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLand;')
      .replace('#include <opaque_fragment>', 'diffuseColor.a *= smoothstep(-2.0, -0.1, vLand.y) * smoothstep(17.0, 13.0, abs(vLand.x));\n#include <opaque_fragment>');
  };
  const range = new THREE.Mesh(land, landMaterial);
  range.castShadow = range.receiveShadow = true;
  range.renderOrder = -1;
  scene.add(range);

  const ray = new THREE.Raycaster();
  // How high the ground is. Thousands of questions at the start, so faces are sorted into squares first.
  const CELL = 0.8;
  const squares = new Map<string, number[]>();
  const ground = land.getAttribute('position').array;
  for (let i = 0; i < ground.length; i += 9) {
    const xs = [ground[i], ground[i + 3], ground[i + 6]], zs = [ground[i + 2], ground[i + 5], ground[i + 8]];
    for (let a = Math.floor(Math.min(...xs) / CELL); a <= Math.floor(Math.max(...xs) / CELL); a++) {
      for (let b = Math.floor(Math.min(...zs) / CELL); b <= Math.floor(Math.max(...zs) / CELL); b++) {
        const key = `${a},${b}`, list = squares.get(key);
        if (list) list.push(i); else squares.set(key, [i]);
      }
    }
  }
  const groundAt = (x: number, z: number) => {
    let top = -2;
    for (const i of squares.get(`${Math.floor(x / CELL)},${Math.floor(z / CELL)}`) ?? []) {
      const [ax, ay, az, bx, by, bz, cx, cy, cz] = ground.slice(i, i + 9);
      const area = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
      const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / area, v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / area;
      if (u >= -1e-6 && v >= -1e-6 && u + v <= 1 + 1e-6) top = Math.max(top, u * ay + v * by + (1 - u - v) * cy);
    }
    return top;
  };

  /* ---------- The trail ---------- */
  const trailZ = (x: number) => 0.34 + Math.sin(x * 1.9) * 0.12;
  const FROM = -6.6, TO = 6.95;
  const trail = Array.from({ length: 220 }, (_, i) => { const x = lerp(FROM, TO, i / 219); return new THREE.Vector3(x, groundAt(x, trailZ(x)), trailZ(x)); });
  const lengths = [0];
  for (let i = 1; i < trail.length; i++) lengths.push(lengths[i - 1] + trail[i].distanceTo(trail[i - 1]));
  const full = lengths[lengths.length - 1];
  const onTrail = (d: number, out: THREE.Vector3) => {
    const want = Math.min(full, Math.max(0, d));
    let i = 1;
    while (i < trail.length - 1 && lengths[i] < want) i++;
    return out.lerpVectors(trail[i - 1], trail[i], clamp01((want - lengths[i - 1]) / (lengths[i] - lengths[i - 1] || 1)));
  };
  const along = (x: number) => lengths[Math.round(clamp01((x - FROM) / (TO - FROM)) * 219)];
  const stands = STANDS.map(along);

  const STEPS = Math.floor(full / 0.27);
  const steps = many('step', STEPS, false);
  const stepMaterial = (steps.material = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.6, emissive: '#ffffff', emissiveIntensity: 0 }));
  // The glow takes the colour of its own step, so only the walked part lights up.
  stepMaterial.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n#if defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR )\ntotalEmissiveRadiance *= vColor.rgb;\n#endif');
  };
  const dummy = new THREE.Object3D();
  for (let i = 0; i < STEPS; i++) {
    onTrail(((i + 0.5) / STEPS) * full, dummy.position);
    dummy.scale.setScalar(1.15);
    dummy.updateMatrix();
    steps.setMatrixAt(i, dummy.matrix);
    steps.setColorAt(i, new THREE.Color('#ffffff'));
  }
  scene.add(steps);
  const lit = new THREE.Color('#ffb21f'), unlit = new THREE.Color('#e4edfb');
  let litSteps = -1;

  /* ---------- Trees, stones, clouds ---------- */
  {
    const spots: [number, number, number][] = [];
    for (let i = 0; spots.length < 120 && i < 3000; i++) {
      const x = -13 + noise(i, 1) * 27, z = -3 + noise(i, 2) * 9.5, y = groundAt(x, z);
      if (y < -0.7 || y > 1.45 || Math.abs(z - trailZ(x)) < 0.55 || (x > 0.2 && x < 4.6 && z > -0.8 && z < 2.6) || (x > -5.6 && x < -1.4 && z > -1 && z < 3.6)) continue;
      if (spots.some(([a, , b]) => Math.hypot(a - x, b - z) < 0.42)) continue;
      spots.push([x, y, z]);
    }
    for (const part of ['pine_trunk', 'pine_leaves']) {
      const pines = many(part, spots.length);
      spots.forEach(([x, y, z], i) => {
        dummy.position.set(x, y - 0.06, z);
        dummy.rotation.set(0, noise(i, 7) * 6, 0);
        dummy.scale.setScalar(0.55 + noise(i, 8) * 0.55);
        dummy.updateMatrix();
        pines.setMatrixAt(i, dummy.matrix);
      });
      scene.add(pines);
    }
    // Bare rock only: on snow they look like holes.
    const bare = Array.from({ length: 60 }, (_, i) => { const x = -9 + noise(i, 21) * 19, z = 0.9 + noise(i, 22) * 3.4; return [x, groundAt(x, z), z]; }).filter(([, y]) => y > -0.4 && y < 1.7).slice(0, 26);
    const stones = many('stone', bare.length);
    for (let i = 0; i < bare.length; i++) {
      dummy.position.set(bare[i][0], bare[i][1], bare[i][2]);
      dummy.rotation.set(noise(i, 23), noise(i, 24) * 6, 0);
      dummy.scale.setScalar(0.35 + noise(i, 25) * 0.6);
      dummy.updateMatrix();
      stones.setMatrixAt(i, dummy.matrix);
    }
    scene.add(stones);
    dummy.rotation.set(0, 0, 0);
  }

  const cloudMaterial = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1 });
  const PUFFS = 34;
  const puffs = many('cloud', PUFFS, false);
  puffs.material = cloudMaterial;
  const puffAt = Array.from({ length: PUFFS }, (_, i) => {
    const high = i >= 28;
    return high
      ? { x: noise(i, 31) * 44, y: 5.2 + noise(i, 32) * 5.5, z: -9 - noise(i, 33) * 6, s: 0.55 + noise(i, 34) * 0.6, v: 0.16 + noise(i, 35) * 0.14 }
      : { x: (i / 28) * 44 + noise(i, 31) * 1.5, y: -1.75 + noise(i, 32) * 0.7, z: i % 2 ? 4.6 + noise(i, 33) * 2 : -5 - noise(i, 33) * 4, s: 0.95 + noise(i, 34) * 0.8, v: 0.05 + noise(i, 35) * 0.07 };
  });
  scene.add(puffs);

  /* ---------- Camp ---------- */
  const place = (o: THREE.Object3D, x: number, z: number, scale = 1, turn = 0, lift = 0) => {
    o.position.set(x, groundAt(x, z) + lift, z);
    o.scale.setScalar(scale);
    o.rotation.y = turn;
    scene.add(o);
    return o;
  };
  const tent = new THREE.Group();
  tent.add(make('tent'), make('tent_lamp', false));
  place(tent, -7.45, -0.12, 0.95, 0.45, -0.02);
  const lampMaterial = shape('tent_lamp').material;
  lampMaterial.emissiveIntensity = 2;
  const lamp = new THREE.PointLight('#ffb454', 0, 5, 1.6);
  lamp.position.set(-7.25, tent.position.y + 0.55, 0.45);
  scene.add(lamp);

  const bellPost = new THREE.Group();
  const bellSwing = new THREE.Group();
  bellSwing.position.y = 0.98;
  bellSwing.add(make('bell'), make('bell_clapper'));
  bellSwing.scale.setScalar(1.35);
  bellPost.add(make('bell_frame'), bellSwing);
  place(bellPost, -6.5, -0.32, 0.85, -0.2);

  /* ---------- Saaras and Bulbul: the voice as rings ---------- */
  const rings = Array.from({ length: 4 }, () => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.022, 8, 48), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, depthWrite: false }));
    ring.visible = false;
    scene.add(ring);
    return ring;
  });

  /* ---------- Token Factory: one sign per task ---------- */
  const written = (width: number, height: number, paint: (ctx: CanvasRenderingContext2D, font: string) => void) => {
    const c = document.createElement('canvas');
    c.width = width;
    c.height = height;
    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    const again = () => { const ctx = c.getContext('2d'); if (ctx) { ctx.clearRect(0, 0, width, height); paint(ctx, getComputedStyle(document.body).fontFamily); map.needsUpdate = true; } };
    again();
    return { map, again };
  };
  const inks: (() => void)[] = [];
  const signs = TASKS.map((task, i) => {
    const g = new THREE.Group();
    const board = new THREE.Group();
    board.position.y = 0.98;
    board.rotation.z = [0.05, -0.04, 0.03][i];
    const face = written(780, 264, (ctx, font) => {
      ctx.fillStyle = '#10213F';
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'center';
      const words = task.title.split(' '), half = Math.ceil(words.length / 2);
      const rows = task.title.length > 17 ? [words.slice(0, half).join(' '), words.slice(half).join(' ')] : [task.title];
      ctx.font = `700 84px ${font}`;
      rows.forEach((row, n) => ctx.fillText(row, 390, 132 + (n - (rows.length - 1) / 2) * 96, 720));
    });
    inks.push(face.again);
    const words = new THREE.Mesh(new THREE.PlaneGeometry(1.26, 0.426), new THREE.MeshStandardMaterial({ map: face.map, transparent: true, roughness: 0.9 }));
    words.position.z = 0.034;
    board.add(make('sign_board'), words);
    g.add(make('sign_post'), board);
    place(g, [-4.75, -3.4, -1.98][i], [-0.35, -0.6, -0.3][i], 0.001, [0.1, -0.06, -0.16][i], -0.06);
    return { g, up: 0, v: 0 };
  });

  /* ---------- Prism: light goes in, a likelihood for every task comes out ---------- */
  const prism = new THREE.Group();
  const HANG = new THREE.Vector3(-0.55, groundAt(0, 0) + 2.75, 0.1);
  prism.position.copy(HANG);
  scene.add(prism);
  const crystal = new THREE.Group();
  {
    const { geometry } = shape('crystal');
    const glass = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.15, metalness: 0, transparent: true, opacity: 0.6, flatShading: true, emissive: '#d9d4ff', emissiveIntensity: 0.45, depthWrite: false }));
    glass.rotation.x = Math.PI / 2;
    glass.castShadow = true;
    // Lines are always one pixel wide, so the edges are thin rods.
    const rim = new THREE.Group();
    const ends = new THREE.EdgesGeometry(geometry, 30).getAttribute('position');
    const white = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    for (let i = 0; i < ends.count; i += 2) {
      const from = new THREE.Vector3().fromBufferAttribute(ends, i), to = new THREE.Vector3().fromBufferAttribute(ends, i + 1), way = to.clone().sub(from);
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, way.length(), 8), white);
      rod.position.copy(from).add(to).multiplyScalar(0.5);
      rod.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.normalize());
      rim.add(rod);
    }
    rim.rotation.x = Math.PI / 2;
    const upright = new THREE.Group();
    upright.rotation.z = Math.PI / 2;
    upright.add(glass, rim);
    crystal.add(upright);
    crystal.scale.set(1, 1, 0.6);
  }
  prism.add(crystal);
  const light = (hue: string) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 0.04), new THREE.MeshBasicMaterial({ color: hue, transparent: true, opacity: 0.92 }));
    mesh.geometry.translate(0.5, 0, 0);
    prism.add(mesh);
    return mesh;
  };
  const beamIn = light('#ffffff');
  beamIn.position.set(-3.4, 0.9, 0);
  beamIn.rotation.z = -0.27;
  const RAYS = ['#ffb21f', '#1673e6', '#f2795a'];
  const rays = TASKS.map((task, i) => {
    const mesh = light(RAYS[i]);
    mesh.position.set(0.3, 0.02 - i * 0.12, 0);
    const label = written(256, 128, (ctx, font) => {
      ctx.fillStyle = '#10213F';
      ctx.beginPath(); ctx.roundRect(8, 14, 240, 100, 50); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = `700 66px ${font}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${Math.round(task.harm * 100)}%`, 128, 67);
    });
    inks.push(label.again);
    const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: label.map, transparent: true }));
    prism.add(tag);
    return { mesh, tag, angle: [0.42, 0.02, -0.36][i], long: 0 };
  });

  /* ---------- Document AI: a bill, and a light that reads it ---------- */
  const bill = new THREE.Group();
  const BILL_W = 1.75, BILL_H = BILL_W * (1240 / 900);
  {
    const sheet = new THREE.Mesh(new THREE.BoxGeometry(BILL_W, BILL_H, 0.03), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9 }));
    sheet.castShadow = true;
    const print = new THREE.Mesh(new THREE.PlaneGeometry(BILL_W, BILL_H), new THREE.MeshStandardMaterial({ map: billPhoto, roughness: 0.9 }));
    print.position.z = 0.017;
    billPhoto.anisotropy = 4;
    bill.add(sheet, print);
  }
  const scan = new THREE.Mesh(new THREE.PlaneGeometry(BILL_W * 1.12, 0.05), new THREE.MeshBasicMaterial({ color: '#19c79b' }));
  const veil = new THREE.Mesh(new THREE.PlaneGeometry(BILL_W, 1), new THREE.MeshBasicMaterial({ color: '#19c79b', transparent: true, opacity: 0.2, depthWrite: false }));
  scan.position.z = 0.05;
  veil.position.z = 0.03;
  bill.add(scan, veil);
  scene.add(bill);

  /* ---------- The flag ---------- */
  const TOP = new THREE.Vector3(7.55, groundAt(7.55, 0) - 0.08, 0);
  const poleGroup = new THREE.Group();
  poleGroup.position.copy(TOP);
  const pole = new THREE.Group();
  pole.add(make('pole'), make('pole_ball'));
  pole.scale.set(1.25, 1.42, 1.25);
  poleGroup.add(pole);
  scene.add(poleGroup);

  const CW = 3.6, CH = 2.4, NX = 30, NY = 12;
  const paintCanvas = document.createElement('canvas');
  paintCanvas.width = FLAG_W;
  paintCanvas.height = FLAG_H;
  const texture = new THREE.CanvasTexture(paintCanvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const cloth = new THREE.PlaneGeometry(CW, CH, NX, NY);
  cloth.translate(CW / 2, -CH / 2, 0);
  const rest = Float32Array.from(cloth.getAttribute('position').array);
  const flag = new THREE.Mesh(cloth, new THREE.MeshStandardMaterial({ map: texture, side: THREE.DoubleSide, roughness: 0.85, emissive: '#ffffff', emissiveMap: texture, emissiveIntensity: 0.38 }));
  flag.castShadow = true;
  flag.frustumCulled = false;
  poleGroup.add(flag);
  const FLAG_Y = 4.18;
  const repaint = () => {
    const s = useClimb.getState();
    paintFlag(paintCanvas, s.flag, s.word || s.task, s.drawing);
    texture.needsUpdate = true;
  };
  const wave = (t: number, gust: number) => {
    const p = cloth.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const x = rest[i * 3], y = rest[i * 3 + 1], u = x / CW, v = -y / CH;
      const a = u * (0.2 + gust * 0.26);
      const phase = u * 7.2 - t * (3.1 + gust * 3) + v * 0.9;
      p.setXYZ(i, x * (0.965 - gust * 0.02) + Math.cos(phase) * a * 0.12, y - u * u * (0.2 - gust * 0.16) + Math.sin(phase * 0.6 + 1) * a * 0.22, Math.sin(phase) * a + Math.sin(phase * 1.9 + v * 3) * a * 0.22);
    }
    p.needsUpdate = true;
    cloth.computeVertexNormals();
  };

  /* ---------- Bunting: a letter for each language, from the camp to the flag ---------- */
  const bunting: { flag: THREE.Mesh; swing: number }[] = [];
  {
    const cloths = Array.from({ length: 12 }, (_, i) => {
      const g = new THREE.PlaneGeometry(0.46, 0.46);
      g.translate(0, -0.23, 0);
      const uv = g.getAttribute('uv');
      for (let k = 0; k < uv.count; k++) uv.setXY(k, ((i % 4) + uv.getX(k)) / 4, 1 - (Math.floor(i / 4) + 1 - uv.getY(k)) / 3);
      return g;
    });
    const print = new THREE.MeshStandardMaterial({ map: letters, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.85, emissive: '#ffffff', emissiveMap: letters, emissiveIntensity: 0.3 });
    const thread = new THREE.MeshStandardMaterial({ color: '#10213f', roughness: 1 });
    const mastAt = (x: number, z: number) => { const m = place(make('mast'), x, z, 1.15, 0, -0.1); return new THREE.Vector3(x, m.position.y + 1.7, z); };
    const a = mastAt(-5.75, -0.75), b = mastAt(-0.75, -0.8);
    const c = new THREE.Vector3(TOP.x, TOP.y + 4.12, -0.12);
    let letter = 0;
    for (const [from, to, sag, count] of [[a, b, 0.95, 11], [b, c, 1.5, 15]] as [THREE.Vector3, THREE.Vector3, number, number][]) {
      const rope = Array.from({ length: 25 }, (_, i) => { const u = i / 24, p = from.clone().lerp(to, u); p.y -= Math.sin(u * Math.PI) * sag; return p; });
      const curve = new THREE.CatmullRomCurve3(rope);
      scene.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 60, 0.012, 5), thread));
      for (let i = 0; i < count; i++) {
        const flag = new THREE.Mesh(cloths[letter++ % 12], print);
        const u = (i + 0.8) / (count + 0.6), along = curve.getTangentAt(u);
        flag.position.copy(curve.getPointAt(u));
        flag.rotation.set(0, Math.atan2(-along.z, along.x), Math.atan2(along.y, Math.hypot(along.x, along.z)) * 0.75, 'YXZ');
        flag.castShadow = true;
        scene.add(flag);
        bunting.push({ flag, swing: noise(letter, 51) * 6 });
      }
    }
  }

  /* ---------- The peacock ---------- */
  const bird = createBird((name) => make(name));
  bird.root.scale.setScalar(1.5);
  scene.add(bird.root);
  const HOP = 0.54;
  const HOPS = Math.floor(full / HOP);
  const restAt = (n: number, out: THREE.Vector3) => onTrail(Math.min(full, n * HOP), out);

  /* ---------- Paper bits when it is done ---------- */
  const BITS = 150;
  const bits = new THREE.InstancedMesh(new THREE.BoxGeometry(0.13, 0.012, 0.075), new THREE.MeshStandardMaterial({ roughness: 0.8 }), BITS);
  bits.frustumCulled = false;
  bits.visible = false;
  const bitColors = ['#ffc44d', '#ffffff', '#1673e6', '#a2e6cd', '#ffb7a1'].map((c) => new THREE.Color(c));
  const bit = Array.from({ length: BITS }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), r: Math.random() * 6 }));
  bit.forEach((_, i) => bits.setColorAt(i, bitColors[i % bitColors.length]));
  scene.add(bits);
  let party = 99;
  const celebrate = () => {
    party = 0;
    bits.visible = true;
    for (const b of bit) {
      b.p.set(TOP.x + (Math.random() - 0.5) * 0.6, TOP.y + 1, 0.4);
      b.v.set((Math.random() - 0.45) * 7, 5 + Math.random() * 6, (Math.random() - 0.3) * 5);
    }
  };

  /* ---------- Sky: sun or moon, stars, light ---------- */
  const glow = document.createElement('canvas');
  glow.width = glow.height = 256;
  {
    const g = glow.getContext('2d');
    if (g) {
      const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
      for (const [at, a] of [[0, 1], [0.27, 1], [0.29, 0.34], [0.55, 0.11], [1, 0]]) grad.addColorStop(at, `rgba(255,255,255,${a})`);
      g.fillStyle = grad;
      g.fillRect(0, 0, 256, 256);
    }
  }
  const disc = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(glow), depthWrite: false, transparent: true }));
  disc.renderOrder = -3;
  camera.add(disc);
  const starShape = new THREE.BufferGeometry();
  starShape.setAttribute('position', new THREE.BufferAttribute(Float32Array.from({ length: 260 * 3 }, (_, i) => (i % 3 === 0 ? (noise(i, 41) - 0.5) * 150 : i % 3 === 1 ? (noise(i, 42) - 0.42) * 70 : -110)), 3));
  const starMaterial = new THREE.PointsMaterial({ color: '#ffffff', size: 2.2, sizeAttenuation: false, transparent: true, depthWrite: false });
  const stars = new THREE.Points(starShape, starMaterial);
  stars.renderOrder = -4;
  stars.frustumCulled = false;
  camera.add(stars);

  const hemi = new THREE.HemisphereLight('#ffffff', '#88aadd', 1.5);
  const sun = new THREE.DirectionalLight('#ffffff', 2.5);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(window.innerWidth < 800 ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 13, bottom: -9, near: 1, far: 60 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.05;
  scene.add(hemi, sun, sun.target);

  /* ---------- State that moves ---------- */
  let width = 1, height = 1, tall = false;
  let wantStage = 0, stage = 0, wantFocus = 0, focus = 0;
  let night = options.dark ? 1 : 0, wantNight = night;
  let t = 0, last = 0, frame = 0, shown = true, dirty = true;
  let sits = Math.round(stands[0] / HOP), walked = sits * HOP, hopT = -1, hopTo = sits, flying = 0, inAir = false, fanUntil = 0, yawTo = -0.9;
  let gust = 0, swing = 0, swingV = 0;
  let mx = 0, my = 0, px = 0, py = 0, yaw = 0, yawV = 0, dragging = 0;
  let slow = 0, ratio = 1;
  const eye = new THREE.Vector3(), at = new THREE.Vector3(), a3 = new THREE.Vector3();
  const ca = new THREE.Color(), cb = new THREE.Color();
  const shift: [number, number] = [0, 0];

  const read = (shot: Shot) => {
    const m = tall ? shot.tall : undefined;
    return { eye: m?.eye ?? shot.eye, at: m?.at ?? shot.at, shift: m?.shift ?? shot.shift };
  };
  const color = (target: THREE.Color, key: 'sunColor' | 'sky' | 'ground' | 'discColor' | 'cloud', i: number, f: number) => {
    target.set(DAY[i][key]).lerp(ca.set(DAY[i + 1][key]), f);
    if (night > 0) target.lerp(cb.set(NIGHT[i][key]).lerp(ca.set(NIGHT[i + 1][key]), f), night);
  };
  const num = (get: (l: Light) => number, i: number, f: number) => lerp(lerp(get(DAY[i]), get(DAY[i + 1]), f), lerp(get(NIGHT[i]), get(NIGHT[i + 1]), f), night);

  const stopWatching = useClimb.subscribe((s, old) => {
    dirty = true;
    if (s.task !== old.task || s.word !== old.word || s.flag !== old.flag || s.strokes !== old.strokes || s.drawing !== old.drawing) repaint();
    if (s.flag !== old.flag || s.gust !== old.gust || s.word !== old.word) gust = 1;
    if (s.done && !old.done) { gust = 1; if (!options.calm) celebrate(); }
    wantFocus = s.focus ? 1 : 0;
  });

  const draw = (dt: number) => {
    const s = useClimb.getState();
    const calm = options.calm;
    const k = calm ? 1000 : 1;
    stage = ease(stage, wantStage, 5.5 * k, dt);
    focus = ease(focus, wantFocus, 3.2 * k, dt);
    night = ease(night, wantNight, 4 * k, dt);
    if (!s.still && !calm) t += dt;
    const i = Math.min(DAY.length - 2, Math.floor(stage)), f = stage - i;

    /* Camera */
    const A = read(SHOTS[i]), B = read(SHOTS[i + 1]), g = smooth(f);
    eye.set(...A.eye).lerp(a3.set(...B.eye), g);
    at.set(...A.at).lerp(a3.set(...B.at), g);
    // Pull back a little between two stops, so the whole mountain passes by.
    if (i > 0 && i < SUMMIT) eye.sub(at).multiplyScalar(1 + Math.sin(g * Math.PI) * 0.32).add(at);
    shift[0] = lerp(A.shift[0], B.shift[0], g);
    shift[1] = lerp(A.shift[1], B.shift[1], g);
    const lean = smooth(focus) * clamp01(1 - stage);
    if (lean > 0.001) {
      const F = read(FLAG_SHOT);
      eye.lerp(a3.set(...F.eye), lean);
      at.lerp(a3.set(...F.at), lean);
      shift[0] = lerp(shift[0], F.shift[0], lean);
      shift[1] = lerp(shift[1], F.shift[1], lean);
    }
    px = ease(px, mx, 3, dt);
    py = ease(py, my, 3, dt);
    if (!dragging) { yawV += (-yaw * 22 - yawV * 6.5) * Math.min(dt, 0.033); yaw += yawV * Math.min(dt, 0.033); }
    dragging = Math.max(0, dragging - dt);
    eye.sub(at).applyAxisAngle(a3.set(0, 1, 0), yaw + (calm ? 0 : px * 0.09)).add(at);
    if (!calm) eye.y += py * eye.distanceTo(at) * 0.035;
    camera.position.copy(eye);
    camera.lookAt(at);
    camera.setViewOffset(width, height, -shift[0] * width, shift[1] * height, width, height);

    /* Light */
    color(sun.color, 'sunColor', i, f);
    color(hemi.color, 'sky', i, f);
    color(hemi.groundColor, 'ground', i, f);
    color(cloudMaterial.color, 'cloud', i, f);
    sun.intensity = num((l) => l.sunPower, i, f);
    hemi.intensity = num((l) => l.fill, i, f);
    sun.target.position.set(1, 1, 0);
    sun.position.set(num((l) => l.sun[0], i, f), num((l) => l.sun[1], i, f), num((l) => l.sun[2], i, f)).normalize().multiplyScalar(28).add(sun.target.position);
    const glowing = num((l) => l.lamp, i, f);
    lamp.intensity = glowing * 9;
    stepMaterial.emissiveIntensity = glowing * 0.75;
    starMaterial.opacity = num((l) => l.stars, i, f) * 0.85;
    stars.visible = starMaterial.opacity > 0.01;
    const far = 100, hh = Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * far, hw = hh * (width / height);
    // On a phone the headline fills the top, so the sun of the first view sits lower.
    const low = tall ? clamp01(1 - stage) : 0;
    disc.position.set((lerp(num((l) => l.disc[0], i, f), -0.14, low) - shift[0]) * 2 * hw, (lerp(num((l) => l.disc[1], i, f), -0.21, low) - shift[1]) * 2 * hh, -far);
    disc.scale.setScalar(num((l) => l.disc[2], i, f) * 24 * (tall ? 0.6 : 1));
    color(disc.material.color, 'discColor', i, f);

    /* The climb: stone to stone in hops, or on the wing when the page moves far */
    const goal = Math.min(HOPS, Math.round(lerp(stands[i], stands[i + 1], g) / HOP));
    if (calm) { sits = hopTo = goal; walked = goal * HOP; }
    const away = goal * HOP - walked;
    if (inAir) {
      walked += away * (1 - Math.exp(-4.2 * dt));
      if (Math.abs(away) < 0.12) { inAir = false; sits = hopTo = goal; }
    } else if (hopT >= 0) {
      hopT += dt / (Math.abs(away) > HOP * 2.5 ? 0.3 : 0.4);
      const go = smooth((hopT - 0.22) / 0.62);
      walked = lerp(sits, hopTo, go) * HOP;
      if (hopT >= 1) { hopT = -1; sits = hopTo; walked = sits * HOP; }
    } else if (Math.abs(goal - sits) > 5) inAir = true;
    else if (goal !== sits) { hopT = 0; hopTo = sits + Math.sign(goal - sits); }
    flying = ease(flying, inAir ? 1 : 0, inAir ? 9 : 14, dt);
    const spot = bird.root.position;
    if (!inAir && hopT < 0) restAt(sits, spot); else onTrail(walked, spot);
    if (hopT > 0.22) {
      // A clean arc between the two stones, whatever the ground does in between.
      const u = clamp01((hopT - 0.22) / 0.62);
      spot.y = lerp(restAt(sits, a3).y, restAt(hopTo, a3).y, u) + Math.sin(u * Math.PI) * 0.42;
    }
    spot.y += 0.04 + smooth(flying) * Math.min(1.5, 0.5 + Math.abs(away) * 0.3) + (inAir ? Math.sin(t * 25) * 0.03 : 0);
    const standing = !inAir && hopT < 0;
    const proud = i === 0 ? stage < 0.35 : stage > FINALE - 0.6 || (s.done && stage > SUMMIT - 0.5);
    if (!standing) yawTo = away < 0 ? Math.PI + 0.5 : -0.5;
    else yawTo = Math.atan2(-(camera.position.z - spot.z), camera.position.x - spot.x) + (proud || t < fanUntil ? 0.12 : i >= 1 && Math.round(stage) === 4 ? 0.95 : 0.5);
    bird.update({
      dt, t, calm, flying, hop: hopT, yaw: yawTo, lookX: px, lookY: py, voice: s.voice,
      fan: standing && (proud || t < fanUntil) ? 1 : 0, cheer: s.done && Math.round(stage) === SUMMIT && standing,
    });

    /* Rings that leave the beak while it speaks */
    rings.forEach((ring, n) => {
      const u = (t * 0.75 + n / rings.length) % 1;
      ring.visible = s.speaking && !calm;
      if (!ring.visible) return;
      ring.position.copy(bird.beak()).addScaledVector(a3.copy(camera.position).sub(ring.position).normalize(), 0.15);
      ring.quaternion.copy(camera.quaternion);
      ring.scale.setScalar(0.18 + u * 1.7);
      ring.material.opacity = (1 - u) * 0.75;
    });

    const now = stage > SUMMIT ? STEPS : Math.round((walked / full) * STEPS);
    if (now !== litSteps) {
      litSteps = now;
      for (let n = 0; n < STEPS; n++) steps.setColorAt(n, n <= now ? lit : unlit);
      if (steps.instanceColor) steps.instanceColor.needsUpdate = true;
    }

    /* Wind */
    gust = ease(gust, 0, 0.9, dt);
    flag.position.y = FLAG_Y;
    if (!s.still || gust > 0.02 || dirty) wave(t, calm ? 0 : gust);
    for (const { flag: f, swing: w } of bunting) f.rotation.x = Math.sin(t * 2.7 + w) * 0.24 + Math.sin(t * 4.3 + w * 2) * 0.1 + gust * 0.4;
    swingV += (-swing * 60 - swingV * (s.still ? 9 : 1.6)) * Math.min(dt, 0.033);
    swing += swingV * Math.min(dt, 0.033);
    bellSwing.rotation.x = calm ? 0 : swing * 0.8;

    // Wide screens have a headline on the left of the first and the last view: no clouds behind it.
    const words = tall ? 0 : clamp01(Math.max(1 - stage, stage - SUMMIT));
    puffAt.forEach((c, n) => {
      const x = ((c.x + t * c.v) % 44) - 21;
      const edge = smooth((21 - Math.abs(x)) / 3 + 0.02) * (n >= 28 ? lerp(1, smooth((x - 2.5) / 3), words) : 1);
      dummy.position.set(x + 1, c.y + Math.sin(t * 0.4 + n) * 0.08, c.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(c.s * 1.25, c.s * 0.72, c.s).multiplyScalar(Math.max(0.001, edge));
      dummy.updateMatrix();
      puffs.setMatrixAt(n, dummy.matrix);
    });
    puffs.instanceMatrix.needsUpdate = true;

    /* Signs jump out of the ground when a task is found */
    signs.forEach((sign, n) => {
      const to = s.found > n && Math.abs(stage - 2) < 0.7 ? 1 : 0;
      if (calm) sign.up = to;
      else for (let k = 0; k < 4; k++) { const h = Math.min(dt, 0.05) / 4; sign.v += ((to - sign.up) * 210 - sign.v * 13) * h; sign.up += sign.v * h; }
      sign.g.visible = sign.up > 0.01;
      sign.g.scale.set(1.12 * Math.min(1, sign.up * 1.4), 1.12 * Math.max(0.001, sign.up), 1.12);
      sign.g.rotation.z = sign.v * 0.012;
    });

    /* The crystal */
    const beam = smooth(1.6 - Math.abs(stage - 3) * 2);
    prism.visible = beam > 0.01;
    prism.position.y = HANG.y + Math.sin(t * 1.3) * 0.06 + (1 - beam) * 2.5;
    crystal.rotation.y = Math.sin(t * 0.7) * 0.4 + (1 - beam) * 4;
    crystal.scale.set(beam, beam, 0.6 * beam).multiplyScalar(1.3);
    beamIn.scale.set(3.55 * beam + 0.001, 0.055, 1);
    rays.forEach((ray, n) => {
      const on = s.asked === n;
      ray.long = ease(ray.long, beam > 0.7 ? 0.55 + TASKS[n].harm * 1.75 : 0.001, 5 * k, dt);
      ray.mesh.rotation.z = ray.angle;
      const thick = 0.05 + TASKS[n].harm * 0.17;
      ray.mesh.scale.set(ray.long, thick * (on ? 1.35 + Math.sin(t * 5) * 0.08 : 0.8), 1);
      ray.mesh.material.opacity = on ? 1 : 0.55;
      ray.tag.position.set(ray.mesh.position.x + Math.cos(ray.angle) * (ray.long + 0.42), ray.mesh.position.y + Math.sin(ray.angle) * (ray.long + 0.42), 0.1);
      const big = on ? 0.86 : 0.62;
      ray.tag.scale.set(big, big / 2, 1).multiplyScalar(smooth(ray.long * 1.5) + 0.001);
    });

    /* The bill floats up beside the trail, the light goes down over it */
    const paper = smooth(1.6 - Math.abs(stage - 4) * 2);
    bill.visible = paper > 0.01;
    bill.position.set(0.95, 4.0 + Math.sin(t * 1.1) * 0.05 - (1 - paper) * 1.2, 1.55);
    bill.rotation.set(-0.04, 0.1 + Math.sin(t * 0.8) * 0.05 + (1 - paper) * 2.4, 0.03);
    bill.scale.setScalar(Math.max(0.001, paper));
    const line = BILL_H * (0.5 - s.read);
    scan.visible = veil.visible = s.read > 0 && s.read < 1;
    scan.position.y = line;
    veil.scale.y = Math.max(0.001, BILL_H / 2 - line);
    veil.position.y = (BILL_H / 2 + line) / 2;

    if (party < 6) {
      party += dt;
      bit.forEach((b, n) => {
        b.v.y -= 9 * dt;
        b.v.multiplyScalar(Math.exp(-1.5 * dt));
        b.p.addScaledVector(b.v, dt);
        dummy.position.copy(b.p);
        dummy.rotation.set(b.r + party * 5, b.r * 2 + party * 3, party * 4);
        dummy.scale.setScalar(clamp01((5 - party) * 1.2) || 0.001);
        dummy.updateMatrix();
        bits.setMatrixAt(n, dummy.matrix);
      });
      dummy.rotation.set(0, 0, 0);
      bits.instanceMatrix.needsUpdate = true;
      if (party >= 6) bits.visible = false;
    }

    renderer.render(scene, camera);
  };

  const settled = () => {
    const still = options.calm || useClimb.getState().still;
    return still && !dirty && party >= 6 && gust < 0.02 && !bird.moving && !useClimb.getState().speaking && hopT < 0 && !inAir && Math.abs(swing) + Math.abs(swingV) < 0.02 && !dragging && Math.abs(yaw) < 0.001
      && Math.abs(stage - wantStage) + Math.abs(focus - wantFocus) + Math.abs(night - wantNight) + Math.abs(px - mx) + Math.abs(py - my) < 0.004;
  };
  const loop = (ms: number) => {
    frame = shown ? requestAnimationFrame(loop) : 0;
    const real = (ms - last) / 1000;
    last = ms;
    if (settled()) return;
    draw(Math.min(0.05, Math.max(0.001, real)));
    dirty = false;
    // A slow graphics card gets fewer pixels rather than fewer frames.
    slow = real > 0.028 && real < 0.2 ? slow + 1 : Math.max(0, slow - 0.5);
    if (slow > 24 && ratio > 0.8) { slow = 0; ratio = Math.max(0.75, ratio * 0.8); size(); }
  };
  function size() {
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    dirty = true;
  }
  const resize = () => {
    width = canvas.clientWidth || window.innerWidth;
    height = canvas.clientHeight || window.innerHeight;
    tall = width < 1024;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    size();
  };

  ratio = Math.min(window.devicePixelRatio || 1, 1.75);
  repaint();
  resize();
  document.fonts?.ready.then(() => { repaint(); inks.forEach((write) => write()); dirty = true; });
  draw(0.016);
  options.onReady();
  frame = requestAnimationFrame(loop);

  const cursor = new THREE.Vector2();
  return {
    stage: (value, jump) => { wantStage = value; if (jump) { stage = value; const n = Math.min(stands.length - 1, Math.round(value)); sits = hopTo = Math.min(HOPS, Math.round(stands[n] / HOP)); walked = sits * HOP; hopT = -1; inAir = false; } },
    visible: (on) => {
      if (on === shown) return;
      shown = on;
      cancelAnimationFrame(frame);
      if (on) { last = performance.now(); dirty = true; frame = requestAnimationFrame(loop); }
    },
    dark: (on) => { wantNight = on ? 1 : 0; },
    resize,
    point: (x, y) => { mx = x; my = y; },
    drag: (dx) => { dragging = 0.12; yawV = 0; yaw = Math.max(-0.9, Math.min(0.9, yaw - dx * 0.0035)); },
    pick: (x, y) => {
      cursor.set((x / width) * 2 - 1, 1 - (y / height) * 2);
      ray.setFromCamera(cursor, camera);
      cloth.computeBoundingSphere();
      const hit = ray.intersectObjects([flag, bellPost, bird.root, range], true)[0]?.object;
      if (!hit) return null;
      if (hit === flag) return 'flag';
      for (let o: THREE.Object3D | null = hit; o; o = o.parent) { if (o === bellPost) return 'bell'; if (o === bird.root) return 'bird'; }
      return null;
    },
    touch: () => { fanUntil = t + 3.2; dirty = true; },
    ring: () => { swingV += 7; dirty = true; },
    dispose: () => {
      shown = false;
      cancelAnimationFrame(frame);
      stopWatching();
      scene.traverse((o) => { if (o instanceof THREE.Mesh || o instanceof THREE.Points) { o.geometry.dispose(); for (const m of [o.material].flat()) m.dispose(); } });
      texture.dispose();
      renderer.dispose();
    },
  };
}
