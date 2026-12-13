import { NextResponse } from "next/server";
import { z } from "zod";
import { assertSignature } from "@/lib/auth";
import { recordActivity } from "@/lib/activity";
import { readPact } from "@/lib/chain";
import { closeExpiredDisputes } from "@/lib/dispute-close";
import { partyLabel } from "@/lib/contacts";
import { toErrorResponse } from "@/lib/http";
import { originFrom, sendMail } from "@/lib/mail";
import { prisma } from "@/lib/prisma";
import { formatUsdc } from "@/lib/usdc";
import { formatXlm } from "@/lib/xlm";

const bodySchema = z.object({
  action: z.enum(["refund", "dispute", "agree"]),
  index: z.number().int().nonnegative(),
  resolution: z.enum(["release", "refund"]).optional(),
  wallet: z.string(),
  nonce: z.number().int(),
  signature: z.string(),
});

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const pactId = Number(id);
    if (!Number.isInteger(pactId) || pactId < 0) throw new Error("Invalid pact id");
    const body = bodySchema.parse(await request.json());
    const payload = body.action === "agree" ? { pactId, index: body.index, resolution: body.resolution } : { pactId, index: body.index };
    const signer = await assertSignature(body.action, body.wallet, body.nonce, payload, body.signature);
    await closeExpiredDisputes(pactId);
    const view = await readPact(pactId);
    const status = view.statuses[body.index];
    if (status === undefined) throw new Error("Unknown milestone");
    const pact = await prisma.pactRecord.findUnique({ where: { id: pactId } });
    if (!pact) throw new Error("That pact is not saved");
    const link = `${originFrom(request)}/app/pacts/${pactId}`;
    const milestone = await prisma.milestoneRecord.findUnique({ where: { pactId_index: { pactId, index: body.index } } });
    const label = milestone?.title ? `milestone ${body.index + 1}, ${milestone.title}` : `milestone ${body.index + 1}`;
    const amount = `${view.asset === "XLM" ? formatXlm(view.amounts[body.index] ?? 0n) : formatUsdc(view.amounts[body.index] ?? 0n)} ${view.asset}`;

    if (body.action === "refund") {
      if (signer !== view.client) throw new Error("Only the client can cancel a milestone");
      if (status !== 1) throw new Error("Only a milestone that has not been submitted can be cancelled");
      await prisma.milestoneRecord.update({
        where: { pactId_index: { pactId, index: body.index } },
        data: { status: 4 },
      });
      const who = pact.clientName.trim() || "The client";
      const [clientMailed, freelancerMailed] = await Promise.all([
        sendMail({
          to: pact.clientEmail,
          subject: `You cancelled ${label} on ${pact.title}`,
          text: `You cancelled ${label} of "${pact.title}" (${amount}). Nothing left your wallet.\n\nOpen ${link}`,
        }),
        sendMail({
          to: pact.freelancerEmail,
          subject: `${label} was cancelled on ${pact.title}`,
          text: `${who} cancelled ${label} of "${pact.title}". No ${view.asset} was sent.\n\nOpen ${link}`,
        }),
      ]);
      await recordActivity({
        kind: "milestone.cancelled",
        wallet: signer,
        pactId,
        summary: `${label} cancelled`,
      });
      return NextResponse.json({ ok: true, mailed: clientMailed || freelancerMailed });
    }

    if (body.action === "agree") {
      if (!body.resolution) throw new Error("Choose whether the agreement pays the freelancer or returns the milestone to the client");
      if (signer !== view.client && signer !== view.freelancer) throw new Error("Only a party can agree");
      if (status !== 5) throw new Error("This milestone is not in dispute");
      const choice = body.resolution;
      await prisma.milestoneRecord.update({
        where: { pactId_index: { pactId, index: body.index } },
        data: signer === view.client ? { clientResolution: choice } : { freelancerResolution: choice },
      });
      const agreed = await prisma.milestoneRecord.findUnique({ where: { pactId_index: { pactId, index: body.index } } });
      const matched = agreed?.clientResolution && agreed.clientResolution === agreed.freelancerResolution;
      if (matched && agreed.clientResolution === "refund") {
        await prisma.milestoneRecord.update({
          where: { pactId_index: { pactId, index: body.index } },
          data: { status: 4, disputedAt: null, clientResolution: "", freelancerResolution: "" },
        });
      }
      if (matched && agreed.clientResolution === "release") {
        await prisma.milestoneRecord.update({
          where: { pactId_index: { pactId, index: body.index } },
          data: { status: 2, disputedAt: null, clientResolution: "", freelancerResolution: "" },
        });
      }
      const actor = signer === view.client ? partyLabel(pact.clientName, pact.client) : partyLabel(pact.freelancerName, pact.freelancer);
      const outcome = choice === "refund" ? "return the milestone to the client" : "let the client pay";
      const mailed = await sendMail({
        to: signer === view.client ? pact.freelancerEmail : pact.clientEmail,
        subject: `${actor} answered the dispute on ${pact.title}`,
        text: matched
          ? `Both parties agreed to ${outcome} for ${label} of "${pact.title}". ${choice === "refund" ? `The ${view.asset} stays in the client wallet.` : "The client can now sign the payment."}\n\nOpen ${link}`
          : `${actor} agreed to ${outcome} for ${label} of "${pact.title}". The other party still has to agree the same way. If you do not agree within the hour, the milestone returns to the client.\n\nOpen ${link}`,
      });
      await recordActivity({
        kind: "dispute.agreed",
        wallet: signer,
        pactId,
        summary: matched ? `Both parties agreed to ${choice} for ${label}` : `${actor} agreed to ${choice} for ${label}`,
      });
      return NextResponse.json({ ok: true, agreed: Boolean(matched), mailed });
    }

    if (signer !== view.client && signer !== view.freelancer) throw new Error("Only a party can dispute this milestone");
    if (status !== 1 && status !== 2) throw new Error("Only an open or submitted milestone can be disputed");
    await prisma.milestoneRecord.update({
      where: { pactId_index: { pactId, index: body.index } },
      data: { status: 5, disputedAt: new Date(), clientResolution: "", freelancerResolution: "" },
    });
    const actor = signer === view.client ? partyLabel(pact.clientName, pact.client) : partyLabel(pact.freelancerName, pact.freelancer);
    const mailed = await sendMail({
      to: signer === view.client ? pact.freelancerEmail : pact.clientEmail,
      subject: `${label} was disputed on ${pact.title}`,
      text: `${actor} disputed ${label} of "${pact.title}". You have one hour to agree. If you do not, the milestone returns to the client and the ${view.asset} stays in that wallet.\n\nOpen ${link}`,
    });
    await recordActivity({
      kind: "milestone.disputed",
      wallet: signer,
      pactId,
      summary: `${label} disputed`,
    });
    return NextResponse.json({ ok: true, mailed });
  } catch (error) {
    return toErrorResponse(error);
  }
}
