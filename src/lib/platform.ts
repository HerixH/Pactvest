import { prisma, prismaReady } from "@/lib/prisma";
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

function isUnreachable(error: unknown) {
  const message = error instanceof Error ? error.message : String(error ?? "");
  return /Can't reach database server|P1001|ECONNREFUSED|ETIMEDOUT|Connection refused|database server is running|Timed out fetching a new connection|connection pool/i.test(
    message,
  );
}

async function loadStats(): Promise<PlatformStats> {
  await prismaReady;
  // Sequential reads avoid pool contention when Neon is waking or the pool is small.
  const pacts = await prisma.pactRecord.count();
  const paymentRows = await prisma.paymentRecord.findMany({ select: { amount: true, asset: true } });
  const released = await prisma.milestoneRecord.findMany({
    where: { status: 3 },
    select: { amount: true, pact: { select: { asset: true } } },
  });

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

export async function platformStats(): Promise<PlatformStats> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      return await loadStats();
    } catch (error) {
      lastError = error;
      if (!isUnreachable(error) || attempt === 3) break;
      await new Promise((resolve) => setTimeout(resolve, attempt * 1500));
    }
  }
  console.error("[platformStats]", lastError instanceof Error ? lastError.message : lastError);
  return emptyStats;
}

function units(amount: string): bigint {
  return /^\d+$/.test(amount) ? BigInt(amount) : 0n;
}

function grouped(amount: string): string {
  const [whole, fraction] = amount.split(".");
  const digits = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return fraction ? `${digits}.${fraction}` : digits;
}
