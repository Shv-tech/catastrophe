// One requestAnimationFrame loop shared by everything on screen.

export type TickFn = (dt: number, now: number) => void;

export class Ticker {
  private subs = new Set<TickFn>();
  private raf = 0;
  private last = 0;

  add(fn: TickFn): () => void {
    this.subs.add(fn);
    if (!this.raf) this.start();
    return () => this.subs.delete(fn);
  }

  private start(): void {
    this.last = performance.now();
    const loop = (now: number) => {
      // Clamp dt so a background tab does not teleport everything.
      const dt = Math.min((now - this.last) / 1000, 1 / 30);
      this.last = now;
      for (const fn of [...this.subs]) {
        try {
          fn(dt, now);
        } catch (err) {
          console.error("[catastrophe]", err);
          this.subs.delete(fn);
        }
      }
      this.raf = this.subs.size ? requestAnimationFrame(loop) : 0;
    };
    this.raf = requestAnimationFrame(loop);
  }

  stop(): void {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.subs.clear();
  }
}
