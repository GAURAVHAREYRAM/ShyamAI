/**
 * Offline-Ready Ambient Focus Soundscapes (100% Web Audio API — Zero External Files / Zero Data)
 * Modes: 'off' | 'brown' (Deep Reading/Maths) | 'rain' (Soft Rain) | 'hum' (Warm Binaural Focus)
 */

class AmbientAudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.activeNodes = [];
    this.mode = 'off';
    this.volume = 0.35; // 0..1
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.0001;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  stopNodes() {
    for (const node of this.activeNodes) {
      try {
        if (typeof node.stop === 'function') node.stop();
        if (typeof node.disconnect === 'function') node.disconnect();
      } catch {}
    }
    this.activeNodes = [];
  }

  setMode(nextMode = 'off') {
    if (nextMode === this.mode && this.activeNodes.length) return;
    this.mode = nextMode;

    if (nextMode === 'off') {
      if (this.ctx && this.masterGain) {
        const now = this.ctx.currentTime;
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setTargetAtTime(0.0001, now, 0.08);
      }
      setTimeout(() => {
        if (this.mode === 'off') this.stopNodes();
      }, 280);
      return;
    }

    const ctx = this.ensureContext();
    if (!ctx) return;
    this.stopNodes();

    const now = ctx.currentTime;

    if (nextMode === 'brown' || nextMode === 'rain') {
      // 3-second seamless noise buffer
      const length = ctx.sampleRate * 3;
      const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const out = buffer.getChannelData(ch);
        if (nextMode === 'brown') {
          let last = 0;
          for (let i = 0; i < length; i++) {
            const white = Math.random() * 2 - 1;
            last = (last + 0.022 * white) / 1.022;
            out[i] = last * 3.2;
          }
        } else {
          // Pink-ish rain noise (Paul Kellet's filter)
          let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
          for (let i = 0; i < length; i++) {
            const w = Math.random() * 2 - 1;
            b0 = 0.99886 * b0 + w * 0.0555179;
            b1 = 0.99332 * b1 + w * 0.0750759;
            b2 = 0.96900 * b2 + w * 0.1538520;
            b3 = 0.86650 * b3 + w * 0.3104856;
            b4 = 0.55000 * b4 + w * 0.5329522;
            b5 = -0.7616 * b5 - w * 0.0168980;
            out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.06;
            b6 = w * 0.115926;
          }
        }
      }
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;

      const filter = ctx.createBiquadFilter();
      if (nextMode === 'brown') {
        filter.type = 'lowpass';
        filter.frequency.value = 340;
      } else {
        filter.type = 'bandpass';
        filter.frequency.value = 1150;
        filter.Q.value = 0.55;
      }

      src.connect(filter);
      filter.connect(this.masterGain);
      src.start(now);
      this.activeNodes.push(src, filter);
    } else if (nextMode === 'hum') {
      // Soft warm binaural drone (144 Hz L / 148 Hz R = 4 Hz gentle theta focus hum)
      const merger = ctx.createChannelMerger(2);
      const oscL = ctx.createOscillator();
      const oscR = ctx.createOscillator();
      const oscSub = ctx.createOscillator();
      const gainL = ctx.createGain();
      const gainR = ctx.createGain();
      const gainSub = ctx.createGain();

      oscL.type = 'sine';
      oscR.type = 'sine';
      oscSub.type = 'triangle';
      oscL.frequency.value = 144;
      oscR.frequency.value = 148;
      oscSub.frequency.value = 72;

      gainL.gain.value = 0.22;
      gainR.gain.value = 0.22;
      gainSub.gain.value = 0.10;

      const lpf = ctx.createBiquadFilter();
      lpf.type = 'lowpass';
      lpf.frequency.value = 260;

      oscL.connect(gainL);
      oscR.connect(gainR);
      oscSub.connect(gainSub);
      gainL.connect(merger, 0, 0);
      gainR.connect(merger, 0, 1);
      gainSub.connect(merger, 0, 0);
      gainSub.connect(merger, 0, 1);
      merger.connect(lpf);
      lpf.connect(this.masterGain);

      oscL.start(now);
      oscR.start(now);
      oscSub.start(now);
      this.activeNodes.push(oscL, oscR, oscSub, gainL, gainR, gainSub, merger, lpf);
    }

    this.applyVolume();
  }

  setVolume(val) {
    this.volume = Math.max(0.02, Math.min(1, Number(val) || 0.35));
    this.applyVolume();
  }

  applyVolume() {
    if (!this.ctx || !this.masterGain || this.mode === 'off') return;
    const now = this.ctx.currentTime;
    const target = this.volume * (this.mode === 'brown' ? 0.55 : this.mode === 'rain' ? 0.72 : 0.32);
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(target, now, 0.12);
  }
}

export const ambientAudio = new AmbientAudioEngine();
