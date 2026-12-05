// 1999 mode: turns any website into a GeoCities homepage. Starfield, Comic
// Sans, rainbow headings, a visitor counter and a sparkle cursor.
// It is a "skin", so it stacks with the cat and the other modes.

import { FX } from "../core/fx";
import { Journal } from "../core/journal";
import { adoptCss, h, pick, rand } from "../core/dom";
import type { Mode, ModeContext } from "./types";

const PAGE_CSS = `
html, body {
  background-color: #000033 !important;
  background-image:
    radial-gradient(1.5px 1.5px at 20px 30px, #fff, transparent),
    radial-gradient(1px 1px at 140px 70px, #ffffffaa, transparent),
    radial-gradient(2px 2px at 210px 160px, #ffffcc, transparent),
    radial-gradient(1px 1px at 70px 200px, #ffffffcc, transparent),
    radial-gradient(1.5px 1.5px at 260px 250px, #ccffff, transparent),
    radial-gradient(1px 1px at 180px 20px, #ffffff99, transparent) !important;
  background-size: 300px 300px !important;
  background-attachment: fixed !important;
}
body *:not([data-catastrophe]) {
  font-family: "Comic Sans MS", "Comic Sans", "Chalkboard SE", "Comic Neue", cursive !important;
  background-color: transparent !important;
  background-image: none !important;
  color: #33ff66 !important;
  border-color: #c0c0c0 !important;
  box-shadow: none !important;
  text-shadow: none !important;
  border-radius: 0 !important;
  backdrop-filter: none !important;
}
body a, body a * { color: #00ffff !important; text-decoration: underline !important; }
body a:visited, body a:visited * { color: #ff77ff !important; }
body h1, body h2, body h3, body h1 *, body h2 *, body h3 * {
  animation: catastrophe-rainbow 1.4s steps(7) infinite !important;
  font-weight: 900 !important;
}
body img, body video, body picture, body canvas, body iframe {
  border: 4px ridge #c0c0c0 !important;
  image-rendering: pixelated !important;
}
body button, body input, body select, body textarea, body [role="button"] {
  background-color: #c0c0c0 !important;
  color: #000 !important;
  border: 3px outset #ffffff !important;
  font-family: "MS Sans Serif", "Microsoft Sans Serif", Tahoma, Geneva, sans-serif !important;
}
body hr { border: 0 !important; height: 6px !important; background: repeating-linear-gradient(90deg, red 0 14px, orange 14px 28px, yellow 28px 42px, lime 42px 56px, cyan 56px 70px, blue 70px 84px, magenta 84px 98px) !important; }
::selection { background: #ff00ff !important; color: #ffff00 !important; }
.catastrophe-new {
  display: inline-block !important;
  margin: 0 8px !important;
  padding: 1px 6px !important;
  font: 900 12px/1.4 "Comic Sans MS", cursive !important;
  color: #ffff00 !important;
  background-color: #ff0000 !important;
  border: 2px solid #ffff00 !important;
  transform: rotate(-8deg);
  vertical-align: middle !important;
  animation: catastrophe-blink 0.7s steps(2, start) infinite !important;
}
@keyframes catastrophe-rainbow {
  0% { color: #ff3333; } 14% { color: #ff9933; } 28% { color: #ffff33; } 42% { color: #33ff33; }
  57% { color: #33ffff; } 71% { color: #6666ff; } 85% { color: #ff33ff; } 100% { color: #ff3333; }
}
@keyframes catastrophe-blink { to { visibility: hidden; } }
`;

