<p align="center">
  <img src="site/favicon.svg" width="84" alt="">
</p>

<h1 align="center">catastrophe</h1>

<p align="center">
  A cat for your browser. It walks onto whatever website you have open<br>
  and pushes things off the edge while maintaining eye contact.
</p>

<p align="center">
  <a href="https://shv-tech.github.io/catastrophe/"><b>Try it right now</b></a>
  &nbsp;&middot;&nbsp;
  <a href="#install">Install</a>
  &nbsp;&middot;&nbsp;
  <a href="https://github.com/Shv-tech/catastrophe/stargazers"><img src="https://img.shields.io/github/stars/Shv-tech/catastrophe?style=social" alt="GitHub stars" valign="middle"></a>
</p>

<p align="center">
  <img src="media/demo.gif" width="760" alt="An orange cat knocks a card off a website, then a black hole eats the page">
</p>

## What happens

You click the button. An orange cat walks in from the side of your screen, looks around, and picks the most important-looking thing on the page. It taps it once. It looks at you. It taps it again. Then it knocks it off.

That's the main feature. It also:

- Falls asleep on the paragraph you were reading. You were done with it anyway.
- Scratches things. The claw marks stay until you refresh, like a real cat but cheaper.
- Gets the zoomies for no reason.
- Hunts your cursor, wiggles, pounces.
- Hangs from the scruff looking betrayed when you pick it up. You can throw it. It lands fine, it's a cat.
- Lets you pet it. This is the only feature with no downside.
- Comes with a "+ cat" button. The limit is 8, chosen so your laptop fan survives.

## Other ways to ruin a website

| Key | Mode | |
|:---:|---|---|
| `1` | Cat | See above. |
| `2` | Gravity | Everything on the page drops into a pile. Throw stuff around, double-click to explode, `G` to make it fall upward. |
| `3` | Earthquake | The screen cracks and things fall off. Every click is an aftershock and they only get worse. |
| `4` | Black hole | Eats the page and follows your cursor. There's a button to feed it. You shouldn't press it. You will. |
| `5` | 1999 | Comic Sans, a starfield, a visitor counter and a sparkle cursor. Works on top of the others, so yes, you can have a cat in 1999. |

Press `Esc` and the page goes back to exactly how it was. Nobody has to know.

## Install

