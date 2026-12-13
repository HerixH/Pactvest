import { isPublicKey, publicKey } from "@/lib/account";
import type { NetworkTransaction } from "@/lib/network";
import { prisma } from "@/lib/prisma";

export type ReputationCard = {
  wallet: string;
  name: string;
  onChain: {
    releasedCount: string;
    releasedVolume: string;
    pactCount: number;
    truncated: boolean;
    asClient: number;
    asFreelancer: number;
    funded: number;
    submitted: number;
    released: number;
    refunded: number;
    disputed: number;
  };
  saved: { asClient: number; asFreelancer: number };
  network: {
    found: boolean;
    xlm: string | null;
    usdc: string | null;
    transactions: NetworkTransaction[];
  };
};

export async function reputationFor(wallet: string): Promise<ReputationCard | null> {
  if (!isPublicKey(wallet)) return null;
  const key = publicKey(wallet);
  const [profile, savedPacts] = await Promise.all([
    prisma.profile.findUnique({ where: { wallet: key } }),
    prisma.pactRecord.findMany({
      where: { OR: [{ client: key }, { freelancer: key }] },
      include: { milestones: true },
    }),
  ]);
  const counts = { asClient: 0, asFreelancer: 0, funded: 0, submitted: 0, released: 0, refunded: 0, disputed: 0 };
  let releasedToWallet = 0n;
  let releasedCount = 0;
  for (const pact of savedPacts) {
    if (pact.client === key) counts.asClient += 1;
    if (pact.freelancer === key) counts.asFreelancer += 1;
    for (const milestone of pact.milestones) {
      if (milestone.status === 1) counts.funded += 1;
      if (milestone.status === 2) counts.submitted += 1;
      if (milestone.status === 3) counts.released += 1;
      if (milestone.status === 4) counts.refunded += 1;
      if (milestone.status === 5) counts.disputed += 1;
      if (milestone.status === 3 && pact.freelancer === key) {
        releasedCount += 1;
        releasedToWallet += BigInt(milestone.amount);
      }
    }
  }
  return {
    wallet: key,
    name: profile?.name ?? "",
    onChain: {
      releasedCount: releasedCount.toString(),
      releasedVolume: releasedToWallet.toString(),
      pactCount: savedPacts.length,
      truncated: false,
      ...counts,
    },
    saved: {
      asClient: counts.asClient,
      asFreelancer: counts.asFreelancer,
    },
    network: await (await import("@/lib/network")).networkActivity(key),
  };
}
