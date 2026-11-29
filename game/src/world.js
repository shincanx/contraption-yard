// Contraption Yard — the world: terrain segments, the three challenges, win
// and lose checks, particles, and the reset that rebuilds a challenge from
// scratch. The engine holds the physics; this file holds the game around it.
import { CHALLENGES, WORLD } from './config.js';
import { addAnvil, addCrate, createParts } from './parts.js';
import { addSegment, createEngine, stepEngine } from './physics.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_BUILD = 'build';
export const SCREEN_PLAY = 'play';
export const SCREEN_WIN = 'win';
export const SCREEN_LOSE = 'lose';

export function createWorld(random) {
  const world = {
    random,
    engine: createEngine(),
    parts: null,
    challengeId: 'gap',
    screen: SCREEN_TITLE,
    running: false, // simulation stepping
    elapsed: 0, // seconds since play started
    playTime: 0, // seconds of sim time in this attempt
    particles: [], // {x,y,vx,vy,life,maxLife,size,color,grav}
    shake: 0,
    winInfo: null, // {stars, partsUsed, seconds}
    loseInfo: null,
    anvilDropped: false,
    anvilHold: 0, // seconds the anvil has stayed up
    anvilTouched: false,
    flagTouched: false,
    cargoDelivered: false,
    message: '',
    messageUntil: 0,
    addedStack: [], // part ids in add order, for undo
    clouds: [],
    best: 0,
  };
  world.parts = createParts(world.engine);
  buildTerrain(world);
  seedClouds(world);
  setupChallenge(world, 'gap');
  return world;
}

function seedClouds(world) {
  world.clouds = [];
  for (let i = 0; i < 7; i += 1) {
    world.clouds.push({
      x: world.random.range(0, WORLD.width),
      y: world.random.range(40, 200),
      s: world.random.range(0.6, 1.5),
      v: world.random.range(4, 12),
    });
  }
}

function buildTerrain(world) {
  const e = world.engine;
  // Ground left of the chasm, the chasm, ground right of it.
  addSegment(e, -40, WORLD.groundY, 520, WORLD.groundY);
  addSegment(e, 760, WORLD.groundY, 1320, WORLD.groundY);
  // Chasm walls, so things that fall in can bounce out of the pit.
  addSegment(e, 520, WORLD.groundY, 520, 800);
  addSegment(e, 760, WORLD.groundY, 760, 800);
  // A gentle ramp on the left ground to launch from.
  addSegment(e, 330, WORLD.groundY, 470, WORLD.groundY - 70);
  // Tower platform for the flag challenge (right side).
  addSegment(e, 1060, 430, 1240, 430);
  addSegment(e, 1060, 430, 1060, WORLD.groundY);
  addSegment(e, 1240, 430, 1240, WORLD.groundY);
  // Load-test platform: a flat shelf floating mid-air, held by nothing —
  // the player must build the stand under it.
  addSegment(e, 300, 520, 700, 520);
  // World walls.
  addSegment(e, 0, -40, 0, 840);
  addSegment(e, 1280, -40, 1280, 840);
  addSegment(e, -40, 800, 1320, 800);
}

/** Green delivery zone (gap), flag position (flag), platform (load).
 * The zone sits clear of the flag tower, so a vehicle can drive right into
 * it without its front wheel jamming against the tower wall. */
export function challengeGeometry(id) {
  if (id === 'gap') return { zone: { x: 840, y: WORLD.groundY - 90, w: 180, h: 90 } };
  if (id === 'flag') return { flag: { x: 1150, y: 330, r: 46 } };
  return { platform: { x1: 300, x2: 700, y: 520 } };
}

