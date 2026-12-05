// Earthquake: everything rattles, the screen cracks, a few things fall off.
// Each click is an aftershock, and each one is bigger than the last.

import { Flyers } from "../core/flyers";
import { Journal } from "../core/journal";
import { collectTargets } from "../core/targets";
import { chance, clamp, rand, s } from "../core/dom";
import type { Mode, ModeContext, ModeExtra } from "./types";

interface Piece {
  el: HTMLElement;
  cx: number;
  cy: number;
  /** Permanent damage accumulated from previous quakes. */
  rot: number;
  dx: number;
  dy: number;
  phase: number;
}

interface Quake {
  x: number;
  y: number;
  mag: number;
  t: number;
  dur: number;
}

interface Crack {
  path: SVGElement;
  len: number;
  delay: number;
  t: number;
}

export class QuakeMode implements Mode {
  id = "quake";
  label = "Earthquake";
  icon = "\u{1F30B}";
  kind = "world" as const;
  hint = "Click anywhere for an aftershock. They get worse.";

  private journal = new Journal();
  private flyers = new Flyers(this.journal);
  private pieces: Piece[] = [];
  private quakes: Quake[] = [];
  private cracks: Crack[] = [];
  private svg: SVGElement | null = null;
  private catcher: HTMLElement | null = null;
  private unsub: (() => void) | null = null;
  private ctx!: ModeContext;
  private magnitude = 5.8;

  start(ctx: ModeContext): void {
    this.ctx = ctx;
    this.magnitude = 5.8;
    for (const el of collectTargets({ exclude: ctx.stage.host, limit: 220 })) {
      const r = el.getBoundingClientRect();
      this.journal.prepareForMotion(el);
      this.pieces.push({ el, cx: r.left + r.width / 2, cy: r.top + r.height / 2, rot: 0, dx: 0, dy: 0, phase: rand(0, 100) });
    }
    this.svg = s("svg", { class: "crack", width: "100%", height: "100%" });
    ctx.stage.fx.appendChild(this.svg);
    this.catcher = ctx.stage.createCatcher("crosshair");
    this.catcher.addEventListener("click", (e) => this.trigger(e.clientX, e.clientY));
    this.unsub = ctx.ticker.add((dt) => this.tick(dt));
    this.trigger(window.innerWidth / 2, window.innerHeight * 0.55);
  }

  trigger(x: number, y: number): void {
    const mag = this.magnitude;
    this.magnitude = Math.min(9.9, this.magnitude + rand(0.4, 0.8));
    const strength = clamp((mag - 5) / 4, 0.2, 1.2);
    this.quakes.push({ x, y, mag: strength, t: 0, dur: 2.2 + strength * 1.8 });
    this.ctx.sound.rumble(2.2 + strength * 1.8);
    this.ctx.hint(`Magnitude ${mag.toFixed(1)}${mag > 8.5 ? ". Stay calm." : ""}`);
    this.addCracks(x, y, strength);
  }

