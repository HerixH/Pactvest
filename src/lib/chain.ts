import { prisma } from "@/lib/prisma";
import { usdcIssuer } from "@/lib/config";

export type SavedPact = {
  client: string;
  freelancer: string;
  token: string;
  termsHash: string;
  createdAt: bigint;
  amounts: bigint[];
  statuses: number[];
  evidenceHashes: string[];
  asset: "USDC" | "XLM";
};

export async function readPact(pactId: number): Promise<SavedPact> {
  const pact = await prisma.pactRecord.findUnique({
    where: { id: pactId },
    include: { milestones: { orderBy: { index: "asc" } } },
  });
  if (!pact) throw new Error("That pact is not saved");
  return {
    client: pact.client,
    freelancer: pact.freelancer,
    token: pact.token || usdcIssuer(),
    termsHash: pact.termsHash,
    createdAt: BigInt(pact.createdAt.getTime()),
    amounts: pact.milestones.map((milestone) => BigInt(milestone.amount)),
    statuses: pact.milestones.map((milestone) => milestone.status),
    evidenceHashes: pact.milestones.map((milestone) => milestone.evidenceHash ?? ""),
    asset: pact.asset === "XLM" ? "XLM" : "USDC",
  };
}
