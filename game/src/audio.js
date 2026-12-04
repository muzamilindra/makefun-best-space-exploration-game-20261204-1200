// Starlight Survey — tiny WebAudio blips, generated in code, no assets.
// Everything is guarded: if audio is unavailable the game stays silent.
let ctx = null;

function audioCtx() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  } catch {
    return null;
  }
  return ctx;
}

function blip(freq, dur, type, vol, slideTo) {
  try {
    const ac = audioCtx();
    if (!ac || ac.state === 'suspended') return;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, ac.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
    gain.gain.setValueAtTime(vol || 0.08, ac.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + dur + 0.02);
  } catch {
    // Silence is fine.
  }
}

export function unlockAudio() {
  try {
    const ac = audioCtx();
    if (ac && ac.state === 'suspended') ac.resume();
  } catch {
    // Ignore.
  }
}

export const sfx = {
  scan() { blip(880, 0.35, 'sine', 0.09, 1760); },
  collect() { blip(523, 0.12, 'triangle', 0.1); setTimeout(() => blip(784, 0.18, 'triangle', 0.1), 90); },
  sell() { blip(392, 0.1, 'triangle', 0.1); setTimeout(() => blip(523, 0.1, 'triangle', 0.1), 80); setTimeout(() => blip(659, 0.22, 'triangle', 0.1), 160); },
  damage() { blip(160, 0.3, 'sawtooth', 0.12, 70); },
  dock() { blip(220, 0.15, 'sine', 0.1, 330); },
  win() { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => blip(f, 0.25, 'triangle', 0.1), i * 120)); },
  thrust() { blip(90, 0.08, 'sine', 0.02, 130); },
};
