// state.js — EMBERROOT R2. One JSON blob for the whole garden: day, coins,
// seeds, harvest, beds, water, weather, contracts, pests. Save/load guarded
// (a corrupt save never crashes the game — it starts a fresh garden).
import {
  SEED, START_COINS, START_SEEDS, CAN_MAX, CROPS, cropById, sellPrice,
} from './config.js';
import { makeBeds } from './garden.js';
import { makeWeather } from './seasons.js';
import { makeContracts } from './contracts.js';
import { makePests } from './pests.js';
import { makeRng } from './rng.js';

export const SAVE_KEY = 'emberroot-save-v2';

export function createState() {
  const seeds = {};
  for (const c of CROPS) seeds[c.id] = START_SEEDS[c.id] || 0;
  return {
    seed: SEED,
    day: 1,
    season: 'spring',
    coins: START_COINS,
    seeds,
    harvest: {},
    beds: makeBeds(),
    canPours: CAN_MAX,
    barrel: 10,
    weather: makeWeather(SEED),
    contracts: makeContracts(),
    pests: makePests(),
    rng: makeRng(SEED ^ 0x9a17),
    time: 0,
    night: false,
    stats: {
      harvested: 0, earned: 0, daysPlayed: 0,
      harvestedToday: 0, earnedToday: 0,
      planted: 0, watered: 0, pestsWhacked: 0,
    },
    summary: null,
    yearDone: false,
  };
}

export function harvestValue(state) {
  let total = 0;
  for (const [id, n] of Object.entries(state.harvest)) {
    if (n > 0) total += sellPrice(cropById(id), state.season) * n;
  }
  return total;
}

export function sellAll(state) {
  const total = harvestValue(state);
  if (total <= 0) return 0;
  state.coins += total;
  state.stats.earned += total;
  state.stats.earnedToday += total;
  for (const id of Object.keys(state.harvest)) state.harvest[id] = 0;
  return total;
}

export function buySeed(state, cropId) {
  const crop = cropById(cropId);
  if (!crop) return { ok: false, why: 'no such crop' };
  if (state.coins < crop.seed) return { ok: false, why: 'not enough coins' };
  state.coins -= crop.seed;
  state.seeds[cropId] = (state.seeds[cropId] || 0) + 1;
  return { ok: true };
}

export function saveGame(state) {
  try {
    const { rng, time, ...rest } = state;
    const data = { ...rest, beds: state.beds, pests: state.pests };
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    return true;
  } catch (e) {
    return false;
  }
}

export function loadGame() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || !Array.isArray(data.beds) || data.beds.length !== 24) return null;
    const state = createState();
    Object.assign(state, data);
    state.rng = makeRng(SEED ^ 0x9a17);
    state.time = 0;
    state.summary = null;
    return state;
  } catch (e) {
    return null;
  }
}

export function wipeSave() {
  try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* ignore */ }
}
