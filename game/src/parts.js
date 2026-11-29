// Contraption Yard — part factories. A part is a named bundle of points and
// constraints in the engine, tracked in a registry so the eraser can remove
// a whole part and points shared by several parts (rope ends) survive until
// their last user goes away. Refcounts guard the shared points.
import { PHYS } from './config.js';
import { addConstraint, addPoint } from './physics.js';

let nextPartId = 1;

export function createParts(engine) {
  const registry = {
    engine,
    parts: new Map(), // id -> {id,kind,points:[idx],constraints:[idx],wheels:[obj],data}
    pointRefs: new Map(), // point idx -> number of parts using it
  };
  return registry;
}

function trackPoint(reg, idx) {
  reg.pointRefs.set(idx, (reg.pointRefs.get(idx) ?? 0) + 1);
}

function register(reg, kind, points, constraints, wheels, data = {}) {
  const id = nextPartId;
  nextPartId += 1;
  for (const idx of points) trackPoint(reg, idx);
  reg.parts.set(id, { id, kind, points, constraints, wheels, data });
  return id;
}

/** Nearest point within `radius` of (x, y), or -1. */
export function nearestPoint(reg, x, y, radius = 26) {
  let best = -1;
  let bestD = radius;
  reg.engine.points.forEach((p, i) => {
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  });
  return best;
}

/** Part whose any point is within `radius` of (x, y), preferring the nearest. */
export function partAt(reg, x, y, radius = 30) {
  let best = null;
  let bestD = radius;
  for (const part of reg.parts.values()) {
    for (const idx of part.points) {
      const p = reg.engine.points[idx];
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) {
        bestD = d;
        best = part;
      }
    }
  }
  return best;
}

/** A beam between two existing points (e.g. two wheel centres). */
export function addBeamPoints(reg, a, b) {
  const ci = addConstraint(reg.engine, a, b, 'rod', 0);
  return register(reg, 'beam', [a, b], [reg.engine.constraints[ci]], {}, {});
}

/**
 * A beam dragged by the player or a scene: each end snaps onto an existing
 * nearby joint (within 26 px) instead of making a loose new point, so beams
 * join into real structures — a tower's crossbeam sits on its posts, a
 * bridge's span hangs from its anchors.
 */
export function addBeamSmart(reg, x1, y1, x2, y2) {
  const len = Math.hypot(x2 - x1, y2 - y1);
  if (len < 12) return null;
  let a = nearestPoint(reg, x1, y1, 26);
  if (a === -1) a = addPoint(reg.engine, x1, y1, { mass: 0.6 });
  let b = nearestPoint(reg, x2, y2, 26);
  if (b === -1) b = addPoint(reg.engine, x2, y2, { mass: 0.6 });
  if (a === b) return null;
  const ci = addConstraint(reg.engine, a, b, 'rod', 0);
  return register(reg, 'beam', [a, b], [reg.engine.constraints[ci]], {}, {});
}

export function addBeam(reg, x1, y1, x2, y2) {
  const len = Math.hypot(x2 - x1, y2 - y1);
  if (len < 12) return null;
  const a = addPoint(reg.engine, x1, y1, { mass: 0.6 });
  const b = addPoint(reg.engine, x2, y2, { mass: 0.6 });
  const ci = addConstraint(reg.engine, a, b, 'rod', 0);
  return register(reg, 'beam', [a, b], [reg.engine.constraints[ci]], [], { x1, y1, x2, y2 });
}

/** Nudge a spawn point upward until it no longer overlaps a solid point:
 * two solid bodies spawned on top of each other shove apart violently.
 * Returns a clear {x, y}. */
function clearSpot(reg, x, y, r) {
  for (let tries = 0; tries < 14; tries += 1) {
    let bad = false;
    for (const p of reg.engine.points) {
      if (p.retired || !p.solid) continue;
      if (Math.hypot(p.x - x, p.y - y) < p.r + r + 2) {
        bad = true;
        break;
      }
    }
    if (!bad) return { x, y };
    y -= 9;
  }
  return { x, y };
}

export function addWheel(reg, x, y, radius = 26) {
  const spot = clearSpot(reg, x, y, radius);
  x = spot.x;
  // Lift by the rim point's radius: a wheel clicked onto a surface rests on
  // it instead of spawning with its bottom rim point embedded in it, which
  // jams a low-power motor.
  y = spot.y - 7;
  const engine = reg.engine;
  const c = addPoint(engine, x, y, { mass: 2.5, r: 8, solid: true });
  const rim = [];
  const cons = [];
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2;
    rim.push(addPoint(engine, x + Math.cos(a) * radius, y + Math.sin(a) * radius, { mass: 1.5, r: 7, solid: true }));
  }
  for (let i = 0; i < 8; i += 1) {
    cons.push(reg.engine.constraints[addConstraint(engine, c, rim[i], 'rod', 0, { unbreakable: true })]);
    cons.push(reg.engine.constraints[addConstraint(engine, rim[i], rim[(i + 1) % 8], 'rod', 0, { unbreakable: true })]);
  }
  const wheel = { c, rim, radius, motor: null, partId: 0 };
  engine.wheels.push(wheel);
  const id = register(reg, 'wheel', [c, ...rim], cons, [wheel], { x, y, radius });
  wheel.partId = id;
  return id;
}

