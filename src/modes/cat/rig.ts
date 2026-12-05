// The cat, drawn as layered SVG parts so every limb can be animated.
// Coordinates live in a 160 x 112 box, cat facing right, paws touching y = 106.
// Three bodies share one head design: standing, sitting and sleeping (loaf).

import { s } from "../../core/dom";

export interface Palette {
  fur: string;
  dark: string;
  cream: string;
  line: string;
  pink: string;
  eye: string;
}

export const PALETTES: Record<string, Palette> = {
  classic: { fur: "#F6A243", dark: "#D7742A", cream: "#FFE9CF", line: "#4A2410", pink: "#F59BA6", eye: "#2A170C" },
  ginger: { fur: "#EC8A2E", dark: "#B85915", cream: "#FFE2C2", line: "#43200C", pink: "#F28C99", eye: "#24130A" },
  creamsicle: { fur: "#FBC072", dark: "#E79A48", cream: "#FFF2E0", line: "#55301A", pink: "#F7A7B0", eye: "#2D1A0E" },
};

export const VIEW_W = 160;
export const VIEW_H = 112;
export const FOOT_X = 84;
export const FOOT_Y = 106;

export type Eyes = "open" | "happy" | "closed" | "wide";
export type Mouth = "closed" | "open";
export type Form = "stand" | "sit" | "loaf";

export interface Pose {
  form: Form;
  /** Leg angles in degrees: back-far, front-far, back-near, front-near. */
  legs: [number, number, number, number];
  tail: number;
  head: number;
  headY: number;
  bodyY: number;
  eyes: Eyes;
  mouth: Mouth;
  /** Pupil offset, -1 (look back) to 1 (look forward), plus up/down. */
  look: number;
  lookY: number;
  /** Near front leg angle while sitting (used for grooming and waving). */
  arm: number;
  /** 0..1 breathing amount for the loaf. */
  breathe: number;
}

export function basePose(): Pose {
  return {
    form: "stand",
    legs: [0, 0, 0, 0],
    tail: 0,
    head: 0,
    headY: 0,
    bodyY: 0,
    eyes: "open",
    mouth: "closed",
    look: 0,
    lookY: 0,
    arm: 0,
    breathe: 0,
  };
}

interface Head {
  g: SVGElement;
  open: SVGElement;
  pupils: SVGElement;
  happy: SVGElement;
  closed: SVGElement;
  mouthClosed: SVGElement;
  mouthOpen: SVGElement;
}

const show = (el: SVGElement, on: boolean) => el.setAttribute("display", on ? "inline" : "none");

