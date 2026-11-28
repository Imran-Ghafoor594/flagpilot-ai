"use client";
import { useState } from "react";
import { Package, ArrowRight } from "lucide-react";
export default function Checkout() {
  const [identity, setIdentity] = useState("demo-guest"),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  return (
    <main>
      <header>
        <Package />
        Field Supply
      </header>
      <section>
        <small>LOCAL DEMO CHECKOUT</small>
        <h1>Your order</h1>
        <div className="item">
          <Package size={44} />
          <div>
            <b>Field notebook</b>
            <p>Graph paper · Night blue</p>
          </div>
          <strong>$18</strong>
        </div>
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
        <p>
          This request exercises a Flagsmith-controlled checkout. Local failure
          injection can interrupt the experimental path. No payment is
          collected.
        </p>
        <button
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              const r = await fetch("/api/checkout", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ identity }),
              });
              const v = await r.json();
              setMessage(
                v.message +
                  (v.path ? " · " + v.path + " · " + v.durationMs + " ms" : ""),
              );
            } catch {
              setMessage("Checkout connection failed.");
            } finally {
              setBusy(false);
            }
          }}
        >
          {busy ? "Processing…" : "Place demo order"}
          <ArrowRight size={19} />
        </button>
        <output aria-live="polite">{message}</output>
      </section>
    </main>
  );
}
