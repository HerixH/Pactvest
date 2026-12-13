import { z } from "zod";
import { recordActivity } from "@/lib/activity";
import { assertSignature } from "@/lib/auth";
import { readPact } from "@/lib/chain";
import { toErrorResponse } from "@/lib/http";
import { originFrom, sendMail } from "@/lib/mail";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

const declinedSchema = z.object({
  kind: z.literal("declined"),
  index: z.number().int().nonnegative(),
  wallet: z.string(),
  nonce: z.number().int(),
  signature: z.string(),
});

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const pactId = Number(id);
    if (!Number.isInteger(pactId) || pactId < 0) throw new Error("Invalid pact id");
    const json = await request.json();
    const pact = await prisma.pactRecord.findUnique({ where: { id: pactId } });
    if (!pact) throw new Error("Save the agreement before sending a notice");
    const view = await readPact(pactId);
    const link = `${originFrom(request)}/app/pacts/${pactId}`;
    const who = pact.clientName.trim() || "The client";
    const body = declinedSchema.parse(json);
    const payload = { pactId, index: body.index };
    const signer = await assertSignature("decline-delivery", body.wallet, body.nonce, payload, body.signature);
    if (signer !== view.client) throw new Error("Only the client can decline delivery");
    if (body.index >= view.statuses.length || view.statuses[body.index] !== 2) {
      throw new Error("Decline applies to a submitted milestone");
    }
    const mailed = await sendMail({
      to: pact.freelancerEmail,
      subject: `Delivery declined on ${pact.title}`,
      text: `${who} said milestone ${body.index + 1} of "${pact.title}" was not delivered. ${view.asset} stays in the client wallet.\n\nOpen ${link}\nConnect ${pact.freelancer} to read the pact.`,
    });
    await recordActivity({
      kind: "delivery.declined",
      wallet: signer,
      pactId,
      summary: `Delivery declined for milestone ${body.index + 1}`,
    });
    return NextResponse.json({ ok: true, mailed });
  } catch (error) {
    return toErrorResponse(error);
  }
}
