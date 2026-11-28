"use client";
import { useState, useEffect, useRef } from "react";
import {
  Activity,
  Camera,
  History,
  ShieldCheck,
  Columns3,
  Terminal,
  Settings,
  RotateCcw,
  Flag,
  Radio,
  Layers,
} from "lucide-react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { Button } from "../components/ui/button";
import type { State } from "../../../packages/flagsmith-client/index";
const pages = [
  "Overview",
  "Environment comparison",
  "Flag history",
  "Incident timeline",
  "Snapshots",
  "Rollback review",
  "CLI documentation",
  "Connection settings",
] as const;
const icons = [
  Activity,
  Columns3,
  History,
  Radio,
  Camera,
  RotateCcw,
  Terminal,
  Settings,
];
const roles = ["Development", "Staging", "Demo Production"];
type Row = {
  name: string;
  left?: State;
  right?: State;
  reasons: string[];
  fingerprint: string;
  acknowledged?: boolean;
};
type Incident = {
  id: number;
  time: string;
  env: string;
  source: string;
  kind: string;
  detail: Record<string, unknown>;
};
type Snap = { id: string; time: string };
type Overview = {
  expired: { name: string; date: string }[];
  flags: number;
  snapshots: number;
  events: Incident[];
};
type Preview = {
  proposal: string;
  env: string;
  items: {
    before: State;
    after: State;
    risk: {
      heuristicScore: number;
      warnings: { reason: string; remediation: string }[];
    };
  }[];
};
const format = (s?: State) =>
  s ? (s.enabled ? "On" : "Off") + " · " + JSON.stringify(s.value) : "Missing";
