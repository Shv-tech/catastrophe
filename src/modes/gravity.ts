// Gravity: every element on screen becomes a rigid body and collapses into a
// pile. Grab and throw things, double-click to explode, G to flip gravity.

import Matter from "matter-js";
import { Journal } from "../core/journal";
import { collectTargets } from "../core/targets";
import { rand } from "../core/dom";
import type { Mode, ModeContext, ModeExtra } from "./types";

const { Engine, Bodies, Body, Composite, Mouse, MouseConstraint, Events } = Matter;

interface Piece {
  el: HTMLElement;
  body: Matter.Body;
  ox: number;
  oy: number;
  releaseAt: number;
}

export class GravityMode implements Mode {
  id = "gravity";
  label = "Gravity";
  icon = "\u{1F34E}";
  kind = "world" as const;
  hint = "Grab and throw anything. Double-click to explode. G flips gravity.";

  private journal = new Journal();
  private engine: Matter.Engine | null = null;
  private pieces: Piece[] = [];
  private unsub: (() => void) | null = null;
  private catcher: HTMLElement | null = null;
  private ctx!: ModeContext;
  private acc = 0;
  private clock = 0;
  private lastThud = 0;

  private onKey = (e: KeyboardEvent) => {
    if (e.key === "g" || e.key === "G") this.flip();
  };

  start(ctx: ModeContext): void {
    this.ctx = ctx;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    // Freeze scrolling so the world stays put (before measuring, since hiding
    // the scrollbar can shift the layout).
    this.journal.set(document.documentElement, "overflow", "hidden");
    if (document.body) this.journal.set(document.body, "overflow", "hidden");
    const targets = collectTargets({ exclude: ctx.stage.host, limit: 150, maxFraction: 0.95 });

    const engine = Engine.create({ enableSleeping: true });
    engine.gravity.y = 1;
    engine.gravity.scale = 0.0018;
    this.engine = engine;

    const T = 200;
    Composite.add(engine.world, [
      Bodies.rectangle(vw / 2, vh + T / 2, vw * 3, T, { isStatic: true, friction: 0.8 }),
      Bodies.rectangle(-T / 2, vh / 2, T, vh * 6, { isStatic: true }),
      Bodies.rectangle(vw + T / 2, vh / 2, T, vh * 6, { isStatic: true }),
      Bodies.rectangle(vw / 2, -T / 2, vw * 3, T, { isStatic: true }),
    ]);

    for (const el of targets) {
      const r = el.getBoundingClientRect();
      const w = Math.max(6, Math.min(r.width, vw - 4));
      const hgt = Math.max(6, Math.min(r.height, vh - 4));
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      const body = Bodies.rectangle(cx, cy, w, hgt, {
        restitution: 0.22,
        friction: 0.45,
        frictionAir: 0.012,
        density: 0.0012,
        chamfer: { radius: Math.min(6, w / 4, hgt / 4) },
      });
      // Freeze after creation (creating with isStatic loses the mass).
      Body.setStatic(body, true);
      this.journal.prepareForMotion(el);
      this.journal.unclip(el);
      this.pieces.push({ el, body, ox: cx, oy: cy, releaseAt: rand(0.05, 0.6) });
      Composite.add(engine.world, body);
    }

    const catcher = ctx.stage.createCatcher("grab");
    this.catcher = catcher;
    const mouse = Mouse.create(catcher);
    const mc = MouseConstraint.create(engine, { mouse, constraint: { stiffness: 0.25, damping: 0.1, render: { visible: false } } as never });
    Composite.add(engine.world, mc);
    Events.on(mc, "startdrag", () => (catcher.style.cursor = "grabbing"));
    Events.on(mc, "enddrag", () => (catcher.style.cursor = "grab"));
    catcher.addEventListener("dblclick", (e) => this.explode(e.clientX, e.clientY));
    Events.on(engine, "collisionStart", (ev) => {
      const now = performance.now();
      for (const pair of ev.pairs) {
        const speed = Math.abs(pair.bodyA.velocity.y - pair.bodyB.velocity.y);
        if (speed > 9 && now - this.lastThud > 70) {
          this.lastThud = now;
          ctx.sound.thud(Math.min(1, speed / 25));
        }
      }
    });
    window.addEventListener("keydown", this.onKey);

    this.clock = 0;
    this.acc = 0;
    this.unsub = ctx.ticker.add((dt) => this.tick(dt));
  }

  private tick(dt: number): void {
    const engine = this.engine;
    if (!engine) return;
    this.clock += dt;
    for (const p of this.pieces) {
      if (p.body.isStatic && this.clock >= p.releaseAt) {
        Body.setStatic(p.body, false);
        Body.setAngularVelocity(p.body, rand(-0.03, 0.03));
      }
    }
    // Fixed physics step for stable stacking.
    const step = 1000 / 120;
    this.acc += dt * 1000;
    let n = 0;
    while (this.acc >= step && n++ < 8) {
      Engine.update(engine, step);
      this.acc -= step;
    }
    for (const p of this.pieces) {
      const { x, y } = p.body.position;
      this.journal.set(p.el, "transform", `translate(${x - p.ox}px, ${y - p.oy}px) rotate(${p.body.angle}rad)`);
    }
  }

  explode(x = window.innerWidth / 2, y = window.innerHeight / 2): void {
    this.ctx.sound.thud(1);
    for (const p of this.pieces) {
      Body.setStatic(p.body, false);
      const dx = p.body.position.x - x;
      const dy = p.body.position.y - y;
      const d = Math.max(40, Math.hypot(dx, dy));
      const power = Math.min(0.09, 18 / d) * p.body.mass;
      Matter.Sleeping.set(p.body, false);
      Body.applyForce(p.body, p.body.position, { x: (dx / d) * power, y: (dy / d) * power - 0.01 * p.body.mass });
    }
  }

  flip(): void {
    if (!this.engine) return;
    this.engine.gravity.y *= -1;
    for (const p of this.pieces) Matter.Sleeping.set(p.body, false);
    this.ctx.hint(this.engine.gravity.y < 0 ? "Gravity: upside down." : "Gravity: back to normal. Mostly.");
  }

  shake(): void {
    for (const p of this.pieces) {
      Matter.Sleeping.set(p.body, false);
      Body.setVelocity(p.body, { x: rand(-14, 14), y: rand(-22, -6) });
      Body.setAngularVelocity(p.body, rand(-0.25, 0.25));
    }
  }

  extras(): ModeExtra[] {
    return [
      { icon: "\u{1F4A5}", label: "Explode", run: () => this.explode() },
      { icon: "\u{1F643}", label: "Flip gravity  (G)", run: () => this.flip() },
      { icon: "\u{1F300}", label: "Shake", run: () => this.shake() },
    ];
  }

  stop(): void {
    this.unsub?.();
    this.unsub = null;
    window.removeEventListener("keydown", this.onKey);
    if (this.engine) {
      Composite.clear(this.engine.world, false);
      Engine.clear(this.engine);
    }
    this.engine = null;
    this.pieces = [];
    this.catcher?.remove();
    this.catcher = null;
    this.journal.restore();
  }
}
