import * as THREE from 'three';
import Lenis from 'lenis';
import * as C from './content.js';
import { Particles } from './world/particles.js';
import { createPost } from './world/post.js';
import { Sound } from './sound.js';

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const small = innerWidth < 800;

// ── Text ──
$$('[data-name]').forEach((el) => (el.textContent = C.me.name));
$('#role').textContent = C.me.role;
$('#barRole').textContent = C.me.role;
$('#dataHead').textContent = C.data.heading;
$('#dataBody').innerHTML = C.data.body.map((p) => `<p>${esc(p)}</p>`).join('');
$('#dataMeta').textContent = C.me.location;
$('#featHead').textContent = C.features.heading;
const groups = C.features.groups.slice(0, 6);
$('#groups').innerHTML = groups.map((g) => `<div><dt>${esc(g.name)}</dt><dd>${g.items.map(esc).join(', ')}</dd></div>`).join('');
$('#trainHead').textContent = C.training.heading;
$('#stops').innerHTML = C.training.checkpoints.map((s) => `<li><b>${esc(s.year)}</b><span>${esc(s.title)}<em>${esc(s.place)}</em></span></li>`).join('');
$('#twinHead').textContent = C.twin.heading;
$('#principles').innerHTML = C.twin.principles.map((p) => `<li><b>${esc(p.title)}</b><span>${esc(p.text)}</span></li>`).join('');
$('#infHead').textContent = C.inference.heading;
$('#infBody').textContent = C.inference.body;
$('#mail').textContent = C.me.email;
$('#mail').href = `mailto:${C.me.email}`;
$('#socials').innerHTML = C.me.socials.map((s) => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.label)}</a></li>`).join('');
$('#credit').textContent = `© ${new Date().getFullYear()} ${C.me.name}. Every particle here is computed live in your browser.`;
$('#q').placeholder = `Hi ${C.me.name}, I'd like to talk about…`;
$('#prompt').addEventListener('submit', (e) => {
  e.preventDefault();
  const body = $('#q').value.trim();
  location.href = `mailto:${C.me.email}?subject=${encodeURIComponent('Hello from your portfolio')}&body=${encodeURIComponent(body)}`;
});

function setProject(i) {
  const p = C.projects[i];
  $('#projCount').textContent = `forward pass ${i + 1} of ${C.projects.length}`;
  $('#projTitle').textContent = p.title;
  $('#projMeta').textContent = `${p.year} · ${p.kind}`;
  $('#projText').textContent = p.text;
  $('#projMetric').textContent = p.metric;
  $('#projStack').textContent = p.stack.join(' · ');
  const a = $('#projLink');
  a.hidden = !p.url;
  if (p.url) a.href = p.url;
}
setProject(0);

const sections = $$('.ch');
$('#s2').dataset.vh = 150 + groups.length * 45;
$('#s3').dataset.vh = 130 + C.projects.length * 90;
$('#s4').dataset.vh = 150 + C.training.checkpoints.length * 60;
sections.forEach((s) => (s.style.height = `${s.dataset.vh}vh`));

const STAGES = ['Noise', 'Data', 'Features', 'Model', 'Training', 'Twin', 'Inference'];
$('#stages').innerHTML = STAGES.map((s, i) => `<button data-goto="${i}">${s}</button>`).join('');

// ── Renderer ──
const renderer = new THREE.WebGLRenderer({ canvas: $('#gl'), antialias: false, powerPreference: 'high-performance' });
const DPR = Math.min(devicePixelRatio, small ? 1.5 : 1.75);
renderer.setPixelRatio(DPR);
renderer.setSize(innerWidth, innerHeight, false);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene();
const VOID = new THREE.Color('#07080b'), LAB = new THREE.Color('#e9e7e1');
scene.background = VOID.clone();
const camera = new THREE.PerspectiveCamera(38, innerWidth / innerHeight, 0.1, 100);
let parts, post;
const sound = new Sound();

// ── Camera per stage ──
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const SHOTS = [
  { pos: V(0, 0, 16), tgt: V(0, 0, 0) },
  { pos: V(3, 1.4, 12.5), tgt: V(0, 0, 0) },
  { pos: V(6, 3, 9), tgt: V(0, 0, 0) },
  { pos: V(1.4, 1.6, 11), tgt: V(0, 0, 0) },
  { pos: V(0.4, 3.4, 9.6), tgt: V(0, -0.9, -0.4) },
  { pos: V(0, -0.3, 5.9), tgt: V(0, -0.55, 0) },
  { pos: V(-1.2, -0.2, 6.3), tgt: V(0, -0.5, 0) },
];

