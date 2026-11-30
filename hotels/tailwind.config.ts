import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Syncopate"', "system-ui", "sans-serif"],
        sans: ['"Inter Variable"', "system-ui", "-apple-system", "Segoe UI", "sans-serif"],
      },
      colors: {
        navy: { 950: "#070A24", 900: "#0B1033", 800: "#141A4A" },
        plum: { 800: "#2A1260", 600: "#5B2A9E", 400: "#8B5CF6" },
        sand: { 50: "#FBFAF7", 100: "#F4F1EA" },
      },
      backgroundImage: {
        brand: "linear-gradient(120deg, #0B1033 0%, #2A1260 55%, #5B2A9E 100%)",
      },
      letterSpacing: { wider2: "0.18em" },
    },
  },
  plugins: [],
};
export default config;