export function setupChallenge(world, id) {
  world.challengeId = id;
  world.screen = SCREEN_BUILD;
  world.running = false;
  world.elapsed = 0;
  world.playTime = 0;
  world.winInfo = null;
  world.loseInfo = null;
  world.anvilDropped = false;
  world.anvilHold = 0;
  world.anvilTouched = false;
  world.flagTouched = false;
  world.cargoDelivered = false;
  world.particles = [];
  world.addedStack = [];
  // Fresh engine and parts, same terrain.
  world.engine = createEngine();
  buildTerrain(world);
  world.parts = createParts(world.engine);
  if (id === 'gap') {
    // One starter crate to carry, parked on the left ground.
    addCrate(world.parts, 180, WORLD.groundY - 24);
  } else if (id === 'load') {
    // The anvil waits above the platform; it drops when play starts.
    world.anvilId = addAnvil(world.parts, 500, 120);
    for (const idx of world.parts.parts.get(world.anvilId).points) {
      const p = world.engine.points[idx];
      p.inv = 0; // held in the air until the drop
      p.pin = true;
    }
  }
  world.message = CHALLENGES[id].goal;
  world.messageUntil = world.elapsed + 6;
}

export function resetChallenge(world) {
  setupChallenge(world, world.challengeId);
}

export function spawnParticles(world, x, y, n, opts = {}) {
  for (let i = 0; i < n; i += 1) {
    const a = world.random.range(0, Math.PI * 2);
    const sp = world.random.range(opts.speedMin ?? 40, opts.speedMax ?? 220);
    world.particles.push({
      x,
      y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp - (opts.up ?? 40),
      life: 0,
      maxLife: world.random.range(0.4, opts.life ?? 1.1),
      size: world.random.range(2, opts.size ?? 5),
      color: opts.color ?? '#d9c08a',
      grav: opts.grav ?? 500,
    });
  }
}

export function burstConfetti(world, x, y) {
  const colors = ['#e74c3c', '#f1c40f', '#2ecc71', '#3498db', '#9b59b6'];
  for (let i = 0; i < 90; i += 1) {
    world.particles.push({
      x: x + world.random.range(-60, 60),
      y: y + world.random.range(-20, 20),
      vx: world.random.range(-160, 160),
      vy: world.random.range(-320, -60),
      life: 0,
      maxLife: world.random.range(1.2, 2.4),
      size: world.random.range(3, 7),
      color: colors[i % colors.length],
      grav: 420,
    });
  }
}

function updateParticles(world, dt) {
  for (const p of world.particles) {
    p.life += dt;
    p.vy += p.grav * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.y > WORLD.groundY - 2 && p.vy > 0) {
      p.y = WORLD.groundY - 2;
      p.vy *= -0.4;
      p.vx *= 0.7;
    }
  }
  world.particles = world.particles.filter((p) => p.life < p.maxLife);
}

function partCentre(world, part) {
  let x = 0;
  let y = 0;
  let n = 0;
  for (const idx of part.points) {
    const p = world.engine.points[idx];
    if (p.retired) continue;
    x += p.x;
    y += p.y;
    n += 1;
  }
  return n ? { x: x / n, y: y / n } : null;
}

function checkWin(world) {
  const geo = challengeGeometry(world.challengeId);
  if (world.challengeId === 'gap') {
    for (const part of world.parts.parts.values()) {
      if (part.kind !== 'crate') continue;
      const c = partCentre(world, part);
      if (!c) continue;
      const z = geo.zone;
      if (c.x > z.x && c.x < z.x + z.w && c.y > z.y - 40 && c.y < WORLD.groundY) {
        world.cargoDelivered = true;
        return finishWin(world, 'Cargo delivered!');
      }
    }
  } else if (world.challengeId === 'flag') {
    const f = geo.flag;
    for (const part of world.parts.parts.values()) {
      for (const idx of part.points) {
        const p = world.engine.points[idx];
        if (p.retired) continue;
        if (Math.hypot(p.x - f.x, p.y - f.y) < f.r) {
          world.flagTouched = true;
          return finishWin(world, 'Flag touched!');
        }
      }
    }
  } else if (world.challengeId === 'load') {
    if (world.anvilTouched) {
      const part = world.parts.parts.get(world.anvilId);
      const c = part && partCentre(world, part);
      if (c && c.y < 600) {
        world.anvilHold += 1 / 60;
        if (world.anvilHold >= 10) return finishWin(world, 'The stand held the anvil!');
      } else if (c && c.y >= 630) {
        return finishLose(world, 'The anvil hit the floor.');
      }
    }
  }
  return false;
}

