// physics.js — a small 2D Verlet physics engine for Tumbleworks.
// Points move by Verlet integration (position + previous position), constraints
// hold them together, and static ground segments collide with them. No library:
// every number here is ours, tuned for chunky, readable motion.

export const GRAVITY = 1400; // px / s^2, tuned so structures feel heavy

export class Point {
  constructor(x, y, opts = {}) {
    this.x = x;
    this.y = y;
    this.px = x; // previous position (Verlet)
    this.py = y;
    this.mass = opts.mass ?? 1;
    this.invMass = this.mass > 0 ? 1 / this.mass : 0;
    this.pinned = !!opts.pinned;
    this.radius = opts.radius ?? 4;
    this.friction = opts.friction ?? 0.4;
    this.restitution = opts.restitution ?? 0.15;
    this.group = opts.group ?? 0; // which part this point belongs to
    this.label = opts.label ?? '';
    // Per-step extras filled in by the world: wind, lift, motor torque.
    this.fx = 0;
    this.fy = 0;
  }
  velocity(dt) {
    return { x: (this.x - this.px) / dt, y: (this.y - this.py) / dt };
  }
  addForce(fx, fy) {
    this.fx += fx;
    this.fy += fy;
  }
}

export class Constraint {
  // kind: 'beam' (rigid, breakable), 'rope' (tension only), 'spring' (elastic),
  //       'strut' (rigid cross-brace inside a part).
  constructor(a, b, opts = {}) {
    this.a = a;
    this.b = b;
    this.kind = opts.kind ?? 'beam';
    this.rest = opts.rest ?? Math.hypot(b.x - a.x, b.y - a.y);
    this.stiffness = opts.stiffness ?? 1;
    this.breakAt = opts.breakAt ?? Infinity; // strain above this snaps it
    this.broken = false;
    this.strain = 0; // 0..1 of breakAt, updated each solve, used for stress colour
    this.springK = opts.springK ?? 0.12;
    this.group = opts.group ?? 0;
  }
  currentLength() {
    return Math.hypot(this.b.x - this.a.x, this.b.y - this.a.y);
  }
}

export class GroundSegment {
  constructor(x1, y1, x2, y2) {
    this.x1 = x1; this.y1 = y1; this.x2 = x2; this.y2 = y2;
  }
}

export class World {
  constructor(width, height) {
    this.width = width;
    this.height = height;
    this.points = [];
    this.constraints = [];
    this.ground = []; // GroundSegment list
    this.wheels = []; // { point, radius, motor, speed } rolling circles
    this.balloons = []; // { point, lift } upward pull
    this.time = 0;
    this.substeps = 3;
    this.iterations = 10;
    this.onBreak = null; // (constraint, x, y) => void
    this.onImpact = null; // (point, speed) => void
  }

  addPoint(p) { this.points.push(p); return p; }
  addConstraint(c) { this.constraints.push(c); return c; }
  addGround(x1, y1, x2, y2) { const s = new GroundSegment(x1, y1, x2, y2); this.ground.push(s); return s; }

  addWheel(point, radius, motor = false) {
    const w = { point, radius, motor, speed: 0 };
    this.wheels.push(w);
    return w;
  }
  addBalloon(point, lift) {
    const b = { point, lift };
    this.balloons.push(b);
    return b;
  }

  // Remove everything the player built, keep the ground.
  clearDynamic() {
    this.points = [];
    this.constraints = [];
    this.wheels = [];
    this.balloons = [];
  }

  step(dt) {
    const sub = dt / this.substeps;
    for (let s = 0; s < this.substeps; s++) {
      this.integrate(sub);
      for (let i = 0; i < this.iterations; i++) this.solveConstraints();
      this.collideGround();
      this.collideBeams();
      this.collideWheels();
    }
    this.time += dt;
  }

  integrate(dt) {
    const g = GRAVITY * dt * dt;
    for (const p of this.points) {
      if (p.pinned) { p.px = p.x; p.py = p.y; p.fx = 0; p.fy = 0; continue; }
      const vx = (p.x - p.px) * 0.999; // light air drag, keeps chaos fair
      const vy = (p.y - p.py) * 0.999;
      p.px = p.x;
      p.py = p.y;
      p.x += vx + p.fx * p.invMass * dt * dt;
      p.y += vy + g + p.fy * p.invMass * dt * dt;
      p.fx = 0;
      p.fy = 0;
    }
    // Balloons pull their point upward, gently, like real lift.
    for (const b of this.balloons) {
      if (b.point.pinned) continue;
      b.point.fy -= b.lift * b.point.mass;
    }
    // Motor wheels spin: a steady forward push at the wheel centre, so a
    // vehicle starts rolling from rest and can climb.
    for (const w of this.wheels) {
      if (!w.motor) continue;
      const p = w.point;
      p.fx += 2600 * p.mass;
    }
  }

  solveConstraints() {
    for (const c of this.constraints) {
      if (c.broken) continue;
      const dx = c.b.x - c.a.x;
      const dy = c.b.y - c.a.y;
      const dist = Math.hypot(dx, dy) || 0.0001;
      const diff = (dist - c.rest) / dist;
      c.strain = c.breakAt === Infinity ? 0 : Math.min(1, Math.abs(dist - c.rest) / (c.breakAt * c.rest * 0.35 + 0.001));
      if (c.kind === 'rope') {
        // Ropes only pull when taut, never push.
        if (dist <= c.rest) continue;
      }
      if (c.kind === 'spring') {
        // Springs pull toward rest length with a soft, bouncy feel: a
        // fraction of the absolute stretch each iteration.
        const f = (dist - c.rest) * c.springK;
        this.applyCorrection(c, dx, dy, dist, f);
        continue;
      }
      // Beam / strut / rope: stiff correction of half the absolute stretch,
      // split by inverse mass. (A relative stretch here would make long
      // beams far softer than short ones — the bridge would sag.)
      this.applyCorrection(c, dx, dy, dist, (dist - c.rest) * 0.5 * c.stiffness);
      // Snap check: a beam stretched far past its rest length breaks.
      if (c.breakAt !== Infinity && Math.abs(dist - c.rest) > c.breakAt * c.rest) {
        c.broken = true;
        c.strain = 1;
        if (this.onBreak) this.onBreak(c, (c.a.x + c.b.x) / 2, (c.a.y + c.b.y) / 2);
      }
    }
  }

