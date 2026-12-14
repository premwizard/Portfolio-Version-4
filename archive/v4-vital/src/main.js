import * as THREE from 'three';
import Lenis from 'lenis';
import * as C from './content.js';
import { World } from './world/vital.js';
import { createPost } from './world/post.js';
import { Sound } from './sound.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const smooth = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const pad2 = (n) => String(n).padStart(2, '0');

// ── Fill the page from content.js ──
function fill() {
  $$('[data-me]').forEach((el) => (el.textContent = C.me[el.dataset.me]));
  $('.copy').textContent = `© ${new Date().getFullYear()} ${C.me.name}`;
  $('.hero-line').innerHTML = `<span>${esc(C.hero.line1)}</span><span class="l2">${esc(C.hero.line2)}</span>`;

  $('.lv-title').innerHTML = C.levels.heading.map((l) => `<span>${esc(l)}</span>`).join('');
  $('.lv-sub').textContent = C.levels.sub;
  $('.lv-rail').innerHTML = C.levels.items.map(() => '<b><i></i></b>').join('');
  $('.lv-items').innerHTML = C.levels.items.map((it, i) => `
    <div class="lv-item">
      <div class="lv-meta"><span>Level ${pad2(i + 1)}</span><span>${esc(it.years)}</span></div>
      <div class="lv-name">${esc(it.name)}</div>
      <p class="lv-line">${esc(it.line)}</p>
      <p class="lv-detail">${esc(it.detail)}</p>
    </div>`).join('');

  // *bold* runs become bold word spans
  const words = [];
  C.statement.split(/(\*[^*]+\*)/).filter(Boolean).forEach((part) => {
    const b = part.startsWith('*');
    part.replace(/\*/g, '').split(/\s+/).filter(Boolean).forEach((w) => words.push(`<span class="w${b ? ' b' : ''}">${esc(w)}</span>`));
  });
  $('.st-text').innerHTML = words.join(' ');

  $('.tk-title').textContent = C.skills.heading;
  $('.tk-sub').textContent = C.skills.sub;
  $('.tk-tabs').innerHTML = C.skills.groups.map((g, i) => `<button role="tab" data-i="${i}">${esc(g.name)}</button>`).join('');
  $('.tk-panes').innerHTML = C.skills.groups.map((g) => `<div class="tk-pane">${g.items.map((s) => `<span>${esc(s)}</span>`).join('')}</div>`).join('');

  $('.wk-count').textContent = `${pad2(C.projects.length)} projects`;
  $('.wk-track').innerHTML = C.projects.map((p, i) => `
    <article class="wk-card glass">
      <div class="wk-img">${p.image ? `<img src="${esc(p.image)}" alt="${esc(p.title)}" loading="lazy">` : `Project ${pad2(i + 1)}`}</div>
      <div class="wk-meta"><span>${esc(p.kind)}</span><span>${esc(p.year)}</span></div>
      <h3 class="wk-title">${esc(p.title)}</h3>
      <p class="wk-text">${esc(p.text)}</p>
      <div class="wk-foot"><span class="wk-metric">${esc(p.metric)}</span>${p.url ? `<a href="${esc(p.url)}" target="_blank" rel="noopener">View →</a>` : ''}</div>
    </article>`).join('');

  $('.ct-title').textContent = C.contact.heading;
  $('.ct-sub').textContent = C.contact.sub;
  const mail = $('.ct-mail');
  mail.innerHTML = `${esc(C.me.email)} <i>→</i>`;
  mail.href = `mailto:${C.me.email}`;
  $('.ct-social').innerHTML = C.me.socials.map((s) => `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.label)}</a>`).join('');
}
fill();

