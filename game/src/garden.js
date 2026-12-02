// garden.js — EMBERROOT R2. The 24 beds: soil moisture, till / plant /
// water / harvest rules, growth. One bed:
// { index, tilled, crop, age, moisture, wateredToday, wateringsDone,
//   withered, ripeSinceDay, regrowLeft }
import {
  BED_COUNT, BED_COLS, BEDS_X, BEDS_Y, BED_W, BED_H, BED_GAP_X, BED_GAP_Y,
  CAN_MAX, MOISTURE_GROW_MIN, cropById, cropSuitsSeason, sellPrice,
} from './config.js';

export function makeBeds() {
  const beds = [];
  for (let i = 0; i < BED_COUNT; i++) {
    beds.push({
      index: i, tilled: false, crop: null, age: 0, moisture: 40,
      wateredToday: false, wateringsDone: 0, withered: false,
      ripeSinceDay: 0, regrowLeft: 0,
    });
  }
  return beds;
}

export function bedRect(index) {
  const col = index % BED_COLS;
  const row = Math.floor(index / BED_COLS);
  return {
    x: BEDS_X + col * (BED_W + BED_GAP_X),
    y: BEDS_Y + row * (BED_H + BED_GAP_Y),
    w: BED_W, h: BED_H,
  };
}

export function bedAt(px, py) {
  for (let i = 0; i < BED_COUNT; i++) {
    const r = bedRect(i);
    if (px >= r.x && px < r.x + r.w && py >= r.y && py < r.y + r.h) return i;
  }
  return -1;
}

// Stage from age: 0 seed, 1 sprout, 2 growing, 3 flowering, 4 ripe, 5 withered.
export function bedStage(bed) {
  if (bed.withered) return 5;
  if (!bed.crop) return 0;
  const crop = cropById(bed.crop);
  if (bed.age >= crop.days) return 4;
  if (bed.age <= 0) return 0;
  return 1 + Math.min(2, Math.floor((bed.age / crop.days) * 3));
}

export function bedRipe(bed) {
  return bed.crop !== null && !bed.withered && bedStage(bed) === 4;
}

export function tillBed(state, index) {
  const bed = state.beds[index];
  if (bed.tilled || bed.crop) return { ok: false, why: 'already tilled' };
  bed.tilled = true;
  bed.moisture = Math.max(bed.moisture, 40);
  return { ok: true };
}

export function plantBed(state, index, cropId) {
  const bed = state.beds[index];
  const crop = cropById(cropId);
  if (!crop) return { ok: false, why: 'no such crop' };
  if (!bed.tilled) return { ok: false, why: 'till first' };
  if (bed.crop) return { ok: false, why: 'occupied' };
  if ((state.seeds[cropId] || 0) <= 0) return { ok: false, why: 'no seeds' };
  if (crop.winterOnly && state.season !== 'winter') {
    return { ok: false, why: 'winter only' };
  }
  state.seeds[cropId] -= 1;
  bed.crop = cropId;
  bed.age = 0;
  bed.wateredToday = false;
  bed.wateringsDone = 0;
  bed.withered = false;
  bed.ripeSinceDay = 0;
  bed.regrowLeft = crop.regrow || 0;
  return { ok: true };
}

export function waterBed(state, index) {
  const bed = state.beds[index];
  if (!bed.crop || bed.withered) return { ok: false, why: 'nothing to water' };
  if (state.canPours <= 0) return { ok: false, why: 'can empty' };
  const crop = cropById(bed.crop);
  if (bed.wateringsDone >= crop.waterings) {
    return { ok: false, why: 'enough for this stage' };
  }
  state.canPours -= 1;
  bed.moisture = Math.min(100, bed.moisture + 45);
  bed.wateredToday = true;
  bed.wateringsDone += 1;
  return { ok: true };
}

// Harvest one ripe bed. No coins yet: the crop goes into the harvest
// basket, and SELL ALL converts the basket to coins. (Paying here too
// would pay every crop twice — once at harvest, once at the sell.)
export function harvestBed(state, index) {
  const bed = state.beds[index];
  if (!bedRipe(bed)) return { ok: false, coins: 0, why: 'not ripe' };
  const crop = cropById(bed.crop);
  const coins = sellPrice(crop, state.season);
  state.harvest[bed.crop] = (state.harvest[bed.crop] || 0) + 1;
  state.stats.harvested += 1;
  state.stats.harvestedToday += 1;
  const cropId = bed.crop;
  if (crop.regrow && bed.regrowLeft > 0) {
    // Regrow: back to flowering (age = days - 1), not sprout. Stays planted.
    // regrowLeft counts how many regrowths remain (Glowberry: 3 harvests).
    bed.regrowLeft -= 1;
    bed.age = crop.days - 1;
    bed.wateredToday = false;
    bed.wateringsDone = 0;
    bed.ripeSinceDay = 0;
  } else {
    bed.crop = null;
    bed.age = 0;
    bed.wateredToday = false;
    bed.wateringsDone = 0;
    bed.ripeSinceDay = 0;
    bed.regrowLeft = 0;
    bed.moisture = Math.max(bed.moisture - 10, 20);
  }
  return { ok: true, coins, crop: cropId };
}

export function clearBed(state, index) {
  const bed = state.beds[index];
  if (!bed.withered && !bed.crop) return { ok: false };
  bed.crop = null;
  bed.age = 0;
  bed.withered = false;
  bed.wateredToday = false;
  bed.wateringsDone = 0;
  bed.ripeSinceDay = 0;
  bed.regrowLeft = 0;
  bed.tilled = true;
  bed.moisture = 40;
  return { ok: true };
}

// One day passes for one bed. Called only from seasons.endDay — growth,
// rain, wither and season change all happen there and nowhere else.
export function ageBed(state, bed, weather, seasonChanged) {
  if (!bed.crop || bed.withered) return;
  const crop = cropById(bed.crop);
  const rainy = weather === 'rain';
  // Season change withers ONLY crops that don't suit the new season.
  if (seasonChanged && !cropSuitsSeason(crop, state.season)) {
    bed.withered = true;
    return;
  }
  // Moisture first: rain refills, sun/heat drain.
  if (rainy) {
    bed.moisture = Math.min(100, bed.moisture + 30);
  } else if (weather === 'heat') {
    bed.moisture = Math.max(0, bed.moisture - 45);
  } else {
    bed.moisture = Math.max(0, bed.moisture - 25);
  }
  // Wither at day start: moisture 0 kills a crop that is not freshly ripe.
  // A crop ripe today stays harvestable through the evening.
  const ripe = bedStage(bed) === 4;
  if (bed.moisture <= 0 && !(ripe && state.day - bed.ripeSinceDay < 1)) {
    bed.withered = true;
    return;
  }
  // Growth: a moist bed grows. Watering keeps moisture up — that is the
  // whole job; a bed watered to full grows for ~4 days without a refill.
  // Rain alone grows rain-loving crops even when the soil is dry.
  if (bed.moisture < MOISTURE_GROW_MIN && !(crop.rainFree && rainy)) return;
  bed.age += 1;
  if (bedStage(bed) === 4 && bed.ripeSinceDay === 0) {
    bed.ripeSinceDay = state.day;
  }
  bed.wateredToday = false;
  bed.wateringsDone = 0;
}

export function ripeCount(state) {
  return state.beds.filter(bedRipe).length;
}

export function plantedCount(state) {
  return state.beds.filter((b) => b.crop !== null).length;
}
