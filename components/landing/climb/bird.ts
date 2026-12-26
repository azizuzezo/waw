import * as THREE from 'three';

type Make = (name: string) => THREE.Object3D;

/** Pulls a number to its goal like a weight on a spring: it overshoots a little, then settles. */
class Spring {
  v = 0;
  constructor(public x: number, private stiff = 170, private damp = 15) {}
  to(goal: number, dt: number) {
    // Small steps keep it stable when a frame takes long.
    for (let left = Math.min(dt, 0.06); left > 0; left -= 0.008) {
      const h = Math.min(0.008, left);
      this.v += ((goal - this.x) * this.stiff - this.v * this.damp) * h;
      this.x += this.v * h;
    }
    return this.x;
  }
  get moving() { return Math.abs(this.v) > 0.02; }
}

export interface Pose {
  dt: number; t: number; calm: boolean;
  /** 0 on the ground, 1 in full flight. */
  flying: number;
  /** Where in a hop: 0 to 1, or -1 when standing. */
  hop: number;
  /** Direction the body faces, in radians around the vertical. */
  yaw: number;
  /** How far the head turns to the visitor's pointer. */
  lookX: number; lookY: number;
  /** Beak, 0 to 1. */
  voice: number;
  /** Tail, 0 folded to 1 as a full wheel. */
  fan: number;
  cheer: boolean;
}

const OUTER = 13, INNER = 8;

