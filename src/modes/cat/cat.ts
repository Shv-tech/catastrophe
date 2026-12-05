// The cat's body and brain. Behaviour is written as generator "scripts":
// each `yield` waits one frame, so plans read top to bottom like a story
// ("walk over, tap it twice, stare at you, knock it off the edge").

import { chance, clamp, lerp, pick, rand, randInt, weighted } from "../../core/dom";
import type { FX } from "../../core/fx";
import type { Flyers } from "../../core/flyers";
import type { Sound } from "../../core/sound";
import { CatRig, FOOT_X, FOOT_Y, VIEW_H, VIEW_W, basePose, type Palette, type Pose } from "./rig";
import type { Yarn } from "./yarn";

type Script = Generator<undefined, void, unknown>;

export interface CatWorld {
  layer: HTMLElement;
  fx: FX;
  flyers: Flyers;
  sound: Sound;
  mouse: { x: number; y: number; t: number };
  yarns: Yarn[];
  targets(): HTMLElement[];
}

interface Anchor {
  el: HTMLElement;
  dx: number;
  edge: "top" | "bottom";
}

type Plan = "knock" | "sleep" | "groom" | "zoomies" | "scratch" | "pounce" | "yarn" | "wander" | "loaf";

export class Cat {
  readonly el: HTMLElement;
  private rig: CatRig;
  /** Pixels per SVG unit. */
  readonly k: number;
  x: number;
  y: number;
  private vx = 0;
  private vy = 0;
  dir = 1;
  private tilt = 0;
  private anchor: Anchor | null = null;
  private pose: Pose = basePose();
  private time = 0;
  private dt = 0;
  private script: Script | null = null;
  private blinkIn = rand(1.5, 4);
  private blinking = 0;
  private firstPlan = true;
  private lastPlan: Plan | null = null;
  private drag: { id: number; sx: number; sy: number; px: number; py: number; vx: number; vy: number; lifted: boolean } | null = null;
  private dead = false;

  constructor(private world: CatWorld, palette: Palette, size = 1, fromLeft = true) {
    this.k = 0.82 * size;
    this.rig = new CatRig(palette);
    this.el = document.createElement("div");
    this.el.className = "cat";
    this.el.style.width = `${VIEW_W * this.k}px`;
    this.el.style.height = `${VIEW_H * this.k}px`;
    this.el.style.transformOrigin = `${FOOT_X * this.k}px ${FOOT_Y * this.k}px`;
    this.rig.svg.setAttribute("width", "100%");
    this.rig.svg.setAttribute("height", "100%");
    this.el.appendChild(this.rig.svg);
    world.layer.appendChild(this.el);

    this.x = fromLeft ? -90 * this.k : window.innerWidth + 90 * this.k;
    this.y = this.floor();
    this.dir = fromLeft ? 1 : -1;
    this.script = this.enter();

    this.el.addEventListener("pointerdown", this.onDown);
    this.el.addEventListener("pointermove", this.onMove);
    this.el.addEventListener("pointerup", this.onUp);
    this.el.addEventListener("pointercancel", this.onUp);
    this.render();
  }

  // ------------------------------------------------------------------ frame

  update(dt: number): void {
    if (this.dead) return;
    this.dt = dt;
    this.time += dt;
    this.followAnchor();
    if (!this.script) this.script = this.brain();
    const r = this.script.next();
    if (r.done) this.script = null;
    this.updateBlink(dt);
    this.render();
  }

  private render(): void {
    const tx = this.x - FOOT_X * this.k;
    const ty = this.y - FOOT_Y * this.k;
    this.el.style.transform = `translate(${tx}px, ${ty}px) scaleX(${this.dir}) rotate(${this.tilt}deg)`;
    const pose = { ...this.pose };
    if (this.blinking > 0 && (pose.eyes === "open" || pose.eyes === "wide")) pose.eyes = "closed";
    this.rig.apply(pose);
  }

  private updateBlink(dt: number): void {
    if (this.blinking > 0) {
      this.blinking -= dt;
      return;
    }
    this.blinkIn -= dt;
    if (this.blinkIn <= 0) {
      this.blinking = 0.12;
      this.blinkIn = chance(0.2) ? 0.25 : rand(2, 5);
    }
  }

