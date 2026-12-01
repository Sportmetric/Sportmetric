/**
 * Import a Control Center backup from the command line (same as Data dock → Import backup):
 *   npm run import:backup -- path/to/innometrics-backup.json
 */
import { readFileSync } from "node:fs";

const file = process.argv[2];
if (!file) {
  console.error("Usage: npm run import:backup -- path/to/backup.json");
  process.exit(1);
}
const { importControlCenterBackup } = await import("../server/lib/importers");
const counts = importControlCenterBackup(JSON.parse(readFileSync(file, "utf8")));
console.log("Imported:", Object.entries(counts).map(([k, v]) => `${v} ${k}`).join(", "));
