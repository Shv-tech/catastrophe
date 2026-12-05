// The Stage is one fixed, full-screen host element with a shadow root.
// Everything catastrophe draws lives inside it, isolated from page CSS.

import { adoptCss, h, Z_TOP } from "./dom";
import { STAGE_CSS } from "../ui/styles";

export class Stage {
  readonly host: HTMLElement;
  readonly root: ShadowRoot;
  /** Effects that never take clicks (paw prints, cracks, sparkles). */
  readonly fx: HTMLElement;
  /** Things you can interact with (cats, yarn). */
  readonly actors: HTMLElement;
  /** The control dock. */
  readonly ui: HTMLElement;

  constructor() {
    // A custom tag, so page rules like "div { ... }" never reach it.
    this.host = document.createElement("catastrophe-root");
    this.host.setAttribute("data-catastrophe", "");
    const st = this.host.style;
    st.setProperty("position", "fixed", "important");
    st.setProperty("inset", "0", "important");
    st.setProperty("z-index", Z_TOP, "important");
    st.setProperty("pointer-events", "none", "important");
    st.setProperty("contain", "layout style", "important");
    this.root = this.host.attachShadow({ mode: "open" });
    adoptCss(this.root, STAGE_CSS);
    this.fx = h("div", { class: "layer fx" });
    this.actors = h("div", { class: "layer actors" });
    this.ui = h("div", { class: "layer ui" });
    this.root.append(this.fx, this.actors, this.ui);
    (document.body || document.documentElement).appendChild(this.host);
  }

  /** Full-screen layer that captures the pointer, used by physics modes. */
  createCatcher(cursor = "grab"): HTMLElement {
    const el = h("div", { class: "catcher" });
    el.style.cursor = cursor;
    this.actors.appendChild(el);
    return el;
  }

  destroy(): void {
    this.host.remove();
  }
}
