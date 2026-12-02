// crops.js — EMBERROOT R2. Procedural plant sprites: every crop draws its own
// shape at 4 growth stages + withered. Stage 0 (seed) shows soil only — no
// plant at all. Ripe plants are twice as tall as sprouts, with fruit visible.
// Every sprite carries a 1 px dark outline so stages stay legible at 300 px.
import { PALETTE } from './palette.js';

// Stage heights as a fraction of the bed height (ripe = 2x sprout).
const STAGE_H = [0, 0.34, 0.55, 0.72, 1.0, 0.6];

function outline(ctx) {
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(20,16,8,0.85)';
}

function leafPair(ctx, x, y, s, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x - s * 0.42, y, s * 0.42, s * 0.2, -0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(x + s * 0.42, y, s * 0.42, s * 0.2, 0.5, 0, Math.PI * 2);
  ctx.fill();
  outline(ctx);
  ctx.beginPath();
  ctx.ellipse(x - s * 0.42, y, s * 0.42, s * 0.2, -0.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(x + s * 0.42, y, s * 0.42, s * 0.2, 0.5, 0, Math.PI * 2);
  ctx.stroke();
}

function fruitDot(ctx, x, y, r, color, glow) {
  if (glow) {
    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = 10;
  }
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  outline(ctx);
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
  if (glow) ctx.restore();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath();
  ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.28, 0, Math.PI * 2);
  ctx.fill();
}

