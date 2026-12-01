import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { config } from "../../mission.config";
import * as schema from "./schema";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const file = resolve(root, process.env.DATABASE_FILE || config.server.databaseFile);
mkdirSync(dirname(file), { recursive: true });

export const sqlite = new Database(file);
sqlite.pragma("journal_mode = WAL");
sqlite.pragma("foreign_keys = OFF");

export const db = drizzle(sqlite, { schema });
migrate(db, { migrationsFolder: resolve(root, "server/db/migrations") });

export type DB = typeof db;
export { schema };
export const newId = (prefix: string) => `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
export const nowISO = () => new Date().toISOString();
