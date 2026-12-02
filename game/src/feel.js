// feel.js — EMBERROOT R2. Particles and floating numbers: planting, watering
// and harvesting answer at once, on the same frame as the click.
export function makeFeel() {
  return { particles: [], floats: [] };
}

export function burst(feel, x, y, color, n) {
  for (let i = 0; i < (n || 10); i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 30 + Math.random() * 70;
    feel.particles.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 30,
      life: 0.5 + Math.random() * 0.4, t: 0, color, r: 2 + Math.random() * 3,
    });
  }
}

export function floatText(feel, x, y, s, color) {
  feel.floats.push({ x, y, s, color: color || '#ffcf6e', t: 0, life: 1.1 });
}

export function tickFeel(feel, dt) {
  for (const p of feel.particles) {
    p.t += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 140 * dt;
  }
  feel.particles = feel.particles.filter((p) => p.t < p.life);
  for (const f of feel.floats) {
    f.t += dt;
    f.y -= 34 * dt;
  }
  feel.floats = feel.floats.filter((f) => f.t < f.life);
}

export function drawFeel(ctx, feel) {
  for (const p of feel.particles) {
    ctx.globalAlpha = Math.max(0, 1 - p.t / p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of feel.floats) {
    ctx.globalAlpha = Math.max(0, 1 - f.t / f.life);
    ctx.fillStyle = f.color;
    ctx.font = 'bold 20px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(f.s, f.x, f.y);
  }
  ctx.globalAlpha = 1;
}
