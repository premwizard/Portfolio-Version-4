import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { PAL, smooth, damp, fitDistance } from './stage.js';
import { canvasTex, font, halftone, risoText } from './paint.js';

const SCHEMES = [
  { bg: PAL.blue, dot: PAL.pink, big: PAL.yellow, mis: PAL.pink, small: PAL.paper },
  { bg: PAL.yellow, dot: PAL.blue, big: PAL.ink, mis: PAL.pink, small: PAL.ink },
  { bg: PAL.pink, dot: PAL.yellow, big: PAL.ink, mis: PAL.blue, small: PAL.ink },
  { bg: PAL.ink, dot: PAL.blue, big: PAL.paper, mis: PAL.pink, small: PAL.paper },
  { bg: PAL.paper, dot: PAL.pink, big: PAL.blue, mis: PAL.yellow, small: PAL.ink },
];

function front(card, sc, i) {
  return canvasTex(600, 840, (ctx, w, h) => {
    ctx.fillStyle = sc.bg; ctx.fillRect(0, 0, w, h);
    halftone(ctx, w, h, sc.dot, { step: 22, angle: 0.4 + i * 0.3, from: 0.35, to: 1.05, max: 0.5 });
    ctx.strokeStyle = sc.small; ctx.globalAlpha = 0.6; ctx.lineWidth = 3; ctx.strokeRect(26, 26, w - 52, h - 52); ctx.globalAlpha = 1;
    font(ctx, 900, card.big.length > 2 ? 190 : 260);
    ctx.textBaseline = 'alphabetic';
    risoText(ctx, card.big, 52, 330, sc.big, sc.mis, 8);
    font(ctx, 600, 44, 'normal');
    ctx.fillStyle = sc.small;
    card.small.split('\n').forEach((ln, k) => ctx.fillText(ln, 56, h - 150 + k * 54));
  });
}

function back(i) {
  return canvasTex(300, 420, (ctx, w, h) => {
    ctx.fillStyle = PAL.ink; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = [PAL.pink, PAL.yellow, PAL.blue][i % 3]; ctx.lineWidth = 5;
    for (let k = -h; k < w + h; k += 22) { ctx.beginPath(); ctx.moveTo(k, 0); ctx.lineTo(k - h * 0.6, h); ctx.stroke(); }
  });
}

export class About {
  constructor(cards) {
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
    this.hovering = false;

    this.scene.add(new THREE.AmbientLight(0xffffff, 1.9));
    const sun = new THREE.DirectionalLight(0xffffff, 1.4);
    sun.position.set(4, 7, 10);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1536, 1536);
    Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10 });
    sun.shadow.radius = 6;
    this.scene.add(sun);

    const wall = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.ShadowMaterial({ color: new THREE.Color(PAL.ink), opacity: 0.16 }));
    wall.position.z = -1.2; wall.receiveShadow = true;
    this.scene.add(wall);

    this.group = new THREE.Group();
    this.scene.add(this.group);
    const geo = new RoundedBoxGeometry(3, 4.2, 0.06, 2, 0.025);
    const edge = new THREE.MeshStandardMaterial({ color: PAL.paper, roughness: 0.9 });

    this.cards = cards.map((card, i) => {
      const sc = SCHEMES[i % SCHEMES.length];
      // RoundedBoxGeometry has no face groups like BoxGeometry; use two planes as skins.
      const body = new THREE.Mesh(geo, edge);
      body.castShadow = true;
      const f = new THREE.Mesh(new THREE.PlaneGeometry(2.96, 4.16), new THREE.MeshStandardMaterial({ map: front(card, sc, i), roughness: 0.85 }));
      f.position.z = 0.031;
      const b = new THREE.Mesh(new THREE.PlaneGeometry(2.96, 4.16), new THREE.MeshStandardMaterial({ map: back(i), roughness: 0.85 }));
      b.position.z = -0.031; b.rotation.y = Math.PI;
      const pivot = new THREE.Group();
      body.add(f, b);
      pivot.add(body);
      this.group.add(pivot);
      body.userData.i = i;
      return { pivot, body, lift: 0, jitter: (Math.random() - 0.5) * 0.12, ph: Math.random() * 6 };
    });

    this.ray = new THREE.Raycaster();
    this.hovered = -1;
    this.rot = { x: 0, y: 0 };
  }

  resize(w, h) {
    this.camera.aspect = w / h;
    this.camera.position.set(0, 0, fitDistance(this.camera, 10, 7.6, 0.95, 0.9));
    this.camera.updateProjectionMatrix();
  }

  update({ t, dt, progress, pointer }) {
    const n = this.cards.length;
    const fan = smooth(0.18, 0.5, progress);
    const rise = smooth(0.05, 0.3, progress);

    if (pointer.inside) {
      this.ray.setFromCamera(new THREE.Vector2(pointer.x, pointer.y), this.camera);
      const hit = this.ray.intersectObjects(this.cards.map((c) => c.body), false)[0];
      let o = hit?.object; while (o && o.userData.i === undefined) o = o.parent;
      this.hovered = o ? o.userData.i : -1;
    } else this.hovered = -1;
    this.hovering = this.hovered >= 0;

    this.rot.y = damp(this.rot.y, pointer.inside ? pointer.x * 0.35 : 0, 3, dt);
    this.rot.x = damp(this.rot.x, pointer.inside ? -pointer.y * 0.2 : 0, 3, dt);
    this.group.rotation.set(this.rot.x, this.rot.y, 0);
    this.group.position.y = -1.6 + (1 - rise) * -3;

    const R = 7;
    this.cards.forEach((c, i) => {
      const k = i - (n - 1) / 2;
      const ang = k * 0.24 * fan;
      c.lift = damp(c.lift, this.hovered === i ? 1 : 0, 8, dt);
      c.pivot.position.set(Math.sin(ang) * R, Math.cos(ang) * R - R + 0.2 * Math.sin(t * 1.2 + c.ph), i * 0.09 + c.lift * 0.8);
      c.pivot.rotation.set(0, (1 - fan) * 0.2, -ang + c.jitter * (1 - fan * 0.6));
      c.body.position.y = c.lift * 0.9 + 1.8;
      c.body.rotation.x = -c.lift * 0.15;
    });
  }
}
