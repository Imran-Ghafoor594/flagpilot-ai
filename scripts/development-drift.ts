import { Management } from "../packages/flagsmith-client/index.ts";
if (
  process.env.FLAGSMITH_PROJECT !== "FlagPilot Demo" ||
  process.env.FLAGPILOT_WRITES !== "true" ||
  !process.argv.includes("--confirm")
)
  throw Error("Demo project, write mode and confirmation required");
const api = new Management();
const current = (await api.states("Development")).find(
  (s) => s.name === "experimental_checkout",
);
if (!current) throw Error("Run demo initialization first");
if (!current.enabled) await api.update(current, { ...current, enabled: true });
if (
  !(await api.states("Development")).find((s) => s.uuid === current.uuid)
    ?.enabled
)
  throw Error("Development drift unverified");
console.log("Verified experimental_checkout enabled in Development.");
