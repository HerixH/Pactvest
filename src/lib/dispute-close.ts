import { DISPUTE_MS } from "@/lib/dispute";
import { withEscrowFields } from "@/lib/pact-escrow";
import { prisma } from "@/lib/prisma";

export async function closeExpiredDisputes(pactId?: number): Promise<number> {
  const open = await prisma.milestoneRecord.findMany({
    where: { status: 5, ...(pactId === undefined ? {} : { pactId }) },
    include: { pact: true },
  });
  const now = Date.now();
  let closed = 0;
  for (const milestone of open) {
    if (!milestone.disputedAt) {
      await prisma.milestoneRecord.update({ where: { id: milestone.id }, data: { disputedAt: new Date(now) } });
      continue;
    }
    if (now - milestone.disputedAt.getTime() < DISPUTE_MS) continue;
    // Escrow funds stay locked on-chain until the client signs refund/release.
    // Expired disputes return to funded so the client can act; they are not auto-refunded.
    const locked = Boolean(withEscrowFields(milestone.pact).escrowPactId);
    await prisma.milestoneRecord.update({
      where: { id: milestone.id },
      data: {
        status: locked ? 1 : 4,
        disputedAt: null,
        clientResolution: "",
        freelancerResolution: "",
      },
    });
    closed += 1;
  }
  return closed;
}
