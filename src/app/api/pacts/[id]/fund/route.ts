import { NextResponse } from "next/server";
import { z } from "zod";
import { recordActivity } from "@/lib/activity";
import { readPact } from "@/lib/chain";
import { toErrorResponse } from "@/lib/http";
import {
  buildCreateAndFundXdr,
  escrowEnabled,
  parseEscrowPactId,
  submitSorobanXdr,
} from "@/lib/escrow";
import { originFrom, sendMail } from "@/lib/mail";
import { withEscrowFields } from "@/lib/pact-escrow";
import { prisma } from "@/lib/prisma";
import { formatUsdc } from "@/lib/usdc";
import { formatXlm } from "@/lib/xlm";
import { partyLabel } from "@/lib/contacts";

const bodySchema = z.object({
  signedXdr: z.string().optional(),
});

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    if (!escrowEnabled()) throw new Error("Soroban escrow is not configured on this deployment");
    const { id } = await context.params;
    const pactId = Number(id);
    if (!Number.isInteger(pactId) || pactId < 0) throw new Error("Invalid pact id");
    const body = bodySchema.parse(await request.json().catch(() => ({})));
    const view = await readPact(pactId);
    const found = await prisma.pactRecord.findUnique({
      where: { id: pactId },
      include: { milestones: { orderBy: { index: "asc" } } },
    });
    if (!found) throw new Error("That pact is not saved");
    const pact = withEscrowFields(found);
    if (pact.escrowPactId) throw new Error("This pact is already locked in the Soroban escrow");
    if (view.statuses.some((status) => status !== 0)) {
      throw new Error("Only an unlocked pact can be funded on-chain");
    }

    if (!body.signedXdr) {
      const xdr = await buildCreateAndFundXdr({
        client: view.client,
        freelancer: view.freelancer,
        asset: view.asset,
        amounts: view.amounts,
        termsHashHex: view.termsHash,
      });
      return NextResponse.json({ xdr });
    }

    const submitted = await submitSorobanXdr(body.signedXdr);
    const escrowPactId = parseEscrowPactId(submitted.returnValue);
    await prisma.$transaction([
      prisma.pactRecord.update({
        where: { id: pactId },
        data: { escrowPactId, fundTxHash: submitted.hash },
      }),
      ...pact.milestones.map((milestone) =>
        prisma.milestoneRecord.update({
          where: { id: milestone.id },
          data: { status: 1 },
        }),
      ),
    ]);

    const totalUnits = view.amounts.reduce((sum, amount) => sum + amount, 0n);
    const total = view.asset === "XLM" ? formatXlm(totalUnits) : formatUsdc(totalUnits);
    const link = `${originFrom(request)}/app/pacts/${pactId}`;
    const txLink = `${originFrom(request)}/tx/${submitted.hash}`;
    const who = partyLabel(pact.clientName, view.client);
    await Promise.all([
      sendMail({
        to: pact.clientEmail,
        subject: `You locked ${total} ${view.asset} on ${pact.title}`,
        text: `You locked ${total} ${view.asset} in the Pactvest Soroban escrow for "${pact.title}".\n\nTransaction ${txLink}\nOpen ${link}`,
      }),
      sendMail({
        to: pact.freelancerEmail,
        subject: `${who} locked funds on ${pact.title}`,
        text: `${who} locked ${total} ${view.asset} in escrow for "${pact.title}". Submit evidence when ready.\n\nTransaction ${txLink}\nOpen ${link}`,
      }),
    ]);
    await recordActivity({
      kind: "pact.funded",
      wallet: view.client,
      pactId,
      txHash: submitted.hash,
      summary: `Locked ${total} ${view.asset} in Soroban escrow #${escrowPactId}`,
    });
    return NextResponse.json({ ok: true, hash: submitted.hash, escrowPactId });
  } catch (error) {
    return toErrorResponse(error);
  }
}
