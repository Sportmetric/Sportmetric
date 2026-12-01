/**
 * Pixel art for the station, drawn as text: one character = one pixel, "." = transparent.
 * Uppercase letters use the palette; a lowercase letter is the same colour in shadow.
 * An outline is added automatically. Characters live in characters.ts.
 * To swap in real art, replace a sprite here or use an <img> in rooms.tsx.
 */
export interface Sprite {
  rows: string[];
  palette: Record<string, string>;
  /** Outline colour (default: near-black purple). */
  outline?: string;
}

const METAL = "#4B4390";
const WOOD = "#5A47B0";

/** Desk with a monitor; `screen` tints the display. */
export const desk = (screen: string): Sprite => ({
  rows: [
    "......MMMMMMMMMMMM......",
    "......MNNNNNNNNNNM......",
    "......MNAN.NBN.NNM......",
    "......MNANNNBNCNNM......",
    "......MNANBNBNCNNM......",
    "......MNNNNNNNNNNM......",
    "......mMMMMMMMMMMm......",
    "..........mMMm..........",
    ".......K.mmmmmm.........",
    "DDDDDDDDDDDDDDDDDDDDDDDD",
    "dLLLLLLLLLLLLLLLLLLLLLLd",
    ".dd...............dDDDd.",
    ".dd...............dDDDd.",
    ".dd...............dDDDd.",
    ".dd...............ddddd.",
  ],
  palette: { M: "#3A3478", N: "#0E1030", A: screen, B: "#3EF5C8", C: "#FF4FD8", D: WOOD, L: "#7A64D8", K: "#E9E6FF" },
});

export const chair = (c: string): Sprite => ({
  rows: ["..CCCCC..", ".CCCCCCC.", ".CCCCCCC.", ".CCCCCCC.", ".cCCCCCc.", "..ccccc..", "CCCCCCCCC", "ccccccccc", "....M....", "....M....", ".MMMMMMM.", ".M.....M."],
  palette: { C: c, M: "#2E2766" },
});

export const shelf: Sprite = {
  rows: [
    "FFFFFFFFFFFFFFFFFFFFFF",
    "F.AAAA.BBBB...CCCCC..F",
    "F.AAAA.BBBB.D.CCCCC..F",
    "F.aaaa.bbbb.D.ccccc..F",
    "FFFFFFFFFFFFFFFFFFFFFF",
    "f.BBBBB..CCC..AAAAAA.f",
    "f.BBBBB..CCC..AAAAAA.f",
    "f.bbbbb..ccc..aaaaaa.f",
    "FFFFFFFFFFFFFFFFFFFFFF",
    "f..CCC.AAAAA..BBBB...f",
    "f..CCC.AAAAA..BBBB.D.f",
    "f..ccc.aaaaa..bbbb.D.f",
    "FFFFFFFFFFFFFFFFFFFFFF",
    "f.AAAAAAA..BBBB.CCC..f",
    "f.AAAAAAA..BBBB.CCC..f",
    "f.aaaaaaa..bbbb.ccc..f",
    "FFFFFFFFFFFFFFFFFFFFFF",
    "ff..................ff",
  ],
  palette: { F: "#5A5AA8", A: "#C98A4B", B: "#3EF5C8", C: "#FF4FD8", D: "#FFE07A" },
};

export const crate = (c = "#C98A4B"): Sprite => ({
  rows: ["CCCCCCCCCC", "CdCCCCCCdC", "CCdCCCCdCC", "CCCdCCdCCC", "CCCCddCCCC", "CCCCddCCCC", "CCCdCCdCCC", "CCdCCCCdCC", "CdCCCCCCdC", "cccccccccc"],
  palette: { C: c, D: c },
});

export const pallet: Sprite = {
  rows: ["BBBBBBBBBBBBBBBB", "B.TTTTT..TTTTT.B", "B.TTTTT..TTTTT.B", "bbbbbbbbbbbbbbbb", "WWWWWWWWWWWWWWWW", "w.ww..ww..ww..ww"],
  palette: { B: "#C98A4B", T: "#E9E6FF", W: "#8A6A3A" },
};

