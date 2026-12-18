// Every scroll animation on the reading sections. GSAP's ScrollTrigger ties each one to the
// scroll position; Lenis smooths the scrolling itself. Phones get lighter versions without the
// sideways track or the dealt cards; "reduce motion" gets the content with no movement at all.
import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);
const q = (sel, root = document) => [...root.querySelectorAll(sel)];

export function initScroll() {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.documentElement.classList.add(reduce ? 'still' : 'moving');

  let lenis = null;
  if (!reduce) {
    lenis = new Lenis({ lerp: 0.09, wheelMultiplier: 0.95 });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
    addEventListener('replay', () => lenis.scrollTo(0, { immediate: true }));
  }
  const refresh = () => ScrollTrigger.refresh();
  const scrollToEl = (sel, offset = 0) => (lenis ? lenis.scrollTo(sel, { duration: 1.6, offset }) : document.querySelector(sel)?.scrollIntoView());
  if (reduce) return { scrollToEl, refresh };

  // ── everywhere: the reading line along the top ──
  gsap.to('#nav .progress i', { scaleX: 1, ease: 'none', scrollTrigger: { trigger: '#about', start: 'top bottom', endTrigger: 'footer', end: 'bottom bottom', scrub: 0.3 } });

  // ── everywhere: section labels draw their line, headings rise word by word out of a mask ──
  for (const k of q('.kick')) {
    gsap.from(k.children, { opacity: 0, x: -24, duration: 0.9, stagger: 0.12, ease: 'power3.out', scrollTrigger: { trigger: k, start: 'top 85%' } });
  }
  for (const h of q('.rise')) {
    gsap.from(q('.w > span', h), { yPercent: 115, rotate: 4, duration: 1.1, stagger: 0.07, ease: 'power4.out', scrollTrigger: { trigger: h, start: 'top 85%' } });
  }
  for (const s of q('.sec .sub')) {
    gsap.from(s, { opacity: 0, y: 24, duration: 1, ease: 'power3.out', scrollTrigger: { trigger: s, start: 'top 90%' } });
  }
  // the outlined words behind sections drift against the scroll
  for (const g of q('.ghost')) {
    gsap.fromTo(g, { xPercent: 12 }, { xPercent: -22, ease: 'none', scrollTrigger: { trigger: g.closest('.sec'), start: 'top bottom', end: 'bottom top', scrub: true } });
  }

  const mm = gsap.matchMedia();

  // ── I. About: pinned while the statement lights up, word by word ──
  {
    const words = q('#about .say span');
    const tl = gsap.timeline({ scrollTrigger: { trigger: '#about', start: 'top top', end: '+=170%', pin: '#about .pinbox', scrub: 0.6 } });
    tl.to(words, { opacity: 1, stagger: 0.1, ease: 'none', duration: 0.4 })
      .fromTo(q('#about .roles span'), { opacity: 0, y: 40 }, { opacity: 1, y: 0, stagger: 0.12, duration: 0.6, ease: 'power2.out' }, '-=0.2')
      .to({}, { duration: 0.6 });   // hold the finished statement a moment before letting go
    // the story rises paragraph by paragraph
    for (const el of q('#about .story > p, #about .facts > div')) {
      gsap.from(el, { opacity: 0, y: 50, duration: 1.1, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 88%' } });
    }
  }

  // ── II. Journey: the levels slide sideways while the section is pinned ──
  mm.add('(min-width: 861px)', () => {
    const track = document.querySelector('#journey .j-track');
    const dist = () => track.scrollWidth - innerWidth + innerWidth * 0.14;
    const tl = gsap.timeline({ scrollTrigger: { trigger: '#journey', start: 'top top', end: () => `+=${dist() * 1.15}`, pin: '#journey .pinbox', scrub: 0.8, invalidateOnRefresh: true } });
    tl.to(track, { x: () => -dist(), ease: 'none' }, 0)
      .fromTo('#journey .j-wire i', { scaleX: 0 }, { scaleX: 1, ease: 'none' }, 0)
      .to('#journey .j-head', { opacity: 0.25, x: -60, ease: 'none', duration: 0.5 }, 0);
    // each level: its giant number slides slower than the card, its text arrives as it nears the middle
    for (const card of q('#journey .lvl, #journey .chap')) {
      if (card.classList.contains('chap')) {
        gsap.from(card.children, { opacity: 0, y: 40, stagger: 0.1, ease: 'power2.out', scrollTrigger: { trigger: card, containerAnimation: tl.getChildren()[0], start: 'left 80%', end: 'left 45%', scrub: true } });
        continue;
      }
      gsap.fromTo(card.querySelector('.big'), { xPercent: 40 }, { xPercent: -40, ease: 'none', scrollTrigger: { trigger: card, containerAnimation: tl.getChildren()[0], start: 'left right', end: 'right left', scrub: true } });
      gsap.from(card.querySelector('.lvl-body').children, { opacity: 0, y: 30, stagger: 0.06, ease: 'power2.out', scrollTrigger: { trigger: card, containerAnimation: tl.getChildren()[0], start: 'left 75%', end: 'left 35%', scrub: true } });
    }
    q('#journey .j-wire b').forEach((b, i, all) => {
      tl.to(b, { scale: 1.6, backgroundColor: '#8fd0ff', boxShadow: '0 0 18px #8fd0ff', duration: 0.05 }, (i + 0.5) / all.length - 0.03);
    });
  });
  mm.add('(max-width: 860px)', () => {
    for (const card of q('#journey .lvl, #journey .chap, #journey .resume')) gsap.from(card, { opacity: 0, y: 60, duration: 1, ease: 'power3.out', scrollTrigger: { trigger: card, start: 'top 85%' } });
  });

  // ── III. Skills: the cards start as a stacked hand and are dealt out into the grid ──
  mm.add('(min-width: 861px)', () => {
    const deck = document.querySelector('#skills .deck'), cards = q('#skills .card');
    const tl = gsap.timeline({ scrollTrigger: { trigger: '#skills', start: 'top top', end: '+=150%', pin: '#skills .pinbox', scrub: 0.7, invalidateOnRefresh: true } });
    cards.forEach((c, i) => {
      // from the middle of the deck, fanned a little, to its own place
      const toMid = () => deck.offsetWidth / 2 - (c.offsetLeft + c.offsetWidth / 2);
      // explicit start and end: a plain from() re-recorded on refresh would end where it starts
      tl.fromTo(c, { x: toMid, y: 80, rotate: (i - (cards.length - 1) / 2) * 7, scale: 0.86 }, { x: 0, y: 0, rotate: 0, scale: 1, ease: 'power3.inOut', duration: 1 }, 0.1 + i * 0.08);
    });
    tl.fromTo(q('#skills .chip'), { opacity: 0, scale: 0.4, y: 10 }, { opacity: 1, scale: 1, y: 0, stagger: 0.03, ease: 'back.out(2)', duration: 0.4 }, '>-0.1')
      .to(q('#skills .shine'), { xPercent: 260, stagger: 0.08, duration: 0.6, ease: 'power2.inOut' }, '<0.2')
      .to({}, { duration: 0.3 });
  });
  mm.add('(max-width: 860px)', () => {
    for (const c of q('#skills .card')) gsap.from(c, { opacity: 0, y: 50, rotate: -3, duration: 1, ease: 'power3.out', scrollTrigger: { trigger: c, start: 'top 88%' } });
  });

  // ── V. Projects: each project card sticks; as the next arrives over it, it sinks back and dims ──
  {
    const cards = q('#projects .proj');
    cards.forEach((card, i) => {
      const inner = card.querySelector('.proj-in');
      gsap.from(inner, { y: 120, rotateX: -12, opacity: 0, duration: 1.2, ease: 'power3.out', scrollTrigger: { trigger: card, start: 'top 90%' } });
      gsap.fromTo(card.querySelector('.art'), { backgroundPosition: '50% 0%' }, { backgroundPosition: '50% 100%', ease: 'none', scrollTrigger: { trigger: card, start: 'top bottom', end: 'bottom top', scrub: true } });
      if (i === cards.length - 1) return;
      gsap.to(inner, { scale: 0.9 - (cards.length - i) * 0.01, filter: 'brightness(.35) blur(1px)', ease: 'none',
        scrollTrigger: { trigger: cards[i + 1], start: 'top 55%', end: 'top 14%', scrub: true } });
    });
    for (const card of cards) {
      gsap.from(card.querySelectorAll('.tags span'), { opacity: 0, y: 14, scale: 0.8, stagger: 0.04, duration: 0.5, ease: 'back.out(2)', scrollTrigger: { trigger: card, start: 'top 60%' } });
    }
  }

  // ── IV. Certificates: the filter bar slides in, then the wall deals in row by row ──
  {
    gsap.from(q('#certificates .filters button'), { opacity: 0, y: 20, stagger: 0.05, duration: 0.7, ease: 'power3.out', scrollTrigger: { trigger: '#certificates .filters', start: 'top 90%' } });
    ScrollTrigger.batch('#certificates .cert', { start: 'top 92%', onEnter: (els) => els.forEach((e, i) => setTimeout(() => e.classList.add('in'), i * 70)) });
    gsap.fromTo('#certificates .wall', { rotateX: 8, y: 40 }, { rotateX: 0, y: 0, ease: 'none', scrollTrigger: { trigger: '#certificates .wall', start: 'top bottom', end: 'top 30%', scrub: true } });
  }

  // ── VI. Testimonials: each quote swings up into place, its stars light one after another ──
  {
    q('#testimonials .q').forEach((card, i) => {
      const tl = gsap.timeline({ scrollTrigger: { trigger: card, start: 'top 88%' } });
      tl.from(card, { opacity: 0, y: 90, rotate: i % 2 ? 3 : -3, duration: 1.1, ease: 'power3.out' })
        .from(card.querySelector('.stars'), { '--lit': 0, duration: 0.8, ease: 'power1.out' }, '-=0.6')
        .from(card.querySelector('figcaption'), { opacity: 0, x: -20, duration: 0.7, ease: 'power3.out' }, '-=0.6');
    });
  }

  // ── VII. Contact: lightning lights the sky as you arrive; the email button leans toward the mouse ──
  {
    const flash = document.getElementById('flash');
    ScrollTrigger.create({ trigger: '#contact', start: 'top 55%', onEnter: () => strike(flash), onEnterBack: () => {} });
    gsap.from('#contact .ctas a', { opacity: 0, scale: 0.8, stagger: 0.12, duration: 1, ease: 'back.out(1.7)', scrollTrigger: { trigger: '#contact .ctas', start: 'top 90%' } });
    gsap.from(q('#contact .soc a'), { opacity: 0, y: 20, stagger: 0.1, duration: 0.8, ease: 'power3.out', scrollTrigger: { trigger: '#contact .soc', start: 'top 95%' } });
    gsap.fromTo('#contact .flare', { scale: 0.6, opacity: 0 }, { scale: 1.2, opacity: 1, ease: 'none', scrollTrigger: { trigger: '#contact', start: 'top bottom', end: 'center center', scrub: true } });
    const btn = document.querySelector('#contact .mail');
    const xTo = gsap.quickTo(btn, 'x', { duration: 0.5, ease: 'power3.out' }), yTo = gsap.quickTo(btn, 'y', { duration: 0.5, ease: 'power3.out' });
    btn.addEventListener('pointermove', (e) => { const r = btn.getBoundingClientRect(); xTo((e.clientX - r.left - r.width / 2) * 0.3); yTo((e.clientY - r.top - r.height / 2) * 0.4); });
    btn.addEventListener('pointerleave', () => { xTo(0); yTo(0); });
  }

  // now and then, faint sheet lightning behind the reading sections, as if the storm were still out there
  const flash = document.getElementById('flash');
  (function distant() {
    setTimeout(() => { if (scrollY > innerHeight * 1.4 && !document.hidden) strike(flash, 0.12 + Math.random() * 0.1); distant(); }, 9000 + Math.random() * 12000);
  })();

  addEventListener('load', () => ScrollTrigger.refresh());
  // for testing: ?at=3.5 jumps to 3.5 screen heights down once things have settled
  const at = new URLSearchParams(location.search).get('at');
  if (at !== null) document.head.insertAdjacentHTML('beforeend', '<style>.bar{display:none!important}</style>');
  if (at !== null) setTimeout(() => { ScrollTrigger.refresh(); lenis.scrollTo(+at * innerHeight, { immediate: true }); }, 600);
  document.fonts?.ready.then(() => ScrollTrigger.refresh());
  return { scrollToEl, refresh };
}

// a flash that flickers two or three times and fades, like the storm's
function strike(el, k = 0.55) {
  gsap.killTweensOf(el);
  el.style.setProperty('--fx', `${20 + Math.random() * 60}%`);
  gsap.timeline()
    .set(el, { opacity: 0 })
    .to(el, { opacity: k, duration: 0.05 })
    .to(el, { opacity: k * 0.2, duration: 0.08 })
    .to(el, { opacity: k * 0.8, duration: 0.05 })
    .to(el, { opacity: 0, duration: 1.4, ease: 'power2.out' });
}
