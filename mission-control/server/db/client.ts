import { BetterSQLiteSession } from "drizzle-orm/better-sqlite3/session";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { createTableRelationsHelpers, extractTablesRelationalConfig } from "drizzle-orm/relations";
import { BaseSQLiteDatabase, SQLiteSyncDialect } from "drizzle-orm/sqlite-core";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { config } from "../../mission.config";
import { NodeSqlite } from "./node-sqlite";
import * as schema from "./schema";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const file = resolve(root, process.env.DATABASE_FILE || config.server.databaseFile);
mkdirSync(dirname(file), { recursive: true });

export const sqlite = new NodeSqlite(file);
sqlite.pragma("journal_mode = WAL");
sqlite.pragma("foreign_keys = OFF");

// Drizzle on top of Node's built-in SQLite (same session the better-sqlite3 driver uses).
const dialect = new SQLiteSyncDialect();
const tables = extractTablesRelationalConfig(schema, createTableRelationsHelpers);
const relational = { fullSchema: schema, schema: tables.tables, tableNamesMap: tables.tableNamesMap };
const session = new BetterSQLiteSession(sqlite as any, dialect, relational, {});
export const db = new BaseSQLiteDatabase("sync", dialect, session as any, relational as any) as unknown as import("drizzle-orm/better-sqlite3").BetterSQLite3Database<typeof schema>;

migrate(db, { migrationsFolder: resolve(root, "server/db/migrations") });

export type DB = typeof db;
export { schema };
export const newId = (prefix: string) => `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
export const nowISO = () => new Date().toISOString();