export const plant: Sprite = {
  rows: [
    "....G.....G.",
    "...GGG...GG.",
    "..GLGG..GGG.",
    ".GGLGGGGGLG.",
    "GGGGLGGGLGGG",
    ".gGGGLGLGGg.",
    "..gGGGLGGg..",
    "...ggGGgg...",
    "..PPPPPPPP..",
    "..PTTTTTTP..",
    "...PPPPPP...",
    "...pPPPPp...",
    "....pppp....",
  ],
  palette: { G: "#3EE68A", L: "#A6FFC9", P: "#B05A3A", T: "#D9774F" },
};

export const rack: Sprite = {
  rows: [
    "RRRRRRRRRR",
    "RLLLLLLLLR",
    "RLGLBLLLPR",
    "RLLLLLLLLR",
    "RRRRRRRRRR",
    "RLLLLLLLLR",
    "RLBLGLLLGR",
    "RLLLLLLLLR",
    "RRRRRRRRRR",
    "RLLLLLLLLR",
    "RLPLGLLLBR",
    "RLLLLLLLLR",
    "RRRRRRRRRR",
    "RLLLLLLLLR",
    "RLGLGLLLGR",
    "RLLLLLLLLR",
    "RRRRRRRRRR",
    "rr......rr",
  ],
  palette: { R: "#2E2766", L: "#3D3585", G: "#5CFF8A", B: "#7AA8FF", P: "#FF4FD8" },
};

export const safe: Sprite = {
  rows: [
    "SSSSSSSSSSSSSSSS",
    "SLLLLLLLLLLLLLLS",
    "SLDDDDDDDDDDDDLS",
    "SLDDDDYYYYDDDDLS",
    "SLDDDYYKKYYDDDLS",
    "SLDDDYKKKKYDDDLH",
    "SLDDDYKKKKYDDDLH",
    "SLDDDYYKKYYDDDLS",
    "SLDDDDYYYYDDDDLS",
    "SLDDDDDDDDDDDDLS",
    "SLLLLLLLLLLLLLLS",
    "ssssssssssssssss",
    ".ss..........ss.",
  ],
  palette: { S: "#6E6AB0", L: "#8C88CC", D: "#5A5698", Y: "#FFE07A", K: "#C9A23A", H: "#B8B4E0" },
};

export const coins: Sprite = {
  rows: ["...YYYY.....", "..YOOOOY....", "...YYYY.YYYY", "..YOOOOYOOOO", "...YYYY.YYYY", "..YOOOOYOOOO", "...YYYY.YYYY", "..YOOOOYOOOO", ".YYYYYY.YYYY", "YOOOOOOYOOOO"],
  palette: { Y: "#FFE07A", O: "#E0A030" },
};

export const moneyBag: Sprite = {
  rows: ["...TTTT...", "....TT....", "..BBBBBB..", ".BBBBBBBB.", "BBBBYYBBBB", "BBBYBBBBBB", "BBBBYYBBBB", "BBBBBBYBBB", "bBBBYYBBBb", ".bbbbbbbb."],
  palette: { B: "#C9A26A", T: "#8A6A3A", Y: "#5CFF8A" },
};

export const camera: Sprite = {
  rows: [
    "...KKKKKKK..",
    "..KKKKKKKKKL",
    "..KKLLKKKKKL",
    "..KLWLKKRKKL",
    "..KKLLKKKKKL",
    "..KKKKKKKKK.",
    ".....KK.....",
    ".....KK.....",
    ".....KK.....",
    "....KKKK....",
    "...K.KK.K...",
    "..K..KK..K..",
    ".K...KK...K.",
    "K....KK....K",
  ],
  palette: { K: "#2B2470", L: "#7AA8FF", W: "#FFFFFF", R: "#FF5470" },
};

export const ringLight: Sprite = {
  rows: [
    "...WWWWWW...",
    "..WW....WW..",
    ".WW......WW.",
    ".W........W.",
    ".W........W.",
    ".WW......WW.",
    "..WW....WW..",
    "...WWWWWW...",
    ".....KK.....",
    ".....KK.....",
    ".....KK.....",
    ".....KK.....",
    ".....KK.....",
    ".....KK.....",
    "....KKKK....",
    "...K.KK.K...",
    "..K..KK..K..",
    ".K...KK...K.",
  ],
  palette: { W: "#FFF4C2", K: "#2B2470" },
};

