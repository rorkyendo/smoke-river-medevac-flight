// Smoke River — a peat-delta medevac flight game. Nine sorties, eighteen refits,
// eight lit gauges, stall/crosswind/damage/fuel decisions and a graded water landing.
import { SORTIES, REFITS, newCareer, rankOf, gradeLanding, debriefLines } from "./sorties-career.js";
import { newAircraft, stepFlight, applyImpact, applyLightning, totalDamage, makeRng, clamp } from "./flight-physics.js";
import { buildWorld, objectiveText, riverCenterAt } from "./world-delta.js";
import { drawSky, drawGround, drawFeatures, drawWeather } from "./render-sky-terrain.js";
import { drawChasePlane, drawCockpit } from "./render-aircraft-cockpit.js";
import { drawHud, drawHangar, drawDebrief, drawDivertPanel, drawTutorial } from "./hud-debrief.js";
import { Controls } from "./input-controls.js";
import { DeltaAudio } from "./audio-procedural.js";

const canvas = document.getElementById("sky");
const ctx = canvas.getContext("2d");
const audio = new DeltaAudio();
const params = new URLSearchParams(location.search);
const shotMode = params.get("shot");

const state = {
  screen: "hangar", selectedSortie: 0, career: loadCareer(),
  sortie: SORTIES[0], world: null, plane: null, view: "cockpit",
  phase: "fly", ringsDone: 0, dropsDone: 0, patients: 0, score: 0,
  fallingDrops: [], particles: [], time: 0, objective: "", message: "", messageUntil: 0,
  lightning: 0, tutorialStep: 0, diverted: false, pushed: false, debrief: [],
  rng: makeRng(1219), paused: false, landed: false, divertAsked: false, pickupDone: false,
};

function loadCareer() {
  try {
    const saved = JSON.parse(localStorage.getItem("smoke-river-career") || "null");
    if (saved && typeof saved.credits === "number") return { ...newCareer(), ...saved };
  } catch { /* fresh career below */ }
  return newCareer();
}

function saveCareer() {
  try { localStorage.setItem("smoke-river-career", JSON.stringify(state.career)); } catch { /* offline file play */ }
}

function ownedRefits() {
  return REFITS.filter((r) => state.career.ownedRefits.includes(r.id));
}

function startSortie(index) {
  state.selectedSortie = index;
  state.sortie = { ...SORTIES[index], windDir: 0.7 + index * 0.23 };
  state.world = buildWorld(state.sortie);
  state.plane = newAircraft(state.sortie, ownedRefits());
  state.screen = "fly";
  state.phase = "fly";
  state.view = "cockpit";
  state.ringsDone = 0;
  state.dropsDone = 0;
  state.patients = 0;
  state.score = 0;
  state.fallingDrops = [];
  state.diverted = false;
  state.pushed = false;
  state.divertAsked = false;
  state.pickupDone = false;
  state.landed = false;
  state.tutorialStep = state.career.sortiesFlown === 0 ? 0 : 99;
  state.rng = makeRng(4000 + index * 131);
  state.objective = objectiveText(state.sortie, state);
  document.body.classList.add("flying");
  say(`Sortie ${state.sortie.id}: ${state.sortie.name} — ${state.sortie.goal}`, 5);
  audio.ensure();
  audio.radioSquelch();
}

function say(message, seconds = 3.5) {
  state.message = message;
  state.messageUntil = state.time + seconds;
}

function finishSortie(finished, landing) {
  const pay = finished ? Math.round(state.sortie.pay * (state.diverted ? 0.5 : 1) + state.score / 10) : Math.round(state.score / 12);
  state.career.credits += pay;
  state.career.sortiesFlown += 1;
  if (finished) {
    state.career.sortiesDone += 1;
    state.career.unlocked = Math.min(9, Math.max(state.career.unlocked, state.sortie.id + 1));
  }
  state.career.ringsThreaded += state.ringsDone;
  state.career.dropsLanded += state.dropsDone;
  state.career.patientsCarried += state.patients;
  state.career.bestLanding = Math.max(state.career.bestLanding, landing.total);
  state.debrief = debriefLines(state.sortie, {
    finished, rings: state.ringsDone, drops: state.dropsDone, patients: state.patients,
    landing, fuel: state.plane.fuel, damage: totalDamage(state.plane),
    seconds: Math.round(state.plane.seconds), diverted: state.diverted, pushed: state.pushed,
    pay, rank: rankOf(state.career),
  });
  saveCareer();
  state.screen = "debrief";
}