  // --------------------------------------------------------------- helpers

  private floor(): number {
    return window.innerHeight - 3;
  }

  private get reach(): number {
    return 60 * this.k;
  }

  private face(dir: number): void {
    if (dir !== 0) this.dir = dir > 0 ? 1 : -1;
  }

  private lookAtMouse(p: Pose): void {
    const m = this.world.mouse;
    const fresh = performance.now() - m.t < 5000;
    if (!fresh) {
      p.look = Math.sin(this.time * 0.7) * 0.4;
      p.lookY = 0;
      return;
    }
    p.look = clamp(((m.x - this.x) / 220) * this.dir, -1, 1);
    p.lookY = clamp((m.y - (this.y - 70 * this.k)) / 260, -1, 1);
  }

  private followAnchor(): void {
    if (!this.anchor) return;
    const a = this.anchor;
    // A wobbling element's box jitters; hold still until it settles.
    if (this.world.flyers.isWobbling(a.el)) return;
    const ok = a.el.isConnected && !this.world.flyers.isTaken(a.el);
    const r = a.el.getBoundingClientRect();
    const onScreen = r.width > 0 && r.top < window.innerHeight - 10 && r.bottom > 40;
    if (!ok || !onScreen) {
      this.anchor = null;
      if (!this.drag?.lifted) this.script = this.fall();
      return;
    }
    this.x = r.left + a.dx;
    this.y = a.edge === "top" ? r.top : r.bottom;
  }

  private onSurface(): boolean {
    return this.anchor !== null || this.y >= this.floor() - 2;
  }

  private pickTarget(filter: (el: HTMLElement, r: DOMRect) => boolean): HTMLElement | null {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const list = this.world.targets().filter((el) => {
      if (this.world.flyers.isTaken(el)) return false;
      const r = el.getBoundingClientRect();
      if (r.width < 14 || r.height < 10) return false;
      if (r.top < 70 || r.bottom > vh - 30 || r.left < 0 || r.right > vw) return false;
      return filter(el, r);
    });
    if (!list.length) return null;
    // Prefer things near the cat, with some randomness.
    list.sort((a, b) => {
      const ra = a.getBoundingClientRect();
      const rb = b.getBoundingClientRect();
      const da = Math.hypot(ra.left + ra.width / 2 - this.x, ra.bottom - this.y);
      const db = Math.hypot(rb.left + rb.width / 2 - this.x, rb.bottom - this.y);
      return da - db;
    });
    return list[Math.min(list.length - 1, randInt(0, Math.min(5, list.length - 1)))];
  }

  // ----------------------------------------------------------- primitives

  private *wait(seconds: number, poseFn: (t: number) => Partial<Pose> = () => ({})): Script {
    let t = 0;
    while (t < seconds) {
      t += this.dt;
      const p = { ...basePose(), ...poseFn(t) };
      if (p.form === "stand" || p.form === "sit") this.lookAtMouse(p);
      this.pose = p;
      yield;
    }
  }

  private idle = (t: number): Partial<Pose> => ({
    tail: Math.sin(this.time * 1.6) * 12 + 4,
    head: Math.sin(t * 1.3) * 3,
  });

  private *walkTo(targetX: number, run = false): Script {
    const speed = (run ? 560 : 150) * this.k;
    const freq = run ? 3.4 : 1.7;
    const amp = run ? 40 : 24;
    let printDist = 0;
    targetX = clamp(targetX, 24, window.innerWidth - 24);
    if (this.anchor?.edge === "top") {
      const r = this.anchor.el.getBoundingClientRect();
      targetX = clamp(targetX, r.left + 12, r.right - 12);
    }
    let guard = 0;
    while (Math.abs(targetX - this.x) > 3 && guard++ < 1200) {
      const d = Math.sign(targetX - this.x);
      this.face(d);
      const step = Math.min(Math.abs(targetX - this.x), speed * this.dt);
      if (this.anchor) this.anchor.dx += d * step;
      else this.x += d * step;
      printDist += step;
      if (printDist > (run ? 26 : 34) * this.k) {
        printDist = 0;
        this.world.fx.paw(this.x + rand(-4, 4), this.y - 2, this.dir);
      }
      const ph = this.time * freq * Math.PI * 2;
      const sw = Math.sin(ph);
      this.pose = {
        ...basePose(),
        legs: [sw * amp, -sw * amp, -sw * amp, sw * amp],
        bodyY: -Math.abs(Math.cos(ph)) * (run ? 3 : 1.5),
        tail: run ? -30 + sw * 6 : 6 + Math.sin(this.time * 2) * 10,
        head: run ? 4 : sw * 1.5,
        eyes: run ? "wide" : "open",
        look: run ? 1 : 0.6,
      };
      this.tilt = run ? Math.sin(ph * 2) * 2 : 0;
      yield;
    }
    this.tilt = 0;
  }

