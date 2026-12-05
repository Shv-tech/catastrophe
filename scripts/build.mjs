// Builds everything into dist/:
//   dist/catastrophe.js      the script itself (one file, no dependencies)
//   dist/bookmarklet.txt     the same script as a javascript: URL
//   dist/extension/          a ready-to-load Chrome / Edge / Brave extension
//   dist/site/               the landing page (deploy this folder anywhere)

import * as esbuild from "esbuild";
import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dist = join(root, "dist");
const watch = process.argv.includes("--watch");
const pkg = JSON.parse(await readFile(join(root, "package.json"), "utf8"));

const options = {
  entryPoints: [join(root, "src/main.ts")],
  bundle: true,
  format: "iife",
  target: ["chrome100", "firefox100", "safari15"],
  minify: !watch,
  sourcemap: watch ? "inline" : false,
  legalComments: "none",
  banner: { js: `/*! catastrophe v${pkg.version} | MIT | ${pkg.homepage} */` },
  outfile: join(dist, "catastrophe.js"),
  logLevel: "info",
};

async function packageAll() {
  const code = await readFile(join(dist, "catastrophe.js"), "utf8");

  // Bookmarklet: the whole script inlined, so it works even on sites whose
  // Content Security Policy blocks loading outside scripts (like X).
  // Only escape what a URL would mangle: % (decoding), # (fragment),
  // tabs and newlines (stripped by the URL parser) and non-ASCII.
  const body = code.replace(/^\/\*![^*]*\*\/\s*/, "") + ";void 0";
  const bookmarklet = "javascript:" + body.replace(/[%#\t\n\r]|[^\x20-\x7e]/g, (ch) => encodeURIComponent(ch));
  await writeFile(join(dist, "bookmarklet.txt"), bookmarklet);

  // Extension
  const ext = join(dist, "extension");
  await rm(ext, { recursive: true, force: true });
  await cp(join(root, "extension"), ext, { recursive: true });
  await cp(join(dist, "catastrophe.js"), join(ext, "catastrophe.js"));
  const manifestPath = join(ext, "manifest.json");
  const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
  manifest.version = pkg.version;
  await writeFile(manifestPath, JSON.stringify(manifest, null, 2));

  // Site
  const site = join(dist, "site");
  await rm(site, { recursive: true, force: true });
  await cp(join(root, "site"), site, { recursive: true });
  await cp(join(dist, "catastrophe.js"), join(site, "catastrophe.js"));
  const htmlPath = join(site, "index.html");
  const html = (await readFile(htmlPath, "utf8"))
    .replaceAll("{{BOOKMARKLET}}", bookmarklet.replaceAll("&", "&amp;").replaceAll('"', "&quot;"))
    .replaceAll("{{VERSION}}", pkg.version)
    .replaceAll("{{REPO}}", pkg.homepage)
    .replaceAll("{{SITE}}", pkg.config?.site ?? "");
  await writeFile(htmlPath, html);

  const kb = (n) => `${(n / 1024).toFixed(1)} KB`;
  console.log(`  catastrophe.js   ${kb(code.length)}`);
  console.log(`  bookmarklet      ${kb(bookmarklet.length)}`);
  console.log(`  extension/       ready (load unpacked from dist/extension)`);
  console.log(`  site/            ready (npm run serve)`);
}

if (!existsSync(dist)) await mkdir(dist, { recursive: true });

if (watch) {
  const ctx = await esbuild.context({
    ...options,
    plugins: [{ name: "package", setup: (b) => b.onEnd(async (r) => { if (!r.errors.length) await packageAll(); }) }],
  });
  await ctx.watch();
  console.log("Watching for changes...");
} else {
  await esbuild.build(options);
  await packageAll();
}
