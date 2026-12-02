// main.js — EMBERROOT R2. Game loop, screens, wiring. The game object is the
// one place input, autopilot, render and the debug API meet. Every action
// goes through game.act so mouse, keyboard and autopilot all play the same
// real game under the same rules.
import { CANVAS_W, CANVAS_H, YEAR_DAYS, CROPS, CAN_MAX, cropById } from './config.js';
import { createState, saveGame, loadGame, wipeSave, buySeed, sellAll } from './state.js';
import {
  makeBeds, bedAt, bedRect, bedStage, bedRipe, tillBed, plantBed,
  waterBed, harvestBed, clearBed, ripeCount, plantedCount,
} from './garden.js';
import { endDay, weatherFor } from './seasons.js';
import { onHarvest, checkDeadlines, contractsDone } from './contracts.js';
import { maybeSpawn, tickPests, whackAt } from './pests.js';
import { makeFeel, burst, floatText, tickFeel } from './feel.js';
import { makeAudio, sfx, toggleMute } from './audio.js';
import { makeAutopilot, autopilotStep } from './autopilot.js';
import { attachInput, SEED_SLOTS, TOOL_BUTTONS, shopRowAt, inRect } from './input.js';
import { draw } from './render.js';

const canvas = document.getElementById('game');
canvas.width = CANVAS_W;
canvas.height = CANVAS_H;
const ctx = canvas.getContext('2d');

// Sell button geometry — must match render.js (hx 1090 + 96, DECK_Y 458 + 140).
const DECK_SELL_Y = 598;

const game = {
  state: createState(),
  screen: 'title',
  tool: 'hoe',
  seed: null,
  hoverBed: -1,
  lastBed: -1,
  message: '',
  messageT: 0,
  autopilot: makeAutopilot(),
  feel: makeFeel(),
  audio: makeAudio(),
};

function say(msg) {
  game.message = msg;
  game.messageT = 3;
}

function newGame() {
  game.state = createState();
  game.screen = 'play';
  game.tool = 'hoe';
  game.seed = null;
  game.lastBed = -1;
  wipeSave();
  say('Day 1 — till a bed, plant a seed, water it.');
}

function wakeUp() {
  const s = game.state;
  s.night = false;
  game.screen = 'play';
  checkDeadlines(s);
  maybeSpawn(s, s.rng);
  saveGame(s);
}

function sleep() {
  const s = game.state;
  if (game.screen !== 'play') return;
  const summary = endDay(s);
  s.summary = summary;
  s.night = true;
  sfx(game.audio, 'sleep');
  saveGame(s);
  if (s.day > YEAR_DAYS) {
    s.yearDone = true;
    game.screen = 'year';
  } else {
    game.screen = 'summary';
  }
}

function doBedAction(index, px, py) {
  const s = game.state;
  const bed = s.beds[index];
  game.lastBed = index;
  if (game.tool === 'trowel') {
    const pest = whackAt(s, px, py);
    if (pest) {
      s.stats.pestsWhacked += 1;
      burst(game.feel, px, py, '#ff8a3d', 12);
      floatText(game.feel, px, py - 14, pest.type === 'crow' ? 'SCRAM! +2' : 'SQUISH! +2');
      sfx(game.audio, 'whack');
      say(pest.type === 'crow' ? 'Crow scared off — crop saved! +2 coins.' : 'Aphids squished! +2 coins.');
    } else {
      say('Nothing to whack there.');
    }
    return;
  }
  if (game.tool === 'hoe') {
    if (bed.withered) {
      clearBed(s, index);
      burst(game.feel, px, py, '#8a6a42', 8);
      sfx(game.audio, 'till');
      say('Withered crop cleared.');
      return;
    }
    const r = tillBed(s, index);
    if (r.ok) {
      burst(game.feel, px, py, '#7a5a3c', 8);
      sfx(game.audio, 'till');
      say('Bed tilled. Pick a seed and plant it.');
    } else {
      say('That bed is already tilled.');
      sfx(game.audio, 'error');
    }
    return;
  }
  if (game.tool === 'can') {
    const r = waterBed(s, index);
    if (r.ok) {
      s.stats.watered += 1;
      burst(game.feel, px, py, '#5fb8d9', 12);
      sfx(game.audio, 'water');
      say(`Watered. Can ${s.canPours}/${CAN_MAX} — the barrel refills it at night.`);
    } else {
      say(r.why === 'can empty' ? 'Can is empty — sleep to refill from the barrel.' : 'That bed needs no water right now.');
      sfx(game.audio, 'error');
    }
    return;
  }
  // Planting: a seed must be selected.
  if (game.seed) {
    const r = plantBed(s, index, game.seed);
    if (r.ok) {
      s.stats.planted += 1;
      const rect = bedRect(index);
      burst(game.feel, rect.x + rect.w / 2, rect.y + rect.h / 2, '#8fce6e', 10);
      sfx(game.audio, 'plant');
      say(`${cropById(game.seed).name} planted. Water it!`);
    } else {
      say(`Cannot plant: ${r.why}.`);
      sfx(game.audio, 'error');
    }
    return;
  }
  say('Pick a tool, or pick a seed to plant.');
}

