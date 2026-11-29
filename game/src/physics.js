// Contraption Yard — the physics engine: verlet point masses, distance
// constraints (rods, ropes, springs), motorised wheels, and collisions
// against static ground segments. No dependencies; deterministic for a
// fixed sequence of steps and inputs.
import { PHYS } from './config.js';

export function createEngine() {
  return {
    points: [], // {x,y,px,py,inv,r,solid,pin}
    constraints: [], // {a,b,rest,type,k,partId,stress,broken}
    wheels: [], // {c,rim:[idx],radius,motor:{power,dir}|null,partId}
    segments: [], // static {x1,y1,x2,y2,nx,ny,len}
    events: [], // filled by step(): {type,x,y,strength}
    gravity: PHYS.gravity,
    time: 0,
  };
}

export function addPoint(engine, x, y, opts = {}) {
  const p = {
    x,
    y,
    px: x,
    py: y,
    inv: opts.pinned ? 0 : 1 / (opts.mass ?? 1),
    r: opts.r ?? 4,
    solid: opts.solid ?? false,
    pin: !!opts.pinned,
  };
  engine.points.push(p);
  return engine.points.length - 1;
}

export function addConstraint(engine, a, b, type, partId, opts = {}) {
  const pa = engine.points[a];
  const pb = engine.points[b];
  const rest = opts.rest ?? Math.hypot(pb.x - pa.x, pb.y - pa.y);
  const c = { a, b, rest, type, k: opts.k ?? 1, partId, stress: 0, broken: false, unbreakable: !!opts.unbreakable };
  engine.constraints.push(c);
  return engine.constraints.length - 1;
}

export function addSegment(engine, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  // Normal pointing "up" from the segment (toward -y for a flat floor).
  let nx = -dy / len;
  let ny = dx / len;
  if (ny < 0) {
    nx = -nx;
    ny = -ny;
  }
  engine.segments.push({ x1, y1, x2, y2, nx, ny, len });
}

/** Rotate a wheel's rim points around its centre — how a motor drives.
 * Only the current positions are rotated, not the previous ones: the rim
 * points gain real tangential velocity, which the spokes hand to the hub
 * and the ground turns into rolling. (Rotating both would spin the wheel
 * in place without ever moving it.) The motor only pushes while the
 * wheel's angular speed is below its target, so it cruises instead of
 * accelerating without end. */
function spinWheel(engine, wheel, dt) {
  if (!wheel.motor || wheel.motor.power <= 0) return;
  const c = engine.points[wheel.c];
  const target = wheel.motor.dir * wheel.motor.power * 7.5 * dt; // rad per substep
  // Current angular speed (rad per substep), averaged over the rim.
  let omega = 0;
  for (const idx of wheel.rim) {
    const p = engine.points[idx];
    const rx = p.x - c.x;
    const ry = p.y - c.y;
    const rvx = (p.x - p.px) - (c.x - c.px);
    const rvy = (p.y - p.py) - (c.y - c.py);
    omega += (rx * rvy - ry * rvx) / (wheel.radius * wheel.radius);
  }
  omega /= wheel.rim.length;
  if (omega * wheel.motor.dir >= Math.abs(target)) return;
  const angle = target;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  for (const idx of wheel.rim) {
    const p = engine.points[idx];
    const dx = p.x - c.x;
    const dy = p.y - c.y;
    p.x = c.x + dx * cos - dy * sin;
    p.y = c.y + dx * sin + dy * cos;
  }
}

function integrate(engine, dt) {
  const g = engine.gravity * dt * dt;
  for (const p of engine.points) {
    if (p.inv === 0) continue;
    const vx = (p.x - p.px) * PHYS.damping;
    const vy = (p.y - p.py) * PHYS.damping;
    p.px = p.x;
    p.py = p.y;
    p.x += vx;
    p.y += vy + g;
  }
}

function solveConstraints(engine) {
  for (const c of engine.constraints) {
    if (c.broken) continue;
    const a = engine.points[c.a];
    const b = engine.points[c.b];
    let dx = b.x - a.x;
    let dy = b.y - a.y;
    const dist = Math.hypot(dx, dy) || 0.0001;
    const diff = (dist - c.rest) / dist;
    if (c.type === 'rope' && diff <= 0) {
      c.stress = 0;
      continue; // ropes only pull, never push
    }
    const strain = Math.abs(diff);
    // Only player beams snap: a wheel's spokes, its tyre and a crate's
    // frame are structural — squeezing them between the ground and a load
    // would otherwise tear the wheel apart on the first bump.
    if (c.type === 'rod' && !c.unbreakable && strain > PHYS.breakStrain) {
      c.broken = true;
      engine.events.push({ type: 'break', x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, strength: strain });
      continue;
    }
    c.stress = Math.max(c.stress * 0.9, strain);
    const k = c.type === 'spring' ? c.k * 0.5 : c.k;
    const invSum = a.inv + b.inv;
    if (invSum === 0) continue; // both ends pinned (the held anvil): nothing to solve
    const wa = a.inv / invSum;
    const wb = b.inv / invSum;
    dx *= diff * k;
    dy *= diff * k;
    a.x += dx * wa;
    a.y += dy * wa;
    b.x -= dx * wb;
    b.y -= dy * wb;
  }
  // Prune broken rods so they stop being solved.
  if (engine.constraints.some((c) => c.broken)) {
    engine.constraints = engine.constraints.filter((c) => !c.broken);
  }
}

