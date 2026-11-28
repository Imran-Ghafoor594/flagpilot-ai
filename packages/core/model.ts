import { createHash } from "node:crypto";
import { stateSchema, type State } from "../flagsmith-client/index.ts";
export const digest = (value: unknown) =>
  createHash("sha256").update(JSON.stringify(value)).digest("hex");
export function normalize(states: State[]) {
  const rows = states
    .map((s) => ({
      ...stateSchema.parse(s),
      tags: [...s.tags].sort((a, b) => a - b),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
  if (new Set(rows.map((s) => s.name)).size !== rows.length)
    throw Error("Duplicate flag");
  return rows;
}
export function diff(left: State[], right: State[]) {
  const names = [...new Set([...left, ...right].map((s) => s.name))].sort();
  return names.map((name) => {
    const a = left.find((s) => s.name === name),
      b = right.find((s) => s.name === name);
    const reasons =
      !a || !b
        ? ["missing"]
        : [
            ...(a.enabled !== b.enabled ? ["enabled"] : []),
            ...(a.value !== b.value ? ["value"] : []),
            ...(a.type !== b.type ||
            digest(a.tags) !== digest(b.tags) ||
            a.writable !== b.writable
              ? ["metadata"]
              : []),
          ];
    return {
      name,
      left: a,
      right: b,
      reasons,
      fingerprint: digest([
        name,
        a?.enabled,
        a?.value,
        a?.tags,
        a?.type,
        a?.writable,
        b?.enabled,
        b?.value,
        b?.tags,
        b?.type,
        b?.writable,
      ]),
    };
  });
}
export function assess(
  before: State,
  after: State,
  production: boolean,
  expires?: string,
  riskyNames = ["inject_checkout_failure"],
) {
  const warnings: { points: number; reason: string; remediation: string }[] =
    [];
  if (production)
    warnings.push({
      points: 30,
      reason: "Production configuration change",
      remediation: "Review the baseline and confirm the affected environment.",
    });
  if (!before.enabled && after.enabled && riskyNames.includes(after.name))
    warnings.push({
      points: 45,
      reason: "Configured sensitive flag activation",
      remediation: "Exercise this path in staging first.",
    });
  if (expires && Date.parse(expires) <= Date.now())
    warnings.push({
      points: 25,
      reason: "Flag past its policy expiry",
      remediation: "Confirm ownership and retire the flag.",
    });
  return {
    heuristicScore: warnings.reduce((n, w) => n + w.points, 0),
    warnings,
  };
}
export function changes(current: State[], snapshot: State[], names: string[]) {
  if (!names.length || new Set(names).size !== names.length)
    throw Error("Select distinct flags");
  return names.map((name) => {
    const before = current.find((s) => s.name === name),
      after = snapshot.find((s) => s.name === name);
    if (
      !before ||
      !after ||
      !before.writable ||
      !after.writable ||
      before.uuid !== after.uuid ||
      before.environment !== after.environment ||
      before.id !== after.id ||
      before.feature !== after.feature
    )
      throw Error("Missing or unsupported state");
    if (before.value !== after.value && after.value === null)
      throw Error("Unsupported null restore");
    if (before.enabled === after.enabled && before.value === after.value)
      throw Error("Selected state already matches");
    return { before, after };
  });
}
