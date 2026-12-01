/** Local API server: http://localhost:8787/api (the web app proxies /api here). */
import { existsSync } from "node:fs";
import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { Hono } from "hono";
import { config } from "../mission.config";

if (existsSync(".env.local") && typeof process.loadEnvFile === "function") process.loadEnvFile(".env.local");

const { sqlite } = await import("./db/client");
const { isEmpty, seedDemo } = await import("./db/seed");
const { api } = await import("./api/routes");
const { startScheduler } = await import("./agents/runner");
const { startTelegram } = await import("./notify/telegram");
const { startSocialSync } = await import("./notify/socialbot");

// First run: fill the station with demo data (unless you cleared it on purpose before).
if (isEmpty() && sqlite.pragma("user_version", { simple: true }) === 0) {
  seedDemo();
  console.log("[db] Loaded demo data. Use 'Clear demo data' in the Data dock to remove it.");
}

const app = new Hono();
app.route("/api", api);
// After `npm run build`, the same server also serves the app itself.
app.use("/*", serveStatic({ root: "./dist" }));
app.get("*", serveStatic({ path: "./dist/index.html" }));

const port = Number(process.env.PORT) || config.server.port;
serve({ fetch: app.fetch, port, hostname: "127.0.0.1" }, () => console.log(`[api] Mission Control API on http://localhost:${port}/api`));
startScheduler();
startTelegram();
startSocialSync();
