// demo.js — scripted scenes for Tumbleworks' screenshots. Each scene builds
// with the same part functions the player uses (makeBeam, makePlank, ...),
// so a screenshot is a real render of the game's own code, never a mockup.
// main.js calls these when the page loads with ?shot=<scene>.

import { makeBeam, makePlank, makeWheel, makeBall, makeSpring, makeRope, makeBalloon } from './parts.js';

// A tall wooden tower, slightly off-balance, mid-collapse: beams snapping,
// the top leaning hard to the right as gravity takes it.
export function sceneCollapse(game) {
  game.loadLevel('free');
  const w = game.world;
  const baseY = 560;
  // Four storeys of planks and beams, each a little narrower, leaning right.
  let x = 700, lean = 0;
  for (let floor = 0; floor < 4; floor++) {
    const y = baseY - floor * 72;
    const half = 90 - floor * 12;
    makePlank(w, x - half + lean, y, x + half + lean, y);
    makeBeam(w, x - half + lean, y, x - half + lean + 10, y - 72);
    makeBeam(w, x + half + lean, y, x + half + lean + 10, y - 72);
    makeBeam(w, x - half + lean, y, x + half + lean + 10, y - 72);
    lean += 14; // each floor leans a little further right
  }
  // A heavy ball on top to make the fall dramatic, and a spring car beside it.
  makeBall(w, x + lean + 20, baseY - 4 * 72 - 30);
  makeWheel(w, 480, 540, true);
  makeWheel(w, 560, 540, true);
  makeBeam(w, 480, 540, 560, 540);
  makeBeam(w, 480, 540, 520, 490);
  makeBeam(w, 560, 540, 520, 490);
  makeBalloon(w, 940, 300);
  makeRope(w, 940, 334, 900, 420);
  game.startRun();
  // Catch it mid-topple: leaning hard, beams straining, not settled.
  game.fastForward(0.8);
  // Frame the tower large: centre it, zoom in.
  game.view = { x: 110, y: 100, zoom: 1.0 };
  game.updateHud();
}

// A bridge half-built over the gap in build mode: toolbar visible, ghost
// line mid-drag, planks already snapped to the cliff edge.
export function sceneBuild(game) {
  game.loadLevel('gap');
  const w = game.world;
  makePlank(w, 120, 560, 300, 560);
  makePlank(w, 300, 560, 470, 560);
  makeBeam(w, 300, 560, 380, 470);
  makeBeam(w, 470, 560, 380, 470);
  makeBeam(w, 120, 560, 210, 470);
  makeBeam(w, 210, 470, 380, 470);
  // A wheel and a ball staged on the left cliff, waiting to cross.
  makeWheel(w, 180, 530, true);
  makeBall(w, 90, 520);
  game.setTool('beam');
  // Fake a drag in progress so the ghost preview line shows.
  game.input.dragging = true;
  game.input.dragStart = { x: 470, y: 560 };
  game.input.mouse = { x: 640, y: 560 };
  game.input.mouseScreen = { x: 640, y: 560 };
  game.mode = 'build';
  game.updateHud();
}

// The gap challenge, solved: a finished truss bridge, the cargo ball
// rolling across it toward the flag — the visible result of the player's
// build. The truss has a top chord joining the apexes, so the deck cannot
// fold at its joints; both ends are pinned to the cliffs.
export function sceneGoal(game) {
  game.loadLevel('gap');
  const w = game.world;
  // A truss bridge: deck planks sloping gently down to the right, with the
  // truss slung UNDERNEATH the deck (triangular bracing below, apexes joined
  // by a bottom chord) so the deck stays clear for the ball to roll across.
  const deckY = 560;
  const apexes = [];
  for (let i = 0; i < 5; i++) {
    const x0 = 480 + i * 56;
    makePlank(w, x0, deckY + i * 1.5, x0 + 56, deckY + (i + 1) * 1.5);
  }
  for (let i = 0; i < 5; i++) {
    const x0 = 480 + i * 56;
    const apex = { x: x0 + 28, y: deckY + 52 };
    apexes.push(apex);
    makeBeam(w, x0, deckY + i * 1.5, apex.x, apex.y);
    makeBeam(w, x0 + 56, deckY + (i + 1) * 1.5, apex.x, apex.y);
  }
  for (let i = 0; i < apexes.length - 1; i++) {
    makeBeam(w, apexes[i].x, apexes[i].y, apexes[i + 1].x, apexes[i + 1].y);
  }
  // Pin the bridge ends to the cliffs so it holds.
  const leftEnd = w.points.find((p) => Math.abs(p.x - 480) < 4 && Math.abs(p.y - 560) < 4);
  let rightEnd = null, rightD = 1e9;
  for (const p of w.points) {
    const d = Math.hypot(p.x - 760, p.y - 567);
    if (d < rightD) { rightEnd = p; rightD = d; }
  }
  if (leftEnd) leftEnd.pinned = true;
  if (rightEnd) rightEnd.pinned = true;
  // Reuse the level's own cargo ball: move it onto the bridge with a gentle
  // push to the right, so the win check tracks the ball the player sees.
  const cargo = game.cargoPoint;
  cargo.x = 600; cargo.y = 520; cargo.px = 597.5; cargo.py = 520;
  game.startRun();
  game.fastForward(4.5);
  // The win banner was stamped during the fast-forward; keep it up for the
  // screenshot so the goal moment reads.
  if (game.won) game.bannerUntil = performance.now() + 30000;
  game.updateHud();
}

export const SCENES = { collapse: sceneCollapse, build: sceneBuild, goal: sceneGoal };
