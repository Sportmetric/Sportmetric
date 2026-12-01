/**
 * Placeholder pixel art, drawn as text: each character is one pixel, "." is transparent,
 * and the palette maps characters to colours. To swap in real art, replace a sprite here
 * (or use an <img> in rooms.tsx); nothing else depends on the drawings.
 */
export interface Sprite {
  rows: string[];
  palette: Record<string, string>;
}

const SKIN = "#F2C09A";
const DARK = "#120A30";

/** Crew member: two walking frames. Colour = agent colour, hair varies. */
export function crewSprite(color: string, hair = "#3B2A20"): [Sprite, Sprite] {
  const top = [
    "....HHHH....",
    "...HHHHHH...",
    "...HSSSSH...",
    "...SESSES...",
    "...SSSSSS...",
    "....SMMS....",
    "..CCCCCCCC..",
    ".SCCVCCVCCS.",
    ".S.CCCCCC.S.",
    "...CCCCCC...",
    "...PPPPPP...",
  ];
  const palette = { H: hair, S: SKIN, E: DARK, M: "#C0587A", C: color, V: "#FFFFFF66", P: "#2B2470", B: DARK };
  return [
    { rows: [...top, "...PP..PP...", "...PP..PP...", "...BB..BB..."], palette },
    { rows: [...top, "..PP....PP..", "..PP....PP..", "..BB....BB.."], palette },
  ];
}

export const bot = (color: string): Sprite => ({
  rows: [
    "....AA....",
    "....AA....",
    "..GGGGGG..",
    ".GGEGGEGG.",
    ".GGGGGGGG.",
    "..GGMMGG..",
    "...GGGG...",
    ".GGGGGGGG.",
    ".G.GGGG.G.",
    "...GGGG...",
    "...G..G...",
    "..GG..GG..",
  ],
  palette: { A: color, G: "#B8B4E0", E: color, M: "#5B5490" },
});

export const desk = (screen: string): Sprite => ({
  rows: [
    "....MMMMMMMM....",
    "....MSSSSSSM....",
    "....MSTSSTSM....",
    "....MSSSSSSM....",
    "....MMMMMMMM....",
    ".......MM.......",
    "DDDDDDDDDDDDDDDD",
    "DLLLLLLLLLLLLLLD",
    ".D............D.",
    ".D............D.",
    ".D............D.",
    ".D............D.",
  ],
  palette: { M: "#433A8A", S: screen, T: "#FFFFFF", D: "#2B1F66", L: "#5A47B0" },
});

export const shelf: Sprite = {
  rows: [
    "FFFFFFFFFFFFFFFF",
    "F.AAA.BBB..CCC.F",
    "F.AAA.BBB..CCC.F",
    "FFFFFFFFFFFFFFFF",
    "F..BBB.CCC.AAA.F",
    "F..BBB.CCC.AAA.F",
    "FFFFFFFFFFFFFFFF",
    "F.CCC..AAA.BBB.F",
    "F.CCC..AAA.BBB.F",
    "FFFFFFFFFFFFFFFF",
    "F..............F",
    "F..............F",
  ],
  palette: { F: "#5A47B0", A: "#FFB347", B: "#3EF5C8", C: "#FF4FD8" },
};

export const crate = (c = "#C98A4B"): Sprite => ({
  rows: ["CCCCCCCC", "CDCCCCDC", "CCDCCDCC", "CCCDDCCC", "CCCDDCCC", "CCDCCDCC", "CDCCCCDC", "CCCCCCCC"],
  palette: { C: c, D: "#7A4E25" },
});

export const plant: Sprite = {
  rows: ["..G..G..", ".GGG.GG.", "GGLGGGG.", ".GGGLGG.", "..GGGG..", "...GG...", ".PPPPPP.", ".PPPPPP.", "..PPPP.."],
  palette: { G: "#3EF58A", L: "#9CFFB8", P: "#B05A3A" },
};

export const rack: Sprite = {
  rows: ["RRRRRRRR", "RLGLRLBR", "RRRRRRRR", "RLBLRLGR", "RRRRRRRR", "RLGLRLPR", "RRRRRRRR", "RLPLRLGR", "RRRRRRRR", "RLGLRLBR", "RRRRRRRR", "R......R"],
  palette: { R: "#2E2766", L: "#433A8A", G: "#5CFF8A", B: "#7AA8FF", P: "#FF4FD8" },
};

export const coins: Sprite = {
  rows: ["..YYYY..", ".YOOOOY.", "..YYYY..", ".YOOOOY.", "..YYYY..", ".YOOOOY.", "..YYYY..", ".YOOOOY."],
  palette: { Y: "#FFE07A", O: "#FFB347" },
};

export const camera: Sprite = {
  rows: ["..KKKKKK..", ".KKLLKKKK.", ".KLLLLKRK.", ".KKLLKKKK.", "..KKKKKK..", "....KK....", "....KK....", "...K..K...", "..K....K..", ".K......K."],
  palette: { K: "#2B2470", L: "#7AA8FF", R: "#FF5470" },
};

export const lamp: Sprite = {
  rows: [".LLLLLL.", "LLLLLLLL", "...SS...", "...SS...", "...SS...", "...SS...", "..SSSS.."],
  palette: { L: "#FFE07A", S: "#433A8A" },
};

export const chartBoard = (c1: string, c2: string): Sprite => ({
  rows: [
    "MMMMMMMMMMMMMMMMMM",
    "M................M",
    "M.............B..M",
    "M..........B..B..M",
    "M.......A..B..B..M",
    "M....A..A..B..B..M",
    "M.A..A..A..B..B..M",
    "M.A..A..A..B..B..M",
    "MMMMMMMMMMMMMMMMMM",
  ],
  palette: { M: "#433A8A", A: c1, B: c2 },
});

export const conveyor: Sprite = {
  rows: ["BBBBBBBBBBBBBBBBBBBBBBBB", "RYRYRYRYRYRYRYRYRYRYRYRY", "BBBBBBBBBBBBBBBBBBBBBBBB", ".L........L.........L..."],
  palette: { B: "#433A8A", R: "#2B2470", Y: "#FFB347", L: "#5A47B0" },
};

export const stamp: Sprite = {
  rows: ["..HHHH..", "..HHHH..", "...HH...", "...HH...", ".GGGGGG.", "GGGGGGGG"],
  palette: { H: "#B98BFF", G: "#5CFF8A" },
};

export const bar: Sprite = {
  rows: [
    "TTTTTTTTTTTTTTTTTTTTTTTT",
    "WWWWWWWWWWWWWWWWWWWWWWWW",
    "W.PPPP....PPPP....PPPP.W",
    "W.PPPP....PPPP....PPPP.W",
    "WWWWWWWWWWWWWWWWWWWWWWWW",
    "W......................W",
  ],
  palette: { T: "#FF4FD8", W: "#3A2A7A", P: "#5A47B0" },
};

export const glass = (c: string): Sprite => ({
  rows: ["GGGGGG", ".GLLG.", "..GG..", "..GG..", ".GGGG."],
  palette: { G: "#E9E6FF99", L: c },
});

export const window_: Sprite = {
  rows: ["FFFFFFFFFF", "FSSSSSSSSF", "FSSWSSSSSF", "FSSSSSSSWF", "FSWSSSSSSF", "FSSSSSWSSF", "FFFFFFFFFF"],
  palette: { F: "#433A8A", S: "#0A0E2E", W: "#FFFFFF" },
};
