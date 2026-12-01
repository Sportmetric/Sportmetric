import type { Config } from "tailwindcss";
import { config } from "./mission.config";

const c = config.colors;
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        wide: ['"Orbitron"', "system-ui", "sans-serif"],
        pixel: ['"Press Start 2P"', "monospace"],
        mono: ['"Space Mono"', "ui-monospace", "monospace"],
      },
      colors: {
        navy: c.navy, deep: c.deep, purple: c.purple, pink: c.pink, magenta: c.magenta,
        teal: c.teal, amber: c.amber, green: c.green, blue: c.blue, red: c.red, ink: c.ink, dim: c.dim,
      },
    },
  },
  plugins: [],
} satisfies Config;
