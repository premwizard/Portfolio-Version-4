// Builds the reading sections from content.js; scroll.js animates them.
import { me, about, journey, skills, certificates, projects, testimonials, contact } from './content.js';
import { initScroll } from './scroll.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const $ = (id) => document.getElementById(id);
const pad = (i) => String(i + 1).padStart(2, '0');
const src = (p) => esc(encodeURI(p));
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
const kick = (i, label) => `<div class="kick"><b>${ROMAN[i]}</b><span>${esc(label)}</span><i></i></div>`;
// a heading whose words rise out of a mask, one after another
const rise = (text, cls = 'h2') => `<h2 class="${cls} rise">${String(text).split(/\s+/).map((w) => `<span class="w"><span>${esc(w)}</span></span>`).join(' ')}</h2>`;
// huge outlined word that drifts behind a section
const ghost = (word) => `<div class="ghost" aria-hidden="true">${esc(word)}</div>`;

const SECTIONS = [['about', 'About'], ['journey', 'Journey'], ['skills', 'Skills'], ['certificates', 'Certificates'], ['projects', 'Projects'], ['testimonials', 'Testimonials'], ['contact', 'Contact']];

// ── navigation, and a thin line along the top that fills as you read ──
$('nav').innerHTML = `<a class="mark" href="#hero">${esc(me.name.toUpperCase())}</a>
  <nav>${SECTIONS.map(([id, label]) => `<a href="#${id}" data-id="${id}">${label}</a>`).join('')}</nav>
  <div class="progress"><i></i></div>`;

// ── I. About: the statement lights up word by word, then the story ──
const words = [];
about.statement.split(/(\*[^*]+\*)/).filter(Boolean).forEach((part) => {
  const bold = part.startsWith('*');
  for (const w of part.replace(/\*/g, '').split(/\s+/).filter(Boolean)) words.push(`<span class="${bold ? 'b' : ''}">${esc(w)}</span>`);
});
$('about').innerHTML = `<div class="pinbox">
  ${ghost('About')}
  ${kick(0, 'About me')}
  <p class="say">${words.join(' ')}</p>
  <div class="roles">${me.roles.map((r) => `<span>${esc(r)}</span>`).join('')}</div>
</div>
<div class="bio">
  <div class="story">
    ${about.paragraphs.map((p) => `<p>${esc(p)}</p>`).join('')}
    <div class="facts">${about.facts.map((f, i) => `<div><small>${pad(i)}. ${esc(f.label)}</small>${esc(f.text)}</div>`).join('')}</div>
  </div>
</div>`;

// ── II. Journey: experience, then education, on a track that slides sideways ──
const stop = (e, i) => `<article class="lvl${e.current ? ' now' : ''}">
  <div class="big" aria-hidden="true">${pad(i)}</div>
  <div class="lvl-body"><div class="when">${esc(e.when)}${e.current ? '<em>Current</em>' : ''}</div><h3>${esc(e.title)}</h3><div class="org">${esc(e.org)}</div>
  <p>${esc(e.text)}</p></div></article>`;
const chapter = (n, label) => `<div class="chap"><b>${n}</b><span>${esc(label)}</span></div>`;
const allStops = [...journey.experience, ...journey.education];
$('journey').innerHTML = `<div class="pinbox">
  <div class="j-head">${kick(1, 'Journey')}${rise(journey.heading)}<p class="sub">${esc(journey.sub)}</p></div>
  <div class="j-track">
    ${chapter('I', 'Experience')}${journey.experience.map(stop).join('')}
    ${chapter('II', 'Education')}${journey.education.map((e, i) => stop(e, journey.experience.length + i)).join('')}
    <a class="resume" href="${src(me.resume)}" target="_blank" rel="noopener"><span>Download<br>Resume</span><i>↓</i></a>
  </div>
  <div class="j-wire"><i></i>${allStops.map((_, i) => `<b style="left:${((i + 0.5) / allStops.length) * 100}%"></b>`).join('')}</div>
</div>`;

// ── III. Skills: cards dealt from a stack ──
$('skills').innerHTML = `<div class="pinbox">
  ${ghost('Skills')}
  ${kick(2, 'Skills')}${rise(skills.heading)}<p class="sub">${esc(skills.sub)}</p>
  <div class="deck">${skills.groups.map((g, i) => `<div class="card"><div class="n">${pad(i)}</div><h3>${esc(g.name)}</h3>
    <div class="chips">${g.items.map((s) => `<span class="chip">${esc(s)}</span>`).join('')}</div><span class="shine"></span></div>`).join('')}</div>
</div>`;

