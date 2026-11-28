import { Flagsmith } from "@flagsmith/nodejs";
import { z } from "zod";
import { base } from "./index.ts";
export async function evaluate(key: string, identity: string) {
  z.enum(["demo-guest", "demo-member"]).parse(identity);
  const sdk = new Flagsmith({
    environmentKey: z.string().min(1).parse(key),
    apiUrl: base,
    enableLocalEvaluation: false,
    requestTimeoutSeconds: 4,
    retries: 0,
    fetch: (url, init) => fetch(url, { ...init, redirect: "error" }),
  });
  const flags = await sdk.getIdentityFlags(identity, {}, true);
  return {
    identity,
    experimental: flags.isFeatureEnabled("experimental_checkout"),
    failureInjection: flags.isFeatureEnabled("inject_checkout_failure"),
  };
}
