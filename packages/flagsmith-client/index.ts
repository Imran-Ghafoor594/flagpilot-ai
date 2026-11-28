import { z } from "zod";
export const base = "http://127.0.0.1:8000/api/v1/";
export const roles = ["Development", "Staging", "Demo Production"] as const;
export const roleSchema = z.enum(roles);
export type Role = z.infer<typeof roleSchema>;
const id = z.number().int().positive();
const project = z.object({ id, name: z.string() });
const environment = project.extend({
  api_key: z.string(),
  project: id,
  use_v2_feature_versioning: z.boolean(),
  minimum_change_request_approvals: z.number().int().nonnegative().nullable(),
});
const definition = project.extend({
  type: z.string(),
  is_archived: z.boolean(),
  tags: z.array(id),
  multivariate_options: z.array(z.unknown()).optional(),
});
const value = z.object({
  type: z.enum(["int", "bool", "unicode"]).nullish(),
  integer_value: z.number().int().nullable(),
  boolean_value: z.boolean().nullable(),
  string_value: z.string().nullable(),
});
const raw = z.object({
  id,
  uuid: z.string(),
  environment: id,
  feature: id,
  enabled: z.boolean(),
  updated_at: z.string(),
  feature_state_value: value.nullable(),
  identity: id.nullable(),
  feature_segment: id.nullable(),
  multivariate_feature_state_values: z.array(z.unknown()),
});
export const stateSchema = z.object({
  id,
  uuid: z.string(),
  environment: id,
  feature: id,
  name: z.string(),
  enabled: z.boolean(),
  value: z.union([z.number().int(), z.boolean(), z.string(), z.null()]),
  updated: z.string(),
  type: z.string(),
  tags: z.array(id),
  writable: z.boolean(),
});
export type State = z.infer<typeof stateSchema>;
export class Management {
  key: string;
  constructor(key = process.env.FLAGSMITH_MANAGEMENT_KEY) {
    if (!key) throw Error("Set the server management key");
    this.key = key;
  }
  async request(
    path: string,
    method = "GET",
    body?: unknown,
  ): Promise<unknown> {
    const url = new URL(path, base);
    if (!url.href.startsWith(base) || url.username || url.password)
      throw Error("Rejected management destination");
    for (let attempt = 0; ; attempt++) {
      let response;
      try {
        response = await fetch(url, {
          method,
          cache: "no-store",
          redirect: "error",
          signal: AbortSignal.timeout(6000),
          headers: {
            Authorization: "Api-Key " + this.key,
            "Content-Type": "application/json",
          },
          body: body === undefined ? undefined : JSON.stringify(body),
        });
      } catch {
        throw Error("Flagsmith connection failed or timed out");
      }
      if (method === "GET" && response.status === 429 && attempt < 2) {
        const delay = Number(response.headers.get("retry-after") ?? 1);
        if (Number.isFinite(delay) && delay >= 0 && delay <= 4) {
          await new Promise((r) => setTimeout(r, delay * 1000));
          continue;
        }
      }
      if (!response.ok) throw Error("Flagsmith HTTP " + response.status);
      return response.json();
    }
  }
  async list<T>(path: string, schema: z.ZodType<T>): Promise<T[]> {
    const url = new URL(path, base),
      rows: T[] = [];
    for (let page = 1; page <= 1000; page++) {
      url.searchParams.set("page", String(page));
      const payload = await this.request(url.href);
      if (Array.isArray(payload) && page === 1)
        return z.array(schema).parse(payload);
      const result = z
        .object({ results: z.array(schema), next: z.string().nullable() })
        .parse(payload);
      rows.push(...result.results);
      if (!result.next) return rows;
      const next = new URL(result.next, url);
      if (
        next.origin !== url.origin ||
        next.pathname !== url.pathname ||
        next.searchParams.get("page") !== String(page + 1)
      )
        throw Error("Invalid pagination link");
    }
    throw Error("Pagination limit reached");
  }
  projects() {
    return this.list("projects/", project);
  }
  environments(pid: number) {
    return this.list("environments/?project=" + id.parse(pid), environment);
  }
  definitions(pid: number) {
    return this.list("projects/" + id.parse(pid) + "/features/", definition);
  }
  async context(role: Role) {
    const projects = (await this.projects()).filter(
      (p) => p.name === (process.env.FLAGSMITH_PROJECT || "FlagPilot Demo"),
    );
    if (projects.length !== 1) throw Error("Expected one matching project");
    const envs = (await this.environments(projects[0].id)).filter(
      (e) => e.project === projects[0].id && e.name === roleSchema.parse(role),
    );
    if (envs.length !== 1) throw Error("Expected one matching environment");
    return envs[0];
  }
  async states(role: Role): Promise<State[]> {
    const env = await this.context(role);
    const [defs, rows] = await Promise.all([
      this.definitions(env.project),
      this.list("features/featurestates/?environment=" + env.id, raw),
    ]);
    const allowed = (
      process.env.FLAGPILOT_FLAGS ||
      "experimental_checkout,inject_checkout_failure"
    ).split(",");
    const states: State[] = [];
    for (const r of rows) {
      if (r.environment !== env.id)
        throw Error("Unexpected environment in response");
      if (r.identity !== null || r.feature_segment !== null) continue;
      const d = defs.find((f) => f.id === r.feature);
      if (!d || !allowed.includes(d.name)) continue;
      const v = r.feature_state_value;
      const current =
        v?.type === "int"
          ? v.integer_value
          : v?.type === "bool"
            ? v.boolean_value
            : v?.type === "unicode"
              ? v.string_value
              : null;
      // Fail closed before a value reaches a snapshot, log or browser.
      const credentials = [
        this.key,
        env.api_key,
        process.env.FLAGPILOT_TOKEN,
        process.env.POSTGRES_PASSWORD,
        process.env.DJANGO_SECRET_KEY,
        process.env.WAREHOUSE_CREDENTIALS_SECRET,
      ];
      if (
        typeof current === "string" &&
        (credentials.some((k) => k && current.includes(k)) ||
          /-----BEGIN (?:[A-Z ]+ )?PRIVATE KEY-----|(?:bearer|api-key)\s+[a-z0-9._-]{12,}|"(?:password|secret|api_key|access_token)"\s*:/i.test(
            current,
          ))
      ) {
        throw Error(
          "Sensitive configuration withheld. Remove this flag from the public allowlist.",
        );
      }
      states.push(
        stateSchema.parse({
          id: r.id,
          uuid: r.uuid,
          environment: env.id,
          feature: d.id,
          name: d.name,
          enabled: r.enabled,
          value: current,
          updated: r.updated_at,
          type: d.type,
          tags: [...d.tags].sort((a, b) => a - b),
          writable:
            !env.use_v2_feature_versioning &&
            !env.minimum_change_request_approvals &&
            !d.is_archived &&
            !d.multivariate_options?.length &&
            !r.multivariate_feature_state_values.length &&
            d.type !== "MULTIVARIATE",
        }),
      );
    }
    if (new Set(states.map((s) => s.name)).size !== states.length)
      throw Error("Ambiguous default state");
    return states.sort((a, b) => a.name.localeCompare(b.name));
  }
  async update(current: State, target: State) {
    stateSchema.parse(current);
    stateSchema.parse(target);
    if (
      !current.writable ||
      current.uuid !== target.uuid ||
      current.environment !== target.environment ||
      current.feature !== target.feature ||
      current.id !== target.id
    )
      throw Error("Unsupported state target");
    const body: Record<string, unknown> = {
      feature: current.feature,
      environment: current.environment,
      enabled: target.enabled,
    };
    if (current.value !== target.value) {
      const v = target.value;
      if (v === null) throw Error("Clearing a typed value is unsupported");
      body.feature_state_value = {
        type:
          typeof v === "boolean"
            ? "bool"
            : typeof v === "number"
              ? "int"
              : "unicode",
        boolean_value: typeof v === "boolean" ? v : null,
        integer_value: typeof v === "number" ? v : null,
        string_value: typeof v === "string" ? v : null,
      };
    }
    await this.request(
      "features/featurestates/" + current.id + "/",
      "PATCH",
      body,
    );
  }
}
