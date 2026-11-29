// Contraption Yard — shared constants: world size, physics tuning, palette,
// tool list and the three challenges. One file, no imports, so every module
// can read the same numbers without a cycle.
export const WORLD = { width: 1280, height: 800, groundY: 640 };

export const PHYS = {
  gravity: 980, // px / s^2
  damping: 0.999, // verlet air drag per substep
  substeps: 2, // substeps per 1/60 s frame
  iterations: 14, // constraint relaxation passes per substep
  breakStrain: 0.32, // rod snaps past this stretch
  friction: 0.35, // ground friction on sliding points
  restitution: 0.25, // bounce of balls and crates
  maxBeam: 280, // longest single beam a player can drag
  maxRope: 420, // longest single rope a player can drag
};

export const COLORS = {
  skyTop: '#7ec8f7',
  skyBottom: '#e8f6ff',
  hillFar: '#9ccb8e',
  hillNear: '#6fae62',
  groundTop: '#69a84f',
  groundDirt: '#8a6b48',
  groundDark: '#6b4f33',
  wood: '#b07a3e',
  woodDark: '#8a5a28',
  woodLight: '#d09a58',
  metal: '#5b6b7a',
  metalDark: '#39434f',
  tire: '#22262b',
  hub: '#e74c3c',
  rope: '#d9c08a',
  crate: '#c98f4a',
  ball: '#e67e22',
  zone: '#2ecc71',
  flag: '#e74c3c',
  ghost: 'rgba(255,255,255,0.85)',
  text: '#22303c',
};

// Tools in toolbar order. key = keyboard shortcut, label = toolbar caption.
export const TOOLS = [
  { id: 'grab', key: '1', label: 'Grab', hint: 'Drag parts around' },
  { id: 'beam', key: '2', label: 'Beam', hint: 'Drag to lay a wooden beam' },
  { id: 'wheel', key: '3', label: 'Wheel', hint: 'Click to drop a wheel' },
  { id: 'rope', key: '4', label: 'Rope', hint: 'Drag from a part to tie a rope' },
  { id: 'motor', key: '5', label: 'Motor', hint: 'Click a wheel to motorise it' },
  { id: 'ball', key: '6', label: 'Ball', hint: 'Click to drop a bouncy ball' },
  { id: 'crate', key: '7', label: 'Crate', hint: 'Click to drop a crate' },
  { id: 'pin', key: '8', label: 'Pin', hint: 'Click a joint to pin it in place' },
  { id: 'erase', key: '9', label: 'Erase', hint: 'Click a part to remove it' },
];

export const PART_COST = { beam: 1, wheel: 3, rope: 1, motor: 2, ball: 1, crate: 2, pin: 0 };

// Challenges: goal text, win test data and the prebuilt starter shown in shots.
export const CHALLENGES = {
  gap: {
    id: 'gap',
    name: 'Gap Runner',
    short: 'Cross the chasm',
    goal: 'Build a vehicle, load the crate, and carry it across the chasm into the green zone.',
    tip: 'Motorised wheels are your engine. Beams are your chassis. Keep it light!',
  },
  flag: {
    id: 'flag',
    name: 'Sky Flag',
    short: 'Touch the flag',
    goal: 'Get any part of your machine to touch the red flag on top of the tower.',
    tip: 'Ropes and tall towers help. A catapult works too — if it survives.',
  },
  load: {
    id: 'load',
    name: 'Load Test',
    short: 'Hold the anvil',
    goal: 'Build a stand on the platform, then hold the falling anvil up for 10 seconds.',
    tip: 'Triangles are strong. Boxes are not. Brace every joint.',
  },
};

export const STORAGE_BEST = 'contraption-yard-best';
