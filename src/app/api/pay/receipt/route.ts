import { z } from "zod";
import { isEmail } from "@/lib/format";
import { toErrorResponse } from "@/lib/http";
import { originFrom } from "@/lib/mail";
import { sendPaymentReceipt } from "@/lib/receipt";
import { NextResponse } from "next/server";

const emailField = z.string().trim().toLowerCase().max(200).default("").refine(isEmail, "Enter a valid email");

const bodySchema = z.object({
  txHash: z.string().min(1),
  senderEmail: emailField,
  recipientEmail: emailField,
  resend: z.boolean().optional(),
  automatic: z.boolean().optional(),
});

export async function POST(request: Request) {
  try {
    const body = bodySchema.parse(await request.json());
    const result = await sendPaymentReceipt({
      txHash: body.txHash,
      senderEmail: body.senderEmail,
      recipientEmail: body.recipientEmail,
      origin: originFrom(request),
      resend: body.resend,
      automatic: body.automatic,
    });
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    return toErrorResponse(error);
  }
}
