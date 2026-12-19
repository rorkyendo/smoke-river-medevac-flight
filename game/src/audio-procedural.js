// Procedural WebAudio: radial engine, prop wash, wind, rain, ring chime, radio squelch.
// No audio files, nothing loaded. Starts on first user gesture, as browsers require.

export class DeltaAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensure() {
    if (this.ctx || typeof AudioContext === "undefined") return;
    const ctx = new AudioContext();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(ctx.destination);
    // Engine: two detuned saws through a lowpass, pitch follows throttle.
    this.engineOsc = ctx.createOscillator();
    this.engineOsc.type = "sawtooth";
    this.engineOsc2 = ctx.createOscillator();
    this.engineOsc2.type = "square";
    this.engineFilter = ctx.createBiquadFilter();
    this.engineFilter.type = "lowpass";
    this.engineFilter.frequency.value = 420;
    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engineOsc.connect(this.engineFilter);
    this.engineOsc2.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain).connect(this.master);
    this.engineOsc.start();
    this.engineOsc2.start();
    // Wind and rain: filtered noise, gain follows speed and rain.
    const noise = ctx.createBufferSource();
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.03 * white) / 1.03;
      data[i] = last * 3.2;
    }
    noise.buffer = buffer;
    noise.loop = true;
    this.windFilter = ctx.createBiquadFilter();
    this.windFilter.type = "bandpass";
    this.windFilter.frequency.value = 700;
    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0;
    noise.connect(this.windFilter).connect(this.windGain).connect(this.master);
    noise.start();
  }

  update(throttle, speedKt, rain, buffet) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const rpm = 52 + throttle * 78;
    this.engineOsc.frequency.setTargetAtTime(rpm, t, 0.08);
    this.engineOsc2.frequency.setTargetAtTime(rpm * 1.5 + 2, t, 0.08);
    this.engineGain.gain.setTargetAtTime(this.muted ? 0 : 0.05 + throttle * 0.11, t, 0.1);
    this.engineFilter.frequency.setTargetAtTime(320 + throttle * 720, t, 0.1);
    this.windGain.gain.setTargetAtTime(this.muted ? 0 : Math.min(0.16, speedKt / 900 + rain * 0.07 + buffet * 0.05), t, 0.15);
    this.windFilter.frequency.setTargetAtTime(500 + speedKt * 6, t, 0.2);
  }

  blip(freq, dur = 0.16, gain = 0.14, type = "sine") {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(gain, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    osc.connect(g).connect(this.master);
    osc.start();
    osc.stop(ctx.currentTime + dur);
  }

  ringChime() { this.blip(880, 0.22); setTimeout(() => this.blip(1318, 0.3), 90); }
  dropThunk() { this.blip(140, 0.25, 0.2, "triangle"); }
  radioSquelch() { this.blip(1560, 0.06, 0.06, "square"); setTimeout(() => this.blip(1180, 0.08, 0.06, "square"), 80); }
  stallHorn() { this.blip(392, 0.28, 0.1, "square"); }
  splash() { this.blip(220, 0.4, 0.16, "triangle"); }
  thunder() { this.blip(58, 1.1, 0.24, "sawtooth"); }
}
