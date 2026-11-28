import { expect, it } from "vitest";
import { Management } from "../../packages/flagsmith-client/index.ts";
import { capture, store } from "../../packages/core/store.ts";
import { apply, propose } from "../../packages/core/recovery.ts";
const env = "Demo Production";
it("rejects invalid organisation credentials", async () => {
  await expect(
    new Management("deliberately-invalid").projects(),
  ).rejects.toThrow(/401|403/);
});
it("detects drift, rejects stale approval and verifies recovery against the isolated API", async () => {
  if (
    process.env.FLAGPILOT_TEST_INSTANCE !== "isolated" ||
    process.env.FLAGSMITH_PROJECT !== "FlagPilot Demo"
  )
    throw Error("Isolated test instance required");
  const api = new Management(),
    db = store();
  try {
    const before = await api.states(env),
      s = before.find((s) => s.name === "experimental_checkout");
    if (!s || s.enabled) throw Error("Expected stable demo baseline");
    const id = capture(db, env, before);
    await api.update(s, { ...s, enabled: true });
    const p = await propose(db, api, env, id, [s.name]);
    await api.update(s, s);
    expect(
      (await apply(db, api, p.proposal, "integration", p.proposal)).status,
    ).toBe("rejected");
    await api.update(s, { ...s, enabled: true });
    const next = await propose(db, api, env, id, [s.name]);
    expect(
      (await apply(db, api, next.proposal, "integration", next.proposal))
        .status,
    ).toBe("verified");
    expect((await api.states(env)).find((x) => x.id === s.id)?.enabled).toBe(
      false,
    );
  } finally {
    db.close();
  }
}, 60000);

it("journals a real upstream rejection after a verified first write", async () => {
  if (
    process.env.FLAGPILOT_TEST_INSTANCE !== "isolated" ||
    process.env.FLAGSMITH_PROJECT !== "FlagPilot Demo"
  )
    throw Error("Isolated test instance required");
  const api = new Management(),
    db = store();
  const baseline = await api.states(env);
  if (baseline.length !== 2 || baseline.some((s) => s.enabled || !s.writable))
    throw Error("Expected two stable writable defaults");
  try {
    const id = capture(db, env, baseline);
    for (const s of baseline) await api.update(s, { ...s, enabled: true });
    let writes = 0;
    const restricted = {
      states: api.states.bind(api),
      update: async (
        before: (typeof baseline)[number],
        target: (typeof baseline)[number],
      ) => {
        const authorised =
          ++writes === 1 ? api : new Management("deliberately-invalid");
        await authorised.update(before, target);
      },
    };
    const p = await propose(
      db,
      api,
      env,
      id,
      baseline.map((s) => s.name),
    );
    const result = await apply(
      db,
      restricted,
      p.proposal,
      "integration",
      p.proposal,
    );
    expect(result.status).toBe("partial");
    expect(result.outcomes.map((o) => o.status)).toEqual([
      "verified",
      "write-error",
    ]);
    expect((await api.states(env)).map((s) => s.enabled)).toEqual([
      false,
      true,
    ]);
    const second = await propose(db, api, env, id, [baseline[1].name]);
    expect(
      (await apply(db, api, second.proposal, "integration", second.proposal))
        .status,
    ).toBe("verified");
  } finally {
    db.close();
  }
}, 60000);

it("restores a typed string value through the documented nested serializer", async () => {
  if (
    process.env.FLAGPILOT_TEST_INSTANCE !== "isolated" ||
    process.env.FLAGSMITH_PROJECT !== "FlagPilot Demo"
  )
    throw Error("Isolated test instance required");
  const api = new Management(),
    db = store(),
    name = "integration_public_label";
  const original = process.env.FLAGPILOT_FLAGS;
  try {
    const project = (await api.context(env)).project;
    if (!(await api.definitions(project)).some((d) => d.name === name))
      await api.request("projects/" + project + "/features/", "POST", {
        name,
        project,
        type: "STANDARD",
        initial_value: "stable label",
        default_enabled: false,
      });
    process.env.FLAGPILOT_FLAGS = name;
    const baseline = await api.states(env),
      state = baseline[0];
    expect(state.value).toBe("stable label");
    const id = capture(db, env, baseline);
    await api.update(state, { ...state, value: "experimental label" });
    expect((await api.states(env))[0].value).toBe("experimental label");
    const review = await propose(db, api, env, id, [name]);
    expect(
      (await apply(db, api, review.proposal, "integration", review.proposal))
        .status,
    ).toBe("verified");
    expect((await api.states(env))[0].value).toBe("stable label");
  } finally {
    if (original === undefined) delete process.env.FLAGPILOT_FLAGS;
    else process.env.FLAGPILOT_FLAGS = original;
    db.close();
  }
}, 60000);
