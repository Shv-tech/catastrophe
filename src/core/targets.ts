// Finds the "things" on a page worth throwing around: images, buttons,
// headings, paragraphs, icons. We walk the DOM top-down and stop at the first
// element that looks like a single visual object, so a tweet's avatar, text
// and buttons become separate pieces instead of one giant block.

const ATOMIC = new Set([
  "IMG", "SVG", "VIDEO", "CANVAS", "BUTTON", "INPUT", "TEXTAREA", "SELECT",
  "IFRAME", "PICTURE", "H1", "H2", "H3", "H4", "H5", "H6", "P", "HR",
  "BLOCKQUOTE", "PRE", "TABLE", "FIGURE", "LABEL",
]);

const SKIP = new Set([
  "SCRIPT", "STYLE", "LINK", "META", "NOSCRIPT", "TEMPLATE", "HEAD", "TITLE",
  "BR", "WBR", "SOURCE", "TRACK", "OPTION", "PATH", "G", "DEFS", "USE",
]);

export interface TargetOptions {
  /** Only include elements at least partly inside the viewport. */
  inViewport?: boolean;
  minSize?: number;
  /** Elements bigger than this fraction of the viewport are split into children. */
  maxFraction?: number;
  limit?: number;
  exclude?: Element | null;
  /** Boxes with their own background or border below this share of the viewport move as one piece. */
  cardFraction?: number;
}

function hasOwnText(el: Element): boolean {
  for (const node of el.childNodes) {
    if (node.nodeType === Node.TEXT_NODE && node.textContent && node.textContent.trim().length > 1) {
      return true;
    }
  }
  return false;
}

function isAtomic(el: Element): boolean {
  if (ATOMIC.has(el.tagName.toUpperCase())) return true;
  const role = el.getAttribute("role");
  if (role === "button" || role === "img" || role === "checkbox" || role === "switch") return true;
  return hasOwnText(el);
}

/** Does this element paint a box of its own (a card, a chip, a bar)? */
function paintsBox(el: Element): boolean {
  const cs = getComputedStyle(el);
  const bg = cs.backgroundColor;
  const hasBg = bg !== "transparent" && !/rgba\([^)]*,\s*0(\.0+)?\)$/.test(bg);
  const hasImg = cs.backgroundImage !== "none";
  const hasBorder = parseFloat(cs.borderTopWidth) + parseFloat(cs.borderBottomWidth) + parseFloat(cs.borderLeftWidth) > 0 && cs.borderStyle !== "none";
  const hasShadow = cs.boxShadow !== "none";
  return hasBg || hasImg || hasBorder || hasShadow;
}

function visible(el: Element): boolean {
  const cs = getComputedStyle(el);
  return cs.visibility !== "hidden" && cs.display !== "none" && parseFloat(cs.opacity) > 0.05;
}

export function collectTargets(opts: TargetOptions = {}): HTMLElement[] {
  const { inViewport = true, minSize = 8, maxFraction = 0.85, limit = 160, exclude = null, cardFraction = 0.1 } = opts;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const found: HTMLElement[] = [];
  const stack: Element[] = [document.body];

  while (stack.length && found.length < limit) {
    const el = stack.pop()!;
    if (exclude && (el === exclude || exclude.contains(el))) continue;
    if (SKIP.has(el.tagName.toUpperCase())) continue;
    if ((el as HTMLElement).dataset?.catastrophe !== undefined) continue;

    const r = el.getBoundingClientRect();
    const hasBox = r.width > 0 && r.height > 0;
    if (hasBox) {
      if (inViewport && (r.bottom < 0 || r.top > vh || r.right < 0 || r.left > vw)) continue;
      const tooBig = r.width > vw * maxFraction && r.height > vh * maxFraction * 0.7;
      const bigEnough = r.width >= minSize && r.height >= minSize;
      const area = r.width * r.height;
      const cardLike = area < vw * vh * cardFraction && (el.children.length === 0 || r.width < vw * 0.5) && paintsBox(el);
      if (el !== document.body && !tooBig && bigEnough && (isAtomic(el) || cardLike) && visible(el)) {
        found.push(el as HTMLElement);
        continue; // do not descend into a chosen piece
      }
    }
    // Children are pushed in reverse so the walk stays in document order.
    const kids = el.children;
    for (let i = kids.length - 1; i >= 0; i--) stack.push(kids[i]);
  }
  return found;
}
