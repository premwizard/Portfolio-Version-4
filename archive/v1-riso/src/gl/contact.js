import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { PAL, damp, visibleSize } from './stage.js';
import { canvasTex, font, risoText } from './paint.js';

function capTop(text, bg, fg, mis, size = 512) {
  return canvasTex(size, size, (ctx, w, h) => {
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
    font(ctx, 900, text.length > 2 ? w * 0.2 : w * 0.45);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    risoText(ctx, text, w / 2, h / 2 + w * 0.03, fg, mis, w * 0.012);
  });
}

function keycap(w, d, color, label, labelFg, mis) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.45 });
  const skirt = new THREE.Mesh(new RoundedBoxGeometry(w, 0.9, d, 4, 0.22), mat);
  skirt.position.y = 0.45;
  const top = new THREE.Mesh(new RoundedBoxGeometry(w * 0.8, 0.5, d * 0.8, 4, 0.2), mat);
  top.position.y = 0.95;
  const face = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.74, d * 0.74), new THREE.MeshStandardMaterial({ map: capTop(label, color, labelFg, mis), roughness: 0.5 }));
  face.rotation.x = -Math.PI / 2; face.position.y = 1.205;
  skirt.castShadow = top.castShadow = true;
  g.add(skirt, top, face);
  return g;
}

