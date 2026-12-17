// 纯代码合成音效（Web Audio API）：环境长音、风噪、施法、击打、回复、胜利。
export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.ambientStarted = false;
    this.volume = 0.5;
  }

  ensure() {
    if (this.ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : this.volume;
      this.master.connect(this.ctx.destination);
      // 简易混响（反馈延迟）
      this.delay = this.ctx.createDelay(0.6);
      this.delay.delayTime.value = 0.21;
      this.fb = this.ctx.createGain(); this.fb.gain.value = 0.28;
      this.wet = this.ctx.createGain(); this.wet.gain.value = 0.22;
      this.delay.connect(this.fb); this.fb.connect(this.delay); this.delay.connect(this.wet); this.wet.connect(this.master);
      return true;
    } catch (e) { this.ctx = null; return false; }
  }

  unlock() {
    if (!this.ensure()) return;
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  }

  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.setTargetAtTime(m ? 0 : this.volume, this.ctx.currentTime, 0.05);
  }

  _env(gainNode, t0, attack, dur, peak) {
    gainNode.gain.cancelScheduledValues(t0);
    gainNode.gain.setValueAtTime(0.0001, t0);
    gainNode.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t0 + attack);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  }

  tone({ freq = 440, to = null, type = 'sine', dur = 0.3, gain = 0.2, attack = 0.01, delay = 0, wet = 0.5, detune = 0 }) {
    if (!this.ensure() || this.muted) return;
    const c = this.ctx, t0 = c.currentTime + delay;
    const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t0); o.detune.value = detune;
    if (to != null) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t0 + dur);
    const g = c.createGain();
    this._env(g, t0, attack, dur, gain);
    o.connect(g); g.connect(this.master);
    if (wet > 0) { const w = c.createGain(); w.gain.value = wet; g.connect(w); w.connect(this.delay); }
    o.start(t0); o.stop(t0 + dur + 0.05);
  }

  noise({ dur = 0.3, gain = 0.2, type = 'lowpass', freq = 1200, freqTo = null, q = 0.8, delay = 0, wet = 0.3 }) {
    if (!this.ensure() || this.muted) return;
    const c = this.ctx, t0 = c.currentTime + delay;
    const len = Math.max(1, Math.floor(c.sampleRate * dur));
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource(); src.buffer = buf;
    const f = c.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(freq, t0);
    if (freqTo != null) f.frequency.exponentialRampToValueAtTime(Math.max(30, freqTo), t0 + dur);
    const g = c.createGain(); this._env(g, t0, 0.012, dur, gain);
    src.connect(f); f.connect(g); g.connect(this.master);
    if (wet > 0) { const w = c.createGain(); w.gain.value = wet; g.connect(w); w.connect(this.delay); }
    src.start(t0); src.stop(t0 + dur + 0.05);
  }

  startAmbient() {
    if (this.ambientStarted || !this.ensure()) return;
    this.ambientStarted = true;
    const c = this.ctx;
    const g = c.createGain(); g.gain.value = 0.0001; g.connect(this.master);
    g.gain.setTargetAtTime(0.085, c.currentTime, 2.5);
    // 空灵长音：D2 + A2 + F3 微失谐
    const notes = [[73.42, 'sine', 0.55, -4], [110.0, 'triangle', 0.3, 5], [174.61, 'sine', 0.16, -7], [220.0, 'sine', 0.1, 9]];
    const lfo = c.createOscillator(); lfo.frequency.value = 0.08;
    const lfoG = c.createGain(); lfoG.gain.value = 0.025; lfo.connect(lfoG); lfoG.connect(g.gain); lfo.start();
    for (const [freq, type, vol, det] of notes) {
      const o = c.createOscillator(); o.type = type; o.frequency.value = freq; o.detune.value = det;
      const og = c.createGain(); og.gain.value = vol;
      const flt = c.createBiquadFilter(); flt.type = 'lowpass'; flt.frequency.value = 520; flt.Q.value = 0.5;
      // 缓慢起伏
      const slow = c.createOscillator(); slow.frequency.value = 0.05 + Math.random() * 0.05;
      const slowG = c.createGain(); slowG.gain.value = vol * 0.35; slow.connect(slowG); slowG.connect(og.gain); slow.start();
      o.connect(flt); flt.connect(og); og.connect(g); o.start();
    }
    // 风声
    const len = c.sampleRate * 4;
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource(); src.buffer = buf; src.loop = true;
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 420; f.Q.value = 0.6;
    const ng = c.createGain(); ng.gain.value = 0.05;
    const wl = c.createOscillator(); wl.frequency.value = 0.07;
    const wlg = c.createGain(); wlg.gain.value = 180; wl.connect(wlg); wlg.connect(f.frequency); wl.start();
    src.connect(f); f.connect(ng); ng.connect(g); src.start();
    this.ambientGain = g;
  }

  ui() { this.tone({ freq: 720, to: 940, type: 'sine', dur: 0.09, gain: 0.07, wet: 0.2 }); }
  hover() { this.tone({ freq: 1100, type: 'sine', dur: 0.04, gain: 0.025, wet: 0 }); }
  cast(kind = 'normal') {
    const big = kind === 'ultimate';
    this.noise({ dur: big ? 0.8 : 0.45, gain: big ? 0.22 : 0.13, type: 'bandpass', freq: 320, freqTo: big ? 2600 : 1600, q: 1.1, wet: 0.5 });
    this.tone({ freq: big ? 86 : 150, to: big ? 320 : 460, type: 'sawtooth', dur: big ? 0.75 : 0.42, gain: big ? 0.12 : 0.07, wet: 0.5 });
    if (big) this.tone({ freq: 440, to: 880, type: 'sine', dur: 0.8, gain: 0.06, delay: 0.1, wet: 0.7 });
  }
  hit(crit = false) {
    this.tone({ freq: crit ? 150 : 120, to: 38, type: 'sine', dur: crit ? 0.5 : 0.32, gain: crit ? 0.5 : 0.34, wet: 0.35 });
    this.noise({ dur: crit ? 0.42 : 0.24, gain: crit ? 0.34 : 0.22, type: 'lowpass', freq: crit ? 4200 : 2600, freqTo: 240, q: 0.8, wet: 0.35 });
    if (crit) {
      this.tone({ freq: 1320, type: 'triangle', dur: 0.3, gain: 0.12, delay: 0.02, wet: 0.8 });
      this.tone({ freq: 1760, type: 'sine', dur: 0.42, gain: 0.08, delay: 0.05, wet: 0.9 });
    }
  }
  heal() {
    [784, 988, 1175, 1568].forEach((f, i) => this.tone({ freq: f, type: 'sine', dur: 0.45, gain: 0.08, delay: i * 0.075, wet: 0.8 }));
  }
  buff() {
    [523, 659, 784, 1046].forEach((f, i) => this.tone({ freq: f, to: f * 1.01, type: 'triangle', dur: 0.35, gain: 0.08, delay: i * 0.06, wet: 0.7 }));
  }
  status() {
    this.tone({ freq: 360, to: 240, type: 'triangle', dur: 0.35, gain: 0.1, wet: 0.6 });
    this.tone({ freq: 380, to: 250, type: 'triangle', dur: 0.35, gain: 0.07, delay: 0.08, wet: 0.6 });
  }
  miss() { this.noise({ dur: 0.26, gain: 0.08, type: 'highpass', freq: 1800, freqTo: 700, q: 0.6, wet: 0.2 }); }
  faint() {
    this.tone({ freq: 220, to: 55, type: 'sawtooth', dur: 0.9, gain: 0.12, wet: 0.6 });
    this.noise({ dur: 0.7, gain: 0.16, type: 'lowpass', freq: 900, freqTo: 90, q: 0.6, wet: 0.4 });
  }
  victory() {
    const seq = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568];
    seq.forEach((f, i) => this.tone({ freq: f, type: 'triangle', dur: 1.5 - i * 0.08, gain: 0.095, delay: i * 0.12, wet: 0.8 }));
    this.tone({ freq: 130.8, type: 'sine', dur: 2.2, gain: 0.14, delay: 0.1, wet: 0.2 });
  }
  defeat() {
    [392, 349.2, 293.7, 220].forEach((f, i) => this.tone({ freq: f, to: f * 0.94, type: 'sine', dur: 1.2, gain: 0.1, delay: i * 0.22, wet: 0.8 }));
  }
}
