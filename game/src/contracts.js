// contracts.js — EMBERROOT R2. The 7 numbered season contracts. A contract
// counts harvests of one crop (or anything) before its deadline day.
// Completing one pays coins and unlocks the next; the HUD always shows the
// current contract, so the numbered mission is visible in every frame.
import { CONTRACTS } from './config.js';

export function makeContracts() {
  return CONTRACTS.map((c) => ({
    n: c.n, text: c.text, crop: c.crop, count: c.count,
    byDay: c.byDay, reward: c.reward, progress: 0, done: false, failed: false,
  }));
}

// The contract the HUD shows: first not-done, not-failed contract.
export function currentContract(state) {
  return state.contracts.find((c) => !c.done && !c.failed) || null;
}

export function contractsDone(state) {
  return state.contracts.filter((c) => c.done).length;
}

// Call on every harvest. Returns the contracts completed by this harvest.
export function onHarvest(state, cropId) {
  const completed = [];
  for (const c of state.contracts) {
    if (c.done || c.failed) continue;
    if (c.crop === 'any' || c.crop === cropId) {
      c.progress += 1;
      if (c.progress >= c.count) {
        c.done = true;
        state.coins += c.reward;
        state.stats.earned += c.reward;
        state.stats.earnedToday += c.reward;
        completed.push(c);
      }
    }
  }
  return completed;
}

// At day start: contracts whose deadline passed without completion fail.
export function checkDeadlines(state) {
  for (const c of state.contracts) {
    if (!c.done && !c.failed && state.day > c.byDay) c.failed = true;
  }
}