**Bookmarklet.** Open the [site](https://shv-tech.github.io/catastrophe/), drag the "catastrophe" button to your bookmarks bar, click it on any page. Click again to turn it off. The whole script lives inside the bookmark, so it works on sites that block outside scripts, including X and GitHub.

**Chrome extension** (also works in Edge, Brave and Arc). It's waiting in line for the Chrome Web Store. Until then it's four steps and about thirty seconds.

**1. Download and unzip.** Get **[catastrophe-extension.zip](https://github.com/Shv-tech/catastrophe/releases/latest/download/catastrophe-extension.zip)**. On Windows, right-click it and pick *Extract All*. On a Mac, double-click it. Move the folder somewhere you won't tidy up later, like Documents, because Chrome runs the extension from that folder.

<img src="media/install/step-1-unzip.png" width="760" alt="Unzip catastrophe-extension.zip. The folder you want is the one with manifest.json directly inside.">

**2. Turn on Developer mode.** Paste `chrome://extensions` into the address bar (`edge://extensions` in Edge, `brave://extensions` in Brave) and flip the switch in the top right. In Edge the switch is in the left sidebar.

<img src="media/install/step-2-developer-mode.png" width="760" alt="The Developer mode switch in the top right of chrome://extensions">

**3. Load it.** Click **Load unpacked** and choose the folder from step 1.

<img src="media/install/step-3-load-unpacked.png" width="760" alt="The Load unpacked button appears after turning on Developer mode">

**4. Done.** The cat shows up in your extensions. Click the puzzle-piece icon in the toolbar and pin it so it's one click away. Open any website, click the cat icon (or press `Alt` + `Shift` + `C`), and watch. Click it again to make it leave.

<img src="media/install/step-4-done.png" width="760" alt="catastrophe installed on the extensions page">

<details>
<summary>Something went wrong?</summary>

- **"Manifest file is missing or unreadable"**: you picked the folder one level too high. Open it and pick the folder that has `manifest.json` directly inside.
- **It stopped working after a while**: the folder got deleted or moved. Unzip it again somewhere permanent and load it again.
- **Chrome warns about "developer mode extensions" on startup**: that's normal for anything not installed from the store. Close the warning. It'll go away once the store version is out.
- **Nothing happens on some pages**: Chrome blocks every extension on its own pages (`chrome://` pages, the Web Store, the New Tab page). Try it on a normal website.

</details>

Building it yourself instead? `npm install && npm run build`, then load `dist/extension`.

It only asks for `activeTab` and `scripting`, which means it can touch a tab when you click the icon and that's it. It doesn't read anything, and it doesn't phone home. The cat doesn't have a phone.

**On your own site.** If you want to give your visitors a bad time:

```html
<script src="catastrophe.js" data-manual></script>
<button onclick="catastrophe.launch('cat')">Do not press</button>
```

`catastrophe.launch(mode)` takes `cat`, `gravity`, `quake`, `blackhole` or `y2k`. `catastrophe.destroy()` cleans everything up. Leave out `data-manual` and the cat shows up as soon as the page loads, which is a choice.

## Controls

| | |
|---|---|
| `1` to `5` | switch modes |
| `H` | hide the control bar, for recording clips |
| `Esc` | fix the page (press twice to close completely) |
| drag the cat | pick it up |
| click the cat | pet it |

## How it works

For the people who scrolled here first:

- Every style change goes through a journal that saves the original value first. Reset plays it back, so the page ends up byte-for-byte where it started.
- Things move with CSS transforms only, so the layout underneath never reflows.
- All the UI lives in one custom element with a shadow root. The page's CSS can't reach it and it can't reach the page.
- No `innerHTML`, no `eval`, no network requests, no image files. The cat is SVG, the meows are synthesized with Web Audio. That's why it survives strict CSP and Trusted Types.
- Gravity runs on [matter-js](https://github.com/liabru/matter-js).
- The cat's brain is a set of generator functions where every `yield` is one frame, so its behaviour reads top to bottom:

```ts
yield* this.jumpTo(x, y, anchor);   // get next to the thing
yield* this.swat(() => wobble(el)); // tap it
yield* this.wait(0.6, stare);       // look at you
yield* this.swat(() => launch(el)); // commit
```

<details>
<summary>Project layout</summary>

```
src/
  main.ts           entry, on/off toggle, window.catastrophe
  app.ts            modes, keyboard, lifecycle
  core/             stage, journal, physics for flying elements,
                    target picking, particles, sound, animation loop
  modes/cat/        rig.ts (the drawing), cat.ts (the brain), yarn.ts
  modes/            gravity, quake, blackhole, y2k
  ui/               the control bar
extension/          Manifest V3 extension
site/               landing page, also the playground
scripts/build.mjs   builds the script, bookmarklet, extension and site
```

</details>

## Contributing

```bash
npm install
npm run dev     # rebuilds on save
npm run serve   # http://localhost:4173
```

New modes are one class with `start()` and `stop()`. Look at `src/modes/types.ts`, copy any existing mode, add it to the list in `src/app.ts`. PRs very welcome. A dog mode PR will be reviewed by the cat.

## One more thing

If the cat made you laugh, **[star the repo](https://github.com/Shv-tech/catastrophe)**. It takes one click and it's the only metric the cat respects. Then send it to the coworker who would hate it most.

---

MIT licensed. Made by [Shaurya Verma](https://github.com/Shv-tech) at SHV Groups. No cats were harmed. Several websites were.
