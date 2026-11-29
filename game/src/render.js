// Contraption Yard — the renderer: one canvas, layered painting. Sky and
// hills first, then terrain, zones and goals, then every part (beams, ropes,
// wheels, balls, crates, the anvil), then particles, ghost previews, and
// finally the title / win / lose overlays. All drawing is plain canvas 2D.
import { COLORS, WORLD } from './config.js';
import { challengeGeometry } from './world.js';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    ctx.setTransform((canvas.width / WORLD.width), 0, 0, (canvas.height / WORLD.height), 0, 0);
  }
  resize();
  window.addEventListener('resize', resize);
  return { ctx, canvas, resize };
}

function drawSky(renderer, world) {
  const { ctx } = renderer;
  const g = ctx.createLinearGradient(0, 0, 0, WORLD.height);
  g.addColorStop(0, COLORS.skyTop);
  g.addColorStop(0.7, COLORS.skyBottom);
  g.addColorStop(1, '#fdf6d8');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, WORLD.width, WORLD.height);
  // Sun.
  ctx.fillStyle = '#ffd94d';
  ctx.beginPath();
  ctx.arc(1120, 90, 42, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,217,77,0.35)';
  ctx.beginPath();
  ctx.arc(1120, 90, 62, 0, Math.PI * 2);
  ctx.fill();
  // Clouds drift with the world clock.
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  for (const c of world.clouds) {
    ctx.beginPath();
    ctx.ellipse(c.x, c.y, 52 * c.s, 20 * c.s, 0, 0, Math.PI * 2);
    ctx.ellipse(c.x + 34 * c.s, c.y + 6 * c.s, 36 * c.s, 15 * c.s, 0, 0, Math.PI * 2);
    ctx.ellipse(c.x - 36 * c.s, c.y + 7 * c.s, 32 * c.s, 14 * c.s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Rolling hills, far and near.
  ctx.fillStyle = COLORS.hillFar;
  ctx.beginPath();
  ctx.moveTo(0, WORLD.groundY);
  ctx.quadraticCurveTo(220, 520, 520, WORLD.groundY);
  ctx.quadraticCurveTo(820, 560, 1100, WORLD.groundY);
  ctx.quadraticCurveTo(1220, 590, WORLD.width, WORLD.groundY);
  ctx.lineTo(WORLD.width, WORLD.height);
  ctx.lineTo(0, WORLD.height);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = COLORS.hillNear;
  ctx.beginPath();
  ctx.moveTo(0, WORLD.groundY);
  ctx.quadraticCurveTo(300, 590, 640, WORLD.groundY);
  ctx.quadraticCurveTo(980, 600, WORLD.width, WORLD.groundY);
  ctx.lineTo(WORLD.width, WORLD.height);
  ctx.lineTo(0, WORLD.height);
  ctx.closePath();
  ctx.fill();
}

function drawTerrain(renderer, world) {
  const { ctx } = renderer;
  const gy = WORLD.groundY;
  // Dirt body with a grassy top, split by the chasm.
  for (const [x1, x2] of [[0, 520], [760, WORLD.width]]) {
    ctx.fillStyle = COLORS.groundDirt;
    ctx.fillRect(x1, gy, x2 - x1, WORLD.height - gy);
    ctx.fillStyle = COLORS.groundDark;
    for (let x = x1 + 14; x < x2; x += 46) {
      ctx.fillRect(x, gy + 26, 22, 8);
      ctx.fillRect(x + 20, gy + 64, 26, 8);
      ctx.fillRect(x + 6, gy + 104, 18, 8);
    }
    ctx.fillStyle = COLORS.groundTop;
    ctx.fillRect(x1, gy - 6, x2 - x1, 14);
    ctx.fillStyle = '#7cbf5e';
    ctx.fillRect(x1, gy - 6, x2 - x1, 5);
  }
  // Chasm: dark pit with jagged edges.
  ctx.fillStyle = '#2c2118';
  ctx.beginPath();
  ctx.moveTo(520, gy);
  ctx.lineTo(560, 700);
  ctx.lineTo(600, 690);
  ctx.lineTo(640, 730);
  ctx.lineTo(690, 700);
  ctx.lineTo(720, 740);
  ctx.lineTo(760, gy);
  ctx.lineTo(760, WORLD.height);
  ctx.lineTo(520, WORLD.height);
  ctx.closePath();
  ctx.fill();
  // The ramp.
  ctx.fillStyle = COLORS.groundDirt;
  ctx.beginPath();
  ctx.moveTo(330, gy);
  ctx.lineTo(470, gy - 70);
  ctx.lineTo(470, gy);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = COLORS.groundTop;
  ctx.beginPath();
  ctx.moveTo(330, gy);
  ctx.lineTo(470, gy - 70);
  ctx.lineTo(470, gy - 62);
  ctx.lineTo(336, gy + 4);
  ctx.closePath();
  ctx.fill();
  // Tower for the flag challenge.
  ctx.fillStyle = '#9a8a76';
  ctx.fillRect(1060, 430, 180, gy - 430);
  ctx.fillStyle = '#7d6f5c';
  for (let y = 450; y < gy; y += 34) ctx.fillRect(1060, y, 180, 4);
  ctx.fillStyle = '#b09d85';
  ctx.fillRect(1052, 422, 196, 12);
  // Flag pole and flag.
  ctx.strokeStyle = '#5b4632';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(1150, 430);
  ctx.lineTo(1150, 300);
  ctx.stroke();
  const wave = Math.sin(world.elapsed * 3) * 4;
  ctx.fillStyle = COLORS.flag;
  ctx.beginPath();
  ctx.moveTo(1150, 302);
  ctx.quadraticCurveTo(1185, 308 + wave, 1214, 312);
  ctx.quadraticCurveTo(1185, 322 + wave, 1150, 332);
  ctx.closePath();
  ctx.fill();
  // Load-test platform shelf: drawn only for the load challenge, so the
  // other challenges do not show a floating shelf in mid-air.
  if (world.challengeId === 'load') {
    ctx.fillStyle = '#8a7a63';
    ctx.fillRect(292, 520, 416, 14);
    ctx.fillStyle = '#a08d72';
    ctx.fillRect(292, 520, 416, 5);
  }
  // Goal markers per challenge.
  const geo = challengeGeometry(world.challengeId);
  if (geo.zone) {
    const z = geo.zone;
    ctx.save();
    ctx.globalAlpha = 0.28 + 0.1 * Math.sin(world.elapsed * 2.5);
    ctx.fillStyle = COLORS.zone;
    ctx.fillRect(z.x, z.y, z.w, z.h);
    ctx.restore();
    ctx.strokeStyle = COLORS.zone;
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 8]);
    ctx.strokeRect(z.x, z.y, z.w, z.h);
    ctx.setLineDash([]);
    ctx.fillStyle = '#1e7a3c';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('DELIVERY ZONE', z.x + z.w / 2, z.y - 10);
  }
  if (geo.flag) {
    ctx.save();
    ctx.globalAlpha = 0.5 + 0.2 * Math.sin(world.elapsed * 3);
    ctx.strokeStyle = COLORS.flag;
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.arc(geo.flag.x, geo.flag.y, geo.flag.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    ctx.setLineDash([]);
  }
  if (geo.platform && world.screen === 'build') {
    ctx.fillStyle = '#22303c';
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('BUILD YOUR STAND HERE', 500, 585);
  }
}

