import { recentActivity, type ActivityEntry } from "@/lib/activity";
import { MILESTONE_STATUS } from "@/lib/abi";
import { DISPUTE_MS } from "@/lib/dispute";
import { prisma } from "@/lib/prisma";
import { formatUsdc } from "@/lib/usdc";
import { formatXlm } from "@/lib/xlm";

export type AdminView = {
  pacts: number;
  released: number;
  disputed: number;
  payments: number;
  usdc: string;
  xlm: string;
  operations: AdminOperation[];
  transfers: AdminPayment[];
  activity: ActivityEntry[];
};

export type AdminOperation = {
  pactId: number;
  pactTitle: string;
  asset: string;
  index: number;
  title: string;
  amount: string;
  status: string;
  operation: string;
  open: boolean;
  clientName: string;
  freelancerName: string;
  clientEmail: string;
  freelancerEmail: string;
  evidence: string;
  clientResolution: string;
  freelancerResolution: string;
  disputeLeft: string;
  opened: string;
};

export type AdminPayment = {
  hash: string;
  asset: string;
  amount: string;
  sender: string;
  recipient: string;
  senderEmail: string;
  recipientEmail: string;
  note: string;
  receipt: string;
  when: string;
};

const OPEN_FIRST = [5, 2, 1, 3, 4, 0];

export async function adminOverview(): Promise<AdminView> {
  const [pacts, payments, paymentCount, milestones] = await Promise.all([
    prisma.pactRecord.findMany({ orderBy: { id: "desc" }, include: { milestones: { orderBy: { index: "asc" } } } }),
    prisma.paymentRecord.findMany({ orderBy: { createdAt: "desc" }, take: 20 }),
    prisma.paymentRecord.count(),
    prisma.milestoneRecord.findMany({ select: { status: true, amount: true, pact: { select: { asset: true } } } }),
  ]);

  let usdc = 0n;
  let xlm = 0n;
  let released = 0;
  let disputed = 0;
  for (const milestone of milestones) {
    if (milestone.status === 3) {
      released += 1;
      const amount = units(milestone.amount);
      if (milestone.pact.asset === "XLM") xlm += amount;
      else usdc += amount;
    }
    if (milestone.status === 5) disputed += 1;
  }

  const operations = pacts
    .flatMap((pact) =>
      pact.milestones.map((milestone) => {
        const money = pact.asset === "XLM" ? formatXlm(units(milestone.amount)) : formatUsdc(units(milestone.amount));
        return {
          pactId: pact.id,
          pactTitle: pact.title,
          asset: pact.asset,
          index: milestone.index,
          title: milestone.title || `Milestone ${milestone.index + 1}`,
          amount: money,
          status: MILESTONE_STATUS[milestone.status] ?? "Unknown",
          operation: operationFor(milestone.status),
          open: milestone.status === 1 || milestone.status === 2 || milestone.status === 5,
          clientName: pact.clientName,
          freelancerName: pact.freelancerName,
          clientEmail: pact.clientEmail,
          freelancerEmail: pact.freelancerEmail,
          evidence: clip(milestone.evidenceText),
          clientResolution: milestone.clientResolution,
          freelancerResolution: milestone.freelancerResolution,
          disputeLeft: milestone.status === 5 ? timeLeft(milestone.disputedAt) : "",
          opened: stamp(pact.createdAt),
          rank: OPEN_FIRST.indexOf(milestone.status),
        };
      }),
    )
    .sort((left, right) => left.rank - right.rank || right.pactId - left.pactId)
    .map(({ rank: _rank, ...operation }) => operation);

  return {
    pacts: pacts.length,
    released,
    disputed,
    payments: paymentCount,
    usdc: formatUsdc(usdc),
    xlm: formatXlm(xlm),
    operations,
    activity: await recentActivity(),
    transfers: payments.map((payment) => ({
      hash: payment.txHash,
      asset: payment.asset,
      amount: payment.asset === "XLM" ? formatXlm(units(payment.amount)) : formatUsdc(units(payment.amount)),
      sender: payment.sender,
      recipient: payment.recipient,
      senderEmail: payment.senderEmail,
      recipientEmail: payment.recipientEmail,
      note: payment.note,
      receipt: payment.receiptSentAt ? "Receipt sent" : "Receipt not sent",
      when: stamp(payment.createdAt),
    })),
  };
}

function operationFor(status: number): string {
  if (status === 1) return "Waiting on the freelancer to submit evidence";
  if (status === 2) return "Waiting on the client to release";
  if (status === 3) return "Released by the client";
  if (status === 4) return "Returned to the client";
  if (status === 5) return "Dispute is open";
  return "No operation";
}

function timeLeft(opened: Date | null): string {
  if (!opened) return "Hour not started";
  const left = opened.getTime() + DISPUTE_MS - Date.now();
  if (left <= 0) return "Hour ended";
  const minutes = Math.ceil(left / 60000);
  return `${minutes} min left`;
}

function stamp(date: Date): string {
  return date.toISOString().replace("T", " ").slice(0, 16) + " UTC";
}

function clip(value: string | null): string {
  const text = value?.trim() ?? "";
  if (!text) return "";
  return text.length > 180 ? `${text.slice(0, 177)}…` : text;
}

function units(amount: string): bigint {
  return /^\d+$/.test(amount) ? BigInt(amount) : 0n;
}
