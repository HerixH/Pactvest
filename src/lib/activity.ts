import { isPublicKey, publicKey } from "@/lib/account";
import { prisma } from "@/lib/prisma";

export type ActivityEntry = {
  id: number;
  kind: string;
  pactId: number | null;
  wallet: string;
  summary: string;
  txHash: string;
  createdAt: string;
};

export async function recordActivity(input: {
  kind: string;
  wallet: string;
  summary: string;
  pactId?: number;
  txHash?: string;
}): Promise<void> {
  await prisma.activity.create({
    data: {
      kind: input.kind,
      wallet: input.wallet,
      summary: input.summary,
      pactId: input.pactId,
      txHash: input.txHash ?? "",
    },
  });
}

export async function recentActivity(limit = 40): Promise<ActivityEntry[]> {
  const rows = await prisma.activity.findMany({ orderBy: { id: "desc" }, take: limit });
  return rows.map(present);
}

export async function activityForWallet(wallet: string): Promise<ActivityEntry[]> {
  if (!isPublicKey(wallet)) return [];
  const key = publicKey(wallet);
  const pacts = await prisma.pactRecord.findMany({
    where: { OR: [{ client: key }, { freelancer: key }] },
    select: { id: true },
  });
  const pactIds = pacts.map((pact) => pact.id);
  const rows = await prisma.activity.findMany({
    where: {
      OR: [{ wallet: key }, ...(pactIds.length ? [{ pactId: { in: pactIds } }] : [])],
    },
    orderBy: { id: "desc" },
    take: 50,
  });
  return rows.map(present);
}

function present(row: {
  id: number;
  kind: string;
  pactId: number | null;
  wallet: string;
  summary: string;
  txHash: string;
  createdAt: Date;
}): ActivityEntry {
  return {
    id: row.id,
    kind: row.kind,
    pactId: row.pactId,
    wallet: row.wallet,
    summary: row.summary,
    txHash: row.txHash,
    createdAt: row.createdAt.toISOString().replace("T", " ").slice(0, 16) + " UTC",
  };
}
