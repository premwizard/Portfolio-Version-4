import * as THREE from 'three';
import Lenis from 'lenis';
import * as C from './content.js';
import { Room, LAYOUT } from './world/room.js';
import { createPost } from './world/post.js';
import { Sound } from './sound.js';

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ── Text from content.js ──
$$('[data-name]').forEach((el) => (el.textContent = C.me.name));
$('#role').textContent = C.me.role;
$('#deskHead').textContent = C.desk.heading;
$('#deskBody').innerHTML = C.desk.body.map((p) => `<p>${esc(p)}</p>`).join('');
$('#deskMeta').textContent = C.me.location;
$('#processHead').textContent = C.process.heading;
$('#steps').innerHTML = C.process.steps.map((s, i) => `<li><b>${i + 1}. ${esc(s.title)}</b><span>${esc(s.note)}</span></li>`).join('');
$('#journeyHead').textContent = C.journey.heading;
$('#stops').innerHTML = C.journey.stops.map((s) => `<li><b>${esc(s.year)}</b><span>${esc(s.title)}<em>${esc(s.place)}</em></span></li>`).join('');
$('#toolsHead').textContent = C.tools.heading;
$('#groups').innerHTML = C.tools.groups.map((g) => `<div><dt>${esc(g.name)}</dt><dd>${g.items.map(esc).join(', ')}</dd></div>`).join('');
$('#letterHead').textContent = C.letter.heading;
$('#letterBody').textContent = C.letter.body;
$('#mail').textContent = C.me.email;
$('#mail').href = `mailto:${C.me.email}`;
$('#socials').innerHTML = C.me.socials.map((s) => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.label)}</a></li>`).join('');
$('#year').textContent = `© ${new Date().getFullYear()} ${C.me.name}`;

// Section lengths scale with how much there is to tell.
$('#notebook').dataset.vh = 130 + C.process.steps.length * 70;
$('#screen').dataset.vh = 130 + C.projects.length * 90;
$('#wall').dataset.vh = 150 + C.journey.stops.length * 60;
const sections = $$('.ch');
sections.forEach((s) => (s.style.height = `${s.dataset.vh}vh`));

const CHAPTERS = ['Prologue', 'The desk', 'The notebook', 'The screen', 'The wall', 'The notes', 'The letter'];
const NUMS = ['', 'I', 'II', 'III', 'IV', 'V', 'VI'];
$('#contentsList').innerHTML = CHAPTERS.map((c, i) => `<li><button data-goto="${i}"><span>${NUMS[i] || '·'}</span>${c}</button></li>`).join('');

function setProject(i) {
  const p = C.projects[i];
  $('#projCount').textContent = `Project ${i + 1} of ${C.projects.length}`;
  $('#projTitle').textContent = p.title;
  $('#projMeta').textContent = `${p.year} · ${p.role}`;
  $('#projText').textContent = p.text;
  $('#projStack').textContent = p.stack.join(' · ');
  const link = $('#projLink');
  link.hidden = !p.url;
  if (p.url) link.href = p.url;
}
setProject(0);

// ── Renderer ──
const canvas = $('#gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, innerWidth < 800 ? 1.5 : 1.75));
renderer.setSize(innerWidth, innerHeight, false);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const camera = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 0.02, 30);
const sound = new Sound();
let room, post;

// ── Camera shots, one per chapter ──
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const cards = () => room.cards.map((c) => c.pos);
const SHOTS = [
  () => ({ pos: V(0.12, 1.32, 2.1), tgt: V(0.25, 1.12, -0.4), fov: 42 }),
  (p) => ({ pos: V(0.98 - p * 0.12, 1.3, 1.22 - p * 0.1), tgt: V(0.02, 0.86, -0.1), fov: 40 }),
  (p) => ({ pos: V(-0.27, 1.2 - p * 0.03, 0.5), tgt: V(-0.295, 0.75, 0.115), fov: 38 }),
  (p) => ({ pos: V(0.13, 1.0, 0.33 - p * 0.03), tgt: V(0.235, 0.87, -0.2), fov: 38 }),
  (p) => {
    const cs = cards();
    const f = clamp(p / 0.72) * (cs.length - 1);
    const a = cs[Math.floor(f)] || cs[0], b = cs[Math.min(cs.length - 1, Math.floor(f) + 1)] || a;
    const x = a.x + (b.x - a.x) * ease(f - Math.floor(f));
    return { pos: V(x + 0.04, 1.46, 0.22), tgt: V(x, 1.49, LAYOUT.WALL_Z), fov: 40 };
  },
  (p) => ({ pos: V(1.18 + p * 0.03, 1.36, 0.28), tgt: V(1.36, 1.38, LAYOUT.WALL_Z), fov: 38 }),
  (p) => {
    const near = { pos: V(-0.03, 1.12, 0.66), tgt: V(-0.02, 0.76, 0.28), fov: 36 };
    const wide = { pos: V(0.55, 1.45, 2.0), tgt: V(0.05, 0.95, -0.25), fov: 40 };
    return mixShot(near, wide, smooth(0.45, 0.95, p));
  },
];
function mixShot(a, b, t) {
  return { pos: a.pos.clone().lerp(b.pos, t), tgt: a.tgt.clone().lerp(b.tgt, t), fov: a.fov + (b.fov - a.fov) * t };
}

// ── Scroll state ──
const lenis = new Lenis({ duration: reduced ? 0.01 : 1.3, smoothWheel: !reduced });
lenis.stop();
function scrollToChapter(i) {
  if (!started) return;
  if (!lampOn) lightLamp();
  lenis.scrollTo(sections[i], { offset: i === 0 ? 0 : innerHeight * 0.02, duration: reduced ? 0 : 2.2 });
  toggleContents(false);
}
$$('[data-goto]').forEach((b) => b.addEventListener('click', (e) => { e.preventDefault(); scrollToChapter(+b.dataset.goto); }));

function toggleContents(v) {
  const el = $('#contents');
  const open = v ?? el.hidden;
  el.hidden = !open;
  $('#contentsBtn').setAttribute('aria-expanded', String(open));
}
$('#contentsBtn').addEventListener('click', () => toggleContents());
$('#soundBtn').addEventListener('click', () => {
  if (!sound.ctx) sound.start(); else sound.setOn(!sound.on);
  updateSoundBtn();
});
function updateSoundBtn() { const b = $('#soundBtn'); b.textContent = sound.on ? 'Sound on' : 'Sound off'; b.setAttribute('aria-pressed', String(sound.on)); }

const sectionProgress = () => sections.map((s) => {
  const r = s.getBoundingClientRect();
  return { top: r.top, p: clamp(-r.top / Math.max(1, r.height - innerHeight)) };
});

// ── Lamp ritual ──
let started = false, lampOn = false, hold = 0, holding = false;
const holdBtn = $('#hold');
const startHold = (e) => { if (!started || lampOn) return; e?.preventDefault?.(); holding = true; holdBtn.classList.add('pressing'); };
const endHold = () => { holding = false; holdBtn.classList.remove('pressing'); };
holdBtn.addEventListener('pointerdown', startHold);
addEventListener('pointerup', endHold);
holdBtn.addEventListener('pointerleave', endHold);
addEventListener('keydown', (e) => { if ((e.code === 'Space' || e.code === 'Enter') && started && !lampOn && !e.repeat) startHold(e); if (e.code === 'Escape') toggleContents(false); });
addEventListener('keyup', (e) => { if (e.code === 'Space' || e.code === 'Enter') endHold(); });

let lampLevel = 0, flicker = null;
function lightLamp() {
  if (lampOn) return;
  lampOn = true; holding = false;
  sound.click();
  // a real bulb catches with a little stutter
  flicker = { t: 0, seq: [[0.05, 1], [0.11, 0.2], [0.17, 0.9], [0.22, 0.4], [0.32, 1]] };
  holdBtn.classList.add('done'); $('#holdLabel').classList.add('done');
  $('#scrollCue').classList.add('on');
  document.body.classList.remove('locked');
  $('#bar').classList.add('on');
  lenis.start();
}

// ── Picking objects in the room ──
const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
let hoverName = null;
function pick(x, y) {
  if (!room) return null;
  ndc.set((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  for (const c of room.clickables) if (ray.intersectObject(c.obj, true).length) return c.name;
  return null;
}
let pointer = { x: innerWidth / 2, y: innerHeight / 2, nx: 0, ny: 0 };
addEventListener('pointermove', (e) => {
  pointer.x = e.clientX; pointer.y = e.clientY;
  pointer.nx = (e.clientX / innerWidth) * 2 - 1; pointer.ny = (e.clientY / innerHeight) * 2 - 1;
  if (e.target.closest('a, button, .contents')) { hoverName = null; } else hoverName = started ? pick(e.clientX, e.clientY) : null;
  document.body.style.cursor = hoverName ? 'pointer' : '';
});
addEventListener('click', (e) => {
  if (!started || e.target.closest('a, button, .contents')) return;
  const hit = pick(e.clientX, e.clientY);
  if (hit === 'envelope') location.href = `mailto:${C.me.email}`;
  if (hit === 'lamp') {
    if (!lampOn) lightLamp();
    else { lampDim = !lampDim; sound.click(); }
  }
});
let lampDim = false;

// ── Frame loop ──
let projIdx = 0, active = -1, fade = 0;
const clock = new THREE.Clock();
const cur = { pos: new THREE.Vector3(), tgt: new THREE.Vector3(), fov: 40 };
const sway = new THREE.Vector3();

function frame(time) {
  const dt = Math.min(clock.getDelta(), 1 / 20);
  const t = clock.elapsedTime;
  lenis.raf(time);

  // lamp level
  if (!lampOn) {
    hold = clamp(hold + (holding ? dt / 1.3 : -dt / 0.6));
    $('#holdRing').style.strokeDashoffset = String(182.2 * (1 - hold));
    lampLevel = hold * 0.35;
    if (hold >= 1) lightLamp();
  } else if (flicker) {
    flicker.t += dt;
    const s = flicker.seq.find(([at]) => flicker.t < at);
    lampLevel = s ? s[1] : 1;
    if (!s) flicker = null;
  } else lampLevel += ((lampDim ? 0.08 : 1) - lampLevel) * Math.min(1, dt * 6);
  room.setLamp(lampLevel);

  // which chapter, how far through it
  const sp = sectionProgress();
  let i = 0;
  sp.forEach((s, k) => { if (s.top <= 1) i = k; });
  const p = sp[i].p;

  let shot = SHOTS[i](Math.min(p, 0.75));
  if (p > 0.75 && i < SHOTS.length - 1) shot = mixShot(SHOTS[i](0.75), SHOTS[i + 1](0), ease(smooth(0.75, 1, p)));

  // handheld drift and a little parallax from the pointer
  sway.set(Math.sin(t * 0.31) * 0.004 + pointer.nx * 0.012, Math.sin(t * 0.43 + 1) * 0.003 - pointer.ny * 0.008, 0);
  const k = 1 - Math.exp(-dt * 7);
  cur.pos.lerp(shot.pos.clone().add(sway), k);
  cur.tgt.lerp(shot.tgt, k);
  cur.fov += (shot.fov - cur.fov) * k;
  camera.position.copy(cur.pos);
  camera.lookAt(cur.tgt);
  camera.fov = cur.fov;
  camera.updateProjectionMatrix();

  // panels: fade in after arriving, out before leaving
  sections.forEach((s, k2) => {
    const panel = s.firstElementChild;
    const q = sp[k2].p;
    const inside = sp[k2].top <= innerHeight && sp[k2].top > -s.offsetHeight;
    let o = 0;
    if (inside) {
      const fin = k2 === 0 ? 1 : smooth(0.02, 0.14, q);
      const fout = k2 === sections.length - 1 ? 1 : 1 - smooth(0.6, 0.72, q);
      o = Math.min(fin, fout);
    }
    panel.style.opacity = o.toFixed(3);
    panel.style.transform = `translateY(${((1 - o) * 18).toFixed(1)}px)`;
    panel.classList.toggle('live', o > 0.5);
  });

  if (i !== active) {
    active = i;
    $('#barChapter').textContent = i ? `${NUMS[i]} · ${CHAPTERS[i]}` : '';
    $$('#contentsList button').forEach((b, k2) => b.classList.toggle('on', k2 === i));
  }

  // chapter-specific scene state
  const within = (n) => Math.min(n - 1, Math.floor(clamp(p / 0.7) * n));
  if (i === 2) room.turnTo(within(C.process.steps.length));
  else if (i < 2) room.turnTo(0);
  else room.turnTo(C.process.steps.length - 1);
  $$('#steps li').forEach((li, k2) => li.classList.toggle('on', i === 2 && k2 === room.pageTarget));

  const pj = i === 3 ? within(C.projects.length) : i < 3 ? 0 : C.projects.length - 1;
  if (pj !== projIdx) { projIdx = pj; setProject(pj); room.showProject(pj); }

  const st = i === 4 ? Math.round(clamp(p / 0.72) * (C.journey.stops.length - 1)) : -1;
  $$('#stops li').forEach((li, k2) => li.classList.toggle('on', k2 === st));

  room.updateNotebook(dt, () => sound.page());
  room.update(t, dt);
  room.steam.quaternion.copy(camera.quaternion);

  fade = Math.min(1, fade + dt / 2.5);
  post.film.uniforms.uTime.value = t;
  post.film.uniforms.uFade.value = ease(fade);
  post.composer.render(dt);
  requestAnimationFrame(frame);
}

// Frame the subject beside the text: shift the lens instead of the camera.
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  if (w > 860) camera.setViewOffset(w, h, -w * 0.16, 0, w, h);
  else camera.setViewOffset(w, h, 0, h * 0.2, w, h);
  camera.updateProjectionMatrix();
  post?.setSize(w, h);
}
addEventListener('resize', resize);

// ── Boot ──
async function boot() {
  const fill = $('#loadFill');
  const step = (v) => (fill.style.transform = `scaleX(${v})`);
  step(0.1);
  await Promise.race([
    Promise.all(['300 40px Newsreader', '500 40px Caveat', '400 20px "Instrument Sans"'].map((f) => document.fonts.load(f))),
    new Promise((r) => setTimeout(r, 3000)),
  ]).catch(() => {});
  step(0.45);
  await new Promise((r) => requestAnimationFrame(r));
  room = new Room(renderer, C);
  step(0.8);
  post = createPost(renderer, room.scene, camera);
  resize();
  const s0 = SHOTS[0]();
  cur.pos.copy(s0.pos); cur.tgt.copy(s0.tgt);
  renderer.compile(room.scene, camera);
  step(1);
  requestAnimationFrame(frame);
  setTimeout(() => {
    $('#loader').remove();
    $('#gate').hidden = false;
  }, 400);
}

function enter(withSound) {
  if (withSound) sound.start();
  updateSoundBtn();
  const gate = $('#gate');
  gate.style.transition = 'opacity 1.2s';
  gate.style.opacity = '0';
  setTimeout(() => gate.remove(), 1200);
  started = true;
  holdBtn.focus({ preventScroll: true });
}
$('#enterSound').addEventListener('click', () => enter(true));
$('#enterQuiet').addEventListener('click', () => enter(false));

boot();
