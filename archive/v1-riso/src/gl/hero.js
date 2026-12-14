import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { PAL, clamp, smooth, damp, fitDistance, visibleSize } from './stage.js';

// Sample a word into a grid of filled cells using a 2D canvas.
function sampleWord(word, cols) {
  const fs = 300;
  const c = document.createElement('canvas');
  const ctx = c.getContext('2d');
  const font = `900 ${fs}px Archivo, "Arial Black", sans-serif`;
  ctx.font = font;
  if ('fontStretch' in ctx) ctx.fontStretch = 'expanded';
  const w = Math.ceil(ctx.measureText(word).width) + 20;
  c.width = w; c.height = Math.ceil(fs * 0.86);
  ctx.font = font;
  if ('fontStretch' in ctx) ctx.fontStretch = 'expanded';
  ctx.fillStyle = '#000';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(word, 10, fs * 0.79);
  const data = ctx.getImageData(0, 0, c.width, c.height).data;
  const step = c.width / cols;
  const rows = Math.floor(c.height / step);
  const pts = [];
  for (let gy = 0; gy < rows; gy++) {
    for (let gx = 0; gx < cols; gx++) {
      const px = Math.floor((gx + 0.5) * step), py = Math.floor((gy + 0.5) * step);
      if (data[(py * c.width + px) * 4 + 3] > 128) pts.push([gx, gy]);
    }
  }
  return { pts, cols, rows };
}