// ── Labels floating in the scene ──
const labelsEl = $('#labels');
let clusterLabels = [], cpLabels = [];
function buildLabels() {
  labelsEl.innerHTML =
    groups.map((g) => `<div class="lbl"><b>${esc(g.name)}</b><span>${g.items.map(esc).join(' · ')}</span></div>`).join('') +
    C.training.checkpoints.map((c) => `<div class="lbl cp"><b>${esc(c.year)}</b><i>${esc(c.title)}</i></div>`).join('');
  const all = [...labelsEl.children];
  clusterLabels = all.slice(0, groups.length);
  cpLabels = all.slice(groups.length);
}
const tmp = new THREE.Vector3();
function place(el, world, alpha, dx = 16, dy = -8) {
  tmp.copy(world).project(camera);
  const vis = tmp.z < 1 ? alpha : 0;
  el.style.opacity = vis.toFixed(3);
  if (vis <= 0.001) return;
  const x = (tmp.x * 0.5 + 0.5) * innerWidth, y = (-tmp.y * 0.5 + 0.5) * innerHeight;
  el.style.transform = `translate(${(x + dx).toFixed(1)}px, ${(y + dy).toFixed(1)}px)`;
}

// ── Scroll ──
const lenis = new Lenis({ duration: reduced ? 0.01 : 1.3, smoothWheel: !reduced });
lenis.stop();
function goto(i) {
  if (!started) return;
  if (!trained) finishHold();
  lenis.scrollTo(sections[i], { offset: 2, duration: reduced ? 0 : 2.4 });
}
$$('[data-goto]').forEach((b) => b.addEventListener('click', (e) => { e.preventDefault(); goto(+b.dataset.goto); }));
$('#soundBtn').addEventListener('click', () => { if (!sound.ctx) sound.start(); else sound.setOn(!sound.on); soundLabel(); });
function soundLabel() { const b = $('#soundBtn'); b.textContent = sound.on ? 'Sound on' : 'Sound off'; b.setAttribute('aria-pressed', String(sound.on)); }

// ── Hold to start training ──
let started = false, trained = false, holding = false, hold = 0;
const holdBtn = $('#hold');
const down = (e) => { if (!started || trained) return; e?.preventDefault?.(); holding = true; holdBtn.classList.add('pressing'); };
const up = () => { holding = false; holdBtn.classList.remove('pressing'); };
holdBtn.addEventListener('pointerdown', down);
addEventListener('pointerup', up);
holdBtn.addEventListener('pointerleave', up);
addEventListener('keydown', (e) => { if ((e.code === 'Space' || e.code === 'Enter') && !e.repeat && !e.target.closest?.('textarea, a, button:not(#hold)')) down(e); });
addEventListener('keyup', (e) => { if (e.code === 'Space' || e.code === 'Enter') up(); });
function finishHold() {
  if (trained) return;
  trained = true; holding = false;
  sound.tick();
  holdBtn.classList.add('done'); $('#holdLabel').classList.add('done');
  $('#scrollCue').classList.add('on');
  document.body.classList.remove('locked');
  $('#bar').classList.add('on'); $('#log').classList.add('on');
  lenis.start();
}

// ── Pointer ──
const pointer = { nx: 0, ny: 0, on: 0, has: false };
addEventListener('pointermove', (e) => { pointer.nx = (e.clientX / innerWidth) * 2 - 1; pointer.ny = -(e.clientY / innerHeight) * 2 + 1; pointer.has = true; });
document.addEventListener('pointerleave', () => (pointer.has = false));
const ray = new THREE.Raycaster(), plane = new THREE.Plane(), mouseW = new THREE.Vector3();

// ── Frame ──
const clock = new THREE.Clock();
const cam = { pos: SHOTS[0].pos.clone(), tgt: SHOTS[0].tgt.clone() };
let stageSmooth = 0, lastStage = -1, projIdx = 0, fade = 0, tone = 'dark';
const twinRot = { y: 0, x: 0 };