  private *jumpTo(tx: number, ty: number, anchor: Anchor | null = null): Script {
    // crouch
    yield* this.wait(0.14, () => ({ bodyY: 4, legs: [14, -14, 14, -14], tail: -10, head: 4 }));
    this.anchor = null;
    const x0 = this.x;
    const y0 = this.y;
    this.face(tx - x0);
    const dist = Math.hypot(tx - x0, ty - y0);
    const dur = clamp(dist / 900, 0.32, 0.75);
    const peak = Math.min(y0, ty) - clamp(dist * 0.25, 40, 140);
    let t = 0;
    while (t < 1) {
      t = Math.min(1, t + this.dt / dur);
      let ex = tx;
      let ey = ty;
      if (anchor) {
        const r = anchor.el.getBoundingClientRect();
        ex = r.left + anchor.dx;
        ey = anchor.edge === "top" ? r.top : r.bottom;
      }
      const mid = (y0 + ey) / 2;
      const H = mid - peak;
      this.x = lerp(x0, ex, t);
      this.y = lerp(y0, ey, t) - 4 * H * t * (1 - t);
      const rising = t < 0.5;
      this.pose = {
        ...basePose(),
        legs: rising ? [44, -48, 44, -48] : [20, -28, 24, -34],
        tail: rising ? -40 : -10,
        eyes: "wide",
        head: rising ? -6 : 6,
      };
      this.tilt = rising ? -12 : 10;
      yield;
    }
    this.tilt = 0;
    if (anchor && anchor.el.isConnected && !this.world.flyers.isTaken(anchor.el)) {
      this.anchor = anchor;
      this.followAnchor();
    }
    this.world.fx.puff(this.x, this.y, 5);
    yield* this.wait(0.12, () => ({ bodyY: 3.5, legs: [10, -10, 10, -10] }));
  }

  private *fall(): Script {
    this.anchor = null;
    while (this.y < this.floor()) {
      this.vy += 2600 * this.dt;
      this.x = clamp(this.x + this.vx * this.dt, 20, window.innerWidth - 20);
      this.y = Math.min(this.floor(), this.y + this.vy * this.dt);
      this.vx *= Math.pow(0.6, this.dt);
      this.pose = { ...basePose(), legs: [30, -30, 30, -30], eyes: "wide", mouth: "open", tail: -40 };
      this.tilt = clamp(this.vx * 0.02, -20, 20);
      yield;
    }
    const impact = this.vy;
    this.vx = 0;
    this.vy = 0;
    this.tilt = 0;
    this.world.fx.puff(this.x, this.y, 7);
    if (impact > 900) this.world.sound.thud(0.6);
    yield* this.wait(0.22, () => ({ bodyY: 5, legs: [16, -16, 16, -16], eyes: "closed" }));
    if (impact > 1400) yield* this.wait(0.5, () => ({ form: "sit", eyes: "closed", head: Math.sin(this.time * 30) * 6 }));
  }

  private *getDown(): Script {
    if (this.onSurface() && !this.anchor) return;
    const tx = clamp(this.x + this.dir * rand(40, 120), 30, window.innerWidth - 30);
    yield* this.jumpTo(tx, this.floor());
  }