function buildHead(p: Palette): Head {
  const stroke = { stroke: p.line, "stroke-width": 2.4, "stroke-linejoin": "round" };
  const pupils = s(
    "g",
    {},
    s("ellipse", { cx: -8, cy: 1, rx: 4.3, ry: 5, fill: p.eye }),
    s("ellipse", { cx: 8, cy: 1, rx: 4.3, ry: 5, fill: p.eye }),
    s("circle", { cx: -6.6, cy: -0.8, r: 1.7, fill: "#fff" }),
    s("circle", { cx: 9.4, cy: -0.8, r: 1.7, fill: "#fff" }),
    s("circle", { cx: -9.4, cy: 3, r: 0.8, fill: "#fff", opacity: 0.8 }),
    s("circle", { cx: 6.6, cy: 3, r: 0.8, fill: "#fff", opacity: 0.8 }),
  );
  const open = s("g", {}, pupils);
  const happy = s(
    "g",
    { fill: "none", stroke: p.line, "stroke-width": 2.3, "stroke-linecap": "round" },
    s("path", { d: "M-12,2.5 Q-8,-3.5 -4,2.5" }),
    s("path", { d: "M4,2.5 Q8,-3.5 12,2.5" }),
  );
  const closed = s(
    "g",
    { fill: "none", stroke: p.line, "stroke-width": 2.1, "stroke-linecap": "round" },
    s("path", { d: "M-12,1 Q-8,4.5 -4,1" }),
    s("path", { d: "M4,1 Q8,4.5 12,1" }),
  );
  const mouthClosed = s(
    "path",
    { d: "M0,9.6 Q-2.6,13 -5.4,10.8 M0,9.6 Q2.6,13 5.4,10.8", fill: "none", stroke: p.line, "stroke-width": 1.6, "stroke-linecap": "round" },
  );
  const mouthOpen = s(
    "g",
    {},
    s("path", { d: "M-4.2,10 Q0,9 4.2,10 Q4,17.5 0,17.5 Q-4,17.5 -4.2,10 Z", fill: "#7B2A2E", stroke: p.line, "stroke-width": 1.5, "stroke-linejoin": "round" }),
    s("ellipse", { cx: 0, cy: 15.6, rx: 2.4, ry: 1.5, fill: p.pink }),
  );

  const g = s(
    "g",
    {},
    // ears (drawn first so the head overlaps their base)
    s("path", { d: "M-20,-6 L-16,-31 L-2,-19 Z", fill: p.fur, ...stroke }),
    s("path", { d: "M20,-6 L16,-31 L2,-19 Z", fill: p.fur, ...stroke }),
    s("path", { d: "M-15.5,-11 L-13.6,-25 L-6,-18 Z", fill: p.pink }),
    s("path", { d: "M15.5,-11 L13.6,-25 L6,-18 Z", fill: p.pink }),
    // head
    s("ellipse", { cx: 0, cy: 0, rx: 22.5, ry: 20.5, fill: p.fur, ...stroke }),
    // forehead stripes
    s(
      "g",
      { stroke: p.dark, "stroke-width": 2.6, "stroke-linecap": "round", fill: "none" },
      s("path", { d: "M-6.5,-19 L-5,-13" }),
      s("path", { d: "M0,-20.4 L0,-13.5" }),
      s("path", { d: "M6.5,-19 L5,-13" }),
      s("path", { d: "M-22,-2 L-16,-1" }),
      s("path", { d: "M22,-2 L16,-1" }),
    ),
    // muzzle, blush
    s("ellipse", { cx: 0, cy: 10, rx: 10.5, ry: 7.2, fill: p.cream }),
    s("ellipse", { cx: -14, cy: 7.5, rx: 3.6, ry: 2.4, fill: p.pink, opacity: 0.55 }),
    s("ellipse", { cx: 14, cy: 7.5, rx: 3.6, ry: 2.4, fill: p.pink, opacity: 0.55 }),
    open,
    happy,
    closed,
    // nose
    s("path", { d: "M-2.8,6.2 L2.8,6.2 L0,9.6 Z", fill: p.pink, stroke: p.line, "stroke-width": 1.1, "stroke-linejoin": "round" }),
    mouthClosed,
    mouthOpen,
    // whiskers
    s(
      "g",
      { stroke: p.line, "stroke-width": 1, opacity: 0.55, "stroke-linecap": "round" },
      s("path", { d: "M-10,9 L-28,5.5" }),
      s("path", { d: "M-10,11.5 L-27,13.5" }),
      s("path", { d: "M10,9 L28,5.5" }),
      s("path", { d: "M10,11.5 L27,13.5" }),
    ),
  );
  show(happy, false);
  show(closed, false);
  show(mouthOpen, false);
  return { g, open, pupils, happy, closed, mouthClosed, mouthOpen };
}

function buildLeg(p: Palette, far: boolean, hind: boolean): SVGElement {
  const fill = far ? p.dark : p.fur;
  const stroke = { stroke: p.line, "stroke-width": 2.3, "stroke-linejoin": "round" };
  return s(
    "g",
    {},
    hind ? s("ellipse", { cx: -1, cy: 6, rx: 12, ry: 14, fill, ...stroke }) : null,
    s("path", { d: "M-6.5,-2 L6.5,-2 L6.5,27 Q6.5,32 0,32 Q-6.5,32 -6.5,27 Z", fill, ...stroke }),
    hind ? s("ellipse", { cx: -1, cy: 6, rx: 10.6, ry: 12.6, fill }) : null,
    s("ellipse", { cx: 1.6, cy: 32.6, rx: 8.6, ry: 4.2, fill: far ? p.dark : p.cream, ...stroke }),
  );
}

