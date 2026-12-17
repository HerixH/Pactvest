import Link from "next/link";
import { MaterialCard } from "@/components/material-card";
import { x402Enabled, x402Price } from "@/lib/x402-server";

export const dynamic = "force-dynamic";

export default function AgentPage() {
  const enabled = x402Enabled();
  const price = x402Price();

  return (
    <main className="mx-auto max-w-3xl px-4 pt-10 pb-16 sm:px-5">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#c6f000]">Agent pay</p>
      <h1 className="mt-2 max-w-full font-display text-3xl uppercase leading-none text-white sm:text-5xl">Paid AI judgment</h1>
      <p className="mt-4 text-sm leading-6 text-zinc-400 sm:text-base">
        Pactvest separates judgment from settlement. This product lets an agent or builder buy an AI review over HTTP with x402 on Stellar
        testnet. The fee is a small USDC transfer. It never locks, releases, or refunds milestone funds in Soroban escrow.
      </p>

      <MaterialCard highlight className="mt-8">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-400">What this is</p>
        <ul className="mt-3 grid gap-2 text-sm leading-6 text-zinc-300">
          <li>AI reads criteria and evidence, then returns an advisory verdict.</li>
          <li>Payment settles through x402 on Stellar testnet when configured.</li>
          <li>Pact escrow remains a separate Soroban contract signed by the client.</li>
        </ul>
      </MaterialCard>

      <MaterialCard className="mt-4">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-500">What this is not</p>
        <ul className="mt-3 grid gap-2 text-sm leading-6 text-zinc-400">
          <li>Not a custody vault. Pactvest does not hold milestone USDC for this call.</li>
          <li>Not a substitute for client release. Only a client signed Stellar transaction moves escrow.</li>
          <li>Not a claim that AI decides payment. The model only advises.</li>
        </ul>
      </MaterialCard>

      <MaterialCard className="mt-4">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-500">Status</p>
        <p className="mt-2 text-sm text-white">
          {enabled ? `Configured on stellar:testnet at ${price} per advice call.` : "Not configured. Set X402_PAY_TO on the deployment."}
        </p>
        <p className="mt-3 text-sm text-zinc-400">
          Endpoint: <code className="text-[#c6f000]">POST /api/agent/advice</code>
        </p>
        <pre className="mt-4 overflow-x-auto rounded-xl border border-white/10 bg-black/40 p-4 text-xs leading-5 text-zinc-300">{`{
  "title": "Landing page",
  "criteria": "Desktop and mobile layouts match the brief.",
  "evidence": "https://example.com and screenshots of both breakpoints."
}`}</pre>
      </MaterialCard>

      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        <Link href="/app" className="rounded-xl bg-[#c6f000] px-5 py-3 text-center text-sm font-semibold text-black">
          Open pacts
        </Link>
        <Link href="/api/docs" className="rounded-xl border border-[#c6f000]/50 px-5 py-3 text-center text-sm font-semibold text-[#c6f000]">
          API docs
        </Link>
      </div>
    </main>
  );
}
