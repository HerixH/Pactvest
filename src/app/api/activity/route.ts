import { activityForWallet } from "@/lib/activity";
import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const wallet = new URL(request.url).searchParams.get("wallet")?.trim() ?? "";
  return NextResponse.json({ activity: await activityForWallet(wallet) });
}
