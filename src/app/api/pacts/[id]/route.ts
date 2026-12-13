import { NextResponse } from "next/server";
import { isPublicKey, publicKey } from "@/lib/account";
import { closeExpiredDisputes } from "@/lib/dispute-close";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const pactId = Number(id);
    if (!Number.isInteger(pactId) || pactId < 0) {
      return NextResponse.json({ error: "Invalid pact id" }, { status: 400 });
    }
    const wallet = new URL(request.url).searchParams.get("wallet")?.trim() ?? "";
    if (!isPublicKey(wallet)) {
      return NextResponse.json({ error: "Connect the client or freelancer wallet." }, { status: 401 });
    }
    const key = publicKey(wallet);
    await closeExpiredDisputes(pactId);
    const pact = await prisma.pactRecord.findUnique({
      where: { id: pactId },
      include: { milestones: { orderBy: { index: "asc" } } },
    });
    if (!pact) return NextResponse.json({ error: "Agreement text was not found" }, { status: 404 });
    if (pact.client !== key && pact.freelancer !== key) {
      return NextResponse.json({ error: "This agreement is only visible to its client and freelancer." }, { status: 403 });
    }
    return NextResponse.json({ pact });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not load the agreement";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
