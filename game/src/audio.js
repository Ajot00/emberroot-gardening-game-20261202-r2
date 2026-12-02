// audio.js — EMBERROOT R2. WebAudio synthesis only: no audio files, no
// network. Plant plip, water splash, harvest chime, pest squish, day-end
// arpeggio, gentle night pad. Mute toggle (M). Silent when no AudioContext.
export function makeAudio() {
  return { ctx: null, muted: false, padOn: false };
}

function ensure(audio) {
  if (audio.ctx) return audio.ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    audio.ctx = new AC();
    return audio.ctx;
  } catch (e) {
    return null;
  }
}

function tone(audio, freq, dur, type, vol, when) {
  if (audio.muted) return;
  const ctx = ensure(audio);
  if (!ctx) return;
  try {
    const t0 = ctx.currentTime + (when || 0);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    gain.gain.setValueAtTime(vol || 0.12, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  } catch (e) { /* audio is best-effort */ }
}

export function sfx(audio, name) {
  if (!audio || audio.muted) return;
  if (name === 'plant') tone(audio, 520, 0.09, 'triangle', 0.14);
  else if (name === 'till') tone(audio, 180, 0.08, 'square', 0.08);
  else if (name === 'water') { tone(audio, 900, 0.12, 'sine', 0.08); tone(audio, 620, 0.16, 'sine', 0.07, 0.06); }
  else if (name === 'harvest') { tone(audio, 660, 0.1, 'sine', 0.14); tone(audio, 880, 0.14, 'sine', 0.14, 0.08); tone(audio, 1320, 0.18, 'sine', 0.1, 0.16); }
  else if (name === 'coin') { tone(audio, 990, 0.08, 'sine', 0.1); tone(audio, 1320, 0.12, 'sine', 0.1, 0.07); }
  else if (name === 'pest') tone(audio, 220, 0.12, 'sawtooth', 0.1);
  else if (name === 'whack') { tone(audio, 300, 0.06, 'square', 0.12); tone(audio, 150, 0.1, 'square', 0.1, 0.04); }
  else if (name === 'sleep') { tone(audio, 440, 0.2, 'sine', 0.1); tone(audio, 554, 0.2, 'sine', 0.1, 0.15); tone(audio, 659, 0.3, 'sine', 0.1, 0.3); }
  else if (name === 'buy') tone(audio, 740, 0.08, 'triangle', 0.1);
  else if (name === 'error') tone(audio, 140, 0.15, 'square', 0.07);
  else if (name === 'contract') { tone(audio, 523, 0.12, 'sine', 0.12); tone(audio, 659, 0.12, 'sine', 0.12, 0.1); tone(audio, 784, 0.2, 'sine', 0.12, 0.2); }
}

export function toggleMute(audio) {
  audio.muted = !audio.muted;
  return audio.muted;
}