// ── Renderer ──
const renderer = new THREE.WebGLRenderer({ canvas: $('#gl'), antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
renderer.toneMapping = THREE.NeutralToneMapping;
const world = new World(renderer, C);
const camera = new THREE.PerspectiveCamera(34, innerWidth / innerHeight, 0.1, 400);
const post = createPost(renderer, world.scene, camera, { bloom: [0.55, 0.5, 0.9], vignette: 0.22, grain: 0.02 });

// ── Scroll story: one keyframe per section ──
// cam/tgt: camera position and look-at. shift: slide the subject sideways on desktop to make room for text.
const KF = [
  { cam: [0, 1.25, 6.4], tgt: [0, 1.08, 0], shift: 0, pose: 0.25, dissolve: 0, ring: 0, digits: 0.25, word: 1 },           // hero
  { cam: [1.2, 2.5, 8.6], tgt: [0, 0.95, -1], shift: 0.17, pose: 0.15, dissolve: 0.25, ring: 0, digits: 1, word: 0 },       // levels
  { cam: [0, 1.0, 5.6], tgt: [0, 1.0, 0], shift: 0, pose: 1, dissolve: 0.4, ring: 1, digits: 0.35, word: 0 },              // statement
  { cam: [-2.8, 1.5, 5.4], tgt: [0, 1.0, 0], shift: -0.2, pose: 0.45, dissolve: 0.12, ring: 0.35, digits: 0.2, word: 0 },   // toolkit
  { cam: [0, 3.4, 11.5], tgt: [0, 0.9, -2], shift: 0, pose: 0.3, dissolve: 0.25, ring: 0, digits: 0.9, word: 0 },          // work
  { cam: [0, 1.0, 7.4], tgt: [0, 0.45, 0], shift: 0, pose: 0, dissolve: 0, ring: 0, digits: 0.2, word: 1 },                // contact
];
const KEYS = ['shift', 'pose', 'dissolve', 'ring', 'digits', 'word'];
const sections = $$('.sec');
let secMetrics = [];
const measure = () => (secMetrics = sections.map((el) => ({ el, top: el.offsetTop, h: el.offsetHeight, sticky: $('.sticky', el) })));

const goal = { cam: new THREE.Vector3(), tgt: new THREE.Vector3(), shift: 0, pose: 0, dissolve: 0, ring: 0, digits: 0, word: 0 };
const cur = { cam: new THREE.Vector3(...KF[0].cam), tgt: new THREE.Vector3(...KF[0].tgt), shift: 0, pose: 0.25, dissolve: 1, ring: 0, digits: 0, word: 0 };
const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3();
function blend(a, b, e) {
  goal.cam.lerpVectors(tmpA.set(...a.cam), tmpB.set(...b.cam), e);
  goal.tgt.lerpVectors(tmpA.set(...a.tgt), tmpB.set(...b.tgt), e);
  KEYS.forEach((k) => (goal[k] = a[k] + (b[k] - a[k]) * e));
}

let levelIdx = -1, tabIdx = -1, extraDissolve = 0;
function onScroll(y) {
  const vh = innerHeight;
  let story = 0;
  extraDissolve = 0;
  secMetrics.forEach((m, i) => {
    const p = (y - m.top) / m.h;                    // over the whole section: drives the camera
    const q = clamp01((y - m.top) / (m.h - vh));    // while the panel is pinned: drives the content
    if (p >= 0 && p < 1) story = i + p;
    const near = y > m.top - vh && y < m.top + m.h;
    m.sticky.style.visibility = near ? 'visible' : 'hidden';
    if (!near) return;
    const fin = i === 0 ? 1 : smooth(0, 0.1, q);
    const fout = i === secMetrics.length - 1 ? 1 : 1 - smooth(0.86, 0.99, q);
    [...m.sticky.children].forEach((c) => { c.style.opacity = fin * fout; c.style.translate = `0 ${(1 - fin) * 40 - (1 - fout) * 40}px`; });
    sectionContent(m.el.id, q);
  });
  const i = Math.min(KF.length - 1, Math.floor(story)), p = story - i;
  blend(KF[i], KF[Math.min(KF.length - 1, i + 1)], smooth(0.62, 1, p));
  goal.dissolve += extraDissolve;
  document.body.classList.toggle('scrolled', y > 40);
  $$('.nav a').forEach((a) => a.classList.toggle('on', a.getAttribute('href') === `#${sections[i].id}`));
  sound.setProgress(story / KF.length);
}

function sectionContent(id, q) {
  if (id === 'levels') {
    // the figure turns to light as the levels advance
    const n = C.levels.items.length, f = smooth(0.08, 0.9, q) * n;
    const k = Math.min(n - 1, Math.floor(f * 0.9999));
    $$('.lv-rail i').forEach((el, j) => (el.style.transform = `scaleX(${clamp01(f - j)})`));
    if (k !== levelIdx) { levelIdx = k; $$('.lv-item').forEach((el, j) => el.classList.toggle('on', j === k)); sound.tick(); }
    if (q > 0 && q < 1) extraDissolve = 0.3 * smooth(0.1, 0.9, q);
  } else if (id === 'statement') {
    const ws = $$('.st-text .w');
    const f = smooth(0.08, 0.82, q) * ws.length;
    ws.forEach((w, j) => w.style.setProperty('--k', clamp01(f - j).toFixed(3)));
  } else if (id === 'toolkit') {
    const n = C.skills.groups.length;
    const k = Math.min(n - 1, Math.floor(smooth(0.06, 0.9, q) * n * 0.9999));
    if (k !== tabIdx) setTab(k);
  } else if (id === 'work') {
    const track = $('.wk-track');
    const travel = Math.max(0, track.scrollWidth - innerWidth);
    track.style.transform = `translate(${-travel * smooth(0.08, 0.92, q)}px, ${mobile ? -30 : -38}%)`;
  }
}

function setTab(k) {
  tabIdx = k;
  $$('.tk-tabs button').forEach((b, j) => { b.classList.toggle('on', j === k); b.setAttribute('aria-selected', j === k); });
  $$('.tk-pane').forEach((el, j) => el.classList.toggle('on', j === k));
  if (k >= 0) sound.tick();
}

// ── Smooth scroll ──
const lenis = new Lenis({ lerp: 0.085, wheelMultiplier: 0.9 });
lenis.stop();
lenis.on('scroll', ({ scroll }) => onScroll(scroll));
$$('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
  const m = secMetrics.find((s) => `#${s.el.id}` === a.getAttribute('href'));
  if (!m) return;
  e.preventDefault();
  lenis.scrollTo(m.el.id === 'hero' ? 0 : m.top + (m.h - innerHeight) * 0.35, { duration: 2.2 });
}));
$('.tk-tabs').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  const m = secMetrics.find((s) => s.el.id === 'toolkit');
  const n = C.skills.groups.length, k = +b.dataset.i;
  lenis.scrollTo(m.top + (m.h - innerHeight) * (0.06 + (0.84 * (k + 0.5)) / n), { duration: 1.2 });
});

