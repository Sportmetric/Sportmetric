/**
 * Uses the SQLite that is built into Node.js (node:sqlite), so `npm install` never has to
 * compile anything (no Visual Studio / Xcode needed). It offers the small part of the
 * better-sqlite3 API that Drizzle and this app use: prepare/run/all/get/raw, exec,
 * pragma and transaction.
 */
import { DatabaseSync, type StatementSync } from "node:sqlite";

type Param = string | number | bigint | null | Uint8Array;
const norm = (params: unknown[]): Param[] =>
  params.map((p) => (p === undefined ? null : typeof p === "boolean" ? (p ? 1 : 0) : (p as Param)));

class Statement {
  constructor(
    private db: DatabaseSync,
    private sql: string,
    private stmt: StatementSync,
    private arrays = false,
  ) {}
  run(...params: unknown[]) {
    const r = this.stmt.run(...norm(params));
    return { changes: Number(r.changes), lastInsertRowid: r.lastInsertRowid };
  }
  all(...params: unknown[]): any[] {
    return this.stmt.all(...norm(params)) as any[];
  }
  get(...params: unknown[]): any {
    return this.stmt.get(...norm(params));
  }
  /** Rows as arrays instead of objects (Drizzle uses this for selects). */
  raw() {
    if (this.arrays) return this;
    const s = this.db.prepare(this.sql);
    (s as any).setReturnArrays(true);
    return new Statement(this.db, this.sql, s, true);
  }
}

export class NodeSqlite {
  private db: DatabaseSync;
  private depth = 0;
  constructor(file: string) {
    this.db = new DatabaseSync(file);
  }
  prepare(sql: string) {
    return new Statement(this.db, sql, this.db.prepare(sql));
  }
  exec(sql: string) {
    this.db.exec(sql);
  }
  pragma(source: string, options: { simple?: boolean } = {}): any {
    if (source.includes("=")) {
      this.db.exec(`PRAGMA ${source}`);
      return undefined;
    }
    const rows = this.db.prepare(`PRAGMA ${source}`).all() as Record<string, unknown>[];
    return options.simple ? (rows[0] ? Object.values(rows[0])[0] : undefined) : rows;
  }
  /** Same shape as better-sqlite3: returns a function that runs `fn` inside a transaction. */
  transaction<A extends unknown[], R>(fn: (...args: A) => R) {
    return (...args: A): R => {
      const sp = `sp_${this.depth}`;
      this.exec(this.depth === 0 ? "BEGIN" : `SAVEPOINT ${sp}`);
      this.depth++;
      try {
        const r = fn(...args);
        this.depth--;
        this.exec(this.depth === 0 ? "COMMIT" : `RELEASE ${sp}`);
        return r;
      } catch (e) {
        this.depth--;
        this.exec(this.depth === 0 ? "ROLLBACK" : `ROLLBACK TO ${sp}`);
        throw e;
      }
    };
  }
}
