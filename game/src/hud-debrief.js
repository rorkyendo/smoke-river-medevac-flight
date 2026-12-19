// HUD, hangar board, divert decision, tutorial strip and the debrief logbook.
// Big type on purpose: the whole game must read at a glance, shrunk.
import { SORTIES, REFITS, rankOf, ACHIEVEMENTS } from "./sorties-career.js";
import { totalDamage, bingoFuel, clamp } from "./flight-physics.js";
import { riverCenterAt } from "./world-delta.js";
import { W, H } from "./render-sky-terrain.js";
import { rounded } from "./render-aircraft-cockpit.js";
import { CONTROL_HELP } from "./input-controls.js";

const INK = "#f4ead2";
const AMBER = "#ffb340";

export function drawHud(ctx, state) {
  const a = state.plane;
  // Top instrument strip: altitude, speed, heading always readable.
  ctx.fillStyle = "rgba(13,23,19,.82)";
  rounded(ctx, 330, 14, 620, 58, 12); ctx.fill();
  ctx.strokeStyle = "rgba(255,179,64,.5)";
  ctx.lineWidth = 1.5; ctx.stroke();
  const cells = [
    ["ALT", `${Math.round(a.alt)} ft`],
    ["SPD", `${Math.round(a.speed)} kt`],
    ["HDG", `${String(Math.round(a.heading)).padStart(3, "0")}°`],
    ["FUEL", `${Math.round(a.fuel)}%`],
    ["WIND", `${state.sortie.wind} kt`],
  ];
  cells.forEach(([label, value], i) => {
    const x = 392 + i * 124;
    ctx.textAlign = "center";
    ctx.fillStyle = "#a9bfa9";
    ctx.font = "700 12px Trebuchet MS, sans-serif";
    ctx.fillText(label, x, 34);
    ctx.fillStyle = label === "FUEL" && a.fuel < bingoFuel(state.sortie) ? "#ff7a5c" : INK;
    ctx.font = "800 25px Trebuchet MS, sans-serif";
    ctx.fillText(value, x, 62);
  });
  // Sortie banner and live objective.
  ctx.fillStyle = "rgba(13,23,19,.78)";
  rounded(ctx, 22, 14, 292, 92, 12); ctx.fill();
  ctx.textAlign = "left";
  ctx.fillStyle = AMBER;
  ctx.font = "800 15px Trebuchet MS, sans-serif";
  ctx.fillText(`SORTIE ${state.sortie.id}/9 · ${state.sortie.name.toUpperCase()}`, 38, 42);
  ctx.fillStyle = INK;
  ctx.font = "600 15px Trebuchet MS, sans-serif";
  wrapText(ctx, state.objective, 38, 66, 262, 19, 2);
  // Score block: rings, drops, patients, damage by part.
  ctx.fillStyle = "rgba(13,23,19,.78)";
  rounded(ctx, W - 252, 14, 230, 92, 12); ctx.fill();
  ctx.fillStyle = INK;
  ctx.font = "700 16px Trebuchet MS, sans-serif";
  ctx.fillText(`Rings ${state.ringsDone}/${state.sortie.rings}   Drops ${state.dropsDone}/${state.sortie.drops}`, W - 234, 42);
  ctx.fillText(`Patients ${state.patients}   Score ${state.score}`, W - 234, 66);
  ctx.fillStyle = totalDamage(a) > 34 ? "#ff7a5c" : "#a9bfa9";
  ctx.fillText(`Damage ${Math.round(totalDamage(a))}% · ${worstPart(a)}`, W - 234, 90);
  drawMinimap(ctx, state);
  if (state.message && state.time < state.messageUntil) {
    ctx.fillStyle = "rgba(13,23,19,.86)";
    const w = Math.min(760, 40 + state.message.length * 11);
    rounded(ctx, (W - w) / 2, 92, w, 46, 12); ctx.fill();
    ctx.strokeStyle = AMBER; ctx.stroke();
    ctx.fillStyle = INK;
    ctx.font = "800 21px Trebuchet MS, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(state.message, W / 2, 122);
  }
  if (a.buffet > 0.35) {
    ctx.fillStyle = `rgba(201,58,46,${0.75 + Math.sin(state.time * 9) * 0.25})`;
    rounded(ctx, W / 2 - 150, 150, 300, 42, 10); ctx.fill();
    ctx.fillStyle = "#fff4d6";
    ctx.font = "800 24px Trebuchet MS, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("STALL — NOSE DOWN", W / 2, 179);
  }
  // Bottom-left control reminder (chase view; the cockpit panel carries its own).
  if (state.view === "cockpit") return;
  ctx.fillStyle = "rgba(13,23,19,.62)";
  rounded(ctx, 22, H - 44, 560, 32, 9); ctx.fill();
  ctx.fillStyle = "rgba(244,234,210,.92)";
  ctx.font = "600 15px Trebuchet MS, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("Mouse/arrows steer · W/S throttle · C view · Space drop · P pause", 38, H - 23);
}

