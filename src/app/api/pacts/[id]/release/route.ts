import { NextResponse } from "next/server";
import { z } from "zod";
import { recordActivity } from "@/lib/activity";
import { readPact } from "@/lib/chain";
import { closeExpiredDisputes } from "@/lib/dispute-close";
import { partyLabel } from "@/lib/contacts";
import { buildReleaseXdr, escrowEnabled, submitSorobanXdr } from "@/lib/escrow";
import { toErrorResponse } from "@/lib/http";
import { originFrom, sendMail } from "@/lib/mail";
import { setMilestoneSettle } from "@/lib/milestone-settle";
import { withEscrowFields } from "@/lib/pact-escrow";
import { prisma } from "@/lib/prisma";
import { buildUsdcPayment, buildXlmPayment, submitSignedPayment, submitUsdcPayment } from "@/lib/stellar";
import { formatUsdc } from "@/lib/usdc";
import { formatXlm } from "@/lib/xlm";

const bodySchema = z.object({
  index: z.number().int().nonnegative(),
  signedXdr: z.string().optional(),
});

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const pactId = Number(id);
    if (!Number.isInteger(pactId) || pactId < 0) throw new Error("Invalid pact id");
    const body = bodySchema.parse(await request.json());
    await closeExpiredDisputes(pactId);
    const view = await readPact(pactId);
    const status = view.statuses[body.index];
    if (status === undefined) throw new Error("Unknown milestone");
    if (status !== 1 && status !== 2) throw new Error("Release applies to a funded or submitted milestone");
    const amount = view.amounts[body.index];
    const asset = view.asset;
    const found = await prisma.pactRecord.findUnique({ where: { id: pactId } });
    if (!found) throw new Error("That pact is not saved");
    const pact = withEscrowFields(found);
    const useEscrow = escrowEnabled() && Boolean(pact.escrowPactId);

    if (!body.signedXdr) {
      if (useEscrow) {
        const xdr = await buildReleaseXdr({
          client: view.client,
          escrowPactId: pact.escrowPactId,
          index: body.index,
        });
        return NextResponse.json({ xdr, mode: "escrow" });
      }
      const xdr = asset === "XLM" ? await buildXlmPayment(view.client, view.freelancer, amount) : await buildUsdcPayment(view.client, view.freelancer, amount);
      return NextResponse.json({ xdr, mode: "payment" });
    }

    let hash: string;
    if (useEscrow) {
      const submitted = await submitSorobanXdr(body.signedXdr);
      hash = submitted.hash;
    } else {
      const payment =
        asset === "XLM" ? await submitSignedPayment(body.signedXdr) : await submitUsdcPayment(body.signedXdr, { from: view.client, to: view.freelancer, amount });
      if (asset === "XLM" && (payment.asset !== "XLM" || payment.from !== view.client || payment.to !== view.freelancer || payment.amount !== amount)) {
        throw new Error("The signed transaction does not match this payment");
      }
      hash = payment.hash;
    }

    await setMilestoneSettle({ pactId, index: body.index, status: 3, settleTxHash: hash });
    const link = `${originFrom(request)}/app/pacts/${pactId}`;
    const txLink = `${originFrom(request)}/tx/${hash}`;
    const usdc = asset === "XLM" ? formatXlm(amount) : formatUsdc(amount);
    const milestone = await prisma.milestoneRecord.findUnique({ where: { pactId_index: { pactId, index: body.index } } });
    const label = milestone?.title ? `milestone ${body.index + 1}, ${milestone.title}` : `milestone ${body.index + 1}`;
    const who = pact.clientName.trim() || "The client";
    const freelancerLabel = partyLabel(pact.freelancerName ?? "", view.freelancer);
    const escrowNote = useEscrow ? " from Soroban escrow" : "";
    const [clientMailed, freelancerMailed] = await Promise.all([
      sendMail({
        to: pact.clientEmail ?? "",
        subject: `You paid ${usdc} ${asset} on ${pact.title ?? "a pact"}`,
        text: `You released ${usdc} ${asset}${escrowNote} for ${label} to ${freelancerLabel}.\n\nTransaction ${txLink}\nOpen ${link}`,
      }),
      sendMail({
        to: pact.freelancerEmail ?? "",
        subject: `You received ${usdc} ${asset} on ${pact.title ?? "a pact"}`,
        text: `${who} released ${usdc} ${asset}${escrowNote} for ${label}.\n\nTransaction ${txLink}\nOpen ${link}`,
      }),
    ]);
    await recordActivity({
      kind: "milestone.released",
      wallet: view.client,
      pactId,
      txHash: hash,
      summary: `${usdc} ${asset} released for ${label}${useEscrow ? " (Soroban)" : ""}`,
    });
    return NextResponse.json({ ok: true, hash, mailed: clientMailed || freelancerMailed, mode: useEscrow ? "escrow" : "payment" });
  } catch (error) {
    return toErrorResponse(error);
  }
}