game.act = function act(kind, payload) {
  const s = game.state;
  const p = payload || {};
  if (kind === 'new') { newGame(); return; }
  if (kind === 'wake') { wakeUp(); return; }
  if (kind === 'sleep') { sleep(); return; }
  if (game.screen !== 'play') return;
  if (kind === 'till') { game.tool = 'hoe'; doBedAction(p.bed, 0, 0); return; }
  if (kind === 'water') { game.tool = 'can'; doBedAction(p.bed, 0, 0); return; }
  if (kind === 'plant') {
    game.seed = p.crop;
    game.tool = 'seed';
    doBedAction(p.bed, 0, 0);
    return;
  }
  if (kind === 'whack') {
    game.tool = 'trowel';
    doBedAction(-1, p.x, p.y);
    return;
  }
  if (kind === 'harvest') {
    const r = harvestBed(s, p.bed);
    if (r.ok) {
      const rect = bedRect(p.bed);
      const cx = rect.x + rect.w / 2;
      const cy = rect.y + 30;
      burst(game.feel, cx, cy, '#ffcf6e', 14);
      floatText(game.feel, cx, cy - 10, `+1 ${cropById(r.crop).name}`);
      sfx(game.audio, 'harvest');
      const done = onHarvest(s, r.crop);
      for (const c of done) {
        floatText(game.feel, cx, cy - 34, `CONTRACT ${c.n} DONE! +${c.reward}`, '#b78cff');
        sfx(game.audio, 'contract');
        say(`Contract ${c.n} complete! +${c.reward} coins.`);
      }
      if (done.length === 0) say(`Harvested ${cropById(r.crop).name} — sell it in the HARVEST panel.`);
    }
    return;
  }
  if (kind === 'buy') {
    const r = buySeed(s, p.crop);
    if (r.ok) {
      sfx(game.audio, 'buy');
      say(`Bought 1 ${cropById(p.crop).name} seed.`);
    } else {
      say(`Cannot buy: ${r.why}.`);
      sfx(game.audio, 'error');
    }
    return;
  }
  if (kind === 'sell') {
    const total = sellAll(s);
    if (total > 0) {
      sfx(game.audio, 'coin');
      say(`Sold the harvest for ${total} coins.`);
    } else {
      say('Nothing to sell yet.');
    }
    return;
  }
};

