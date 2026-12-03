/**
 * Crew characters, drawn in profile (facing right) on an 18 × 30 grid.
 * Each character is built from layers: legs (per walk frame) → body → back arm → head → front arm → props.
 * Letters: H hair · S skin · E eye · M mouth · C outfit · D sleeve · T accent (tie, logo) ·
 * W white · P trousers · O shoes · G glasses/headset · X prop · lowercase = same colour in shadow.
 */
import type { Sprite } from "./sprites";

type Layer = string[];
const W = 18;
const H = 30;
const blank = (): string[][] => Array.from({ length: H }, () => Array(W).fill("."));

function stack(...layers: (Layer | undefined)[]): string[] {
  const g = blank();
  for (const layer of layers) {
    if (!layer) continue;
    layer.forEach((row, y) => [...row].forEach((ch, x) => ch !== "." && y < H && x < W && (g[y][x] = ch)));
  }
  return g.map((r) => r.join(""));
}
/** Moves a layer up/down by `dy` rows (for the bob while walking). */
const shift = (layer: Layer, dy: number): Layer => (dy === 0 ? layer : dy > 0 ? [...Array(dy).fill("."), ...layer] : layer.slice(-dy));

// ---------------- heads (rows 0-12) ----------------
const FACE: Layer = [
  "..................",
  "..................",
  "......SSSSSSS.....",
  ".....SSSSSSSSS....",
  "....SSSSSSSSSSS...",
  "....SSSSSSSSSSS...",
  "....SSSSSSSSSES...",
  "....SSSsSSSSSSSS..",
  "....SSSsSSSSSSS...",
  ".....SSSSSSSSMS...",
  "......SSSSSSSS....",
  ".......sSSSSS.....",
  "........sss.......",
];

const HAIR: Record<string, Layer> = {
  /** neat short hair, side part */
  neat: [
    "......HHHHHH......",
    "....HHHHHHHHHH....",
    "...HHHHHHHHHHHH...",
    "...HHHHHHHHHHHHH..",
    "...HHHHHHHH*......",
    "...HHHHHH.........",
    "...hHHHH..........",
    "...hHH............",
    "....hH............",
  ],
  /** long hair past the shoulders */
  long: [
    "......HHHHHH......",
    "....HHHHHHHHHH....",
    "...HHHHHHHHHHHH...",
    "..HHHHHHHHHHHHHH..",
    "..HHHHHHHHHHHHH...",
    "..HHHHHHHHH.......",
    "..HHHHHHH.........",
    "..hHHHHH..........",
    "..hHHHHH..........",
    "..hHHHHHH.........",
    "..hhHHHHH.........",
    "...hhHHHH.........",
    "....hhHHH.........",
    "....hhhHH.........",
    ".....hhh..........",
  ],
  /** cap with a brim */
  cap: [
    "..................",
    ".....HHHHHHH......",
    "...HHHHHHHHHH.....",
    "...HHHHHHHHHHH....",
    "...HHHHHHHHHHHHHHH",
    "...hhhh...........",
    "...hhh............",
    "...hh.............",
  ],
  /** beanie */
  beanie: [
    "......*HH*........",
    "....HHHHHHHHH.....",
    "...HHHHHHHHHHH....",
    "...HHHHHHHHHHHH...",
    "...hhhhhhhhhhhh...",
    "...TTTH...........",
    "...TTT............",
    "...TT.............",
  ],
  /** curly hair */
  curly: [
    ".....HH.HH.HH.....",
    "....HHHHHHHHHHH...",
    "...HHHHHHHHHHHHH..",
    "..HHHHHHHHHHHHHH..",
    "..HHHHHHHHHHH.H...",
    "..HHHHHHHHH.......",
    "..hHHHHHH.........",
    "..hHHHH...........",
    "...hHH............",
    "....h.............",
  ],
};

const EXTRA: Record<string, Layer> = {
  glasses: ["", "", "", "", "", "............GGG...", "........GGGGG.G...", "............GGG..."],
  headset: ["", "", "", "", "........G.........", "........G.........", ".......GGG........", ".......GGG..GGGG..", "........G..G......", "............G....."],
  earring: ["", "", "", "", "", "", "", "", "", "", ".......T.........."],
};

