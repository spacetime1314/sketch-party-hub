const MUTE_KEY = 'sketch_party_sfx_muted';

class SoundFX {
  constructor() {
    this.ctx = null;
    this.muted = false;
    try {
      this.muted = localStorage.getItem(MUTE_KEY) === '1';
    } catch {
      this.muted = false;
    }
  }

  isMuted() {
    return this.muted;
  }

  setMuted(val) {
    this.muted = Boolean(val);
    try {
      localStorage.setItem(MUTE_KEY, this.muted ? '1' : '0');
    } catch {
      // ignore
    }
  }

  ensureCtx() {
    if (this.muted) return null;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      if (!this.ctx) this.ctx = new AudioCtx();
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return this.ctx;
    } catch {
      return null;
    }
  }

  tone(freq, duration = 0.12, type = 'sine', gainVal = 0.08, delay = 0) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(gainVal, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playDice() {
    [220, 310, 260, 420, 520].forEach((f, idx) => {
      this.tone(f, 0.05, 'triangle', 0.06, idx * 0.045);
    });
  }

  playCoin() {
    this.tone(987.77, 0.09, 'sine', 0.07, 0);
    this.tone(1318.5, 0.18, 'sine', 0.07, 0.08);
  }

  playSuccess() {
    this.tone(523.25, 0.1, 'sine', 0.07, 0);
    this.tone(659.25, 0.1, 'sine', 0.07, 0.08);
    this.tone(783.99, 0.16, 'sine', 0.08, 0.16);
  }

  playAlert() {
    this.tone(330, 0.12, 'triangle', 0.07, 0);
    this.tone(246.94, 0.18, 'triangle', 0.07, 0.1);
  }

  playVictory() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
      this.tone(f, 0.22, 'triangle', 0.08, idx * 0.1);
    });
  }
}

export const sfx = new SoundFX();
