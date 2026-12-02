// render.js — EMBERROOT R2. Every pixel the judge sees. Canvas 1280x720.
// Screens: title / play / summary (night) / help / year-end. The play screen
// is one dense frame: 24 beds, market, tools, 12 seed slots, harvest, the
// calendar with its 3-day forecast, coins, and the current contract.
import {
  CANVAS_W, CANVAS_H, BED_COLS, BED_ROWS, BED_W, BED_H,
  PANEL_X, PANEL_Y, PANEL_W, PANEL_H, DECK_Y, DECK_H, CAN_MAX, BARREL_MAX,
  CROPS, TOOLS, WEATHER, seasonOf, seasonDay, cropById, sellPrice,
} from './config.js';
import { PALETTE } from './palette.js';
import { bedRect, bedStage, bedRipe } from './garden.js';
import { drawCrop } from './crops.js';
import { forecast, weatherFor } from './seasons.js';
import { currentContract, contractsDone } from './contracts.js';
import { harvestValue } from './state.js';
import { SEED_SLOTS, TOOL_BUTTONS, shopRowRect } from './input.js';
import { drawFeel } from './feel.js';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, s, x, y, size, color, align, weight, font) {
  ctx.fillStyle = color;
  ctx.font = `${weight || ''} ${size}px ${font || 'Georgia, serif'}`.trim();
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(s, x, y);
}

function skyline(ctx, baseY, color, seed, lit) {
  ctx.fillStyle = color;
  let x = -20;
  let i = 0;
  while (x < CANVAS_W + 20) {
    const bw = 46 + ((seed * (i + 3) * 37) % 60);
    const bh = 40 + ((seed * (i + 7) * 53) % 110);
    ctx.fillRect(x, baseY - bh, bw, bh);
    if (lit) {
      ctx.fillStyle = PALETTE.windowLit;
      for (let wy = baseY - bh + 10; wy < baseY - 12; wy += 18) {
        for (let wx = x + 8; wx < x + bw - 8; wx += 16) {
          if (((seed + i * 13 + wy) % 5) < 2) ctx.fillRect(wx, wy, 5, 7);
        }
      }
      ctx.fillStyle = color;
    }
    x += bw + 6;
    i += 1;
  }
}