// ── Sound ──
const sound = new Sound();
const sndBtn = $('#snd');
sndBtn.addEventListener('click', () => {
  if (!sound.ctx) sound.start(); else sound.setOn(!sound.on);
  sndBtn.classList.toggle('on', sound.on);
});

// ── Resize ──
let mobile = false;
function resize() {
  const w = innerWidth, h = innerHeight;
  mobile = w < 760;
  renderer.setSize(w, h, false);
  post.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  world.setPixel(renderer.domElement.height / 1000);
  measure();
  onScroll(lenis.scroll);
}
addEventListener('resize', resize);

// ── Loader and entry ──
const loader = $('#loader'), ldN = $('#ld-n'), ldBar = $('#ld-bar');
let shown = 0, loaded = 0, ready = false, introT = -1;
function loaderTick() {
  shown = Math.min(loaded * 100, shown + (loaded * 100 - shown) * 0.08 + 0.4);
  ldN.textContent = Math.floor(shown);
  ldBar.style.width = `${shown}%`;
  if (loaded >= 1 && shown >= 99.5) { ready = true; ldN.textContent = '100'; loader.classList.add('ready'); }
}
world.loadFigure('/models/xbot.glb', (p) => (loaded = Math.max(loaded, p * 0.98)))
  .then(() => document.fonts.ready)
  .then(() => { world.buildWordmark(); loaded = 1; })   // redraw the wordmark in the loaded font
  .catch((e) => { console.error(e); loaded = 1; });

$$('[data-enter]').forEach((b) => b.addEventListener('click', () => {
  if (b.dataset.enter === 'sound') { sound.start(); sndBtn.classList.add('on'); }
  loader.classList.add('out');
  document.body.classList.remove('is-loading');
  introT = 0;
  measure();
  lenis.start();
}));

// ── Frame loop ──
const clock = new THREE.Clock();
function frame() {
  const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;
  lenis.raf(t * 1000);
  if (!ready) loaderTick();
  if (introT >= 0) introT = Math.min(1, introT + dt / 3.2);
  const intro = introT < 0 ? 0 : smooth(0, 1, introT);

  const k = 1 - Math.exp(-dt * 3.2);
  cur.cam.lerp(goal.cam, k);
  cur.tgt.lerp(goal.tgt, k);
  for (const key of KEYS) cur[key] += (goal[key] - cur[key]) * k;

  // the figure materialises from light on entry
  const dissolve = Math.max(cur.dissolve, 1 - intro * 1.05);

  // mobile: no sideways shift; pull the camera back so the figure fits a tall screen
  const pull = mobile ? 1 + Math.min(0.6, Math.max(0, (0.75 - camera.aspect) * 0.9)) : 1;
  camera.position.copy(cur.tgt).addScaledVector(tmpA.subVectors(cur.cam, cur.tgt), pull);
  camera.lookAt(cur.tgt);
  const w = innerWidth, h = innerHeight;
  camera.setViewOffset(w, h, mobile ? 0 : -w * cur.shift, mobile ? -h * 0.04 : 0, w, h);

  world.update(t, dt, { pose: cur.pose, dissolve, ring: cur.ring * intro, digits: cur.digits * intro, word: cur.word * intro, float: 1 });
  post.film.uniforms.uTime.value = t;
  post.film.uniforms.uFade.value = Math.min(1, post.film.uniforms.uFade.value + dt * 0.8);
  post.composer.render();
  requestAnimationFrame(frame);
}
resize();
requestAnimationFrame(frame);
