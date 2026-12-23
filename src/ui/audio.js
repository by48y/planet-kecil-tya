/**
 * Cozy Procedural Web Audio Synthesizer:
 * - Soft tiny tap/squeak chibi footsteps while Tya walks
 * - Melodic text-following cute chirp/blip voice stream while Tya speaks (synced with mouth movement)
 * - Cute jump, happy, plant, water, eat, pet, and rocket travel SFX
 * - Strictly waits for first user gesture before creating/starting AudioContext (browser autoplay compliant)
 * - Mute button silences 100% of audio immediately
 */
export function createCozyAudio() {
  let ctx = null;
  let masterGain = null;
  let enabled = true;
  let userHasInteracted = false;
  let musicTimer = 1.6;
  let currentScale = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25];
  let isNight = false;
  let speechTimers = [];

  function clearSpeechStream() {
    for (const id of speechTimers) clearTimeout(id);
    speechTimers = [];
  }

  function ensureContext() {
    if (!enabled || !userHasInteracted) return null;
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

  function playTone(freq, duration = 0.3, type = 'sine', volume = 0.2, delaySec = 0, slideToFreq = null) {
    const c = ensureContext();
    if (!c || c.state !== 'running') return;

    const now = c.currentTime + delaySec;
    const osc = c.createOscillator();
    const gain = c.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(40, freq), now);
    if (slideToFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideToFreq), now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0008, volume), now + Math.min(0.02, duration * 0.35));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(masterGain);

    osc.start(now);
    osc.stop(now + duration + 0.025);
  }

  function playSfx(kind, variant = 0) {
    if (!enabled || !userHasInteracted) return;
    const c = ensureContext();
    if (!c || c.state !== 'running') return;

    if (kind === 'step') {
      // Soft tiny chibi shoe tap-squeak — gentle, low-volume, alternating left/right pitch
      const startF = variant % 2 === 0 ? 330 : 375;
      playTone(startF, 0.048, 'triangle', 0.058, 0, startF * 0.58);
      if (variant % 3 === 0) {
        playTone(790 + (variant % 2) * 60, 0.028, 'sine', 0.022, 0.008, 920);
      }
    } else if (kind === 'jump') {
      // Cute bouncy chibi hop boing!
      playTone(300, 0.14, 'sine', 0.16, 0, 640);
      playTone(660, 0.09, 'triangle', 0.09, 0.09, 780);
    } else if (kind === 'happy') {
      // Cheerful sparkling 3-note chime
      playTone(523.25, 0.13, 'triangle', 0.16, 0);
      playTone(659.25, 0.14, 'triangle', 0.17, 0.07);
      playTone(880.0, 0.24, 'sine', 0.19, 0.14);
    } else if (kind === 'plant') {
      // Soft earth pop + blooming sprout arpeggio
      playTone(220, 0.07, 'triangle', 0.14, 0, 140);
      playTone(392.0, 0.18, 'triangle', 0.2, 0.06);
      playTone(493.88, 0.2, 'triangle', 0.21, 0.14);
      playTone(659.25, 0.34, 'sine', 0.24, 0.22);
    } else if (kind === 'water') {
      for (let i = 0; i < 4; i++) {
        const f = 520 + i * 90 + Math.random() * 45;
        playTone(f, 0.13, 'sine', 0.12, i * 0.075, f * 1.18);
      }
    } else if (kind === 'eat') {
      playTone(480, 0.09, 'triangle', 0.18, 0, 590);
      playTone(540, 0.09, 'triangle', 0.18, 0.11, 680);
      playTone(783.99, 0.22, 'sine', 0.2, 0.22);
    } else if (kind === 'pet') {
      playTone(587.33, 0.2, 'sine', 0.19, 0, 659.25);
      playTone(880.0, 0.34, 'sine', 0.21, 0.09);
    } else if (kind === 'play') {
      playTone(523.25, 0.12, 'triangle', 0.17, 0);
      playTone(659.25, 0.12, 'triangle', 0.18, 0.075);
      playTone(783.99, 0.24, 'sine', 0.2, 0.15);
    } else if (kind === 'rocket') {
      // Magical mini-rocket launch sweep + twinkling stars + soft landing chime
      playTone(210, 0.92, 'sine', 0.2, 0, 780);
      playTone(523.25, 0.14, 'triangle', 0.13, 0.18);
      playTone(659.25, 0.14, 'triangle', 0.14, 0.32);
      playTone(783.99, 0.18, 'triangle', 0.15, 0.46);
      playTone(1046.5, 0.28, 'sine', 0.16, 0.62);
    } else {
      playTone(659.25, 0.18, 'sine', 0.16, 0);
    }
  }

  /**
   * Plays cute short chibi chirps/blips following the syllables of Tya's text,
   * calling `onSyllable()` on each blip so Tya's mouth animates in tight sync!
   */
  function playSpeechStream(text, onSyllable = null) {
    clearSpeechStream();
    if (!text) return;

    const clean = text.replace(/<[^>]*>/g, '').replace(/\*/g, '').trim();
    const tokens = clean.split(/\s+/).filter(Boolean).slice(0, 15);
    const vowelPitches = { a: 660, i: 770, u: 590, e: 695, o: 620 };
    const isQuestion = clean.endsWith('?');
    const isExclaim = clean.includes('!') || clean.includes('~');

    tokens.forEach((word, idx) => {
      const delayMs = idx * 88;
      const tid = setTimeout(() => {
        onSyllable?.(0.75 + (idx % 3) * 0.15);
        if (!enabled || !userHasInteracted) return;

        const matchV = word.toLowerCase().match(/[aiueo]/);
        const baseFreq = matchV ? vowelPitches[matchV[0]] : 650;
        const inflection =
          isQuestion && idx >= tokens.length - 2
            ? 1.16
            : isExclaim && idx === 0
            ? 1.1
            : 0.96 + ((idx * 37) % 11) * 0.012;
        const f = baseFreq * inflection;
        playTone(f, 0.056, 'sine', 0.088, 0, f * 1.12);
      }, delayMs);
      speechTimers.push(tid);
    });
  }

  function setMood({ scale, night }) {
    if (Array.isArray(scale) && scale.length > 0) currentScale = scale;
    isNight = Boolean(night);
  }

  function toggle() {
    userHasInteracted = true;
    enabled = !enabled;
    if (enabled) {
      ensureContext();
      playSfx('happy');
    } else {
      clearSpeechStream();
      if (ctx && ctx.state === 'running') {
        ctx.suspend().catch(() => {});
      }
    }
    return enabled;
  }

  function unlock() {
    userHasInteracted = true;
    if (enabled) ensureContext();
  }

  function update(dt) {
    if (!enabled || !userHasInteracted || !ctx || ctx.state !== 'running') return;
    musicTimer -= dt;
    if (musicTimer <= 0) {
      musicTimer = (isNight ? 2.6 : 1.9) + Math.random() * 1.6;
      const note = currentScale[Math.floor(Math.random() * currentScale.length)];
      const octave = isNight && Math.random() < 0.5 ? 0.5 : 1.0;
      playTone(note * octave, isNight ? 1.35 : 0.95, 'sine', isNight ? 0.052 : 0.068, 0);
      if (Math.random() < 0.32) {
        const harmony =
          currentScale[(Math.floor(Math.random() * currentScale.length) + 2) % currentScale.length];
        playTone(harmony, 1.05, 'sine', 0.038, 0.22);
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
    playSpeechStream,
    update,
  };
}
