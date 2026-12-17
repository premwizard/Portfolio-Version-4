// Builds the reading sections from content.js and runs their scroll effects.
import { me, hero, levels, statement, skills, projects, contact, process } from './content.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const $ = (id) => document.getElementById(id);
const pad = (i) => String(i + 1).padStart(2, '0');
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI'];
const kick = (i, label) => `<div class="kick rv"><b>${ROMAN[i]}</b>${esc(label)}</div>`;

const SECTIONS = [['about', 'About'], ['journey', 'Journey'], ['toolkit', 'Toolkit'], ['work', 'Work'], ['process', 'Process'], ['contact', 'Contact']];

// ── navigation ──
$('nav').innerHTML = `<a class="mark" href="#hero">${esc(me.name.toUpperCase())}</a>
  <nav>${SECTIONS.map(([id, label]) => `<a href="#${id}" data-id="${id}">${label}</a>`).join('')}</nav>`;
$('nav').querySelector('.mark').addEventListener('click', (e) => { e.preventDefault(); scrollTo({ top: 0, behavior: 'smooth' }); });

// ── I. About: the statement, one span per word ──
const words = [];
statement.split(/(\*[^*]+\*)/).filter(Boolean).forEach((part) => {
  const bold = part.startsWith('*');
  for (const w of part.replace(/\*/g, '').split(/\s+/).filter(Boolean)) words.push(`<span class="${bold ? 'b' : ''}">${esc(w)}</span>`);
});
$('about').innerHTML = `${kick(0, 'About')}
  <p class="say">${words.join(' ')}</p>
  <div class="meta rv">
    <div><small>What I do</small>${esc(hero.line1)} ${esc(hero.line2)}</div>
    <div><small>Based in</small>${esc(me.location)}</div>
    <div><small>Role</small>${esc(me.role)}</div>
  </div>`;

// ── II. Journey ──
$('journey').innerHTML = `${kick(1, 'Journey')}
  <h2 class="h2 rv">${levels.heading.map(esc).join(' ')}</h2>
  <p class="sub rv">${esc(levels.sub)}</p>
  <div class="wire"><span class="pulse"></span>
    ${levels.items.map((l, i) => `<article class="lvl panel rv" style="--d:${i * 0.15}s">
      <div class="n">LEVEL ${pad(i)}</div><h3>${esc(l.name)}</h3><div class="yr">${esc(l.years)}</div>
      <p>${esc(l.line)}</p><p class="det">${esc(l.detail)}</p></article>`).join('')}
  </div>`;

// ── III. Toolkit ──
$('toolkit').innerHTML = `${kick(2, 'Toolkit')}
  <h2 class="h2 rv">${esc(skills.heading)}</h2>
  <p class="sub rv">${esc(skills.sub)}</p>
  <div class="grid rv">${skills.groups.map((g, i) => `<div class="grp"><div class="n">${pad(i)}</div><h3>${esc(g.name)}</h3>
    <div class="chips">${g.items.map((s) => `<span class="chip">${esc(s)}</span>`).join('')}</div></div>`).join('')}</div>`;

// ── IV. Selected work ──
$('work').innerHTML = `${kick(3, 'Selected work')}
  <h2 class="h2 rv">Things I have built</h2>
  <p class="sub rv">A few projects, what they set out to do and what they changed.</p>
  <div class="rows">${projects.map((p, i) => {
    const tag = p.url ? 'a' : 'div', href = p.url ? ` href="${esc(p.url)}" target="_blank" rel="noopener"` : '';
    return `<${tag} class="row rv"${href}><div class="num">${pad(i)}</div>
      <div><h3>${esc(p.title)}</h3><div class="tag">${esc(p.kind)} &nbsp;·&nbsp; ${esc(p.year)}</div><p>${esc(p.text)}</p></div>
      <div class="side"><span class="metric">${esc(p.metric)}</span><span class="go">↗</span></div></${tag}>`;
  }).join('')}</div>`;

// ── V. Process ──
$('process').innerHTML = `${kick(4, 'Process')}
  <h2 class="h2 rv">${esc(process.heading)}</h2>
  <p class="sub rv">${esc(process.sub)}</p>
  <div class="steps"><div class="rail"><i></i></div>
    ${process.steps.map((s, i) => `<div class="step rv"><div class="big">${pad(i)}</div><h3>${esc(s.name)}</h3><p>${esc(s.line)}</p></div>`).join('')}
  </div>`;

// ── VI. Contact ──
const mail = me.email.replace(/[[\]]/g, '');
$('contact').innerHTML = `${kick(5, 'Contact')}
  <h2 class="h2 rv">${esc(contact.heading)}</h2>
  <p class="sub rv">${esc(contact.sub)}</p>
  <a class="mail rv" href="mailto:${esc(mail)}">${esc(me.email)} <span>→</span></a>
  <div class="soc rv">${me.socials.map((s) => `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.label)}</a>`).join('')}</div>`;
$('site').insertAdjacentHTML('afterend', `<footer><span>© ${new Date().getFullYear()} ${esc(me.name)}</span><span>${esc(me.role)}</span><span>Made in the storm</span></footer>`);

// ── reveal on scroll ──
const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -12% 0px' });
document.querySelectorAll('.rv').forEach((el) => io.observe(el));

// ── scroll-linked effects ──
const veil = $('veil'), spans = [...document.querySelectorAll('#about .say span')], say = document.querySelector('#about .say');
const rail = document.querySelector('#process .rail i'), steps = [...document.querySelectorAll('#process .step')], stepsBox = document.querySelector('#process .steps');
const links = [...document.querySelectorAll('#nav nav a')];
const clamp = (v) => Math.max(0, Math.min(1, v));
function onScroll() {
  const vh = innerHeight, p = scrollY / vh;
  document.body.classList.toggle('past', p > 0.85);
  // the storm belongs to the title only: it fades to black as the first section arrives
  document.getElementById('c').style.opacity = 1 - clamp((p - 0.55) / 0.6);
  veil.style.opacity = 0;

  // statement: words light up as the paragraph crosses the middle of the screen
  const r = say.getBoundingClientRect(), k = clamp((vh * 0.85 - r.top) / (r.height + vh * 0.35));
  const lit = Math.round(k * spans.length);
  spans.forEach((s, i) => s.classList.toggle('lit', i < lit));

  // process rail fills, steps switch on as they pass it
  const b = stepsBox.getBoundingClientRect();
  rail.parentElement.style.setProperty('--fill', clamp((vh * 0.6 - b.top) / b.height));
  steps.forEach((s) => s.classList.toggle('on', s.getBoundingClientRect().top < vh * 0.6));

  // which section is on screen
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
document.getElementById('go-down').addEventListener('click', () => document.getElementById('about').scrollIntoView({ behavior: 'smooth' }));
document.getElementById('go-replay').addEventListener('click', () => dispatchEvent(new Event('replay')));
