import type { Stage } from "../core/stage";
import type { Ticker } from "../core/ticker";
import type { Sound } from "../core/sound";

export interface ModeContext {
  stage: Stage;
  ticker: Ticker;
  sound: Sound;
  /** Show a short hint bubble above the dock. */
  hint(text: string): void;
}

export interface ModeExtra {
  icon: string;
  label: string;
  run(): void;
}

export interface Mode {
  id: string;
  label: string;
  icon: string;
  /** "world" modes move page elements and are exclusive. "skin" modes stack on top. */
  kind: "world" | "skin";
  hint: string;
  start(ctx: ModeContext): void;
  stop(): void;
  /** Extra buttons shown in the dock while this mode is active. */
  extras?(): ModeExtra[];
}
