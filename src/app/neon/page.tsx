import { LiveActivity } from "@/components/live-activity";
import { MaterialCard } from "@/components/material-card";
import { helloFunctionUrl } from "@/lib/neon-functions";
import { sealActivity } from "@/lib/neon-realtime";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function NeonPage() {
  const [versionRows, pacts, sealed] = await Promise.all([
    prisma.$queryRaw<{ version: string }[]>`SELECT version()`,
    prisma.pactRecord.count(),
    sealActivity().catch(() => null),
  ]);

  return (
    <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#c6f000]">Neon</p>
      <h1 className="mt-3 font-display text-[clamp(2.2rem,8vw,3.5rem)] uppercase leading-[0.9] text-white">Services</h1>
      <p className="mt-4 text-sm leading-6 text-zinc-400">
        Postgres powers the app through Prisma. Functions run next to the database. Realtime streams public activity rows.
      </p>

      <MaterialCard className="mt-8">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-500">Postgres</p>
        <p className="mt-2 text-sm text-white">Branch {process.env.NEON_BRANCH ?? "unknown"} · {pacts} pacts</p>
        <p className="mt-2 font-mono text-xs leading-5 text-zinc-400">{versionRows[0]?.version ?? "unavailable"}</p>
      </MaterialCard>

      <MaterialCard className="mt-4">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-500">Functions</p>
        <p className="mt-2 break-all text-sm text-zinc-300">{helloFunctionUrl() ?? "Hello function URL not configured"}</p>
      </MaterialCard>

      <MaterialCard className="mt-4">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-500">Realtime activity</p>
        {sealed ? <LiveActivity sealedQuery={sealed} /> : <p className="mt-3 text-sm text-zinc-400">Could not seal a live query.</p>}
      </MaterialCard>
    </main>
  );
}
