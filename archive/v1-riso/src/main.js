import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { me, about, skills, projects, journey } from './content.js';
import { Stage } from './gl/stage.js';
import { Hero } from './gl/hero.js';
import { About } from './gl/about.js';
import { Skills } from './gl/skills.js';
import { Work } from './gl/work.js';
import { Journey } from './gl/journey.js';
import { Contact } from './gl/contact.js';

gsap.registerPlugin(ScrollTrigger);
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

document.body.classList.add('is-loading');

// ─── Fill DOM from content.js ───
$('#navName').textContent = me.fullName;
$('#heroRole').textContent = me.role;
$('#heroIntro').textContent = me.intro;
$('#heroLoc').textContent = `Based in ${me.location}`;
$('#aboutHead').textContent = about.heading;
$('#aboutBody').innerHTML = about.body.map((p) => `<p class="reveal">${esc(p)}</p>`).join('');
$('#skillsHead').textContent = skills.heading;
$('#skillsList').innerHTML = skills.rings.map((r) => `<li><b>${esc(r.name)}</b><span>${r.items.map(esc).join(', ')}</span></li>`).join('');
$('#journeyHead').textContent = journey.heading;
$('#pins').innerHTML = journey.stops.map((s) => `<div class="pin"><b>${esc(s.year)}</b><h4>${esc(s.title)}</h4><span>${esc(s.place)}</span><p>${esc(s.text)}</p></div>`).join('');
$('#mail').textContent = me.email;
$('#mail').href = `mailto:${me.email}`;
$('#socials').innerHTML = me.socials.map((s) => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener" data-magnet>${esc(s.label)}</a></li>`).join('');
$('#year').textContent = `© ${new Date().getFullYear()}`;
$('#workTotal').textContent = projects.length;
$('#workDots').innerHTML = projects.map(() => '<i></i>').join('');
const words = ['Interfaces', 'with weight', 'Motion', 'Worlds in the browser', 'with care', 'Type', 'Pixels you can touch', 'and craft', 'Shaders'];
$('#marquee').innerHTML = [...words, ...words].map((w) => `<span>${esc(w)}</span>`).join('');

// ─── Work card content swap ───
function setWork(i, animate = true) {
  const p = projects[i];
  const fill = () => {
    $('#workKind').textContent = p.kind;
    $('#workYear').textContent = p.year;
    $('#workTitle').textContent = p.title;
    $('#workText').textContent = p.text;
    $('#workTags').innerHTML = p.tags.map((t) => `<li>${esc(t)}</li>`).join('');
    $('#workLink').href = p.url;
    $('#workIdx').textContent = i + 1;
    $$('#workDots i').forEach((d, k) => d.classList.toggle('on', k === i));
  };
  if (!animate || reduced) return fill();
  const card = $('#workCard');
  gsap.killTweensOf(card);
  gsap.timeline()
    .to(card, { yPercent: 12, rotate: -3, opacity: 0, duration: 0.22, ease: 'power2.in' })
    .add(fill)
    .fromTo(card, { yPercent: -10, rotate: 3, opacity: 0 }, { yPercent: 0, rotate: 0, opacity: 1, duration: 0.5, ease: 'back.out(1.8)' });
}
setWork(0, false);

// ─── Word-by-word split for headings ───
function splitWords(el) {
  el.innerHTML = el.textContent.split(' ').map((w) => `<span class="line" style="display:inline-block"><span>${esc(w)}</span></span>`).join(' ');
}
$$('.reveal-lines').forEach(splitWords);

// ─── Smooth scroll ───
const lenis = new Lenis({ duration: 1.15, smoothWheel: !reduced });
lenis.stop();
lenis.on('scroll', ScrollTrigger.update);
$$('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
  const id = a.getAttribute('href');
  if (id.length < 2) return;
  e.preventDefault();
  lenis.scrollTo(id, { duration: 1.8 });
}));

// ─── WebGL ───
const stage = new Stage($('#gl'));
let hero;

