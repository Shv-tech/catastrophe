// Black hole: a singularity opens in the middle of the page and slowly eats
// everything, spiralling it in. It follows your cursor.

import { Journal } from "../core/journal";
import { collectTargets } from "../core/targets";
import { clamp, h, lerp, rand } from "../core/dom";
import type { Mode, ModeContext, ModeExtra } from "./types";

interface Piece {
  el: HTMLElement;
  ox: number;
  oy: number;
  /** Seconds until this piece starts falling in. */
  wait: number;
  active: boolean;
  r: number;
  theta: number;
  vr: number;
  spin: number;
  gone: boolean;
  r0: number;
  ax: number;
  ay: number;
}

interface Dust {
  a: number;
  r: number;
  speed: number;
  size: number;
  hue: number;
}

export class BlackHoleMode implements Mode {
  id = "blackhole";
  label = "Black hole";
  icon = "\u{1F573}️";
  kind = "world" as const;
  hint = "It follows your cursor. It is hungry.";

  private journal = new Journal();
  private pieces: Piece[] = [];
  private dust: Dust[] = [];
  private canvas: HTMLCanvasElement | null = null;
  private g: CanvasRenderingContext2D | null = null;
  private unsub: (() => void) | null = null;
  private ctx!: ModeContext;
  private hx = 0;
  private hy = 0;
  private tx = 0;
  private ty = 0;
  private R = 0;
  private targetR = 46;
  private time = 0;
  private eaten = 0;
  private announced = false;
  private dpr = 1;

  private onMove = (e: PointerEvent) => {
    this.tx = e.clientX;
    this.ty = e.clientY;
  };
  private onResize = () => this.size();

  start(ctx: ModeContext): void {
    this.ctx = ctx;
    this.hx = this.tx = window.innerWidth / 2;
    this.hy = this.ty = window.innerHeight / 2;
    this.R = 0;
    this.targetR = 46;
    this.time = 0;
    this.eaten = 0;
    this.announced = false;
    this.journal.set(document.documentElement, "overflow", "hidden");
    if (document.body) this.journal.set(document.body, "overflow", "hidden");
    this.canvas = h("canvas", { class: "bh-canvas" });
    this.g = this.canvas.getContext("2d");
    ctx.stage.fx.appendChild(this.canvas);
    this.size();
    this.dust = Array.from({ length: 340 }, () => ({
      a: rand(0, Math.PI * 2),
      r: rand(1.25, 3.4),
      speed: rand(0.6, 1.6),
      size: rand(0.6, 2.2),
      hue: rand(18, 48),
    }));
    for (const el of collectTargets({ exclude: ctx.stage.host, limit: 240 })) {
      const r = el.getBoundingClientRect();
      const ox = r.left + r.width / 2;
      const oy = r.top + r.height / 2;
      const dist = Math.hypot(ox - this.hx, oy - this.hy);
      this.journal.prepareForMotion(el);
      this.journal.unclip(el);
      this.pieces.push({
        el, ox, oy, wait: 0.8 + dist / 160 + rand(0, 1.2), active: false, r: 0, theta: 0,
        vr: 0, spin: 0, gone: false, r0: 1, ax: ox, ay: oy,
      });
    }
    window.addEventListener("pointermove", this.onMove, { passive: true });
    window.addEventListener("resize", this.onResize);
    ctx.sound.whoosh();
    this.unsub = ctx.ticker.add((dt) => this.tick(dt));
  }

  private size(): void {
    if (!this.canvas) return;
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(window.innerWidth * this.dpr);
    this.canvas.height = Math.round(window.innerHeight * this.dpr);
  }

