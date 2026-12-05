import { rand, s } from "../../core/dom";

export class Yarn {
  readonly el: HTMLElement;
  x: number;
  y: number;
  vx = rand(-250, 250);
  vy = 0;
  rot = 0;
  readonly r = 15;
  private onPointer = () => this.kick(rand(-1, 1) > 0 ? 1 : -1, 1);

  constructor(layer: HTMLElement, x: number, y: number, color = "#E5484D") {
    this.x = x;
    this.y = y;
    const r = this.r;
    const svg = s(
      "svg",
      { viewBox: "-24 -24 48 48", width: 48, height: 48, overflow: "visible" },
      s("path", { d: "M10,10 C22,16 18,30 30,30", fill: "none", stroke: color, "stroke-width": 2.4, "stroke-linecap": "round" }),
      s("circle", { cx: 0, cy: 0, r, fill: color, stroke: "#8E1F28", "stroke-width": 2.2 }),
      s(
        "g",
        { fill: "none", stroke: "#8E1F28", "stroke-width": 1.5, opacity: 0.75, "stroke-linecap": "round" },
        s("path", { d: "M-12,-8 Q0,-2 12,-9" }),
        s("path", { d: "M-14,0 Q0,7 14,-1" }),
        s("path", { d: "M-11,8 Q0,13 11,7" }),
        s("path", { d: "M-6,-13 Q2,0 -4,14" }),
        s("path", { d: "M5,-14 Q11,0 6,13" }),
      ),
      s("ellipse", { cx: -5, cy: -6, rx: 4, ry: 2.4, fill: "#fff", opacity: 0.35 }),
    );
    this.el = document.createElement("div");
    this.el.className = "yarn";
    this.el.appendChild(svg);
    this.el.addEventListener("pointerdown", this.onPointer);
    layer.appendChild(this.el);
    this.render();
  }

  kick(dir: number, power = 1): void {
    this.vx = dir * rand(380, 760) * power;
    this.vy = -rand(420, 820) * power;
  }

  get resting(): boolean {
    return Math.abs(this.vx) < 30 && Math.abs(this.vy) < 30;
  }

  update(dt: number): void {
    const floor = window.innerHeight - this.r - 2;
    const right = window.innerWidth - this.r;
    this.vy += 2200 * dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    if (this.y > floor) {
      this.y = floor;
      this.vy = Math.abs(this.vy) > 120 ? -this.vy * 0.5 : 0;
      this.vx *= Math.pow(0.25, dt);
    }
    if (this.x < this.r) {
      this.x = this.r;
      this.vx = Math.abs(this.vx) * 0.7;
    } else if (this.x > right) {
      this.x = right;
      this.vx = -Math.abs(this.vx) * 0.7;
    }
    this.rot += (this.vx * dt * 180) / (Math.PI * this.r);
    this.render();
  }

  private render(): void {
    this.el.style.transform = `translate(${this.x - 24}px, ${this.y - 24}px) rotate(${this.rot}deg)`;
  }

  destroy(): void {
    this.el.removeEventListener("pointerdown", this.onPointer);
    this.el.remove();
  }
}