game.click = function click(px, py) {
  const s = game.state;
  if (game.screen === 'title') {
    if (inRect(px, py, { x: 490, y: 380, w: 300, h: 52 })) { game.act('new'); return; }
    if (inRect(px, py, { x: 490, y: 448, w: 300, h: 52 })) {
      const loaded = loadGame();
      if (loaded) {
        game.state = loaded;
        game.screen = 'play';
        say(`Welcome back — Day ${loaded.day}.`);
      } else {
        game.act('new');
      }
      return;
    }
    return;
  }
  if (game.screen === 'summary') {
    if (inRect(px, py, { x: 490, y: 450, w: 300, h: 52 })) game.act('wake');
    return;
  }
  if (game.screen === 'year') {
    if (inRect(px, py, { x: 490, y: 430, w: 300, h: 52 })) game.act('new');
    return;
  }
  if (game.screen === 'help') {
    game.screen = 'play';
    return;
  }
  if (game.screen !== 'play') return;
  // SELL ALL button.
  if (inRect(px, py, { x: 1186, y: DECK_SELL_Y, w: 62, h: 28 })) { game.act('sell'); return; }
  // Tool buttons.
  for (const b of TOOL_BUTTONS) {
    if (inRect(px, py, b)) {
      game.tool = b.tool;
      game.seed = null;
      say(`${b.tool === 'hoe' ? 'Hoe' : b.tool === 'can' ? 'Watering can' : 'Trowel'} selected.`);
      return;
    }
  }
  // Seed slots.
  for (const slot of SEED_SLOTS) {
    if (inRect(px, py, slot)) {
      game.seed = slot.crop;
      game.tool = 'seed';
      say(`${cropById(slot.crop).name} selected — click a tilled bed to plant.`);
      return;
    }
  }
  // Market rows.
  const row = shopRowAt(px, py);
  if (row >= 0) {
    game.act('buy', { crop: CROPS[row].id });
    return;
  }
  // Beds.
  const bed = bedAt(px, py);
  if (bed >= 0) {
    // A ripe bed with any tool harvests on click (the trowel still whacks).
    // Seed selection does not block it: a ripe bed is occupied, so a plant
    // click there would only fail anyway.
    if (game.tool !== 'trowel' && bedRipe(s.beds[bed])) {
      game.act('harvest', { bed });
      return;
    }
    if (game.tool === 'trowel') {
      doBedAction(bed, px, py);
      return;
    }
    doBedAction(bed, px, py);
    return;
  }
};

game.hover = function hover(px, py) {
  game.hoverBed = bedAt(px, py);
};

game.key = function key(k) {
  if (k === 'space') {
    if (game.screen === 'play') sleep();
    else if (game.screen === 'summary') game.act('wake');
    return;
  }
  if (k === 'help') {
    if (game.screen === 'play') game.screen = 'help';
    else if (game.screen === 'help') game.screen = 'play';
    return;
  }
  if (k === 'mute') {
    const muted = toggleMute(game.audio);
    say(muted ? 'Sound off.' : 'Sound on.');
    return;
  }
  if (k === 'autopilot') {
    game.autopilot.on = !game.autopilot.on;
    say(game.autopilot.on ? 'Autopilot on — the gardener plays.' : 'Autopilot off.');
    return;
  }
  if (game.screen !== 'play') return;
  if (k === 'tool-hoe') { game.tool = 'hoe'; game.seed = null; return; }
  if (k === 'tool-can') { game.tool = 'can'; game.seed = null; return; }
  if (k === 'tool-trowel') { game.tool = 'trowel'; game.seed = null; return; }
  if (k.startsWith('seed-')) {
    game.seed = k.slice(5);
    game.tool = 'seed';
    return;
  }
};

game.snapshot = function snapshot() {
  const s = game.state;
  return {
    screen: game.screen,
    day: s.day,
    season: s.season,
    coins: s.coins,
    beds: s.beds.map((b) => ({
      index: b.index, tilled: b.tilled, crop: b.crop,
      ripe: bedRipe(b), moisture: b.moisture, stage: bedStage(b),
    })),
    ripeCount: ripeCount(s),
    plantedCount: plantedCount(s),
    contractsDone: contractsDone(s),
    pestCount: s.pests.length,
    seeds: { ...s.seeds },
    harvest: { ...s.harvest },
    canPours: s.canPours,
    night: s.night,
  };
};

game.autopilotOn = function autopilotOn(on) {
  game.autopilot.on = on;
};

attachInput(canvas, game);

// Main loop.
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  game.state.time += dt;
  if (game.messageT > 0) {
    game.messageT -= dt;
    if (game.messageT <= 0) game.message = '';
  }
  if (game.screen === 'play') {
    const stolen = tickPests(game.state, dt);
    if (stolen.length > 0) say(`A crow stole a ripe crop from bed ${stolen[0] + 1}!`);
  }
  tickFeel(game.feel, dt);
  autopilotStep(game, now);
  draw(ctx, game);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Debug API for the capture / playtest drivers (not part of the game).
window.__emberroot = {
  snapshot: game.snapshot,
  autopilot: game.autopilotOn,
  game,
};
