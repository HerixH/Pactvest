import "server-only";

import { createRealtime, rawSql } from "@neon/realtime/server";

export type ActivityRow = {
  id: number;
  kind: string;
  wallet: string;
  summary: string;
  txHash: string;
  createdAt: Date;
};

let realtime: ReturnType<typeof createRealtime> | undefined;

function getRealtime() {
  const secret = process.env.NEON_REALTIME_SECRET;
  const databaseUrl = process.env.DATABASE_URL;
  if (!secret || !databaseUrl) {
    throw new Error("NEON_REALTIME_SECRET and DATABASE_URL are required for realtime");
  }
  return (realtime ??= createRealtime({
    secret,
    db: new URL(databaseUrl).pathname.slice(1),
  }));
}

function activityQuery() {
  return rawSql<ActivityRow>(
    `SELECT id, kind, wallet, summary, "txHash", "createdAt"
     FROM "Activity"
     ORDER BY id DESC
     LIMIT 20`,
  );
}

export function sealActivity() {
  return getRealtime().seal({ query: activityQuery() });
}
