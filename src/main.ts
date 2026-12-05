// Entry point. Runs the same way from the extension, the bookmarklet and a
// plain <script> tag. Running it a second time on the same page turns it off.

import { App } from "./app";

const KEY = "__catastrophe__";

interface Api {
  launch(mode?: string): void;
  destroy(): void;
  readonly running: boolean;
}

type Win = Window & { [KEY]?: App | null; catastrophe?: Api };
const w = window as Win;

function launch(mode = "cat"): void {
  if (!document.body) return;
  if (!w[KEY]) w[KEY] = new App(() => (w[KEY] = null));
  w[KEY]!.ensure(mode);
}

function destroy(): void {
  w[KEY]?.destroy();
}

w.catastrophe = {
  launch,
  destroy,
  get running() {
    return !!w[KEY];
  },
};

// <script src="catastrophe.js" data-manual> loads the API without starting.
const manual = document.currentScript?.hasAttribute("data-manual");
if (!manual) {
  if (w[KEY]) destroy();
  else launch("cat");
}
