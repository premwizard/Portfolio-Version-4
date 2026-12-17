// ─────────────────────────────────────────────────────────────────────
//  EVERYTHING ON THE SITE COMES FROM THIS FILE.
//  Lines in [square brackets] are facts only you know: replace them.
//  Lines marked "sample copy" are written for you: rewrite in your voice.
// ─────────────────────────────────────────────────────────────────────

export const me = {
  name: 'Prem',
  wordmark: 'P R E M',                          // the huge letters behind the figure
  role: 'AI / ML engineer',
  location: '[City, Country]',
  email: '[you@yourdomain.com]',
  socials: [
    { label: 'GitHub', url: 'https://github.com/' },
    { label: 'LinkedIn', url: 'https://www.linkedin.com/' },
    { label: 'Hugging Face', url: 'https://huggingface.co/' },
  ],
};

// Hero line under the figure (sample copy)
export const hero = {
  line1: 'Teaching machines to see, read and reason,',
  line2: 'one model at a time.',
};

// Three progressive levels: your path, shown one card at a time over the dunes.
export const levels = {
  heading: ['“Curious”', '→ “Engineer”'],   // sample copy
  sub: '3 progressive levels of how I got here',
  items: [
    { name: 'Learn', years: '[Year – Year]', line: '[What you studied or taught yourself]', detail: '[School, course or key topics]' },
    { name: 'Build', years: '[Year – Year]', line: '[Your first real models and projects]', detail: '[Where, and with what]' },
    { name: 'Ship', years: '[Year – now]', line: '[Models running in production]', detail: '[Company, team or product]' },
  ],
};

// The big sentence that fills in word by word. Wrap words in *stars* to make them bold. (sample copy)
export const statement = '*I* am not just another model trainer, I build *“intelligent systems people can trust”*';

// Skills, shown as tabs.
export const skills = {
  heading: 'The toolkit',
  sub: 'What I reach for, by layer of the stack',
  groups: [
    { name: 'Languages', items: ['[Skill]', '[Skill]', '[Skill]'] },
    { name: 'Modelling', items: ['[Skill]', '[Skill]', '[Skill]', '[Skill]'] },
    { name: 'Data', items: ['[Skill]', '[Skill]', '[Skill]'] },
    { name: 'Deployment', items: ['[Skill]', '[Skill]', '[Skill]'] },
  ],
};

// Projects, on glass cards that slide past as you scroll.
// Optional: put an image in /public/projects/ and set image: '/projects/file.jpg'
export const projects = [
  { title: '[Project one]', kind: '[e.g. LLM agent]', year: '[Year]', text: '[The problem, your approach, and the measured result.]', metric: '[Key result]', url: '', image: '' },
  { title: '[Project two]', kind: '[e.g. Vision model]', year: '[Year]', text: '[The problem, your approach, and the measured result.]', metric: '[Key result]', url: '', image: '' },
  { title: '[Project three]', kind: '[e.g. Data platform]', year: '[Year]', text: '[The problem, your approach, and the measured result.]', metric: '[Key result]', url: '', image: '' },
  { title: '[Project four]', kind: '[Type]', year: '[Year]', text: '[The problem, your approach, and the measured result.]', metric: '[Key result]', url: '', image: '' },
];

export const contact = {
  heading: 'Have a problem worth modelling?',   // sample copy
  sub: '[One sentence on what kind of work or collaboration you are open to.]',
};

// How you work, in four steps (sample copy: rewrite in your voice)
export const process = {
  heading: 'How I work',
  sub: 'From a fuzzy problem to a model that holds up in production.',
  steps: [
    { name: 'Frame', line: 'Pin down the real question, the metric that matters, and what “good enough” means.' },
    { name: 'Data', line: 'Find, clean and understand the data before any model sees it.' },
    { name: 'Model', line: 'Start simple, measure honestly, and add complexity only when it earns its place.' },
    { name: 'Ship', line: 'Deploy, monitor and keep improving it once real users depend on it.' },
  ],
};
