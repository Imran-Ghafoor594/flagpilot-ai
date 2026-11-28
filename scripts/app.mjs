import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
const root = fileURLToPath(new URL("../", import.meta.url));
const demo = process.argv[2] === "demo";
const keys = demo
  ? ["FLAGPILOT_DEMO_KEY", "FLAGPILOT_DB"]
  : [
      "FLAGPILOT_TOKEN",
      "FLAGPILOT_OPERATOR",
      "FLAGPILOT_WRITES",
      "FLAGSMITH_MANAGEMENT_KEY",
      "FLAGSMITH_PROJECT",
      "FLAGPILOT_FLAGS",
      "FLAGPILOT_RISKY_FLAGS",
      "FLAGPILOT_EXPIRY",
      "FLAGPILOT_DB",
    ];
const env = { ...process.env };
for (const k of Object.keys(env))
  if (/^(FLAG|POSTGRES_|DJANGO_|WAREHOUSE_)/.test(k) && !keys.includes(k))
    delete env[k];
env.FLAGPILOT_DB = resolve(root, env.FLAGPILOT_DB || "data/flagpilot.sqlite");
const child = spawn(
  process.execPath,
  [
    resolve(root, "node_modules/next/dist/bin/next"),
    process.argv.includes("--production") ? "start" : "dev",
    demo ? "apps/demo" : "apps/web",
    "-H",
    "127.0.0.1",
    "-p",
    demo ? "3001" : "3000",
  ],
  { cwd: root, env, stdio: "inherit" },
);
for (const signal of ["SIGTERM", "SIGINT"])
  process.on(signal, () => child.kill(signal));
child.on("exit", (code) => process.exit(code ?? 1));