/** The little peacock that climbs. Every part hangs from its own joint; nothing here is a recorded animation. */
export function createBird(make: Make) {
  const root = new THREE.Group();
  const lean = new THREE.Group(); // squash, stretch and tilt, around the feet
  root.add(lean);
  const joint = (parent: THREE.Object3D, x: number, y: number, z: number, ...parts: THREE.Object3D[]) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    if (parts.length) g.add(...parts);
    parent.add(g);
    return g;
  };

  lean.add(make('bird_body'), make('bird_belly'), make('bird_scarf'));
  const head = joint(lean, 0, 0.62, 0, make('bird_head'), make('bird_cheeks'));
  const eyes = [-1, 1].map((side) => {
    const eye = joint(head, 0.213, 0.178, side * 0.104, make('bird_eye'));
    const glint = make('bird_glint');
    glint.position.set(0.024, 0.02, -0.012);
    eye.add(glint);
    eye.rotation.y = -side * 0.42;
    return eye;
  });
  const beakTop = joint(head, 0.195, 0.135, 0, make('bird_beak_top'));
  const beakLow = joint(head, 0.195, 0.13, 0, make('bird_beak_low'));
  const crest = [-1, 0, 1].map((n) => {
    const c = joint(head, -0.01, 0.335, n * 0.035, make('bird_crest'));
    c.rotation.x = n * 0.42;
    c.scale.setScalar(n ? 1 : 0.86);
    return c;
  });
  const wings = [-1, 1].map((side) => {
    const w = joint(lean, -0.02, 0.5, side * 0.225, make('bird_wing'));
    w.scale.z = -side;
    return w;
  });
  const legs = [-1, 1].map((side) => joint(lean, 0, 0.155, side * 0.085, make('bird_leg')));

  // The end of the scarf: three pieces, each following the one before it.
  const scarf: THREE.Group[] = [];
  {
    const cloth = new THREE.MeshStandardMaterial({ color: '#f9654a', roughness: 0.8, side: THREE.DoubleSide });
    let from: THREE.Object3D = joint(lean, -0.13, 0.585, 0.07);
    for (let i = 0; i < 3; i++) {
      const piece = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.075 + i * 0.012, 0.014), cloth);
      piece.position.x = -0.052;
      piece.castShadow = true;
      const g = joint(from, i ? -0.1 : 0, 0, 0, piece);
      scarf.push(g);
      from = g;
    }
  }

  const tail = joint(lean, -0.2, 0.3, 0);
  const feathers = Array.from({ length: OUTER + INNER }, (_, i) => {
    const inner = i >= OUTER, count = inner ? INNER : OUTER, n = inner ? i - OUTER : i;
    const f = joint(tail, inner ? 0.03 : 0, 0, 0, make('bird_feather'), make('bird_spot_a'), make('bird_spot_b'), make('bird_spot_c'));
    return { f, at: (n / (count - 1)) * 2 - 1, long: inner ? 0.74 : 1.12, wide: inner ? 1.15 : 1.42 };
  });

  const squash = new Spring(1, 260, 13), fan = new Spring(0, 60, 9), turn = new Spring(-0.8, 90, 15), tilt = new Spring(0, 120, 14), nod = new Spring(0, 120, 14), swivel = new Spring(0, 120, 15), lift = new Spring(0, 90, 12), drag = new Spring(0, 45, 6);
  let blink = 2, glance = 1.5, glanceTo = 0, glanceTilt = 0, wasHop = -1, wasFlying = 0;

  const update = (p: Pose) => {
    const { dt, t } = p;
    if (p.calm) {
      root.rotation.y = turn.x = p.yaw;
      fan.x = p.fan;
    } else root.rotation.y = turn.to(p.yaw, dt);

    /* Body: crouch before a jump, long in the air, flat on landing */
    let shape = 1 + Math.sin(t * 2.1) * 0.012;
    if (p.hop >= 0) shape = p.hop < 0.22 ? 0.82 : p.hop < 0.8 ? 1.13 : 0.98;
    if (p.flying > 0.5) shape = 1.04;
    if ((wasHop >= 0 && p.hop < wasHop) || (wasFlying > 0.5 && p.flying <= 0.5)) squash.v = -4.2;
    wasHop = p.hop;
    wasFlying = p.flying;
    const s = p.calm ? 1 : squash.to(shape, dt);
    lean.scale.set(1 / Math.sqrt(s), s, 1 / Math.sqrt(s));
    const rising = p.hop > 0.22 && p.hop < 0.55 ? 0.16 : p.hop >= 0.55 ? -0.12 : 0;
    lean.rotation.z = lift.to(p.flying * -0.55 + rising, dt);

    /* Head: quick little looks around, like birds do, or at the pointer */
    glance -= dt;
    if (glance < 0) { glance = 1.2 + Math.random() * 2.6; glanceTo = (Math.random() - 0.5) * 0.9; glanceTilt = (Math.random() - 0.5) * 0.5; }
    const busy = p.flying > 0.1 || p.hop >= 0;
    const talk = p.voice * 0.12;
    head.rotation.y = swivel.to(p.calm ? 0 : busy ? 0 : p.lookX * -0.55 + glanceTo * 0.5, dt);
    head.rotation.z = nod.to(p.calm ? 0 : p.flying * 0.5 + (busy ? 0 : p.lookY * 0.3) + talk - rising * 0.6, dt);
    head.rotation.x = tilt.to(p.calm || busy ? 0 : glanceTilt, dt);
    blink -= dt;
    if (blink < -0.13) blink = 1.8 + Math.random() * 3.4;
    const open = p.cheer ? 0.32 : blink < 0 && !p.calm ? 0.08 : 1;
    for (const eye of eyes) eye.scale.y += (open - eye.scale.y) * Math.min(1, dt * 38);
    beakTop.rotation.z = p.voice * 0.3;
    beakLow.rotation.z = -p.voice * 0.62;
    crest.forEach((c, i) => { c.rotation.z = 0.12 + squash.v * 0.05 + Math.sin(t * 2.6 + i) * 0.05 + p.flying * 0.6; });

    /* Wings: at the side, out for a hop, beating in the air, up when it is happy */
    const beat = Math.sin(t * 25);
    wings.forEach((w, i) => {
      const side = i ? 1 : -1;
      const out = p.flying * (1.45 + beat * 0.85) + (p.hop > 0.2 && p.hop < 0.85 ? 0.85 : 0) + (p.cheer && !p.calm ? 1.75 + Math.sin(t * 13) * 0.4 : 0) + p.voice * (i ? 0.75 : 0.2);
      const now = Math.min(2.5, Math.max(0.05, out));
      w.rotation.x += (-side * now - w.rotation.x) * Math.min(1, dt * 26);
    });
    legs.forEach((l, i) => { l.rotation.z += ((p.flying > 0.4 ? -1.25 : p.hop > 0.25 && p.hop < 0.8 ? -0.55 + i * 0.25 : 0) - l.rotation.z) * Math.min(1, dt * 20); });

    /* Scarf */
    const wind = drag.to(p.flying * 1.1 + (p.hop > 0.25 ? 0.45 : 0), dt);
    scarf.forEach((g, i) => { g.rotation.z = (i ? 0.18 : 0.95) * (1 - Math.min(1, wind)) + Math.sin(t * 5.2 - i * 1.1) * (0.12 + wind * 0.12); g.rotation.y = Math.sin(t * 3.4 - i) * 0.16; });

    /* Tail: folded it trails behind, open it is a wheel. A shiver runs through it while it stands. */
    const wheel = p.calm ? p.fan : fan.to(p.fan, dt);
    const shut = 1 - wheel;
    tail.rotation.z = shut * (1.68 - p.flying * 0.18 + lift.x * 0.4) + wheel * 0.2 + drag.x * 0.12;
    feathers.forEach(({ f, at, long, wide }, i) => {
      const shiver = p.calm ? 0 : Math.sin(t * 9 + i * 1.3) * 0.012 * wheel + Math.sin(t * 1.7 + at * 2) * 0.02 * wheel;
      f.rotation.x = at * (0.13 + (wide - 0.13) * wheel) + shiver;
      f.rotation.z = Math.abs(at) * shut * 0.06;
      f.scale.set(1, long * (0.82 + wheel * 0.18), 0.72 + wheel * 0.28);
    });
  };
  const mouth = new THREE.Vector3();
  return {
    root, update,
    /** Where the voice comes out, in the world. */
    beak: () => beakTop.getWorldPosition(mouth),
    get moving() { return [squash, fan, turn, lift].some((x) => x.moving); },
  };
}
