import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { randomUUID } from "node:crypto";
import { digest, normalize } from "./model.ts";
import {
  stateSchema,
  type Role,
  type State,
} from "../flagsmith-client/index.ts";
import { z } from "zod";
export function store() {
  const path = resolve(process.env.FLAGPILOT_DB || "./data/flagpilot.sqlite");
  mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(path);
  db.exec(`PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL;
    CREATE TABLE IF NOT EXISTS snapshots(id TEXT PRIMARY KEY,env TEXT,time TEXT,body TEXT,hash TEXT);
    CREATE TRIGGER IF NOT EXISTS immutable_update BEFORE UPDATE ON snapshots BEGIN SELECT RAISE(ABORT,'immutable'); END;
    CREATE TRIGGER IF NOT EXISTS immutable_delete BEFORE DELETE ON snapshots BEGIN SELECT RAISE(ABORT,'immutable'); END;
    CREATE TABLE IF NOT EXISTS events(id INTEGER PRIMARY KEY,time TEXT,env TEXT,source TEXT,kind TEXT,detail TEXT);
    CREATE TABLE IF NOT EXISTS proposals(id TEXT PRIMARY KEY,time INTEGER,env TEXT,body TEXT,status TEXT,actor TEXT);
    CREATE TABLE IF NOT EXISTS acknowledgements(key TEXT PRIMARY KEY,actor TEXT,time TEXT);
    CREATE TABLE IF NOT EXISTS observations(env TEXT PRIMARY KEY,body TEXT);`);
  return db;
}
export type DB = ReturnType<typeof store>;
export function event(
  db: DB,
  env: Role,
  source: string,
  kind: string,
  detail: unknown,
) {
  db.prepare(
    "INSERT INTO events(time,env,source,kind,detail) VALUES(?,?,?,?,?)",
  ).run(new Date().toISOString(), env, source, kind, JSON.stringify(detail));
}
export function capture(db: DB, env: Role, states: State[]) {
  const rows = normalize(states),
    id = randomUUID();
  db.prepare("INSERT INTO snapshots VALUES(?,?,?,?,?)").run(
    id,
    env,
    new Date().toISOString(),
    JSON.stringify(rows),
    digest([env, rows]),
  );
  return id;
}
export function snapshot(db: DB, id: string, env: Role) {
  const row = db
    .prepare("SELECT * FROM snapshots WHERE id=? AND env=?")
    .get(id, env);
  if (!row) throw Error("Snapshot missing for this environment");
  const states = z.array(stateSchema).parse(JSON.parse(String(row.body)));
  if (digest([env, states]) !== row.hash)
    throw Error("Snapshot integrity check failed");
  return states;
}
