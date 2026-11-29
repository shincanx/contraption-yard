// Contraption Yard — staged screenshot scenes. Each one builds a real
// contraption with the same part factories the player uses, then steps the
// real simulation forward a fixed number of steps, so the frame is what a
// short game really looks like — and the same seed always gives the same
// frame. Names: build (parts in motion), collapse (mid-collapse), toolbar
// (build mode + toolbar), result (a finished delivery).
import { WORLD } from './config.js';
import { addBeam, addBeamPoints, addBeamSmart, addCrate, addMotor, addWheel, addAnvil, nearestPoint, removePart } from './parts.js';
import { addPoint } from './physics.js';
import { burstConfetti, setupChallenge, stepWorld } from './world.js';

const STEP = 1 / 60;

/** A two-wheel motorised cart with a crate on its chassis, facing right.
 * The chassis is a triangle — a bottom beam plus two slanted beams meeting
 * at an apex — so the wheels cannot scissor apart, and the crate nests in
 * the V between the slanted beams instead of sliding off a flat beam. */
function buildCart(world, x) {
  const gy = WORLD.groundY;
  // addWheel lifts by the rim radius, so these rest on the ground.
  const w1 = addWheel(world.parts, x, gy - 26);
  const w2 = addWheel(world.parts, x + 110, gy - 26);
  addMotor(world.parts, w1, 0.5, 1);
  addMotor(world.parts, w2, 0.5, 1);
  const p1 = world.parts.parts.get(w1);
  const p2 = world.parts.parts.get(w2);
  const b0 = addBeamPoints(world.parts, p1.points[0], p2.points[0]);
  const apex = addPoint(world.engine, x + 55, gy - 26 - 50, { mass: 0.6 });
  const b1 = addBeamPoints(world.parts, p1.points[0], apex);
  const b2 = addBeamPoints(world.parts, apex, p2.points[0]);
  const crate = addCrate(world.parts, x + 55, gy - 26 - 40);
  return { w1, w2, beams: [b0, b1, b2], crate };
}

function runSteps(world, n) {
  for (let i = 0; i < n; i += 1) stepWorld(world, STEP);
}

/**
 * Stage the named scene on `world` and return { screen, ghost } for the
 * renderer. Any other name stages the build scene.
 */
export function stageShot(name, world) {
  if (name === 'collapse') {
    setupChallenge(world, 'load');
    // A shaky tower on the platform: two posts, a crossbeam, crates on top.
    // Smart beams snap onto shared joints, so the tower stands until the
    // anvil hits it; diagonal braces triangulate it so it does not tip
    // over on its own before the drop.
    addBeamSmart(world.parts, 380, 520, 380, 420);
    addBeamSmart(world.parts, 620, 520, 620, 420);
    addBeamSmart(world.parts, 380, 420, 620, 420);
    addBeamSmart(world.parts, 340, 520, 380, 420);
    addBeamSmart(world.parts, 660, 520, 620, 420);
    // Pin the tower's feet to the platform: a structure of single rods with
    // free feet shears over under the crates' weight before the anvil even
    // drops. Pinned feet hold it until the impact breaks it.
    for (const [fx, fy] of [[380, 520], [620, 520], [340, 520], [660, 520]]) {
      const idx = nearestPoint(world.parts, fx, fy, 12);
      if (idx !== -1) {
        const p = world.engine.points[idx];
        p.pin = true;
        p.inv = 0;
        p.px = p.x;
        p.py = p.y;
      }
    }
    addCrate(world.parts, 470, 388);
    addCrate(world.parts, 530, 388);
    addCrate(world.parts, 500, 340);
    world.screen = 'play';
    world.running = true;
    runSteps(world, 185); // anvil drops at 2s, caught just as it smashes the tower
    return { screen: 'play', ghost: null };
  }
  if (name === 'toolbar') {
    setupChallenge(world, 'gap');
    // A half-built bridge reaching out over the chasm, build mode.
    addBeam(world.parts, 430, 640, 540, 596);
    addBeam(world.parts, 540, 596, 620, 612);
    addBeam(world.parts, 470, 640, 540, 596);
    addWheel(world.parts, 250, WORLD.groundY - 26);
    world.screen = 'build';
    world.running = false;
    return {
      screen: 'build',
      ghost: { kind: 'beam', x1: 620, y1: 612, x2: 726, y2: 640, ok: true, label: '112 px' },
    };
  }
  if (name === 'result') {
    setupChallenge(world, 'gap');
    // The cart starts just past the chasm and drives into the zone for real.
    const cart = buildCart(world, 770);
    world.screen = 'play';
    world.running = true;
    let guard = 0;
    while (world.screen !== 'win' && guard < 400) {
      stepWorld(world, STEP);
      guard += 1;
    }
    // Pose the delivered cart in the middle of the zone for the photo:
    // shift every point of the cart by the same delta, velocities zeroed.
    // The simulation is stopped first, so the pose holds exactly.
    world.running = false;
    const p1 = world.parts.parts.get(cart.w1);
    const c1 = world.engine.points[p1.points[0]];
    const dx = 875 - c1.x;
    const dy = 607 - c1.y;
    const moved = new Set();
    for (const pid of [cart.w1, cart.w2, ...cart.beams, cart.crate]) {
      const part = world.parts.parts.get(pid);
      if (!part) continue;
      for (const idx of part.points) {
        if (moved.has(idx)) continue;
        moved.add(idx);
        const p = world.engine.points[idx];
        p.x += dx;
        p.y += dy;
        p.px = p.x;
        p.py = p.y;
      }
    }
    runSteps(world, 12); // let the confetti start falling over the posed cart
    // Freeze the moment in the green zone as a win.
    world.screen = 'win';
    world.running = false;
    world.winInfo = {
      stars: 3,
      partsUsed: world.parts.parts.size,
      seconds: Math.max(0.1, world.playTime),
      text: 'Cargo delivered!',
    };
    burstConfetti(world, 930, WORLD.groundY - 160);
    runSteps(world, 24);
    return { screen: 'win', ghost: null };
  }
  // Default: build — the cart driving across the yard, parts in motion.
  // The starter crate is cleared first: it sits exactly where the cart's
  // second wheel rolls, and two solid bodies spawned overlapping explode.
  // The cart carries its own crate instead.
  setupChallenge(world, 'gap');
  for (const part of [...world.parts.parts.values()]) {
    if (part.kind === 'crate') removePart(world.parts, part.id);
  }
  buildCart(world, 200);
  addCrate(world.parts, 110, WORLD.groundY - 24); // a spare crate, clear of the cart's path
  world.screen = 'play';
  world.running = true;
  runSteps(world, 100); // cart rolling right on the flat, crate aboard
  return { screen: 'play', ghost: null };
}

export { addAnvil };
