// Contraption Yard — boot and the one loop. Input is read every frame, the
// world advances in fixed 1/60 s steps, and the renderer paints what is
// there. Screens: title, build, play, win, lose.
//
// ?seed=N fixes the cloud drift and scene randomness. ?shot=build|collapse|
// toolbar|result (with &seed=N) stages that scene instead of running the
// loop, paints it twice and sets window.__shotReady for a screenshot.
import { CHALLENGES, STORAGE_BEST, TOOLS } from './config.js';
import { createRandom } from './random.js';
import { createWorld, resetChallenge, setupChallenge, stepWorld, maxStress } from './world.js';
import { createRenderer, draw } from './render.js';
import { createInput } from './input.js';
import { ensureAudio, playBreak, playCreak, playLose, playThud, playWin, setMotorHum, setMuted, isMuted } from './audio.js';
import { stageShot } from './shots.js';

const STEP = 1 / 60;
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

const toolbar = document.getElementById('toolbar');
const toolButtons = {};
for (const tool of TOOLS) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'tool';
  b.dataset.tool = tool.id;
  b.title = `${tool.label} (${tool.key}) — ${tool.hint}`;
  b.innerHTML = `<b>${tool.key}</b> ${tool.label}`;
  b.addEventListener('click', () => {
    ensureAudio();
    input.setTool(tool.id);
  });
  toolbar.appendChild(b);
  toolButtons[tool.id] = b;
}
const playBtn = document.getElementById('playBtn');
const resetBtn = document.getElementById('resetBtn');
const soundBtn = document.getElementById('soundBtn');
const challengeSel = document.getElementById('challengeSel');
const objectiveEl = document.getElementById('objective');
const partsEl = document.getElementById('partsCount');
const timerEl = document.getElementById('timer');
for (const [id, ch] of Object.entries(CHALLENGES)) {
  const o = document.createElement('option');
  o.value = id;
  o.textContent = `${ch.name} — ${ch.short}`;
  challengeSel.appendChild(o);
}

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(STORAGE_BEST) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}
function saveBest(value) {
  try {
    window.localStorage.setItem(STORAGE_BEST, String(value));
  } catch {
    // Storage can be off: the best then lasts this visit only.
  }
}
world.best = readBest();

function announce(message) {
  status.textContent = message;
}

function refreshHud() {
  const ch = CHALLENGES[world.challengeId];
  objectiveEl.textContent = `★ ${ch.name}: ${ch.goal}`;
  partsEl.textContent = `Parts: ${world.parts.parts.size}`;
  timerEl.textContent = world.running || world.playTime > 0 ? `Time: ${world.playTime.toFixed(1)}s` : 'Paused — build!';
  playBtn.textContent = world.running ? '⏸ Pause' : '▶ Run';
  challengeSel.value = world.challengeId;
}

function markTool(id) {
  for (const [tid, b] of Object.entries(toolButtons)) b.classList.toggle('active', tid === id);
}

const input = createInput(canvas, world, {
  onTool(id) {
    markTool(id);
    announce(`${TOOLS.find((t) => t.id === id).label} tool. ${TOOLS.find((t) => t.id === id).hint}`);
  },
  onBuild() {
    refreshHud();
  },
  onMessage(msg) {
    announce(msg);
  },
  onStart() {
    ensureAudio();
    if (world.screen === 'title') {
      world.screen = 'build';
      announce('Build mode. Place parts, then press Space to run.');
      refreshHud();
    }
  },
  onTogglePlay() {
    ensureAudio();
    if (world.screen === 'title') {
      world.screen = 'build';
    } else if (world.screen === 'build' || world.screen === 'play') {
      world.running = !world.running;
      world.screen = world.running ? 'play' : 'build';
      announce(world.running ? 'Running!' : 'Paused — build!');
    }
    refreshHud();
  },
  onReset() {
    resetChallenge(world);
    announce(`${CHALLENGES[world.challengeId].name}. ${CHALLENGES[world.challengeId].goal}`);
    refreshHud();
  },
});

playBtn.addEventListener('click', () => {
  ensureAudio();
  if (world.screen === 'title') world.screen = 'build';
  else if (world.screen === 'build' || world.screen === 'play') {
    world.running = !world.running;
    world.screen = world.running ? 'play' : 'build';
  }
  refreshHud();
});
resetBtn.addEventListener('click', () => {
  resetChallenge(world);
  refreshHud();
});
soundBtn.addEventListener('click', () => {
  ensureAudio();
  setMuted(!isMuted());
  soundBtn.textContent = isMuted() ? '🔇 Sound off' : '🔊 Sound on';
});
challengeSel.addEventListener('change', () => {
  setupChallenge(world, challengeSel.value);
  announce(`${CHALLENGES[world.challengeId].name}. ${CHALLENGES[world.challengeId].goal}`);
  refreshHud();
});

markTool('beam');
refreshHud();

function runShot(name) {
  const scene = stageShot(name, world);
  refreshHud();
  let painted = 0;
  function paint() {
    draw(renderer, world, scene.screen, scene.ghost);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let accumulator = 0;
  let last = performance.now();
  let prevScreen = world.screen;
  let creakAt = 0;

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    while (accumulator >= STEP) {
      const events = stepWorld(world, STEP);
      for (const ev of events) {
        if (ev.type === 'break') playBreak();
        else if (ev.type === 'thud') playThud(ev.strength);
      }
      accumulator -= STEP;
    }
    if (world.screen !== prevScreen) {
      if (world.screen === 'win') {
        playWin();
        saveBest(world.best);
      } else if (world.screen === 'lose') playLose();
      prevScreen = world.screen;
      refreshHud();
    }
    const stress = maxStress(world);
    if (stress > 0.12 && now - creakAt > 700) {
      playCreak();
      creakAt = now;
    }
    let motor = 0;
    for (const w of world.engine.wheels) if (w.motor) motor = Math.max(motor, w.motor.power);
    setMotorHum(world.running ? motor : 0);
    if (world.running || world.screen !== 'play') refreshHudThrottled(now);
    draw(renderer, world, world.screen, input.state.ghost);
  }

  let lastHud = 0;
  function refreshHudThrottled(now) {
    if (now - lastHud > 250) {
      refreshHud();
      lastHud = now;
    }
  }

  announce('Contraption Yard. Pick a challenge, then click to start building.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
