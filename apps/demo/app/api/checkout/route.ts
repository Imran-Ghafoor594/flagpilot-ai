import { localRequest } from "../../../../../packages/core/origin.ts";
import { evaluate } from "../../../../../packages/flagsmith-client/sdk.ts";
import { event, store } from "../../../../../packages/core/store.ts";
import { z } from "zod";
export async function POST(req: Request) {
  if (!localRequest(req, 3001)) return new Response(null, { status: 403 });
  if (!req.headers.get("content-type")?.startsWith("application/json"))
    return new Response(null, { status: 415 });
  const body = z
    .object({ identity: z.enum(["demo-guest", "demo-member"]) })
    .safeParse(await req.json().catch(() => null));
  if (!body.success)
    return Response.json({ message: "Invalid demo identity" }, { status: 400 });
  const start = performance.now(),
    db = store();
  try {
    const result = await evaluate(
      process.env.FLAGPILOT_DEMO_KEY || "",
      body.data.identity,
    );
    const failed = result.experimental && result.failureInjection;
    const detail = {
      identity: result.identity,
      path: result.experimental ? "experimental" : "stable",
      durationMs: Math.round(performance.now() - start),
      status: failed ? 503 : 200,
      failureInjection: failed,
    };
    event(
      db,
      "Demo Production",
      "demo checkout",
      failed ? "checkout error" : "checkout completed",
      detail,
    );
    return Response.json(
      {
        ...detail,
        message: failed
          ? "Local failure injection interrupted checkout."
          : "Demo order completed.",
      },
      { status: detail.status },
    );
  } catch {
    event(db, "Demo Production", "demo checkout", "evaluation unavailable", {
      durationMs: Math.round(performance.now() - start),
    });
    return Response.json(
      { message: "Flagsmith evaluation unavailable." },
      { status: 502 },
    );
  } finally {
    db.close();
  }
}