  applyCorrection(c, dx, dy, dist, factor) {
    const a = c.a, b = c.b;
    const totalInv = a.invMass + b.invMass;
    if (totalInv === 0) return;
    const ox = (dx / dist) * factor;
    const oy = (dy / dist) * factor;
    // factor already includes the 0.5 split for beams; springs pass their own.
    const wa = a.invMass / totalInv;
    const wb = b.invMass / totalInv;
    if (!a.pinned) { a.x += ox * wa * 2 * (c.kind === 'spring' ? 1 : 1); a.y += oy * wa * 2; }
    if (!b.pinned) { b.x -= ox * wb * 2; b.y -= oy * wb * 2; }
  }

  collideGround() {
    for (const p of this.points) {
      if (p.pinned) continue;
      for (const s of this.ground) {
        const hit = closestOnSegment(p.x, p.y, s);
        const dx = p.x - hit.x;
        const dy = p.y - hit.y;
        const d = Math.hypot(dx, dy);
        const r = p.radius;
        if (d < r && d > 0.0001) {
          const nx = dx / d, ny = dy / d;
          const impact = Math.abs((p.x - p.px) * nx + (p.y - p.py) * ny);
          p.x = hit.x + nx * r;
          p.y = hit.y + ny * r;
          // Friction: bleed off the tangential slide, bounce a little.
          const vx = p.x - p.px, vy = p.y - p.py;
          const vn = vx * nx + vy * ny;
          const tx = -ny, ty = nx;
          const vt = vx * tx + vy * ty;
          // Friction bleeds a little tangential slide per substep; the
          // factor is small because this runs 180 times a second.
          const fr = Math.max(0, 1 - p.friction * 0.004);
          p.px = p.x - (tx * vt * fr + nx * -vn * p.restitution);
          p.py = p.y - (ty * vt * fr + ny * -vn * p.restitution);
          if (impact > 6 && this.onImpact) this.onImpact(p, impact);
        }
      }
    }
  }

  collideBeams() {
    // Points rest on beams and planks, not just on the ground: without this
    // a ball falls straight through a bridge deck. Each rigid constraint is
    // a capsule; a point that is not one of its own endpoints is pushed out
    // of it, with a little friction so balls roll along a deck.
    for (const p of this.points) {
      if (p.pinned) continue;
      for (const c of this.constraints) {
        if (c.broken) continue;
        if (c.kind !== 'beam' && c.kind !== 'strut') continue;
        if (c.a === p || c.b === p) continue;
        const hit = closestOnSegment(p.x, p.y, { x1: c.a.x, y1: c.a.y, x2: c.b.x, y2: c.b.y });
        const dx = p.x - hit.x;
        const dy = p.y - hit.y;
        const d = Math.hypot(dx, dy);
        const r = p.radius + 4;
        if (d < r && d > 0.0001) {
          const nx = dx / d, ny = dy / d;
          p.x = hit.x + nx * r;
          p.y = hit.y + ny * r;
          const vx = p.x - p.px, vy = p.y - p.py;
          const vn = vx * nx + vy * ny;
          const tx = -ny, ty = nx;
          const vt = vx * tx + vy * ty;
          const fr = Math.max(0, 1 - p.friction * 0.004);
          p.px = p.x - (tx * vt * fr + nx * -vn * p.restitution);
          p.py = p.y - (ty * vt * fr + ny * -vn * p.restitution);
        }
      }
    }
  }

  collideWheels() {
    // Wheels roll on the ground: push the wheel centre up to radius distance
    // and convert spin into forward motion through friction.
    for (const w of this.wheels) {
      const p = w.point;
      if (p.pinned) continue;
      for (const s of this.ground) {
        const hit = closestOnSegment(p.x, p.y, s);
        const dx = p.x - hit.x, dy = p.y - hit.y;
        const d = Math.hypot(dx, dy);
        if (d < w.radius && d > 0.0001) {
          const nx = dx / d, ny = dy / d;
          p.x = hit.x + nx * w.radius;
          p.y = hit.y + ny * w.radius;
          // Rolling: keep the wheel spinning along the surface. A motor
          // wheel aims for a steady rolling speed; a free wheel just keeps
          // most of the speed it already has.
          const vx = p.x - p.px;
          const tx = -ny, ty = nx;
          const vt = vx * tx + (p.y - p.py) * ty;
          const roll = w.motor ? 1.2 : 0; // px per substep (~215 px/s)
          const target = vt * 0.85 + roll * 0.15;
          p.px = p.x - tx * target;
          p.py = p.y - ty * target - (p.y - p.py) * 0.1;
          w.speed = target;
        }
      }
    }
  }
}

export function closestOnSegment(px, py, s) {
  const dx = s.x2 - s.x1, dy = s.y2 - s.y1;
  const len2 = dx * dx + dy * dy || 1;
  let t = ((px - s.x1) * dx + (py - s.y1) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  return { x: s.x1 + dx * t, y: s.y1 + dy * t };
}
