// Little particle effects: paw prints, hearts, zzz, dust puffs, claw marks.

import { h, pick, rand, s } from "./dom";

interface Particle {
  el: HTMLElement | SVGElement;
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravity: number;
  life: number;
  max: number;
  rot: number;
  vr: number;
  scale: number;
  grow: number;
  /** If set, the particle is pinned to the document and scrolls with it. */
  doc: boolean;
  /** Fade over its life. Persistent particles have Infinity life. */
  fade: boolean;
}

export class FX {
  private parts: Particle[] = [];

  constructor(private layer: HTMLElement) {}

  private add(el: HTMLElement | SVGElement, x: number, y: number, o: Partial<Particle> = {}): Particle {
    el.style.position = "absolute";
    el.style.left = "0";
    el.style.top = "0";
    el.style.pointerEvents = "none";
    el.style.willChange = "transform, opacity";
    this.layer.appendChild(el);
    const p: Particle = {
      el, x, y, vx: 0, vy: 0, gravity: 0, life: 1, max: 1, rot: 0, vr: 0,
      scale: 1, grow: 0, doc: false, fade: true, ...o,
    };
    if (o.life !== undefined && o.max === undefined) p.max = o.life;
    this.parts.push(p);
    this.render(p);
    return p;
  }

  private render(p: Particle): void {
    const ox = p.doc ? -window.scrollX : 0;
    const oy = p.doc ? -window.scrollY : 0;
    p.el.style.transform = `translate(${p.x + ox}px, ${p.y + oy}px) translate(-50%, -50%) rotate(${p.rot}deg) scale(${p.scale})`;
    if (p.fade && Number.isFinite(p.max)) {
      const t = p.life / p.max;
      p.el.style.opacity = String(Math.min(1, t * 2.2));
    }
  }

  update(dt: number): void {
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i];
      p.life -= dt;
      if (p.life <= 0) {
        p.el.remove();
        this.parts.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
      p.scale += p.grow * dt;
      this.render(p);
    }
  }

  paw(x: number, y: number, dir: number, color = "rgba(74,36,16,0.28)"): void {
    const svg = s(
      "svg",
      { viewBox: "-12 -12 24 24", width: 14, height: 14 },
      s("ellipse", { cx: 0, cy: 3, rx: 5.2, ry: 4.4, fill: color }),
      s("ellipse", { cx: -6, cy: -3, rx: 2.3, ry: 2.8, fill: color }),
      s("ellipse", { cx: -2, cy: -6.5, rx: 2.3, ry: 2.8, fill: color }),
      s("ellipse", { cx: 2.5, cy: -6.5, rx: 2.3, ry: 2.8, fill: color }),
      s("ellipse", { cx: 6.5, cy: -3, rx: 2.3, ry: 2.8, fill: color }),
    );
    this.add(svg, x + window.scrollX, y + window.scrollY, { life: 3.2, rot: dir > 0 ? 90 : -90, doc: true });
  }

  hearts(x: number, y: number, n = 5): void {
    for (let i = 0; i < n; i++) {
      const el = h("div", { class: "heart" }, "❤");
      this.add(el, x + rand(-18, 18), y + rand(-10, 6), {
        life: rand(1.1, 1.7), vx: rand(-40, 40), vy: rand(-140, -80), rot: rand(-25, 25), vr: rand(-60, 60),
        scale: rand(0.7, 1.2),
      });
    }
  }

  zzz(x: number, y: number): void {
    const el = h("div", { class: "zzz" }, "z");
    this.add(el, x, y, { life: 2.4, vx: rand(10, 26), vy: -26, vr: rand(-20, 20), scale: 0.6, grow: 0.45 });
  }

  bang(x: number, y: number, text = "!"): void {
    const el = h("div", { class: "bang" }, text);
    this.add(el, x, y, { life: 0.9, vy: -30, scale: 0.6, grow: 0.9 });
  }

  puff(x: number, y: number, n = 6): void {
    for (let i = 0; i < n; i++) {
      const el = h("div", { class: "puff" });
      const a = Math.PI + (i / (n - 1)) * Math.PI;
      this.add(el, x, y - 4, {
        life: rand(0.35, 0.6), vx: Math.cos(a) * rand(50, 120), vy: Math.sin(a) * rand(10, 50) - 10,
        scale: rand(0.5, 0.9), grow: 1.4,
      });
    }
  }

  sparkle(x: number, y: number): void {
    const el = h("div", { class: "sparkle" }, pick(["\u2726", "\u2727", "\u2605", "\u2736"]));
    el.style.color = pick(["#ffff66", "#ff66ff", "#66ffff", "#ffffff"]);
    this.add(el, x, y, { life: 0.8, vx: rand(-20, 20), vy: rand(20, 70), vr: rand(-240, 240), grow: -0.7 });
  }

  /** Three claw slashes that stay on the page (they scroll with it). */
  scratch(x: number, y: number): void {
    const svg = s(
      "svg",
      { viewBox: "0 0 60 70", width: 60, height: 70 },
      ...[0, 1, 2].map((i) =>
        s("path", {
          d: `M${10 + i * 14},6 Q${16 + i * 14},34 ${8 + i * 14},64`,
          fill: "none",
          stroke: "#7a2c14",
          "stroke-width": 4.5,
          "stroke-linecap": "round",
          opacity: 0.85,
        }),
      ),
      ...[0, 1, 2].map((i) =>
        s("path", {
          d: `M${12 + i * 14},10 Q${17 + i * 14},34 ${10 + i * 14},58`,
          fill: "none",
          stroke: "#fff",
          "stroke-width": 1.4,
          "stroke-linecap": "round",
          opacity: 0.6,
        }),
      ),
    );
    this.add(svg, x + window.scrollX, y + window.scrollY, {
      life: Infinity, max: Infinity, doc: true, fade: false, rot: rand(-18, 18),
    });
  }

  clear(): void {
    for (const p of this.parts) p.el.remove();
    this.parts = [];
  }
}
