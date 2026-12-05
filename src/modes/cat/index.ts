import { collectTargets } from "../../core/targets";
import { FX } from "../../core/fx";
import { Flyers } from "../../core/flyers";
import { Journal } from "../../core/journal";
import { pick, rand } from "../../core/dom";
import type { Mode, ModeContext, ModeExtra } from "../types";
import { Cat, type CatWorld } from "./cat";
import { PALETTES } from "./rig";
import { Yarn } from "./yarn";

const MAX_CATS = 8;
const MAX_YARN = 3;

export class CatMode implements Mode {
  id = "cat";
  label = "Cat";
  icon = "\u{1F408}";
  kind = "world" as const;
  hint = "Drag the cat around. Click to pet. Throw it some yarn.";

  private ctx!: ModeContext;
  private cats: Cat[] = [];
  private world!: CatWorld;
  private journal = new Journal();
  private unsub: (() => void) | null = null;
  private cache: { at: number; list: HTMLElement[] } = { at: 0, list: [] };

  private onMouse = (e: PointerEvent) => {
    this.world.mouse.x = e.clientX;
    this.world.mouse.y = e.clientY;
    this.world.mouse.t = performance.now();
  };

  start(ctx: ModeContext): void {
    this.ctx = ctx;
    const fx = new FX(ctx.stage.fx);
    this.world = {
      layer: ctx.stage.actors,
      fx,
      flyers: new Flyers(this.journal),
      sound: ctx.sound,
      mouse: { x: innerWidth / 2, y: innerHeight / 2, t: 0 },
      yarns: [],
      targets: () => {
        const now = performance.now();
        if (now - this.cache.at > 800) {
          this.cache = { at: now, list: collectTargets({ exclude: ctx.stage.host, limit: 260 }) };
        }
        return this.cache.list;
      },
    };
    window.addEventListener("pointermove", this.onMouse, { passive: true });
    this.unsub = ctx.ticker.add((dt) => {
      this.world.flyers.update(dt);
      for (const c of this.cats) c.update(dt);
      for (const y of this.world.yarns) y.update(dt);
      fx.update(dt);
    });
    this.addCat();
  }

  addCat(): void {
    if (this.cats.length >= MAX_CATS) {
      this.ctx.hint("That is enough cats. (It is never enough cats.)");
      return;
    }
    const first = this.cats.length === 0;
    const palette = first ? PALETTES.classic : pick(Object.values(PALETTES));
    const size = first ? 1 : rand(0.75, 1.2);
    this.cats.push(new Cat(this.world, palette, size, first ? true : Math.random() < 0.5));
  }

  addYarn(): void {
    if (this.world.yarns.length >= MAX_YARN) {
      const old = this.world.yarns.shift();
      old?.destroy();
    }
    const colors = ["#E5484D", "#3E63DD", "#30A46C", "#8E4EC6"];
    this.world.yarns.push(new Yarn(this.ctx.stage.actors, rand(innerWidth * 0.2, innerWidth * 0.8), -30, colors[this.world.yarns.length % colors.length]));
  }

  extras(): ModeExtra[] {
    return [
      { icon: "+\u{1F408}", label: "Another cat", run: () => this.addCat() },
      { icon: "\u{1F9F6}", label: "Throw yarn", run: () => this.addYarn() },
    ];
  }

  stop(): void {
    this.unsub?.();
    this.unsub = null;
    window.removeEventListener("pointermove", this.onMouse);
    for (const c of this.cats) c.destroy();
    for (const y of this.world?.yarns ?? []) y.destroy();
    this.cats = [];
    if (this.world) {
      this.world.yarns = [];
      this.world.fx.clear();
    }
    this.journal.restore();
  }
}
