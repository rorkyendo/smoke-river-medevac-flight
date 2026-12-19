// The aircraft and its cockpit: a high-wing floatplane with a red-cross tail,
// spray off the step, and a panel of eight lit gauges you can actually fly by.
import { clamp } from "./flight-physics.js";
import { W, H } from "./render-sky-terrain.js";

// Ground shadow: a real altitude cue, not decoration. It shrinks, softens and
// drifts away from the sun as the floats climb, and sharpens again on final —
// so a chase-view pilot can judge height over the river at a glance.
function drawPlaneShadow(ctx, state, cx, cy) {
  const a = state.plane;
  const scale = clamp(1.28 - a.alt / 1500, 0.52, 1.28);
  const alpha = clamp(0.5 - a.alt / 2000, 0.08, 0.5);
  const sx = cx - 40 - a.alt * 0.04;
  const sy = Math.min(H - 54, cy + 168 + a.alt * 0.06);
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(a.roll * 0.22);
  ctx.scale(scale, scale * 0.3);
  ctx.fillStyle = `rgba(18,26,18,${alpha.toFixed(3)})`;
  // Wing bar with tapered tips, fuselage spine and tailplane, all soft-edged
  // by drawing the silhouette twice at falling alpha.
  for (const [grow, fade] of [[16, 0.45], [0, 1]]) {
    ctx.globalAlpha = fade;
    ctx.beginPath();
    ctx.moveTo(-330 - grow, -16);
    ctx.lineTo(330 + grow, -16);
    ctx.lineTo(292, 22 + grow * 0.4);
    ctx.lineTo(-292, 22 + grow * 0.4);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(0, 26, 34 + grow * 0.5, 118, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(0, 128, 118 + grow * 0.6, 20, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// A V of delta egrets commuting along the river, white bodies and black
// wingtips, each bird flapping on its own phase. Fully deterministic from
// time and distance travelled, so screenshot renders stay byte-stable.
function drawEgretFlock(ctx, state) {
  if (state.sortie.light === "night" || state.sortie.rain > 0.55) return;
  const cycle = ((state.time * 24 + state.plane.dist * 46) % 1640) - 180;
  const leadY = 168 + Math.sin(state.time * 0.7) * 16;
  ctx.save();
  ctx.lineCap = "round";
  for (let i = 0; i < 15; i++) {
    const rank = Math.ceil(i / 2);
    const side = i === 0 ? 0 : i % 2 ? -1 : 1;
    const bx = cycle - rank * 34;
    const by = leadY + rank * 15 + side * rank * 4 + Math.sin(state.time * 2.2 + i * 1.7) * 3;
    if (bx < -60 || bx > W + 60) continue;
    const flap = Math.sin(state.time * 9 + i * 1.31) * 9;
    const span = 17 - rank * 0.55;
    // Far wing, near wing, then the body over both roots.
    ctx.strokeStyle = "rgba(38,44,40,.88)";
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.quadraticCurveTo(bx - span * 0.6, by - 5 - flap, bx - span, by + 2 - flap * 1.5);
    ctx.moveTo(bx, by);
    ctx.quadraticCurveTo(bx + span * 0.6, by - 5 - flap, bx + span, by + 2 - flap * 1.5);
    ctx.stroke();
    ctx.fillStyle = "rgba(252,248,238,.96)";
    ctx.beginPath();
    ctx.ellipse(bx, by, 10, 3.6, -0.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(252,248,238,.96)";
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(bx + 8, by - 1);
    ctx.lineTo(bx + 17, by - 4);
    ctx.stroke();
    ctx.strokeStyle = "#e8722a";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(bx + 17, by - 4);
    ctx.lineTo(bx + 23, by - 3);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawChasePlane(ctx, state) {
  const a = state.plane;
  const shake = a.buffet * Math.sin(state.time * 47) * 5;
  const cx = W / 2 + a.roll * 90;
  const cy = H * 0.62 - a.pitch * 120 + shake;
  const s = 1.12;
  drawPlaneShadow(ctx, state, cx, cy);
  drawEgretFlock(ctx, state);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(a.roll * 0.5);
  ctx.scale(s, s);
  // Wing shadow side first, then the lit top surface.
  wing(ctx, -1, state);
  wing(ctx, 1, state);
  // Tailplane and fin with the clinic cross.
  ctx.fillStyle = "#d8cfb8";
  ctx.beginPath();
  ctx.moveTo(-118, 58); ctx.lineTo(118, 58); ctx.lineTo(88, 82); ctx.lineTo(-88, 82);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#c93a2e";
  ctx.beginPath();
  ctx.moveTo(-14, 66); ctx.lineTo(0, -34); ctx.lineTo(30, 66);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#fff4d6";
  ctx.fillRect(2, 6, 9, 30);
  ctx.fillRect(-8, 16, 29, 9);
  // Fuselage: cream top, teal cheatline, riveted tail cone.
  const body = ctx.createLinearGradient(0, -70, 0, 95);
  body.addColorStop(0, "#f6ecd4");
  body.addColorStop(0.55, "#e3d3ae");
  body.addColorStop(1, "#b39b6d");
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, -118);
  ctx.bezierCurveTo(52, -96, 58, -30, 46, 34);
  ctx.bezierCurveTo(38, 78, 20, 96, 0, 98);
  ctx.bezierCurveTo(-20, 96, -38, 78, -46, 34);
  ctx.bezierCurveTo(-58, -30, -52, -96, 0, -118);
  ctx.fill();
  ctx.fillStyle = "#1f6e6a";
  ctx.beginPath();
  ctx.moveTo(-50, -6); ctx.lineTo(50, -6); ctx.lineTo(46, 22); ctx.lineTo(-46, 22);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#ff8c2e";
  ctx.fillRect(-50, 22, 100, 7);
  // Cabin windows and door outline.
  ctx.fillStyle = "#20343e";
  rounded(ctx, -34, -78, 30, 34, 9); ctx.fill();
  rounded(ctx, 5, -78, 30, 34, 9); ctx.fill();
  ctx.fillStyle = "rgba(190,225,235,.75)";
  rounded(ctx, -30, -74, 12, 12, 5); ctx.fill();
  rounded(ctx, 9, -74, 12, 12, 5); ctx.fill();
  ctx.strokeStyle = "rgba(90,70,40,.55)";
  ctx.lineWidth = 2;
  rounded(ctx, -40, -38, 80, 66, 8); ctx.stroke();
  ctx.fillStyle = "#8a2f26";
  ctx.font = "800 17px Trebuchet MS, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("MUARA-1", 0, 52);
  // Floats on struts, with step and spray rails.
  for (const side of [-1, 1]) {
    ctx.strokeStyle = "#5d4c30";
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(side * 30, 62); ctx.lineTo(side * 86, 128);
    ctx.moveTo(side * 18, 88); ctx.lineTo(side * 86, 128);
    ctx.stroke();
    const floatGrad = ctx.createLinearGradient(0, 118, 0, 158);
    floatGrad.addColorStop(0, "#e8ddc4");
    floatGrad.addColorStop(1, "#8f7a52");
    ctx.fillStyle = floatGrad;
    ctx.beginPath();
    ctx.moveTo(side * 118, 132);
    ctx.quadraticCurveTo(side * 122, 152, side * 96, 156);
    ctx.lineTo(side * 44, 156);
    ctx.quadraticCurveTo(side * 30, 150, side * 38, 136);
    ctx.quadraticCurveTo(side * 78, 122, side * 118, 132);
    ctx.fill();
    ctx.fillStyle = "#c93a2e";
    ctx.fillRect(side > 0 ? 58 : -108, 140, 50, 6);
  }
  // Propeller blur disc and spinner, ahead of the nose.
  ctx.save();
  ctx.translate(0, -126);
  ctx.fillStyle = "rgba(240,235,220,.16)";
  ctx.beginPath(); ctx.ellipse(0, 0, 104, 17, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "rgba(60,48,30,.5)";
  ctx.lineWidth = 5;
  const blade = state.time * 34;
  for (const off of [0, Math.PI]) {
    ctx.beginPath();
    ctx.moveTo(Math.cos(blade + off) * 96, Math.sin(blade + off) * 13);
    ctx.lineTo(-Math.cos(blade + off) * 96, -Math.sin(blade + off) * 13);
    ctx.stroke();
  }
  ctx.fillStyle = "#c93a2e";
  ctx.beginPath(); ctx.ellipse(0, 0, 15, 11, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.restore();
  if (a.onWater || a.alt < 46) drawSpray(ctx, state, cx, cy + 168);
  // Wingtip vortices in humid delta air when pulling.
  if (Math.abs(a.roll) > 0.45 || a.buffet > 0.3) {
    ctx.strokeStyle = "rgba(255,255,255,.4)";
    ctx.lineWidth = 3;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + side * 330, cy - 66);
      ctx.quadraticCurveTo(cx + side * 390, cy + 30, cx + side * 350, cy + 130);
      ctx.stroke();
    }
  }
}

function wing(ctx, side, state) {
  const grad = ctx.createLinearGradient(0, -120, 0, -40);
  grad.addColorStop(0, "#f2e6c8");
  grad.addColorStop(1, "#c9b183");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(side * 26, -104);
  ctx.lineTo(side * 338, -78);
  ctx.quadraticCurveTo(side * 356, -70, side * 348, -54);
  ctx.lineTo(side * 40, -52);
  ctx.closePath();
  ctx.fill();
  // Orange tip, aileron hinge line, strut to the float.
  ctx.fillStyle = "#ff8c2e";
  ctx.beginPath();
  ctx.moveTo(side * 292, -84); ctx.lineTo(side * 338, -78);
  ctx.quadraticCurveTo(side * 356, -70, side * 348, -54);
  ctx.lineTo(side * 296, -58);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(90,70,40,.5)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(side * 70, -66); ctx.lineTo(side * 300, -62);
  ctx.stroke();
  ctx.strokeStyle = "#5d4c30";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(side * 150, -58); ctx.lineTo(side * 84, 126);
  ctx.stroke();
  // Navigation light, blinking strobe.
  const blink = (state.time * 1.4) % 1 < 0.12;
  ctx.beginPath();
  ctx.arc(side * 344, -64, blink ? 8 : 5, 0, Math.PI * 2);
  ctx.fillStyle = side < 0 ? "#ff4a3a" : "#3aff7a";
  ctx.fill();
}

function drawSpray(ctx, state, cx, cy) {
  ctx.save();
  for (let i = 0; i < 46; i++) {
    const t = ((state.time * 1.7 + i * 0.37) % 1);
    const side = i % 2 ? 1 : -1;
    const x = cx + side * (70 + t * 190);
    const y = cy - Math.sin(t * Math.PI) * 54 + t * 26;
    ctx.beginPath();
    ctx.arc(x, y, 3 + t * 9, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(240,248,250,${0.55 - t * 0.45})`;
    ctx.fill();
  }
  ctx.restore();
}

export function drawCockpit(ctx, state) {
  const a = state.plane;
  const shake = a.buffet * Math.sin(state.time * 43) * 4;
  ctx.save();
  ctx.translate(0, shake);
  // Windscreen pillars and glareshield.
  ctx.fillStyle = "#141d18";
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(150, 0); ctx.lineTo(252, H); ctx.lineTo(0, H);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(W, 0); ctx.lineTo(W - 150, 0); ctx.lineTo(W - 252, H); ctx.lineTo(W, H);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "rgba(20,29,24,.92)";
  ctx.fillRect(0, 0, W, 34);
  // Nose and cowling ahead, prop arc at the top of the view.
  const nose = ctx.createLinearGradient(0, 380, 0, 560);
  nose.addColorStop(0, "#e8ddc4");
  nose.addColorStop(1, "#a68d5c");
  ctx.fillStyle = nose;
  ctx.beginPath();
  ctx.moveTo(520, 548);
  ctx.quadraticCurveTo(640, 392, 760, 548);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#1f6e6a";
  ctx.beginPath();
  ctx.moveTo(566, 548); ctx.quadraticCurveTo(640, 452, 714, 548);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(50,40,24,.35)";
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.arc(640, 470, 205, Math.PI * 1.12, Math.PI * 1.88);
  ctx.stroke();
  // Panel: dark wrinkle-finish metal, amber backlighting, eight gauges.
  const panelY = 548;
  const panel = ctx.createLinearGradient(0, panelY, 0, H);
  panel.addColorStop(0, "#24352c");
  panel.addColorStop(1, "#101a15");
  ctx.fillStyle = panel;
  ctx.fillRect(120, panelY, W - 240, H - panelY);
  ctx.strokeStyle = "#3d5a48";
  ctx.lineWidth = 2;
  ctx.strokeRect(120, panelY, W - 240, H - panelY);
  ctx.fillStyle = "#ffb340";
  ctx.font = "800 15px Trebuchet MS, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("MUARA-1 · SMOKE RIVER AIR AMBULANCE", 146, panelY + 24);
  const gauges = [
    ["AIRSPEED kt", a.speed, 0, 160, Math.round(a.speed)],
    ["ALTITUDE ft", a.alt, 0, 2000, Math.round(a.alt)],
    ["HEADING", a.heading, 0, 360, String(Math.round(a.heading)).padStart(3, "0") + "°"],
    ["VERT SPEED", a.vspeed, -1500, 1500, Math.round(a.vspeed)],
    ["FUEL %", a.fuel, 0, 100, Math.round(a.fuel) + "%"],
    ["ENGINE °C", a.engineTemp * 100, 0, 115, Math.round(a.engineTemp * 100)],
    ["OIL PRESS", a.oil * 100, 0, 100, Math.round(a.oil * 100)],
    ["SLIP", a.slip, -1, 1, a.slip > 0.25 ? "R" : a.slip < -0.25 ? "L" : "·"],
  ];
  gauges.forEach((g, i) => {
    const gx = 196 + i * 126;
    const gy = panelY + 80;
    drawGauge(ctx, gx, gy, 46, g[0], g[1], g[2], g[3], g[4], state);
  });
  // Warning lamps: stall, bingo fuel, smoke, gear is floats so it says FLOATS.
  const lamps = [
    ["STALL", a.buffet > 0.25, "#ff4a3a"],
    ["BINGO FUEL", a.fuel < 20, "#ffb340"],
    ["SMOKE", state.sortie.smoke > 0.6, "#ffb340"],
    ["FLOATS DN", true, "#3aff7a"],
  ];
  lamps.forEach(([label, on, color], i) => {
    const x = 724 + i * 92;
    ctx.fillStyle = on ? color : "#2a3a31";
    rounded(ctx, x, panelY + 8, 84, 22, 5); ctx.fill();
    ctx.fillStyle = on ? "#141d18" : "#5d7264";
    ctx.font = "800 11px Trebuchet MS, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(label, x + 42, panelY + 23);
  });
  // Yoke that moves with your roll and pitch inputs.
  ctx.save();
  ctx.translate(640 + a.roll * 46, H - 4 + a.pitch * 18);
  ctx.rotate(a.roll * 0.55);
  ctx.strokeStyle = "#0c120e";
  ctx.lineWidth = 15;
  ctx.beginPath();
  ctx.arc(0, 30, 58, Math.PI * 1.08, Math.PI * 1.92);
  ctx.stroke();
  ctx.fillStyle = "#0c120e";
  rounded(ctx, -26, -34, 52, 34, 8); ctx.fill();
  ctx.fillStyle = "#ffb340";
  ctx.font = "800 12px Trebuchet MS, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("SR", 0, -12);
  ctx.restore();
  // Throttle quadrant on the right pillar.
  ctx.fillStyle = "#101a15";
  rounded(ctx, W - 128, 392, 54, 142, 10); ctx.fill();
  ctx.strokeStyle = "#3d5a48";
  ctx.stroke();
  const leverY = 514 - a.throttle * 96;
  ctx.strokeStyle = "#c9b183";
  ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(W - 101, 524); ctx.lineTo(W - 101, leverY); ctx.stroke();
  ctx.beginPath(); ctx.arc(W - 101, leverY, 14, 0, Math.PI * 2);
  ctx.fillStyle = "#c93a2e"; ctx.fill();
  ctx.fillStyle = "#f4ead2";
  ctx.font = "800 12px Trebuchet MS, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("THR", W - 101, 552);
  ctx.restore();
}

function drawGauge(ctx, x, y, r, label, value, min, max, readout, state) {
  ctx.save();
  const face = ctx.createRadialGradient(x - r * 0.3, y - r * 0.35, 4, x, y, r);
  face.addColorStop(0, "#2c4236");
  face.addColorStop(1, "#0d1511");
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = face; ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = "#8a9a8c";
  ctx.stroke();
  // Backlit tick ring.
  for (let i = 0; i <= 10; i++) {
    const ang = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
    const inner = i % 5 === 0 ? r * 0.72 : r * 0.8;
    ctx.strokeStyle = i > 8 ? "#ff7a5c" : "#ffd98a";
    ctx.lineWidth = i % 5 === 0 ? 3 : 1.6;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(ang) * inner, y + Math.sin(ang) * inner);
    ctx.lineTo(x + Math.cos(ang) * r * 0.9, y + Math.sin(ang) * r * 0.9);
    ctx.stroke();
  }
  const frac = clamp((value - min) / (max - min), 0, 1);
  const ang = Math.PI * 0.75 + frac * Math.PI * 1.5;
  ctx.strokeStyle = "#ffb340";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x - Math.cos(ang) * r * 0.18, y - Math.sin(ang) * r * 0.18);
  ctx.lineTo(x + Math.cos(ang) * r * 0.82, y + Math.sin(ang) * r * 0.82);
  ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y, 6, 0, Math.PI * 2);
  ctx.fillStyle = "#f4ead2"; ctx.fill();
  ctx.fillStyle = "#f4ead2";
  ctx.font = "800 16px Trebuchet MS, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(String(readout), x, y + r * 0.58);
  ctx.fillStyle = "#a9bfa9";
  ctx.font = "700 10px Trebuchet MS, sans-serif";
  ctx.fillText(label, x, y + r + 15);
  ctx.restore();
}

export function rounded(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