function frame(time) {
  const dt = Math.min(clock.getDelta(), 1 / 20);
  const t = clock.elapsedTime;
  lenis.raf(time);
  const U = parts.uniforms;

  if (!trained) {
    hold = clamp(hold + (holding ? dt / 1.4 : -dt / 0.5));
    $('#holdRing').style.strokeDashoffset = String(182.2 * (1 - hold));
    if (hold >= 1) finishHold();
  }
  U.uHold.value += ((trained ? 0.6 : hold) - U.uHold.value) * Math.min(1, dt * 4);

  // where we are in the story
  let i = 0, p = 0;
  sections.forEach((s, k) => { const r = s.getBoundingClientRect(); if (r.top <= 1) { i = k; p = clamp(-r.top / Math.max(1, r.height - innerHeight)); } });
  const stage = i + (i < 6 ? ease(smooth(0.72, 1, p)) : 0);
  stageSmooth += (stage - stageSmooth) * Math.min(1, dt * 5);
  U.uStage.value = stageSmooth;
  U.uTime.value = t;

  // the void, the lab, the void again
  const light = smooth(0.4, 1, stageSmooth) * (1 - smooth(4.35, 4.95, stageSmooth));
  U.uDark.value = 1 - light;
  scene.background.copy(VOID).lerp(LAB, light);
  const nt = light > 0.5 ? 'light' : 'dark';
  if (nt !== tone) { tone = nt; document.body.dataset.tone = nt; }
  post.bloom.strength = (1 - light) * 0.75;

  // camera
  const a = Math.min(5, Math.floor(stageSmooth)), f = ease(stageSmooth - a);
  const A = SHOTS[a], B = SHOTS[Math.min(6, a + 1)];
  const goal = A.pos.clone().lerp(B.pos, f), gt = A.tgt.clone().lerp(B.tgt, f);
  goal.applyAxisAngle(V(0, 1, 0), Math.sin(t * 0.08) * 0.12 + (pointer.has ? pointer.nx * 0.05 : 0));
  goal.y += pointer.has ? pointer.ny * 0.25 : 0;
  // narrow screens: step back so the whole subject fits the width
  if (camera.aspect < 1) goal.sub(gt).multiplyScalar(Math.min(2.3, 0.95 / camera.aspect)).add(gt);
  const k = 1 - Math.exp(-dt * 4);
  cam.pos.lerp(goal, k); cam.tgt.lerp(gt, k);
  camera.position.copy(cam.pos); camera.lookAt(cam.tgt);
  camera.updateMatrixWorld();

  // cursor in the world
  ray.setFromCamera(new THREE.Vector2(pointer.nx, pointer.ny), camera);
  plane.setFromNormalAndCoplanarPoint(camera.getWorldDirection(tmp).negate(), cam.tgt);
  if (ray.ray.intersectPlane(plane, mouseW)) U.uMouse.value.lerp(mouseW, Math.min(1, dt * 10));
  U.uMouseOn.value += ((pointer.has && trained ? 1 : 0) - U.uMouseOn.value) * Math.min(1, dt * 3);

  // the twin turns toward you
  const tw = smooth(4.5, 5.2, stageSmooth);
  twinRot.y += ((pointer.has ? pointer.nx * 0.5 : 0) + (stageSmooth > 5.5 ? 0.35 : 0) - twinRot.y) * Math.min(1, dt * 2.5);
  twinRot.x += ((pointer.has ? -pointer.ny * 0.15 : 0) - twinRot.x) * Math.min(1, dt * 2.5);
  const breathe = 1 + Math.sin(t * 1.1) * 0.006;
  U.uTwinMatrix.value.compose(V(0, 0, 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(twinRot.x * tw, twinRot.y * tw, 0)), V(breathe, breathe, breathe));

  // chapter-specific state
  const within = (n) => Math.min(n - 1, Math.floor(clamp(p / 0.7) * n));
  const pj = i === 3 ? within(C.projects.length) : i < 3 ? 0 : C.projects.length - 1;
  if (pj !== projIdx) { projIdx = pj; setProject(pj); sound.tick(); }
  U.uProject.value = projIdx;
  const ac = i === 2 ? within(groups.length) : -5;
  U.uActiveCluster.value = ac;
  $$('#groups > div').forEach((d, k2) => d.classList.toggle('on', k2 === ac));
  const cp = i === 4 ? within(C.training.checkpoints.length) : -1;
  $$('#stops li').forEach((li, k2) => li.classList.toggle('on', k2 <= cp));

  // labels
  const w2 = 1 - clamp(Math.abs(stageSmooth - 2) * 2.2);
  clusterLabels.forEach((el, k2) => place(el, parts.clusters[k2], w2 * (ac < 0 || ac === k2 ? 1 : 0.45), 14, -30));
  const w4 = 1 - clamp(Math.abs(stageSmooth - 4) * 2.2);
  cpLabels.forEach((el, k2) => place(el, parts.checkpoints[k2], w4 * (k2 <= cp ? 1 : 0.25), 10, -54));

  // panels
  sections.forEach((s, k2) => {
    const panel = s.firstElementChild;
    const r = s.getBoundingClientRect();
    const q = clamp(-r.top / Math.max(1, r.height - innerHeight));
    let o = 0;
    if (r.top <= innerHeight && r.bottom >= 0) {
      const fin = k2 === 0 ? 1 : smooth(0.02, 0.14, q);
      const fout = k2 === sections.length - 1 ? 1 : 1 - smooth(0.6, 0.72, q);
      o = Math.min(fin, fout);
    }
    panel.style.opacity = o.toFixed(3);
    panel.style.transform = `translateY(${((1 - o) * 16).toFixed(1)}px)`;
    panel.classList.toggle('live', o > 0.5);
  });

  // stage nav + training log
  if (i !== lastStage) {
    lastStage = i;
    $$('#stages button').forEach((b, k2) => { b.classList.toggle('on', k2 === i); b.classList.toggle('done', k2 < i); });
    $('#stageName').textContent = STAGES[i].toLowerCase();
    if (trained) sound.tick();
  }
  const gp = clamp(stageSmooth / 5);
  $('#epoch').textContent = String(Math.floor(gp * 1200)).padStart(4, '0');
  $('#loss').textContent = (2.3026 * Math.exp(-4.2 * gp) + 0.012 + Math.abs(Math.sin(t * 3.1)) * 0.004 * (1 - gp)).toFixed(4);
  sound.setProgress(gp);

  fade = Math.min(1, fade + dt / 2);
  post.film.uniforms.uTime.value = t;
  post.film.uniforms.uFade.value = ease(fade);
  post.composer.render(dt);
  requestAnimationFrame(frame);
}

