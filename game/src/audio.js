// Farlight Survey — synthesised sound effects with WebAudio.
// No audio files: every sound is an oscillator shaped in code.

export function createAudio() {
  return {
    context: null,
    muted: false,
    humNodes: null,
  };
}

// Lazily create the AudioContext on the first user gesture.
export function ensureAudioContext(audio) {
  if (!audio.context) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return null;
    audio.context = new AudioContextClass();
  }
  if (audio.context.state === 'suspended') audio.context.resume();
  return audio.context;
}

// A short tone: frequency slides from `fromHz` to `toHz` over `seconds`.
function playTone(audio, fromHz, toHz, seconds, type, volume) {
  if (audio.muted) return;
  const context = ensureAudioContext(audio);
  if (!context) return;
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(fromHz, context.currentTime);
  oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, toHz), context.currentTime + seconds);
  gain.gain.setValueAtTime(volume, context.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + seconds);
  oscillator.connect(gain);
  gain.connect(context.destination);
  oscillator.start();
  oscillator.stop(context.currentTime + seconds);
}

// The scan ping: a bright two-note chime.
export function playScanPing(audio) {
  playTone(audio, 880, 880, 0.18, 'sine', 0.18);
  setTimeout(() => playTone(audio, 1320, 1320, 0.3, 'sine', 0.14), 90);
}

// The survey-complete chime: three rising notes.
export function playSurveyChime(audio) {
  playTone(audio, 523, 523, 0.16, 'triangle', 0.16);
  setTimeout(() => playTone(audio, 659, 659, 0.16, 'triangle', 0.16), 110);
  setTimeout(() => playTone(audio, 784, 784, 0.3, 'triangle', 0.18), 220);
}

// A low thud for an asteroid hit.
export function playHitThud(audio) {
  playTone(audio, 160, 55, 0.25, 'sawtooth', 0.2);
}

// A soft warning blip when fuel runs low or the star burns the hull.
export function playWarningBlip(audio) {
  playTone(audio, 440, 330, 0.12, 'square', 0.08);
}

// A rising fanfare for Survey Complete.
export function playVictoryFanfare(audio) {
  const notes = [523, 659, 784, 1047];
  notes.forEach((note, i) => {
    setTimeout(() => playTone(audio, note, note, 0.35, 'triangle', 0.16), i * 140);
  });
}

// The engine hum while thrusting: a quiet sawtooth held open, stopped after.
export function startEngineHum(audio) {
  if (audio.muted || audio.humNodes) return;
  const context = ensureAudioContext(audio);
  if (!context) return;
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = 'sawtooth';
  oscillator.frequency.setValueAtTime(72, context.currentTime);
  gain.gain.setValueAtTime(0.045, context.currentTime);
  const filter = context.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(320, context.currentTime);
  oscillator.connect(filter);
  filter.connect(gain);
  gain.connect(context.destination);
  oscillator.start();
  audio.humNodes = { oscillator, gain };
}

export function stopEngineHum(audio) {
  if (!audio.humNodes) return;
  const { oscillator, gain } = audio.humNodes;
  try {
    gain.gain.setValueAtTime(gain.gain.value, audio.context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, audio.context.currentTime + 0.12);
    oscillator.stop(audio.context.currentTime + 0.15);
  } catch (error) {
    // The context may already be closed; silence is fine.
  }
  audio.humNodes = null;
}

// Mute everything at once; stopping the hum too.
export function setMuted(audio, muted) {
  audio.muted = muted;
  if (muted) stopEngineHum(audio);
}
