import { NextResponse } from "next/server";
import { z } from "zod";
import { adminOverview } from "@/lib/admin";
import { AuthError, assertSignature } from "@/lib/auth";
import { isAdminWallet } from "@/lib/config";
import { toErrorResponse } from "@/lib/http";

const bodySchema = z.object({
  wallet: z.string(),
  nonce: z.number().int(),
  signature: z.string(),
});

export async function POST(request: Request) {
  try {
    const body = bodySchema.parse(await request.json());
    const signer = await assertSignature("admin", body.wallet, body.nonce, {}, body.signature);
    if (!isAdminWallet(signer)) throw new AuthError("This wallet is not an admin.");
    return NextResponse.json(await adminOverview());
  } catch (error) {
    return toErrorResponse(error);
  }
}