function worstPart(a) {
  let worst = "sound", value = 0;
  for (const [part, dmg] of Object.entries(a.damage)) {
    if (dmg > value) { value = dmg; worst = part; }
  }
  return value < 4 ? "airframe sound" : `${worst} ${Math.round(value)}%`;
}

function drawMinimap(ctx, state) {
  const x = W - 168, y = 122, w = 146, h = 196;
  ctx.fillStyle = "rgba(13,23,19,.8)";
  rounded(ctx, x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = "rgba(255,179,64,.45)";
  ctx.stroke();
  ctx.fillStyle = "#a9bfa9";
  ctx.font = "700 11px Trebuchet MS, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("RIVER CHART", x + 12, y + 18);
  // River ribbon, clinic, lee strip, rings, rafts and the plane.
  ctx.strokeStyle = "#c99a55";
  ctx.lineWidth = 7;
  ctx.beginPath();
  for (let i = 0; i <= 24; i++) {
    const d = state.plane.dist - 1 + i * 0.75;
    const px = x + w / 2 + riverCenterAt(d) * 34;
    const py = y + h - 14 - i * ((h - 40) / 24);
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.stroke();
  const mark = (dist, lateral, color, label) => {
    const rel = dist - state.plane.dist;
    if (rel < -1 || rel > 17) return;
    const px = x + w / 2 + lateral * 34;
    const py = y + h - 14 - ((rel + 1) / 18) * (h - 40);
    ctx.beginPath(); ctx.arc(px, py, 5, 0, Math.PI * 2);
    ctx.fillStyle = color; ctx.fill();
    if (label) {
      ctx.fillStyle = INK;
      ctx.font = "700 10px Trebuchet MS, sans-serif";
      ctx.fillText(label, px + 8, py + 3);
    }
  };
  for (const r of state.world.rings) if (!r.done) mark(r.dist, r.x, "#ff8c2e", "");
  for (const r of state.world.rafts) if (!r.done) mark(r.dist, r.x, "#ffd98a", "");
  mark(state.world.stripDist, riverCenterAt(state.world.stripDist), "#3aff7a", "CLINIC");
  mark(state.world.leeStripDist, riverCenterAt(state.world.leeStripDist), "#9fd4e8", "LEE");
  // Plane arrow.
  const px = x + w / 2 + state.plane.x * 34;
  const py = y + h - 14 - (1 / 18) * (h - 40);
  ctx.fillStyle = "#fff4d6";
  ctx.beginPath();
  ctx.moveTo(px, py - 9); ctx.lineTo(px - 6, py + 7); ctx.lineTo(px + 6, py + 7);
  ctx.closePath(); ctx.fill();
}

export function drawDivertPanel(ctx, state) {
  ctx.fillStyle = "rgba(10,16,13,.72)";
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "rgba(19,32,26,.96)";
  rounded(ctx, 290, 168, 700, 330, 18); ctx.fill();
  ctx.strokeStyle = AMBER; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.textAlign = "center";
  ctx.fillStyle = "#ff7a5c";
  ctx.font = "800 34px Trebuchet MS, sans-serif";
  ctx.fillText("SQUALL LINE AHEAD", W / 2, 226);
  ctx.fillStyle = INK;
  ctx.font = "600 20px Trebuchet MS, sans-serif";
  ctx.textAlign = "left";
  wrapText(ctx, `Clinic radio: "Muara-1, cell crossing the river, gusts ${state.sortie.wind + 14} kt, ` +
    `visibility 300 m. Lee strip is clear. Your call, Captain."`, 350, 264, 580, 27, 3);
  ctx.textAlign = "center";
  const options = [
    ["1 — PUSH", "Thread the squall to the clinic.\nFull pay, real damage risk.", "#c93a2e"],
    ["2 — DIVERT", "Land at the lee strip, wait it out.\nHalf pay, patient safe, plane whole.", "#1f6e6a"],
  ];
  options.forEach(([title, body, color], i) => {
    const x = 340 + i * 330;
    ctx.fillStyle = color;
    rounded(ctx, x, 356, 300, 108, 14); ctx.fill();
    ctx.fillStyle = "#fff4d6";
    ctx.font = "800 27px Trebuchet MS, sans-serif";
    ctx.fillText(title, x + 150, 396);
    ctx.font = "600 16px Trebuchet MS, sans-serif";
    body.split("\n").forEach((line, j) => ctx.fillText(line, x + 150, 424 + j * 21));
  });
  ctx.fillStyle = "#a9bfa9";
  ctx.font = "600 16px Trebuchet MS, sans-serif";
  ctx.fillText(`Fuel ${Math.round(state.plane.fuel)}% · bingo ${Math.round(bingoFuel(state.sortie))}% · damage ${Math.round(totalDamage(state.plane))}%`, W / 2, 492);
}

export function drawHangar(ctx, state) {
  // Dawn apron backdrop is drawn by the world; the board sits over it.
  ctx.fillStyle = "rgba(10,18,14,.68)";
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = "left";
  ctx.fillStyle = AMBER;
  ctx.font = "800 54px Trebuchet MS, sans-serif";
  ctx.fillText("SMOKE RIVER", 48, 74);
  ctx.fillStyle = INK;
  ctx.font = "700 21px Trebuchet MS, sans-serif";
  ctx.fillText("Peat-delta medevac · 9 sorties · 18 refits · 8 lit gauges · 6 weather events", 50, 106);
  ctx.font = "600 17px Trebuchet MS, sans-serif";
  ctx.fillStyle = "#a9bfa9";
  ctx.fillText(`${rankOf(state.career)} · ${state.career.credits} credits · best landing ${state.career.bestLanding}/100 · ` +
    `${state.career.patientsCarried} patients carried`, 50, 134);
  // Sortie board, left: nine rows, the selected one lit.
  SORTIES.forEach((sortie, i) => {
    const y = 158 + i * 54;
    const selected = i === state.selectedSortie;
    const locked = sortie.id > state.career.unlocked;
    ctx.fillStyle = selected ? "rgba(255,140,46,.92)" : "rgba(19,32,26,.88)";
    rounded(ctx, 48, y, 560, 46, 10); ctx.fill();
    ctx.fillStyle = selected ? "#241708" : locked ? "#6d7f6d" : INK;
    ctx.font = "800 19px Trebuchet MS, sans-serif";
    ctx.fillText(`${sortie.id}. ${sortie.name}`, 68, y + 29);
    ctx.font = "600 15px Trebuchet MS, sans-serif";
    ctx.textAlign = "right";
    ctx.fillText(locked ? "LOCKED" : `${sortie.rings} rings · ${sortie.drops} drops · ${sortie.pay} cr`, 588, y + 29);
    ctx.textAlign = "left";
  });
  // Selected sortie brief + refit grid, right.
  const sortie = SORTIES[state.selectedSortie];
  ctx.fillStyle = "rgba(19,32,26,.92)";
  rounded(ctx, 640, 158, 592, 150, 14); ctx.fill();
  ctx.strokeStyle = "rgba(255,179,64,.55)"; ctx.stroke();
  ctx.fillStyle = AMBER;
  ctx.font = "800 23px Trebuchet MS, sans-serif";
  ctx.fillText(sortie.name.toUpperCase(), 666, 194);
  ctx.fillStyle = INK;
  ctx.font = "600 18px Trebuchet MS, sans-serif";
  wrapText(ctx, sortie.brief, 666, 224, 540, 24, 2);
  ctx.fillStyle = "#a9bfa9";
  ctx.font = "600 16px Trebuchet MS, sans-serif";
  ctx.fillText(`Goal: ${sortie.goal}`, 666, 282);
  ctx.fillStyle = AMBER;
  ctx.font = "800 19px Trebuchet MS, sans-serif";
  ctx.fillText("HANGAR REFITS — click to buy, owned ones fly with you", 640, 344);
  REFITS.forEach((refit, i) => {
    const col = i % 3, row = Math.floor(i / 3);
    const x = 640 + col * 200, y = 360 + row * 52;
    const owned = state.career.ownedRefits.includes(refit.id);
    ctx.fillStyle = owned ? "rgba(31,110,106,.92)" : "rgba(19,32,26,.88)";
    rounded(ctx, x, y, 190, 44, 9); ctx.fill();
    ctx.fillStyle = owned ? "#eafff8" : INK;
    ctx.font = "700 13.5px Trebuchet MS, sans-serif";
    wrapText(ctx, refit.name, x + 10, y + 18, 172, 15, 1);
    ctx.fillStyle = owned ? "#bfe8dd" : "#a9bfa9";
    ctx.font = "600 12px Trebuchet MS, sans-serif";
    ctx.fillText(owned ? "FITTED" : `${refit.cost} cr · ${refit.effect}`, x + 10, y + 36);
  });
  ctx.fillStyle = "rgba(13,23,19,.9)";
  rounded(ctx, 48, H - 58, 1184, 42, 11); ctx.fill();
  ctx.fillStyle = INK;
  ctx.font = "700 18px Trebuchet MS, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("↑↓ choose sortie · ENTER fly · 30-second tutorial: mouse steers, W/S throttle, C view, Space drop, land at 52 kt", W / 2, H - 31);
  ctx.textAlign = "left";
}

export function drawDebrief(ctx, state) {
  ctx.fillStyle = "rgba(10,18,14,.72)";
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "rgba(19,32,26,.96)";
  rounded(ctx, 300, 120, 680, 440, 18); ctx.fill();
  ctx.strokeStyle = AMBER; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.textAlign = "center";
  ctx.fillStyle = AMBER;
  ctx.font = "800 38px Trebuchet MS, sans-serif";
  ctx.fillText("FLIGHT RECORDER DEBRIEF", W / 2, 182);
  ctx.fillStyle = INK;
  ctx.font = "600 21px Trebuchet MS, sans-serif";
  state.debrief.forEach((line, i) => ctx.fillText(line, W / 2, 238 + i * 38));
  // Damage by part, the mechanic's report.
  ctx.font = "700 16px Trebuchet MS, sans-serif";
  Object.entries(state.plane.damage).forEach(([part, dmg], i) => {
    const x = 360 + (i % 3) * 200, y = 470 + Math.floor(i / 3) * 34;
    ctx.fillStyle = "#a9bfa9";
    ctx.fillText(part, x, y);
    ctx.fillStyle = dmg > 30 ? "#ff7a5c" : "#3aff7a";
    ctx.fillText(`${Math.round(dmg)}%`, x + 86, y);
  });
  ctx.fillStyle = "#a9bfa9";
  ctx.font = "600 17px Trebuchet MS, sans-serif";
  ctx.fillText("ENTER hangar · R refly this sortie · achievements: " + ACHIEVEMENTS.slice(0, 3).join(" · "), W / 2, 540);
}

export function drawTutorial(ctx, state) {
  if (state.tutorialStep >= CONTROL_HELP.length) return;
  ctx.fillStyle = "rgba(13,23,19,.88)";
  rounded(ctx, W / 2 - 380, H - 118, 760, 56, 13); ctx.fill();
  ctx.strokeStyle = AMBER; ctx.stroke();
  ctx.fillStyle = INK;
  ctx.font = "800 21px Trebuchet MS, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(`TUTORIAL ${state.tutorialStep + 1}/${CONTROL_HELP.length} — ${CONTROL_HELP[state.tutorialStep]}`, W / 2, H - 82);
}

export function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines) {
  const words = String(text).split(" ");
  let line = "", lines = 0;
  for (const word of words) {
    const trial = line ? line + " " + word : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, x, y + lines * lineHeight);
      lines++;
      if (lines >= maxLines) return;
      line = word;
    } else line = trial;
  }
  if (line && lines < maxLines) ctx.fillText(line, x, y + lines * lineHeight);
}
