/**
 * Integration adapters. Each real service gets ONE file in this folder that implements
 * one of these interfaces. Keys come from .env.local (see .env.example), never from code.
 * Adapters only read data in, or prepare drafts. Nothing is sent or posted without
 * your Approve in the Approvals room.
 */
export interface Adapter {
  id: string;
  name: string;
  /** Which .env.local variables it needs. */
  env: string[];
  configured(): boolean;
  /** Pull new data into the database. Returns a short human message. */
  sync?(): Promise<string>;
}
