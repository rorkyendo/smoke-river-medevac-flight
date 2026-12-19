// Nine graded sorties over one peat delta, eighteen refits, a pilot career.
// Every sortie changes the job, the weather, the light and the decision it asks for.

export const SORTIES = [
  { id: 1, name: "First Light Rounds", job: "rings", goal: "Thread 5 channel rings, then land on the water strip",
    rings: 5, drops: 0, wind: 4, gust: 0.15, smoke: 0.18, rain: 0, light: "dawn", fuel: 92, pay: 40,
    brief: "Dawn rounds. Learn the river, feel the stall buffet, grease the floats on." },
  { id: 2, name: "Vaccine Run", job: "drop", goal: "Drop 3 cold-boxes on stilt-village rafts",
    rings: 2, drops: 3, wind: 7, gust: 0.25, smoke: 0.3, rain: 0, light: "morning", fuel: 88, pay: 65,
    brief: "Cold-boxes spoil in 9 minutes. Low, slow, Space over the orange raft." },
  { id: 3, name: "Smoke Wall", job: "rings", goal: "Thread 6 rings through peat-fire smoke",
    rings: 6, drops: 0, wind: 10, gust: 0.4, smoke: 0.85, rain: 0, light: "noon", fuel: 84, pay: 90,
    brief: "Visibility 400 m in the smoke. Fly the gauges, not the horizon." },
  { id: 4, name: "Patient at Muara", job: "pickup", goal: "Land by the Muara jetty, load the patient, fly home",
    rings: 2, drops: 0, wind: 8, gust: 0.3, smoke: 0.35, rain: 0.2, light: "afternoon", fuel: 90, pay: 120,
    brief: "A fever case at the jetty. Touch down on the step, taxi slow, take off heavy." },
  { id: 5, name: "Crosswind Canal", job: "drop", goal: "Drop 4 seed sacks on canal plots in a crosswind",
    rings: 0, drops: 4, wind: 16, gust: 0.55, smoke: 0.25, rain: 0, light: "afternoon", fuel: 82, pay: 140,
    brief: "16 kt across the canal. Crab into it, kick straight over the plot." },
  { id: 6, name: "Squall Line", job: "divert", goal: "Reach the clinic — or divert before the squall eats you",
    rings: 3, drops: 1, wind: 19, gust: 0.8, smoke: 0.2, rain: 0.9, light: "storm", fuel: 78, pay: 180,
    brief: "A squall is crossing the delta. Push for the clinic or divert to the lee strip." },
  { id: 7, name: "Night Lanterns", job: "rings", goal: "Fly 6 lantern rings on instruments, land by flare path",
    rings: 6, drops: 0, wind: 6, gust: 0.2, smoke: 0.4, rain: 0, light: "night", fuel: 86, pay: 210,
    brief: "No horizon after dark. Eight lit gauges and a row of lanterns are all you get." },
  { id: 8, name: "Heavy Water", job: "pickup", goal: "Two patients, short water, fuel bingo on the way home",
    rings: 2, drops: 2, wind: 12, gust: 0.5, smoke: 0.55, rain: 0.35, light: "dusk", fuel: 64, pay: 260,
    brief: "Heavy floats, short strip, thin fuel. Every kilo and every minute counts." },
  { id: 9, name: "The Long Smoke", job: "divert", goal: "Final: 7 rings, 2 drops, one divert call, night landing",
    rings: 7, drops: 2, wind: 15, gust: 0.7, smoke: 0.9, rain: 0.5, light: "dusk", fuel: 72, pay: 400,
    brief: "Everything the delta taught you, in one sortie. Bring her home." },
];

export const REFITS = [
  ["Float step fairings", "+8 kt cruise, cleaner step"], ["Long-range tank", "+25% fuel"],
  ["Smoke filter intake", "engine shrugs off smoke"], ["Vortex generators", "stall 6 kt slower"],
  ["Reinforced floats", "hard landings hurt less"], ["Cargo pod", "+1 drop, less drag"],
  ["Rain-clear windscreen", "see through squalls"], ["LED flare kit", "night strip glows"],
  ["Prop governor tune", "+12% climb"], ["Lightweight stretcher", "patients weigh less"],
  ["Crosswind rudder tab", "gusts push 30% less"], ["Oil cooler shutters", "engine runs cooler"],
  ["GPS river chart", "minimap shows smoke"], ["Ballistic parachute", "one free save"],
  ["Cold-box insulation", "vaccine timer +50%"], ["Float pump", "leaks seal themselves"],
  ["Night gauge backlight", "brighter panel"], ["Clinic radio relay", "earlier divert warning"],
].map(([name, effect], i) => ({ id: i, name, effect, cost: 30 + i * 15 }));

export const RANKS = ["Float Rookie", "River Runner", "Delta Hand", "Smoke Pilot", "Clinic Captain", "Legend of Muara"];

export const ACHIEVEMENTS = [
  "First greased landing", "Five rings clean", "Cold-box on the raft", "Diverted and lived",
  "Pushed through the squall", "Night lantern run", "Bingo fuel arrival", "No-damage season",
];

export function newCareer() {
  return {
    credits: 120, sortiesFlown: 0, sortiesDone: 0, ringsThreaded: 0, dropsLanded: 0,
    patientsCarried: 0, bestLanding: 0, ownedRefits: [], unlocked: 1, log: [],
  };
}

export function rankOf(career) {
  return RANKS[Math.min(RANKS.length - 1, Math.floor(career.sortiesDone / 2))];
}

export function gradeLanding(sinkFpm, centerOff, speedKt) {
  const sinkScore = Math.max(0, 100 - Math.abs(sinkFpm) / 9);
  const centerScore = Math.max(0, 100 - centerOff * 160);
  const speedScore = Math.max(0, 100 - Math.abs(speedKt - 52) * 3.2);
  const total = Math.round(sinkScore * 0.5 + centerScore * 0.3 + speedScore * 0.2);
  const word = total >= 90 ? "GREASED" : total >= 75 ? "SMOOTH" : total >= 55 ? "FIRM" : total >= 35 ? "HARD" : "BOUNCED";
  return { total, word, sinkScore: Math.round(sinkScore), centerScore: Math.round(centerScore), speedScore: Math.round(speedScore) };
}

export function debriefLines(sortie, result) {
  const lines = [];
  lines.push(result.finished ? `Sortie ${sortie.id} complete — ${sortie.name}` : `Sortie ${sortie.id} cut short — ${sortie.name}`);
  lines.push(`Rings ${result.rings}/${sortie.rings} · Drops ${result.drops}/${sortie.drops} · Patients ${result.patients}`);
  lines.push(`Landing ${result.landing.word} ${result.landing.total}/100 · sink ${result.landing.sinkScore} · centre ${result.landing.centerScore} · speed ${result.landing.speedScore}`);
  lines.push(`Fuel remaining ${Math.round(result.fuel)}% · Damage ${Math.round(result.damage)}% · Time ${result.seconds}s`);
  if (result.diverted) lines.push("Decision: diverted to the lee strip — the clinic radio approves.");
  if (result.pushed) lines.push("Decision: pushed through — brave, and the logbook says so.");
  lines.push(`Pay ${result.pay} credits · Career rank ${result.rank}`);
  return lines;
}
