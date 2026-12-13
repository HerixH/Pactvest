import { NextResponse } from "next/server";
import { isPublicKey, publicKey } from "@/lib/account";
import { accountHoldings } from "@/lib/stellar";

export async function GET(request: Request) {
  const wallet = new URL(request.url).searchParams.get("wallet")?.trim() ?? "";
  if (!isPublicKey(wallet)) return NextResponse.json({ balance: null, xlm: null, usdc: null });
  try {
    const holdings = await accountHoldings(publicKey(wallet));
    return NextResponse.json({
      balance: holdings.found ? holdings.usdc.toString() : null,
      xlm: holdings.xlm,
      usdc: holdings.usdcText,
      found: holdings.found,
    });
  } catch {
    return NextResponse.json({ balance: null, xlm: null, usdc: null, found: null }, { status: 503 });
  }
}
