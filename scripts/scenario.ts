import { Management, type Role } from "../packages/flagsmith-client/index.ts";
import { store, capture, event } from "../packages/core/store.ts";
const env: Role = "Demo Production";
if (
  process.env.FLAGPILOT_WRITES !== "true" ||
  process.env.FLAGSMITH_PROJECT !== "FlagPilot Demo" ||
  !process.argv.includes("--confirm")
)
  throw Error("Local demo project, write mode and --confirm required");
const api = new Management(),
  db = store();
try {
  const states = await api.states(env);
  if (states.length !== 2 || states.some((s) => s.enabled || !s.writable))
    throw Error("Expected both simple demo flags off");
  const snapshot = capture(db, env, states);
  console.log("Recovery snapshot", snapshot);
  for (const name of ["experimental_checkout", "inject_checkout_failure"]) {
    const before = (await api.states(env)).find((s) => s.name === name);
    if (!before || before.enabled) throw Error("Stale demo state");
    event(db, env, "scenario", "approved demo activation", {
      name,
      snapshot,
      actor: process.env.FLAGPILOT_OPERATOR,
    });
    await api.update(before, { ...before, enabled: true });
    const observed = (await api.states(env)).find(
      (s) => s.uuid === before.uuid,
    );
    if (!observed?.enabled) throw Error("Demo activation unverified");
    event(db, env, "scenario", "verification", {
      actor: process.env.FLAGPILOT_OPERATOR,
      status: "verified",
      observed,
    });
  }
} finally {
  db.close();
}