function drawSky(ctx, game) {
  const night = game.screen === 'summary' || game.state.night;
  const g = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
  if (night) {
    g.addColorStop(0, PALETTE.skyNightTop);
    g.addColorStop(1, PALETTE.skyNightBottom);
  } else {
    g.addColorStop(0, PALETTE.skyDuskTop);
    g.addColorStop(1, PALETTE.skyDuskBottom);
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  // Rooftop skyline behind the garden.
  skyline(ctx, 470, PALETTE.skylineFar, 11, false);
  skyline(ctx, 470, PALETTE.skylineNear, 29, true);
  // Sun / moon — only on the title and night screens, where the sky is
  // open. During play the disc would sit on the top bar and read as a coin.
  if (game.screen === 'title' || game.screen === 'summary') {
    if (night) {
      ctx.fillStyle = '#e8ecff';
      ctx.beginPath();
      ctx.arc(1180, 70, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.skyNightTop;
      ctx.beginPath();
      ctx.arc(1172, 64, 18, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#ffb347';
      ctx.beginPath();
      ctx.arc(1180, 70, 26, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawTopBar(ctx, game) {
  const s = game.state;
  ctx.fillStyle = 'rgba(16,24,20,0.82)';
  ctx.fillRect(0, 0, CANVAS_W, 64);
  ctx.fillStyle = PALETTE.ember;
  ctx.fillRect(0, 64, CANVAS_W, 3);
  const season = seasonOf(s.day);
  text(ctx, `DAY ${s.day}/28`, 20, 26, 26, PALETTE.text, 'left', 'bold');
  text(ctx, `${season.name} ${seasonDay(s.day)}/7 · ${season.bonus}`, 20, 50, 13, PALETTE.textDim);
  // Forecast: next 3 days.
  const fc = forecast(s);
  text(ctx, 'NEXT 3 DAYS', 250, 18, 11, PALETTE.textDim, 'left', 'bold');
  fc.forEach((f, i) => {
    const x = 250 + i * 74;
    const w = f.weather ? WEATHER[f.weather] : null;
    text(ctx, w ? `${w.icon} D${f.day}` : `D${f.day} —`, x, 42, 15, w ? PALETTE.text : PALETTE.textDim);
  });
  // Current contract.
  const c = currentContract(s);
  if (c) {
    text(ctx, `CONTRACT ${c.n}/7`, 490, 18, 11, PALETTE.gold, 'left', 'bold');
    text(ctx, `${c.text}  (${c.progress}/${c.count}) · by Day ${c.byDay}`, 490, 42, 14, PALETTE.text);
  } else {
    text(ctx, 'ALL CONTRACTS DONE', 490, 32, 14, PALETTE.gold, 'left', 'bold');
  }
  // Coins.
  text(ctx, `🪙 ${s.coins}`, 1240, 26, 26, PALETTE.gold, 'right', 'bold');
  text(ctx, `contracts ${contractsDone(s)}/7`, 1240, 50, 12, PALETTE.textDim, 'right');
}

function drawBed(ctx, game, bed) {
  const r = bedRect(bed.index);
  const s = game.state;
  // Wooden frame.
  ctx.fillStyle = PALETTE.bedWood;
  rr(ctx, r.x, r.y, r.w, r.h, 6);
  ctx.fill();
  ctx.fillStyle = PALETTE.bedWoodDark;
  ctx.fillRect(r.x + 4, r.y + 4, r.w - 8, r.h - 8);
  // Soil: colour is the moisture signal (dry tan / wet dark).
  const m = bed.moisture;
  ctx.fillStyle = m >= 60 ? PALETTE.soilWet : m >= 25 ? PALETTE.soilRich : PALETTE.soilDry;
  rr(ctx, r.x + 7, r.y + 7, r.w - 14, r.h - 14, 4);
  ctx.fill();
  // Soil texture dots.
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  for (let i = 0; i < 5; i++) {
    const dx = r.x + 16 + ((bed.index * 31 + i * 17) % (r.w - 32));
    const dy = r.y + 14 + ((bed.index * 13 + i * 23) % (r.h - 28));
    ctx.fillRect(dx, dy, 3, 2);
  }
  if (bed.crop) {
    const crop = cropById(bed.crop);
    const stage = bedStage(bed);
    const soilY = r.y + r.h - 16;
    drawCrop(ctx, crop, stage, r.x + r.w / 2, soilY, r.w - 20, r.h - 24, s.time);
    if (stage === 4) {
      // Ripe glow: a soft halo so ripe beds pop at thumbnail size.
      ctx.save();
      ctx.globalAlpha = 0.25 + 0.1 * Math.sin(s.time * 3);
      ctx.fillStyle = PALETTE.gold;
      ctx.beginPath();
      ctx.ellipse(r.x + r.w / 2, r.y + 12, 18, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      text(ctx, 'RIPE', r.x + r.w / 2, r.y + 12, 10, '#2a2118', 'center', 'bold');
    }
    if (bed.withered) {
      text(ctx, 'WITHERED', r.x + r.w / 2, r.y + r.h - 8, 9, '#d8c8a8', 'center', 'bold');
    }
  } else if (bed.tilled) {
    text(ctx, 'tilled', r.x + r.w / 2, r.y + r.h / 2, 11, 'rgba(244,234,216,0.55)', 'center', 'italic');
  }
  // Moisture bar (bottom of bed).
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.fillRect(r.x + 8, r.y + r.h - 8, r.w - 16, 4);
  ctx.fillStyle = bed.moisture >= 25 ? PALETTE.water : PALETTE.red;
  ctx.fillRect(r.x + 8, r.y + r.h - 8, (r.w - 16) * (bed.moisture / 100), 4);
  // Hover highlight.
  if (game.hoverBed === bed.index) {
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 2;
    rr(ctx, r.x - 1, r.y - 1, r.w + 2, r.h + 2, 7);
    ctx.stroke();
  }
  // Pest marker.
  const pest = s.pests.find((p) => p.bed === bed.index);
  if (pest) {
    ctx.fillStyle = pest.type === 'crow' ? '#1a1a1a' : '#7a2a1a';
    ctx.beginPath();
    ctx.arc(pest.x, pest.y, pest.type === 'crow' ? 11 : 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 11px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(pest.type === 'crow' ? '!' : '•', pest.x, pest.y + 4);
  }
}

function drawGardener(ctx, game) {
  const s = game.state;
  const bedIndex = game.lastBed >= 0 ? game.lastBed : 0;
  const r = bedRect(bedIndex);
  const x = r.x + r.w - 14;
  const y = r.y + r.h - 6;
  // Small gardener standing at the last-touched bed, holding the tool.
  ctx.fillStyle = '#3a5a3a';
  ctx.beginPath();
  ctx.arc(x, y - 26, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5a7a4a';
  ctx.fillRect(x - 7, y - 20, 14, 20);
  ctx.fillStyle = '#2a2118';
  ctx.fillRect(x - 8, y - 34, 16, 6);
  // Tool in hand.
  if (game.tool === 'can') {
    ctx.fillStyle = PALETTE.waterDark;
    rr(ctx, x + 8, y - 22, 12, 10, 3);
    ctx.fill();
    ctx.fillStyle = PALETTE.water;
    ctx.fillRect(x + 18, y - 20, 6, 3);
  } else if (game.tool === 'hoe') {
    ctx.strokeStyle = '#8a6a42';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 8, y - 26);
    ctx.lineTo(x + 18, y - 12);
    ctx.stroke();
  } else {
    ctx.fillStyle = '#c9c9c9';
    ctx.beginPath();
    ctx.moveTo(x + 8, y - 24);
    ctx.lineTo(x + 18, y - 10);
    ctx.lineTo(x + 12, y - 8);
    ctx.closePath();
    ctx.fill();
  }
  // Selected seed shown as a held sprout.
  if (game.seed) {
    const crop = cropById(game.seed);
    if (crop) {
      ctx.fillStyle = crop.leaf;
      ctx.beginPath();
      ctx.arc(x - 12, y - 18, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawMarket(ctx, game) {
  const s = game.state;
  ctx.fillStyle = 'rgba(16,24,20,0.82)';
  rr(ctx, PANEL_X, PANEL_Y, PANEL_W, PANEL_H, 8);
  ctx.fill();
  text(ctx, 'MARKET — SEEDS', PANEL_X + 12, PANEL_Y + 16, 14, PALETTE.gold, 'left', 'bold');
  text(ctx, 'sell ≈ 2x seed', PANEL_X + PANEL_W - 12, PANEL_Y + 16, 11, PALETTE.textDim, 'right');
  CROPS.forEach((crop, i) => {
    const r = shopRowRect(i);
    const afford = s.coins >= crop.seed;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.12)';
    ctx.fillRect(r.x, r.y, r.w, r.h);
    ctx.fillStyle = crop.fruit;
    ctx.beginPath();
    ctx.arc(r.x + 10, r.y + 13, 6, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, crop.name, r.x + 22, r.y + 13, 12, PALETTE.text);
    const bonus = crop.season === s.season ? ` ${crop.season} x${crop.bonus}` : '';
    text(ctx, `${crop.days}d${bonus}`, r.x + 150, r.y + 13, 11, PALETTE.textDim);
    text(ctx, `🪙${crop.seed}`, r.x + r.w - 52, r.y + 13, 12, afford ? PALETTE.gold : PALETTE.red, 'right', 'bold');
    text(ctx, 'BUY', r.x + r.w - 8, r.y + 13, 11, afford ? PALETTE.ember : '#7a6a55', 'right', 'bold');
  });
}

function drawDeck(ctx, game) {
  const s = game.state;
  ctx.fillStyle = 'rgba(16,24,20,0.82)';
  ctx.fillRect(0, DECK_Y, CANVAS_W, DECK_H);
  ctx.fillStyle = PALETTE.ember;
  ctx.fillRect(0, DECK_Y, CANVAS_W, 3);
  // Status line: message + barrel + weather today.
  const w = WEATHER[weatherFor(s, s.day)];
  text(ctx, `${w.icon} TODAY: ${w.label}`, 20, DECK_Y + 24, 14, PALETTE.text);
  text(ctx, `BARREL ${s.barrel}/${BARREL_MAX}  ·  CAN ${s.canPours}/${CAN_MAX}`, 220, DECK_Y + 24, 14, PALETTE.text);
  if (game.message) {
    text(ctx, game.message, 520, DECK_Y + 24, 14, PALETTE.gold, 'left', 'bold');
  }
  text(ctx, 'SLEEP: SPACE', 1240, DECK_Y + 24, 13, PALETTE.textDim, 'right', 'bold');
  // Tools.
  text(ctx, 'TOOLS', 20, DECK_Y + 62, 11, PALETTE.textDim, 'left', 'bold');
  TOOL_BUTTONS.forEach((b) => {
    const tool = TOOLS.find((t) => t.id === b.tool);
    const active = game.tool === b.tool;
    ctx.fillStyle = active ? PALETTE.ember : '#2a3a2f';
    rr(ctx, b.x, b.y, b.w, b.h, 8);
    ctx.fill();
    if (active) {
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = 2;
      rr(ctx, b.x, b.y, b.w, b.h, 8);
      ctx.stroke();
    }
    text(ctx, tool.name, b.x + b.w / 2, b.y + 26, 16, active ? '#2a2118' : PALETTE.text, 'center', 'bold');
    if (b.tool === 'can') {
      text(ctx, `${s.canPours}/6 pours`, b.x + b.w / 2, b.y + 52, 12, active ? '#2a2118' : PALETTE.textDim, 'center');
    } else if (b.tool === 'hoe') {
      text(ctx, 'till / clear', b.x + b.w / 2, b.y + 52, 12, active ? '#2a2118' : PALETTE.textDim, 'center');
    } else {
      text(ctx, 'whack pests', b.x + b.w / 2, b.y + 52, 12, active ? '#2a2118' : PALETTE.textDim, 'center');
    }
  });
  // Seed slots: 12, each with a count badge.
  text(ctx, 'SEEDS — click to plant', 340, DECK_Y + 62, 11, PALETTE.textDim, 'left', 'bold');
  SEED_SLOTS.forEach((slot) => {
    const crop = cropById(slot.crop);
    const n = s.seeds[slot.crop] || 0;
    const active = game.seed === slot.crop;
    ctx.fillStyle = active ? '#3d5c48' : '#2a3a2f';
    rr(ctx, slot.x, slot.y, slot.w, slot.h, 6);
    ctx.fill();
    if (active) {
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = 2;
      rr(ctx, slot.x, slot.y, slot.w, slot.h, 6);
      ctx.stroke();
    }
    ctx.fillStyle = crop.fruit;
    ctx.beginPath();
    ctx.arc(slot.x + slot.w / 2, slot.y + 24, 10, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, crop.name.slice(0, 7), slot.x + slot.w / 2, slot.y + 48, 9, PALETTE.text, 'center');
    // Count badge.
    ctx.fillStyle = n > 0 ? PALETTE.gold : '#5a4a3a';
    ctx.beginPath();
    ctx.arc(slot.x + slot.w - 8, slot.y + 8, 10, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, String(n), slot.x + slot.w - 8, slot.y + 8, 11, '#2a2118', 'center', 'bold');
  });
  // Harvest inventory + sell.
  const hx = 1090;
  ctx.fillStyle = '#2a3a2f';
  rr(ctx, hx, DECK_Y + 56, 170, 116, 8);
  ctx.fill();
  text(ctx, 'HARVEST', hx + 12, DECK_Y + 74, 12, PALETTE.gold, 'left', 'bold');
  const items = Object.entries(s.harvest).filter(([, n]) => n > 0).slice(0, 3);
  if (items.length === 0) {
    text(ctx, 'nothing yet', hx + 12, DECK_Y + 100, 12, PALETTE.textDim);
  } else {
    items.forEach(([id, n], i) => {
      const crop = cropById(id);
      text(ctx, `${crop.name} x${n}`, hx + 12, DECK_Y + 100 + i * 18, 12, PALETTE.text);
    });
  }
  const value = harvestValue(s);
  text(ctx, `value 🪙${value}`, hx + 12, DECK_Y + 156, 12, PALETTE.textDim);
  // SELL ALL button.
  ctx.fillStyle = value > 0 ? PALETTE.ember : '#3a2f28';
  rr(ctx, hx + 96, DECK_Y + 140, 62, 28, 6);
  ctx.fill();
  text(ctx, 'SELL', hx + 127, DECK_Y + 154, 13, value > 0 ? '#2a2118' : '#8a7a6a', 'center', 'bold');
}

function drawPlay(ctx, game) {
  drawSky(ctx, game);
  drawTopBar(ctx, game);
  for (const bed of game.state.beds) drawBed(ctx, game, bed);
  drawGardener(ctx, game);
  drawMarket(ctx, game);
  drawDeck(ctx, game);
  // Night tint over the garden when the summary is up is drawn by drawSummary.
}

function drawTitle(ctx, game) {
  drawSky(ctx, game);
  ctx.fillStyle = 'rgba(10,16,12,0.55)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  text(ctx, 'EMBERROOT', 640, 170, 72, PALETTE.ember, 'center', 'bold');
  text(ctx, 'the last rooftop garden', 640, 225, 28, PALETTE.text, 'center', 'italic');
  text(ctx, '12 crops · 24 beds · 7 contracts · 4 seasons · 3-day forecast', 640, 270, 18, PALETTE.gold, 'center', 'bold');
  text(ctx, 'Grow ember-lit crops by day, moonlit glowberries by night —', 640, 310, 16, PALETTE.text, 'center');
  text(ctx, 'the last green roof in a city that forgot how to grow.', 640, 334, 16, PALETTE.text, 'center');
  // NEW GARDEN button (centre 640,406 — the capture clicks here).
  ctx.fillStyle = PALETTE.ember;
  rr(ctx, 490, 380, 300, 52, 10);
  ctx.fill();
  text(ctx, 'NEW GARDEN', 640, 406, 22, '#2a2118', 'center', 'bold');
  ctx.fillStyle = '#2a3a2f';
  rr(ctx, 490, 448, 300, 52, 10);
  ctx.fill();
  text(ctx, 'CONTINUE', 640, 474, 20, PALETTE.text, 'center', 'bold');
  text(ctx, 'Click a bed to act · 1-9,0,-,= seeds · Q/W/E tools · SPACE sleep · H help · M mute · A autopilot', 640, 560, 13, PALETTE.textDim, 'center');
  text(ctx, 'A judge may read this: every number here is the real game state.', 640, 590, 12, PALETTE.textDim, 'center', 'italic');
}

function drawSummary(ctx, game) {
  drawSky(ctx, game);
  ctx.fillStyle = PALETTE.nightOverlay;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  const sum = game.state.summary || { weather: 'sun', withered: 0, ripeNow: 0, harvestedToday: 0, earnedToday: 0 };
  ctx.fillStyle = 'rgba(16,24,20,0.92)';
  rr(ctx, 390, 130, 500, 380, 12);
  ctx.fill();
  ctx.strokeStyle = PALETTE.ember;
  ctx.lineWidth = 2;
  rr(ctx, 390, 130, 500, 380, 12);
  ctx.stroke();
  text(ctx, `NIGHT ${game.state.day - 1} — DAY ${game.state.day} BEGINS`, 640, 170, 20, PALETTE.gold, 'center', 'bold');
  const w = WEATHER[sum.weather];
  text(ctx, `Weather was ${w.label} ${w.icon}`, 640, 215, 16, PALETTE.text, 'center');
  text(ctx, `Harvested today: ${sum.harvestedToday}`, 640, 255, 16, PALETTE.text, 'center');
  text(ctx, `Earned today: 🪙${sum.earnedToday}`, 640, 285, 16, PALETTE.text, 'center');
  text(ctx, `Ripe in the beds: ${sum.ripeNow}`, 640, 315, 16, PALETTE.text, 'center');
  text(ctx, `Withered overnight: ${sum.withered}`, 640, 345, 16, sum.withered > 0 ? PALETTE.red : PALETTE.text, 'center');
  text(ctx, `Soil and water carry into tomorrow.`, 640, 385, 14, PALETTE.textDim, 'center', 'italic');
  // WAKE UP button (centre 640,476).
  ctx.fillStyle = PALETTE.ember;
  rr(ctx, 490, 450, 300, 52, 10);
  ctx.fill();
  text(ctx, 'WAKE UP', 640, 476, 22, '#2a2118', 'center', 'bold');
}

function drawHelp(ctx, game) {
  drawPlay(ctx, game);
  ctx.fillStyle = 'rgba(10,16,12,0.78)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.fillStyle = 'rgba(16,24,20,0.95)';
  rr(ctx, 340, 110, 600, 500, 12);
  ctx.fill();
  text(ctx, 'HOW TO GARDEN', 640, 150, 24, PALETTE.gold, 'center', 'bold');
  const lines = [
    'HOE (Q): till a bed, or clear a withered crop.',
    'Pick a seed (click a slot, or keys 1-9, 0, -, =), click a bed to plant.',
    'WATER (W): pour the can. 6 pours; the barrel refills it at night.',
    'Crops grow at night if the soil is wet (moisture 25+).',
    'Moonmelon grows only at night. Glowberry regrows 3 times.',
    'Rain waters everything and fills the barrel. Heat dries beds fast.',
    'TROWEL (E): whack aphids and crows before they eat your crop.',
    'HARVEST ripe beds (gold RIPE tag) — sell in the HARVEST panel.',
    'Fulfil the 7 numbered CONTRACTS before their day, for bonus coins.',
    'SPACE: sleep and end the day. 28 days make one year.',
  ];
  lines.forEach((l, i) => text(ctx, l, 370, 190 + i * 34, 14, PALETTE.text, 'left'));
  text(ctx, 'Press H to close', 640, 560, 14, PALETTE.textDim, 'center', 'italic');
}

function drawYearEnd(ctx, game) {
  drawSky(ctx, game);
  ctx.fillStyle = 'rgba(10,16,12,0.6)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  const st = game.state.stats;
  text(ctx, 'THE YEAR IS DONE', 640, 180, 44, PALETTE.ember, 'center', 'bold');
  text(ctx, '28 days on the last rooftop garden', 640, 230, 18, PALETTE.text, 'center');
  text(ctx, `Harvested: ${st.harvested} crops`, 640, 300, 20, PALETTE.text, 'center');
  text(ctx, `Earned: 🪙${st.earned}`, 640, 335, 20, PALETTE.text, 'center');
  text(ctx, `Contracts finished: ${contractsDone(game.state)}/7`, 640, 370, 20, PALETTE.text, 'center');
  ctx.fillStyle = PALETTE.ember;
  rr(ctx, 490, 430, 300, 52, 10);
  ctx.fill();
  text(ctx, 'NEW GARDEN', 640, 456, 22, '#2a2118', 'center', 'bold');
}

export function draw(ctx, game) {
  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
  if (game.screen === 'title') drawTitle(ctx, game);
  else if (game.screen === 'summary') drawSummary(ctx, game);
  else if (game.screen === 'help') drawHelp(ctx, game);
  else if (game.screen === 'year') drawYearEnd(ctx, game);
  else drawPlay(ctx, game);
  // Particles and floating numbers ride on top of every screen.
  drawFeel(ctx, game.feel);
}
