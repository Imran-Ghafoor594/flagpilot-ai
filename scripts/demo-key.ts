import { Management } from "../packages/flagsmith-client/index.ts";
import { readFileSync, writeFileSync } from "node:fs";
if (process.env.FLAGSMITH_PROJECT !== "FlagPilot Demo")
  throw Error("Demo project required");
const env = await new Management().context("Demo Production");
if (!/^[a-zA-Z0-9_-]+$/.test(env.api_key))
  throw Error("Invalid environment key");
const path = new URL("../.env", import.meta.url);
const config = readFileSync(path, "utf8")
  .split("\n")
  .filter((l) => !l.startsWith("FLAGPILOT_DEMO_KEY="))
  .join("\n");
writeFileSync(
  path,
  config.trimEnd() + "\nFLAGPILOT_DEMO_KEY=" + env.api_key + "\n",
  { mode: 0o600 },
);
