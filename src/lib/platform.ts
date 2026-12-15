import { prisma } from "@/lib/prisma";
import { formatUsdc } from "@/lib/usdc";
import { formatXlm } from "@/lib/xlm";

export type PlatformStats = {
  pacts: string;
  released: string;
  usdc: string;
  xlm: string;
  payments: string;
};

const emptyStats: PlatformStats = {
  pacts: "0",
  released: "0",
  usdc: "0",
  xlm: "0",
  payments: "0",
};

export async function platformStats(): Promise<PlatformStats> {
  let pacts: number;
  let paymentRows: { amount: string; asset: string }[];
  let released: { amount: string; pact: { asset: string } }[];
  try {
    [pacts, paymentRows, released] = await Promise.all([
      prisma.pactRecord.count(),
      prisma.paymentRecord.findMany({ select: { amount: true, asset: true } }),
      prisma.milestoneRecord.findMany({
        where: { status: 3 },
        select: { amount: true, pact: { select: { asset: true } } },
      }),
    ]);
  } catch {
    return emptyStats;
  }

  let usdc = 0n;
  let xlm = 0n;
  for (const payment of paymentRows) {
    const amount = units(payment.amount);
    if (payment.asset === "XLM") xlm += amount;
    else usdc += amount;
  }
  for (const milestone of released) {
    const amount = units(milestone.amount);
    if (milestone.pact.asset === "XLM") xlm += amount;
    else usdc += amount;
  }

  return {
    pacts: pacts.toString(),
    released: released.length.toString(),
    usdc: grouped(formatUsdc(usdc)),
    xlm: grouped(formatXlm(xlm)),
    payments: paymentRows.length.toString(),
  };
}

function units(amount: string): bigint {
  return /^\d+$/.test(amount) ? BigInt(amount) : 0n;
}

function grouped(amount: string): string {
  const [whole, fraction] = amount.split(".");
  const digits = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return fraction ? `${digits}.${fraction}` : digits;
}