  private tick(dt: number): void {
    this.time += dt;
    this.R = lerp(this.R, this.targetR, Math.min(1, dt * 2.5));
    this.hx = lerp(this.hx, this.tx, Math.min(1, dt * 1.6));
    this.hy = lerp(this.hy, this.ty, Math.min(1, dt * 1.6));

    for (const p of this.pieces) {
      if (p.gone) continue;
      if (!p.active) {
        p.wait -= dt * (this.targetR / 46);
        // Before it lets go, it leans toward the hole.
        const dx = this.hx - p.ox;
        const dy = this.hy - p.oy;
        const d = Math.max(1, Math.hypot(dx, dy));
        const lean = clamp(1.6 - p.wait, 0, 1.6) * Math.min(14, 2600 / d);
        this.journal.set(p.el, "transform", `translate(${(dx / d) * lean}px, ${(dy / d) * lean}px) rotate(${Math.sin(this.time * 20 + p.ox) * lean * 0.25}deg)`);
        if (p.wait <= 0) {
          p.active = true;
          p.ax = p.ox + (dx / d) * lean;
          p.ay = p.oy + (dy / d) * lean;
          p.r = p.r0 = Math.hypot(p.ax - this.hx, p.ay - this.hy);
          p.theta = Math.atan2(p.ay - this.hy, p.ax - this.hx);
          p.vr = -20;
        }
        continue;
      }
      p.vr -= (900 + 140000 / Math.max(p.r, 30)) * dt;
      p.r = Math.max(0, p.r + p.vr * dt);
      const omega = Math.min(16, 1.2 + 260 / Math.max(p.r, 18));
      p.theta += omega * dt;
      p.spin += omega * dt * 40;
      const cx = this.hx + Math.cos(p.theta) * p.r;
      const cy = this.hy + Math.sin(p.theta) * p.r;
      const sc = clamp(Math.pow(p.r / Math.max(p.r0, 1), 0.6), 0.02, 1) * clamp(p.r / (this.R * 1.4), 0, 1);
      this.journal.set(p.el, "transform", `translate(${cx - p.ox}px, ${cy - p.oy}px) rotate(${p.spin}deg) scale(${sc})`);
      if (p.r < this.R * 0.5) {
        p.gone = true;
        this.journal.set(p.el, "visibility", "hidden");
        this.eaten++;
        this.targetR = Math.min(140, this.targetR + 0.35);
      }
    }
    if (!this.announced && this.pieces.length && this.eaten >= this.pieces.length) {
      this.announced = true;
      this.ctx.hint("It ate everything. Press ↺ to bring the page back.");
      this.ctx.sound.whoosh();
    }
    this.draw();
  }

  private draw(): void {
    const g = this.g;
    if (!g || !this.canvas) return;
    const { dpr } = this;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, window.innerWidth, window.innerHeight);
    const R = this.R;
    if (R < 0.5) return;
    const x = this.hx;
    const y = this.hy;

    // outer glow
    const glow = g.createRadialGradient(x, y, R * 0.8, x, y, R * 5);
    glow.addColorStop(0, "rgba(255,150,60,0.35)");
    glow.addColorStop(0.35, "rgba(160,60,200,0.14)");
    glow.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = glow;
    g.beginPath();
    g.arc(x, y, R * 5, 0, Math.PI * 2);
    g.fill();

    const tiltY = 0.32;
    const drawDust = (front: boolean) => {
      g.globalCompositeOperation = "lighter";
      for (const d of this.dust) {
        d.a += (d.speed / d.r) * 0.03;
        const sin = Math.sin(d.a);
        if (front !== sin > 0) continue;
        const px = x + Math.cos(d.a) * d.r * R;
        const py = y + sin * d.r * R * tiltY;
        const heat = clamp(1.6 - d.r / 2.2, 0.15, 1);
        g.fillStyle = `hsla(${d.hue}, 100%, ${55 + heat * 25}%, ${0.25 + heat * 0.6})`;
        g.beginPath();
        g.arc(px, py, d.size * (0.6 + heat), 0, Math.PI * 2);
        g.fill();
      }
      g.globalCompositeOperation = "source-over";
    };

    drawDust(false);

    // the hole
    const core = g.createRadialGradient(x, y, R * 0.2, x, y, R * 1.15);
    core.addColorStop(0, "#000");
    core.addColorStop(0.82, "#000");
    core.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = core;
    g.beginPath();
    g.arc(x, y, R * 1.15, 0, Math.PI * 2);
    g.fill();

    // photon ring
    g.strokeStyle = `rgba(255, 214, 150, ${0.7 + Math.sin(this.time * 3) * 0.15})`;
    g.lineWidth = Math.max(1.5, R * 0.06);
    g.beginPath();
    g.arc(x, y, R * 1.02, 0, Math.PI * 2);
    g.stroke();

    drawDust(true);
  }

  extras(): ModeExtra[] {
    return [
      {
        icon: "➕",
        label: "Feed it (bigger)",
        run: () => {
          this.targetR = Math.min(200, this.targetR * 1.35);
          this.ctx.sound.whoosh();
        },
      },
    ];
  }

  stop(): void {
    this.unsub?.();
    this.unsub = null;
    window.removeEventListener("pointermove", this.onMove);
    window.removeEventListener("resize", this.onResize);
    this.canvas?.remove();
    this.canvas = null;
    this.g = null;
    this.pieces = [];
    this.journal.restore();
  }
}
