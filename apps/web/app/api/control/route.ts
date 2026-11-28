import { localRequest } from "../../../../../packages/core/origin.ts";
import { createHash, timingSafeEqual } from "node:crypto";
import { operate } from "../../../../../packages/core/operations.ts";
import { ZodError } from "zod";
export const runtime = "nodejs";
export async function POST(req: Request) {
  const token = process.env.FLAGPILOT_TOKEN || "",
    actor = process.env.FLAGPILOT_OPERATOR;
  const header = req.headers.get("authorization") || "";
  const hash = (v: string) => createHash("sha256").update(v).digest();
  if (
    token.length < 32 ||
    !actor ||
    !timingSafeEqual(hash(header), hash("Bearer " + token))
  )
    return Response.json(
      { error: "Operator credentials required" },
      { status: 401 },
    );
  if (!localRequest(req, 3000))
    return Response.json({ error: "Origin rejected" }, { status: 403 });
  if (!req.headers.get("content-type")?.startsWith("application/json"))
    return new Response(null, { status: 415 });
  try {
    const text = await req.text();
    if (text.length > 16000) return new Response(null, { status: 413 });
    return Response.json(await operate(JSON.parse(text), actor), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (e) {
    const invalid = e instanceof ZodError || e instanceof SyntaxError;
    return Response.json(
      {
        error: invalid
          ? "Invalid input or unsupported upstream response"
          : e instanceof Error
            ? e.message
            : "Operation failed",
      },
      { status: invalid ? 400 : 409 },
    );
  }
}
