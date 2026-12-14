import * as THREE from 'three';

// One renderer, many scenes. Each section owns a DOM "view" element;
// its scene is drawn into that element's on-screen rectangle via scissor.
export class Stage {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.views = [];
    this.pointer = { x: innerWidth / 2, y: innerHeight / 2, down: false, has: false };
    this.hover = false;
    this.clock = new THREE.Clock();

    addEventListener('pointermove', (e) => { this.pointer.x = e.clientX; this.pointer.y = e.clientY; this.pointer.has = true; }, { passive: true });
    addEventListener('pointerdown', (e) => { this.pointer.down = true; this.pointer.x = e.clientX; this.pointer.y = e.clientY; this.dispatch('onDown', e); });
    addEventListener('pointerup', (e) => { this.pointer.down = false; this.dispatch('onUp', e); });
    addEventListener('click', (e) => this.dispatch('onClick', e));
    addEventListener('resize', () => this.resize());
    this.resize();
  }

  add(el, scene, { track } = {}) {
    this.views.push({ el, scene, track: track || null, w: 0, h: 0, visible: false });
    return scene;
  }

  resize() {
    this.W = innerWidth; this.H = innerHeight;
    this.renderer.setSize(this.W, this.H, false);
  }

  local(v, cx, cy) {
    const r = v.rect;
    return {
      x: ((cx - r.left) / r.width) * 2 - 1,
      y: -(((cy - r.top) / r.height) * 2 - 1),
      inside: cx >= r.left && cx <= r.right && cy >= r.top && cy <= r.bottom,
    };
  }

  dispatch(name, e) {
    for (const v of this.views) {
      if (!v.visible || !v.scene[name]) continue;
      const p = this.local(v, e.clientX, e.clientY);
      if (p.inside || name === 'onUp') v.scene[name](p, e);
    }
  }

  frame() {
    const dt = Math.min(this.clock.getDelta(), 1 / 20);
    const t = this.clock.elapsedTime;
    const { renderer, W, H } = this;
    renderer.setScissorTest(false);
    renderer.clear();
    renderer.setScissorTest(true);
    let hover = false;

    for (const v of this.views) {
      const r = (v.rect = v.el.getBoundingClientRect());
      v.visible = r.bottom > 0 && r.top < H && r.width > 0 && r.height > 0;
      if (!v.visible) continue;

      if (Math.round(r.width) !== v.w || Math.round(r.height) !== v.h) {
        v.w = Math.round(r.width); v.h = Math.round(r.height);
        v.scene.resize(v.w, v.h);
      }

      // Section progress: tracked (sticky) sections go 0→1 while pinned,
      // normal sections go 0→1 from entering bottom to leaving top.
      let progress;
      if (v.track) {
        const tr = v.track.getBoundingClientRect();
        progress = clamp(-tr.top / Math.max(1, tr.height - H), 0, 1);
      } else {
        progress = clamp((H - r.top) / (H + r.height), 0, 1);
      }

      const p = this.local(v, this.pointer.x, this.pointer.y);
      p.down = this.pointer.down; p.has = this.pointer.has;
      v.scene.update({ t, dt, progress, pointer: p, rect: r });
      if (v.scene.hovering && p.inside) hover = true;

      const y = H - r.bottom;
      renderer.setViewport(r.left, y, r.width, r.height);
      renderer.setScissor(r.left, y, r.width, r.height);
      renderer.render(v.scene.scene, v.scene.camera);
    }
    this.hover = hover;
  }
}

export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));

// Fit a perspective camera so a box of (w,h) at z=0 fills the given fractions of the view.
export function fitDistance(camera, w, h, fx = 0.9, fy = 0.9) {
  const vFov = THREE.MathUtils.degToRad(camera.fov);
  const t = 2 * Math.tan(vFov / 2);
  return Math.max(h / fy / t, w / fx / (t * camera.aspect));
}

export function visibleSize(camera, dist) {
  const h = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) * dist;
  return { w: h * camera.aspect, h };
}

export const PAL = {
  paper: '#f2f0eb', ink: '#16141c', blue: '#2b44c6', blueDeep: '#1d2f94', pink: '#ff5c9e', yellow: '#ffe23d',
};
