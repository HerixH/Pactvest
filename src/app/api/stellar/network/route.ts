import { NextResponse } from "next/server";
import { stellarTransactionTotal } from "@/lib/stellar-network";

export async function GET() {
  const total = await stellarTransactionTotal();
  return NextResponse.json({ total });
}
