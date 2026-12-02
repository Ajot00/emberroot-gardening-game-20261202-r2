// input.js — EMBERROOT R2. Mouse + keyboard, nothing else. Every click maps
// to a game action through the callbacks main.js wires in: every control is
// clickable, no keyboard-only action exists.
import { BED_COUNT } from './config.js';
import { bedRect, bedAt } from './garden.js';
import { CROPS, TOOLS } from './config.js';
import {
  PANEL_X, PANEL_Y, PANEL_W, PANEL_H, DECK_Y,
} from './config.js';

export const SEED_SLOTS = CROPS.map((c, i) => ({
  crop: c.id,
  x: 340 + i * 62,
  y: DECK_Y + 96,
  w: 56, h: 76,
}));

export const TOOL_BUTTONS = TOOLS.map((t, i) => ({
  tool: t.id,
  x: 20 + i * 108,
  y: DECK_Y + 96,
  w: 100, h: 76,
}));

export function shopRowRect(i) {
  return { x: PANEL_X + 8, y: PANEL_Y + 34 + i * 28, w: PANEL_W - 16, h: 26 };
}

export function shopRowAt(px, py) {
  for (let i = 0; i < CROPS.length; i++) {
    const r = shopRowRect(i);
    if (px >= r.x && px < r.x + r.w && py >= r.y && py < r.y + r.h) return i;
  }
  return -1;
}

function inRect(px, py, r) {
  return px >= r.x && px < r.x + r.w && py >= r.y && py < r.y + r.h;
}

export function attachInput(canvas, game) {
  canvas.addEventListener('click', (e) => {
    const rect = canvas.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const py = ((e.clientY - rect.top) / rect.height) * canvas.height;
    game.click(px, py);
  });

  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const py = ((e.clientY - rect.top) / rect.height) * canvas.height;
    game.hover(px, py);
  });

  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (k === ' ') { e.preventDefault(); game.key('space'); return; }
    if (k === 'h') { game.key('help'); return; }
    if (k === 'm') { game.key('mute'); return; }
    if (k === 'a') { game.key('autopilot'); return; }
    if (k === 'q') { game.key('tool-hoe'); return; }
    if (k === 'w') { game.key('tool-can'); return; }
    if (k === 'e') { game.key('tool-trowel'); return; }
    const digits = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '='];
    const di = digits.indexOf(k);
    if (di >= 0 && di < CROPS.length) game.key('seed-' + CROPS[di].id);
  });
}

export { bedAt, bedRect, inRect };
export const BED_COUNT_OUT = BED_COUNT;
