// Keyboard + mouse controls. Mouse position steers like a yoke; keys always work.
// Arrows / A,D roll · ArrowUp/Down or W,S pitch & throttle · C view · Space drop.

export class Controls {
  constructor(canvas, hooks) {
    this.keys = new Set();
    this.mouseX = 0;
    this.mouseY = 0;
    this.mouseActive = false;
    this.hooks = hooks;
    window.addEventListener("keydown", (e) => {
      const k = e.key.toLowerCase();
      if ([" ", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(k)) e.preventDefault();
      if (!e.repeat) hooks.onKey(k, e);
      this.keys.add(k);
    });
    window.addEventListener("keyup", (e) => this.keys.delete(e.key.toLowerCase()));
    canvas.addEventListener("mousemove", (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouseX = ((e.clientX - r.left) / r.width) * 2 - 1;
      this.mouseY = ((e.clientY - r.top) / r.height) * 2 - 1;
      this.mouseActive = true;
    });
    canvas.addEventListener("mousedown", () => hooks.onKey("mouse", null));
    canvas.addEventListener("wheel", (e) => {
      e.preventDefault();
      hooks.onWheel(e.deltaY < 0 ? 1 : -1);
    }, { passive: false });
  }

  read() {
    const k = this.keys;
    let roll = (k.has("arrowright") || k.has("d") ? 1 : 0) - (k.has("arrowleft") || k.has("a") ? 1 : 0);
    let pitch = (k.has("arrowup") ? 1 : 0) - (k.has("arrowdown") ? 1 : 0);
    if (this.mouseActive && roll === 0) roll = Math.max(-1, Math.min(1, this.mouseX * 1.35));
    if (this.mouseActive && pitch === 0) pitch = Math.max(-1, Math.min(1, -this.mouseY * 1.1));
    const throttle = (k.has("w") || k.has("shift") ? 1 : 0) - (k.has("s") || k.has("control") ? 1 : 0);
    return { roll, pitch, throttle };
  }
}

export const CONTROL_HELP = [
  "Mouse steers like a yoke — or Arrow keys / A D to roll",
  "W / S throttle · mouse wheel trims throttle",
  "C cockpit / chase view · Space drops the cold-box",
  "1 push through weather · 2 divert · P pause · R restart",
  "Land on water at 52 kt, wings level, over the orange buoys",
];