  private addCracks(x: number, y: number, strength: number): void {
    if (!this.svg) return;
    const branches = Math.round(4 + strength * 5);
    const grow = (px: number, py: number, angle: number, len: number, depth: number, delay: number) => {
      let d = `M${px.toFixed(1)},${py.toFixed(1)}`;
      let total = 0;
      let cx = px;
      let cy = py;
      let a = angle;
      const segs = Math.round(len / 22);
      for (let i = 0; i < segs; i++) {
        a += rand(-0.5, 0.5);
        const l = rand(12, 30);
        cx += Math.cos(a) * l;
        cy += Math.sin(a) * l;
        total += l;
        d += ` L${cx.toFixed(1)},${cy.toFixed(1)}`;
        if (depth < 2 && chance(0.18)) grow(cx, cy, a + rand(-1.1, 1.1), len * 0.45, depth + 1, delay + (total / len) * 0.6);
      }
      const width = Math.max(1, 3.4 - depth * 1.1);
      const group = s(
        "g",
        {},
        s("path", { d, fill: "none", stroke: "rgba(255,255,255,0.7)", "stroke-width": width + 2.2, "stroke-linecap": "round", "stroke-linejoin": "round", transform: "translate(1.2 1.2)" }),
        s("path", { d, fill: "none", stroke: "#1b1410", "stroke-width": width, "stroke-linecap": "round", "stroke-linejoin": "round" }),
      );
      group.setAttribute("stroke-dasharray", `${total} ${total}`);
      for (const p of group.children) {
        p.setAttribute("stroke-dasharray", `${total} ${total}`);
        p.setAttribute("stroke-dashoffset", String(total));
      }
      this.svg!.appendChild(group);
      this.cracks.push({ path: group, len: total, delay, t: 0 });
    };
    for (let i = 0; i < branches; i++) {
      grow(x, y, (i / branches) * Math.PI * 2 + rand(-0.3, 0.3), rand(120, 260) * (0.6 + strength * 0.7), 0, rand(0, 0.15));
    }
  }

  private tick(dt: number): void {
    this.flyers.update(dt);
    // grow cracks
    for (const c of this.cracks) {
      if (c.t >= 1) continue;
      c.delay -= dt;
      if (c.delay > 0) continue;
      c.t = Math.min(1, c.t + dt / 0.45);
      const off = c.len * (1 - c.t);
      for (const p of c.path.children) p.setAttribute("stroke-dashoffset", String(off));
    }

    let any = false;
    for (const q of this.quakes) q.t += dt;
    this.quakes = this.quakes.filter((q) => q.t < q.dur);
    const now = performance.now() / 1000;

    for (const p of this.pieces) {
      if (this.flyers.isTaken(p.el)) continue;
      let amp = 0;
      for (const q of this.quakes) {
        const env = Math.sin(Math.PI * Math.min(1, q.t / q.dur)) ** 0.7;
        const dist = Math.hypot(p.cx - q.x, p.cy - q.y);
        const falloff = 1 / (1 + dist / 500);
        const a = q.mag * env * falloff;
        amp += a;
        // Permanent damage builds up while it shakes.
        if (chance(dt * 2.2 * a)) {
          p.rot = clamp(p.rot + rand(-3, 3) * a, -14, 14);
          p.dy = Math.min(26, p.dy + rand(0, 3) * a);
          p.dx += rand(-2, 2) * a;
        }
        if (q.mag > 0.55 && chance(dt * 0.35 * a * q.mag) && dist < 700) {
          this.flyers.launch(p.el, rand(-200, 200), rand(-500, -150), rand(-300, 300));
        }
      }
      if (amp > 0.01) any = true;
      const t = now * 38 + p.phase;
      const jx = Math.sin(t) * 9 * amp + Math.sin(t * 1.7) * 4 * amp;
      const jy = Math.cos(t * 1.3) * 6 * amp;
      const jr = Math.sin(t * 0.9) * 3.5 * amp;
      if (!this.flyers.isTaken(p.el)) {
        this.journal.set(p.el, "transform", `translate(${p.dx + jx}px, ${p.dy + jy}px) rotate(${p.rot + jr}deg)`);
      }
    }
    if (this.catcher) this.catcher.style.transform = any ? `translate(${rand(-2, 2)}px, ${rand(-2, 2)}px)` : "";
  }

  extras(): ModeExtra[] {
    return [
      { icon: "\u{1F4A5}", label: "Aftershock", run: () => this.trigger(rand(innerWidth * 0.2, innerWidth * 0.8), rand(innerHeight * 0.2, innerHeight * 0.8)) },
    ];
  }

  stop(): void {
    this.unsub?.();
    this.unsub = null;
    this.svg?.remove();
    this.svg = null;
    this.catcher?.remove();
    this.catcher = null;
    this.pieces = [];
    this.quakes = [];
    this.cracks = [];
    this.flyers = new Flyers(this.journal);
    this.journal.restore();
  }
}
