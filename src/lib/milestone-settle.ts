import { prisma } from "@/lib/prisma";

export async function setMilestoneSettle(input: {
  pactId: number;
  index: number;
  status: number;
  settleTxHash?: string;
  clearDispute?: boolean;
}) {
  if (input.clearDispute) {
    await prisma.$executeRaw`
      UPDATE "MilestoneRecord"
      SET
        status = ${input.status},
        "settleTxHash" = ${input.settleTxHash ?? ""},
        "disputedAt" = NULL,
        "clientResolution" = '',
        "freelancerResolution" = ''
      WHERE "pactId" = ${input.pactId} AND index = ${input.index}
    `;
    return;
  }

  if (input.settleTxHash) {
    await prisma.$executeRaw`
      UPDATE "MilestoneRecord"
      SET status = ${input.status}, "settleTxHash" = ${input.settleTxHash}
      WHERE "pactId" = ${input.pactId} AND index = ${input.index}
    `;
    return;
  }

  await prisma.milestoneRecord.update({
    where: { pactId_index: { pactId: input.pactId, index: input.index } },
    data: { status: input.status },
  });
}

export async function settleHashesForPact(pactId: number): Promise<Map<number, string>> {
  const rows = await prisma.$queryRaw<{ index: number; settleTxHash: string }[]>`
    SELECT index, "settleTxHash"
    FROM "MilestoneRecord"
    WHERE "pactId" = ${pactId}
  `;
  return new Map(rows.map((row) => [row.index, row.settleTxHash || ""]));
}