function dropColdBox() {
  if (state.screen !== "fly" || state.phase === "divert-choice") return;
  if (state.dropsDone + state.fallingDrops.length >= state.sortie.drops) {
    say("No cold-boxes left in the pod");
    return;
  }
  state.fallingDrops.push({ dist: state.plane.dist + 0.25, x: state.plane.x, alt: state.plane.alt });
  audio.dropThunk();
  say("Cold-box away — watch the parachute drift");
}

function update(dt) {
  state.time += dt;
  if (state.screen !== "fly" || state.paused) return;
  const a = state.plane;
  const input = controls.read();
  if (state.phase !== "divert-choice") stepFlight(a, input, state.sortie, dt, state.rng);
  audio.update(a.throttle, a.speed, state.sortie.rain, a.buffet);
  if (a.buffet > 0.55 && Math.random() < dt * 0.8) audio.stallHorn();

  // Rings: thread them near their centre, miss them and the logbook knows.
  for (const ring of state.world.rings) {
    if (ring.done || ring.missed) continue;
    if (Math.abs(a.dist - ring.dist) < 0.09) {
      const off = Math.hypot(a.x - ring.x, (a.alt - ring.alt) / 620);
      if (off < 0.34) {
        ring.done = true;
        state.ringsDone += 1;
        state.score += 120;
        audio.ringChime();
        say(`Ring threaded ${state.ringsDone}/${state.sortie.rings} — +120`);
      } else if (a.dist > ring.dist) {
        ring.missed = true;
        say("Ring missed — the river keeps the score");
      }
    }
  }
  // Falling cold-boxes drift with the crosswind, then score against the raft.
  for (const drop of state.fallingDrops) {
    drop.alt -= dt * 210;
    drop.dist += dt * 0.55;
    drop.x += state.sortie.wind * 0.0016 * dt * 8;
    if (drop.alt <= 0) {
      drop.alt = 0;
      const raft = state.world.rafts.find((r) => !r.done && Math.abs(r.dist - drop.dist) < 0.85 && Math.abs(r.x - drop.x) < 0.42);
      if (raft) {
        raft.done = true;
        state.dropsDone += 1;
        state.score += 180;
        say(`Cold-box on the raft ${state.dropsDone}/${state.sortie.drops} — +180`);
        audio.ringChime();
      } else say("Cold-box in the mangroves — aim upwind of the raft");
    }
  }
  state.fallingDrops = state.fallingDrops.filter((d) => d.alt > 0);

  // The divert decision: squall sorties stop time and make the pilot choose.
  if ((state.sortie.job === "divert" || state.sortie.rain > 0.7) && !state.divertAsked && a.dist > 5.2) {
    state.divertAsked = true;
    state.phase = "divert-choice";
    state.lightning = 1;
    audio.thunder();
    audio.radioSquelch();
  }
  if (state.sortie.rain > 0.45 && state.rng() < dt * 0.14) {
    state.lightning = 1;
    audio.thunder();
    if (state.pushed && state.rng() < 0.3) {
      applyLightning(a);
      say("Lightning kissed the prop — engine damage, watch the gauges");
    }
  }
  state.lightning = Math.max(0, state.lightning - dt * 2.4);

  // Patient pickup: settle by the jetty, load, then the sortie continues heavy.
  if (state.sortie.job === "pickup" && !state.pickupDone && a.onWater && Math.abs(a.dist - state.world.jettyDist) < 0.8 && a.speed < 26) {
    state.pickupDone = true;
    state.patients += state.sortie.id === 8 ? 2 : 1;
    a.payloadKg += state.patients * 78;
    state.phase = "pickup";
    say(`Patient aboard (${state.patients}) — heavy now, full throttle off the step`, 5);
    audio.radioSquelch();
  }

  const objectivesDone = state.ringsDone + state.world.rings.filter((r) => r.missed).length >= state.sortie.rings
    && state.dropsDone >= state.sortie.drops
    && (state.sortie.job !== "pickup" || state.pickupDone);
  if (objectivesDone && state.phase === "fly") state.phase = "land";

  // Landing: graded on sink, centreline and speed the moment the floats bite.
  const stripDist = state.diverted ? state.world.leeStripDist : state.world.stripDist;
  if (a.onWater && a.speed < 58 && !state.landed && a.dist > stripDist - 2.4) {
    state.landed = true;
    const centerOff = Math.abs(a.x - riverCenterAt(stripDist));
    const landing = gradeLanding(Math.min(0, a.vspeed - 160), centerOff, Math.max(44, a.speed + 8));
    applyImpact(a, a.vspeed - 160, a.x - riverCenterAt(stripDist),
      state.career.ownedRefits.some((id) => REFITS[id].name === "Reinforced floats"));
    audio.splash();
    const finished = objectivesDone || state.diverted;
    setTimeout(() => finishSortie(finished, landing), 900);
    say(`Touchdown ${landing.word} ${landing.total}/100 — spray over the floats`, 4);
  }
  if (totalDamage(a) >= 92) {
    finishSortie(false, gradeLanding(-900, 0.8, 90));
    say("Airframe written off — the delta keeps her");
  }
  if (a.fuel <= 0 && a.alt <= 2 && a.dist < stripDist - 2.4) {
    finishSortie(false, gradeLanding(-420, 0.5, 40));
    say("Fuel exhausted short of the strip");
  }
  state.objective = objectiveText(state.sortie, state);
  if (state.tutorialStep < 5 && a.seconds > (state.tutorialStep + 1) * 6) state.tutorialStep += 1;
}