export class Contact {
  constructor(onPress) {
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(32, 1, 0.1, 200);
    this.onPress = onPress;
    this.hovering = false;

    this.scene.add(new THREE.HemisphereLight(0xffffff, new THREE.Color(PAL.blueDeep), 2.0));
    const sun = new THREE.DirectionalLight(0xffffff, 2.4);
    sun.position.set(-5, 12, 6);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 1, far: 40 });
    sun.shadow.radius = 6; sun.shadow.bias = -0.0008;
    this.scene.add(sun);

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(100, 100), new THREE.ShadowMaterial({ color: new THREE.Color('#0b1660'), opacity: 0.45 }));
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;
    this.scene.add(floor);

    this.root = new THREE.Group();
    this.scene.add(this.root);

    // Switch plate
    const plate = new THREE.Mesh(new RoundedBoxGeometry(5.6, 0.5, 5.6, 4, 0.2), new THREE.MeshStandardMaterial({ color: PAL.ink, roughness: 0.6 }));
    plate.position.y = 0.25; plate.castShadow = plate.receiveShadow = true;
    this.root.add(plate);

    this.key = keycap(4.4, 4.4, PAL.pink, 'HELLO', PAL.ink, PAL.yellow);
    this.key.position.y = 0.5;
    this.root.add(this.key);
    this.keyY = 0; this.keyV = 0; this.hoverAmt = 0;

    // Small keys floating around: S A Y H I
    const letters = ['S', 'A', 'Y', 'H', 'I', '!', '@'];
    const cols = [PAL.yellow, PAL.paper, PAL.ink, PAL.yellow, PAL.paper, PAL.pink, PAL.ink];
    this.minis = letters.map((l, i) => {
      const c = cols[i];
      const k = keycap(1.3, 1.3, c, l, c === PAL.ink ? PAL.paper : PAL.ink, c === PAL.pink ? PAL.yellow : PAL.pink);
      const a = (i / letters.length) * Math.PI * 2 + 0.4;
      const r = 5 + (i % 3) * 0.9;
      k.userData = { a, r, y: 1.5 + (i % 4) * 0.9, ph: Math.random() * 6, sp: 0.15 + Math.random() * 0.1 };
      this.root.add(k);
      return k;
    });

    // Confetti pool
    this.cn = 140;
    this.conf = new THREE.InstancedMesh(new THREE.BoxGeometry(0.22, 0.05, 0.36), new THREE.MeshStandardMaterial({ roughness: 0.6 }), this.cn);
    this.conf.castShadow = true;
    const cc = [PAL.pink, PAL.yellow, PAL.paper, PAL.ink].map((c) => new THREE.Color(c));
    this.cp = [];
    for (let i = 0; i < this.cn; i++) { this.conf.setColorAt(i, cc[i % 4]); this.cp.push({ p: new THREE.Vector3(0, -50, 0), v: new THREE.Vector3(), r: new THREE.Euler(), w: new THREE.Vector3(), life: 0 }); }
    this.root.add(this.conf);

    this.ray = new THREE.Raycaster();
    this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.s = new THREE.Vector3(1, 1, 1);
  }

  resize(w, h) {
    this.camera.aspect = w / h;
    this.narrow = w / h < 0.95;
    const d = this.narrow ? 30 : 24;
    this.camera.position.set(0, d * 0.62, d * 0.78);
    this.camera.lookAt(0, 0, 0);
    this.camera.updateProjectionMatrix();
    const vs = visibleSize(this.camera, d);
    this.root.position.set(this.narrow ? 0 : vs.w * 0.2, 0, this.narrow ? vs.h * 0.32 : 0);
    this.orbit = this.narrow ? 0.72 : 1;
  }

  hitKey(p) {
    this.ray.setFromCamera(new THREE.Vector2(p.x, p.y), this.camera);
    return this.ray.intersectObject(this.key, true).length > 0;
  }

  onClick(p) {
    if (!this.hitKey(p)) return;
    this.keyV = -9;
    this.burst();
    this.onPress?.();
  }

  burst() {
    this.cp.forEach((c) => {
      c.p.set((Math.random() - 0.5) * 3, 1.6, (Math.random() - 0.5) * 3);
      const a = Math.random() * Math.PI * 2, sp = 3 + Math.random() * 6;
      c.v.set(Math.cos(a) * sp, 8 + Math.random() * 8, Math.sin(a) * sp);
      c.w.set(Math.random() * 10, Math.random() * 10, Math.random() * 10);
      c.life = 2.4 + Math.random();
    });
  }

  update({ t, dt, pointer }) {
    const over = pointer.inside && this.hitKey(pointer);
    this.hovering = over;
    this.hoverAmt = damp(this.hoverAmt, over ? 1 : 0, 10, dt);

    // Spring the key back to rest (slightly lower when hovered)
    const rest = -this.hoverAmt * 0.12;
    this.keyV += ((rest - this.keyY) * 260 - this.keyV * 14) * dt;
    this.keyY += this.keyV * dt;
    if (this.keyY < -0.42) { this.keyY = -0.42; this.keyV = Math.max(0, this.keyV); }
    this.key.position.y = 0.5 + this.keyY;

    const px = pointer.inside ? pointer.x : 0;
    this.root.rotation.y = damp(this.root.rotation.y, -0.5 + px * 0.25 + Math.sin(t * 0.3) * 0.05, 2, dt);

    this.minis.forEach((k) => {
      const u = k.userData;
      const a = u.a + t * u.sp;
      k.position.set(Math.cos(a) * u.r * this.orbit, u.y + Math.sin(t * 1.3 + u.ph) * 0.4, Math.sin(a) * u.r * this.orbit);
      k.rotation.set(Math.sin(t + u.ph) * 0.5, t * 0.6 + u.ph, Math.cos(t * 0.8 + u.ph) * 0.4);
    });

    for (let i = 0; i < this.cn; i++) {
      const c = this.cp[i];
      if (c.life > 0) {
        c.life -= dt;
        c.v.y -= 22 * dt;
        c.v.multiplyScalar(Math.pow(0.6, dt));
        c.p.addScaledVector(c.v, dt);
        if (c.p.y < 0.05) { c.p.y = 0.05; c.v.set(c.v.x * 0.5, Math.abs(c.v.y) * 0.25, c.v.z * 0.5); c.w.multiplyScalar(0.7); }
        c.r.x += c.w.x * dt; c.r.y += c.w.y * dt; c.r.z += c.w.z * dt;
      }
      const sc = c.life > 0 ? Math.min(1, c.life) : 0;
      this.q.setFromEuler(c.r); this.s.setScalar(sc);
      this.m.compose(c.p, this.q, this.s);
      this.conf.setMatrixAt(i, this.m);
    }
    this.conf.instanceMatrix.needsUpdate = true;
  }
}
