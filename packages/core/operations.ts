import { Management, roleSchema, roles } from "../flagsmith-client/index.ts";
import { capture, snapshot, store, type DB } from "./store.ts";
import { diff } from "./model.ts";
import { apply, propose, expiryPolicy } from "./recovery.ts";
import { z } from "zod";
const env = roleSchema,
  uuid = z.uuid(),
  names = z.array(z.string().min(1).max(200)).min(1).max(100);
export const action = z.discriminatedUnion("op", [
  z.object({ op: z.literal("health") }),
  z.object({ op: z.literal("flags"), env }),
  z.object({ op: z.literal("diff"), env, other: env }),
  z.object({ op: z.literal("snapshot"), env }),
  z.object({ op: z.literal("snapshots"), env }),
  z.object({ op: z.literal("history"), env }),
  z.object({ op: z.literal("compare"), env, left: uuid, right: uuid }),
  z.object({ op: z.literal("preview"), env, id: uuid, names }),
  z.object({ op: z.literal("approve"), id: uuid, confirmation: uuid }),
  z.object({
    op: z.literal("ack"),
    env,
    other: env,
    fingerprint: z.string().regex(/^[a-f0-9]{64}$/),
  }),
  z.object({
    op: z.literal("impact"),
    env,
    identity: z.enum(["demo-guest", "demo-member"]),
  }),
  z.object({ op: z.literal("overview"), env }),
]);
export function history(db: DB, env: string) {
  return db
    .prepare("SELECT * FROM events WHERE env=? ORDER BY id DESC LIMIT 100")
    .all(env)
    .map((r) => ({ ...r, detail: JSON.parse(String(r.detail)) }));
}
export async function operate(input: unknown, actor: string) {
  const a = action.parse(input),
    db = store();
  try {
    if (a.op === "history") return history(db, a.env);
    if (a.op === "snapshots")
      return db
        .prepare(
          "SELECT id,env,time,hash FROM snapshots WHERE env=? ORDER BY rowid DESC LIMIT 100",
        )
        .all(a.env);
    if (a.op === "compare")
      return diff(snapshot(db, a.left, a.env), snapshot(db, a.right, a.env));
    if (a.op === "ack") {
      db.prepare("INSERT OR REPLACE INTO acknowledgements VALUES(?,?,?)").run(
        [a.env, a.other, a.fingerprint].join("|"),
        actor,
        new Date().toISOString(),
      );
      return { acknowledged: true };
    }
    const api = new Management();
    switch (a.op) {
      case "health":
        return {
          projects: (await api.projects()).map((p) => p.name),
          writes: process.env.FLAGPILOT_WRITES === "true",
          endpoint: "127.0.0.1:8000",
        };
      case "flags":
        return api.states(a.env);
      case "snapshot":
        return { id: capture(db, a.env, await api.states(a.env)) };
      case "preview":
        return await propose(db, api, a.env, a.id, a.names);
      case "approve":
        return await apply(db, api, a.id, actor, a.confirmation);
      case "impact": {
        const { evaluate } = await import("../flagsmith-client/sdk.ts");
        return await evaluate((await api.context(a.env)).api_key, a.identity);
      }
      case "diff": {
        const [left, right] = await Promise.all([
          api.states(a.env),
          api.states(a.other),
        ]);
        return diff(left, right).map((r) => ({
          ...r,
          acknowledged: !!db
            .prepare("SELECT 1 FROM acknowledgements WHERE key=?")
            .get([a.env, a.other, r.fingerprint].join("|")),
        }));
      }
      case "overview": {
        const observed = await api.states(a.env),
          expiry = expiryPolicy();
        return {
          flags: observed.length,
          expired: observed
            .filter(
              (s) => expiry[s.name] && Date.parse(expiry[s.name]) <= Date.now(),
            )
            .map((s) => ({ name: s.name, date: expiry[s.name] })),
          environments: roles,
          events: history(db, a.env),
          snapshots: db
            .prepare("SELECT count(*) AS n FROM snapshots WHERE env=?")
            .get(a.env)?.n,
        };
      }
    }
  } finally {
    db.close();
  }
}