async function boot() {
  const count = $('#count');
  const prog = { v: 0 };
  const counter = gsap.to(prog, { v: 80, duration: 1.6, ease: 'power1.out', onUpdate: () => (count.textContent = Math.round(prog.v)) });

  try { await Promise.race([document.fonts.load('900 300px Archivo'), new Promise((r) => setTimeout(r, 2500))]); } catch { /* fallback font is fine */ }
  await document.fonts.ready;

  hero = stage.add($('[data-scene="hero"]'), new Hero(me.name));
  stage.add($('[data-scene="about"]'), new About(about.cards));
  stage.add($('[data-scene="skills"]'), new Skills(skills.rings));
  const work = stage.add($('[data-scene="work"]'), new Work(projects), { track: $('#work') });
  work.onChange = (i) => setWork(i);
  const jr = stage.add($('[data-scene="journey"]'), new Journey(journey.stops, $$('#pins .pin')), { track: $('#journey') });
  jr.fill = $('#journeyFill');
  stage.add($('[data-scene="contact"]'), new Contact(() => {
    gsap.fromTo('#mail', { scale: 1 }, { scale: 1.08, yoyo: true, repeat: 1, duration: 0.18 });
    setTimeout(() => (location.href = `mailto:${me.email}`), 700);
  }));

  gsap.ticker.add((time) => { lenis.raf(time * 1000); stage.frame(); cursorFrame(); });
  gsap.ticker.lagSmoothing(0);

  counter.kill();
  gsap.to(prog, { v: 100, duration: 0.4, onUpdate: () => (count.textContent = Math.round(prog.v)), onComplete: reveal });
}

function reveal() {
  const tl = gsap.timeline();
  tl.to('.loader-count', { yPercent: 110, duration: 0.5, ease: 'power3.in' })
    .to('.loader-bars i', { scaleY: 0, duration: 0.9, ease: 'expo.inOut', stagger: 0.09 }, '<0.2')
    .add(() => { hero.start(); }, '<0.25')
    .from('#heroRole, #heroIntro, .hero-foot', { y: 40, opacity: 0, duration: 1, ease: 'expo.out', stagger: 0.1 }, '-=0.3')
    .from('.nav', { y: -30, opacity: 0, duration: 0.8, ease: 'expo.out' }, '<')
    .add(() => { $('#loader').remove(); document.body.classList.remove('is-loading'); lenis.start(); });
  setupScrollFx();
}

function setupScrollFx() {
  $$('.reveal-lines').forEach((el) => {
    gsap.from(el.querySelectorAll('.line > span'), {
      yPercent: 110, rotate: 6, duration: 1, ease: 'expo.out', stagger: 0.05,
      scrollTrigger: { trigger: el, start: 'top 85%' },
    });
  });
  $$('#aboutBody .reveal').forEach((el) => gsap.from(el, { y: 30, opacity: 0, duration: 1, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 90%' } }));
  gsap.from('.skills-list li', { x: -30, opacity: 0, stagger: 0.08, duration: 0.8, ease: 'expo.out', scrollTrigger: { trigger: '.skills-list', start: 'top 85%' } });
  gsap.from('.contact-title', { y: 80, opacity: 0, duration: 1.2, ease: 'expo.out', scrollTrigger: { trigger: '.contact', start: 'top 70%' } });

  // Marquee driven by time plus scroll velocity
  const track = $('#marquee');
  let x = 0, dir = 1;
  gsap.ticker.add((_, dt) => {
    const v = lenis.velocity || 0;
    if (Math.abs(v) > 0.5) dir = Math.sign(v);
    x -= (0.04 + Math.min(Math.abs(v) * 0.02, 0.6)) * dir * dt;
    const half = track.scrollWidth / 2;
    if (x < -half) x += half; if (x > 0) x -= half;
    track.style.transform = `translate3d(${x}px,0,0)`;
  });
}

// ─── Cursor + magnetic links ───
const cursor = $('#cursor');
const cur = { x: innerWidth / 2, y: innerHeight / 2, tx: innerWidth / 2, ty: innerHeight / 2 };
let overLink = false;
addEventListener('pointermove', (e) => { cur.tx = e.clientX; cur.ty = e.clientY; });
addEventListener('pointerdown', () => cursor.classList.add('press'));
addEventListener('pointerup', () => cursor.classList.remove('press'));
document.addEventListener('pointerover', (e) => { overLink = !!e.target.closest('a, button'); });
function cursorFrame() {
  cur.x += (cur.tx - cur.x) * 0.22; cur.y += (cur.ty - cur.y) * 0.22;
  cursor.style.transform = `translate3d(${cur.x}px, ${cur.y}px, 0)`;
  cursor.classList.toggle('big', overLink || stage.hover);
  document.documentElement.style.cursor = stage.hover ? 'pointer' : '';
}

if (!reduced && matchMedia('(hover: hover)').matches) {
  $$('[data-magnet]').forEach((el) => {
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      gsap.to(el, { x: (e.clientX - r.left - r.width / 2) * 0.3, y: (e.clientY - r.top - r.height / 2) * 0.4, duration: 0.4, ease: 'power3.out' });
    });
    el.addEventListener('pointerleave', () => gsap.to(el, { x: 0, y: 0, duration: 0.7, ease: 'elastic.out(1, 0.4)' }));
  });
}

boot();