  private *swat(onHit: () => void): Script {
    let t = 0;
    let hit = false;
    while (t < 0.34) {
      t += this.dt;
      const u = t / 0.34;
      // wind up, strike, recover
      const a = u < 0.4 ? lerp(0, -115, u / 0.4) : u < 0.6 ? lerp(-115, -62, (u - 0.4) / 0.2) : lerp(-62, 0, (u - 0.6) / 0.4);
      if (!hit && u >= 0.5) {
        hit = true;
        onHit();
      }
      this.pose = { ...basePose(), legs: [0, -6, 6, a], head: u < 0.5 ? -4 : 4, tail: 20, eyes: u > 0.4 && u < 0.7 ? "wide" : "open", look: 1 };
      yield;
    }
  }

  // ---------------------------------------------------------------- plans

  private *enter(): Script {
    yield* this.walkTo(rand(window.innerWidth * 0.25, window.innerWidth * 0.6));
    this.world.sound.meow(1.05);
    yield* this.wait(0.9, (t) => ({ form: "sit", mouth: t < 0.45 ? "open" : "closed", tail: Math.sin(this.time * 2) * 10 }));
  }

  private *brain(): Script {
    if (!this.onSurface()) yield* this.getDown();
    let plan: Plan;
    if (this.firstPlan) {
      plan = "knock";
      this.firstPlan = false;
    } else if (this.world.yarns.length && chance(0.7)) {
      plan = "yarn";
    } else {
      const fresh = performance.now() - this.world.mouse.t < 3000;
      plan = weighted<Plan>([
        ["knock", 40],
        ["zoomies", 10],
        ["sleep", 8],
        ["groom", 8],
        ["scratch", 10],
        ["pounce", fresh ? 12 : 0],
        ["wander", 6],
        ["loaf", 4],
      ]);
      if (plan === this.lastPlan && plan !== "knock") plan = "knock";
    }
    this.lastPlan = plan;
    switch (plan) {
      case "knock": yield* this.knock(); break;
      case "sleep": yield* this.sleep(); break;
      case "groom": yield* this.groom(); break;
      case "zoomies": yield* this.zoomies(); break;
      case "scratch": yield* this.scratch(); break;
      case "pounce": yield* this.pounce(); break;
      case "yarn": yield* this.chaseYarn(); break;
      case "loaf": yield* this.loafAround(); break;
      default: yield* this.wander();
    }
  }

  /** The signature move: walk up to something, stare at you, push it off. */
  private *knock(): Script {
    const el = this.pickTarget((_, r) => r.width < window.innerWidth * 0.7 && r.height < window.innerHeight * 0.55);
    if (!el) {
      yield* this.wander();
      return;
    }
    let r = el.getBoundingClientRect();
    const fromLeft = this.x < r.left + r.width / 2;
    const anchorDx = fromLeft ? -this.reach : r.width + this.reach;
    const sx = r.left + anchorDx;
    const level = r.bottom;
    if (this.anchor?.el === el && this.anchor.edge === "bottom") {
      yield* this.walkTo(sx);
    } else if (!this.anchor && Math.abs(this.y - level) < 4) {
      yield* this.walkTo(sx);
      this.anchor = { el, dx: anchorDx, edge: "bottom" };
    } else {
      yield* this.jumpTo(sx, level, { el, dx: anchorDx, edge: "bottom" });
    }
    if (this.world.flyers.isTaken(el)) return;
    const dir = fromLeft ? 1 : -1;
    this.face(dir);
    yield* this.wait(rand(0.25, 0.5), this.idle);
    const taps = randInt(1, 3);
    for (let i = 0; i < taps; i++) {
      yield* this.swat(() => {
        this.world.flyers.wobble(el, 4 + i * 2);
        this.world.sound.pop();
      });
      // the stare
      yield* this.wait(rand(0.35, 0.8), (t) => ({ ...this.idle(t), look: 0, head: -6, eyes: i === taps - 1 ? "happy" : "open" }));
    }
    if (this.world.flyers.isTaken(el)) return;
    yield* this.swat(() => {
      // Detach before launch so the cat does not ride the element away.
      if (this.anchor?.el === el) this.anchor = null;
      r = el.getBoundingClientRect();
      this.world.flyers.launch(el, dir * rand(280, 560), -rand(380, 700), dir * rand(220, 620), () =>
        this.world.sound.thud(0.8),
      );
      this.world.sound.pop();
      this.world.fx.bang(r.left + r.width / 2, r.top - 10, pick(["!", "!!", "?!"]));
    });
    yield* this.wait(rand(0.8, 1.3), (t) => ({ form: "sit", eyes: "happy", tail: Math.sin(this.time * 3) * 14, head: Math.sin(t * 2) * 4 }));
    if (this.y < this.floor() - 2 && !this.anchor && chance(0.5)) yield* this.getDown();
    else if (this.y < this.floor() - 2 && !this.anchor) {
      // Hop onto something nearby instead of the floor, if there is something.
      const next = this.pickTarget((_, rr) => rr.width > 60 && rr.top > 80);
      if (next) {
        const nr = next.getBoundingClientRect();
        const dx = clamp(this.x - nr.left, 10, nr.width - 10);
        yield* this.jumpTo(nr.left + dx, nr.top, { el: next, dx, edge: "top" });
      } else yield* this.getDown();
    }
  }

