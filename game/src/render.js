// render.js — draws the Tumbleworks world on canvas: a sky with parallax
// hills, textured ground, wood beams with grain, steel wheels, ropes, springs,
// balloons, and the dust and debris that make impacts read as weight.

export class Particles {
  constructor() { this.list = []; }
  dust(x, y, n, color = '#c9b18a') {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = 20 + Math.random() * 90;
      this.list.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 30, life: 0.5 + Math.random() * 0.5, max: 1, size: 2 + Math.random() * 4, color });
    }
  }
  debris(x, y, n, color) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = 60 + Math.random() * 220;
      this.list.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 80, life: 0.6 + Math.random() * 0.6, max: 1.2, size: 2 + Math.random() * 3, color, grav: 900 });
    }
  }
  update(dt) {
    for (const p of this.list) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += (p.grav ?? 300) * dt;
      p.vx *= 0.98;
    }
    this.list = this.list.filter((p) => p.life > 0);
  }
  draw(ctx) {
    for (const p of this.list) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.particles = new Particles();
    this.shake = 0; // screen shake on hard impacts
    this.clouds = [];
    for (let i = 0; i < 7; i++) {
      this.clouds.push({ x: Math.random() * 2400, y: 30 + Math.random() * 130, s: 0.6 + Math.random() * 0.9, v: 4 + Math.random() * 8 });
    }
  }

  resize(w, h) {
    this.canvas.width = w;
    this.canvas.height = h;
  }

  draw(world, view, state) {
    const ctx = this.ctx;
    const W = this.canvas.width, H = this.canvas.height;
    ctx.save();
    if (this.shake > 0.3) {
      ctx.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
      this.shake *= 0.88;
    }
    this.drawSky(ctx, W, H, view);
    this.drawGround(ctx, world, view);
    if (state.flag) this.drawFlag(ctx, state.flag, view);
    if (state.cargo) this.drawCargo(ctx, state.cargo, view);
    this.drawConstraints(ctx, world, view);
    this.drawPoints(ctx, world, view);
    this.drawWheels(ctx, world, view);
    this.drawBalloons(ctx, world, view);
    this.particles.draw(ctx);
    if (state.ghost) this.drawGhost(ctx, state.ghost, view);
    ctx.restore();
    if (state.banner) this.drawBanner(ctx, W, H, state.banner);
  }

  toScreen(view, x, y) {
    return { x: (x - view.x) * view.zoom, y: (y - view.y) * view.zoom };
  }

  drawSky(ctx, W, H, view) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#7ec3ee');
    g.addColorStop(0.55, '#bfe3f7');
    g.addColorStop(1, '#f6e8c8');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    // Sun.
    ctx.fillStyle = '#fff3b0';
    ctx.beginPath(); ctx.arc(W - 110, 70, 34, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,243,176,0.35)';
    ctx.beginPath(); ctx.arc(W - 110, 70, 52, 0, Math.PI * 2); ctx.fill();
    // Drifting clouds.
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (const c of this.clouds) {
      const sx = ((c.x - view.x * 0.2) % (W + 300) + W + 300) % (W + 300) - 150;
      ctx.beginPath();
      ctx.ellipse(sx, c.y, 52 * c.s, 16 * c.s, 0, 0, Math.PI * 2);
      ctx.ellipse(sx + 34 * c.s, c.y + 6, 36 * c.s, 13 * c.s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Parallax hills, far and near.
    this.hills(ctx, W, H, view.x * 0.15, 0.72, '#9dc08a');
    this.hills(ctx, W, H, view.x * 0.35, 0.82, '#7fae6d');
  }

  hills(ctx, W, H, off, base, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let x = 0; x <= W; x += 40) {
      const wx = x + off;
      const y = H * base + Math.sin(wx * 0.004) * 26 + Math.sin(wx * 0.011) * 12;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();
  }

  drawGround(ctx, world, view) {
    for (const s of world.ground) {
      const a = this.toScreen(view, s.x1, s.y1);
      const b = this.toScreen(view, s.x2, s.y2);
      const w = Math.hypot(b.x - a.x, b.y - a.y);
      const ang = Math.atan2(b.y - a.y, b.x - a.x);
      ctx.save();
      ctx.translate(a.x, a.y);
      ctx.rotate(ang);
      // Grassy top, packed earth below, with a speckled texture.
      ctx.fillStyle = '#6da34f';
      ctx.fillRect(0, -6 * view.zoom, w, 12 * view.zoom);
      ctx.fillStyle = '#8a6a45';
      ctx.fillRect(0, 6 * view.zoom, w, 400);
      ctx.fillStyle = '#7a5c39';
      for (let x = 8; x < w; x += 26) {
        ctx.fillRect(x, 26 * view.zoom + ((x * 7) % 30), 5, 4);
        ctx.fillRect(x + 12, 60 * view.zoom + ((x * 13) % 40), 4, 3);
      }
      ctx.fillStyle = '#5d9c46';
      for (let x = 4; x < w; x += 18) ctx.fillRect(x, -8 * view.zoom, 3, 4);
      ctx.restore();
    }
  }

  drawFlag(ctx, flag, view) {
    const p = this.toScreen(view, flag.x, flag.y);
    ctx.save();
    ctx.strokeStyle = '#5b4636';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x, p.y - 64); ctx.stroke();
    const wave = Math.sin(performance.now() / 240) * 4;
    ctx.fillStyle = '#e84c3d';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - 64);
    ctx.quadraticCurveTo(p.x + 22, p.y - 60 + wave, p.x + 40, p.y - 52);
    ctx.lineTo(p.x, p.y - 40);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText('FLAG', p.x + 8, p.y - 68);
    ctx.restore();
  }

  drawCargo(ctx, cargo, view) {
    const p = this.toScreen(view, cargo.x, cargo.y);
    ctx.save();
    ctx.strokeStyle = 'rgba(60,40,20,0.5)';
    ctx.setLineDash([5, 5]);
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(p.x, p.y, 26, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  drawConstraints(ctx, world, view) {
    for (const c of world.constraints) {
      if (c.broken) continue;
      const a = this.toScreen(view, c.a.x, c.a.y);
      const b = this.toScreen(view, c.b.x, c.b.y);
      if (c.kind === 'rope') {
        ctx.strokeStyle = '#a8842f';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2 + Math.hypot(b.x - a.x, b.y - a.y) * 0.06;
        ctx.moveTo(a.x, a.y); ctx.quadraticCurveTo(mx, my, b.x, b.y);
        ctx.stroke();
      } else if (c.kind === 'spring') {
        ctx.strokeStyle = '#3d8fc9';
        ctx.lineWidth = 3;
        ctx.beginPath();
        const segs = 8;
        const dx = b.x - a.x, dy = b.y - a.y;
        const nx = -dy / Math.hypot(dx, dy || 1), ny = dx / Math.hypot(dx, dy || 1);
        ctx.moveTo(a.x, a.y);
        for (let i = 1; i < segs; i++) {
          const t = i / segs;
          const off = (i % 2 === 0 ? 1 : -1) * 7;
          ctx.lineTo(a.x + dx * t + nx * off, a.y + dy * t + ny * off);
        }
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      } else {
        // Beam / strut: wood with grain, glowing red where it strains.
        const strain = c.strain;
        const base = c.kind === 'strut' ? '#a06e33' : '#b07a3e';
        ctx.strokeStyle = base;
        ctx.lineWidth = (c.kind === 'strut' ? 5 : 9) * view.zoom;
        ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        // Grain line.
        ctx.strokeStyle = 'rgba(90,55,20,0.55)';
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        if (strain > 0.25) {
          ctx.strokeStyle = `rgba(232,76,61,${Math.min(0.9, strain)})`;
          ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        }
      }
    }
  }

  drawPoints(ctx, world, view) {
    for (const p of world.points) {
      // Heavy balls are drawn as iron circles; joints as bolts.
      if (p.mass >= 5.5) {
        const s = this.toScreen(view, p.x, p.y);
        ctx.fillStyle = '#5a6472';
        ctx.beginPath(); ctx.arc(s.x, s.y, p.radius * view.zoom, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#7d8896';
        ctx.beginPath(); ctx.arc(s.x - 3, s.y - 3, p.radius * 0.45 * view.zoom, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#39404c';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(s.x, s.y, p.radius * view.zoom, 0, Math.PI * 2); ctx.stroke();
        continue;
      }
      const s = this.toScreen(view, p.x, p.y);
      ctx.fillStyle = p.pinned ? '#e8b93d' : '#6b4423';
      ctx.beginPath(); ctx.arc(s.x, s.y, (p.pinned ? 6 : 4.5) * view.zoom, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath(); ctx.arc(s.x - 1, s.y - 1, 1.5 * view.zoom, 0, Math.PI * 2); ctx.fill();
    }
  }

  drawWheels(ctx, world, view) {
    for (const w of world.wheels) {
      const s = this.toScreen(view, w.point.x, w.point.y);
      const r = w.radius * view.zoom;
      ctx.fillStyle = w.motor ? '#c94f3d' : '#3a3f4a';
      ctx.beginPath(); ctx.arc(s.x, s.y, r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#23262e';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(s.x, s.y, r, 0, Math.PI * 2); ctx.stroke();
      // Spokes, so the spin reads.
      const ang = w.point.x * 0.05;
      ctx.strokeStyle = 'rgba(255,255,255,0.75)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 3; i++) {
        const a = ang + (i * Math.PI * 2) / 3;
        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        ctx.lineTo(s.x + Math.cos(a) * (r - 3), s.y + Math.sin(a) * (r - 3));
        ctx.stroke();
      }
      ctx.fillStyle = '#e8b93d';
      ctx.beginPath(); ctx.arc(s.x, s.y, 4, 0, Math.PI * 2); ctx.fill();
    }
  }

  drawBalloons(ctx, world, view) {
    for (const b of world.balloons) {
      const s = this.toScreen(view, b.point.x, b.point.y);
      const t = performance.now() / 500;
      const wob = Math.sin(t + b.point.x) * 2;
      ctx.fillStyle = '#d94f7a';
      ctx.beginPath();
      ctx.ellipse(s.x + wob, s.y, 16 * view.zoom, 20 * view.zoom, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath();
      ctx.ellipse(s.x - 5 + wob, s.y - 7, 5, 8, -0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#b03a5e';
      ctx.beginPath();
      ctx.moveTo(s.x - 4 + wob, s.y + 19 * view.zoom);
      ctx.lineTo(s.x + 4 + wob, s.y + 19 * view.zoom);
      ctx.lineTo(s.x + wob, s.y + 24 * view.zoom);
      ctx.closePath();
      ctx.fill();
    }
  }

  drawGhost(ctx, ghost, view) {
    // The drag preview: a dashed line from the drag start to the cursor.
    const a = this.toScreen(view, ghost.x1, ghost.y1);
    const b = this.toScreen(view, ghost.x2, ghost.y2);
    ctx.save();
    ctx.setLineDash([8, 6]);
    ctx.strokeStyle = ghost.valid ? 'rgba(30,140,60,0.95)' : 'rgba(220,60,40,0.95)';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = ghost.valid ? 'rgba(40,120,60,0.9)' : 'rgba(200,60,40,0.9)';
    ctx.beginPath(); ctx.arc(b.x, b.y, 6, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  drawBanner(ctx, W, H, banner) {
    ctx.save();
    ctx.font = 'bold 34px sans-serif';
    const w = ctx.measureText(banner.text).width + 60;
    const x = (W - w) / 2, y = H * 0.28;
    ctx.fillStyle = banner.color ?? 'rgba(30,60,30,0.88)';
    ctx.beginPath();
    ctx.roundRect(x, y - 44, w, 88, 12);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.fillText(banner.text, W / 2, y);
    ctx.font = '16px sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    if (banner.sub) ctx.fillText(banner.sub, W / 2, y + 26);
    ctx.restore();
  }
}
