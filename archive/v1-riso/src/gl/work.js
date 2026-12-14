import * as THREE from 'three';
import { PAL, clamp, damp, visibleSize } from './stage.js';
import { canvasTex, font, halftone, risoText } from './paint.js';

// Generative sleeve art — every project gets its own print.
const ART = [
  (ctx, w, h) => { // concentric sun
    ctx.fillStyle = PAL.yellow; ctx.fillRect(0, 0, w, h);
    for (let r = w * 0.7; r > 0; r -= 46) { ctx.fillStyle = (r / 46) % 2 < 1 ? PAL.pink : PAL.yellow; ctx.beginPath(); ctx.arc(w * 0.62, h * 0.4, r, 0, 7); ctx.fill(); }
    halftone(ctx, w, h, PAL.blue, { step: 20, angle: 0.2, from: 0.5, to: 1.1, max: 0.5 });
  },
  (ctx, w, h) => { // waves
    ctx.fillStyle = PAL.blue; ctx.fillRect(0, 0, w, h);
    ctx.lineWidth = 16;
    for (let k = 0; k < 16; k++) {
      ctx.strokeStyle = k % 3 === 0 ? PAL.pink : PAL.paper;
      ctx.beginPath();
      for (let x = 0; x <= w; x += 10) ctx.lineTo(x, 60 + k * 44 + Math.sin(x * 0.02 + k * 0.7) * 22);
      ctx.stroke();
    }
  },
  (ctx, w, h) => { // folded planes
    ctx.fillStyle = PAL.paper; ctx.fillRect(0, 0, w, h);
    const cols = [PAL.blue, PAL.pink, PAL.yellow, PAL.ink];
    for (let k = 0; k < 9; k++) {
      ctx.fillStyle = cols[k % 4]; ctx.globalAlpha = 0.9;
      ctx.beginPath(); const x = (k * 97) % w, y = (k * 151) % (h * 0.7);
      ctx.moveTo(x, y); ctx.lineTo(x + 220, y + 60); ctx.lineTo(x + 40, y + 160); ctx.closePath(); ctx.fill();
    }
    ctx.globalAlpha = 1;
  },
  (ctx, w, h) => { // grid of dots
    ctx.fillStyle = PAL.ink; ctx.fillRect(0, 0, w, h);
    for (let y = 40; y < h * 0.75; y += 54) for (let x = 40; x < w; x += 54) {
      const d = Math.hypot(x - w / 2, y - h * 0.35);
      ctx.fillStyle = d < 180 ? PAL.yellow : d < 300 ? PAL.pink : PAL.blue;
      ctx.beginPath(); ctx.arc(x, y, 16 - d / 50, 0, 7); ctx.fill();
    }
  },
  (ctx, w, h) => { // stacked bars
    ctx.fillStyle = PAL.pink; ctx.fillRect(0, 0, w, h);
    for (let k = 0; k < 8; k++) { ctx.fillStyle = [PAL.ink, PAL.blue, PAL.paper][k % 3]; ctx.fillRect(40, 40 + k * 68, 80 + ((k * 137) % 360), 40); }
    halftone(ctx, w, h, PAL.yellow, { step: 18, angle: -0.5, from: 0.2, to: 1, max: 0.4 });
  },
];

function sleeveTex(p, i) {
  return canvasTex(720, 720, (ctx, w, h) => {
    ART[i % ART.length](ctx, w, h);
    ctx.fillStyle = PAL.paper; ctx.fillRect(0, h - 170, w, 170);
    ctx.fillStyle = PAL.ink; ctx.fillRect(0, h - 170, w, 6);
    font(ctx, 900, 74);
    ctx.textBaseline = 'alphabetic';
    risoText(ctx, p.title, 34, h - 72, PAL.ink, PAL.pink, 4);
    font(ctx, 600, 30, 'normal');
    ctx.fillStyle = PAL.ink; ctx.fillText(`${p.kind}  ·  ${p.year}`, 36, h - 28);
  });
}