  private *wander(): Script {
    yield* this.walkTo(this.x + rand(-260, 260));
    yield* this.wait(rand(0.6, 1.4), this.idle);
  }

  private *loafAround(): Script {
    yield* this.wait(rand(1.5, 3), (t) => ({ form: "sit", tail: Math.sin(this.time * 1.4) * 10, head: Math.sin(t) * 4 }));
  }

  private *groom(): Script {
    yield* this.wait(0.6, () => ({ form: "sit" }));
    yield* this.wait(rand(1.8, 2.8), (t) => ({
      form: "sit",
      arm: 150 + Math.sin(t * 9) * 12,
      head: -8 + Math.sin(t * 9) * 4,
      eyes: "closed",
      tail: Math.sin(this.time * 2) * 8,
    }));
    yield* this.wait(0.7, () => ({ form: "sit", eyes: "happy" }));
  }

  /** Climbs on top of something you are reading and falls asleep on it. */
  private *sleep(): Script {
    const el = this.pickTarget((_, r) => r.width > 130 * this.k && r.top > 110 && r.height > 14);
    if (el) {
      const r = el.getBoundingClientRect();
      const dx = clamp(rand(0.25, 0.75) * r.width, 50 * this.k, r.width - 50 * this.k);
      yield* this.jumpTo(r.left + dx, r.top, { el, dx, edge: "top" });
    }
    yield* this.wait(0.5, () => ({ form: "sit" }));
    let z = 0;
    const dur = rand(6, 10);
    let t = 0;
    while (t < dur) {
      t += this.dt;
      z -= this.dt;
      if (z <= 0) {
        z = 1.3;
        this.world.fx.zzz(this.x + this.dir * 34 * this.k, this.y - 34 * this.k);
      }
      this.pose = { ...basePose(), form: "loaf", eyes: "closed", breathe: (Math.sin(t * 2.2) + 1) / 2, tail: Math.sin(t * 0.8) * 10 };
      yield;
    }
    // stretch
    yield* this.wait(0.8, () => ({ legs: [10, -40, 10, -40], bodyY: 3, head: 10, eyes: "closed", tail: 30 }));
    this.world.sound.meow(0.9);
    yield* this.wait(0.4, () => ({ mouth: "open", eyes: "happy" }));
  }

  private *zoomies(): Script {
    if (this.anchor) yield* this.getDown();
    this.world.sound.meow(1.3);
    const n = randInt(3, 6);
    for (let i = 0; i < n; i++) {
      const tx = chance(0.5) ? rand(30, window.innerWidth * 0.3) : rand(window.innerWidth * 0.7, window.innerWidth - 30);
      if (chance(0.25)) {
        const el = this.pickTarget((_, r) => r.width > 80 && r.top > window.innerHeight * 0.4);
        if (el) {
          const r = el.getBoundingClientRect();
          const dx = rand(10, r.width - 10);
          yield* this.jumpTo(r.left + dx, r.top, { el, dx, edge: "top" });
          yield* this.walkTo(this.x + rand(-200, 200), true);
          yield* this.getDown();
          continue;
        }
      }
      yield* this.walkTo(tx, true);
    }
    yield* this.wait(0.8, () => ({ form: "sit", eyes: "wide", tail: Math.sin(this.time * 12) * 20 }));
  }

