import * as THREE from 'three';
import { PAL, smooth, damp, fitDistance, visibleSize, lerp } from './stage.js';
import { labelSprite } from './paint.js';

const SHAPES = [
  () => new THREE.IcosahedronGeometry(0.42, 0),
  () => new THREE.BoxGeometry(0.62, 0.62, 0.62),
  () => new THREE.TorusKnotGeometry(0.26, 0.09, 80, 10),
  () => new THREE.ConeGeometry(0.4, 0.75, 5),
  () => new THREE.OctahedronGeometry(0.46, 0),
  () => new THREE.TorusGeometry(0.3, 0.13, 12, 28),
];
const RING_COLORS = [PAL.pink, PAL.blue, PAL.paper];

export class Skills {
  constructor(rings) {
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(34, 1, 0.1, 200);
    this.hovering = false;

    this.scene.add(new THREE.HemisphereLight(0xffffff, new THREE.Color('#b59a00'), 2.2));
    const sun = new THREE.DirectionalLight(0xffffff, 2.2);
    sun.position.set(-6, 9, 8);
    this.scene.add(sun);

    this.root = new THREE.Group();   // dragged by the user
    this.scene.add(this.root);

    // The sun of the orrery: an ink sphere with a pink belt
    const core = new THREE.Mesh(new THREE.SphereGeometry(1.15, 48, 32), new THREE.MeshStandardMaterial({ color: PAL.ink, roughness: 0.35 }));
    const belt = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.06, 12, 96), new THREE.MeshStandardMaterial({ color: PAL.pink, roughness: 0.4 }));
    belt.rotation.x = Math.PI / 2.3;
    this.core = core; this.belt = belt;
    this.root.add(core, belt);

    const ringMat = new THREE.MeshStandardMaterial({ color: PAL.ink, roughness: 0.5 });
    this.rings = rings.map((r, ri) => {
      const radius = 3 + ri * 1.75;
      const tilt = new THREE.Group();     // per-ring tilt (animated open on scroll)
      const spin = new THREE.Group();     // per-ring rotation
      tilt.add(spin);
      this.root.add(tilt);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.035, 8, 160), ringMat);
      ring.rotation.x = Math.PI / 2;
      spin.add(ring);

      // Little ink "beads" marking ring name position
      const lbl = labelSprite(r.name, { bg: PAL.ink, fg: PAL.yellow, border: PAL.ink, h: 0.5 });
      lbl.position.set(radius, 0.55, 0);
      spin.add(lbl);

      const mat = new THREE.MeshStandardMaterial({ color: RING_COLORS[ri % 3], roughness: 0.45, flatShading: true });
      const items = r.items.map((name, k) => {
        const a = ((k + 0.6) / r.items.length) * Math.PI * 2;
        const holder = new THREE.Group();
        holder.position.set(Math.cos(a) * radius, 0, Math.sin(a) * radius);
        const m = new THREE.Mesh(SHAPES[(k + ri * 2) % SHAPES.length](), mat);
        const label = labelSprite(name, { h: 0.42 });
        label.position.y = 0.78;
        holder.add(m, label);
        spin.add(holder);
        return { m, holder, ph: Math.random() * 6 };
      });
      return { tilt, spin, items, base: [0.38 - ri * 0.22, ri * 0.7], speed: 0.16 - ri * 0.035 };
    });

    this.drag = { on: false, x: 0, y: 0, vx: 0, vy: 0 };
    this.rx = 0.25; this.ry = 0;
  }

  onDown(p) { this.drag.on = true; this.drag.x = p.x; this.drag.y = p.y; }
  onUp() { this.drag.on = false; }

  resize(w, h) {
    this.camera.aspect = w / h;
    this.narrow = w / h < 0.95;
    const d = fitDistance(this.camera, this.narrow ? 15 : 17, this.narrow ? 15 : 13, this.narrow ? 0.98 : 0.62, this.narrow ? 0.55 : 0.95);
    this.camera.position.set(0, 0, d);
    const vs = visibleSize(this.camera, d);
    this.offset = this.narrow ? new THREE.Vector3(0, -vs.h * 0.14, 0) : new THREE.Vector3(vs.w * 0.17, 0, 0);
    this.camera.updateProjectionMatrix();
  }

  update({ t, dt, progress, pointer }) {
    const open = smooth(0.15, 0.48, progress);
    this.hovering = pointer.inside;

    if (this.drag.on && pointer.inside) {
      this.drag.vy = (pointer.x - this.drag.x) * 3;
      this.drag.vx = -(pointer.y - this.drag.y) * 2;
      this.drag.x = pointer.x; this.drag.y = pointer.y;
    }
    this.ry += this.drag.vy;
    this.rx = Math.max(-0.6, Math.min(1.1, this.rx + this.drag.vx));
    this.drag.vx *= Math.pow(0.02, dt); this.drag.vy *= Math.pow(0.02, dt);
    this.ry += dt * 0.05;

    const tiltX = pointer.inside && !this.drag.on ? -pointer.y * 0.12 : 0;
    this.root.rotation.x = damp(this.root.rotation.x, this.rx + tiltX, 4, dt);
    this.root.rotation.y = this.ry;
    this.root.position.copy(this.offset);
    this.root.position.y += Math.sin(t * 0.8) * 0.15;
    const s = lerp(0.6, 1, open);
    this.root.scale.setScalar(s);

    this.core.rotation.y = t * 0.3;
    this.belt.rotation.z = t * 0.4;

    this.rings.forEach((r, ri) => {
      // Rings start stacked flat (edge-on), then swing open to their own tilts.
      r.tilt.rotation.x = lerp(0, r.base[0], open);
      r.tilt.rotation.z = lerp(0, r.base[1] * 0.5, open);
      r.spin.rotation.y += dt * r.speed * (ri % 2 ? -1 : 1);
      r.items.forEach((it) => {
        it.m.rotation.x = t * 0.7 + it.ph;
        it.m.rotation.y = t * 0.5;
        it.holder.position.y = Math.sin(t * 1.4 + it.ph) * 0.12 * open;
      });
    });
  }
}
