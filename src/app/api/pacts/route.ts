import { NextResponse } from "next/server";
import { z } from "zod";
import { isPublicKey, publicKey } from "@/lib/account";
import { closeExpiredDisputes } from "@/lib/dispute-close";
import { assertSignature } from "@/lib/auth";
import { usdcIssuer } from "@/lib/config";
import { escrowEnabled } from "@/lib/escrow";
import { toErrorResponse } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { isEmail } from "@/lib/format";
import { originFrom, sendMail } from "@/lib/mail";
import { recordActivity } from "@/lib/activity";
import { termsHashOf } from "@/lib/terms";
import { formatUsdc } from "@/lib/usdc";
import { formatXlm } from "@/lib/xlm";

const milestoneSchema = z.object({
  index: z.number().int().nonnegative(),
  title: z.string().trim().min(1).max(120),
  description: z.string().trim().max(2000),
  criteria: z.string().trim().min(1).max(2000),
  amount: z.string().regex(/^\d+$/, "Amount must be a base-unit integer"),
});

const nameField = z.string().trim().max(80).default("");
const emailField = z
  .string()
  .trim()
  .toLowerCase()
  .max(200)
  .default("")
  .refine(isEmail, "Enter a valid email");

const bodySchema = z.object({
  title: z.string().trim().min(1).max(140),
  summary: z.string().trim().max(2000),
  freelancer: z.string(),
  clientName: nameField,
  clientEmail: emailField,
  freelancerName: nameField,
  freelancerEmail: emailField,
  milestones: z.array(milestoneSchema).min(1).max(10),
  asset: z.enum(["USDC", "XLM"]).default("USDC"),
  wallet: z.string(),
  nonce: z.number().int(),
  signature: z.string(),
});

export async function GET(request: Request) {
  try {
    const wallet = new URL(request.url).searchParams.get("wallet")?.trim() ?? "";
    if (!isPublicKey(wallet)) {
      return NextResponse.json({ error: "Wallet is required" }, { status: 400 });
    }
    const key = publicKey(wallet);
    await closeExpiredDisputes();
    const pacts = await prisma.pactRecord.findMany({
      where: { OR: [{ client: key }, { freelancer: key }] },
      include: { milestones: { orderBy: { index: "asc" } } },
      orderBy: { id: "desc" },
    });
    return NextResponse.json({ pacts });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const body = bodySchema.parse(await request.json());
    const freelancer = publicKey(body.freelancer);
    const payload = {
      title: body.title,
      summary: body.summary,
      freelancer,
      clientName: body.clientName,
      clientEmail: body.clientEmail,
      freelancerName: body.freelancerName,
      freelancerEmail: body.freelancerEmail,
      milestones: body.milestones,
      asset: body.asset,
    };
    const client = await assertSignature("save-pact", body.wallet, body.nonce, payload, body.signature);
    if (client === freelancer) throw new Error("The client and freelancer must be different wallets");

    const ordered = [...body.milestones].sort((left, right) => left.index - right.index);
    ordered.forEach((milestone, index) => {
      if (milestone.index !== index) throw new Error("Milestone indexes must run from zero");
      if (BigInt(milestone.amount) <= 0n) throw new Error("A milestone amount must be greater than zero");
    });

    const termsHash = termsHashOf({ title: body.title, summary: body.summary, milestones: ordered });
    const lockOnChain = escrowEnabled();
    const initialStatus = lockOnChain ? 0 : 1;
    const [clientProfile, freelancerProfile] = await Promise.all([
      prisma.profile.findUnique({ where: { wallet: client } }),
      prisma.profile.findUnique({ where: { wallet: freelancer } }),
    ]);
    const names = {
      clientName: body.clientName || clientProfile?.name || "",
      clientEmail: body.clientEmail || clientProfile?.email || "",
      freelancerName: body.freelancerName || freelancerProfile?.name || "",
      freelancerEmail: body.freelancerEmail || freelancerProfile?.email || "",
    };
    const pact = await prisma.$transaction(async (tx) => {
      const latest = await tx.pactRecord.findFirst({ orderBy: { id: "desc" }, select: { id: true } });
      const id = (latest?.id ?? 0) + 1;
      return tx.pactRecord.create({
        data: {
          id,
          client,
          freelancer,
          token: usdcIssuer(),
          title: body.title,
          summary: body.summary,
          termsHash,
          asset: body.asset,
          ...names,
          milestones: { create: ordered.map((milestone) => ({ ...milestone, status: initialStatus })) },
        },
      });
    });

    const link = `${originFrom(request)}/app/pacts/${pact.id}`;
    const clientLabel = names.clientName || client;
    const freelancerLabel = names.freelancerName || freelancer;
    const units = ordered.reduce((sum, milestone) => sum + BigInt(milestone.amount), 0n);
    const total = body.asset === "XLM" ? formatXlm(units) : formatUsdc(units);
    const asset = body.asset;
    const clientCopy = lockOnChain
      ? `You opened "${body.title}" with ${freelancerLabel} for ${total} ${asset}.\n\nOpen ${link}\nNext: lock ${asset} in the Soroban escrow so the freelancer can see funds are held.`
      : `You opened "${body.title}" with ${freelancerLabel} for ${total} ${asset}.\n\nOpen ${link}\n${asset} stays in your wallet until you release a milestone.`;
    const freelancerCopy = lockOnChain
      ? `${clientLabel} named you on "${body.title}" for ${total} ${asset}.\n\nOpen ${link}\nFunds move into Soroban escrow when the client locks them, then release when they approve work.`
      : `${clientLabel} named you on "${body.title}" for ${total} ${asset}.\n\nOpen ${link}\nConnect ${freelancer} to submit evidence. Payment moves when the client releases a milestone.`;
    const [clientMailed, freelancerMailed] = await Promise.all([
      sendMail({
        to: names.clientEmail,
        subject: `You opened ${body.title}`,
        text: clientCopy,
      }),
      sendMail({
        to: names.freelancerEmail,
        subject: `${clientLabel} opened ${body.title} for you`,
        text: freelancerCopy,
      }),
    ]);

    await recordActivity({
      kind: "pact.opened",
      wallet: client,
      pactId: pact.id,
      summary: `${body.title} opened for ${total} ${asset}`,
    });
    return NextResponse.json({ ok: true, pactId: pact.id, mailed: clientMailed || freelancerMailed });
  } catch (error) {
    return toErrorResponse(error);
  }
}