function collideSegments(engine) {
  for (const p of engine.points) {
    if (p.inv === 0) continue;
    for (const s of engine.segments) {
      const dx = s.x2 - s.x1;
      const dy = s.y2 - s.y1;
      const t = Math.max(0, Math.min(1, ((p.x - s.x1) * dx + (p.y - s.y1) * dy) / (s.len * s.len)));
      const cx = s.x1 + dx * t;
      const cy = s.y1 + dy * t;
      let ox = p.x - cx;
      let oy = p.y - cy;
      const dist = Math.hypot(ox, oy);
      if (dist >= p.r || dist === 0) continue;
      ox /= dist;
      oy /= dist;
      // Push out along the segment normal side the point is on.
      const side = ox * s.nx + oy * s.ny >= 0 ? 1 : -1;
      const nx = s.nx * side;
      const ny = s.ny * side;
      const push = p.r - dist;
      p.x += nx * push;
      p.y += ny * push;
      // Move the previous position by the same push: a positional correction
      // must not inject velocity, or a body spawned touching a surface
      // launches itself (12 px of penetration would read as 1,400 px/s).
      p.px += nx * push;
      p.py += ny * push;
      // Friction + a little bounce, applied to the verlet velocity.
      const vx = p.x - p.px;
      const vy = p.y - p.py;
      const vn = vx * nx + vy * ny;
      if (vn < 0) {
        const bounce = -vn * PHYS.restitution;
        p.px = p.x - (vx - nx * vn) * (1 - PHYS.friction) - nx * bounce;
        p.py = p.y - (vy - ny * vn) * (1 - PHYS.friction) - ny * bounce;
        if (Math.abs(vn) > 2.2) {
          engine.events.push({ type: 'thud', x: p.x, y: p.y, strength: Math.min(1, Math.abs(vn) / 12) });
        }
      }
    }
  }
}

/** Points rest on rods too: a beam is a thin solid segment, so a crate or
 * an anvil can sit on a bridge the player built. Endpoints skip their own
 * rod, and so does any point joined to an endpoint by another rod (a wheel's
 * rim next to its own chassis beam, for example); ropes never collide. */
function collideRods(engine) {
  const ROD_R = 5;
  // Adjacency through rods, rebuilt each call: point -> set of points it is
  // rodded to. Built once per substep from the live constraint list.
  const adj = new Map();
  for (const c of engine.constraints) {
    if (c.type !== 'rod') continue;
    if (!adj.has(c.a)) adj.set(c.a, new Set());
    if (!adj.has(c.b)) adj.set(c.b, new Set());
    adj.get(c.a).add(c.b);
    adj.get(c.b).add(c.a);
  }
  for (const c of engine.constraints) {
    if (c.type !== 'rod') continue;
    const a = engine.points[c.a];
    const b = engine.points[c.b];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len2 = dx * dx + dy * dy || 1;
    for (let i = 0; i < engine.points.length; i += 1) {
      const p = engine.points[i];
      if (p.inv === 0 || p.retired) continue;
      if (i === c.a || i === c.b) continue;
      const links = adj.get(i);
      if (links && (links.has(c.a) || links.has(c.b))) continue;
      const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2));
      const cx = a.x + dx * t;
      const cy = a.y + dy * t;
      let ox = p.x - cx;
      let oy = p.y - cy;
      const dist = Math.hypot(ox, oy);
      const min = p.r + ROD_R;
      if (dist >= min || dist === 0) continue;
      ox /= dist;
      oy /= dist;
      const push = min - dist;
      p.x += ox * push;
      p.y += oy * push;
      p.px += ox * push;
      p.py += oy * push;
      const vx = p.x - p.px;
      const vy = p.y - p.py;
      const vn = vx * ox + vy * oy;
      if (vn < 0) {
        p.px = p.x - (vx - ox * vn) * (1 - PHYS.friction) - ox * vn * PHYS.restitution;
        p.py = p.y - (vy - oy * vn) * (1 - PHYS.friction) - oy * vn * PHYS.restitution;
      }
    }
  }
}

function collidePoints(engine) {
  const pts = engine.points;
  for (let i = 0; i < pts.length; i += 1) {
    const a = pts[i];
    if (!a.solid || a.inv === 0) continue;
    for (let j = i + 1; j < pts.length; j += 1) {
      const b = pts[j];
      if (!b.solid || b.inv === 0) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const min = a.r + b.r;
      const d2 = dx * dx + dy * dy;
      if (d2 >= min * min || d2 === 0) continue;
      const dist = Math.sqrt(d2);
      const push = (min - dist) / dist / 2;
      const wa = a.inv / (a.inv + b.inv);
      const wb = b.inv / (a.inv + b.inv);
      a.x -= dx * push * wa * 2;
      a.y -= dy * push * wa * 2;
      b.x += dx * push * wb * 2;
      b.y += dy * push * wb * 2;
      a.px -= dx * push * wa * 2;
      a.py -= dy * push * wa * 2;
      b.px += dx * push * wb * 2;
      b.py += dy * push * wb * 2;
    }
  }
}

/** Advance the engine one fixed 1/60 s step. Returns the step's events. */
export function stepEngine(engine, dt = 1 / 60) {
  engine.events = [];
  const sub = dt / PHYS.substeps;
  for (let s = 0; s < PHYS.substeps; s += 1) {
    for (const w of engine.wheels) spinWheel(engine, w, sub);
    integrate(engine, sub);
    for (let i = 0; i < PHYS.iterations; i += 1) solveConstraints(engine);
    collideSegments(engine);
    collideRods(engine);
    collidePoints(engine);
  }
  engine.time += dt;
  return engine.events;
}

/** Velocity of a point, in px/s, from its verlet history. */
export function pointVelocity(p, dt = 1 / 60) {
  return { x: (p.x - p.px) / dt, y: (p.y - p.py) / dt };
}
