import { Management, roles } from "../packages/flagsmith-client/index.ts";
import { store, event } from "../packages/core/store.ts";
import { diff } from "../packages/core/model.ts";
import { risk } from "../packages/core/recovery.ts";
const db = store(),
  api = new Management();
do {
  for (const env of roles) {
    try {
      const next = await api.states(env);
      db.exec("BEGIN IMMEDIATE");
      try {
        const last = db
          .prepare("SELECT body FROM observations WHERE env=?")
          .get(env);
        if (last)
          for (const row of diff(JSON.parse(String(last.body)), next)) {
            if (row.reasons.length) {
              const locallyVerified =
                row.right &&
                db
                  .prepare(
                    "SELECT 1 FROM events WHERE env=? AND kind='verification' AND json_extract(detail,'$.status')='verified' AND json_extract(detail,'$.observed.uuid')=? AND json_extract(detail,'$.observed.updated')=? LIMIT 1",
                  )
                  .get(env, row.right.uuid, row.right.updated);
              event(db, env, "management poll", "configuration change", {
                ...row,
                approvalEvidence: locallyVerified
                  ? "Matched a locally verified change"
                  : env === "Demo Production"
                    ? "Unexpected production observation. Check the Flagsmith audit record and compare with a trusted snapshot."
                    : "No matching local approval",
                risk:
                  row.left && row.right
                    ? risk(row.left, row.right, env)
                    : undefined,
              });
            }
          }
        else
          event(db, env, "management poll", "baseline observed", {
            flags: next.length,
          });
        db.prepare("INSERT OR REPLACE INTO observations VALUES(?,?)").run(
          env,
          JSON.stringify(next),
        );
        db.exec("COMMIT");
      } catch (e) {
        db.exec("ROLLBACK");
        throw e;
      }
    } catch {
      event(db, env, "management poll", "observation failed", {});
      if (process.argv.includes("--once")) process.exitCode = 1;
    }
  }
  if (process.argv.includes("--once")) break;
  await new Promise((r) => setTimeout(r, 10000));
} while (true);
db.close();
