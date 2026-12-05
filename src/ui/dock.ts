import { h, s } from "../core/dom";
import type { Mode, ModeExtra } from "../modes/types";

export interface DockHandlers {
  toggle(id: string): void;
  reset(): void;
  close(): void;
  toggleSound(): boolean;
}

function brandMark(): SVGElement {
  return s(
    "svg",
    { viewBox: "-26 -34 52 58" },
    s("path", { d: "M-20,-6 L-16,-31 L-2,-19 Z", fill: "#F6A243", stroke: "#4A2410", "stroke-width": 2.6, "stroke-linejoin": "round" }),
    s("path", { d: "M20,-6 L16,-31 L2,-19 Z", fill: "#F6A243", stroke: "#4A2410", "stroke-width": 2.6, "stroke-linejoin": "round" }),
    s("ellipse", { cx: 0, cy: 0, rx: 22.5, ry: 20.5, fill: "#F6A243", stroke: "#4A2410", "stroke-width": 2.6 }),
    s("ellipse", { cx: 0, cy: 10, rx: 10.5, ry: 7.2, fill: "#FFE9CF" }),
    s("ellipse", { cx: -8, cy: 1, rx: 4.3, ry: 5, fill: "#2A170C" }),
    s("ellipse", { cx: 8, cy: 1, rx: 4.3, ry: 5, fill: "#2A170C" }),
    s("circle", { cx: -6.6, cy: -0.8, r: 1.7, fill: "#fff" }),
    s("circle", { cx: 9.4, cy: -0.8, r: 1.7, fill: "#fff" }),
    s("path", { d: "M-2.8,6.2 L2.8,6.2 L0,9.6 Z", fill: "#F59BA6" }),
  );
}

export class Dock {
  private wrap: HTMLElement;
  private hintEl: HTMLElement;
  private buttons = new Map<string, HTMLButtonElement>();
  private extrasEl: HTMLElement;
  private soundBtn: HTMLButtonElement;
  private hintTimer = 0;

  constructor(layer: HTMLElement, modes: Mode[], on: DockHandlers) {
    this.hintEl = h("div", { class: "hint", role: "status" });
    this.extrasEl = h("div", { class: "extras" });
    const dock = h("div", { class: "dock", role: "toolbar", "aria-label": "catastrophe" });
    dock.append(h("div", { class: "brand" }, brandMark(), h("span", {}, "catastrophe")));

    modes.forEach((m, i) => {
      const b = this.button(m.icon, `${m.label}  (${i + 1})`, () => on.toggle(m.id));
      b.setAttribute("aria-pressed", "false");
      this.buttons.set(m.id, b);
      dock.append(b);
    });
    dock.append(h("div", { class: "sep" }), this.extrasEl, h("div", { class: "sep" }));
    this.soundBtn = this.button("\u{1F50A}", "Sound", () => {
      const muted = on.toggleSound();
      this.soundBtn.firstChild!.textContent = muted ? "\u{1F507}" : "\u{1F50A}";
    }, "small");
    dock.append(
      this.soundBtn,
      this.button("↺", "Fix the page  (Esc)", () => on.reset(), "small"),
      this.button("✕", "Close", () => on.close(), "small"),
    );
    this.wrap = h("div", { class: "dock-wrap" }, this.hintEl, dock);
    layer.appendChild(this.wrap);
  }

  private button(icon: string, tip: string, run: () => void, cls = ""): HTMLButtonElement {
    const b = h("button", { class: `btn ${cls}`.trim(), type: "button", "aria-label": tip }, h("span", {}, icon), h("span", { class: "tip" }, tip));
    b.addEventListener("click", (e) => {
      e.stopPropagation();
      run();
    });
    return b;
  }

  setActive(ids: Set<string>): void {
    for (const [id, b] of this.buttons) {
      b.classList.toggle("active", ids.has(id));
      b.setAttribute("aria-pressed", String(ids.has(id)));
    }
  }

  setExtras(extras: ModeExtra[]): void {
    this.extrasEl.replaceChildren(...extras.map((x) => this.button(x.icon, x.label, x.run, "extra")));
  }

  hint(text: string, ms = 4200): void {
    this.hintEl.textContent = text;
    this.hintEl.classList.add("on");
    clearTimeout(this.hintTimer);
    this.hintTimer = window.setTimeout(() => this.hintEl.classList.remove("on"), ms);
  }

  toggleHidden(): void {
    this.wrap.classList.toggle("hidden");
  }

  destroy(): void {
    clearTimeout(this.hintTimer);
    this.wrap.remove();
  }
}