export const lamp: Sprite = {
  rows: [".LLLLLLLL.", "LLLLLLLLLL", "llllllllll", "....SS....", "....SS....", "....SS....", "....SS....", "....SS....", "...SSSS...", "..SSSSSS.."],
  palette: { L: "#FFE07A", S: "#433A8A" },
};

/** Wall screen with a bar chart. */
export const chartBoard = (c1: string, c2: string): Sprite => ({
  rows: [
    "MMMMMMMMMMMMMMMMMMMMMM",
    "MNNNNNNNNNNNNNNNNNNNNM",
    "MNNNNNNNNNNNNNNNNBBNNM",
    "MNNNNNNNNNNNNNBBNBBNNM",
    "MNNNNNNNNNAANNBBNBBNNM",
    "MNNNNNNAANAANNBBNBBNNM",
    "MNNAANNAANAANNBBNBBNNM",
    "MNNAANNAANAANNBBNBBNNM",
    "MNWWWWWWWWWWWWWWWWWWNM",
    "MMMMMMMMMMMMMMMMMMMMMM",
  ],
  palette: { M: "#3A3478", N: "#0E1030", A: c1, B: c2, W: "#9A93C9" },
});

/** Pin board with sticky notes. */
export const pinBoard: Sprite = {
  rows: [
    "FFFFFFFFFFFFFFFFFF",
    "FCCCCCCCCCCCCCCCCF",
    "FCYYYCCPPPCCCGGGCF",
    "FCYYYCCPPPCCCGGGCF",
    "FCCCCCCCCCCCCCCCCF",
    "FCCCPPPCCCYYYCCCCF",
    "FCCCPPPCCCYYYCBBCF",
    "FCCCCCCCCCCCCCBBCF",
    "FFFFFFFFFFFFFFFFFF",
  ],
  palette: { F: "#8A6A3A", C: "#C9A26A", Y: "#FFE07A", P: "#FF8AD8", G: "#7CF5C8", B: "#7AA8FF" },
};

export const sofa = (c: string): Sprite => ({
  rows: [
    "..CCCCCCCCCCCCCCCCCCCC..",
    ".CCCCCCCCCCCCCCCCCCCCCC.",
    ".CCCCCCCCCCcCCCCCCCCCCC.",
    "CCCCCCCCCCCcCCCCCCCCCCCC",
    "CcLLLLLLLLLLLLLLLLLLLLcC",
    "CcLLLLLLLLLLLLLLLLLLLLcC",
    "CcccccccccccccccccccccCC",
    "cccccccccccccccccccccccc",
    ".KK..................KK.",
  ],
  palette: { C: c, L: c, K: "#2E2766" },
});

export const coffeeTable: Sprite = {
  rows: ["TTTTTTTTTTTT", "tttttttttttt", ".K........K.", ".K..CC....K.", ".K........K."],
  palette: { T: "#7A64D8", K: "#2E2766", C: "#FFFFFF" },
};

export const conveyor: Sprite = {
  rows: ["BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB", "RYRRYRRYRRYRRYRRYRRYRRYRRYRRYRRYRRYR", "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb", ".LL..........LL..........LL......LL.", ".LL..........LL..........LL......LL."],
  palette: { B: "#4B4390", R: "#2B2470", Y: "#FFB347", L: "#3A3478" },
};

export const stampPress: Sprite = {
  rows: [
    "MMMMMMMMMMMM",
    "MLLLLLLLLLLM",
    "MMMMMMMMMMMM",
    "....MMMM....",
    "....MMMM....",
    "...HHHHHH...",
    "...HHHHHH...",
    "...hhhhhh...",
    "............",
    "............",
    ".GGGGGGGGGG.",
    "GGGGGGGGGGGG",
    "gggggggggggg",
  ],
  palette: { M: "#4B4390", L: "#FF4FD8", H: "#B98BFF", G: "#5CFF8A" },
};

export const bot = (color: string): Sprite => ({
  rows: [
    ".....AA.....",
    ".....AA.....",
    "...GGGGGG...",
    "..GGGGGGGG..",
    "..GNNNNNNG..",
    "..GNENNENG..",
    "..GNNNNNNG..",
    "...GGGGGG...",
    "....GGGG....",
    "..GGGGGGGG..",
    ".GGGTTTTGGG.",
    ".G.GGGGGG.G.",
    ".G.GGGGGG.G.",
    "...gGGGGg...",
    "...GG..GG...",
    "..ggg..ggg..",
  ],
  palette: { A: color, G: "#B8B4E0", N: "#1A1440", E: color, T: color },
});

