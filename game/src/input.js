// input.js — mouse and keyboard for Tumbleworks. The player picks a part
// from the toolbar, then drags on the canvas to place it. Drag parts (beam,
// plank, spring, rope) preview a dashed ghost line and snap their ends to
// nearby points; click parts (wheel, motor, ball, balloon, pin, eraser) act
// where the player clicks. Space runs/pauses, R resets the build.

import { PART_DEFS, makeBeam, makePlank, makeWheel, makeBall, makeSpring, makeRope, makeBalloon, removeGroup, groupAt, snapPoint } from './parts.js';

const DRAG_TOOLS = new Set(['beam', 'plank', 'spring', 'rope']);

export class Input {
  constructor(canvas, game) {
    this.canvas = canvas;
    this.game = game; // main.js Game instance (owns world, mode, selection)
    this.tool = 'beam';
    this.dragging = false;
    this.dragStart = null; // {x, y} in world coords
    this.mouse = { x: 0, y: 0 }; // world coords
    this.mouseScreen = { x: 0, y: 0 };
    this.attach();
  }

  toWorld(clientX, clientY) {
    const r = this.canvas.getBoundingClientRect();
    const sx = clientX - r.left, sy = clientY - r.top;
    const view = this.game.view;
    return { x: sx / view.zoom + view.x, y: sy / view.zoom + view.y, sx, sy };
  }

  attach() {
    const c = this.canvas;
    c.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      c.setPointerCapture(e.pointerId);
      const w = this.toWorld(e.clientX, e.clientY);
      this.mouse = { x: w.x, y: w.y };
      this.mouseScreen = { x: w.sx, y: w.sy };
      if (this.game.mode === 'run') {
        // While running, dragging grabs the nearest point and flings it.
        this.game.grabPoint(w.x, w.y);
        return;
      }
      if (DRAG_TOOLS.has(this.tool)) {
        this.dragging = true;
        this.dragStart = { x: w.x, y: w.y };
      } else {
        this.clickTool(w.x, w.y);
      }
    });
    c.addEventListener('pointermove', (e) => {
      const w = this.toWorld(e.clientX, e.clientY);
      this.mouse = { x: w.x, y: w.y };
      this.mouseScreen = { x: w.sx, y: w.sy };
      if (this.game.mode === 'run') this.game.moveGrab(w.x, w.y);
    });
    c.addEventListener('pointerup', (e) => {
      const w = this.toWorld(e.clientX, e.clientY);
      if (this.game.mode === 'run') { this.game.releaseGrab(); return; }
      if (this.dragging && this.dragStart) {
        this.finishDrag(this.dragStart.x, this.dragStart.y, w.x, w.y);
      }
      this.dragging = false;
      this.dragStart = null;
    });
    c.addEventListener('pointerleave', () => {
      this.dragging = false;
      this.dragStart = null;
    });
    window.addEventListener('keydown', (e) => this.onKey(e));
  }

  onKey(e) {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    const k = e.key.toLowerCase();
    if (k === ' ') { e.preventDefault(); this.game.toggleRun(); }
    else if (k === 'r') this.game.resetBuild();
    else if (k === 'escape') this.game.stopRun();
    else if (k === '1') this.selectTool('beam');
    else if (k === '2') this.selectTool('plank');
    else if (k === '3') this.selectTool('wheel');
    else if (k === '4') this.selectTool('motor');
    else if (k === '5') this.selectTool('ball');
    else if (k === '6') this.selectTool('spring');
    else if (k === '7') this.selectTool('rope');
    else if (k === '8') this.selectTool('balloon');
    else if (k === '9') this.selectTool('pin');
    else if (k === '0' || k === 'x') this.selectTool('erase');
  }

  selectTool(tool) {
    this.tool = tool;
    this.game.onToolChange(tool);
  }

  clickTool(x, y) {
    const world = this.game.world;
    const def = PART_DEFS[this.tool];
    switch (this.tool) {
      case 'wheel': makeWheel(world, x, y, false); break;
      case 'motor': makeWheel(world, x, y, true); break;
      case 'ball': makeBall(world, x, y); break;
      case 'balloon': makeBalloon(world, x, y); break;
      case 'pin': {
        const p = snapPoint(world, x, y, -1);
        if (p) { p.pinned = !p.pinned; }
        break;
      }
      case 'erase': {
        const g = groupAt(world, x, y);
        if (g !== null) removeGroup(world, g);
        break;
      }
      default: break;
    }
    if (this.tool !== 'erase' && this.tool !== 'pin') this.game.noteBuild(def.cost);
  }

  finishDrag(x1, y1, x2, y2) {
    const world = this.game.world;
    const len = Math.hypot(x2 - x1, y2 - y1);
    if (len < 10) return; // a tap, not a drag — nothing to build
    let part = null;
    switch (this.tool) {
      case 'beam': part = makeBeam(world, x1, y1, x2, y2); break;
      case 'plank': part = makePlank(world, x1, y1, x2, y2); break;
      case 'spring': part = makeSpring(world, x1, y1, x2, y2); break;
      case 'rope': part = makeRope(world, x1, y1, x2, y2); break;
      default: break;
    }
    if (part) this.game.noteBuild(PART_DEFS[this.tool].cost);
  }

  // The drag ghost line the renderer draws while placing.
  ghost() {
    if (!this.dragging || !this.dragStart) return null;
    const len = Math.hypot(this.mouse.x - this.dragStart.x, this.mouse.y - this.dragStart.y);
    return {
      x1: this.dragStart.x, y1: this.dragStart.y,
      x2: this.mouse.x, y2: this.mouse.y,
      valid: len >= 10,
    };
  }

  // The snap target under the cursor, for the hover highlight.
  snapTarget() {
    if (this.game.mode !== 'build') return null;
    return snapPoint(this.game.world, this.mouse.x, this.mouse.y);
  }
}
