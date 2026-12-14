// ─────────────────────────────────────────────────────────────────────
//  THE TRAINING DATA FOR YOUR DIGITAL TWIN.
//  The site tells your story as a model being trained:
//    noise → data → features → model → training → converged twin → inference
//  Each chapter below feeds one stage of the 3D scene.
//  Replace every line in [square brackets] with the real thing.
// ─────────────────────────────────────────────────────────────────────

export const me = {
  name: 'Prem',
  role: 'AI / ML engineer',
  location: '[City, Country]',
  email: '[you@yourdomain.com]',
  socials: [
    { label: 'GitHub', url: 'https://github.com/' },
    { label: 'LinkedIn', url: 'https://www.linkedin.com/' },
    { label: 'Hugging Face', url: 'https://huggingface.co/' },
    { label: 'Google Scholar', url: 'https://scholar.google.com/' },
  ],
};

// Stage 1 · Data — who you are, in plain words. Streams of data pour in.
export const data = {
  heading: 'Every model starts as raw data. So did I.',
  body: [
    '[Two or three sentences about who you are, what problems you work on, and why.]',
    '[One sentence about what you are working on right now.]',
  ],
};

// Stage 2 · Features — your skills. Each group becomes a cluster in embedding space.
export const features = {
  heading: 'What I learned, clustered by what it is for.',
  groups: [
    { name: 'Languages', items: ['[Skill]', '[Skill]', '[Skill]'] },
    { name: 'Modelling', items: ['[Skill]', '[Skill]', '[Skill]'] },
    { name: 'Data', items: ['[Skill]', '[Skill]', '[Skill]'] },
    { name: 'Deployment', items: ['[Skill]', '[Skill]', '[Skill]'] },
  ],
};

// Stage 3 · Model — your projects. Each one lights its own path through the network.
export const projects = [
  { title: '[Project one]', year: '[Year]', kind: '[e.g. LLM agent, vision model]', text: '[The problem, your approach, and the measured result.]', metric: '[Key result, e.g. accuracy, latency, users]', stack: ['[Tech]', '[Tech]'], url: '' },
  { title: '[Project two]', year: '[Year]', kind: '[Type of project]', text: '[The problem, your approach, and the measured result.]', metric: '[Key result]', stack: ['[Tech]', '[Tech]'], url: '' },
  { title: '[Project three]', year: '[Year]', kind: '[Type of project]', text: '[The problem, your approach, and the measured result.]', metric: '[Key result]', stack: ['[Tech]', '[Tech]'], url: '' },
];

// Stage 4 · Training — your path, oldest first. Each stop is a checkpoint on the descent.
export const training = {
  heading: 'Every checkpoint lowered the loss a little.',
  checkpoints: [
    { year: '[Year]', title: '[Degree, role or milestone]', place: '[School or company]' },
    { year: '[Year]', title: '[Degree, role or milestone]', place: '[School or company]' },
    { year: '[Year]', title: '[Degree, role or milestone]', place: '[School or company]' },
    { year: '[Year]', title: '[Degree, role or milestone]', place: '[School or company]' },
  ],
};

// Stage 5 · Twin — the model converges into a person. What you stand for.
export const twin = {
  heading: 'The model converges. This is the shape of how I work.',
  principles: [
    { title: '[Principle]', text: '[One sentence on how it shows up in your work.]' },
    { title: '[Principle]', text: '[One sentence on how it shows up in your work.]' },
    { title: '[Principle]', text: '[One sentence on how it shows up in your work.]' },
  ],
};

// Stage 6 · Inference — contact. Visitors "query" the twin; it opens an email to you.
export const inference = {
  heading: 'Run inference. Ask me anything.',
  body: '[One sentence on what kind of work, collaboration or conversation you are open to.]',
};
