// Contraption Yard — synthesised sound effects with plain WebAudio: no
// audio files, nothing fetched. The context starts on the first user
// gesture; every call before that is a silent no-op.
let ctx = null;
let muted = false;
let humOsc = null;
let humGain = null;

export function ensureAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return;
  }
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    ctx = new AC();
  } catch {
    ctx = null;
  }
}

export function setMuted(value) {
  muted = value;
  if (humGain) humGain.gain.value = 0;
}

export function isMuted() {
  return muted;
}

function tone(freq, dur, type, vol, slideTo) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g);
  g.connect(ctx.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function noise(dur, vol, lowpass) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowpass;
  const g = ctx.createGain();
  g.gain.value = vol;
  src.connect(filter);
  filter.connect(g);
  g.connect(ctx.destination);
  src.start(t);
}

export function playClick() {
  tone(660, 0.06, 'square', 0.08, 520);
}

export function playThud(strength) {
  noise(0.12, 0.12 + strength * 0.25, 300 + strength * 500);
  tone(90, 0.14, 'sine', 0.15 + strength * 0.25, 45);
}

export function playBreak() {
  noise(0.18, 0.3, 1800);
  tone(320, 0.1, 'sawtooth', 0.08, 90);
}

export function playCreak() {
  tone(140 + Math.random() * 60, 0.25, 'sawtooth', 0.03, 90);
}

export function playWin() {
  const notes = [523, 659, 784, 1047];
  notes.forEach((f, i) => {
    setTimeout(() => tone(f, 0.35, 'triangle', 0.16), i * 110);
  });
}

export function playLose() {
  tone(220, 0.5, 'sawtooth', 0.1, 70);
}

/** Continuous motor hum, level 0..1, following the fastest motor. */
export function setMotorHum(level) {
  if (!ctx || muted) {
    if (humGain) humGain.gain.value = 0;
    return;
  }
  if (!humOsc) {
    humOsc = ctx.createOscillator();
    humOsc.type = 'sawtooth';
    humOsc.frequency.value = 70;
    humGain = ctx.createGain();
    humGain.gain.value = 0;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 320;
    humOsc.connect(filter);
    filter.connect(humGain);
    humGain.connect(ctx.destination);
    humOsc.start();
  }
  humOsc.frequency.value = 60 + level * 90;
  humGain.gain.setTargetAtTime(level * 0.05, ctx.currentTime, 0.1);
}