export const barCounter: Sprite = {
  rows: [
    "TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT",
    "WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW",
    "WPPPPPPPWPPPPPPPWPPPPPPPWPPPPPPPPW",
    "WPPPPPPPWPPPPPPPWPPPPPPPWPPPPPPPPW",
    "WPPPPPPPWPPPPPPPWPPPPPPPWPPPPPPPPW",
    "WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW",
    "NNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNN",
    "wwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwww",
  ],
  palette: { T: "#FF4FD8", W: "#3A2A7A", P: "#4B3A9A", N: "#FF5470" },
};

export const stool: Sprite = {
  rows: ["CCCCCC", "cccccc", "..MM..", "..MM..", "..MM..", ".MMMM.", "M....M"],
  palette: { C: "#FF5470", M: "#433A8A" },
};

export const bottles: Sprite = {
  rows: [
    "FFFFFFFFFFFFFFFFFFFFFFFF",
    "..A.....B....C....D.....",
    "..A....BBB...C...DDD..E.",
    ".AAA...BBB..CCC..DDD.EEE",
    ".AAA...BBB..CCC..DDD.EEE",
    ".AAA...BBB..CCC..DDD.EEE",
    "FFFFFFFFFFFFFFFFFFFFFFFF",
  ],
  palette: { F: "#5A47B0", A: "#5CFF8A", B: "#FF4FD8", C: "#FFB347", D: "#7AA8FF", E: "#3EF5C8" },
};

export const glass = (c: string): Sprite => ({
  rows: ["GGGGGG", "GLLLLG", ".GLLG.", "..GG..", "..GG..", ".GGGG."],
  palette: { G: "#E9E6FFAA", L: c },
});

/** Window to space with stars and a small planet. */
export const window_: Sprite = {
  rows: [
    "FFFFFFFFFFFFFFFFFFFF",
    "FNNNNNNNNNNNNNNNNNNF",
    "FNNWNNNNNNNNNNNNWNNF",
    "FNNNNNNNNNNPPPNNNNNF",
    "FNNNNNNNNNPPPPpNNNNF",
    "FNNNNNWNNNPPPppNNNNF",
    "FNNNNNNNNNNppPNNNNNF",
    "FNWNNNNNNNNNNNNNNNNF",
    "FNNNNNNNNNNNNNNNWNNF",
    "FNNNNNWNNNNNNNNNNNNF",
    "FFFFFFFFFFFFFFFFFFFF",
  ],
  palette: { F: "#5A5AA8", N: "#0A0E2E", W: "#FFFFFF", P: "#FF8A5C" },
};

/** Projector base of the hologram table (the floating chart is CSS). */
export const holoTable: Sprite = {
  rows: ["..LLLLLLLLLLLLLLLL..", ".LBBBBBBBBBBBBBBBBL.", "MMMMMMMMMMMMMMMMMMMM", "mMMMMMMMMMMMMMMMMMMm", "...mMMMMMMMMMMMMm...", "....mmmmmmmmmmmm...."],
  palette: { L: "#7AA8FF", B: "#3EF5C8", M: METAL },
};

export const greenScreen: Sprite = {
  rows: ["KKKKKKKKKKKKKKKKKKKK", "GGGGGGGGGGGGGGGGGGGG", "GGGGGGGGGGGGGGGGGGGG", "GGGGGGGGGGGGGGGGGGGG", "GGGGGGGGGGGGGGGGGGGG", "GGGGGGGGGGGGGGGGGGGG", "GGGGGGGGGGGGGGGGGGGG", "GGGGGGGGGGGGGGGGGGGG", "GGGGGGGGGGGGGGGGGGGG", "GGGGGGGGGGGGGGGGGGGG", "GGGGGGGGGGGGGGGGGGGG", "GGGGGGGGGGGGGGGGGGGG", "gGGGGGGGGGGGGGGGGGGg", "ggggggggggggggggggg."],
  palette: { K: "#2B2470", G: "#2FBF6A" },
};
