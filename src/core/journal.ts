// The Journal remembers the original inline style of every property we touch,
// so "reset" can put the page back exactly the way it was. Every mode owns its
// own Journal, which lets modes clean up after themselves independently.

interface Saved {
  value: string;
  priority: string;
}

export class Journal {
  private saved = new Map<HTMLElement | SVGElement, Map<string, Saved>>();
  private disposers: (() => void)[] = [];

  /** Set a style property with !important, remembering the original value. */
  set(el: HTMLElement | SVGElement, prop: string, value: string): void {
    let props = this.saved.get(el);
    if (!props) {
      props = new Map();
      this.saved.set(el, props);
    }
    if (!props.has(prop)) {
      props.set(prop, {
        value: el.style.getPropertyValue(prop),
        priority: el.style.getPropertyPriority(prop),
      });
    }
    el.style.setProperty(prop, value, "important");
  }

  /** Prepare an element to be moved around with transforms every frame. */
  prepareForMotion(el: HTMLElement | SVGElement): void {
    this.set(el, "transition", "none");
    this.set(el, "animation", "none");
    this.set(el, "will-change", "transform");
    this.set(el, "transform-origin", "50% 50%");
    if (el instanceof HTMLElement) {
      const display = getComputedStyle(el).display;
      if (display === "inline") this.set(el, "display", "inline-block");
    }
  }

  /**
   * Stop ancestors from clipping an element that is about to fly around.
   * Without this, things vanish the moment they leave a scroll container.
   */
  unclip(el: Element): void {
    let node = el.parentElement;
    while (node && node !== document.body && node !== document.documentElement) {
      const cs = getComputedStyle(node);
      if (cs.overflow !== "visible" || cs.overflowX !== "visible" || cs.overflowY !== "visible") {
        this.set(node, "overflow", "visible");
      }
      if (cs.contain && cs.contain !== "none") this.set(node, "contain", "none");
      if (cs.clipPath && cs.clipPath !== "none") this.set(node, "clip-path", "none");
      node = node.parentElement;
    }
  }

  /** Register any extra cleanup (removing nodes, listeners, sheets). */
  onRestore(fn: () => void): void {
    this.disposers.push(fn);
  }

  restore(): void {
    for (const [el, props] of this.saved) {
      for (const [prop, { value, priority }] of props) {
        if (value) el.style.setProperty(prop, value, priority);
        else el.style.removeProperty(prop);
      }
    }
    this.saved.clear();
    const fns = this.disposers.splice(0);
    for (const fn of fns.reverse()) {
      try {
        fn();
      } catch {
        /* keep restoring the rest */
      }
    }
  }
}
