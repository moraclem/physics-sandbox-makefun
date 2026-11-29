// levels.js — the challenges of Tumbleworks. Free Build is the open sandbox;
// the three challenges give the player a goal beyond free play, each with a
// win condition the game checks every frame while the simulation runs.

export const LEVELS = [
  {
    id: 'free',
    name: 'Free Build',
    blurb: 'An open field. Build anything — towers, cars, cranes, chaos — and smash it.',
    par: 0,
    // Flat ground, a small hill on the right for rolling things down.
    ground: [
      [-400, 560, 2000, 560],
      [2000, 560, 2400, 420],
      [2400, 420, 3000, 420],
    ],
    flag: null,
    cargo: null,
    goal: 'Build something wonderful, then press RUN and watch it tumble.',
    winCheck: null, // free play never "wins" — it is the sandbox itself
  },
  {
    id: 'gap',
    name: 'Cross the Gap',
    blurb: 'A cargo ball waits on the left cliff. Bridge the gap and roll it to the flag.',
    par: 6,
    ground: [
      [-400, 560, 560, 560],   // left cliff
      [760, 560, 2000, 560],   // right cliff — the gap is 200px wide
      [2000, 560, 2400, 420],
    ],
    flag: { x: 1180, y: 560 },
    cargo: { x: 120, y: 520 },
    goal: 'Get the iron ball to the flag. Bridge the gap — beams snap to the cliffs.',
    winCheck: (s) => s.cargo && Math.hypot(s.cargo.x - s.flag.x, s.cargo.y - s.flag.y) < 46,
  },
  {
    id: 'hill',
    name: 'Climb the Hill',
    blurb: 'Build a vehicle with motor wheels and drive it up the hill to the flag.',
    par: 8,
    ground: [
      [-400, 560, 700, 560],
      [700, 560, 1150, 380],   // the hill
      [1150, 380, 2000, 380],  // the plateau
    ],
    flag: { x: 1650, y: 380 },
    cargo: null,
    goal: 'Build a vehicle (motor wheels + beams) and drive it to the flag on the plateau.',
    winCheck: (s) => {
      // Any motor wheel reaching the plateau near the flag wins.
      for (const w of s.world.wheels) {
        if (w.motor && Math.hypot(w.point.x - s.flag.x, w.point.y - s.flag.y) < 90) return true;
      }
      return false;
    },
  },
  {
    id: 'tower',
    name: 'Tower High',
    blurb: 'Build a tower that reaches the gold line and survives 10 seconds of gravity.',
    par: 10,
    ground: [
      [-400, 560, 2000, 560],
    ],
    flag: null,
    cargo: null,
    goal: 'Build a tower whose top crosses the gold line (y = 180) and holds for 10 seconds.',
    winCheck: null, // tower uses its own timed check in main.js
    heightLine: 180,
  },
];

// Score a finished challenge: stars out of 3, from parts used vs par and
// how much of the structure survived.
export function scoreChallenge(level, partsUsed, integrity, seconds) {
  let stars = 1;
  if (partsUsed <= level.par) stars = 2;
  if (partsUsed <= level.par && integrity >= 0.9) stars = 3;
  if (integrity < 0.5) stars = Math.max(1, stars - 1);
  return {
    stars,
    partsUsed,
    par: level.par,
    integrity: Math.round(integrity * 100),
    seconds: Math.round(seconds * 10) / 10,
  };
}

export function getLevel(id) {
  return LEVELS.find((l) => l.id === id) ?? LEVELS[0];
}
