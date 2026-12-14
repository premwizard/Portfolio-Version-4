import * as THREE from 'three';
import { PAL } from './stage.js';

export function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

export function font(ctx, weight, size, stretch = 'expanded') {
  ctx.font = `${weight} ${size}px Archivo, "Arial Black", sans-serif`;
  if ('fontStretch' in ctx) ctx.fontStretch = stretch;
}

// Halftone dots that grow along a direction: the riso print signature.
export function halftone(ctx, w, h, color, { step = 18, angle = 0.6, max = 0.55, from = 0, to = 1 } = {}) {
  ctx.save();
  ctx.fillStyle = color;
  const ca = Math.cos(angle), sa = Math.sin(angle);
  const diag = Math.hypot(w, h);
  for (let y = -diag; y < diag; y += step) {
    for (let x = -diag; x < diag; x += step) {
      const px = w / 2 + x * ca - y * sa, py = h / 2 + x * sa + y * ca;
      if (px < -step || py < -step || px > w + step || py > h + step) continue;
      const tt = py / h;
      const k = Math.max(0, Math.min(1, (tt - from) / (to - from)));
      const r = step * max * k;
      if (r < 0.6) continue;
      ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
}

// Slight misregistration: draw text twice in two inks, offset.
export function risoText(ctx, text, x, y, a, b, off = 5) {
  ctx.fillStyle = b; ctx.fillText(text, x + off, y + off * 0.6);
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = a; ctx.fillText(text, x, y);
  ctx.globalCompositeOperation = 'source-over';
}

export function labelSprite(text, { bg = PAL.paper, fg = PAL.ink, border = PAL.ink, h = 0.55 } = {}) {
  const fs = 64, padX = 34;
  const tmp = document.createElement('canvas').getContext('2d');
  font(tmp, 750, fs, 'normal');
  const tw = Math.ceil(tmp.measureText(text).width);
  const W = tw + padX * 2, H = fs * 1.7;
  const tex = canvasTex(W, H, (ctx) => {
    ctx.fillStyle = bg; ctx.strokeStyle = border; ctx.lineWidth = 6;
    const r = H / 2 - 3;
    ctx.beginPath(); ctx.roundRect(3, 3, W - 6, H - 6, r); ctx.fill(); ctx.stroke();
    font(ctx, 750, fs, 'normal');
    ctx.fillStyle = fg; ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
    ctx.fillText(text, W / 2, H / 2 + 3);
  });
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthWrite: false, transparent: true }));
  sp.scale.set((h * W) / H, h, 1);
  return sp;
}
