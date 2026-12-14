import * as THREE from 'three';

// ── Small value-noise toolkit for painting materials on canvas ──
const hash = (x, y, s = 0) => {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
};
export function vnoise(x, y, s = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi, s), b = hash(xi + 1, yi, s), c = hash(xi, yi + 1, s), d = hash(xi + 1, yi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function fbm(x, y, oct = 4, s = 0) {
  let t = 0, a = 0.5, f = 1;
  for (let i = 0; i < oct; i++) { t += vnoise(x * f, y * f, s + i) * a; f *= 2.03; a *= 0.5; }
  return t;
}

function make(w, h, draw, { srgb = true, repeat } = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  draw(ctx, w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}

function pixels(ctx, w, h, fn) {
  const img = ctx.createImageData(w, h);
  const d = img.data;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4;
    const [r, g, b] = fn(x, y);
    d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
}
const mix = (a, b, t) => a + (b - a) * t;
const mix3 = (A, B, t) => [mix(A[0], B[0], t), mix(A[1], B[1], t), mix(A[2], B[2], t)];

// Walnut desk top: long grain with growth rings and pores.
export function woodTextures() {
  const W = 1024, H = 512;
  const dark = [48, 30, 19], light = [112, 74, 46];
  const field = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const warp = fbm(x / 260, y / 50, 3, 3) * 7;
    const ring = (y / H) * 26 + warp;
    const f = ring - Math.floor(ring);
    const band = Math.pow(Math.abs(Math.sin(f * Math.PI)), 3);
    const streak = vnoise(x / 40, y * 1.3, 9) * 0.35;
    field[y * W + x] = Math.min(1, band * 0.65 + streak + fbm(x / 90, y / 14, 2, 5) * 0.3);
  }
  const map = make(W, H, (ctx) => pixels(ctx, W, H, (x, y) => {
    const v = field[y * W + x];
    const pore = hash(x, y, 2) > 0.985 ? 0.6 : 1;
    return mix3(dark, light, v).map((c) => c * pore);
  }));
  const rough = make(W, H, (ctx) => pixels(ctx, W, H, (x, y) => { const v = 150 + field[y * W + x] * 60; return [v, v, v]; }), { srgb: false });
  return { map, rough };
}

// Painted plaster wall, cool grey-blue.
export function plasterTexture() {
  const W = 512;
  return make(W, W, (ctx) => pixels(ctx, W, W, (x, y) => {
    const n = fbm(x / 60, y / 60, 4, 11) * 0.5 + hash(x, y, 4) * 0.12;
    return mix3([70, 78, 90], [98, 106, 118], n);
  }), { repeat: [4, 2] });
}

export function floorTexture() {
  const W = 1024, H = 1024;
  return make(W, H, (ctx) => pixels(ctx, W, H, (x, y) => {
    const plank = Math.floor(y / 128);
    const g = fbm(x / 200 + plank * 7, (y % 128) / 18, 3, plank) ;
    const seam = (y % 128) < 2 ? 0.35 : 1;
    return mix3([38, 26, 18], [80, 56, 38], g).map((c) => c * seam);
  }), { repeat: [3, 3] });
}

export function corkTexture() {
  const W = 512;
  return make(W, W, (ctx) => {
    pixels(ctx, W, W, (x, y) => {
      const n = fbm(x / 8, y / 8, 2, 21);
      const sp = hash(x, y, 7);
      const base = mix3([120, 82, 48], [178, 133, 86], n);
      return sp > 0.93 ? base.map((c) => c * 0.62) : sp < 0.05 ? base.map((c) => Math.min(255, c * 1.25)) : base;
    });
  }, { repeat: [2, 1] });
}

// ── Paper and handwriting ──
const INK = '#1e2b4f';
const HAND = (px) => `${px}px Caveat, "Segoe Print", "Bradley Hand", cursive`;

function paperBase(ctx, w, h, tint = [239, 233, 220]) {
  pixels(ctx, w, h, (x, y) => {
    const n = fbm(x / 30, y / 30, 2, 31) * 0.06 + hash(x, y, 5) * 0.04;
    return tint.map((c) => c * (0.95 + n));
  });
}

function wrapLines(ctx, text, maxW) {
  const words = String(text).split(/\s+/);
  const lines = []; let ln = '';
  for (const w of words) {
    const t = ln ? ln + ' ' + w : w;
    if (ctx.measureText(t).width > maxW && ln) { lines.push(ln); ln = w; } else ln = t;
  }
  if (ln) lines.push(ln);
  return lines;
}

// Hand-set lines get a slight wobble so they don't look typeset.
function handText(ctx, text, x, y, { size = 64, color = INK, maxW = 9999, lh = 1.15, seed = 1 } = {}) {
  ctx.font = HAND(size);
  ctx.fillStyle = color;
  const lines = wrapLines(ctx, text, maxW);
  lines.forEach((ln, i) => {
    ctx.save();
    ctx.translate(x + (hash(i, seed) - 0.5) * 6, y + i * size * lh);
    ctx.rotate((hash(seed, i) - 0.5) * 0.02);
    ctx.fillText(ln, 0, 0);
    ctx.restore();
  });
  return lines.length;
}

export function notebookPage({ title, note, num, intro }) {
  return make(512, 720, (ctx, w, h) => {
    paperBase(ctx, w, h);
    ctx.strokeStyle = 'rgba(80,120,190,.35)'; ctx.lineWidth = 1.5;
    for (let y = 120; y < h - 30; y += 34) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(200,60,60,.45)'; ctx.beginPath(); ctx.moveTo(62, 0); ctx.lineTo(62, h); ctx.stroke();
    if (intro) {
      handText(ctx, intro, 84, 182, { size: 58, maxW: 390, lh: 1.17, seed: 3 });
      return;
    }
    ctx.font = HAND(34); ctx.fillStyle = 'rgba(30,43,79,.7)'; ctx.fillText(`step ${num}`, 84, 104);
    handText(ctx, title, 84, 182, { size: 92, seed: num });
    ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(84, 196); ctx.quadraticCurveTo(200, 206, 84 + Math.min(330, title.length * 40), 192); ctx.stroke();
    handText(ctx, note, 84, 288, { size: 46, maxW: 390, lh: 0.74, seed: num + 9 });
  });
}

export function indexCard({ year, title, place }, i) {
  return make(512, 320, (ctx, w, h) => {
    paperBase(ctx, w, h, [246, 243, 235]);
    ctx.strokeStyle = 'rgba(200,50,50,.55)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, 70); ctx.lineTo(w, 70); ctx.stroke();
    ctx.strokeStyle = 'rgba(80,120,190,.3)'; ctx.lineWidth = 1.2;
    for (let y = 112; y < h; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
    handText(ctx, year, 26, 56, { size: 60, color: '#9b1d22', seed: i });
    handText(ctx, title, 26, 140, { size: 52, maxW: 460, lh: 0.78, seed: i + 4 });
    handText(ctx, place, 26, 262, { size: 40, color: 'rgba(30,43,79,.75)', maxW: 460, seed: i + 8 });
  });
}

export const NOTE_COLORS = ['#f3df72', '#f2a3b8', '#a9d6e5', '#bfe3a0'];
export function stickyNote({ name, items }, i) {
  const tint = new THREE.Color(NOTE_COLORS[i % NOTE_COLORS.length]);
  return make(400, 400, (ctx, w, h) => {
    paperBase(ctx, w, h, [tint.r * 255, tint.g * 255, tint.b * 255].map((c) => c * 1.02));
    const g = ctx.createLinearGradient(0, 0, 0, 60); g.addColorStop(0, 'rgba(0,0,0,.08)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, 60);
    handText(ctx, name, 28, 78, { size: 62, seed: i + 20 });
    ctx.font = HAND(44);
    items.forEach((it, k) => handText(ctx, `– ${it}`, 34, 150 + k * 56, { size: 44, maxW: 340, seed: k + i * 7 }));
  });
}

export function envelopeTexture(email) {
  return make(1024, 512, (ctx, w, h) => {
    paperBase(ctx, w, h, [205, 172, 128]);
    ctx.strokeStyle = 'rgba(90,60,30,.25)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(w / 2, h * 0.55); ctx.lineTo(w, 0); ctx.stroke();
    // stamp
    ctx.fillStyle = '#f2ede2'; ctx.fillRect(w - 170, 40, 120, 150);
    ctx.fillStyle = '#2c4a7a'; ctx.fillRect(w - 158, 52, 96, 126);
    ctx.strokeStyle = 'rgba(60,40,20,.5)'; ctx.lineWidth = 2;
    for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.moveTo(w - 260, 70 + k * 18); ctx.bezierCurveTo(w - 200, 60 + k * 18, w - 160, 84 + k * 18, w - 90, 70 + k * 18); ctx.stroke(); }
    handText(ctx, 'write to', 260, 330, { size: 54, seed: 2, color: '#2a2a33' });
    handText(ctx, email, 260, 410, { size: 76, seed: 5, color: '#1c2233' });
  });
}

// The night outside: sky glow, a skyline and out-of-focus city lights.
export function cityTexture() {
  return make(2048, 1024, (ctx, w, h) => {
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#060b18'); sky.addColorStop(0.55, '#14213d'); sky.addColorStop(0.8, '#3b3550'); sky.addColorStop(1, '#2a2236');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
    const rnd = (k) => hash(k, 77);
    // far towers
    for (let layer = 0; layer < 2; layer++) {
      let x = 0, k = layer * 500;
      ctx.fillStyle = layer ? '#0a0e18' : '#121a2c';
      while (x < w) {
        const bw = 60 + rnd(k++) * 160, bh = h * (0.18 + rnd(k++) * (layer ? 0.45 : 0.3));
        ctx.fillRect(x, h - bh, bw, bh);
        // windows
        for (let wy = h - bh + 14; wy < h - 10; wy += 22) for (let wx = x + 10; wx < x + bw - 10; wx += 18) {
          const r = rnd(k++ + wx * 3 + wy);
          if (r > (layer ? 0.83 : 0.9)) { ctx.fillStyle = r > 0.97 ? '#bcd4ff' : r > 0.9 ? '#ffd08a' : '#ffb766'; ctx.globalAlpha = 0.5 + rnd(k) * 0.5; ctx.fillRect(wx, wy, 8, 11); ctx.globalAlpha = 1; ctx.fillStyle = layer ? '#0a0e18' : '#121a2c'; }
        }
        x += bw + 6;
      }
    }
    // bokeh: lights blurred by the rainy glass
    for (let i = 0; i < 140; i++) {
      const x = rnd(i + 900) * w, y = h * (0.45 + rnd(i + 1300) * 0.55), r = 6 + rnd(i + 1700) * 30;
      const col = rnd(i + 2100) > 0.7 ? '190,210,255' : rnd(i + 2100) > 0.35 ? '255,190,110' : '255,120,90';
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(${col},.5)`); g.addColorStop(0.7, `rgba(${col},.18)`); g.addColorStop(1, `rgba(${col},0)`);
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    }
  });
}

// Laptop screen: a real-looking browser window showing a project.
export function screenTexture(p, i, total, img) {
  return make(1280, 800, (ctx, w, h) => {
    ctx.fillStyle = '#1b1c20'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#2a2b31'; ctx.fillRect(0, 0, w, 64);
    ['#ff5f57', '#febc2e', '#28c840'].forEach((c, k) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(30 + k * 26, 32, 8, 0, 7); ctx.fill(); });
    ctx.fillStyle = '#1b1c20'; ctx.beginPath(); ctx.roundRect(180, 16, w - 360, 34, 8); ctx.fill();
    ctx.fillStyle = '#9a9ca5'; ctx.font = '500 20px "Instrument Sans", system-ui, sans-serif';
    ctx.fillText((p.url || 'localhost:3000').replace(/^https?:\/\//, ''), 200, 40);
    if (img) {
      const s = Math.max(w / img.width, (h - 64) / img.height);
      ctx.drawImage(img, (w - img.width * s) / 2, 64 + (h - 64 - img.height * s) / 2, img.width * s, img.height * s);
      return;
    }
    // Title card for a project with no screenshot yet
    const g = ctx.createLinearGradient(0, 64, w, h);
    g.addColorStop(0, '#20222b'); g.addColorStop(1, '#14151a');
    ctx.fillStyle = g; ctx.fillRect(0, 64, w, h - 64);
    ctx.fillStyle = '#7c8090'; ctx.font = '500 26px "Instrument Sans", system-ui, sans-serif';
    ctx.fillText(`${String(i + 1).padStart(2, '0')} / ${String(total).padStart(2, '0')}   ·   ${p.year}`, 90, 190);
    ctx.fillStyle = '#f1ede4'; ctx.font = '400 96px Newsreader, Georgia, serif';
    ctx.fillText(p.title, 86, 310);
    ctx.fillStyle = '#b8b3a8'; ctx.font = '400 30px "Instrument Sans", system-ui, sans-serif';
    wrapLines(ctx, p.text, w - 260).slice(0, 4).forEach((ln, k) => ctx.fillText(ln, 90, 390 + k * 44));
    let x = 90;
    ctx.font = '500 24px "Instrument Sans", system-ui, sans-serif';
    p.stack.forEach((s) => { const tw = ctx.measureText(s).width + 36; ctx.strokeStyle = '#4b4e5a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(x, 610, tw, 46, 23); ctx.stroke(); ctx.fillStyle = '#d9d5cc'; ctx.fillText(s, x + 18, 641); x += tw + 14; });
  });
}

export function bookCover(color) {
  return make(64, 256, (ctx, w, h) => {
    ctx.fillStyle = color; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(255,240,200,.55)'; ctx.fillRect(10, 30, w - 20, 3); ctx.fillRect(10, h - 34, w - 20, 3);
  });
}
