// The peat delta: a winding brown river, mangrove banks, stilt villages, peat-fire
// smoke columns, canal plots and one clinic water strip. All seeded, all offline.
import { makeRng } from "./flight-physics.js";

export const LIGHTS = {
  dawn:      { skyTop: "#2c4a63", skyMid: "#c97e4e", skyLow: "#f2c078", sun: "#ffd9a0", fog: "rgba(242,192,120,", ground: "#33513a", dark: 0 },
  morning:   { skyTop: "#3d7ea6", skyMid: "#9fc6c9", skyLow: "#e8e3c2", sun: "#fff3cf", fog: "rgba(220,228,205,", ground: "#3c5f3c", dark: 0 },
  noon:      { skyTop: "#4a90b8", skyMid: "#b8d4d2", skyLow: "#e6e0bd", sun: "#ffffff", fog: "rgba(215,220,200,", ground: "#40663e", dark: 0 },
  afternoon: { skyTop: "#35648c", skyMid: "#d9a05f", skyLow: "#f4cf8e", sun: "#ffe3ae", fog: "rgba(238,205,155,", ground: "#38543a", dark: 0.05 },
  dusk:      { skyTop: "#2b3358", skyMid: "#b85c48", skyLow: "#f0a35e", sun: "#ffb37a", fog: "rgba(226,160,110,", ground: "#2c4534", dark: 0.22 },
  storm:     { skyTop: "#232e38", skyMid: "#4c5a5e", skyLow: "#8b9484", sun: "#cfd4c2", fog: "rgba(150,160,150,", ground: "#2a4232", dark: 0.3 },
  night:     { skyTop: "#070d1f", skyMid: "#14243d", skyLow: "#27405c", sun: "#e8eef7", fog: "rgba(40,60,90,", ground: "#16281f", dark: 0.62 },
};

export function riverCenterAt(dist) {
  return Math.sin(dist * 0.55) * 0.42 + Math.sin(dist * 0.19 + 1.7) * 0.3;
}

export function buildWorld(sortie, seed = 1219) {
  const rng = makeRng(seed + sortie.id * 977);
  const villages = [];
  for (let i = 0; i < 26; i++) {
    villages.push({ dist: 0.6 + i * 0.85 + rng() * 0.4, side: rng() > 0.5 ? 1 : -1, houses: 3 + Math.floor(rng() * 6), seed: rng() });
  }
  const smokeColumns = [];
  const smokeCount = Math.round(4 + sortie.smoke * 16);
  for (let i = 0; i < smokeCount; i++) {
    smokeColumns.push({ dist: 1 + rng() * 20, x: (rng() - 0.5) * 2.4, width: 0.16 + rng() * 0.3, seed: rng() });
  }
  const rings = [];
  for (let i = 0; i < sortie.rings; i++) {
    const d = 2.2 + i * 2.6;
    rings.push({ dist: d, x: riverCenterAt(d) + (rng() - 0.5) * 0.5, alt: 300 + rng() * 420, done: false, missed: false });
  }
  const rafts = [];
  for (let i = 0; i < sortie.drops; i++) {
    const d = 3.4 + i * 4.1;
    rafts.push({ dist: d, x: riverCenterAt(d) + (rng() > 0.5 ? 0.55 : -0.55), done: false });
  }
  const palms = [];
  for (let i = 0; i < 90; i++) palms.push({ dist: rng() * 24, x: (rng() - 0.5) * 3.4, seed: rng() });
  return {
    villages, smokeColumns, rings, rafts, palms,
    stripDist: 2.2 + Math.max(sortie.rings, sortie.drops, 2) * 2.6 + 3.2,
    jettyDist: 7.5,
    leeStripDist: 11.5,
    clinicName: "Muara Clinic",
  };
}

export function objectiveText(sortie, state) {
  if (state.phase === "divert-choice") return "SQUALL AHEAD — press 1 to PUSH for the clinic, 2 to DIVERT to the lee strip";
  if (state.phase === "land") return "Water strip ahead — 52 kt, wings level, flare over the buoys";
  if (state.phase === "pickup") return "Patient loaded — full throttle, lift off the step, climb over the mangroves";
  const nextRing = state.world.rings.find((r) => !r.done && !r.missed);
  const nextRaft = state.world.rafts.find((r) => !r.done);
  if (nextRaft && (!nextRing || nextRaft.dist < nextRing.dist)) return "Cold-box drop: line up on the orange raft, Space to release";
  if (nextRing) return `Thread the ring — ${state.ringsDone}/${sortie.rings} rings, keep speed above the buffet`;
  return sortie.goal;
}
