#!/usr/bin/env node
import { operate } from "../core/operations.ts";
const [op, ...args] = process.argv.slice(2);
const help = `flagpilot <command> [arguments] [--json]
health | flags ENV | diff ENV OTHER | snapshot ENV --confirm
snapshots ENV | history ENV | preview ENV SNAPSHOT FLAG [FLAG ...]
compare ENV OLDER NEWER | impact ENV demo-guest
Environments: Development, Staging, "Demo Production"
Exit codes: 0 success, 1 operational failure, 2 usage error.`;
if (!op || ["-h", "help", "--help"].includes(op)) {
  console.log(help);
  process.exit(0);
}
const positional = args.filter((x) => !["--json", "--confirm"].includes(x));
const [env, second, third] = positional;
const counts: Record<string, [number, number]> = {
  health: [0, 0],
  flags: [1, 1],
  diff: [2, 2],
  snapshot: [1, 1],
  snapshots: [1, 1],
  history: [1, 1],
  preview: [3, 102],
  compare: [3, 3],
  impact: [2, 2],
};
if (
  !Object.hasOwn(counts, op) ||
  positional.length < counts[op][0] ||
  positional.length > counts[op][1] ||
  (op === "snapshot" && !args.includes("--confirm"))
) {
  console.error(help);
  process.exit(2);
}
try {
  const result = await operate(
    {
      op,
      env,
      other: second,
      id: second,
      identity: second,
      left: second,
      right: third,
      names: positional.slice(2),
    },
    process.env.FLAGPILOT_OPERATOR || "local-cli",
  );
  if (args.includes("--json")) console.log(JSON.stringify(result));
  else console.dir(result, { depth: null, colors: process.stdout.isTTY });
} catch (e) {
  console.error(e instanceof Error ? e.message : "Operation failed");
  process.exitCode = 1;
}
