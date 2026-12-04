// Tiny synthesized sound effects, made with the Web Audio API — no audio
// files, no network. Created lazily on the first user gesture, so the game
// stays silent until the captain starts playing.

let context = null;

/** Creates (or returns) the shared audio context, after a user gesture. */
export function ensureAudio() {
  if (context === null) {
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      context = new AudioContextClass();
    } catch {
      context = null;
    }
  }
  if (context !== null && context.state === 'suspended') context.resume();
  return context;
}

/** Plays one short tone: frequency, duration, shape and volume. */
function tone(freq, duration, type, volume, when = 0) {
  const ctx = ensureAudio();
  if (ctx === null) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0, ctx.currentTime + when);
  gain.gain.linearRampToValueAtTime(volume, ctx.currentTime + when + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + when + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(ctx.currentTime + when);
  osc.stop(ctx.currentTime + when + duration + 0.05);
}

/** The scan ping: a soft two-note chirp. */
export function playScan() {
  tone(880, 0.18, 'sine', 0.12);
  tone(1318, 0.22, 'sine', 0.08, 0.09);
}

/** The relic chime: a rising three-note arpeggio. */
export function playRelic() {
  tone(523, 0.16, 'triangle', 0.14);
  tone(659, 0.16, 'triangle', 0.14, 0.1);
  tone(784, 0.3, 'triangle', 0.16, 0.2);
}

/** The salvage clink: a short metallic tick. */
export function playSalvage() {
  tone(1200, 0.08, 'square', 0.05);
  tone(900, 0.12, 'square', 0.05, 0.06);
}

/** The collision thud: a low warning buzz. */
export function playHit() {
  tone(140, 0.25, 'sawtooth', 0.16);
}

/** The docking chime: a warm two-note welcome. */
export function playDock() {
  tone(392, 0.2, 'sine', 0.12);
  tone(587, 0.3, 'sine', 0.1, 0.12);
}

/** The victory fanfare: four rising notes. */
export function playWin() {
  [523, 659, 784, 1046].forEach((freq, i) => tone(freq, 0.28, 'triangle', 0.14, i * 0.12));
}
