import { isTxHash, txHash } from "@/lib/account";
import { prisma } from "@/lib/prisma";
import { readUsdcPayment } from "@/lib/stellar";

export type ConfirmedTx = {
  found: true;
  hash: string;
  success: boolean;
  title: string;
  detail: string;
  from: string | null;
  to: string | null;
  amount: bigint | null;
  asset: "USDC" | "XLM" | null;
  note: string;
  when: string;
};

export type TxLookup = ConfirmedTx | { found: false; hash: string; reason: "invalid" | "missing" };

export async function confirmTransaction(raw: string): Promise<TxLookup> {
  const hash = raw.trim();
  if (!isTxHash(hash)) return { found: false, hash, reason: "invalid" };
  const id = txHash(hash);
  const payment = await readUsdcPayment(id);
  if (!payment) return { found: false, hash: id, reason: "missing" };
  const saved = await prisma.paymentRecord.findUnique({ where: { txHash: id } });
  if (!payment.successful) {
    return {
      found: true,
      hash: id,
      success: false,
      title: "Transaction failed",
      detail: "Stellar testnet included this hash, and the transaction did not succeed. Nothing should be treated as received.",
      from: payment.from,
      to: payment.to || null,
      amount: payment.amount > 0n ? payment.amount : null,
      asset: payment.amount > 0n ? payment.asset : null,
      note: saved?.note ?? "",
      when: receiptWhen(saved?.createdAt),
    };
  }
  if (payment.amount > 0n && payment.to) {
    return {
      found: true,
      hash: id,
      success: true,
      title: payment.asset === "XLM" ? "XLM payment" : "USDC payment",
      detail: `Pactvest read this ${payment.asset} payment on Stellar testnet.`,
      from: payment.from,
      to: payment.to,
      amount: payment.amount,
      asset: payment.asset,
      note: saved?.note ?? "",
      when: receiptWhen(saved?.createdAt),
    };
  }
  return {
    found: true,
    hash: id,
    success: true,
    title: "Transaction confirmed",
    detail: "Pactvest read this hash on Stellar testnet. It did not find a USDC or XLM payment.",
    from: payment.from,
    to: null,
    amount: null,
    asset: null,
    note: saved?.note ?? "",
    when: receiptWhen(saved?.createdAt),
  };
}

function receiptWhen(date: Date | undefined): string {
  if (!date) return "";
  return `${new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" }).format(date)} UTC`;
}
