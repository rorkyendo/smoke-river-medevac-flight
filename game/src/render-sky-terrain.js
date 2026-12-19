// Pseudo-3D delta renderer: dawn sky, mangrove ridges, winding brown river, peat
// plots, stilt villages, smoke columns, rings, rafts and the clinic water strip.
import { LIGHTS, riverCenterAt } from "./world-delta.js";
import { clamp } from "./flight-physics.js";

export const W = 1280;
export const H = 720;

export function horizonY(state) {
  return 318 + state.plane.pitch * 150 + clamp((state.plane.alt - 420) / 14, -46, 60);
}

export function project(state, dist, x, alt) {
  const rel = dist - state.plane.dist;
  if (rel < 0.04) return null;
  const persp = 1 / (0.22 + rel * 0.5);
  const rollShift = state.plane.roll * 60;
  return {
    x: W / 2 + (x - state.plane.x * 0.72) * 470 * persp + rollShift * persp,
    y: horizonY(state) + (state.plane.alt - alt) * 0.52 * persp,
    persp, rel,
  };
}

export function drawSky(ctx, state) {
  const light = LIGHTS[state.sortie.light];
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, light.skyTop);
  grad.addColorStop(0.42, light.skyMid);
  grad.addColorStop(0.62, light.skyLow);
  grad.addColorStop(1, light.ground);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  // Sun or moon with a haze halo; smoke dims it on smoky sorties.
  const sunX = 905 - state.plane.heading * 0.35;
  const sunY = state.sortie.light === "night" ? 96 : 196;
  const halo = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 190);
  halo.addColorStop(0, light.sun);
  halo.addColorStop(0.18, light.fog + "0.55)");
  halo.addColorStop(1, light.fog + "0)");
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
  ctx.beginPath();
  ctx.arc(sunX, sunY, state.sortie.light === "night" ? 26 : 34, 0, Math.PI * 2);
  ctx.fillStyle = light.sun;
  ctx.fill();
  if (state.sortie.light === "night") {
    ctx.fillStyle = "rgba(255,255,255,.85)";
    for (let i = 0; i < 90; i++) {
      const sx = (i * 173) % W, sy = (i * 97) % 300;
      ctx.fillRect(sx, sy, i % 5 === 0 ? 2.4 : 1.4, i % 5 === 0 ? 2.4 : 1.4);
    }
  }
  drawClouds(ctx, state, light);
  drawRidges(ctx, state, light);
}

