import { randomUUID } from "node:crypto";
import { z } from "zod";
import {
  Management,
  stateSchema,
  roleSchema,
  type Role,
  type State,
} from "../flagsmith-client/index.ts";
import { assess, changes, digest } from "./model.ts";
import { capture, event, snapshot, type DB } from "./store.ts";
type Adapter = Pick<Management, "states" | "update">;
const entry = z.object({ before: stateSchema, after: stateSchema });
export function expiryPolicy() {
  return z
    .record(z.string(), z.iso.date())
    .parse(JSON.parse(process.env.FLAGPILOT_EXPIRY || "{}"));
}
export function risk(a: State, b: State, role: Role) {
  return assess(
    a,
    b,
    role === "Demo Production",
    expiryPolicy()[a.name],
    (process.env.FLAGPILOT_RISKY_FLAGS || "inject_checkout_failure").split(","),
  );
}
export async function propose(
  db: DB,
  api: Adapter,
  env: Role,
  id: string,
  names: string[],
) {
  const selected = changes(await api.states(env), snapshot(db, id, env), names);
  const proposal = randomUUID();
  const items = selected.map(({ before, after }) => ({
    before,
    after,
    risk: risk(before, after, env),
  }));
  db.prepare("INSERT INTO proposals VALUES(?,?,?,?,?,NULL)").run(
    proposal,
    Date.now(),
    env,
    JSON.stringify({ snapshot: id, items }),
    "pending",
  );
  return { proposal, env, items };
}
export async function apply(
  db: DB,
  api: Adapter,
  id: string,
  actor: string,
  confirmation: string,
) {
  if (process.env.FLAGPILOT_WRITES !== "true" || confirmation !== id || !actor)
    throw Error("Explicit approval and write mode required");
  const row = db
    .prepare("SELECT * FROM proposals WHERE id=? AND status='pending'")
    .get(id);
  if (!row || Date.now() - Number(row.time) > 300000)
    throw Error("Expired or consumed proposal");
  const env = roleSchema.parse(row.env),
    p = z
      .object({ snapshot: z.string(), items: z.array(entry) })
      .parse(JSON.parse(String(row.body)));
  const baseline = snapshot(db, p.snapshot, env);
  // Claim the environment before network I/O. An interrupted writer leaves a visible unresolved action.
  const claimed = db
    .prepare(
      "UPDATE proposals SET status='applying',actor=? WHERE id=? AND status='pending' AND NOT EXISTS(SELECT 1 FROM proposals WHERE env=? AND status='applying')",
    )
    .run(actor, id, env);
  if (!claimed.changes) throw Error("Another recovery is in progress");
  const outcomes: { name: string; status: string; observed?: State }[] = [];
  let status = "failed";
  try {
    const live = await api.states(env);
    const checked = changes(
      live,
      baseline,
      p.items.map((i) => i.before.name),
    );
    if (digest(checked) !== digest(p.items)) throw Error("Stale approval");
    for (const item of p.items) {
      const fresh = await api.states(env),
        before = fresh.find((s) => s.name === item.before.name);
      if (digest(before ?? null) !== digest(item.before))
        throw Error("Concurrent change");
      const evidence = capture(db, env, fresh);
      event(db, env, "rollback", "write-intent", {
        actor,
        id,
        evidence,
        before,
        desired: item.after,
      });
      let writeError = false;
      try {
        await api.update(item.before, item.after);
      } catch {
        writeError = true;
      }
      let observed: State | undefined;
      try {
        observed = (await api.states(env)).find(
          (s) => s.name === item.before.name,
        );
      } catch {
        /* The write may have arrived. */
      }
      const verified =
        observed?.uuid === item.after.uuid &&
        observed.enabled === item.after.enabled &&
        observed.value === item.after.value;
      const outcome = {
        name: item.before.name,
        status: writeError
          ? "write-error"
          : verified
            ? "verified"
            : "unverified",
        observed,
      };
      outcomes.push(outcome);
      event(db, env, "rollback", "verification", { actor, id, ...outcome });
      if (outcome.status !== "verified") throw Error(outcome.status);
    }
    status = "verified";
  } catch (e) {
    status = outcomes.some((o) => o.status === "verified")
      ? "partial"
      : outcomes.some(
            (o) => o.status === "unverified" || o.status === "write-error",
          )
        ? "unconfirmed"
        : "rejected";
    event(db, env, "rollback", status, {
      actor,
      id,
      reason: e instanceof Error ? e.message : "Recovery failed",
    });
  } finally {
    db.prepare("UPDATE proposals SET status=? WHERE id=?").run(status, id);
  }
  event(db, env, "rollback", status, { actor, id, outcomes });
  return { id, status, outcomes };
}
