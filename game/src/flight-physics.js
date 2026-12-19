// Flight model: throttle/turn discipline, stall buffet, crosswind, per-part damage,
// fuel and payload weight, water-step planing and ground effect. Seeded gusts only.

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export const PARTS = ["engine", "leftFloat", "rightFloat", "wing", "tail", "prop"];

export function newAircraft(sortie, refits = []) {
  const has = (name) => refits.some((r) => r.name === name);
  return {
    x: 0, alt: 420, dist: 0, heading: 352, speed: 74, vspeed: 0,
    pitch: 0, roll: 0, throttle: 0.62, fuel: sortie.fuel * (has("Long-range tank") ? 1.25 : 1),
    payloadKg: sortie.job === "pickup" ? 40 : sortie.drops * 18,
    damage: { engine: 0, leftFloat: 0, rightFloat: 0, wing: 0, tail: 0, prop: 0 },
    engineTemp: 0.45, oil: 0.82, slip: 0, buffet: 0, onWater: false, stepPlaning: false,
    stallSpeed: has("Vortex generators") ? 42 : 48,
    cruiseBonus: has("Float step fairings") ? 8 : 0,
    climbBonus: has("Prop governor tune") ? 1.12 : 1,
    gustFactor: has("Crosswind rudder tab") ? 0.7 : 1,
    seconds: 0,
  };
}

export function totalDamage(a) {
  return PARTS.reduce((sum, p) => sum + a.damage[p], 0) / PARTS.length;
}

export function stepFlight(a, input, sortie, dt, rng) {
  a.seconds += dt;
  const weight = 1 + a.payloadKg / 900;
  // Throttle and energy: pitch trades speed for height, drag rises with roll and damage.
  a.throttle = clamp(a.throttle + input.throttle * dt * 0.55, 0, 1);
  const engineHealth = 1 - a.damage.engine / 160 - a.damage.prop / 220;
  const targetSpeed = (38 + a.throttle * 86 + a.cruiseBonus) * engineHealth / weight
    - Math.max(0, a.pitch) * 26 + Math.max(0, -a.pitch) * 18;
  a.speed += (targetSpeed - a.speed) * Math.min(1, dt * 0.55);
  a.pitch = clamp(a.pitch + (input.pitch * 0.9 - a.pitch * 1.7) * dt * 2.2, -0.55, 0.6);
  a.roll = clamp(a.roll + (input.roll * 1.05 - a.roll * 1.9) * dt * 2.6, -1, 1);

  // Stall: below stall speed the wing buffets and the nose drops whether you like it or not.
  const stallMargin = a.speed - a.stallSpeed * weight;
  a.buffet = stallMargin < 9 ? clamp((9 - stallMargin) / 12, 0, 1) : 0;
  const lift = clamp(a.speed / (a.stallSpeed * 1.55), 0.25, 1.25);
  let climb = (a.pitch * 1450 * a.climbBonus * lift) - (1 - lift) * 900 - Math.abs(a.roll) * 260;
  // Ground / water effect: a cushion of air under the wing near the surface.
  if (a.alt < 90 && !a.onWater) climb += (90 - a.alt) * 2.4;
  a.vspeed += (climb - a.vspeed) * Math.min(1, dt * 1.8);
  a.alt += (a.vspeed / 60) * dt;

  // Heading follows bank; crosswind and seeded gusts push the airframe sideways.
  a.heading = (a.heading + a.roll * 26 * dt + 360) % 360;
  const gust = (rng() - 0.5) * 2 * sortie.gust * a.gustFactor;
  const crosswind = Math.sin((sortie.windDir ?? 0.7)) * sortie.wind * 0.011;
  a.x += (a.roll * 0.34 + crosswind + gust * 0.05) * dt * (a.speed / 70);
  a.x = clamp(a.x, -1.6, 1.6);
  a.slip = clamp(crosswind * 22 - a.roll * 0.6 + gust * 0.35, -1, 1);
  a.dist += a.speed * dt * 0.016;

  // Fuel burn, engine heat in smoke, oil pressure sagging with damage.
  a.fuel = Math.max(0, a.fuel - dt * (0.16 + a.throttle * 0.5) * weight);
  const smokeHeat = sortie.smoke > 0.6 ? 0.0016 : 0;
  a.engineTemp = clamp(a.engineTemp + (a.throttle * 0.72 + smokeHeat * 60 - a.engineTemp) * dt * 0.08, 0.1, 1.15);
  a.oil = clamp(0.86 - a.damage.engine / 180 - Math.max(0, a.engineTemp - 0.9), 0.05, 0.95);
  if (a.fuel <= 0) a.throttle = 0;

  // Water contact: planing on the step above 40 kt, settling and spraying below it.
  a.onWater = a.alt <= 2;
  a.stepPlaning = a.onWater && a.speed > 40;
  if (a.onWater) {
    a.alt = Math.max(0, a.alt);
    a.speed = Math.max(0, a.speed - dt * (a.stepPlaning ? 3.2 : 9));
    a.vspeed = Math.max(a.vspeed, 0);
  }
  return a;
}

export function applyImpact(a, sinkFpm, centerOff, reinforced) {
  const hard = Math.max(0, (-sinkFpm - 320) / 14) * (reinforced ? 0.55 : 1);
  const side = centerOff > 0 ? "rightFloat" : "leftFloat";
  a.damage[side] = clamp(a.damage[side] + hard + Math.abs(centerOff) * 26, 0, 100);
  a.damage.wing = clamp(a.damage.wing + hard * 0.35, 0, 100);
  a.damage.tail = clamp(a.damage.tail + hard * 0.2, 0, 100);
  return hard;
}

export function applyLightning(a) {
  a.damage.prop = clamp(a.damage.prop + 9, 0, 100);
  a.damage.engine = clamp(a.damage.engine + 6, 0, 100);
  a.engineTemp = clamp(a.engineTemp + 0.12, 0, 1.15);
}

export function bingoFuel(sortie) {
  return 14 + sortie.wind * 0.35;
}

export function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}