// Draw one plant. (x, y) = soil line centre of the bed, w = bed width,
// h = bed height. stage: 0 seed (nothing), 1 sprout, 2 growing, 3 flowering,
// 4 ripe, 5 withered. t = animation time for a gentle sway.
export function drawCrop(ctx, crop, stage, x, y, w, h, t) {
  if (stage === 0) return; // seed: soil only
  const s = w * 0.30;
  const sway = Math.sin(t * 1.6 + x * 0.05) * (stage >= 3 ? 1.6 : 0.8);
  const top = y - h * STAGE_H[stage];
  ctx.save();
  ctx.translate(sway, 0);

  if (stage === 5) {
    // Withered: brown, drooped, no fruit.
    ctx.strokeStyle = '#6b4a2a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + 4, y - h * 0.3, x - 6, y - h * 0.55);
    ctx.stroke();
    ctx.fillStyle = '#8a6a42';
    ctx.beginPath();
    ctx.ellipse(x - 6, y - h * 0.55, s * 0.4, s * 0.16, -0.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(x + 2, y - h * 0.45, s * 0.34, s * 0.14, 0.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  // Stem.
  ctx.strokeStyle = crop.stem;
  ctx.lineWidth = stage >= 3 ? 3 : 2;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x + sway * 0.5, (y + top) / 2, x, top + h * 0.12);
  ctx.stroke();

  if (crop.shape === 'stalk') {
    // Tall stalk with fruit at the top (sunroot, goldcorn).
    leafPair(ctx, x, y - h * 0.28, s, crop.leaf);
    leafPair(ctx, x, y - h * 0.5, s * 0.85, crop.leaf);
    if (stage >= 3) {
      fruitDot(ctx, x - s * 0.3, top + h * 0.1, s * 0.3, crop.fruit, false);
      fruitDot(ctx, x + s * 0.3, top + h * 0.22, s * 0.26, crop.fruit, false);
    }
    if (stage === 4) fruitDot(ctx, x, top + h * 0.02, s * 0.42, crop.fruit, false);
  } else if (crop.shape === 'vine') {
    // Climbing vine, curls up and over.
    ctx.strokeStyle = crop.stem;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x - s * 0.7, y - h * 0.35, x - s * 0.2, top + h * 0.2);
    ctx.quadraticCurveTo(x + s * 0.5, top + h * 0.3, x + s * 0.1, top + h * 0.08);
    ctx.stroke();
    leafPair(ctx, x - s * 0.2, y - h * 0.3, s * 0.8, crop.leaf);
    leafPair(ctx, x + s * 0.2, top + h * 0.3, s * 0.7, crop.leaf);
    if (stage >= 3) {
      fruitDot(ctx, x - s * 0.35, top + h * 0.18, s * 0.24, crop.fruit, false);
      fruitDot(ctx, x + s * 0.3, top + h * 0.3, s * 0.24, crop.fruit, false);
    }
    if (stage === 4) fruitDot(ctx, x + s * 0.1, top + h * 0.06, s * 0.34, crop.fruit, false);
  } else if (crop.shape === 'root') {
    // Leafy top, fruit bulges at the soil line (carrot, turnip).
    leafPair(ctx, x, y - h * 0.22, s, crop.leaf);
    leafPair(ctx, x, y - h * 0.42, s * 0.8, crop.leaf);
    if (stage >= 2) {
      ctx.fillStyle = crop.fruit;
      ctx.beginPath();
      ctx.ellipse(x, y - h * 0.06, s * 0.42, s * 0.3, 0, 0, Math.PI * 2);
      ctx.fill();
      outline(ctx);
      ctx.beginPath();
      ctx.ellipse(x, y - h * 0.06, s * 0.42, s * 0.3, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (stage === 4) {
      ctx.fillStyle = crop.fruit;
      ctx.beginPath();
      ctx.ellipse(x, y - h * 0.1, s * 0.55, s * 0.38, 0, 0, Math.PI * 2);
      ctx.fill();
      outline(ctx);
      ctx.beginPath();
      ctx.ellipse(x, y - h * 0.1, s * 0.55, s * 0.38, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (crop.shape === 'berry') {
    // Bushy, fruit clusters; glowberry + moonmelon glow at night.
    const glow = crop.id === 'glowberry' || crop.id === 'moonmelon';
    leafPair(ctx, x, y - h * 0.25, s, crop.leaf);
    leafPair(ctx, x, y - h * 0.45, s * 0.85, crop.leaf);
    leafPair(ctx, x, y - h * 0.6, s * 0.7, crop.leaf);
    if (stage >= 3) {
      fruitDot(ctx, x - s * 0.45, y - h * 0.35, s * 0.26, crop.fruit, glow);
      fruitDot(ctx, x + s * 0.45, y - h * 0.5, s * 0.26, crop.fruit, glow);
      fruitDot(ctx, x, y - h * 0.62, s * 0.26, crop.fruit, glow);
    }
    if (stage === 4) {
      fruitDot(ctx, x - s * 0.3, top + h * 0.18, s * 0.36, crop.fruit, glow);
      fruitDot(ctx, x + s * 0.3, top + h * 0.3, s * 0.36, crop.fruit, glow);
      fruitDot(ctx, x, top + h * 0.06, s * 0.4, crop.fruit, glow);
    }
  } else {
    // bush + sprout: compact leafy mound, fruit on top when ripe.
    leafPair(ctx, x, y - h * 0.22, s, crop.leaf);
    leafPair(ctx, x, y - h * 0.4, s * 0.85, crop.leaf);
    if (stage >= 3) {
      fruitDot(ctx, x - s * 0.35, y - h * 0.32, s * 0.26, crop.fruit, false);
      fruitDot(ctx, x + s * 0.35, y - h * 0.45, s * 0.26, crop.fruit, false);
    }
    if (stage === 4) {
      fruitDot(ctx, x - s * 0.25, top + h * 0.16, s * 0.34, crop.fruit, false);
      fruitDot(ctx, x + s * 0.25, top + h * 0.26, s * 0.34, crop.fruit, false);
      fruitDot(ctx, x, top + h * 0.05, s * 0.38, crop.fruit, false);
    }
  }
  ctx.restore();
}

// Flowering marker: a small bloom at flowering stage (stage 3).
export function drawBloom(ctx, x, y, s, color) {
  ctx.fillStyle = color;
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * s * 0.4, y + Math.sin(a) * s * 0.4, s * 0.28, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = PALETTE.gold;
  ctx.beginPath();
  ctx.arc(x, y, s * 0.3, 0, Math.PI * 2);
  ctx.fill();
}