export class CatRig {
  readonly svg: SVGElement;
  private stand: SVGElement;
  private sit: SVGElement;
  private loaf: SVGElement;
  private legs: SVGElement[];
  private tail: SVGElement;
  private body: SVGElement;
  private heads: Record<Form, Head>;
  private headSlots: Record<Form, SVGElement>;
  private sitTail: SVGElement;
  private sitArm: SVGElement;
  private loafBody: SVGElement;
  private loafTail: SVGElement;

  constructor(p: Palette) {
    const stroke = { stroke: p.line, "stroke-width": 2.4, "stroke-linejoin": "round" };
    const stripes = (paths: string[]) =>
      s("g", { stroke: p.dark, "stroke-width": 3.4, "stroke-linecap": "round", fill: "none" }, ...paths.map((d) => s("path", { d })));

    // ---------- standing ----------
    this.tail = s(
      "g",
      {},
      s("path", {
        d: "M40,58 C24,57 10,46 9,29 C8,18 13,11 20,11 C26,11 27,17 23,21 C18,27 21,41 39,49 Z",
        fill: p.fur,
        ...stroke,
      }),
      stripes(["M12,32 L19,30", "M11,22 L17,22", "M17,42 L23,38"]),
    );
    const bf = buildLeg(p, true, true);
    const ff = buildLeg(p, true, false);
    const bn = buildLeg(p, false, true);
    const fn = buildLeg(p, false, false);
    this.legs = [bf, ff, bn, fn];
    this.body = s(
      "g",
      {},
      s("ellipse", { cx: 80, cy: 64, rx: 45, ry: 20.5, fill: p.fur, ...stroke }),
      s("ellipse", { cx: 86, cy: 74, rx: 27, ry: 7.5, fill: p.cream }),
      stripes(["M60,45.5 Q63,52 59.5,58", "M72,44 Q75,51 71.5,58", "M84,44 Q87,51 83.5,58", "M96,45.5 Q98.5,51 96,56"]),
      s("ellipse", { cx: 110, cy: 63, rx: 10, ry: 12, fill: p.cream }),
    );
    const standHead = s("g", {});
    this.stand = s("g", {}, this.tail, bf, ff, this.body, bn, fn, standHead);

    // ---------- sitting ----------
    this.sitTail = s("path", {
      d: "M52,99 C66,110 104,110 114,100 C117,96 112,93 108,97 C100,103 72,104 58,93 Z",
      fill: p.fur,
      ...stroke,
    });
    this.sitArm = s(
      "g",
      {},
      s("path", { d: "M-6,-2 L6,-2 L6,26 Q6,31 0,31 Q-6,31 -6,26 Z", fill: p.fur, ...stroke }),
      s("ellipse", { cx: 1, cy: 31, rx: 7.6, ry: 4, fill: p.cream, ...stroke }),
    );
    const sitHead = s("g", {});
    this.sit = s(
      "g",
      {},
      s("ellipse", { cx: 76, cy: 74, rx: 25, ry: 29, fill: p.fur, ...stroke }),
      s("ellipse", { cx: 66, cy: 92, rx: 22, ry: 14, fill: p.fur, ...stroke }),
      stripes(["M58,78 Q63,84 58,90", "M64,72 Q69,79 65,86"]),
      s("ellipse", { cx: 80, cy: 104, rx: 11, ry: 4, fill: p.cream, ...stroke }),
      s("ellipse", { cx: 89, cy: 80, rx: 10.5, ry: 16, fill: p.cream }),
      s(
        "g",
        { transform: "translate(86 74)" },
        s("path", { d: "M-6,-2 L6,-2 L6,26 Q6,31 0,31 Q-6,31 -6,26 Z", fill: p.dark, ...stroke }),
        s("ellipse", { cx: 1, cy: 31, rx: 7.6, ry: 4, fill: p.dark, ...stroke }),
      ),
      this.sitTail,
      sitHead,
      this.sitArm,
    );

    // ---------- sleeping loaf ----------
    this.loafTail = s("path", {
      d: "M36,98 C30,110 80,112 118,104 C124,103 123,97 117,98 C90,103 52,104 44,94 Z",
      fill: p.fur,
      ...stroke,
    });
    this.loafBody = s(
      "g",
      {},
      s("ellipse", { cx: 78, cy: 88, rx: 47, ry: 18.5, fill: p.fur, ...stroke }),
      stripes(["M58,72 Q61,78 58,84", "M70,70.5 Q73,77 70,84", "M82,70.5 Q85,77 82,84", "M94,72 Q96,77 94,82"]),
    );
    const loafHead = s("g", {});
    this.loaf = s(
      "g",
      {},
      this.loafBody,
      s("ellipse", { cx: 100, cy: 105, rx: 8, ry: 3.6, fill: p.cream, ...stroke }),
      this.loafTail,
      loafHead,
    );

    this.heads = { stand: buildHead(p), sit: buildHead(p), loaf: buildHead(p) };
    standHead.appendChild(this.heads.stand.g);
    sitHead.appendChild(this.heads.sit.g);
    loafHead.appendChild(this.heads.loaf.g);
    this.headSlots = { stand: standHead, sit: sitHead, loaf: loafHead };

    this.svg = s(
      "svg",
      { viewBox: `0 0 ${VIEW_W} ${VIEW_H}`, width: VIEW_W, height: VIEW_H, overflow: "visible" },
      this.stand,
      this.sit,
      this.loaf,
    );
    this.apply(basePose());
  }

