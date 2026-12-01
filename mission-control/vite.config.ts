import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { config } from "./mission.config";

export default defineConfig({
  plugins: [react()],
  build: { chunkSizeWarningLimit: 1500 },
  server: {
    port: 5173,
    proxy: { "/api": `http://127.0.0.1:${process.env.PORT || config.server.port}` },
  },
});