function drawBeam(ctx, a, b, stress) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy);
  const nx = -dy / len;
  const ny = dx / len;
  const hot = Math.min(1, stress * 6);
  ctx.strokeStyle = hot > 0.35 ? '#c0392b' : COLORS.wood;
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
  ctx.strokeStyle = COLORS.woodLight;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(a.x + nx * 2, a.y + ny * 2);
  ctx.lineTo(b.x + nx * 2, b.y + ny * 2);
  ctx.stroke();
  // Bolts at the joints.
  ctx.fillStyle = COLORS.woodDark;
  for (const p of [a, b]) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawRope(ctx, a, b) {
  const mx = (a.x + b.x) / 2;
  const my = (a.y + b.y) / 2;
  const slack = Math.max(0, Math.hypot(b.x - a.x, b.y - a.y) * 0.06);
  ctx.strokeStyle = COLORS.rope;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.quadraticCurveTo(mx, my + slack + 8, b.x, b.y);
  ctx.stroke();
}

function drawWheel(ctx, wheel, engine) {
  const c = engine.points[wheel.c];
  ctx.fillStyle = COLORS.tire;
  ctx.beginPath();
  ctx.arc(c.x, c.y, wheel.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3a4149';
  ctx.beginPath();
  ctx.arc(c.x, c.y, wheel.radius - 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#c8ccd2';
  ctx.lineWidth = 3;
  for (const idx of wheel.rim) {
    const p = engine.points[idx];
    ctx.beginPath();
    ctx.moveTo(c.x, c.y);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
  }
  ctx.fillStyle = wheel.motor ? COLORS.hub : COLORS.metal;
  ctx.beginPath();
  ctx.arc(c.x, c.y, 9, 0, Math.PI * 2);
  ctx.fill();
  if (wheel.motor) {
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('M', c.x, c.y + 0.5);
    ctx.textBaseline = 'alphabetic';
  }
}

function drawCrate(ctx, part, engine) {
  const pts = part.points.map((i) => engine.points[i]);
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < 4; i += 1) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  ctx.fillStyle = COLORS.crate;
  ctx.fill();
  ctx.strokeStyle = '#8a5a28';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(138,90,40,0.7)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  ctx.lineTo(pts[2].x, pts[2].y);
  ctx.moveTo(pts[1].x, pts[1].y);
  ctx.lineTo(pts[3].x, pts[3].y);
  ctx.stroke();
}

function drawAnvil(ctx, part, engine) {
  const pts = part.points.map((i) => engine.points[i]);
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < 4; i += 1) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  ctx.fillStyle = '#3d4450';
  ctx.fill();
  ctx.strokeStyle = '#22262b';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#e8e8e8';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  const cx = (pts[0].x + pts[2].x) / 2;
  const cy = (pts[0].y + pts[2].y) / 2;
  ctx.fillText('10t', cx, cy + 5);
}

