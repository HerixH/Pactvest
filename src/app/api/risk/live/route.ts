import { analyzeRisk } from "@/lib/risk";
import { toErrorResponse } from "@/lib/http";
import { NextResponse } from "next/server";

export async function GET(request: Request) {
  try {
    const subject = new URL(request.url).searchParams.get("subject")?.trim() ?? "";
    return NextResponse.json({ report: await analyzeRisk(subject), readAt: new Date().toISOString() });
  } catch (error) {
    return toErrorResponse(error);
  }
}
