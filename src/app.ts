import { Sound } from "./core/sound";
import { Stage } from "./core/stage";
import { Ticker } from "./core/ticker";
import { BlackHoleMode } from "./modes/blackhole";
import { CatMode } from "./modes/cat";
import { GravityMode } from "./modes/gravity";
import { QuakeMode } from "./modes/quake";
import type { Mode, ModeContext } from "./modes/types";
import { Y2KMode } from "./modes/y2k";
import { Dock } from "./ui/dock";

export class App {
  private stage = new Stage();
  private ticker = new Ticker();
  private sound = new Sound();
  private modes: Mode[] = [new CatMode(), new GravityMode(), new QuakeMode(), new BlackHoleMode(), new Y2KMode()];
  private active = new Map<string, Mode>();
  private dock: Dock;
  private ctx: ModeContext;

  constructor(private onDestroy: () => void) {
    this.dock = new Dock(this.stage.ui, this.modes, {
      toggle: (id) => this.toggle(id),
      reset: () => this.reset(),
      close: () => this.destroy(),
      toggleSound: () => (this.sound.muted = !this.sound.muted),
    });
    this.ctx = {
      stage: this.stage,
      ticker: this.ticker,
      sound: this.sound,
      hint: (text) => this.dock.hint(text),
    };
    window.addEventListener("keydown", this.onKey, true);
  }

  private onKey = (e: KeyboardEvent): void => {
    const t = e.target as HTMLElement | null;
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === "Escape") {
      if (this.active.size) this.reset();
      else this.destroy();
    } else if (e.key === "h" || e.key === "H") {
      this.dock.toggleHidden();
    } else if (/^[1-9]$/.test(e.key)) {
      const m = this.modes[Number(e.key) - 1];
      if (m) this.toggle(m.id);
    } else return;
    e.stopPropagation();
  };

  toggle(id: string): void {
    const mode = this.modes.find((m) => m.id === id);
    if (!mode) return;
    if (this.active.has(id)) {
      this.stopMode(mode);
    } else {
      if (mode.kind === "world") {
        for (const m of [...this.active.values()]) if (m.kind === "world") this.stopMode(m);
      }
      this.active.set(id, mode);
      mode.start(this.ctx);
      this.dock.hint(`${mode.hint}  Press H to hide this bar.`);
    }
    this.refresh();
  }

  /** Start a mode if it is not already running. */
  ensure(id: string): void {
    if (!this.active.has(id)) this.toggle(id);
  }

  private stopMode(mode: Mode): void {
    mode.stop();
    this.active.delete(mode.id);
  }

  private refresh(): void {
    this.dock.setActive(new Set(this.active.keys()));
    const world = [...this.active.values()].find((m) => m.kind === "world");
    this.dock.setExtras(world?.extras?.() ?? []);
  }

  reset(): void {
    for (const m of [...this.active.values()].reverse()) this.stopMode(m);
    this.refresh();
    this.dock.hint("Page fixed. Nothing happened. You saw nothing.");
  }

  destroy(): void {
    for (const m of [...this.active.values()].reverse()) this.stopMode(m);
    window.removeEventListener("keydown", this.onKey, true);
    this.ticker.stop();
    this.sound.dispose();
    this.dock.destroy();
    this.stage.destroy();
    this.onDestroy();
  }
}