function drawClouds(ctx, state, light) {
  ctx.save();
  for (let i = 0; i < 11; i++) {
    const drift = ((i * 271 + state.time * (3 + i)) % (W + 420)) - 210;
    const y = 52 + (i % 4) * 44 + Math.sin(i * 2.1) * 10;
    const s = 0.7 + (i % 3) * 0.35;
    ctx.fillStyle = state.sortie.light === "storm" ? "rgba(38,46,50,.82)"
      : state.sortie.light === "night" ? "rgba(18,30,48,.8)" : "rgba(255,244,224,.5)";
    for (const [dx, dy, r] of [[0, 0, 52], [46, 8, 40], [-48, 10, 38], [8, -18, 36]]) {
      ctx.beginPath();
      ctx.ellipse(drift + dx * s, y + dy * s, r * s * 1.7, r * s * 0.52, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawRidges(ctx, state, light) {
  const horizon = horizonY(state);
  const layers = [
    { amp: 74, base: horizon + 6, color: shade(light.ground, -26), speed: 0.35, seed: 1.3 },
    { amp: 46, base: horizon + 26, color: shade(light.ground, -12), speed: 0.8, seed: 4.1 },
  ];
  for (const layer of layers) {
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let x = 0; x <= W; x += 32) {
      const n = Math.sin(x * 0.004 + layer.seed + state.plane.dist * layer.speed)
        + 0.55 * Math.sin(x * 0.011 + layer.seed * 2 - state.plane.dist * layer.speed * 1.4);
      ctx.lineTo(x, layer.base - Math.max(0, n) * layer.amp - 8);
    }
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fillStyle = layer.color;
    ctx.fill();
    // Mangrove canopy speckle along the ridge line.
    ctx.fillStyle = "rgba(20,44,28,.5)";
    for (let x = 8; x < W; x += 26) {
      const n = Math.sin(x * 0.004 + layer.seed + state.plane.dist * layer.speed);
      const y = layer.base - Math.max(0, n) * layer.amp - 10;
      ctx.beginPath();
      ctx.arc(x, y, 9 + ((x * 7) % 8), 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

export function drawGround(ctx, state) {
  const light = LIGHTS[state.sortie.light];
  const segments = 42;
  let prev = null;
  for (let i = segments; i >= 0; i--) {
    const rel = Math.pow(i / segments, 1.65) * 15 + 0.08;
    const d = state.plane.dist + rel;
    const left = project(state, d, -3.4, 0);
    const right = project(state, d, 3.4, 0);
    const riverL = project(state, d, riverCenterAt(d) - 0.27, 0);
    const riverR = project(state, d, riverCenterAt(d) + 0.27, 0);
    if (!left || !right) continue;
    const row = { left, right, riverL, riverR, d, rel };
    if (prev) drawGroundBand(ctx, state, light, prev, row, i);
    prev = row;
  }
}

function drawGroundBand(ctx, state, light, far, near, i) {
  // Peat plots: alternating drained-peat browns and mangrove greens, canal seams.
  const plot = Math.floor(far.d * 1.6) % 2 === 0;
  ctx.fillStyle = plot ? shade(light.ground, 16) : shade(light.ground, -16);
  quad(ctx, far.left, far.right, near.right, near.left);
  ctx.fillStyle = "rgba(94,72,40,.34)";
  const seamL = { x: far.left.x + (far.riverL.x - far.left.x) * 0.45, y: far.left.y };
  const seamR = { x: near.left.x + (near.riverL.x - near.left.x) * 0.45, y: near.left.y };
  ctx.fillRect(Math.min(seamL.x, seamR.x), far.left.y, 3, Math.max(1, near.left.y - far.left.y));
  // The brown river itself, with a lighter current streak down its middle.
  const water = ctx.createLinearGradient(0, far.riverL.y, 0, near.riverL.y);
  water.addColorStop(0, "#5f4122");
  water.addColorStop(1, "#8a6234");
  ctx.fillStyle = state.sortie.light === "night" ? "#1d3448" : water;
  quad(ctx, far.riverL, far.riverR, near.riverR, near.riverL);
  ctx.strokeStyle = "rgba(255,226,170,.28)";
  ctx.lineWidth = Math.max(1, near.riverL.persp * 5);
  ctx.beginPath();
  ctx.moveTo((far.riverL.x + far.riverR.x) / 2, far.riverL.y);
  ctx.lineTo((near.riverL.x + near.riverR.x) / 2, near.riverL.y);
  ctx.stroke();
  // Haze eats the far bands, more of it when the peat is burning.
  const fogA = clamp(near.rel * 0.045 - 0.08 + state.sortie.smoke * 0.16, 0, 0.82);
  if (fogA > 0.02) {
    ctx.fillStyle = light.fog + fogA.toFixed(3) + ")";
    quad(ctx, far.left, far.right, near.right, near.left);
  }
}

function quad(ctx, a, b, c, d) {
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.lineTo(c.x, c.y);
  ctx.lineTo(d.x, d.y);
  ctx.closePath();
  ctx.fill();
}

export function drawFeatures(ctx, state) {
  const items = [];
  for (const v of state.world.villages) items.push({ dist: v.dist, draw: () => drawVillage(ctx, state, v) });
  for (const p of state.world.palms) items.push({ dist: p.dist, draw: () => drawPalm(ctx, state, p) });
  for (const r of state.world.rafts) items.push({ dist: r.dist, draw: () => drawRaft(ctx, state, r) });
  for (const r of state.world.rings) items.push({ dist: r.dist, draw: () => drawRing(ctx, state, r) });
  items.push({ dist: state.world.stripDist, draw: () => drawWaterStrip(ctx, state, state.world.stripDist, "MUARA CLINIC") });
  items.push({ dist: state.world.leeStripDist, draw: () => drawWaterStrip(ctx, state, state.world.leeStripDist, "LEE STRIP") });
  items.push({ dist: state.world.jettyDist, draw: () => drawJetty(ctx, state) });
  items.sort((a, b) => b.dist - a.dist);
  for (const item of items) {
    const rel = item.dist - state.plane.dist;
    if (rel > -0.4 && rel < 16) item.draw();
  }
  drawSmoke(ctx, state);
  drawFallingDrops(ctx, state);
}

function drawVillage(ctx, state, v) {
  const baseX = riverCenterAt(v.dist) + v.side * 0.78;
  for (let i = 0; i < v.houses; i++) {
    const p = project(state, v.dist + i * 0.09, baseX + (i % 3 - 1) * 0.13, 0);
    if (!p) continue;
    const s = p.persp;
    const w = 46 * s, h = 30 * s;
    if (w < 3) continue;
    ctx.strokeStyle = "rgba(40,28,16,.9)";
    ctx.lineWidth = Math.max(1, 2.4 * s);
    for (const dx of [-0.36, 0.36]) {
      ctx.beginPath();
      ctx.moveTo(p.x + dx * w, p.y);
      ctx.lineTo(p.x + dx * w, p.y - h * 0.55);
      ctx.stroke();
    }
    ctx.fillStyle = ["#8a5a34", "#a06a3c", "#77502e"][i % 3];
    ctx.fillRect(p.x - w / 2, p.y - h * 1.25, w, h * 0.72);
    ctx.fillStyle = i % 2 ? "#5d3d22" : "#6e4525";
    ctx.beginPath();
    ctx.moveTo(p.x - w * 0.62, p.y - h * 1.25);
    ctx.lineTo(p.x, p.y - h * 1.78);
    ctx.lineTo(p.x + w * 0.62, p.y - h * 1.25);
    ctx.closePath();
    ctx.fill();
    // Lantern windows: the village is awake before the clinic plane lands.
    ctx.fillStyle = "#ffca6a";
    ctx.fillRect(p.x - w * 0.22, p.y - h * 1.05, Math.max(1.5, w * 0.13), Math.max(1.5, h * 0.2));
    ctx.fillRect(p.x + w * 0.1, p.y - h * 1.05, Math.max(1.5, w * 0.13), Math.max(1.5, h * 0.2));
  }
}

function drawPalm(ctx, state, palm) {
  const p = project(state, palm.dist, palm.x, 0);
  if (!p || p.persp < 0.05) return;
  const s = p.persp;
  const lean = (palm.seed - 0.5) * 26 * s;
  ctx.strokeStyle = "#3d2c18";
  ctx.lineWidth = Math.max(1, 3.4 * s);
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.quadraticCurveTo(p.x + lean * 0.4, p.y - 44 * s, p.x + lean, p.y - 78 * s);
  ctx.stroke();
  ctx.strokeStyle = "#2e5d33";
  ctx.lineWidth = Math.max(1, 2.6 * s);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI - 0.2;
    ctx.beginPath();
    ctx.moveTo(p.x + lean, p.y - 78 * s);
    ctx.quadraticCurveTo(
      p.x + lean + Math.cos(a) * 30 * s, p.y - 78 * s - Math.sin(a) * 20 * s - 8 * s,
      p.x + lean + Math.cos(a) * 46 * s, p.y - 78 * s - Math.sin(a) * 12 * s + 12 * s);
    ctx.stroke();
  }
}

function drawRing(ctx, state, ring) {
  const p = project(state, ring.dist, ring.x, ring.alt);
  if (!p) return;
  const r = 118 * p.persp;
  if (r < 4) return;
  const pulse = 1 + Math.sin(state.time * 3.2) * 0.03;
  ctx.save();
  ctx.lineWidth = Math.max(2, 13 * p.persp);
  ctx.strokeStyle = ring.done ? "rgba(120,220,140,.38)" : ring.missed ? "rgba(150,150,150,.4)" : "#ff8c2e";
  ctx.beginPath();
  ctx.arc(p.x, p.y, r * pulse, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = Math.max(1, 4 * p.persp);
  ctx.strokeStyle = "rgba(255,244,214,.95)";
  ctx.setLineDash([Math.max(3, 16 * p.persp), Math.max(3, 12 * p.persp)]);
  ctx.beginPath();
  ctx.arc(p.x, p.y, r * pulse, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  // Lanterns around the rim so night rings read as lanterns, not UI.
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + state.time * 0.4;
    ctx.beginPath();
    ctx.arc(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r, Math.max(1.6, 5.5 * p.persp), 0, Math.PI * 2);
    ctx.fillStyle = "#ffd98a";
    ctx.fill();
  }
  ctx.restore();
}

function drawRaft(ctx, state, raft) {
  const p = project(state, raft.dist, raft.x, 0);
  if (!p) return;
  const s = p.persp;
  const w = 120 * s;
  if (w < 4) return;
  ctx.fillStyle = raft.done ? "#4c7a4a" : "#e8722a";
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, w / 2, w * 0.16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,244,214,.9)";
  ctx.lineWidth = Math.max(1, 3 * s);
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, w * 0.32, w * 0.1, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "#fff4d6";
  ctx.font = `700 ${Math.max(8, 17 * s)}px Trebuchet MS, sans-serif`;
  ctx.textAlign = "center";
  if (s > 0.16) ctx.fillText(raft.done ? "DELIVERED" : "DROP", p.x, p.y - w * 0.24);
}

function drawWaterStrip(ctx, state, dist, label) {
  const cx = riverCenterAt(dist);
  const near = project(state, dist - 0.9, cx, 0);
  const far = project(state, dist + 1.6, cx, 0);
  if (!near || !far) return;
  const nw = 250 * near.persp, fw = 250 * far.persp;
  ctx.fillStyle = state.sortie.light === "night" ? "rgba(24,48,70,.92)" : "rgba(122,92,56,.9)";
  ctx.beginPath();
  ctx.moveTo(near.x - nw / 2, near.y);
  ctx.lineTo(near.x + nw / 2, near.y);
  ctx.lineTo(far.x + fw / 2, far.y);
  ctx.lineTo(far.x - fw / 2, far.y);
  ctx.closePath();
  ctx.fill();
  // Buoy lines and flare lanterns down both edges of the landing lane.
  for (let i = 0; i <= 7; i++) {
    const d = dist - 0.9 + i * 0.36;
    for (const side of [-1, 1]) {
      const p = project(state, d, cx + side * 0.3, 0);
      if (!p) continue;
      const r = Math.max(1.6, 7 * p.persp);
      ctx.beginPath();
      ctx.arc(p.x, p.y - r * 0.5, r, 0, Math.PI * 2);
      ctx.fillStyle = i % 2 ? "#ff8c2e" : "#fff4d6";
      ctx.fill();
      if (state.sortie.light === "night" || state.sortie.light === "dusk") {
        const glow = ctx.createRadialGradient(p.x, p.y - r, 1, p.x, p.y - r, r * 5);
        glow.addColorStop(0, "rgba(255,190,90,.75)");
        glow.addColorStop(1, "rgba(255,190,90,0)");
        ctx.fillStyle = glow;
        ctx.fillRect(p.x - r * 5, p.y - r * 6, r * 10, r * 10);
      }
    }
  }
  // Clinic hut with a red-cross roof sign at the far end.
  const hut = project(state, dist + 1.9, cx + 0.62, 0);
  if (hut && hut.persp > 0.05) {
    const s = hut.persp;
    ctx.fillStyle = "#e8ddc4";
    ctx.fillRect(hut.x - 42 * s, hut.y - 52 * s, 84 * s, 52 * s);
    ctx.fillStyle = "#7a4a28";
    ctx.beginPath();
    ctx.moveTo(hut.x - 52 * s, hut.y - 52 * s);
    ctx.lineTo(hut.x, hut.y - 86 * s);
    ctx.lineTo(hut.x + 52 * s, hut.y - 52 * s);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#c93a2e";
    ctx.fillRect(hut.x - 5 * s, hut.y - 44 * s, 10 * s, 30 * s);
    ctx.fillRect(hut.x - 15 * s, hut.y - 34 * s, 30 * s, 10 * s);
  }
  if (near.persp > 0.14) {
    ctx.fillStyle = "rgba(255,244,214,.95)";
    ctx.font = `800 ${Math.max(11, 24 * near.persp)}px Trebuchet MS, sans-serif`;
    ctx.textAlign = "center";
    ctx.fillText(label, near.x, near.y + 30 * near.persp);
  }
}

function drawJetty(ctx, state) {
  const d = state.world.jettyDist;
  const p = project(state, d, riverCenterAt(d) - 0.55, 0);
  if (!p) return;
  const s = p.persp;
  ctx.fillStyle = "#6e4a26";
  ctx.fillRect(p.x - 70 * s, p.y - 10 * s, 140 * s, 10 * s);
  ctx.fillStyle = "#fff4d6";
  ctx.font = `800 ${Math.max(9, 19 * s)}px Trebuchet MS, sans-serif`;
  ctx.textAlign = "center";
  if (s > 0.12) ctx.fillText("MUARA JETTY — PATIENT WAITING", p.x, p.y - 26 * s);
  // Waiting figures and a lantern, tiny but human.
  for (let i = 0; i < 3; i++) {
    const fx = p.x - 26 * s + i * 26 * s;
    ctx.fillStyle = ["#c93a2e", "#2e6e8c", "#e8b13c"][i];
    ctx.fillRect(fx - 4 * s, p.y - 34 * s, 8 * s, 24 * s);
    ctx.beginPath();
    ctx.arc(fx, p.y - 40 * s, 6 * s, 0, Math.PI * 2);
    ctx.fillStyle = "#8a5a3a";
    ctx.fill();
  }
}

function drawSmoke(ctx, state) {
  for (const col of state.world.smokeColumns) {
    const base = project(state, col.dist, col.x, 0);
    if (!base || base.persp < 0.03) continue;
    const s = base.persp;
    // Peat fire glow at the base.
    const glow = ctx.createRadialGradient(base.x, base.y, 2, base.x, base.y, 90 * s);
    glow.addColorStop(0, "rgba(255,120,40,.8)");
    glow.addColorStop(1, "rgba(255,120,40,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(base.x - 90 * s, base.y - 60 * s, 180 * s, 90 * s);
    for (let i = 0; i < 7; i++) {
      const rise = i / 7;
      const drift = Math.sin(state.time * 0.5 + col.seed * 9 + i) * 22 * s + rise * 130 * s * (state.sortie.wind / 12);
      const y = base.y - rise * 430 * s;
      const r = (26 + rise * 95) * s * (col.width / 0.3);
      ctx.beginPath();
      ctx.ellipse(base.x + drift, y, r * 1.35, r * 0.62, 0, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(74,66,58,${(0.34 - rise * 0.2) * (0.4 + state.sortie.smoke)})`;
      ctx.fill();
    }
  }
  // Overall smoke haze when the sortie says the delta is burning.
  if (state.sortie.smoke > 0.45) {
    ctx.fillStyle = `rgba(120,104,84,${(state.sortie.smoke - 0.45) * 0.34})`;
    ctx.fillRect(0, 0, W, H);
  }
}

function drawFallingDrops(ctx, state) {
  for (const drop of state.fallingDrops) {
    const p = project(state, drop.dist, drop.x, drop.alt);
    if (!p) continue;
    const s = p.persp;
    ctx.fillStyle = "#e8722a";
    ctx.beginPath();
    ctx.arc(p.x, p.y - 34 * s, 30 * s, Math.PI, 0);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,244,214,.9)";
    ctx.lineWidth = Math.max(1, 2 * s);
    for (const dx of [-26, 0, 26]) {
      ctx.beginPath();
      ctx.moveTo(p.x + dx * s, p.y - 34 * s);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
    }
    ctx.fillStyle = "#fff4d6";
    ctx.fillRect(p.x - 13 * s, p.y, 26 * s, 20 * s);
    ctx.fillStyle = "#c93a2e";
    ctx.fillRect(p.x - 3 * s, p.y + 3 * s, 6 * s, 14 * s);
    ctx.fillRect(p.x - 7 * s, p.y + 7 * s, 14 * s, 6 * s);
  }
}

export function drawWeather(ctx, state) {
  const rain = state.sortie.rain;
  if (rain > 0.05) {
    ctx.strokeStyle = `rgba(210,226,235,${0.25 + rain * 0.4})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let i = 0; i < 150 * rain; i++) {
      const x = ((i * 167 + state.time * 620) % (W + 160)) - 80;
      const y = (i * 113 + state.time * 980) % H;
      ctx.moveTo(x, y);
      ctx.lineTo(x - 13, y + 34);
    }
    ctx.stroke();
  }
  if (state.lightning > 0) {
    ctx.fillStyle = `rgba(240,246,255,${state.lightning * 0.55})`;
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = "rgba(255,255,240,.95)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    let x = 880, y = 40;
    ctx.moveTo(x, y);
    for (let i = 0; i < 6; i++) {
      x += (i % 2 ? -34 : 26);
      y += 52;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  // Buffet shake and speed streaks sell the airframe working.
  if (state.plane.speed > 96) {
    ctx.strokeStyle = "rgba(255,255,255,.18)";
    ctx.lineWidth = 2;
    for (let i = 0; i < 14; i++) {
      const y = (i * 61 + state.time * 40) % H;
      const x = i % 2 ? 30 : W - 190;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 150, y);
      ctx.stroke();
    }
  }
}

export function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp((n >> 16) + amt, 0, 255);
  const g = clamp(((n >> 8) & 255) + amt, 0, 255);
  const b = clamp((n & 255) + amt, 0, 255);
  return `rgb(${r},${g},${b})`;
}
