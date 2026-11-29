// parts.js — the buildable pieces of Tumbleworks and how each one is made
// from physics points and constraints. Every part is a small group of points
// joined by constraints; parts join to each other when their endpoints snap
// together (within SNAP_PX), so a bridge is really one connected structure.

import { Point, Constraint } from './physics.js';

export const SNAP_PX = 16;

export const PART_DEFS = {
  beam:   { name: 'Wood Beam',  icon: '▬', color: '#b07a3e', cost: 1, hint: 'Drag to lay a beam. Ends snap to other parts.' },
  plank:  { name: 'Plank',     icon: '▭', color: '#c98f4e', cost: 1, hint: 'Drag to lay a wide plank — a floor or a ramp.' },
  wheel:  { name: 'Wheel',     icon: '◉', color: '#3a3f4a', cost: 2, hint: 'Click to drop a wheel. It rolls on the ground.' },
  motor:  { name: 'Motor Wheel', icon: '⚙', color: '#c94f3d', cost: 3, hint: 'Click to drop a motor wheel. It drives your vehicle.' },
  ball:   { name: 'Iron Ball', icon: '●', color: '#5a6472', cost: 2, hint: 'Click to drop a heavy ball — weight, cargo, or a wrecking ball.' },
  spring: { name: 'Spring',    icon: '∿', color: '#3d8fc9', cost: 2, hint: 'Drag between two points to join them with a spring.' },
  rope:   { name: 'Rope',      icon: '～', color: '#8a6d3b', cost: 1, hint: 'Drag between two points to tie them with rope.' },
  balloon:{ name: 'Balloon',   icon: '○', color: '#d94f7a', cost: 2, hint: 'Click to tie a balloon to a point. It lifts.' },
  pin:    { name: 'Anchor Pin', icon: '✚', color: '#e8b93d', cost: 1, hint: 'Click a point to pin it in place. Click again to unpin.' },
  erase:  { name: 'Eraser',    icon: '✕', color: '#888888', cost: 0, hint: 'Click a part to remove it.' },
};

let nextGroup = 1;
export function newGroupId() { return nextGroup++; }

// Find an existing point near (x, y) to snap to, or null.
export function snapPoint(world, x, y, excludeGroup = -1) {
  let best = null, bestD = SNAP_PX;
  for (const p of world.points) {
    if (p.group === excludeGroup) continue;
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) { best = p; bestD = d; }
  }
  return best;
}

// A beam: two points joined by a rigid, breakable constraint. Drag from a to b.
export function makeBeam(world, ax, ay, bx, by) {
  const g = newGroupId();
  const a = snapPoint(world, ax, ay) ?? world.addPoint(new Point(ax, ay, { mass: 1, radius: 5, group: g }));
  const b = snapPoint(world, bx, by) ?? world.addPoint(new Point(bx, by, { mass: 1, radius: 5, group: g }));
  const len = Math.hypot(bx - ax, by - ay);
  const c = world.addConstraint(new Constraint(a, b, {
    kind: 'beam', rest: Math.max(len, 8), breakAt: 0.55, group: g,
  }));
  return { kind: 'beam', group: g, points: [a, b], constraints: [c] };
}

// A plank: a rectangle of four points with edge + diagonal braces — stiff.
export function makePlank(world, ax, ay, bx, by) {
  const g = newGroupId();
  const dx = bx - ax, dy = by - ay;
  const len = Math.hypot(dx, dy);
  if (len < 12) return null;
  const nx = -dy / len * 7, ny = dx / len * 7; // half-thickness
  const a = snapPoint(world, ax, ay) ?? world.addPoint(new Point(ax, ay, { mass: 1.2, radius: 6, group: g }));
  const b = snapPoint(world, bx, by) ?? world.addPoint(new Point(bx, by, { mass: 1.2, radius: 6, group: g }));
  const a2 = world.addPoint(new Point(ax + nx, ay + ny, { mass: 1.2, radius: 6, group: g }));
  const b2 = world.addPoint(new Point(bx + nx, by + ny, { mass: 1.2, radius: 6, group: g }));
  const cs = [
    new Constraint(a, b, { kind: 'beam', breakAt: 0.5, group: g }),
    new Constraint(a2, b2, { kind: 'beam', breakAt: 0.5, group: g }),
    new Constraint(a, a2, { kind: 'strut', stiffness: 1, group: g }),
    new Constraint(b, b2, { kind: 'strut', stiffness: 1, group: g }),
    new Constraint(a, b2, { kind: 'strut', stiffness: 1, group: g }),
    new Constraint(a2, b, { kind: 'strut', stiffness: 1, group: g }),
  ];
  for (const c of cs) world.addConstraint(c);
  return { kind: 'plank', group: g, points: [a, b, a2, b2], constraints: cs };
}