function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  if (w > 860) camera.setViewOffset(w, h, -w * 0.17, 0, w, h);
  else camera.setViewOffset(w, h, 0, h * 0.2, w, h);
  camera.updateProjectionMatrix();
  if (parts) parts.uniforms.uPixel.value = DPR * (w > 860 ? 3.6 : 2.6 * (camera.aspect < 1 ? Math.min(2.3, 0.95 / camera.aspect) : 1));
  post?.setSize(w, h);
}
addEventListener('resize', resize);

async function boot() {
  const pct = $('#loadPct');
  pct.textContent = '12';
  await Promise.race([Promise.all(['300 40px Geist', '400 20px "Geist Mono"', 'italic 400 30px "Instrument Serif"'].map((f) => document.fonts.load(f))), new Promise((r) => setTimeout(r, 3000))]).catch(() => {});
  pct.textContent = '40';
  await new Promise((r) => setTimeout(r, 30));
  parts = new Particles(C, small ? 22000 : 45000);
  scene.add(parts.points);
  pct.textContent = '85';
  post = createPost(renderer, scene, camera);
  buildLabels();
  resize();
  renderer.compile(scene, camera);
  pct.textContent = '100';
  requestAnimationFrame(frame);
  setTimeout(() => { $('#loader').remove(); $('#gate').hidden = false; }, 300);
}

function enter(withSound) {
  if (withSound) sound.start();
  soundLabel();
  const g = $('#gate');
  g.style.transition = 'opacity 1.2s';
  g.style.opacity = '0';
  setTimeout(() => g.remove(), 1200);
  started = true;
  holdBtn.focus({ preventScroll: true });
}
$('#enterSound').addEventListener('click', () => enter(true));
$('#enterQuiet').addEventListener('click', () => enter(false));

boot();