  private *scratch(): Script {
    const el = this.pickTarget((_, r) => r.height > 26 && r.width > 40);
    if (!el) {
      yield* this.groom();
      return;
    }
    const r0 = el.getBoundingClientRect();
    const fromLeft = this.x < r0.left + r0.width / 2;
    const dx = fromLeft ? -34 * this.k : r0.width + 34 * this.k;
    yield* this.jumpTo(r0.left + dx, r0.bottom, { el, dx, edge: "bottom" });
    if (this.world.flyers.isTaken(el)) return;
    this.face(fromLeft ? 1 : -1);
    let t = 0;
    let mark = 0.25;
    while (t < 2) {
      t += this.dt;
      mark -= this.dt;
      const up = Math.min(1, t / 0.25);
      this.tilt = -62 * up;
      const sw = Math.sin(t * 26);
      this.pose = {
        ...basePose(),
        legs: [55 * up, -110 + sw * 30, 55 * up, -110 - sw * 30],
        head: 50 * up,
        headY: 0,
        tail: 30,
        eyes: "happy",
        mouth: "open",
      };
      if (mark <= 0 && !this.world.flyers.isTaken(el)) {
        mark = 0.55;
        const r = el.getBoundingClientRect();
        const edge = fromLeft ? r.left + 18 : r.right - 18;
        this.world.fx.scratch(edge + rand(-10, 10), clamp(this.y - 70 * this.k + rand(-20, 10), r.top + 20, r.bottom - 20));
        this.world.flyers.wobble(el, 3);
        this.world.sound.thud(0.25);
      }
      yield;
    }
    this.tilt = 0;
    yield* this.wait(0.5, () => ({ form: "sit", eyes: "happy" }));
  }

  private *pounce(): Script {
    const m = this.world.mouse;
    if (this.anchor) yield* this.getDown();
    const side = this.x < m.x ? -1 : 1;
    yield* this.walkTo(m.x + side * rand(170, 240));
    this.face(m.x - this.x);
    // butt wiggle
    yield* this.wait(rand(0.8, 1.4), (t) => ({
      bodyY: 5,
      legs: [18, -20, 18, -20],
      tail: Math.sin(t * 22) * 18,
      head: 8,
      eyes: "wide",
      look: 1,
    }));
    const tx = clamp(m.x, 20, window.innerWidth - 20);
    const ty = clamp(m.y + 20, 80, this.floor());
    yield* this.jumpTo(tx, ty);
    this.world.fx.bang(this.x, this.y - 80 * this.k, "!");
    this.world.sound.meow(1.2);
    if (this.y < this.floor() - 2) yield* this.fall();
    yield* this.wait(0.6, () => ({ form: "sit", eyes: "happy" }));
  }

  private *chaseYarn(): Script {
    if (this.anchor) yield* this.getDown();
    for (let i = 0; i < 5; i++) {
      const yarn = pick(this.world.yarns);
      if (!yarn) return;
      let guard = 0;
      // run until the yarn is within paw reach
      while (Math.abs(yarn.x - (this.x + this.dir * this.reach * 0.8)) > 20 && guard++ < 400) {
        const tx = yarn.x - Math.sign(yarn.x - this.x) * this.reach * 0.8;
        const before = this.x;
        yield* this.stepToward(tx, true);
        if (Math.abs(before - this.x) < 0.01) break;
      }
      this.face(yarn.x - this.x);
      if (yarn.y > this.floor() - 120) {
        yield* this.swat(() => {
          yarn.kick(this.dir, rand(0.7, 1.2));
          this.world.sound.pop();
        });
      }
      yield* this.wait(rand(0.1, 0.4), () => ({ eyes: "wide", tail: Math.sin(this.time * 14) * 16 }));
    }
  }