// ---------------- body (rows 12-21) ----------------
const BODY: Record<string, Layer> = {
  suit: [
    "",
    "",
    "",
    "",
    "",
    "",
    "",
    "",
    "",
    "",
    "",
    "",
    ".......WWWW.......",
    ".....CCCWTTCC.....",
    "....CCCCWTTCCC....",
    "....cCCCCTTCCC....",
    "....cCCCCTTCCC....",
    "....cCCCCCTCCC....",
    "....cCCCCCCCCC....",
    "....cCCCCCCCCC....",
    ".....PPPPPPPP.....",
  ],
  overalls: [
    "", "", "", "", "", "", "", "", "", "", "", "",
    ".......WWWW.......",
    ".....WWWWWWWW.....",
    "....WWCWWWWCWW....",
    "....wWCCCCCCWW....",
    "....wCCCTTCCCC....",
    "....cCCCCCCCCC....",
    "....cCCCCCCCCC....",
    "....cCCCCCCCCC....",
    ".....CCCCCCCC.....",
  ],
  blazer: [
    "", "", "", "", "", "", "", "", "", "", "", "",
    ".......WWWW.......",
    ".....CCWWWWCC.....",
    "....CCCWWWWCCC....",
    "....cCCWWWWCCC....",
    "....cCCCWWCCCC....",
    "....cCCCCCCCCC....",
    "....cCCCCTCCCC....",
    "....cCCCCCCCCC....",
    ".....PPPPPPPP.....",
  ],
  hoodie: [
    "", "", "", "", "", "", "", "", "", "", "", "",
    "......cCCCC.......",
    ".....CCCCCCCC.....",
    "....CCCCCWCCCC....",
    "....cCCCCWCCCC....",
    "....cCCCCCCCCC....",
    "....cCCTTTTCCC....",
    "....cCCCCCCCCC....",
    "....cCCCCCCCCC....",
    ".....ccccccccc....",
  ],
};

// ---------------- arms ----------------
const ARM = {
  /** hanging, slightly forward */
  down: ["", "", "", "", "", "", "", "", "", "", "", "", "", "........DDD.......", "........DDD.......", "........DDD.......", "........DDD.......", "........DDD.......", "........DDD.......", "........SSS.......", "........SS........"],
  fwd: ["", "", "", "", "", "", "", "", "", "", "", "", "", "........DDD.......", "........DDDD......", ".........DDDD.....", "..........DDD.....", "..........DDD.....", "...........SSS....", "...........SS.....", ""],
  back: ["", "", "", "", "", "", "", "", "", "", "", "", "", "........DDD.......", ".......DDDD.......", "......DDDD........", "......DDD.........", ".....DDD..........", ".....SSS..........", "......SS..........", ""],
  /** reaching forward to a keyboard */
  type: ["", "", "", "", "", "", "", "", "", "", "", "", "", "........DDD.......", "........DDDD......", ".........DDDDDD...", "...........DDDSS..", "..............SS..", "", "", ""],
  type2: ["", "", "", "", "", "", "", "", "", "", "", "", "", "........DDD.......", "........DDDD......", ".........DDDDDD...", "...........DDDDSS.", "...............S..", "", "", ""],
  /** holding something in front (box, camera, tablet) */
  hold: ["", "", "", "", "", "", "", "", "", "", "", "", "", "........DDD.......", "........DDDD......", ".........DDDDD....", "............SSS...", "", "", "", ""],
};