function render() {
  if (!state.plane) {
    state.sortie = { ...SORTIES[0], windDir: 0.7 };
    state.world = buildWorld(state.sortie);
    state.plane = newAircraft(state.sortie, []);
    state.plane.dist = 1.4;
    state.objective = state.sortie.goal;
  }
  drawSky(ctx, state);
  drawGround(ctx, state);
  drawFeatures(ctx, state);
  if (state.screen === "fly" || state.screen === "debrief") {
    if (state.view === "chase") drawChasePlane(ctx, state);
    else drawCockpit(ctx, state);
    drawWeather(ctx, state);
    drawHud(ctx, state);
    drawTutorial(ctx, state);
    if (state.phase === "divert-choice") drawDivertPanel(ctx, state);
    if (state.paused) {
      ctx.fillStyle = "rgba(10,18,14,.6)";
      ctx.fillRect(0, 0, 1280, 720);
      ctx.fillStyle = "#f4ead2";
      ctx.font = "800 44px Trebuchet MS, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("PAUSED — P to fly on", 640, 370);
    }
  }
  if (state.screen === "hangar") {
    drawChasePlane(ctx, state);
    drawHangar(ctx, state);
  }
  if (state.screen === "debrief") drawDebrief(ctx, state);
}

const controls = new Controls(canvas, {
  onKey(key) {
    audio.ensure();
    if (state.screen === "hangar") {
      if (key === "arrowdown") state.selectedSortie = Math.min(8, state.selectedSortie + 1);
      if (key === "arrowup") state.selectedSortie = Math.max(0, state.selectedSortie - 1);
      if (key === "enter") {
        if (SORTIES[state.selectedSortie].id > state.career.unlocked) {
          state.selectedSortie = state.career.unlocked - 1;
        }
        startSortie(state.selectedSortie);
      }
      return;
    }
    if (state.screen === "debrief") {
      if (key === "enter") { state.screen = "hangar"; state.plane = null; document.body.classList.remove("flying"); }
      if (key === "r") startSortie(state.selectedSortie);
      return;
    }
    if (key === "c") state.view = state.view === "cockpit" ? "chase" : "cockpit";
    if (key === " ") dropColdBox();
    if (key === "p") state.paused = !state.paused;
    if (key === "r") startSortie(state.selectedSortie);
    if (key === "m") audio.muted = !audio.muted;
    if (state.phase === "divert-choice" && key === "1") {
      state.pushed = true;
      state.phase = "fly";
      state.score += 60;
      say("Pushing through the squall — full pay if she holds together", 5);
      audio.radioSquelch();
    }
    if (state.phase === "divert-choice" && key === "2") {
      state.diverted = true;
      state.phase = "land";
      say("Diverting to the lee strip — half pay, whole aeroplane", 5);
      audio.radioSquelch();
    }
  },
  onWheel(dir) {
    if (state.plane) state.plane.throttle = clamp(state.plane.throttle + dir * 0.06, 0, 1);
  },
});