  /** One frame of walking, for chasing moving things. */
  private *stepToward(tx: number, run: boolean): Script {
    const d = Math.sign(tx - this.x);
    this.face(d);
    const speed = (run ? 520 : 150) * this.k;
    this.x = clamp(this.x + d * Math.min(Math.abs(tx - this.x), speed * this.dt), 20, window.innerWidth - 20);
    const ph = this.time * (run ? 3.4 : 1.7) * Math.PI * 2;
    const sw = Math.sin(ph);
    const amp = run ? 40 : 24;
    this.pose = { ...basePose(), legs: [sw * amp, -sw * amp, -sw * amp, sw * amp], bodyY: -Math.abs(Math.cos(ph)) * 3, tail: -25, eyes: "wide", look: 1 };
    yield;
  }

  // ---------------------------------------------------------- interaction

  private *pet(): Script {
    this.world.sound.meow(rand(0.95, 1.15));
    this.world.fx.hearts(this.x + this.dir * 30 * this.k, this.y - 90 * this.k, 6);
    yield* this.wait(1.6, (t) => ({
      form: "sit",
      eyes: "happy",
      mouth: t < 0.35 ? "open" : "closed",
      head: Math.sin(t * 40) * 1.2 - 6,
      tail: Math.sin(this.time * 3) * 16,
    }));
  }

  private *held(): Script {
    for (;;) {
      const d = this.drag;
      const swing = clamp((d?.vx ?? 0) * -0.015, -22, 22);
      this.tilt = lerp(this.tilt, -72 + swing, 0.25);
      const sway = Math.sin(this.time * 5) * 7;
      // legs hang straight down in world space, whatever the body angle
      const down = -this.tilt;
      this.pose = {
        ...basePose(),
        legs: [down + sway, down - sway * 0.6, down - sway, down + sway * 0.6],
        tail: 95 + Math.sin(this.time * 4) * 8,
        head: -this.tilt - 8,
        eyes: "wide",
        mouth: Math.sin(this.time * 2.2) > 0.7 ? "open" : "closed",
      };
      if (d) {
        // Keep the scruff (back of the neck) under the pointer.
        const th = (this.tilt * Math.PI) / 180;
        const sx = 26;
        const sy = -62;
        const rx = sx * Math.cos(th) - sy * Math.sin(th);
        const ry = sx * Math.sin(th) + sy * Math.cos(th);
        this.x = d.px - this.dir * rx * this.k;
        this.y = d.py - ry * this.k;
      }
      yield;
    }
  }

  private onDown = (e: PointerEvent): void => {
    e.preventDefault();
    e.stopPropagation();
    this.el.setPointerCapture(e.pointerId);
    this.drag = { id: e.pointerId, sx: e.clientX, sy: e.clientY, px: e.clientX, py: e.clientY, vx: 0, vy: 0, lifted: false };
  };

  private onMove = (e: PointerEvent): void => {
    const d = this.drag;
    if (!d || d.id !== e.pointerId) return;
    const ddx = e.clientX - d.px;
    const ddy = e.clientY - d.py;
    d.vx = lerp(d.vx, ddx / Math.max(this.dt, 1 / 120), 0.5);
    d.vy = lerp(d.vy, ddy / Math.max(this.dt, 1 / 120), 0.5);
    d.px = e.clientX;
    d.py = e.clientY;
    if (!d.lifted && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) > 6) {
      d.lifted = true;
      this.anchor = null;
      this.el.classList.add("held");
      this.world.sound.meow(1.25);
      this.script = this.held();
    }
  };

  private onUp = (e: PointerEvent): void => {
    const d = this.drag;
    if (!d || d.id !== e.pointerId) return;
    this.drag = null;
    this.el.classList.remove("held");
    if (d.lifted) {
      this.vx = clamp(d.vx, -1800, 1800);
      this.vy = clamp(d.vy, -1800, 1800);
      this.script = this.fall();
    } else {
      this.script = this.pet();
    }
  };

  destroy(): void {
    this.dead = true;
    this.el.removeEventListener("pointerdown", this.onDown);
    this.el.removeEventListener("pointermove", this.onMove);
    this.el.removeEventListener("pointerup", this.onUp);
    this.el.removeEventListener("pointercancel", this.onUp);
    this.el.remove();
  }
}
