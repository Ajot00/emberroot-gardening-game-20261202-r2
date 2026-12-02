// pests.js — EMBERROOT R2. The combat: aphids swarm a planted bed and stall
// it; crows circle a ripe bed and steal the crop if not scared off in time.
// Whack them with the trowel — instant feedback, coins saved.
import { bedRect, bedRipe } from './garden.js';

export function makePests() {
  return [];
}

// Chance a pest arrives at day start, growing with the garden.
export function maybeSpawn(state, rng) {
  const planted = state.beds.filter((b) => b.crop && !b.withered).length;
  if (planted === 0) return null;
  const p = 0.12 + Math.min(0.25, planted * 0.008);
  if (!rng.chance(p)) return null;
  const ripeBeds = state.beds.filter(bedRipe);
  if (ripeBeds.length > 0 && rng.chance(0.45)) {
    const bed = rng.pick(ripeBeds);
    const pest = { type: 'crow', bed: bed.index, timer: 25, x: 0, y: 0 };
    placePest(bed, pest, rng);
    state.pests.push(pest);
    return pest;
  }
  const targets = state.beds.filter((b) => b.crop && !b.withered && !bedRipe(b));
  if (targets.length === 0) return null;
  const bed = rng.pick(targets);
  const pest = { type: 'aphid', bed: bed.index, timer: 40, x: 0, y: 0 };
  placePest(bed, pest, rng);
  state.pests.push(pest);
  return pest;
}

function placePest(bed, pest, rng) {
  const r = bedRect(bed.index);
  pest.x = r.x + r.w * (0.3 + rng.next() * 0.4);
  pest.y = r.y + r.h * 0.35;
}

// Tick pests (dt in seconds). Crows steal when their timer runs out.
export function tickPests(state, dt) {
  const stolen = [];
  for (const pest of state.pests) {
    pest.timer -= dt;
    if (pest.type === 'crow') {
      // Circle above the bed.
      const r = bedRect(pest.bed);
      pest.x = r.x + r.w / 2 + Math.sin(state.time * 3 + pest.bed) * r.w * 0.3;
      pest.y = r.y + 8 + Math.cos(state.time * 2.2 + pest.bed) * 6;
      if (pest.timer <= 0) {
        const bed = state.beds[pest.bed];
        if (bed.crop) {
          bed.crop = null;
          bed.age = 0;
          bed.withered = false;
          stolen.push(pest.bed);
        }
      }
    }
  }
  state.pests = state.pests.filter((p) => p.timer > 0);
  return stolen;
}

// Whack at a point: clears any pest within 34 px. Returns the pest or null.
export function whackAt(state, px, py) {
  for (let i = 0; i < state.pests.length; i++) {
    const p = state.pests[i];
    const dx = p.x - px;
    const dy = p.y - py;
    if (dx * dx + dy * dy < 34 * 34) {
      state.pests.splice(i, 1);
      state.coins += 2;
      state.stats.earned += 2;
      state.stats.earnedToday += 2;
      return p;
    }
  }
  return null;
}

// Aphids stall their bed: it does not grow while they sit on it.
export function bedStalled(state, bedIndex) {
  return state.pests.some((p) => p.type === 'aphid' && p.bed === bedIndex);
}
