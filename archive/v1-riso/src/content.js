// ─────────────────────────────────────────────────────────────
//  Edit this file to make the portfolio yours.
//  Everything below is sample content.
// ─────────────────────────────────────────────────────────────

export const me = {
  name: 'PREM',                       // drawn in 3D blocks in the hero; keep it short (3–6 letters)
  fullName: 'Prem',
  role: 'Designer and developer',
  intro: 'I build websites and products that feel like objects you can pick up and turn around.',
  location: 'India',
  email: 'hello@example.com',
  socials: [
    { label: 'GitHub', url: 'https://github.com/' },
    { label: 'LinkedIn', url: 'https://linkedin.com/' },
    { label: 'Dribbble', url: 'https://dribbble.com/' },
    { label: 'Read.cv', url: 'https://read.cv/' },
  ],
};

export const about = {
  heading: 'A little about how I work',
  body: [
    'I started out pulling apart other people’s websites to see how they moved. These days I design and build interfaces end to end, from the first sketch to the last easing curve.',
    'I care about the part most people only notice when it’s missing: the weight of a button, the pause before a page settles, the joke hidden in a 404.',
  ],
  // Each card in the 3D deck
  cards: [
    { big: '6+', small: 'years shipping\nfor the web' },
    { big: '40', small: 'projects out\nin the world' },
    { big: '3D', small: 'is where I\nlike to play' },
    { big: '∞', small: 'cups of chai\nper deadline' },
    { big: 'Hi', small: 'always open to\na good brief' },
  ],
};

export const skills = {
  heading: 'Tools that live on my desk',
  rings: [
    { name: 'Design', items: ['Figma', 'Typography', 'Motion', 'Prototyping'] },
    { name: 'Build', items: ['JavaScript', 'TypeScript', 'React', 'Node', 'CSS'] },
    { name: 'Worlds', items: ['Three.js', 'GLSL', 'Blender', 'GSAP', 'WebGL', 'Rive'] },
  ],
};

export const projects = [
  {
    title: 'Halftone',
    year: '2026',
    kind: 'Web app',
    text: 'A print-shop ordering tool that previews every job as a real riso print, ink misregistration included.',
    tags: ['React', 'WebGL', 'Stripe'],
    url: '#',
  },
  {
    title: 'Tide Tables',
    year: '2025',
    kind: 'Data story',
    text: 'Fifty years of coastline data turned into a scroll you swim through, one decade per wave.',
    tags: ['D3', 'Three.js', 'Scrollytelling'],
    url: '#',
  },
  {
    title: 'Paper Planes',
    year: '2025',
    kind: 'Game',
    text: 'A browser game where you fold a plane with your cursor and throw it across a city made of receipts.',
    tags: ['Cannon.js', 'Three.js', 'Howler'],
    url: '#',
  },
  {
    title: 'Mono Club',
    year: '2024',
    kind: 'Brand + site',
    text: 'Identity and website for a members-only listening bar. Every page loads like a needle dropping.',
    tags: ['Branding', 'Astro', 'GSAP'],
    url: '#',
  },
  {
    title: 'Fieldkit',
    year: '2023',
    kind: 'Design system',
    text: 'A component library for a field-research startup, built to work with gloves on and no signal.',
    tags: ['Design system', 'Storybook', 'A11y'],
    url: '#',
  },
];

export const journey = {
  heading: 'The road so far',
  stops: [
    { year: '2019', title: 'First commit', place: 'Freelance', text: 'Landing pages for local shops, paid mostly in samosas.' },
    { year: '2021', title: 'Front-end developer', place: 'Studio North', text: 'Built campaign sites for brands with very short deadlines.' },
    { year: '2023', title: 'Design engineer', place: 'Courier Labs', text: 'Owned the design system and the motion language across three products.' },
    { year: '2025', title: 'Creative developer', place: 'Independent', text: 'Interactive 3D work for studios, startups and the occasional museum.' },
    { year: 'Now', title: 'Your project?', place: 'Open to work', text: 'Taking on a small number of projects each quarter.' },
  ],
};