// ---------------- legs (rows 21-29) ----------------
const LEGS = {
  stand: ["", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", ".....PPPPPPPP.....", "......PPPPPP......", "......pPPPPP......", "......pPPPPP......", "......pPPPP.......", "......pPPPP.......", "......pPPPP.......", "......OOOOOOO.....", "......OOOOOOOO...."],
  passA: ["", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", ".....PPPPPPPP.....", "......PPPPPP......", "......pPPPPP......", "......pPPPPP......", ".....ppPPPP.......", ".....pp.PPPP......", "....oo..PPPP......", "....ooo.OOOOOO....", "........OOOOOOO..."],
  stride: ["", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", ".....PPPPPPPP.....", ".....PPPPPPPPP....", "....pPPP..PPPP....", "....pPP....PPPP...", "...pPP......PPP...", "...pPP.......PPP..", "..ooo........PPP..", "..oooo.......OOOO.", "..............OOOO"],
  /** standing at a desk (feet together) */
  desk: ["", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", ".....PPPPPPPP.....", "......PPPPPP......", "......pPPPPP......", "......pPPPPP......", "......pPPPP.......", "......pPPPP.......", "......pPPPP.......", "......OOOOOOO.....", "......OOOOOOOO...."],
};

// ---------------- props ----------------
const PROP: Record<string, Layer> = {
  box: ["", "", "", "", "", "", "", "", "", "", "", "", "", "", "..........XXXXXXX.", "..........XxXXXxX.", "..........XXTTXXX.", "..........xXXXXXX.", "..........xxxxxxx."],
  camera: ["", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "............XXXX..", "...........XXXWXGG", "...........XXXXXGG", "............xxxx.."],
  tablet: ["", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "............XXXX..", "............XGGX..", "............XGGX..", "............XXXX.."],
  coffee: ["", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "..............WW..", "..............WWT.", "..............ww.."],
  folder: ["", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "...........XXXXX..", "...........XWWWX..", "...........XXXXX..", ""],
};

export interface CrewLook {
  hair: keyof typeof HAIR;
  body: keyof typeof BODY;
  extra?: (keyof typeof EXTRA)[];
  prop?: keyof typeof PROP;
  palette: Record<string, string>;
}

/** Each crew member's look. Change colours or pieces here. */
export const LOOKS: Record<string, CrewLook> = {
  treasurer: {
    hair: "neat",
    body: "suit",
    extra: ["glasses"],
    prop: "folder",
    palette: { H: "#3B2518", "*": "#6B4530", S: "#F0C39B", E: "#1a1030", M: "#B5506A", C: "#2F6B4F", D: "#285C44", T: "#FFB347", W: "#F4F1FF", P: "#26214F", O: "#1E1530", G: "#FFD27A", X: "#FFB347" },
  },
  quartermaster: {
    hair: "cap",
    body: "overalls",
    prop: "box",
    palette: { H: "#3EF5C8", S: "#C98B62", E: "#1a1030", M: "#8E3A4E", C: "#2B7A88", D: "#C98B62", T: "#FFB347", W: "#E9E6FF", P: "#2B7A88", O: "#3B2A20", X: "#C98A4B" },
  },
  diplomat: {
    hair: "long",
    body: "blazer",
    extra: ["earring"],
    prop: "coffee",
    palette: { H: "#2A1A14", S: "#F3CBAA", E: "#1a1030", M: "#D6336C", C: "#FF4FD8", D: "#E03CC0", T: "#FFE07A", W: "#FFFFFF", P: "#2B2470", O: "#140A26" },
  },
  storyteller: {
    hair: "beanie",
    body: "hoodie",
    prop: "camera",
    palette: { H: "#B98BFF", "*": "#E0CCFF", S: "#E8B48A", E: "#1a1030", M: "#A04060", C: "#6B3FC2", D: "#5D35AA", T: "#3B2518", W: "#E9E6FF", P: "#1F2B55", O: "#E9E6FF", X: "#2B2470", G: "#7AA8FF" },
  },
  prospector: {
    hair: "neat",
    body: "blazer",
    prop: "folder",
    palette: { H: "#C9A23A", "*": "#FFE07A", S: "#E8B48A", E: "#1a1030", M: "#A04060", C: "#D9A520", D: "#B8891A", T: "#FFFFFF", W: "#1E1530", P: "#26214F", O: "#140A26", X: "#FFE07A" },
  },
  analyst: {
    hair: "curly",
    body: "hoodie",
    extra: ["headset"],
    prop: "tablet",
    palette: { H: "#1C1C2E", S: "#8D5B3E", E: "#0d0820", M: "#5E2A36", C: "#3E6FD8", D: "#3561BE", T: "#7AA8FF", W: "#BFD4FF", P: "#2B2470", O: "#E9E6FF", G: "#3EF5C8", X: "#2B2470" },
  },
};

export type Pose = "walk" | "work" | "idle";

/** All frames for one look. Walk = 4 frames, work = 2 frames (typing), idle = 2 frames (breathing). */
export function crewFrames(look: CrewLook): Record<Pose, Sprite[]> {
  const head = (dy = 0) => shift(stack(FACE, HAIR[look.hair], ...(look.extra ?? []).map((e) => EXTRA[e])), dy);
  const body = (dy = 0) => shift(BODY[look.body], dy);
  const prop = look.prop ? PROP[look.prop] : undefined;
  const palette = { ...look.palette, "*": look.palette["*"] ?? look.palette.H };
  const frame = (legs: Layer, arm: Layer, dy: number, withProp = true): Sprite => ({
    rows: stack(legs, body(dy), head(dy), shift(arm, dy), withProp && prop ? shift(prop, dy) : undefined),
    palette,
  });
  const walkArm = prop ? ARM.hold : undefined;
  return {
    walk: [
      frame(LEGS.stride, walkArm ?? ARM.fwd, 1),
      frame(LEGS.passA, walkArm ?? ARM.down, 0),
      frame(LEGS.stride, walkArm ?? ARM.back, 1),
      frame(LEGS.passA, walkArm ?? ARM.down, 0),
    ],
    work: [frame(LEGS.desk, ARM.type, 0, false), frame(LEGS.desk, ARM.type2, 0, false)],
    idle: [frame(LEGS.stand, prop ? ARM.hold : ARM.down, 0), frame(LEGS.stand, prop ? ARM.hold : ARM.down, 1)],
  };
}

/** A generic crew member (used in the bar and for agents added later): pick colours from one accent. */
export function genericLook(accent: string): CrewLook {
  return { hair: "neat", body: "hoodie", palette: { H: "#3B2518", S: "#F0C39B", E: "#1a1030", M: "#B5506A", C: accent, D: accent, T: "#FFFFFF", W: "#FFFFFF", P: "#26214F", O: "#1E1530" } };
}
