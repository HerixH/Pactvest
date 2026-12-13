import { NextResponse } from "next/server";
import { z } from "zod";
import { toErrorResponse } from "@/lib/http";
import { parseXlm } from "@/lib/xlm";
import { buildUsdcPayment, buildXlmPayment, stroops } from "@/lib/stellar";

const bodySchema = z.object({
  from: z.string(),
  to: z.string(),
  amount: z.string(),
  asset: z.enum(["USDC", "XLM"]).default("USDC"),
});

export async function POST(request: Request) {
  try {
    const body = bodySchema.parse(await request.json());
    const xdr =
      body.asset === "XLM"
        ? await buildXlmPayment(body.from, body.to, parseXlm(body.amount))
        : await buildUsdcPayment(body.from, body.to, stroops(body.amount));
    return NextResponse.json({ xdr });
  } catch (error) {
    return toErrorResponse(error);
  }
}