function vinylTex() {
  return canvasTex(512, 512, (ctx, w) => {
    const c = w / 2;
    ctx.fillStyle = '#121016'; ctx.beginPath(); ctx.arc(c, c, c, 0, 7); ctx.fill();
    for (let r = c - 6; r > 90; r -= 5) { ctx.strokeStyle = r % 3 ? 'rgba(255,255,255,.05)' : 'rgba(255,255,255,.12)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(c, c, r, 0, 7); ctx.stroke(); }
    ctx.fillStyle = PAL.pink; ctx.beginPath(); ctx.arc(c, c, 86, 0, 7); ctx.fill();
    ctx.fillStyle = PAL.yellow; ctx.fillRect(c - 50, c - 10, 100, 8);
    ctx.fillStyle = '#121016'; ctx.beginPath(); ctx.arc(c, c, 8, 0, 7); ctx.fill();
  });
}

export class Work {
  constructor(projects) {
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(30, 1, 0.1, 200);
    this.n = projects.length;
    this.active = 0;
    this.onChange = null;

    this.scene.add(new THREE.HemisphereLight(0xffffff, new THREE.Color('#b0306a'), 2.0));
    const sun = new THREE.DirectionalLight(0xffffff, 2.3);
    sun.position.set(6, 12, 8);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 1, far: 40 });
    sun.shadow.radius = 5; sun.shadow.bias = -0.0006;
    this.scene.add(sun);

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.ShadowMaterial({ color: new THREE.Color('#5c0f35'), opacity: 0.35 }));
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;
    this.scene.add(floor);

    this.root = new THREE.Group();
    this.scene.add(this.root);

    // Crate: an ink box with low walls and a cut-out handle
    const crateMat = new THREE.MeshStandardMaterial({ color: PAL.ink, roughness: 0.7 });
    const L = this.n * 0.62 + 1.2, Wd = 4.9, Hh = 1.7, T = 0.14;
    const wall = (w, h, d, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), crateMat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; this.root.add(m); return m; };
    const zc = -(this.n - 1) * 0.62 / 2;
    wall(Wd, T, L, 0, T / 2, zc);
    wall(T, Hh, L, -Wd / 2, Hh / 2, zc);
    wall(T, Hh, L, Wd / 2, Hh / 2, zc);
    wall(Wd, Hh, T, 0, Hh / 2, zc + L / 2);
    wall(Wd, Hh * 1.35, T, 0, Hh * 0.675, zc - L / 2);
    // stripe on the front wall
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(Wd + 0.02, 0.22, T + 0.02), new THREE.MeshStandardMaterial({ color: PAL.yellow, roughness: 0.6 }));
    stripe.position.set(0, Hh * 0.62, zc + L / 2);
    this.root.add(stripe);

    const vt = vinylTex();
    const edge = new THREE.MeshStandardMaterial({ color: PAL.paper, roughness: 0.9 });
    this.records = projects.map((p, i) => {
      const pivot = new THREE.Group();
      pivot.position.set(0, T, -i * 0.62);
      const art = new THREE.MeshStandardMaterial({ map: sleeveTex(p, i), roughness: 0.75 });
      const sleeve = new THREE.Mesh(new THREE.BoxGeometry(4, 4, 0.07), [edge, edge, edge, edge, art, art]);
      sleeve.position.y = 2;
      sleeve.castShadow = sleeve.receiveShadow = true;
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(1.85, 1.85, 0.025, 72), [new THREE.MeshStandardMaterial({ color: '#121016' }), new THREE.MeshStandardMaterial({ map: vt, roughness: 0.3, metalness: 0.2 }), new THREE.MeshStandardMaterial({ map: vt, roughness: 0.3, metalness: 0.2 })]);
      disc.rotation.x = Math.PI / 2;
      disc.castShadow = true;
      const discHolder = new THREE.Group();
      discHolder.add(disc);
      sleeve.add(discHolder);
      pivot.add(sleeve);
      this.root.add(pivot);
      return { pivot, sleeve, disc, discHolder, a: 0 };
    });
    this.zc = zc;
    this.idx = 0;
  }

  resize(w, h) {
    this.camera.aspect = w / h;
    this.narrow = w / h < 0.95;
    const d = this.narrow ? 31 : 19;
    this.camera.position.set(8, 9, d);
    this.look = new THREE.Vector3(0, 2.6, this.zc);
    this.camera.lookAt(this.look);
    this.camera.updateProjectionMatrix();
    const vs = visibleSize(this.camera, d);
    this.root.position.set(this.narrow ? 0.6 : -vs.w * 0.14, this.narrow ? 0.4 : 0, 0);
  }

  update({ t, dt, progress, pointer }) {
    const f = progress * (this.n - 1);
    // Snap toward whole records so each one "rests" a moment.
    const base = Math.floor(f), fr = f - base;
    const snapped = base + clamp((fr - 0.3) / 0.4, 0, 1);
    this.idx = damp(this.idx, snapped, 6, dt);

    const a = Math.round(this.idx);
    if (a !== this.active) { this.active = a; this.onChange?.(a); }

    const px = pointer.inside ? pointer.x : 0, py = pointer.inside ? pointer.y : 0;
    this.camera.position.x = damp(this.camera.position.x, 8 + px * 1.5, 2.5, dt);
    this.camera.position.y = damp(this.camera.position.y, 9 + py * 1, 2.5, dt);
    this.camera.lookAt(this.look);

    this.records.forEach((r, i) => {
      const k = i - this.idx;
      const act = Math.max(0, 1 - Math.abs(k));
      const e = act * act * (3 - 2 * act);
      r.a = e;
      // Passed records fall forward, waiting ones lean back a touch.
      const lean = k < 0 ? Math.min(1, -k) * 0.42 : -Math.min(1, k) * 0.1;
      r.pivot.rotation.x = lean * (1 - e);
      r.pivot.position.y = 0.14 + e * 3.1;
      r.pivot.position.z = -i * 0.62 + e * 2.4;
      r.pivot.rotation.y = e * (-0.35 + px * 0.15);
      r.pivot.rotation.z = e * Math.sin(t * 1.3) * 0.03;
      r.discHolder.position.x = e * 1.9;
      r.disc.rotation.y += dt * (0.4 + e * 3);
    });
  }
}