// ── IV. Certificates: a filterable wall; click one to see it full size ──
const cats = ['All', ...new Set(certificates.map((c) => c.category))];
$('certificates').innerHTML = `${ghost('Certified')}${kick(3, 'Certificates')}${rise('Achievements & Certificates')}
  <p class="sub">${certificates.length} credentials across AI, cloud, web and design. Tap one to open it.</p>
  <div class="filters" role="tablist">${cats.map((c, i) => `<button type="button" role="tab" class="${i ? '' : 'on'}" data-cat="${esc(c)}">${esc(c)}<sup>${i ? certificates.filter((x) => x.category === c).length : certificates.length}</sup></button>`).join('')}</div>
  <div class="wall">${certificates.map((c, i) => `<button type="button" class="cert" data-cat="${esc(c.category)}" data-i="${i}">
    <span class="thumb"><img src="${src(c.image)}" alt="" loading="lazy" /></span>
    <span class="meta"><small>${esc(c.category)} · ${esc(c.date)}</small><b>${esc(c.title)}</b><span>${esc(c.issuer)}</span></span></button>`).join('')}</div>
  <nav class="pager" aria-label="Certificate pages"></nav>`;
document.body.insertAdjacentHTML('beforeend', `<div id="lightbox" hidden><button type="button" class="x" aria-label="Close">×</button><figure><img alt="" /><figcaption></figcaption></figure></div>`);

// ── V. Projects: cards that stack as you scroll, each in its own colours ──
const PALETTE = [['#3da9ff', '#8a5cff'], ['#ff4fa3', '#8b3dff'], ['#ffb23f', '#ff5236'], ['#2ee6a8', '#1e9bff']];
$('projects').innerHTML = `${kick(4, 'Projects')}${rise('Featured Projects')}
  <p class="sub">AI-powered healthcare and full-stack systems, from idea to working product.</p>
  <div class="stack">${projects.map((p, i) => {
    const link = p.url ? `<a class="go" href="${esc(p.url)}" target="_blank" rel="noopener">View project <span>↗</span></a>` : '';
    const [c1, c2] = PALETTE[i % PALETTE.length];
    const art = p.image ? `<img src="${src(p.image)}" alt="" loading="lazy" />` : `<div class="art"><span>${pad(i)}</span></div>`;
    return `<article class="proj" style="--i:${i};--c1:${c1};--c2:${c2}"><div class="proj-in">
      <div class="proj-text"><div class="num">${pad(i)} / ${pad(projects.length - 1)}</div>
        <div class="tag">${esc(p.category)}</div><h3>${esc(p.title)}</h3>
        <p>${esc(p.text)}</p><div class="foot"><div class="tags">${p.tags.map((t) => `<span>${esc(t)}</span>`).join('')}</div>${link}</div></div>
      <div class="proj-art">${art}</div></div></article>`;
  }).join('')}</div>`;

// ── VI. Testimonials ──
const initials = (n) => n.split(/[\s.]+/).filter((w) => /^[A-Za-z]/.test(w)).slice(0, 2).map((w) => w[0].toUpperCase()).join('');
$('testimonials').innerHTML = `${ghost('Kind words')}${kick(5, 'Testimonials')}${rise('What others say')}
  <p class="sub">From mentors, teammates and clients I have worked with.</p>
  <div class="quotes">${testimonials.map((t, i) => `<figure class="q" style="--c1:${PALETTE[i % PALETTE.length][0]}">
    <div class="stars" aria-label="${t.rating} out of 5">${'★'.repeat(t.rating)}</div>
    <blockquote>${t.text.map((p) => `<p>${esc(p)}</p>`).join('')}</blockquote>
    <figcaption><span class="av">${esc(initials(t.name))}</span><span><b>${esc(t.name)}</b><small>${esc(t.role)} · ${esc(t.company)}</small></span>
    ${t.linkedin ? `<a href="${esc(t.linkedin)}" target="_blank" rel="noopener" aria-label="${esc(t.name)} on LinkedIn">in</a>` : ''}</figcaption></figure>`).join('')}</div>`;

// ── VII. Contact ──
const primary = me.email
  ? `<a class="mail" href="mailto:${esc(me.email)}"><span class="lbl">${esc(me.email)}</span> <span class="arr">→</span></a>`
  : `<a class="mail" href="${esc(me.socials[0].url)}" target="_blank" rel="noopener"><span class="lbl">Message me on ${esc(me.socials[0].label)}</span> <span class="arr">→</span></a>`;
$('contact').innerHTML = `<div class="flare" aria-hidden="true"></div>
  ${kick(6, 'Contact')}${rise(contact.heading)}
  <p class="sub">${esc(contact.sub)}</p>
  <div class="ctas">${primary}<a class="cv" href="${src(me.resume)}" target="_blank" rel="noopener">Resume ↓</a></div>
  <div class="soc">${me.socials.map((s) => `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.label)}</a>`).join('')}</div>`;
$('site').insertAdjacentHTML('afterend', `<footer><span>© ${new Date().getFullYear()} ${esc(me.name)}. All rights reserved.</span><span>${esc(me.roles.slice(0, 2).join(' · '))}</span><span>Made in the storm</span></footer>
  <div id="flash" aria-hidden="true"></div><div id="grain" aria-hidden="true"></div>`);

