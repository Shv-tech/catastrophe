// Moves real page elements with simple ballistic physics, using transforms
// only, so the page layout underneath never changes.

import type { Journal } from "./journal";

interface Flyer {
  el: HTMLElement;
  startTop: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vr: number;
  onGone?: () => void;
}

interface Wobble {
  el: HTMLElement;
  t: number;
  amp: number;
  base: string;
}

export class Flyers {
  private flying: Flyer[] = [];
  private wobbles: Wobble[] = [];
  private gone = new WeakSet<Element>();
  readonly gravity = 2600;

  constructor(private journal: Journal) {}

  isTaken(el: Element): boolean {
    return this.gone.has(el) || this.flying.some((f) => f.el === el);
  }

  launch(el: HTMLElement, vx: number, vy: number, vr: number, onGone?: () => void): void {
    if (this.isTaken(el)) return;
    this.wobbles = this.wobbles.filter((w) => w.el !== el);
    this.journal.prepareForMotion(el);
    this.journal.unclip(el);
    this.journal.set(el, "position", getComputedStyle(el).position === "static" ? "relative" : getComputedStyle(el).position);
    this.journal.set(el, "z-index", "2147483000");
    this.flying.push({ el, startTop: el.getBoundingClientRect().top, x: 0, y: 0, vx, vy, rot: 0, vr, onGone });
  }

  isWobbling(el: Element): boolean {
    return this.wobbles.some((w) => w.el === el);
  }

  /** A quick "it got hit" shake without launching. */
  wobble(el: HTMLElement, amp = 6): void {
    if (this.isTaken(el)) return;
    this.journal.prepareForMotion(el);
    const existing = this.wobbles.find((w) => w.el === el);
    if (existing) {
      existing.t = 0;
      existing.amp = amp;
      return;
    }
    this.wobbles.push({ el, t: 0, amp, base: "" });
  }

  update(dt: number): void {
    const vh = window.innerHeight;
    for (let i = this.flying.length - 1; i >= 0; i--) {
      const f = this.flying[i];
      f.vy += this.gravity * dt;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.rot += f.vr * dt;
      this.journal.set(f.el, "transform", `translate(${f.x}px, ${f.y}px) rotate(${f.rot}deg)`);
      if (f.startTop + f.y > vh + 160) {
        this.journal.set(f.el, "visibility", "hidden");
        this.gone.add(f.el);
        this.flying.splice(i, 1);
        f.onGone?.();
      }
    }
    for (let i = this.wobbles.length - 1; i >= 0; i--) {
      const w = this.wobbles[i];
      w.t += dt;
      const decay = Math.max(0, 1 - w.t / 0.45);
      const a = Math.sin(w.t * 48) * w.amp * decay;
      this.journal.set(w.el, "transform", `rotate(${a}deg) translateX(${a * 0.6}px)`);
      if (decay <= 0) {
        this.journal.set(w.el, "transform", "none");
        this.wobbles.splice(i, 1);
      }
    }
  }

  get busy(): boolean {
    return this.flying.length > 0;
  }
}