// A wheel: a centre point with a rolling circle. Motor wheels drive.
export function makeWheel(world, x, y, motor = false) {
  const g = newGroupId();
  const c = world.addPoint(new Point(x, y, { mass: motor ? 2.5 : 2, radius: 6, group: g }));
  const w = world.addWheel(c, 20, motor);
  return { kind: motor ? 'motor' : 'wheel', group: g, points: [c], constraints: [], wheel: w };
}

// A heavy iron ball: cargo, counterweight, or wrecking ball.
export function makeBall(world, x, y) {
  const g = newGroupId();
  const p = world.addPoint(new Point(x, y, { mass: 6, radius: 13, group: g }));
  return { kind: 'ball', group: g, points: [p], constraints: [] };
}

// A spring between two snapped (or fresh) points.
export function makeSpring(world, ax, ay, bx, by) {
  const g = newGroupId();
  const a = snapPoint(world, ax, ay) ?? world.addPoint(new Point(ax, ay, { mass: 0.6, radius: 4, group: g }));
  const b = snapPoint(world, bx, by) ?? world.addPoint(new Point(bx, by, { mass: 0.6, radius: 4, group: g }));
  const c = world.addConstraint(new Constraint(a, b, {
    kind: 'spring', springK: 0.09, breakAt: Infinity, group: g,
  }));
  return { kind: 'spring', group: g, points: [a, b], constraints: [c] };
}

// A rope between two snapped (or fresh) points.
export function makeRope(world, ax, ay, bx, by) {
  const g = newGroupId();
  const a = snapPoint(world, ax, ay) ?? world.addPoint(new Point(ax, ay, { mass: 0.5, radius: 4, group: g }));
  const b = snapPoint(world, bx, by) ?? world.addPoint(new Point(bx, by, { mass: 0.5, radius: 4, group: g }));
  const c = world.addConstraint(new Constraint(a, b, {
    kind: 'rope', breakAt: Infinity, group: g,
  }));
  return { kind: 'rope', group: g, points: [a, b], constraints: [c] };
}

// A balloon tied to the nearest point: lifts whatever it is tied to.
export function makeBalloon(world, x, y) {
  const g = newGroupId();
  const anchor = snapPoint(world, x, y + 34) ?? world.addPoint(new Point(x, y + 34, { mass: 0.5, radius: 4, group: g }));
  const top = world.addPoint(new Point(x, y, { mass: 0.3, radius: 4, group: g }));
  const c = world.addConstraint(new Constraint(top, anchor, { kind: 'rope', group: g }));
  const b = world.addBalloon(top, 1650);
  return { kind: 'balloon', group: g, points: [top, anchor], constraints: [c], balloon: b };
}

// Remove every point/constraint/wheel/balloon of one part group.
export function removeGroup(world, group) {
  world.points = world.points.filter((p) => p.group !== group);
  world.constraints = world.constraints.filter((c) => c.group !== group);
  world.wheels = world.wheels.filter((w) => w.point.group !== group);
  world.balloons = world.balloons.filter((b) => b.point.group !== group);
}

// Find the part group whose point is nearest (x, y).
export function groupAt(world, x, y, maxD = 22) {
  let best = null, bestD = maxD;
  for (const p of world.points) {
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) { best = p.group; bestD = d; }
  }
  // Wheels are circles: check their centre too.
  for (const w of world.wheels) {
    const d = Math.hypot(w.point.x - x, w.point.y - y);
    if (d < w.radius + 6 && d < bestD + 10) return w.point.group;
  }
  return best;
}

// Count the parts the player has placed (by group).
export function countParts(world) {
  return new Set(world.points.map((p) => p.group)).size;
}

// How much of the structure is still intact: 1 = nothing broke.
export function integrity(world) {
  const live = world.constraints.filter((c) => c.kind === 'beam' || c.kind === 'strut');
  if (live.length === 0) return 1;
  const broken = live.filter((c) => c.broken).length;
  return 1 - broken / live.length;
}