const STAGE_EXTRA = `
.y2k-marquee {
  position: absolute; left: 0; right: 0; top: 0; height: 30px; overflow: hidden;
  background: #000080; border-bottom: 3px ridge #c0c0c0;
  font: 700 16px/30px "Comic Sans MS", "Chalkboard SE", cursive; color: #ffff00; white-space: nowrap;
}
.y2k-marquee span { display: inline-block; padding-left: 100%; animation: y2k-scroll 18s linear infinite; }
@keyframes y2k-scroll { to { transform: translateX(-100%); } }
.y2k-counter {
  position: absolute; right: 14px; top: 42px; padding: 6px 8px; background: #000;
  border: 3px inset #c0c0c0; font: 700 12px/1.2 "Courier New", monospace; color: #c0c0c0; text-align: center;
}
.y2k-counter b { display: block; font: 700 22px/1 "Courier New", monospace; color: #ff2020; letter-spacing: 3px; text-shadow: 0 0 6px #f00; }
.y2k-construction {
  position: absolute; left: 14px; bottom: 90px; padding: 8px 12px; transform: rotate(-4deg);
  background: repeating-linear-gradient(-45deg, #ffd400 0 12px, #111 12px 24px);
  border: 3px solid #111; box-shadow: 4px 4px 0 #000;
}
.y2k-construction span {
  display: block; background: #ffd400; padding: 4px 8px;
  font: 900 13px/1.2 "Comic Sans MS", "Chalkboard SE", cursive; color: #111; text-align: center;
}
.y2k-badge {
  position: absolute; right: 14px; bottom: 90px; width: 92px; padding: 4px; background: #c0c0c0;
  border: 3px outset #fff; font: 700 10px/1.2 Tahoma, Geneva, sans-serif; color: #000; text-align: center;
}
.y2k-badge b { display: block; margin-top: 3px; padding: 4px 0; background: #000080; color: #fff; font-size: 11px; }
`;

export class Y2KMode implements Mode {
  id = "y2k";
  label = "1999 mode";
  icon = "\u{1F4BE}";
  kind = "skin" as const;
  hint = "Welcome to my homepage!!! Sign my guestbook.";

  private journal = new Journal();
  private fx: FX | null = null;
  private unsub: (() => void) | null = null;
  private sparkleGap = 0;

  private onMove = (e: PointerEvent) => {
    if (!this.fx) return;
    this.sparkleGap++;
    if (this.sparkleGap % 2) return;
    this.fx.sparkle(e.clientX + rand(-6, 6), e.clientY + rand(-6, 6));
  };

  start(ctx: ModeContext): void {
    this.journal.onRestore(adoptCss(document, PAGE_CSS));
    this.journal.onRestore(adoptCss(ctx.stage.root, STAGE_EXTRA));

    const visitors = String(Math.floor(rand(1000, 99999))).padStart(8, "0");
    const lines = [
      "★ Welcome to my homepage!!! ★",
      `You are visitor #${visitors}`,
      "★ Sign my guestbook! ★",
      "This site is best viewed in Netscape Navigator 4.0 at 800x600",
      "★ Add me on ICQ ★",
      "Last updated: December 31, 1999",
      "★ Y2K READY ★",
    ];
    const els = [
      h("div", { class: "y2k-marquee" }, h("span", {}, lines.join("   •   "))),
      h("div", { class: "y2k-counter" }, "VISITORS", h("b", {}, visitors)),
      h("div", { class: "y2k-construction" }, h("span", {}, "\u{1F6A7} UNDER", h("br"), "CONSTRUCTION \u{1F6A7}")),
      h("div", { class: "y2k-badge" }, "Best viewed with", h("b", {}, "Netscape NOW!")),
    ];
    ctx.stage.fx.append(...els);
    this.journal.onRestore(() => els.forEach((el) => el.remove()));

    // "NEW!" badges next to headings, in the page itself.
    const heads = [...document.querySelectorAll("h1, h2, h3")].slice(0, 12);
    for (const head of heads) {
      const badge = h("span", { class: "catastrophe-new", "data-catastrophe": "" }, pick(["NEW!", "HOT!", "COOL!", "NEW!"]));
      head.appendChild(badge);
      this.journal.onRestore(() => badge.remove());
    }

    this.fx = new FX(ctx.stage.fx);
    const fx = this.fx;
    this.unsub = ctx.ticker.add((dt) => fx.update(dt));
    window.addEventListener("pointermove", this.onMove, { passive: true });
    ctx.sound.chime();
  }

  stop(): void {
    window.removeEventListener("pointermove", this.onMove);
    this.unsub?.();
    this.unsub = null;
    this.fx?.clear();
    this.fx = null;
    this.journal.restore();
  }
}
