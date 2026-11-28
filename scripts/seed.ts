import { Management, roles } from "../packages/flagsmith-client/index.ts";
const client = new Management();
if (
  process.env.FLAGPILOT_WRITES !== "true" ||
  process.env.FLAGSMITH_PROJECT !== "FlagPilot Demo" ||
  !process.argv.includes("--confirm")
)
  throw Error("Local demo project, write mode and --confirm required");
const projects = (await client.projects()).filter(
  (p) => p.name === "FlagPilot Demo",
);
if (projects.length !== 1)
  throw Error("Create exactly one FlagPilot Demo project first");
const pid = projects[0].id;
const envs = await client.environments(pid);
for (const name of roles)
  if (!envs.some((e) => e.name === name))
    await client.request("environments/", "POST", { name, project: pid });
const definitions = await client.definitions(pid);
for (const name of ["experimental_checkout", "inject_checkout_failure"])
  if (!definitions.some((f) => f.name === name)) {
    await client.request("projects/" + pid + "/features/", "POST", {
      project: pid,
      name,
      default_enabled: false,
      type: "STANDARD",
    });
  }
for (const role of roles)
  console.log(role, (await client.states(role)).map((s) => s.name).join(", "));