// ── the storm belongs to the title: it fades to black as the first section arrives ──
const veil = $('veil'), links = [...document.querySelectorAll('#nav nav a')];
const clamp = (v) => Math.max(0, Math.min(1, v));
function onScroll() {
  const vh = innerHeight, p = scrollY / vh;
  document.body.classList.toggle('past', p > 0.85);
  $('c').style.opacity = 1 - clamp((p - 0.55) / 0.6);
  veil.style.opacity = 0;
  let here = '';
  for (const [id] of SECTIONS) if ($(id).getBoundingClientRect().top < vh * 0.5) here = id;
  links.forEach((a) => a.classList.toggle('here', a.dataset.id === here));
}
addEventListener('scroll', onScroll, { passive: true });
addEventListener('resize', onScroll);
onScroll();

// ── liquid-glass lens map: pushes the backdrop inward near the rounded edges, like a thick glass pill ──
(function lens() {
  const W = 150, H = 50, R = 25, EDGE = 16, c = document.createElement('canvas');
  c.width = W; c.height = H;
  const x = c.getContext('2d'), img = x.createImageData(W, H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    // signed distance to the pill's edge, and the direction to its centre line
    const px = i + 0.5 - W / 2, py = j + 0.5 - H / 2, qx = Math.max(Math.abs(px) - (W / 2 - R), 0);
    const len = Math.hypot(qx, py) || 1, d = R - len;                // depth inside the edge
    const k = Math.pow(Math.max(0, 1 - d / EDGE), 2);                // strong at the rim, none in the middle
    const nx = (qx / len) * Math.sign(px), ny = py / len, o = (i + j * W) * 4;
    img.data[o] = 128 - nx * k * 127; img.data[o + 1] = 128 - ny * k * 127; img.data[o + 2] = 128; img.data[o + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  document.getElementById('lens-map').setAttribute('href', c.toDataURL());
})();

const { scrollToEl, refresh } = initScroll();

// ── certificates: filter by category, ten to a page, and the lightbox ──
const PER_PAGE = 10;
const tabs = [...document.querySelectorAll('#certificates .filters button')], certs = [...document.querySelectorAll('#certificates .cert')];
const pager = document.querySelector('#certificates .pager');
let cat = 'All', page = 0;
function showCerts(user) {
  const list = certs.filter((c) => cat === 'All' || c.dataset.cat === cat);
  const pages = Math.ceil(list.length / PER_PAGE);
  page = Math.max(0, Math.min(page, pages - 1));
  const shown = list.slice(page * PER_PAGE, (page + 1) * PER_PAGE);
  for (const c of certs) c.classList.toggle('gone', !shown.includes(c));
  if (user) {
    // play the cards in again, one after another
    shown.forEach((c) => c.classList.remove('in'));
    void pager.offsetWidth;
    shown.forEach((c, i) => setTimeout(() => c.classList.add('in'), 40 + i * 55));
  }
  const btn = (label, to, cls = '', off = false) => `<button type="button" class="${cls}" data-to="${to}" ${off ? 'disabled' : ''}>${label}</button>`;
  pager.innerHTML = pages < 2 ? '' : `${btn('← Prev', page - 1, 'step', page === 0)}
    <span class="nums">${Array.from({ length: pages }, (_, i) => btn(String(i + 1).padStart(2, '0'), i, i === page ? 'on' : '')).join('')}</span>
    ${btn('Next →', page + 1, 'step', page === pages - 1)}
    <span class="count">${page * PER_PAGE + 1}–${page * PER_PAGE + shown.length} of ${list.length}</span>`;
  refresh();
}
for (const b of tabs) b.addEventListener('click', () => {
  tabs.forEach((t) => t.classList.toggle('on', t === b));
  cat = b.dataset.cat; page = 0; showCerts(true);
});
pager.addEventListener('click', (e) => {
  const b = e.target.closest('button[data-to]');
  if (!b || b.disabled) return;
  page = +b.dataset.to; showCerts(true);
  // bring the top of the wall back into view if the reader is below it
  if (document.querySelector('#certificates .filters').getBoundingClientRect().top < 0) scrollToEl('#certificates .filters', -110);
});
showCerts(false);
const box = $('lightbox'), boxImg = box.querySelector('img'), boxCap = box.querySelector('figcaption');
const closeBox = () => { box.classList.remove('on'); setTimeout(() => { box.hidden = true; }, 350); };
for (const c of certs) c.addEventListener('click', () => {
  const d = certificates[+c.dataset.i];
  boxImg.src = encodeURI(d.full); boxCap.textContent = `${d.title} · ${d.issuer} · ${d.date}`;
  box.hidden = false; requestAnimationFrame(() => box.classList.add('on'));
});
box.addEventListener('click', (e) => { if (e.target !== boxImg) closeBox(); });
addEventListener('keydown', (e) => { if (e.key === 'Escape' && !box.hidden) closeBox(); });
document.getElementById('go-down').addEventListener('click', () => scrollToEl('#about'));
document.getElementById('go-replay').addEventListener('click', () => dispatchEvent(new Event('replay')));
for (const a of document.querySelectorAll('#nav a[href^="#"]')) {
  a.addEventListener('click', (e) => { e.preventDefault(); scrollToEl(a.getAttribute('href')); });
}