export function addRope(reg, x1, y1, x2, y2) {
  const len = Math.hypot(x2 - x1, y2 - y1);
  if (len < 12) return null;
  // Snap each end onto an existing nearby point, else make a pinned anchor.
  let a = nearestPoint(reg, x1, y1, 26);
  if (a === -1) a = addPoint(reg.engine, x1, y1, { pinned: true, mass: 1 });
  let b = nearestPoint(reg, x2, y2, 26);
  if (b === -1) b = addPoint(reg.engine, x2, y2, { pinned: true, mass: 1 });
  if (a === b) return null;
  const ci = addConstraint(reg.engine, a, b, 'rope', 0, { rest: len * 1.02 });
  return register(reg, 'rope', [a, b], [reg.engine.constraints[ci]], [], {});
}

export function addBall(reg, x, y, radius = 16) {
  const spot = clearSpot(reg, x, y, radius);
  const p = addPoint(reg.engine, spot.x, spot.y, { mass: 1.2, r: radius, solid: true });
  return register(reg, 'ball', [p], [], [], { radius });
}

export function addCrate(reg, x, y, size = 46) {
  const spot = clearSpot(reg, x, y, size / 2);
  x = spot.x;
  y = spot.y;
  const h = size / 2;
  const pts = [
    addPoint(reg.engine, x - h, y - h, { mass: 0.5, r: 9, solid: true }),
    addPoint(reg.engine, x + h, y - h, { mass: 0.5, r: 9, solid: true }),
    addPoint(reg.engine, x + h, y + h, { mass: 0.5, r: 9, solid: true }),
    addPoint(reg.engine, x - h, y + h, { mass: 0.5, r: 9, solid: true }),
  ];
  const cons = [];
  for (let i = 0; i < 4; i += 1) cons.push(reg.engine.constraints[addConstraint(reg.engine, pts[i], pts[(i + 1) % 4], 'rod', 0, { unbreakable: true })]);
  cons.push(reg.engine.constraints[addConstraint(reg.engine, pts[0], pts[2], 'rod', 0, { unbreakable: true })]);
  cons.push(reg.engine.constraints[addConstraint(reg.engine, pts[1], pts[3], 'rod', 0, { unbreakable: true })]);
  return register(reg, 'crate', pts, cons, [], { size });
}

/** A heavy box used by the Load Test challenge. */
export function addAnvil(reg, x, y) {
  const spot = clearSpot(reg, x, y, 30);
  x = spot.x;
  y = spot.y;
  const h = 26;
  const pts = [
    addPoint(reg.engine, x - h, y - h, { mass: 6, r: 10, solid: true }),
    addPoint(reg.engine, x + h, y - h, { mass: 6, r: 10, solid: true }),
    addPoint(reg.engine, x + h, y + h, { mass: 6, r: 10, solid: true }),
    addPoint(reg.engine, x - h, y + h, { mass: 6, r: 10, solid: true }),
  ];
  const cons = [];
  for (let i = 0; i < 4; i += 1) cons.push(reg.engine.constraints[addConstraint(reg.engine, pts[i], pts[(i + 1) % 4], 'rod', 0, { unbreakable: true })]);
  cons.push(reg.engine.constraints[addConstraint(reg.engine, pts[0], pts[2], 'rod', 0, { unbreakable: true })]);
  cons.push(reg.engine.constraints[addConstraint(reg.engine, pts[1], pts[3], 'rod', 0, { unbreakable: true })]);
  return register(reg, 'anvil', pts, cons, [], { size: h * 2 });
}

/** Bolt a motor onto a wheel part: it spins at `power` (0..1), `dir` +/-1. */
export function addMotor(reg, wheelPartId, power = 0.8, dir = 1) {
  const part = reg.parts.get(wheelPartId);
  if (!part || part.kind !== 'wheel') return null;
  const wheel = part.wheels[0];
  wheel.motor = { power, dir };
  part.data.motor = true;
  part.data.power = power;
  part.data.dir = dir;
  return wheelPartId;
}

/** Toggle a point's pin. Returns the new pinned state. */
export function togglePin(reg, idx) {
  const p = reg.engine.points[idx];
  p.pin = !p.pin;
  p.inv = p.pin ? 0 : 1;
  p.px = p.x;
  p.py = p.y;
  return p.pin;
}

/** Remove a whole part; shared points drop a ref and stay while still used. */
export function removePart(reg, partId) {
  const part = reg.parts.get(partId);
  if (!part) return false;
  const engine = reg.engine;
  // Constraints are held by object reference, so removing one part never
  // disturbs the indices (or objects) owned by another part.
  const owned = new Set(part.constraints.filter(Boolean));
  engine.constraints = engine.constraints.filter((c) => !owned.has(c));
  for (const wheel of part.wheels) {
    engine.wheels = engine.wheels.filter((w) => w !== wheel);
  }
  for (const idx of part.points) {
    const left = (reg.pointRefs.get(idx) ?? 1) - 1;
    if (left <= 0) {
      reg.pointRefs.delete(idx);
      // Points are never spliced out (indices are shared everywhere); the
      // point is retired instead: pinned, weightless, invisible to tools.
      const p = engine.points[idx];
      p.retired = true;
      p.inv = 0;
      p.solid = false;
      p.r = 0;
    } else {
      reg.pointRefs.set(idx, left);
    }
  }
  reg.parts.delete(partId);
  return true;
}

/** Part ids in the order they were added (for Ctrl+Z undo). */
export function partCount(reg) {
  return reg.parts.size;
}

export function partCost(reg) {
  let cost = 0;
  for (const p of reg.parts.values()) cost += PHYS.PART_COST[p.kind] ?? 1;
  return cost;
}
