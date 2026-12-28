/**
 * Tiny .env loader for the db scripts (tsx does not auto-load .env files).
 * Precedence: real environment > .env.local > .env
 */
import { readFileSync, existsSync } from "node:fs";
import * as path from "node:path";

function loadFile(file: string, force = false) {
  if (!existsSync(file)) return;
  const text = readFileSync(file, "utf8");
  for (const rawLine of text.split("\n")) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq < 1) continue;
    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    if (force || !(key in process.env)) process.env[key] = value;
  }
}

export function loadEnv() {
  loadFile(path.resolve(process.cwd(), ".env"));
  // .env.local wins even over inherited environment (sandboxes often
  // export their own DATABASE_URL etc.)
  loadFile(path.resolve(process.cwd(), ".env.local"), true);
}