function Timeline({ events }: { events: Incident[] }) {
  return events.length ? (
    <ol className="events">
      {events.map((e) => (
        <li key={e.id}>
          <strong>{e.kind}</strong>
          <small>
            {e.time} · {e.source} · {e.env}
          </small>
          <details>
            <summary>Evidence</summary>
            <pre>{JSON.stringify(e.detail, null, 2)}</pre>
          </details>
        </li>
      ))}
    </ol>
  ) : (
    <p>No observations recorded for this environment.</p>
  );
}
export default function Dashboard() {
  const [page, setPage] = useState<string>("Overview"),
    [env, setEnv] = useState("Demo Production"),
    [other, setOther] = useState("Staging");
  const [token, setToken] = useState(""),
    [draft, setDraft] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [rev, refresh] = useState(0);
  const [rows, setRows] = useState<Row[]>([]),
    [events, setEvents] = useState<Incident[]>([]),
    [snaps, setSnaps] = useState<Snap[]>([]),
    [ov, setOv] = useState<Overview>(),
    [info, setInfo] = useState("");
  const [selected, setSelected] = useState(""),
    [older, setOlder] = useState(""),
    [flags, setFlags] = useState<State[]>([]),
    [names, setNames] = useState<string[]>([]),
    [preview, setPreview] = useState<Preview>(),
    [query, setQuery] = useState(""),
    [only, setOnly] = useState(false),
    [identity, setIdentity] = useState("demo-guest");
  const serial = useRef(0);
  const call = async <T,>(
    op: string,
    params: Record<string, unknown> = {},
  ): Promise<T> => {
    const res = await fetch("/api/control", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + token,
      },
      body: JSON.stringify({ op, env, ...params }),
    });
    const data = await res.json();
    if (!res.ok) throw Error(data.error);
    return data;
  };
  useEffect(() => {
    const ticket = ++serial.current;
    setBusy(true);
    setError("");
    setInfo("");
    setPreview(undefined);
    setNames([]);
    setRows([]);
    setOv(undefined);
    setEvents([]);
    setSnaps([]);
    setFlags([]);
    setSelected("");
    setOlder("");
    async function load() {
      if (!token || page === "CLI documentation") return;
      if (page === "Overview") {
        const r = await call<Overview>("overview");
        if (ticket === serial.current) setOv(r);
      }
      if (page === "Environment comparison") {
        const r = await call<Row[]>("diff", { other });
        if (ticket === serial.current) setRows(r);
      }
      if (page === "Incident timeline") {
        const r = await call<Incident[]>("history");
        if (ticket === serial.current) setEvents(r);
      }
      if (["Flag history", "Snapshots", "Rollback review"].includes(page)) {
        const r = await call<Snap[]>("snapshots");
        if (ticket !== serial.current) return;
        setSnaps(r);
        setSelected(r[0]?.id || "");
        setOlder(r[1]?.id || "");
        if (page === "Rollback review") {
          const f = await call<State[]>("flags");
          if (ticket === serial.current) setFlags(f);
        }
      }
      if (page === "Connection settings") {
        const r = await call("health");
        if (ticket === serial.current) setInfo(JSON.stringify(r, null, 2));
      }
    }
    load()
      .catch((e) => {
        if (ticket === serial.current) setError(e.message);
      })
      .finally(() => {
        if (ticket === serial.current) setBusy(false);
      });
    return () => {
      ++serial.current;
    };
  }, [page, env, other, token, rev]);
  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Request failed");
    } finally {
      setBusy(false);
    }
  }
  const selectSnap = (v: string, set: (s: string) => void) => (
    <select
      value={v}
      onChange={(e) => {
        set(e.target.value);
        setPreview(undefined);
      }}
    >
      <option value="">Choose snapshot</option>
      {snaps.map((s) => (
        <option key={s.id} value={s.id}>
          {s.time}
        </option>
      ))}
    </select>
  );
  const table = (rs: Row[], left: string, right: string) => (
    <div className="scroll">
      <table>
        <thead>
          <tr>
            {["Flag", left, right, "Difference"].map((t, i) => (
              <th key={i}>{t}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rs.map((r) => (
            <tr key={r.name}>
              <td>
                <code>{r.name}</code>
              </td>
              <td>{format(r.left)}</td>
              <td>{format(r.right)}</td>
              <td>
                {r.reasons.join(", ") || "Aligned"}{" "}
                {page === "Environment comparison" &&
                  r.reasons.length > 0 &&
                  !r.acknowledged && (
                    <small className="block">
                      Review the rollout intent, then acknowledge or restore the
                      affected defaults.
                    </small>
                  )}
                {r.acknowledged
                  ? " · acknowledged"
                  : page === "Environment comparison" &&
                    r.reasons.length > 0 && (
                      <Button
                        variant="secondary"
                        disabled={busy}
                        onClick={() =>
                          run(async () => {
                            await call("ack", {
                              other,
                              fingerprint: r.fingerprint,
                            });
                            refresh((x) => x + 1);
                          })
                        }
                      >
                        Acknowledge
                      </Button>
                    )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {!rs.length && <p>No matching flags.</p>}
    </div>
  );
  const lat = (ov?.events || [])
    .filter((e) => typeof e.detail.durationMs === "number")
    .reverse()
    .map((e) => ({ time: e.time.slice(11, 19), ms: e.detail.durationMs }));
  return (
    <div className="shell">
      <aside>
        <div className="brand">
          <ShieldCheck size={31} />
          FlagPilot AI
        </div>
        <nav aria-label="Workspace">
          {pages.map((p, i) => {
            const Icon = icons[i];
            return (
              <button
                key={p}
                className={page === p ? "active" : ""}
                aria-current={page === p ? "page" : undefined}
                onClick={() => setPage(p)}
              >
                <Icon size={17} />
                {p}
              </button>
            );
          })}
        </nav>
      </aside>
      <main>
        <div className="bar">
          <span>Release safety workspace</span>
          <label>
            Environment
            <select value={env} onChange={(e) => setEnv(e.target.value)}>
              {roles.map((r) => (
                <option key={r}>{r}</option>
              ))}
            </select>
          </label>
        </div>
        <h1>{page}</h1>
        {(!token || page === "Connection settings") &&
          page !== "CLI documentation" && (
            <form
              className="card"
              onSubmit={(e) => {
                e.preventDefault();
                setToken(draft);
                setDraft("");
                refresh((x) => x + 1);
              }}
            >
              <h2>Operator access</h2>
              <p>
                Use the operator token from your local .env file. This tab holds
                it in memory.
              </p>
              <div className="actions">
                <label>
                  Operator token
                  <input
                    type="password"
                    autoComplete="off"
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    required
                  />
                </label>
                <Button>Connect</Button>
                {token && (
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => setToken("")}
                  >
                    Disconnect
                  </Button>
                )}
              </div>
            </form>
          )}
        {busy && <p role="status">Reading workspace…</p>}
        {error && (
          <div className="card error" role="alert">
            {error}{" "}
            <Button variant="secondary" onClick={() => refresh((x) => x + 1)}>
              Retry
            </Button>
          </div>
        )}
        {token && page === "Overview" && ov && (
          <>
            <div className="metrics">
              {[
                ["Tracked flags", ov.flags, Flag],
                ["Snapshots", ov.snapshots, Layers],
                ["Recent events", ov.events.length, Activity],
              ].map(([label, v, I]) => {
                const Icon = I as typeof Flag;
                return (
                  <div className="metric" key={String(label)}>
                    <div className="metrichead">
                      <Icon size={16} />
                      {String(label)}
                    </div>
                    <strong>{String(v)}</strong>
                  </div>
                );
              })}
            </div>
            <section className="card">
              {ov.expired.length > 0 && (
                <div>
                  <h2>Expired flags</h2>
                  {ov.expired.map((s) => (
                    <p key={s.name}>
                      {s.name} expired {s.date}. Confirm ownership and retire
                      the flag.
                    </p>
                  ))}
                </div>
              )}
              <h2>Checkout latency</h2>
              {lat.length ? (
                <ResponsiveContainer width="100%" height={175}>
                  <LineChart data={lat}>
                    <XAxis dataKey="time" />
                    <YAxis unit="ms" />
                    <Tooltip />
                    <Line dataKey="ms" stroke="#5ee6db" />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <p>Execute a demo checkout to record latency.</p>
              )}
            </section>
            <div className="card">
              <h2>Latest observations</h2>
              <Timeline events={ov.events.slice(0, 5)} />
            </div>
          </>
        )}
        {token && page === "Environment comparison" && (
          <section className="card">
            <div className="actions">
              <label>
                Compare with
                <select
                  value={other}
                  onChange={(e) => setOther(e.target.value)}
                >
                  {roles.map((r) => (
                    <option key={r}>{r}</option>
                  ))}
                </select>
              </label>
              <label>
                Search flags
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </label>
              <label>
                <span>
                  <input
                    type="checkbox"
                    checked={only}
                    onChange={(e) => setOnly(e.target.checked)}
                  />
                  Differences only
                </span>
              </label>
            </div>
            {table(
              rows.filter(
                (r) => r.name.includes(query) && (!only || r.reasons.length),
              ),
              env,
              other,
            )}
          </section>
        )}
        {token && page === "Incident timeline" && (
          <section className="card">
            <p>
              Nearby events can suggest a cause. Compare the configuration and
              checkout evidence.
            </p>
            <Button variant="secondary" onClick={() => refresh((x) => x + 1)}>
              Refresh observations
            </Button>
            <Timeline events={events} />
          </section>
        )}
        {token && page === "Snapshots" && (
          <section className="card">
            <Button
              disabled={busy}
              onClick={() =>
                run(async () => {
                  await call("snapshot");
                  refresh((x) => x + 1);
                })
              }
            >
              Capture current configuration
            </Button>
            {snaps.length ? (
              snaps.map((s) => (
                <p key={s.id}>
                  {s.time} <code>{s.id}</code>
                </p>
              ))
            ) : (
              <p>No snapshots captured.</p>
            )}
          </section>
        )}
        {token && page === "Flag history" && (
          <section className="card">
            <div className="actions">
              <label>Earlier snapshot{selectSnap(older, setOlder)}</label>
              <label>Later snapshot{selectSnap(selected, setSelected)}</label>
              <Button
                disabled={!older || !selected || busy}
                onClick={() =>
                  run(async () =>
                    setRows(
                      await call("compare", { left: older, right: selected }),
                    ),
                  )
                }
              >
                Compare snapshots
              </Button>
            </div>
            {table(rows, "Earlier", "Later")}
          </section>
        )}
        {token && page === "Rollback review" && (
          <section className="card">
            <label>Restore from{selectSnap(selected, setSelected)}</label>
            <div className="flags">
              {flags.map((s) => (
                <label key={s.id}>
                  <input
                    type="checkbox"
                    checked={names.includes(s.name)}
                    onChange={(e) => {
                      setNames(
                        e.target.checked
                          ? [...names, s.name]
                          : names.filter((n) => n !== s.name),
                      );
                      setPreview(undefined);
                    }}
                  />
                  {s.name}
                </label>
              ))}
            </div>
            <div className="actions">
              <Button
                disabled={!selected || !names.length || busy}
                onClick={() =>
                  run(async () => {
                    setPreview(await call("preview", { id: selected, names }));
                    setInfo("");
                  })
                }
              >
                Preview rollback
              </Button>
            </div>
            {preview && (
              <>
                <h2>Approval for {preview.env}</h2>
                {preview.items.map((i) => (
                  <div key={i.before.id}>
                    <p>
                      {i.before.name} · {format(i.before)} → {format(i.after)}
                    </p>
                    <small>Heuristic risk {i.risk.heuristicScore}/100</small>
                    {i.risk.warnings.map((w) => (
                      <p key={w.reason}>
                        {w.reason}. {w.remediation}
                      </p>
                    ))}
                  </div>
                ))}
                <Button
                  disabled={busy}
                  onClick={() =>
                    run(async () => {
                      setInfo(
                        JSON.stringify(
                          await call("approve", {
                            id: preview.proposal,
                            confirmation: preview.proposal,
                          }),
                          null,
                          2,
                        ),
                      );
                      setPreview(undefined);
                    })
                  }
                >
                  Confirm selected rollback
                </Button>
              </>
            )}
          </section>
        )}
        {token && page === "Connection settings" && (
          <section className="card">
            <h2>Observed identity evaluation</h2>
            <div className="actions">
              <label>
                Demo identity
                <select
                  value={identity}
                  onChange={(e) => setIdentity(e.target.value)}
                >
                  <option>demo-guest</option>
                  <option>demo-member</option>
                </select>
              </label>
              <Button
                disabled={busy}
                onClick={() =>
                  run(async () =>
                    setInfo(
                      JSON.stringify(
                        await call("impact", { identity }),
                        null,
                        2,
                      ),
                    ),
                  )
                }
              >
                Evaluate current flags
              </Button>
            </div>
          </section>
        )}
        {info && <pre aria-live="polite">{info}</pre>}
        {page === "CLI documentation" && (
          <section className="card">
            <h2>Local operator commands</h2>
            <p>Run from the repository root. Use --json for scripts.</p>
            <pre>
              {
                'npm run cli -- health\nnpm run cli -- flags Staging\nnpm run cli -- diff Development Staging --json\nnpm run cli -- snapshot "Demo Production" --confirm\nnpm run cli -- snapshots "Demo Production"\nnpm run cli -- history "Demo Production"\nnpm run cli -- preview "Demo Production" SNAPSHOT_ID experimental_checkout'
              }
            </pre>
          </section>
        )}
      </main>
    </div>
  );
}
