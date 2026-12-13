import { DISPUTE_MS } from "@/lib/dispute";
import { prisma } from "@/lib/prisma";

export async function closeExpiredDisputes(pactId?: number): Promise<number> {
  const open = await prisma.milestoneRecord.findMany({
    where: { status: 5, ...(pactId === undefined ? {} : { pactId }) },
  });
  const now = Date.now();
  let closed = 0;
  for (const milestone of open) {
    if (!milestone.disputedAt) {
      await prisma.milestoneRecord.update({ where: { id: milestone.id }, data: { disputedAt: new Date(now) } });
      continue;
    }
    if (now - milestone.disputedAt.getTime() < DISPUTE_MS) continue;
    await prisma.milestoneRecord.update({
      where: { id: milestone.id },
      data: { status: 4, disputedAt: null, clientResolution: "", freelancerResolution: "" },
    });
    closed += 1;
  }
  return closed;
}
