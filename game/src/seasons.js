// seasons.js — EMBERROOT R2. The 28-day calendar, the weather, and the ONE
// endDay function. Growth, rain, wither and season change all happen in
// endDay and nowhere else.
import {
  YEAR_DAYS, seasonOf,
  BARREL_MAX, BARREL_REFILL, RAIN_BARREL, CAN_MAX,
} from './config.js';
import { makeRng } from './rng.js';
import { ageBed, bedRipe } from './garden.js';
import { bedStalled } from './pests.js';

// Weather for all 28 days, drawn once from the fixed seed. Spring rains
// more; summer is mostly sun. Deterministic: same seed, same year.
export function makeWeather(seed) {
  const rng = makeRng(seed ^ 0x5ea50);
  const days = [];
  for (let d = 1; d <= YEAR_DAYS; d++) {
    const season = seasonOf(d);
    const r = rng.next();
    if (r < season.rain) days.push('rain');
    else if (r < season.rain + 0.18) days.push('heat');
    else days.push('sun');
  }
  return days;
}

export function weatherFor(state, day) {
  return state.weather[day - 1] || 'sun';
}

// Next 3 days' weather, for the forecast strip.
export function forecast(state) {
  const out = [];
  for (let i = 1; i <= 3; i++) {
    const d = state.day + i;
    out.push({ day: d, weather: d > YEAR_DAYS ? null : weatherFor(state, d) });
  }
  return out;
}

// The single day-end function. Order matters:
//  1. weather of the day that just ended
//  2. every bed ages / drinks / withers (garden.ageBed)
//  3. barrel refills (rain fills it more), can refills from the barrel
//  4. day advances, season updates
// Returns a summary the day-end screen shows.
export function endDay(state) {
  const weather = weatherFor(state, state.day);
  const seasonChanged = seasonOf(state.day + 1).id !== seasonOf(state.day).id;
  let withered = 0;
  for (const bed of state.beds) {
    // Aphids stall their bed: no growth, no drying, until whacked.
    if (bedStalled(state, bed.index)) continue;
    const wasWithered = bed.withered;
    ageBed(state, bed, weather, seasonChanged);
    if (bed.withered && !wasWithered) withered += 1;
  }
  const ripeNow = state.beds.filter(bedRipe).length;
  // Barrel: rain fills it more; a little every day.
  state.barrel = Math.min(BARREL_MAX, state.barrel + (weather === 'rain' ? RAIN_BARREL : BARREL_REFILL));
  // The can refills from the barrel at night.
  const pour = Math.min(CAN_MAX - state.canPours, state.barrel);
  state.canPours += pour;
  state.barrel -= pour;
  state.day += 1;
  state.season = seasonOf(Math.min(state.day, YEAR_DAYS)).id;
  state.stats.daysPlayed += 1;
  const summary = {
    weather, withered, ripeNow,
    day: state.day, season: state.season,
    harvestedToday: state.stats.harvestedToday,
    earnedToday: state.stats.earnedToday,
  };
  state.stats.harvestedToday = 0;
  state.stats.earnedToday = 0;
  return summary;
}
