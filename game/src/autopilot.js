// autopilot.js — EMBERROOT R2. Attract mode: an in-game gardener that plays
// the REAL game through the same action handlers the mouse and keyboard use
// (till / plant / water / harvest / buy / sleep). No scene selection, no
// staging — the frames it reaches are whatever real play produces. Toggle
// with A. Used to drive the game to its screenshot states in a real browser.
import { CROPS, cropById } from './config.js';
import { bedRect, bedRipe, plantedCount } from './garden.js';
import { harvestValue } from './state.js';

export function makeAutopilot() {
  return { on: false, timer: 0, waitUntil: 0 };
}

// Crops any live contract still needs (all 7 are active at once; the HUD
// shows the first incomplete one, but a harvest credits every contract
// that wants it — so the gardener plants for all of them, not just the
// one on screen).
function neededCrops(state) {
  return state.contracts
    .filter((c) => !c.done && !c.failed && c.crop !== 'any')
    .map((c) => c.crop);
}

// Pick the seed to plant next: a crop some live contract still needs first,
// then the fastest cheap crop we hold. Returns a crop id or null.
function pickSeed(state) {
  for (const id of neededCrops(state)) {
    if ((state.seeds[id] || 0) > 0) return id;
  }
  const held = CROPS.filter((cr) => (state.seeds[cr.id] || 0) > 0);
  if (held.length === 0) return null;
  held.sort((a, b) => a.days - b.days || a.seed - b.seed);
  return held[0].id;
}

export function autopilotStep(game, now) {
  const ap = game.autopilot;
  if (!ap.on) return;
  if (now < ap.waitUntil) return;
  ap.waitUntil = now + 220;
  const s = game.state;

  if (game.screen === 'title') { game.act('new'); return; }
  if (game.screen === 'summary') { game.act('wake'); return; }
  if (game.screen === 'year') { game.act('new'); return; }
  if (game.screen !== 'play') return;

  // 1. Whack pests first — crows steal ripe crops.
  if (s.pests.length > 0) {
    const p = s.pests[0];
    game.act('whack', { x: p.x, y: p.y });
    return;
  }
  // 2. Harvest ripe beds.
  const ripe = s.beds.find(bedRipe);
  if (ripe) { game.act('harvest', { bed: ripe.index }); return; }
  // 3. Sell the basket once it is worth real money.
  if (harvestValue(s) >= 40) { game.act('sell'); return; }
  // 4. Clear withered beds so they can be tilled and replanted.
  const dead = s.beds.find((b) => b.withered);
  if (dead) { game.act('till', { bed: dead.index }); return; }
  // 5. Water beds that need it (moisture low, stage not finished).
  if (s.canPours > 0) {
    const thirsty = s.beds.find((b) => {
      if (!b.crop || b.withered) return false;
      const crop = cropById(b.crop);
      return b.moisture < 60 && b.wateringsDone < crop.waterings;
    });
    if (thirsty) { game.act('water', { bed: thirsty.index }); return; }
  }
  // 6. Plant empty tilled beds.
  const empty = s.beds.find((b) => b.tilled && !b.crop && !b.withered);
  if (empty) {
    const seed = pickSeed(s);
    if (seed) { game.act('plant', { bed: empty.index, crop: seed }); return; }
    // No seeds: buy a crop some live contract still needs, if affordable.
    const needed = neededCrops(s).map(cropById).filter(Boolean)
      .sort((a, b) => a.seed - b.seed);
    const want = needed.find((cr) => s.coins >= cr.seed);
    if (want) { game.act('buy', { crop: want.id }); return; }
    const cheapest = CROPS.filter((cr) => s.coins >= cr.seed).sort((a, b) => a.seed - b.seed)[0];
    if (cheapest) { game.act('buy', { crop: cheapest.id }); return; }
  }
  // 7. Till untilled beds.
  const untilled = s.beds.find((b) => !b.tilled);
  if (untilled) { game.act('till', { bed: untilled.index }); return; }
  // 8. Top up seeds when the garden is full and coins allow.
  if (s.coins >= 12) {
    const totalSeeds = Object.values(s.seeds).reduce((a, b) => a + b, 0);
    if (totalSeeds < 10) {
      const needed = neededCrops(s).map(cropById).filter(Boolean)
        .sort((a, b) => a.seed - b.seed);
      const want = needed[0] || CROPS[0];
      if (want && s.coins >= want.seed) { game.act('buy', { crop: want.id }); return; }
    }
  }
  // 9. Nothing left to do today: sell what is left, then sleep.
  if (harvestValue(s) > 0) { game.act('sell'); return; }
  if (plantedCount(s) > 0) { game.act('sleep'); return; }
}