  apply(pose: Pose): void {
    show(this.stand, pose.form === "stand");
    show(this.sit, pose.form === "sit");
    show(this.loaf, pose.form === "loaf");
    const head = this.heads[pose.form];

    if (pose.form === "stand") {
      const hips: [number, number][] = [
        [47, 70],
        [102, 71],
        [58, 72],
        [111, 73],
      ];
      this.legs.forEach((leg, i) => {
        const [x, y] = hips[i];
        leg.setAttribute("transform", `translate(${x} ${y + pose.bodyY * 0.4}) rotate(${pose.legs[i]})`);
      });
      this.body.setAttribute("transform", `translate(0 ${pose.bodyY})`);
      this.tail.setAttribute("transform", `translate(0 ${pose.bodyY}) rotate(${pose.tail} 39 54)`);
      this.headSlots.stand.setAttribute(
        "transform",
        `translate(128 ${40 + pose.bodyY + pose.headY}) rotate(${pose.head})`,
      );
    } else if (pose.form === "sit") {
      this.headSlots.sit.setAttribute("transform", `translate(90 ${40 + pose.headY}) rotate(${pose.head})`);
      this.sitArm.setAttribute("transform", `translate(97 75) rotate(${pose.arm})`);
      this.sitTail.setAttribute("transform", `rotate(${pose.tail * 0.25} 58 96)`);
    } else {
      const b = 1 + pose.breathe * 0.035;
      this.loafBody.setAttribute("transform", `translate(78 106) scale(1 ${b}) translate(-78 -106)`);
      this.headSlots.loaf.setAttribute(
        "transform",
        `translate(116 ${84 + pose.headY - pose.breathe}) rotate(${12 + pose.head}) scale(0.94)`,
      );
      this.loafTail.setAttribute("transform", `rotate(${pose.tail * 0.15} 44 96)`);
    }

    show(head.open, pose.eyes === "open" || pose.eyes === "wide");
    show(head.happy, pose.eyes === "happy");
    show(head.closed, pose.eyes === "closed");
    const wide = pose.eyes === "wide" ? 1.25 : 1;
    head.pupils.setAttribute(
      "transform",
      `translate(${pose.look * 2.2} ${pose.lookY * 1.6}) scale(${wide})`,
    );
    show(head.mouthClosed, pose.mouth === "closed");
    show(head.mouthOpen, pose.mouth === "open");
  }
}
