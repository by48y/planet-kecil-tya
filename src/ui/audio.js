/**
 * Cozy Procedural Web Audio Synthesizer (Music-Box Ambient + Cute Chibi SFX).
 * Zero external audio downloads required; unlocks cleanly on first user gesture.
 */
export function createCozyAudio() {
  let ctx = null;
  let masterGain = null;
  let enabled = true;
  let musicTimer = 1.2;
  let currentScale = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25];
  let isNight = false;

  function ensureContext() {
    if (!enabled) return null;
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
      masterGain = ctx.createGain();
      masterGain.gain.value = 0.28;
      masterGain.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function playTone(freq, duration = 0.35, type = 'sine', volume = 0.22, delaySec = 0) {
    const c = ensureContext();
    if (!c || c.state !== 'running') return;

    const now = c.currentTime + delaySec;
    const osc = c.createOscillator();
    const gain = c.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.001, volume), now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(masterGain);

    osc.start(now);
    osc.stop(now + duration + 0.03);
  }

  function playSfx(kind) {
    if (!enabled) return;
    const c = ensureContext();
    if (!c) return;

    if (kind === 'plant') {
      playTone(392.0, 0.22, 'triangle', 0.22, 0);
      playTone(493.88, 0.24, 'triangle', 0.24, 0.09);
      playTone(659.25, 0.38, 'sine', 0.26, 0.18);
    } else if (kind === 'water') {
      for (let i = 0; i < 4; i++) {
        playTone(520 + i * 95 + Math.random() * 40, 0.16, 'sine', 0.13, i * 0.08);
      }
    } else if (kind === 'eat') {
      playTone(523.25, 0.18, 'triangle', 0.22, 0);
      playTone(659.25, 0.26, 'sine', 0.24, 0.11);
    } else if (kind === 'pet') {
      playTone(587.33, 0.25, 'sine', 0.22, 0);
      playTone(783.99, 0.42, 'sine', 0.24, 0.1);
    } else if (kind === 'play') {
      playTone(523.25, 0.15, 'triangle', 0.2, 0);
      playTone(659.25, 0.15, 'triangle', 0.2, 0.08);
      playTone(783.99, 0.28, 'sine', 0.22, 0.16);
    } else if (kind === 'speak') {
      // Soft cute chibi voice syllables
      const base = 540 + Math.random() * 120;
      playTone(base, 0.11, 'sine', 0.13, 0);
      playTone(base * 1.15, 0.11, 'sine', 0.13, 0.09);
      playTone(base * 1.05, 0.13, 'sine', 0.11, 0.18);
    } else if (kind === 'rocket') {
      if (c.state !== 'running') return;
      const now = c.currentTime;
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(740, now + 0.95);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.22, now + 0.15);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.15);
      osc.connect(gain);
      gain.connect(masterGain);
      osc.start(now);
      osc.stop(now + 1.2);
    } else {
      playTone(659.25, 0.22, 'sine', 0.18, 0);
    }
  }

  function setMood({ scale, night }) {
    if (Array.isArray(scale) && scale.length > 0) currentScale = scale;
    isNight = Boolean(night);
  }

  function toggle() {
    enabled = !enabled;
    if (enabled) {
      ensureContext();
      playSfx('chime');
    } else if (ctx && ctx.state === 'running') {
      ctx.suspend().catch(() => {});
    }
    return enabled;
  }

  function unlock() {
    if (enabled) ensureContext();
  }

  function update(dt) {
    if (!enabled || !ctx || ctx.state !== 'running') return;
    musicTimer -= dt;
    if (musicTimer <= 0) {
      musicTimer = (isNight ? 2.4 : 1.75) + Math.random() * 1.6;
      const note = currentScale[Math.floor(Math.random() * currentScale.length)];
      const octave = isNight && Math.random() < 0.5 ? 0.5 : 1.0;
      playTone(note * octave, isNight ? 1.35 : 0.95, 'sine', isNight ? 0.065 : 0.085, 0);
      if (Math.random() < 0.35) {
        const harmony = currentScale[(Math.floor(Math.random() * currentScale.length) + 2) % currentScale.length];
        playTone(harmony * 1.0, 1.1, 'sine', 0.045, 0.22);
      }
    }
  }

  return {
    get enabled() {
      return enabled;
    },
    unlock,
    toggle,
    setMood,
    playSfx,
    update,
  };
}