canvas.addEventListener("click", (e) => {
  audio.ensure();
  if (state.screen !== "hangar") return;
  const r = canvas.getBoundingClientRect();
  const x = ((e.clientX - r.left) / r.width) * 1280;
  const y = ((e.clientY - r.top) / r.height) * 720;
  SORTIES.forEach((sortie, i) => {
    if (x > 48 && x < 608 && y > 158 + i * 54 && y < 204 + i * 54) {
      if (state.selectedSortie === i && sortie.id <= state.career.unlocked) startSortie(i);
      else state.selectedSortie = i;
    }
  });
  REFITS.forEach((refit, i) => {
    const rx = 640 + (i % 3) * 200, ry = 360 + Math.floor(i / 3) * 52;
    if (x > rx && x < rx + 190 && y > ry && y < ry + 44
      && !state.career.ownedRefits.includes(refit.id) && state.career.credits >= refit.cost) {
      state.career.credits -= refit.cost;
      state.career.ownedRefits.push(refit.id);
      saveCareer();
      audio.ringChime();
    }
  });
});

// Deterministic screenshot scenes: real renders of this code at fixed states.
function setupShot(name) {
  document.body.classList.add("flying");
  if (name === "cockpit") {
    startSortie(0);
    state.view = "cockpit";
    Object.assign(state.plane, { dist: 2.9, x: -0.08, alt: 560, speed: 88, heading: 352, throttle: 0.72, fuel: 71, pitch: 0.06, roll: 0.14 });
    state.ringsDone = 2; state.score = 240;
    state.world.rings[0].done = true; state.world.rings[0].dist = 1.1;
    state.world.rings[1].done = true; state.world.rings[1].dist = 1.9;
    state.world.rings[2].dist = 4.7; state.world.rings[2].x = 0.02; state.world.rings[2].alt = 560;
    state.world.rings[3].dist = 8.6;
    state.world.rings[4].dist = 11.4;
    state.objective = objectiveText(state.sortie, state);
    say("Dawn rounds over the peat delta — ring ahead, clinic strip beyond", 99);
  } else if (name === "chase") {
    startSortie(1);
    state.view = "chase";
    Object.assign(state.plane, { dist: 2.6, x: 0.1, alt: 340, speed: 79, heading: 358, throttle: 0.66, fuel: 82, pitch: 0.03, roll: -0.42 });
    state.dropsDone = 1; state.ringsDone = 1; state.score = 300;
    state.world.rings[0].done = true;
    state.world.rings[1].dist = 5.6; state.world.rings[1].x = -0.05; state.world.rings[1].alt = 430;
    state.fallingDrops = [{ dist: 3.6, x: 0.42, alt: 210 }];
    state.world.rafts[0].done = true;
    state.world.rafts[1].dist = 4.4; state.world.rafts[1].x = 0.55;
    state.objective = objectiveText(state.sortie, state);
    say("Cold-box away over the stilt village raft", 99);
  } else if (name === "divert") {
    startSortie(5);
    state.view = "cockpit";
    Object.assign(state.plane, { dist: 5.4, x: 0.05, alt: 640, speed: 92, heading: 341, throttle: 0.8, fuel: 38, pitch: 0.02, roll: 0.2 });
    state.ringsDone = 2; state.score = 240;
    state.phase = "divert-choice";
    state.lightning = 0.85;
    state.objective = objectiveText(state.sortie, state);
  } else if (name === "hangar") {
    state.screen = "hangar";
    state.selectedSortie = 5;
    state.career = { ...newCareer(), credits: 640, sortiesDone: 5, unlocked: 9, bestLanding: 94, patientsCarried: 7, ownedRefits: [0, 3, 4, 7, 10, 13] };
    state.sortie = { ...SORTIES[0], windDir: 0.7 };
    state.world = buildWorld(state.sortie);
    state.plane = newAircraft(state.sortie, []);
    state.plane.dist = 1.2;
  }
  state.time = 12.5;
  state.tutorialStep = 99;
  render();
}

if (shotMode) {
  setupShot(shotMode);
} else {
  let last = performance.now();
  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(dt);
    render();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

// Headless interaction test hook: lets the maker verify flight without a human.
window.__smokeRiver = { state, startSortie, update, render, dropColdBox };