function starsFor(world) {
  // Fewer parts and faster wins earn more stars.
  const cost = [...world.parts.parts.values()].reduce((s, p) => s + (p.kind === 'beam' ? 1 : p.kind === 'wheel' ? 3 : p.kind === 'motor' ? 2 : 2), 0);
  if (world.playTime < 25 && cost <= 14) return 3;
  if (world.playTime < 60 && cost <= 24) return 2;
  return 1;
}

function finishWin(world, text) {
  world.screen = SCREEN_WIN;
  world.running = false;
  const stars = starsFor(world);
  world.winInfo = { stars, partsUsed: world.parts.parts.size, seconds: world.playTime, text };
  const gx = world.challengeId === 'gap' ? 1080 : world.challengeId === 'flag' ? 1150 : 500;
  const gy = world.challengeId === 'gap' ? WORLD.groundY - 120 : world.challengeId === 'flag' ? 300 : 460;
  burstConfetti(world, gx, gy);
  if (stars > world.best) world.best = stars;
  return true;
}

function finishLose(world, text) {
  world.screen = SCREEN_LOSE;
  world.running = false;
  world.loseInfo = { text };
  return true;
}

/** One fixed 1/60 s step of the world. Returns the physics events. */
export function stepWorld(world, dt = 1 / 60) {
  if (world.screen === SCREEN_TITLE) return [];
  const events = world.running ? stepEngine(world.engine, dt) : [];
  if (world.running) {
    world.playTime += dt;
    world.elapsed += dt;
    // Load test: drop the anvil 2 seconds after play starts.
    if (world.challengeId === 'load' && !world.anvilDropped && world.playTime > 2) {
      world.anvilDropped = true;
      const part = world.parts.parts.get(world.anvilId);
      for (const idx of part.points) {
        const p = world.engine.points[idx];
        p.inv = 1 / 6;
        p.pin = false;
        p.px = p.x;
        p.py = p.y;
      }
      world.message = 'The anvil is falling — hold it up!';
      world.messageUntil = world.elapsed + 4;
    }
    // Anvil first touch: any anvil point below the platform line.
    if (world.challengeId === 'load' && world.anvilDropped && !world.anvilTouched) {
      const part = world.parts.parts.get(world.anvilId);
      const c = part && partCentre(world, part);
      if (c && c.y > 480) world.anvilTouched = true;
    }
    // Breaks and thuds become particles, shake and sound events.
    for (const ev of events) {
      if (ev.type === 'break') {
        spawnParticles(world, ev.x, ev.y, 10, { color: '#b07a3e', speedMax: 260 });
        world.shake = Math.min(8, world.shake + ev.strength * 6);
      } else if (ev.type === 'thud' && ev.strength > 0.45) {
        spawnParticles(world, ev.x, ev.y + 4, 4, { color: '#cbb98f', speedMax: 90, up: 10, life: 0.5, size: 3 });
        world.shake = Math.min(6, world.shake + ev.strength * 2);
      }
    }
    // Lose: everything the player built fell into the chasm or off-screen.
    if (world.playTime > 5 && world.screen === SCREEN_PLAY) {
      let alive = 0;
      for (const part of world.parts.parts.values()) {
        const c = partCentre(world, part);
        if (c && c.y < 790 && c.x > -20 && c.x < 1300) alive += 1;
      }
      if (alive === 0 && world.challengeId !== 'load') {
        finishLose(world, 'Everything fell apart. Build sturdier!');
      }
    }
    checkWin(world);
  }
  updateParticles(world, dt);
  for (const c of world.clouds) {
    c.x += c.v * dt;
    if (c.x > WORLD.width + 120) c.x = -120;
  }
  world.shake = Math.max(0, world.shake - dt * 14);
  return events;
}

/** Highest rod stress right now, 0..1 — drives the creak sound and red glow. */
export function maxStress(world) {
  let m = 0;
  for (const c of world.engine.constraints) {
    if (c.type === 'rod') m = Math.max(m, c.stress);
  }
  return m;
}
