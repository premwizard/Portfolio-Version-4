// Synthesised ambience: a low drone that opens up as the model trains,
// and a soft tick at each stage. No audio files are downloaded.
export class Sound {
  constructor() { this.on = false; this.ctx = null; }

  start() {
    if (this.ctx) { this.setOn(true); return; }
    const ctx = (this.ctx = new (window.AudioContext || window.webkitAudioContext)());
    this.master = ctx.createGain(); this.master.gain.value = 0; this.master.connect(ctx.destination);

    this.filter = ctx.createBiquadFilter(); this.filter.type = 'lowpass'; this.filter.frequency.value = 260; this.filter.Q.value = 2;
    this.filter.connect(this.master);
    [55, 82.4, 110.3, 164.8].forEach((f, i) => {
      const o = ctx.createOscillator(); o.type = i % 2 ? 'triangle' : 'sine'; o.frequency.value = f; o.detune.value = (i - 1.5) * 6;
      const g = ctx.createGain(); g.gain.value = [0.22, 0.1, 0.08, 0.04][i];
      o.connect(g).connect(this.filter); o.start();
    });
    const buf = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
    const d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.noise = buf;
    const n = ctx.createBufferSource(); n.buffer = buf; n.loop = true;
    const nf = ctx.createBiquadFilter(); nf.type = 'bandpass'; nf.frequency.value = 900; nf.Q.value = 0.4;
    const ng = ctx.createGain(); ng.gain.value = 0.025;
    n.connect(nf).connect(ng).connect(this.master); n.start();
    this.setOn(true);
  }

  setOn(v) {
    this.on = v;
    if (!this.ctx) return;
    if (v && this.ctx.state === 'suspended') this.ctx.resume();
    this.master.gain.setTargetAtTime(v ? 0.5 : 0, this.ctx.currentTime, 0.5);
  }

  // Brighter as training progresses (0..1)
  setProgress(p) { if (this.ctx) this.filter.frequency.setTargetAtTime(260 + p * 900, this.ctx.currentTime, 0.6); }

  tick() {
    if (!this.on || !this.ctx) return;
    const { ctx } = this, t = ctx.currentTime;
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(1320, t); o.frequency.exponentialRampToValueAtTime(660, t + 0.25);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.08, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
    o.connect(g).connect(this.master); o.start(t); o.stop(t + 0.65);
  }
}