function drawParts(renderer, world) {
  const { ctx } = renderer;
  const engine = world.engine;
  const stressByConstraint = new Map();
  for (const c of engine.constraints) {
    if (c.type === 'rod') stressByConstraint.set(c, c.stress);
  }
  // Ropes first (under beams), then beams, then wheels, then bodies.
  // A beam whose rod snapped is not drawn: its ends are loose debris now.
  const liveConstraints = new Set(engine.constraints);
  for (const part of world.parts.parts.values()) {
    if (part.kind !== 'rope') continue;
    const a = engine.points[part.points[0]];
    const b = engine.points[part.points[1]];
    if (a.retired || b.retired) continue;
    drawRope(ctx, a, b);
  }
  for (const part of world.parts.parts.values()) {
    if (part.kind !== 'beam') continue;
    const a = engine.points[part.points[0]];
    const b = engine.points[part.points[1]];
    if (a.retired || b.retired) continue;
    if (part.constraints.length > 0 && !liveConstraints.has(part.constraints[0])) continue;
    let stress = 0;
    for (const c of part.constraints) stress = Math.max(stress, c.stress);
    drawBeam(ctx, a, b, stress);
    void stressByConstraint;
  }
  for (const wheel of engine.wheels) drawWheel(ctx, wheel, engine);
  for (const part of world.parts.parts.values()) {
    if (part.kind === 'crate') drawCrate(ctx, part, engine);
    else if (part.kind === 'anvil') drawAnvil(ctx, part, engine);
    else if (part.kind === 'ball') {
      const p = engine.points[part.points[0]];
      if (p.retired) continue;
      ctx.fillStyle = COLORS.ball;
      ctx.beginPath();
      ctx.arc(p.x, p.y, part.data.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath();
      ctx.arc(p.x - 5, p.y - 6, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Pinned joints show a small anchor dot.
  for (const p of engine.points) {
    if (p.pin && !p.retired) {
      ctx.fillStyle = '#22303c';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawParticles(renderer, world) {
  const { ctx } = renderer;
  for (const p of world.particles) {
    const a = 1 - p.life / p.maxLife;
    ctx.globalAlpha = Math.max(0, a);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;
}

function drawGhost(renderer, ghost) {
  if (!ghost) return;
  const { ctx } = renderer;
  ctx.save();
  ctx.setLineDash([8, 6]);
  ctx.strokeStyle = COLORS.ghost;
  ctx.lineWidth = 3;
  if (ghost.kind === 'beam' || ghost.kind === 'rope') {
    ctx.beginPath();
    ctx.moveTo(ghost.x1, ghost.y1);
    ctx.lineTo(ghost.x2, ghost.y2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = ghost.ok ? '#2ecc71' : '#e74c3c';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(ghost.label ?? '', ghost.x2 + 12, ghost.y2 - 10);
  } else {
    ctx.beginPath();
    ctx.arc(ghost.x2, ghost.y2, ghost.radius ?? 26, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();
}

function overlayPanel(ctx, title, lines, accent) {
  ctx.save();
  ctx.fillStyle = 'rgba(20,28,36,0.72)';
  ctx.fillRect(0, 0, WORLD.width, WORLD.height);
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText(title, WORLD.width / 2, 300);
  ctx.fillStyle = accent;
  ctx.fillRect(WORLD.width / 2 - 120, 330, 240, 5);
  ctx.fillStyle = '#dfe9f2';
  ctx.font = '22px system-ui, sans-serif';
  let y = 380;
  for (const line of lines) {
    ctx.fillText(line, WORLD.width / 2, y);
    y += 34;
  }
  ctx.restore();
}

export function draw(renderer, world, screen, ghost) {
  const { ctx } = renderer;
  ctx.save();
  if (world.shake > 0.2) {
    ctx.translate((Math.random() - 0.5) * world.shake, (Math.random() - 0.5) * world.shake);
  }
  drawSky(renderer, world);
  drawTerrain(renderer, world);
  drawParts(renderer, world);
  drawParticles(renderer, world);
  drawGhost(renderer, ghost);
  ctx.restore();
  if (screen === 'title') {
    overlayPanel(ctx, 'CONTRAPTION YARD', [
      'Build wild machines from beams, wheels, ropes and motors.',
      'Then let gravity decide whether they work.',
      '',
      'Pick a challenge above, then click to start building.',
      'Space = run / pause    •    1-9 = tools    •    Ctrl+Z = undo',
    ], '#f1c40f');
  } else if (screen === 'win') {
    const w = world.winInfo;
    overlayPanel(ctx, '★'.repeat(w.stars) + '  SOLVED!  ' + '★'.repeat(w.stars), [
      w.text,
      `Finished in ${w.seconds.toFixed(1)}s with ${w.partsUsed} parts.`,
      '',
      'Press R to try again — or pick another challenge above.',
    ], '#2ecc71');
  } else if (screen === 'lose') {
    overlayPanel(ctx, 'IT FELL APART', [
      world.loseInfo.text,
      '',
      'Press R to rebuild — triangles are stronger than squares.',
    ], '#e74c3c');
  }
}