export class Hero {
  constructor(word) {
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(32, 1, 0.1, 200);
    this.intro = 0; this.started = false;
    this.hovering = false;

    const hemi = new THREE.HemisphereLight(0xffffff, new THREE.Color(PAL.blueDeep), 2.1);
    const sun = new THREE.DirectionalLight(0xffffff, 2.4);
    sun.position.set(-8, 10, 14);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 14, bottom: -14, near: 1, far: 60 });
    sun.shadow.radius = 4;
    sun.shadow.bias = -0.0008;
    this.scene.add(hemi, sun);

    // A wall behind the letters that only shows shadow: printed-poster depth.
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(200, 120), new THREE.ShadowMaterial({ color: new THREE.Color('#0b1660'), opacity: 0.42 }));
    wall.position.z = -1.6; wall.receiveShadow = true;
    this.scene.add(wall);

    const cols = Math.max(48, Math.min(84, word.length * 17));
    const { pts, rows } = sampleWord(word, cols);
    this.cell = 0.32;
    const W = cols * this.cell, H = rows * this.cell;
    this.size = { w: W, h: H };
    const n = pts.length;
    this.n = n;

    const geo = new RoundedBoxGeometry(1, 1, 1, 2, 0.14);
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.62, metalness: 0 });
    const mesh = (this.mesh = new THREE.InstancedMesh(geo, mat, n));
    mesh.castShadow = true; mesh.receiveShadow = true;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.scene.add(mesh);

    const paper = new THREE.Color(PAL.paper), pink = new THREE.Color(PAL.pink), yellow = new THREE.Color(PAL.yellow), ink = new THREE.Color(PAL.ink);
    this.home = new Float32Array(n * 3);
    this.from = new Float32Array(n * 3);
    this.axis = [];
    this.delay = new Float32Array(n);
    this.push = new Float32Array(n);
    this.seed = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const [gx, gy] = pts[i];
      const x = (gx + 0.5) * this.cell - W / 2, y = -(gy + 0.5) * this.cell + H / 2;
      this.home.set([x, y, (Math.random() - 0.5) * 0.12], i * 3);
      const r = 18 + Math.random() * 22, th = Math.random() * Math.PI * 2, ph = Math.acos(Math.random() * 2 - 1);
      this.from.set([r * Math.sin(ph) * Math.cos(th), r * Math.sin(ph) * Math.sin(th) * 0.6, r * Math.cos(ph) * 0.4 + 6], i * 3);
      this.axis.push(new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize());
      this.delay[i] = (x / W + 0.5) * 0.55 + Math.random() * 0.25;
      this.seed[i] = Math.random();
      const roll = Math.random();
      mesh.setColorAt(i, roll < 0.07 ? pink : roll < 0.11 ? yellow : roll < 0.13 ? ink : paper);
    }
    mesh.instanceColor.needsUpdate = true;

    // Loose confetti blocks drifting around the name.
    const dn = 70;
    this.dust = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.5, 0), new THREE.MeshStandardMaterial({ roughness: 0.5, flatShading: true }), dn);
    this.dust.castShadow = true;
    this.dustData = [];
    for (let i = 0; i < dn; i++) {
      this.dustData.push({ x: (Math.random() - 0.5) * W * 1.9, y: (Math.random() - 0.5) * H * 3.2, z: Math.random() * 6 - 1, s: 0.12 + Math.random() * 0.3, sp: 0.2 + Math.random() * 0.6, ph: Math.random() * 10 });
      this.dust.setColorAt(i, [pink, yellow, paper, ink][i % 4]);
    }
    this.scene.add(this.dust);

    this.ray = new THREE.Raycaster();
    this.plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
    this.hit = new THREE.Vector3(999, 999, 0);
    this.target = new THREE.Vector3(999, 999, 0);
    this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.v = new THREE.Vector3(); this.s = new THREE.Vector3();
  }

  start() { this.started = true; }

  resize(w, h) {
    this.camera.aspect = w / h;
    const narrow = w / h < 0.9;
    const d = fitDistance(this.camera, this.size.w, this.size.h, narrow ? 0.94 : 0.84, narrow ? 0.4 : 0.5);
    this.dist = d;
    this.camera.position.set(0, 0, d);
    this.offsetY = visibleSize(this.camera, d).h * (narrow ? 0.12 : 0.07);
    this.camera.updateProjectionMatrix();
  }

  update({ t, dt, progress, pointer }) {
    if (this.started) this.intro = Math.min(1, this.intro + dt / 2.6);
    const out = smooth(0.5, 1, progress); // 0 at top of page, 1 when hero has scrolled away

    // Gentle camera parallax from the pointer
    const px = pointer.has ? pointer.x : 0, py = pointer.has ? pointer.y : 0;
    this.camera.position.x = damp(this.camera.position.x, px * 1.6, 3, dt);
    this.camera.position.y = damp(this.camera.position.y, py * 1.0 - out * 4, 3, dt);
    this.camera.position.z = this.dist - out * this.dist * 0.35;
    this.camera.lookAt(0, 0, 0);
    this.camera.rotation.z = out * 0.18;

    // Where the pointer meets the letter plane
    if (pointer.inside) {
      this.ray.setFromCamera(new THREE.Vector2(pointer.x, pointer.y), this.camera);
      this.ray.ray.intersectPlane(this.plane, this.target);
      this.target.y -= this.offsetY;
    } else this.target.set(999, 999, 0);
    this.hit.lerp(this.target, 1 - Math.exp(-10 * dt));

    const { home, from, n, m, q, v, s } = this;
    const R = 2.4;
    for (let i = 0; i < n; i++) {
      const k = clamp((this.intro * 1.8 - this.delay[i]) / 0.75, 0, 1);
      const e = 1 - Math.pow(1 - k, 4);
      const hx = home[i * 3], hy = home[i * 3 + 1], hz = home[i * 3 + 2];
      const dx = hx - this.hit.x, dy = hy - this.hit.y;
      const dd = Math.sqrt(dx * dx + dy * dy);
      const f = Math.max(0, 1 - dd / R);
      this.push[i] = damp(this.push[i], f * f * (3 - 2 * f), f > this.push[i] ? 14 : 3, dt);
      const pu = this.push[i];
      const wave = Math.sin(t * 1.6 + hx * 0.35 + hy * 0.25) * 0.12;
      const blow = out * out * (6 + this.seed[i] * 16);

      v.set(
        from[i * 3] + (hx - from[i * 3]) * e + dx * pu * 0.35 + (hx * 0.4) * blow * 0.3,
        from[i * 3 + 1] + (hy - from[i * 3 + 1]) * e + dy * pu * 0.35 + (hy + 2) * blow * 0.25 + this.offsetY,
        from[i * 3 + 2] + (hz - from[i * 3 + 2]) * e + pu * 2.4 + wave * e + blow,
      );
      q.setFromAxisAngle(this.axis[i], (1 - e) * 7 + pu * 2.2 + blow * 0.4);
      const sc = this.cell * 0.9 * (0.4 + 0.6 * e) * (1 + pu * 0.5) * (1 - out * 0.4);
      s.set(sc, sc, sc * (1 + pu * 1.2));
      m.compose(v, q, s);
      this.mesh.setMatrixAt(i, m);
    }
    this.mesh.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < this.dustData.length; i++) {
      const d = this.dustData[i];
      v.set(d.x + Math.sin(t * d.sp + d.ph) * 0.8, d.y + Math.cos(t * d.sp * 0.8 + d.ph) * 0.6 + this.offsetY - out * 6, d.z + out * 6);
      q.setFromEuler(new THREE.Euler(t * d.sp, t * d.sp * 0.7, d.ph));
      const sc = d.s * this.intro;
      s.set(sc, sc, sc);
      m.compose(v, q, s);
      this.dust.setMatrixAt(i, m);
    }
    this.dust.instanceMatrix.needsUpdate = true;
  }
}
