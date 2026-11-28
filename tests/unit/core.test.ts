import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { assess, changes, diff, normalize } from "../../packages/core/model.ts";
import { capture, snapshot, store } from "../../packages/core/store.ts";
import { apply, propose } from "../../packages/core/recovery.ts";
import {
  Management,
  type State,
} from "../../packages/flagsmith-client/index.ts";
import { mkdirSync, mkdtempSync } from "node:fs";
import { resolve } from "node:path";
const env = "Demo Production";
const flag = (name: string, id: number): State => ({
  id,
  uuid: "state-" + id,
  environment: 4,
  feature: id,
  name,
  enabled: false,
  value: null,
  updated: "t1",
  type: "STANDARD",
  tags: [],
  writable: true,
});
const clean = [flag("a", 1), flag("b", 2)];
let db: ReturnType<typeof store>;
beforeEach(() => {
  mkdirSync("test-results", { recursive: true });
  vi.stubEnv(
    "FLAGPILOT_DB",
    resolve(mkdtempSync("test-results/db-"), "local.sqlite"),
  );
  vi.stubEnv("FLAGPILOT_WRITES", "true");
  db = store();
});
afterEach(() => {
  db.close();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});
describe("deterministic comparisons", () => {
  it("normalizes order and rejects ambiguity", () => {
    expect(normalize([...clean].reverse())).toEqual(clean);
    expect(() => normalize([clean[0], clean[0]])).toThrow();
  });
  it("classifies missing, enabled, value and metadata", () => {
    const result = diff(clean, [
      { ...clean[0], enabled: true, value: "b", tags: [4] },
    ]);
    expect(result.map((r) => r.reasons)).toEqual([
      ["enabled", "value", "metadata"],
      ["missing"],
    ]);
  });
  it("scores configured risks and expiration", () =>
    expect(
      assess(clean[0], { ...clean[0], enabled: true }, true, "2020-01-01", [
        "a",
      ]).heuristicScore,
    ).toBe(100));
  it("prevents rewrites of stored snapshots", () => {
    const id = capture(db, env, clean);
    expect(() => db.exec("UPDATE snapshots SET hash=NULL")).toThrow();
    expect(() => db.exec("DELETE FROM snapshots")).toThrow();
    expect(snapshot(db, id, env)).toEqual(clean);
  });
  it("rejects replacement identities and unsupported null writes", () => {
    expect(() =>
      changes([{ ...clean[0], uuid: "new" }], clean, ["a"]),
    ).toThrow();
    expect(() =>
      changes([{ ...clean[0], value: "x" }], clean, ["a"]),
    ).toThrow();
  });
});
async function setup(failAt = 0, silent = false) {
  let live = clean.map((s) => ({ ...s, enabled: true }));
  let count = 0;
  const api = {
    states: async () => structuredClone(live),
    update: async (_: State, desired: State) => {
      count++;
      if (count === failAt) throw Error("upstream");
      if (!silent)
        live = live.map((s) =>
          s.id === desired.id ? { ...s, enabled: desired.enabled } : s,
        );
    },
  };
  const p = await propose(db, api, env, capture(db, env, clean), ["a", "b"]);
  return {
    api,
    p,
    live,
    approve: () => apply(db, api, p.proposal, "operator", p.proposal),
  };
}
it("verifies each write and consumes approval", async () => {
  const t = await setup();
  expect((await t.approve()).status).toBe("verified");
  await expect(t.approve()).rejects.toThrow();
});
it("rejects stale selected state before any write", async () => {
  const t = await setup();
  t.live[1].updated = "new";
  expect((await t.approve()).status).toBe("rejected");
  expect(t.live[0].enabled).toBe(true);
});
it("records partial recovery", async () => {
  const t = await setup(2);
  expect((await t.approve()).status).toBe("partial");
});
it("records failed write and fresh evidence", async () => {
  const t = await setup(1);
  expect((await t.approve()).outcomes[0]).toMatchObject({
    status: "write-error",
    observed: { enabled: true },
  });
});
it("rejects silent no-op verification", async () => {
  const t = await setup(0, true);
  expect((await t.approve()).status).toBe("unconfirmed");
});
it("refuses concurrent approvers", async () => {
  const t = await setup();
  const a = t.approve();
  await expect(t.approve()).rejects.toThrow();
  await a;
});
it("enforces read only", async () => {
  const t = await setup();
  vi.stubEnv("FLAGPILOT_WRITES", "false");
  await expect(t.approve()).rejects.toThrow();
});
it("preserves upstream HTTP errors", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(new Response("", { status: 403 })),
  );
  await expect(new Management("invalid").projects()).rejects.toThrow("403");
});
it("rejects foreign pagination", async () => {
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValue(
        Response.json({ next: "https://example.com", results: [] }),
      ),
  );
  await expect(new Management("invalid").projects()).rejects.toThrow(
    "pagination",
  );
});
it("reads the next real page instead of returning a truncated result", async () => {
  const f = vi
    .fn()
    .mockResolvedValueOnce(
      Response.json({
        results: [{ id: 1, name: "A" }],
        next: "http://127.0.0.1:8000/api/v1/projects/?page=2",
      }),
    )
    .mockResolvedValueOnce(
      Response.json({ results: [{ id: 2, name: "B" }], next: null }),
    );
  vi.stubGlobal("fetch", f);
  expect((await new Management("test").projects()).map((p) => p.id)).toEqual([
    1, 2,
  ]);
  expect(f).toHaveBeenCalledTimes(2);
});
it("rejects oversized retry delays without replaying a mutation", async () => {
  const f = vi
    .fn()
    .mockResolvedValue(
      new Response(null, { status: 429, headers: { "Retry-After": "60" } }),
    );
  vi.stubGlobal("fetch", f);
  await expect(
    new Management("test").request("environments/", "POST", {}),
  ).rejects.toThrow("429");
  expect(f).toHaveBeenCalledTimes(1);
});
it("fails closed on network errors and invalid response schemas", async () => {
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(Error("upstream detail")));
  await expect(new Management("test").projects()).rejects.toThrow(
    "connection failed",
  );
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValue(
        Response.json({ results: [{ id: "invalid" }], next: null }),
      ),
  );
  await expect(new Management("test").projects()).rejects.toThrow();
});
it("rejects an external edit after preflight but before the first write", async () => {
  const t = await setup();
  const read = t.api.states;
  let reads = 0;
  t.api.states = async () => {
    if (++reads === 2) t.live[0].updated = "edited elsewhere";
    return read();
  };
  expect((await t.approve()).status).toBe("rejected");
  expect(t.live[0].enabled).toBe(true);
});

it("accepts the flat project list returned by self-hosted Flagsmith", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(Response.json([{ id: 1, name: "Local" }])),
  );
  expect(await new Management("test").projects()).toEqual([
    { id: 1, name: "Local" },
  ]);
});

it("matches browser origin to the permitted loopback host and port", async () => {
  const { localRequest } = await import("../../packages/core/origin.ts");
  const check = (host: string, origin: string) =>
    localRequest(
      new Request("http://localhost:3000", { headers: { host, origin } }),
      3000,
    );
  expect(check("127.0.0.1:3000", "http://127.0.0.1:3000")).toBe(true);
  expect(check("localhost:3000", "http://elsewhere.test")).toBe(false);
  expect(check("elsewhere.test:3000", "http://elsewhere.test:3000")).toBe(
    false,
  );
});

it("expires approval after five minutes without issuing a write", async () => {
  const t = await setup();
  db.prepare("UPDATE proposals SET time=? WHERE id=?").run(
    Date.now() - 300001,
    t.p.proposal,
  );
  await expect(t.approve()).rejects.toThrow("Expired");
  expect(t.live.every((s) => s.enabled)).toBe(true);
});
