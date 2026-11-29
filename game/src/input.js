// Contraption Yard — mouse and keyboard input: tool selection, drag-to-place
// for beams and ropes, click-to-place for wheels, balls and crates, click a
// wheel to motorise it, click a joint to pin it, and drag to grab parts.
// Coordinates are converted from the canvas (stretched to the window) into
// the 1280x800 world.
import { PHYS, TOOLS, WORLD } from './config.js';
import { addBall, addBeam, addBeamSmart, addCrate, addMotor, addRope, addWheel, nearestPoint, partAt, removePart, togglePin } from './parts.js';
import { playClick } from './audio.js';

export function createInput(canvas, world, hooks) {
  const state = {
    tool: 'beam',
    dragging: false,
    startX: 0,
    startY: 0,
    mouseX: 0,
    mouseY: 0,
    grabbed: -1, // point index being dragged by the grab tool
    ghost: null, // {kind,x1,y1,x2,y2,radius,ok,label}
  };

  function toWorld(ev) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((ev.clientX - rect.left) / rect.width) * WORLD.width,
      y: ((ev.clientY - rect.top) / rect.height) * WORLD.height,
    };
  }

  function setTool(id) {
    state.tool = id;
    state.dragging = false;
    state.grabbed = -1;
    state.ghost = null;
    hooks.onTool(id);
  }

  function snapToPoint(x, y) {
    const idx = nearestPoint(world.parts, x, y, 26);
    if (idx === -1) return { x, y };
    const p = world.engine.points[idx];
    return { x: p.x, y: p.y };
  }

  function updateGhost() {
    if (!state.dragging) {
      state.ghost = null;
      return;
    }
    const { tool } = state;
    if (tool === 'beam' || tool === 'rope') {
      const len = Math.hypot(state.mouseX - state.startX, state.mouseY - state.startY);
      const max = tool === 'beam' ? PHYS.maxBeam : PHYS.maxRope;
      const ok = len >= 12 && len <= max;
      const s = snapToPoint(state.mouseX, state.mouseY);
      state.ghost = {
        kind: tool,
        x1: state.startX,
        y1: state.startY,
        x2: s.x,
        y2: s.y,
        ok,
        label: ok ? `${Math.round(len)} px` : len < 12 ? 'too short' : `max ${max} px`,
      };
    } else if (tool === 'wheel' || tool === 'ball' || tool === 'crate') {
      state.ghost = { kind: tool, x2: state.mouseX, y2: state.mouseY, radius: tool === 'wheel' ? 26 : tool === 'ball' ? 16 : 32, ok: true };
    }
  }

  function finishDrag() {
    const { tool } = state;
    const reg = world.parts;
    let id = null;
    if (tool === 'beam') {
      const len = Math.hypot(state.mouseX - state.startX, state.mouseY - state.startY);
      if (len >= 12 && len <= PHYS.maxBeam) {
        // Snaps onto nearby joints, so beams join into structures.
        id = addBeamSmart(reg, state.startX, state.startY, state.mouseX, state.mouseY);
      }
    } else if (tool === 'rope') {
      const len = Math.hypot(state.mouseX - state.startX, state.mouseY - state.startY);
      if (len >= 12 && len <= PHYS.maxRope) id = addRope(reg, state.startX, state.startY, state.mouseX, state.mouseY);
    }
    if (id) {
      world.addedStack.push(id);
      playClick();
      hooks.onBuild();
    }
    state.dragging = false;
    state.ghost = null;
  }

  function clickAt(x, y) {
    const reg = world.parts;
    const { tool } = state;
    let id = null;
    if (tool === 'wheel') id = addWheel(reg, x, y);
    else if (tool === 'ball') id = addBall(reg, x, y);
    else if (tool === 'crate') id = addCrate(reg, x, y);
    else if (tool === 'motor') {
      const part = partAt(reg, x, y, 46);
      if (part && part.kind === 'wheel') {
        if (part.data.motor) {
          // Second click reverses the motor.
          part.data.dir = -part.data.dir;
          part.wheels[0].motor.dir = part.data.dir;
        } else {
          addMotor(reg, part.id, 0.85, 1);
        }
        playClick();
        hooks.onBuild();
        return;
      }
    } else if (tool === 'pin') {
      const idx = nearestPoint(reg, x, y, 30);
      if (idx !== -1) {
        const pinned = togglePin(reg, idx);
        hooks.onMessage(pinned ? 'Joint pinned.' : 'Joint unpinned.');
        playClick();
      }
      return;
    } else if (tool === 'erase') {
      const part = partAt(reg, x, y, 34);
      if (part) {
        removePart(reg, part.id);
        world.addedStack = world.addedStack.filter((pid) => pid !== part.id);
        playClick();
        hooks.onBuild();
      }
      return;
    }
    if (id) {
      world.addedStack.push(id);
      playClick();
      hooks.onBuild();
    }
  }

  canvas.addEventListener('mousedown', (ev) => {
    const p = toWorld(ev);
    state.mouseX = p.x;
    state.mouseY = p.y;
    if (world.screen === 'title') {
      hooks.onStart();
      return;
    }
    if (state.tool === 'grab') {
      const idx = nearestPoint(world.parts, p.x, p.y, 30);
      if (idx !== -1) {
        state.grabbed = idx;
        state.dragging = true;
      }
      return;
    }
    if (state.tool === 'beam' || state.tool === 'rope') {
      const s = snapToPoint(p.x, p.y);
      state.startX = s.x;
      state.startY = s.y;
      state.dragging = true;
      updateGhost();
      return;
    }
    clickAt(p.x, p.y);
  });

  canvas.addEventListener('mousemove', (ev) => {
    const p = toWorld(ev);
    state.mouseX = p.x;
    state.mouseY = p.y;
    if (state.grabbed !== -1) {
      const pt = world.engine.points[state.grabbed];
      pt.x = p.x;
      pt.y = p.y;
      pt.px = p.x;
      pt.py = p.y;
    }
    updateGhost();
  });

  window.addEventListener('mouseup', () => {
    if (state.grabbed !== -1) {
      state.grabbed = -1;
      state.dragging = false;
      return;
    }
    if (state.dragging) finishDrag();
  });

  window.addEventListener('keydown', (ev) => {
    if (ev.target && (ev.target.tagName === 'SELECT' || ev.target.tagName === 'INPUT')) return;
    const tool = TOOLS.find((t) => t.key === ev.key);
    if (tool) {
      setTool(tool.id);
      return;
    }
    if (ev.code === 'Space') {
      ev.preventDefault();
      hooks.onTogglePlay();
    } else if (ev.key === 'r' || ev.key === 'R') {
      hooks.onReset();
    } else if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'z') {
      ev.preventDefault();
      const last = world.addedStack.pop();
      if (last) {
        removePart(world.parts, last);
        hooks.onBuild();
      }
    } else if (ev.key === 'Delete' || ev.key === 'Backspace') {
      const part = partAt(world.parts, state.mouseX, state.mouseY, 34);
      if (part) {
        removePart(world.parts, part.id);
        hooks.onBuild();
      }
    }
  });

  return { state, setTool };
}
