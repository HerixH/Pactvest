import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { withX402 } from "@x402/next";
import { completeJson } from "@/lib/ai";
import { toErrorResponse } from "@/lib/http";
import { agentAdviceAccepts, x402Enabled, x402Price, x402Server } from "@/lib/x402-server";

export const runtime = "nodejs";

const bodySchema = z.object({
  criteria: z.string().trim().min(1).max(4000),
  evidence: z.string().trim().min(1).max(8000),
  title: z.string().trim().max(200).optional(),
});

const modelSchema = z.object({
  summary: z.string().min(1),
  question: z.string().min(1),
  verdict: z.enum(["pass", "gaps", "fail"]),
  checklist: z
    .array(z.object({ item: z.string(), met: z.boolean(), note: z.string().default("") }))
    .max(12),
});

const unavailable = {
  available: false,
  verdict: null as null,
  question: "Was this deliverable completed?",
  summary: "Automated advice is unavailable. Read the evidence against the criteria yourself. A paid x402 call does not move pact escrow funds.",
  checklist: [] as { item: string; met: boolean; note: string }[],
};

async function adviceHandler(request: NextRequest): Promise<NextResponse> {
  try {
    const body = bodySchema.parse(await request.json());
    const model = await completeJson(
      'You advise on whether submitted work meets acceptance criteria. Reply with JSON only: {"summary": string, "question": string, "verdict": "pass" | "gaps" | "fail", "checklist": [{"item": string, "met": boolean, "note": string}]}. Use pass only when the evidence covers the criteria. The question asks the client, in one sentence, whether the work was delivered. Never say that payment was released. Never instruct anyone to move funds.',
      `Title: ${body.title || "Deliverable"}\n\nAcceptance criteria:\n${body.criteria}\n\nEvidence:\n${body.evidence}`,
    );

    const advice = model ? { available: true, ...modelSchema.parse(model) } : unavailable;

    return NextResponse.json({
      product: "agent-advice",
      settlement: "x402",
      note: "This response is advisory only. Pact milestone funds stay in Soroban escrow until the client signs a Stellar release.",
      ...advice,
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST(request: NextRequest) {
  if (!x402Enabled()) {
    return NextResponse.json(
      {
        error: "Agent pay is not configured on this deployment.",
        hint: "Set X402_PAY_TO to a Stellar testnet G address (and optional X402_PRICE). Milestone escrow is separate and uses NEXT_PUBLIC_ESCROW_ADDRESS.",
      },
      { status: 503 },
    );
  }

  return withX402(adviceHandler, agentAdviceAccepts(), x402Server())(request);
}

export async function GET() {
  return NextResponse.json({
    product: "agent-advice",
    enabled: x402Enabled(),
    network: "stellar:testnet",
    price: x402Price(),
    path: "/api/agent/advice",
    note: "POST criteria and evidence. Payment uses x402 on Stellar testnet USDC. This fee never moves pact escrow funds.",
  });
}
