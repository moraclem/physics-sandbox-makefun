// main.js — Tumbleworks itself: the game loop, the build/run modes, the
// toolbar and HUD, the camera, and the win checks for each challenge.
// The player builds in build mode, presses RUN (or Space), and the Verlet
// world in physics.js takes over. Break it, improve it, run it again.

import { World } from './physics.js';
import { Renderer } from './render.js';
import { Input } from './input.js';
import { PART_DEFS, countParts, integrity, removeGroup, makeBall } from './parts.js';
import { LEVELS, getLevel, scoreChallenge } from './levels.js';
import { SoundBank } from './audio.js';
import { SCENES } from './demo.js';

const WORLD_W = 2600;
const WORLD_H = 900;

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new Renderer(canvas);
    this.world = new World(WORLD_W, WORLD_H);
    this.input = new Input(canvas, this);
    this.sounds = new SoundBank();
    this.view = { x: 0, y: 0, zoom: 1 };
    this.mode = 'build'; // 'build' | 'run'
    this.level = getLevel('free');
    this.partsUsed = 0;
    this.runTime = 0;
    this.won = false;
    this.banner = null;
    this.bannerUntil = 0;
    this.grabbed = null; // point held by the mouse while running
    this.cargoPoint = null;
    this.towerTimer = 0;
    this.towerHolding = false;
    this.shotMode = null;
    this.lastImpactAt = 0;
    this.buildStart = performance.now();
    this.setupWorld();
    this.buildHud();
    this.attachButtons();
    this.fitView();
    window.addEventListener('resize', () => this.fitView());
    this.world.onBreak = (c, x, y) => {
      this.renderer.particles.debris(x, y, 10, '#b07a3e');
      this.renderer.shake = Math.min(10, this.renderer.shake + 4);
      this.sounds.snap();
    };
    this.world.onImpact = (p, speed) => {
      const now = performance.now();
      if (now - this.lastImpactAt > 90 && speed > 9) {
        this.lastImpactAt = now;
        this.renderer.particles.dust(p.x, p.y, Math.min(10, Math.floor(speed / 4)));
        this.sounds.thud(speed);
        if (speed > 22) this.renderer.shake = Math.min(12, this.renderer.shake + speed / 6);
      }
    };
    this.last = performance.now();
    const loop = (t) => {
      const dt = Math.min(0.033, (t - this.last) / 1000);
      this.last = t;
      this.tick(dt);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  setupWorld() {
    this.world.clearDynamic();
    this.world.ground = [];
    for (const [x1, y1, x2, y2] of this.level.ground) this.world.addGround(x1, y1, x2, y2);
    this.cargoPoint = null;
    if (this.level.cargo) {
      const cargo = makeBall(this.world, this.level.cargo.x, this.level.cargo.y);
      this.cargoPoint = cargo.points[0];
    }
    this.partsUsed = 0;
    this.runTime = 0;
    this.won = false;
    this.towerTimer = 0;
    this.towerHolding = false;
    this.banner = null;
    this.mode = 'build';
    this.updateHud();
  }

  loadLevel(id) {
    this.level = getLevel(id);
    this.setupWorld();
    this.fitView();
    document.querySelectorAll('#levels button').forEach((b) => {
      b.classList.toggle('active', b.dataset.level === id);
    });
    this.setStatus(this.level.goal);
  }

  fitView() {
    const w = window.innerWidth, h = window.innerHeight - 132;
    this.renderer.resize(w, h);
    const zoom = Math.min(w / 1500, h / 700, 1.15);
    this.view.zoom = zoom;
    this.view.x = 60;
    this.view.y = 40;
  }

  tick(dt) {
    if (this.mode === 'run' && !this.won) {
      this.world.step(dt);
      this.runTime += dt;
      this.checkWin(dt);
    }
    this.renderer.particles.update(dt);
    for (const c of this.renderer.clouds) { c.x += c.v * dt; if (c.x > 2600) c.x = -200; }
    this.renderer.draw(this.world, this.view, {
      flag: this.level.flag,
      cargo: this.level.cargo ? { x: this.cargoPoint?.x ?? this.level.cargo.x, y: this.cargoPoint?.y ?? this.level.cargo.y } : null,
      ghost: this.input.ghost(),
      banner: this.banner && performance.now() < this.bannerUntil ? this.banner : null,
    });
    this.updateHudLive();
  }

  checkWin(dt) {
    const s = {
      world: this.world,
      flag: this.level.flag,
      cargo: this.cargoPoint,
    };
    if (this.level.id === 'tower') {
      // Tower: any point above the gold line, holding for 10 seconds.
      const top = Math.min(...this.world.points.map((p) => p.y), Infinity);
      if (top < this.level.heightLine) {
        this.towerTimer += dt;
        if (!this.towerHolding) { this.towerHolding = true; this.setStatus('Tower over the line — hold it for 10 seconds!'); }
        if (this.towerTimer >= 10) this.winLevel();
      } else {
        this.towerTimer = 0;
        this.towerHolding = false;
      }
      return;
    }
    if (this.level.winCheck && this.level.winCheck(s)) this.winLevel();
  }

  winLevel() {
    if (this.won) return;
    this.won = true;
    const result = scoreChallenge(this.level, countParts(this.world), integrity(this.world), this.runTime);
    const stars = '★'.repeat(result.stars) + '☆'.repeat(3 - result.stars);
    this.banner = {
      text: `Challenge complete! ${stars}`,
      sub: `${this.level.name} — ${result.partsUsed} parts (par ${result.par}) · ${result.integrity}% intact · ${result.seconds}s`,
      color: 'rgba(30,80,35,0.92)',
    };
    this.bannerUntil = performance.now() + 6000;
    this.sounds.win();
    this.setStatus(`You did it — ${this.level.name} complete! ${stars}`);
    this.updateHud();
  }

  toggleRun() {
    if (this.mode === 'build') this.startRun();
    else this.stopRun();
  }

  startRun() {
    this.mode = 'run';
    this.runTime = 0;
    this.won = false;
    this.banner = null;
    this.sounds.ensure();
    document.getElementById('runBtn').textContent = '⏸ Pause build';
    document.getElementById('runBtn').classList.add('running');
    this.setStatus('Running — grab parts with the mouse to fling them. Space to stop.');
  }

  stopRun() {
    this.mode = 'build';
    document.getElementById('runBtn').textContent = '▶ Run';
    document.getElementById('runBtn').classList.remove('running');
    this.setStatus('Build mode — place parts, then press Run.');
  }

  resetBuild() {
    // Keep the ground and the cargo; clear everything the player built.
    const keep = new Set();
    if (this.cargoPoint) keep.add(this.cargoPoint.group);
    const groups = new Set(this.world.points.map((p) => p.group));
    for (const g of groups) {
      if (!keep.has(g)) removeGroup(this.world, g);
    }
    this.partsUsed = 0;
    this.stopRun();
    this.setStatus('Cleared. Build again!');
  }

  noteBuild(cost) {
    this.partsUsed += cost;
    this.sounds.ensure();
    this.sounds.pop();
    this.updateHud();
  }

  grabPoint(x, y) {
    let best = null, bestD = 30;
    for (const p of this.world.points) {
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) { best = p; bestD = d; }
    }
    this.grabbed = best;
  }

  moveGrab(x, y) {
    if (!this.grabbed) return;
    // Drag the point toward the cursor with a springy pull.
    this.grabbed.x += (x - this.grabbed.x) * 0.5;
    this.grabbed.y += (y - this.grabbed.y) * 0.5;
  }

  releaseGrab() { this.grabbed = null; }

  // Step the simulation forward without waiting for frames (screenshot mode).
  fastForward(seconds) {
    const steps = Math.round(seconds / (1 / 60));
    for (let i = 0; i < steps; i++) {
      this.world.step(1 / 60);
      this.runTime += 1 / 60;
      if (!this.won) this.checkWin(1 / 60);
    }
  }

  setTool(tool) { this.input.selectTool(tool); }

  onToolChange(tool) {
    document.querySelectorAll('#toolbar button').forEach((b) => {
      b.classList.toggle('active', b.dataset.tool === tool);
    });
    const def = PART_DEFS[tool];
    document.getElementById('toolHint').textContent = def.hint;
  }

  setStatus(text) {
    document.getElementById('status').textContent = text;
  }

  buildHud() {
    // Toolbar buttons, one per part, built from PART_DEFS so the toolbar
    // always matches the parts the game can actually place.
    const bar = document.getElementById('toolbar');
    bar.innerHTML = '';
    for (const [key, def] of Object.entries(PART_DEFS)) {
      const b = document.createElement('button');
      b.dataset.tool = key;
      b.innerHTML = `<span class="ico">${def.icon}</span><span class="nm">${def.name}</span><span class="cost">${def.cost > 0 ? def.cost + ' pt' : 'free'}</span>`;
      b.title = def.hint;
      b.addEventListener('click', () => { this.sounds.ensure(); this.setTool(key); });
      bar.appendChild(b);
    }
    const lv = document.getElementById('levels');
    lv.innerHTML = '';
    for (const l of LEVELS) {
      const b = document.createElement('button');
      b.dataset.level = l.id;
      b.textContent = l.name;
      b.title = l.blurb;
      b.addEventListener('click', () => this.loadLevel(l.id));
      lv.appendChild(b);
    }
    this.onToolChange('beam');
  }

  attachButtons() {
    document.getElementById('runBtn').addEventListener('click', () => this.toggleRun());
    document.getElementById('clearBtn').addEventListener('click', () => this.resetBuild());
    document.getElementById('muteBtn').addEventListener('click', (e) => {
      const muted = this.sounds.toggleMute();
      e.currentTarget.textContent = muted ? '🔇 Muted' : '🔊 Sound';
    });
    document.getElementById('helpBtn').addEventListener('click', () => {
      const h = document.getElementById('help');
      h.style.display = h.style.display === 'none' ? 'block' : 'none';
    });
  }

  updateHud() {
    document.getElementById('partCount').textContent = `Parts: ${countParts(this.world)} · cost ${this.partsUsed}`;
    document.getElementById('integrity').textContent = `Structure: ${Math.round(integrity(this.world) * 100)}% intact`;
    document.getElementById('levelName').textContent = this.level.name;
    document.getElementById('levelGoal').textContent = this.level.goal;
  }

  updateHudLive() {
    document.getElementById('partCount').textContent = `Parts: ${countParts(this.world)} · cost ${this.partsUsed}`;
    if (this.mode === 'run') {
      document.getElementById('integrity').textContent =
        `Structure: ${Math.round(integrity(this.world) * 100)}% intact · ${this.runTime.toFixed(1)}s`;
    }
  }
}

const canvas = document.getElementById('game');
const game = new Game(canvas);
window.Tumbleworks = game; // for screenshots and debugging

// Screenshot mode: ?shot=collapse|build|goal loads a scripted scene.
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot && SCENES[shot]) {
  game.shotMode = shot;
  SCENES[shot](game);
  game.setStatus(`Tumbleworks — ${shot} scene`);
}
