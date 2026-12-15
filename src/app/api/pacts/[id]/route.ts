import { NextResponse } from "next/server";
import { isPublicKey, publicKey } from "@/lib/account";
import { closeExpiredDisputes } from "@/lib/dispute-close";
import { settleHashesForPact } from "@/lib/milestone-settle";
import { withEscrowFields } from "@/lib/pact-escrow";
import { prisma } from "@/lib/prisma";

function milestoneIndexFromSummary(summary: string): number | null {
  const match = summary.match(/milestone\s+(\d+)/i);
  if (!match) return null;
  const n = Number(match[1]);
  if (!Number.isInteger(n) || n < 1) return null;
  return n - 1;
}

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const pactId = Number(id);
    if (!Number.isInteger(pactId) || pactId < 0) {
      return NextResponse.json({ error: "Invalid pact id" }, { status: 400 });
    }
    const wallet = new URL(request.url).searchParams.get("wallet")?.trim() ?? "";
    if (!isPublicKey(wallet)) {
      return NextResponse.json({ error: "Connect the client or freelancer wallet." }, { status: 401 });
    }
    const key = publicKey(wallet);
    await closeExpiredDisputes(pactId);
    const pact = await prisma.pactRecord.findUnique({
      where: { id: pactId },
      include: { milestones: { orderBy: { index: "asc" } } },
    });
    if (!pact) return NextResponse.json({ error: "Agreement text was not found" }, { status: 404 });
    if (pact.client !== key && pact.freelancer !== key) {
      return NextResponse.json({ error: "This agreement is only visible to its client and freelancer." }, { status: 403 });
    }

    const hashes = await settleHashesForPact(pactId);
    const milestones = pact.milestones.map((milestone) => ({
      ...milestone,
      settleTxHash: hashes.get(milestone.index) || "",
    }));

    const needingHash = milestones.filter(
      (milestone) => !milestone.settleTxHash && (milestone.status === 3 || milestone.status === 4),
    );
    if (needingHash.length > 0) {
      const activities = await prisma.activity.findMany({
        where: {
          pactId,
          txHash: { not: "" },
          kind: { in: ["milestone.released", "milestone.cancelled"] },
        },
        orderBy: { createdAt: "asc" },
      });
      const byIndex = new Map<number, string>();
      for (const activity of activities) {
        const index = milestoneIndexFromSummary(activity.summary);
        if (index === null || byIndex.has(index) || !activity.txHash) continue;
        byIndex.set(index, activity.txHash);
      }
      await Promise.all(
        needingHash.map(async (milestone) => {
          const hash = byIndex.get(milestone.index);
          if (!hash) return;
          await prisma.$executeRaw`
            UPDATE "MilestoneRecord"
            SET "settleTxHash" = ${hash}
            WHERE "pactId" = ${pactId} AND index = ${milestone.index}
          `;
          milestone.settleTxHash = hash;
        }),
      );
    }

    return NextResponse.json({
      pact: {
        ...withEscrowFields(pact),
        milestones,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not load the agreement";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
