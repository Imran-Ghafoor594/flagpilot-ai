import { randomBytes } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
const template = readFileSync(
  new URL("../.env.example", import.meta.url),
  "utf8",
);
writeFileSync(
  new URL("../.env", import.meta.url),
  template.replace(
    /^(POSTGRES_PASSWORD|DJANGO_SECRET_KEY|WAREHOUSE_CREDENTIALS_SECRET|FLAGPILOT_TOKEN)=$/gm,
    (_, k) => k + "=" + randomBytes(32).toString("hex"),
  ),
  { flag: "wx", mode: 0o600 },
);
console.log("Created private .env");
