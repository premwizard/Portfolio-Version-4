// All sound is synthesised: rain on glass, low room tone, the lamp's switch,
// and paper. No audio files are downloaded.
export class Sound {
  constructor() { this.on = false; this.ctx = null; }

  start() {
    if (this.ctx) { this.setOn(true); return; }
    const ctx = (this.ctx = new (window.AudioContext || window.webkitAudioContext)());
    this.master = ctx.createGain();
    this.master.gain.value = 0;
    this.master.connect(ctx.destination);

    const noise = (seconds, brown = false) => {
      const buf = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
      const d = buf.getChannelData(0); let last = 0;
      for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; if (brown) { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w; }
      return buf;
    };
    this.white = noise(2);

    // Rain: band-passed noise, slowly breathing
    const rain = ctx.createBufferSource(); rain.buffer = noise(4); rain.loop = true;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2400; bp.Q.value = 0.5;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 6000;
    const rg = ctx.createGain(); rg.gain.value = 0.11;
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.07;
    const lfoG = ctx.createGain(); lfoG.gain.value = 0.035;
    lfo.connect(lfoG).connect(rg.gain);
    rain.connect(bp).connect(lp).connect(rg).connect(this.master);
    rain.start(); lfo.start();

    // Drips: irregular soft ticks on the sill
    const drip = () => {
      if (!this.ctx) return;
      if (this.on) this.tick(1800 + Math.random() * 2500, 0.02 + Math.random() * 0.03, 0.03);
      setTimeout(drip, 120 + Math.random() * 600);
    };
    drip();

    // Room tone: brown noise, very low
    const room = ctx.createBufferSource(); room.buffer = noise(4, true); room.loop = true;
    const rl = ctx.createBiquadFilter(); rl.type = 'lowpass'; rl.frequency.value = 300;
    const rgn = ctx.createGain(); rgn.gain.value = 0.18;
    room.connect(rl).connect(rgn).connect(this.master); room.start();

    this.setOn(true);
  }

  setOn(v) {
    this.on = v;
    if (!this.ctx) return;
    if (v && this.ctx.state === 'suspended') this.ctx.resume();
    this.master.gain.setTargetAtTime(v ? 0.8 : 0, this.ctx.currentTime, 0.4);
  }

  tick(freq, gain, dur) {
    const { ctx } = this;
    const src = ctx.createBufferSource(); src.buffer = this.white;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 6;
    const g = ctx.createGain(); const t = ctx.currentTime;
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(this.master);
    src.start(t, Math.random()); src.stop(t + dur + 0.02);
  }

  click() { // lamp switch: two sharp clicks
    if (!this.on) return;
    this.tick(3200, 0.5, 0.03);
    setTimeout(() => this.tick(1400, 0.35, 0.05), 45);
  }

  page() { // paper sliding
    if (!this.on) return;
    const { ctx } = this;
    const src = ctx.createBufferSource(); src.buffer = this.white;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 0.8;
    const g = ctx.createGain(); const t = ctx.currentTime;
    f.frequency.setValueAtTime(900, t); f.frequency.linearRampToValueAtTime(3800, t + 0.35);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.16, t + 0.12); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
    src.connect(f).connect(g).connect(this.master);
    src.start(t, Math.random()); src.stop(t + 0.6);
  }
}
