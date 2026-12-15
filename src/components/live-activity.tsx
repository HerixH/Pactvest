"use client";

import { createRealtimeClient, type SealedLiveQuery } from "@neon/realtime/client";
import { RealtimeProvider, useLiveQuery } from "@neon/realtime-react";
import { useCallback, useMemo, useState } from "react";

type ActivityRow = {
  id: number;
  kind: string;
  wallet: string;
  summary: string;
  txHash: string;
  createdAt: string | Date;
};

export function LiveActivity({ sealedQuery }: { sealedQuery: SealedLiveQuery<ActivityRow> }) {
  const url = process.env.NEXT_PUBLIC_NEON_REALTIME_URL;
  const [client] = useState(() => (url ? createRealtimeClient({ url }) : null));

  const refreshQuery = useCallback(async () => {
    const response = await fetch("/api/neon/live-activity", { method: "POST", cache: "no-store" });
    if (!response.ok) throw new Error(`Couldn't renew live activity (${response.status})`);
    return (await response.json()) as SealedLiveQuery<ActivityRow>;
  }, []);

  if (!client) {
    return <p className="mt-3 text-sm text-zinc-400">Realtime URL is not configured.</p>;
  }

  return (
    <RealtimeProvider client={client}>
      <LiveActivityList sealedQuery={sealedQuery} refreshQuery={refreshQuery} />
    </RealtimeProvider>
  );
}

function LiveActivityList({
  sealedQuery,
  refreshQuery,
}: {
  sealedQuery: SealedLiveQuery<ActivityRow>;
  refreshQuery: () => Promise<SealedLiveQuery<ActivityRow>>;
}) {
  const { data, status, error } = useLiveQuery(sealedQuery, { refreshQuery });
  const rows = useMemo(() => data ?? [], [data]);

  if (status === "error") {
    return <p className="mt-3 text-sm text-orange-200">Live updates stopped: {error?.message ?? "unknown error"}</p>;
  }
  if (data === undefined) {
    return <p className="mt-3 text-sm text-zinc-400">Connecting to live activity…</p>;
  }
  if (rows.length === 0) {
    return <p className="mt-3 text-sm text-zinc-400">No activity rows yet. Create a pact or payment to see live updates.</p>;
  }

  return (
    <ul className="mt-3 grid gap-2">
      {rows.map((row) => (
        <li key={row.id} className="border-l-2 border-[#c6f000]/60 pl-3 text-sm text-zinc-300">
          <span className="font-semibold text-white">{row.kind}</span>
          <span className="text-zinc-500"> · </span>
          {row.summary}
        </li>
      ))}
    </ul>
  );
}
