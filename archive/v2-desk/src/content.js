// ─────────────────────────────────────────────────────────────────────
//  YOUR STORY LIVES HERE.
//  Every scene in the room is drawn from this file: the notebook pages,
//  the laptop screen, the index cards on the corkboard, the sticky notes
//  and the envelope. Replace each line in [square brackets] with the
//  real thing. Nothing here is invented on your behalf.
// ─────────────────────────────────────────────────────────────────────

export const me = {
  name: 'Prem',
  role: '[What you do, e.g. Full-stack developer]',
  location: '[City, Country]',
  email: '[you@yourdomain.com]',
  socials: [
    { label: 'GitHub', url: 'https://github.com/' },
    { label: 'LinkedIn', url: 'https://www.linkedin.com/' },
  ],
};

// Chapter I — The desk
export const desk = {
  heading: 'Most of what I make starts here, after dark.',
  body: [
    '[Two or three sentences about who you are: what you build, who you build it for, and why you care about it.]',
    '[One sentence about what you are doing right now.]',
  ],
};

// Chapter II — The notebook (one page per step, handwritten in the 3D notebook)
export const process = {
  heading: 'I think on paper before I touch a keyboard.',
  steps: [
    { title: 'Listen', note: '[How you start a project]' },
    { title: 'Sketch', note: '[How you plan and design]' },
    { title: 'Build', note: '[How you write and ship code]' },
    { title: 'Refine', note: '[How you test and improve]' },
  ],
};

// Chapter III — The screen (each project appears on the laptop)
// Optional: put a screenshot in /public/projects/ and set image: '/projects/file.jpg'
export const projects = [
  { title: '[Project one]', year: '[Year]', role: '[Your role]', text: '[What it is, who it was for, and what changed because of it.]', stack: ['[Tech]', '[Tech]'], url: '', image: '' },
  { title: '[Project two]', year: '[Year]', role: '[Your role]', text: '[What it is, who it was for, and what changed because of it.]', stack: ['[Tech]', '[Tech]'], url: '', image: '' },
  { title: '[Project three]', year: '[Year]', role: '[Your role]', text: '[What it is, who it was for, and what changed because of it.]', stack: ['[Tech]', '[Tech]'], url: '', image: '' },
];

// Chapter IV — The wall (index cards pinned to the corkboard, oldest first)
export const journey = {
  heading: 'Every card on this board was a step.',
  stops: [
    { year: '[Year]', title: '[Role or milestone]', place: '[Company or school]' },
    { year: '[Year]', title: '[Role or milestone]', place: '[Company or school]' },
    { year: '[Year]', title: '[Role or milestone]', place: '[Company or school]' },
    { year: '[Year]', title: '[Role or milestone]', place: '[Company or school]' },
  ],
};

// Chapter V — The notes (one sticky note per group)
export const tools = {
  heading: 'The tools I reach for without thinking.',
  groups: [
    { name: 'Languages', items: ['[Skill]', '[Skill]', '[Skill]'] },
    { name: 'Frameworks', items: ['[Skill]', '[Skill]', '[Skill]'] },
    { name: 'Tools', items: ['[Skill]', '[Skill]', '[Skill]'] },
  ],
};

// Chapter VI — The letter
export const letter = {
  heading: 'The lamp stays on. Write to me.',
  body: '[One sentence on what kind of work or conversation you are open to.]',
};
