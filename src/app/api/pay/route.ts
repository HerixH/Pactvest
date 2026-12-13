import { z } from "zod";
import { recordActivity } from "@/lib/activity";
import { isPublicKey, publicKey } from "@/lib/account";
import { isEmail } from "@/lib/format";
import { toErrorResponse } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { submitSignedPayment } from "@/lib/stellar";
import { formatUsdc } from "@/lib/usdc";
import { formatXlm } from "@/lib/xlm";
import { NextResponse } from "next/server";

const emailField = z.string().trim().toLowerCase().max(200).default("").refine(isEmail, "Enter a valid email");

const bodySchema = z.object({
  signedXdr: z.string().min(1),
  note: z.string().max(280).default(""),
  senderEmail: emailField,
  recipientEmail: emailField,
});

export async function GET(request: Request) {
  const wallet = new URL(request.url).searchParams.get("wallet")?.trim() ?? "";
  if (!isPublicKey(wallet)) return NextResponse.json({ payments: [] });
  const address = publicKey(wallet);
  const payments = await prisma.paymentRecord.findMany({
    where: { OR: [{ sender: address }, { recipient: address }] },
    orderBy: { createdAt: "desc" },
    take: 20,
  });
  return NextResponse.json({ payments });
}

export async function POST(request: Request) {
  try {
    const body = bodySchema.parse(await request.json());
    const payment = await submitSignedPayment(body.signedXdr);
    const existing = await prisma.paymentRecord.findUnique({ where: { txHash: payment.hash } });
    const saved =
      existing ??
      (await prisma.paymentRecord.create({
        data: {
          sender: payment.from,
          recipient: payment.to,
          amount: payment.amount.toString(),
          asset: payment.asset,
          note: body.note.trim(),
          txHash: payment.hash,
          senderEmail: body.senderEmail,
          recipientEmail: body.recipientEmail,
        },
      }));
    if (!existing) {
      const shown = payment.asset === "XLM" ? formatXlm(payment.amount) : formatUsdc(payment.amount);
      await recordActivity({
        kind: "payment.sent",
        wallet: payment.from,
        txHash: payment.hash,
        summary: body.note.trim() || `${shown} ${payment.asset} sent`,
      });
    }
    if ((body.senderEmail && !saved.senderEmail) || (body.recipientEmail && !saved.recipientEmail)) {
      await prisma.paymentRecord.update({
        where: { txHash: payment.hash },
        data: {
          senderEmail: saved.senderEmail || body.senderEmail,
          recipientEmail: saved.recipientEmail || body.recipientEmail,
        },
      });
    }
    return NextResponse.json({ ok: true, payment: saved, hash: payment.hash, complete: payment.successful });
  } catch (error) {
    return toErrorResponse(error);
  }
}
