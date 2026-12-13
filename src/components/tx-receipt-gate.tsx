"use client";

import Link from "next/link";
import { MaterialCard } from "@/components/material-card";
import { Logo, Mark } from "@/components/mark";
import { ReceiptActions } from "@/components/receipt-actions";
import { WalletButton } from "@/components/wallet-button";
import { sameAddress } from "@/lib/format";
import { formatUsdc } from "@/lib/usdc";
import { useAccount, useWallet } from "@/lib/wallet";
import { formatXlm } from "@/lib/xlm";

export type ReceiptView = {
  found: boolean;
  hash: string;
  success: boolean;
  title: string;
  detail: string;
  from: string | null;
  to: string | null;
  amount: string | null;
  asset: "USDC" | "XLM" | null;
  note: string;
  when: string;
  reason?: "invalid" | "missing";
  explorer: string;
  qr: string;
};

const backClassName =
  "no-print inline-flex items-center justify-center rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-sm font-semibold text-white transition hover:bg-white/10 max-sm:w-full";

export function TxReceiptGate({ receipt }: { receipt: ReceiptView }) {
  const { ready } = useWallet();
  const { address, isConnected } = useAccount();

  if (!ready) {
    return (
      <main className="mx-auto max-w-3xl px-4 pt-8 pb-16 sm:px-5">
        <p className="text-sm text-zinc-400">Loading…</p>
      </main>
    );
  }

  if (!isConnected || !address) {
    return (
      <main className="mx-auto max-w-3xl px-4 pt-8 pb-16 sm:px-5">
        <Link href="/pay" className={backClassName}>
          Back
        </Link>
        <h1 className="no-print mt-6 font-display text-[clamp(2.5rem,10vw,4.5rem)] uppercase leading-none text-white">Transaction</h1>
        <p className="no-print mt-4 max-w-xl text-sm leading-6 text-zinc-400">Connect the wallet that sent or received this payment to open the receipt.</p>
        <MaterialCard className="mt-8">
          <p className="text-lg font-semibold text-white">Connect a wallet</p>
          <p className="mt-2 text-sm leading-6 text-zinc-400">Receipts stay with that wallet. Disconnecting hides them until you connect again.</p>
          <div className="mt-6">
            <WalletButton className="w-full" label="Connect wallet" />
          </div>
        </MaterialCard>
      </main>
    );
  }

  const party =
    Boolean(receipt.from && sameAddress(receipt.from, address)) || Boolean(receipt.to && sameAddress(receipt.to, address));

  if (receipt.found && (receipt.from || receipt.to) && !party) {
    return (
      <main className="mx-auto max-w-3xl px-4 pt-8 pb-16 sm:px-5">
        <Link href="/pay" className={backClassName}>
          Back
        </Link>
        <h1 className="no-print mt-6 font-display text-[clamp(2.5rem,10vw,4.5rem)] uppercase leading-none text-white">Transaction</h1>
        <MaterialCard className="mt-8">
          <p className="text-lg font-semibold text-white">This receipt belongs to another wallet</p>
          <p className="mt-2 text-sm leading-6 text-zinc-400">Connect the sender or recipient wallet to open it.</p>
        </MaterialCard>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-3xl px-4 pt-8 pb-16 sm:px-5">
      <Link href="/pay" className={backClassName}>
        Back
      </Link>
      <h1 className="no-print mt-6 font-display text-[clamp(2.5rem,10vw,4.5rem)] uppercase leading-none text-white">Transaction</h1>
      <p className="no-print mt-4 max-w-xl text-sm leading-6 text-zinc-400">This page confirms the hash on Stellar testnet.</p>

      <article id="receipt">
        <MaterialCard highlight className="mt-8">
          {receipt.found ? (
            <>
              <Logo className="h-14 w-auto text-white" titleClassName="text-3xl" />
              <p className="mt-5 text-xs font-semibold uppercase tracking-[0.16em] text-[#c6f000]">
                {receipt.success ? "Receipt · Confirmed" : "Failed"}
              </p>
              <p className="mt-3 text-2xl font-semibold text-white">{receipt.title}</p>
              {receipt.amount !== null && receipt.asset ? (
                <p className="mt-3 text-lg font-semibold text-[#c6f000]">
                  {receipt.asset === "XLM" ? formatXlm(BigInt(receipt.amount)) : formatUsdc(BigInt(receipt.amount))} {receipt.asset}
                </p>
              ) : null}
              <p className="mt-3 text-sm leading-6 text-zinc-300">{receipt.detail}</p>
              {receipt.from || receipt.to ? (
                <dl className="mt-5 grid gap-3">
                  {receipt.from ? (
                    <div>
                      <dt className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-500">From</dt>
                      <dd className="mt-1 break-all font-mono text-xs text-zinc-300">{receipt.from}</dd>
                    </div>
                  ) : null}
                  {receipt.to ? (
                    <div>
                      <dt className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-500">To</dt>
                      <dd className="mt-1 break-all font-mono text-xs text-zinc-300">{receipt.to}</dd>
                    </div>
                  ) : null}
                </dl>
              ) : null}
              {receipt.note ? <p className="mt-4 text-sm text-white">{receipt.note}</p> : null}
              {receipt.when ? <p className="mt-4 text-sm text-zinc-400">{receipt.when}</p> : null}
              <div className="mt-6 border-t border-white/10 pt-5">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-500">Blockchain transaction hash</p>
                <p className="mt-2 break-all font-mono text-sm text-white">{receipt.hash}</p>
                {receipt.explorer ? <p className="mt-2 break-all text-xs text-zinc-500">{receipt.explorer}</p> : null}
                <div className="receipt-seal mt-6 flex flex-wrap items-center gap-6">
                  <Mark className="h-20 w-20 text-white" />
                  {receipt.qr ? (
                    <div
                      className="receipt-qr w-fit rounded-2xl border border-black/10 bg-white p-2 text-[#161811]"
                      role="img"
                      aria-label="QR code for this transaction on Stellar Expert"
                    >
                      <div dangerouslySetInnerHTML={{ __html: receipt.qr }} />
                      <p className="mt-1 text-center text-[10px] font-semibold uppercase tracking-[0.14em]">Scan to verify</p>
                    </div>
                  ) : null}
                </div>
              </div>
            </>
          ) : (
            <>
              <p className="text-2xl font-semibold text-white">
                {receipt.reason === "invalid" ? "That is not a transaction hash" : "Not on Stellar testnet yet"}
              </p>
              <p className="mt-3 text-sm leading-6 text-zinc-300">
                {receipt.reason === "invalid"
                  ? "Open the hash from Pay or from the pact after the wallet confirms."
                  : "The wallet may already show the transfer. Horizon has not published this hash to Pactvest yet. Refresh in a moment."}
              </p>
              {receipt.reason === "missing" ? <p className="mt-4 break-all font-mono text-xs text-zinc-500">{receipt.hash}</p> : null}
            </>
          )}
        </MaterialCard>
      </article>

      {receipt.found && receipt.success && receipt.amount !== null ? <ReceiptActions hash={receipt.hash} /> : null}

      <div className="no-print mt-6 flex flex-wrap gap-3">
        <Link href="/pay" className={backClassName}>
          Back
        </Link>
        {receipt.explorer ? (
          <a
            className="inline-flex items-center justify-center rounded-xl px-4 py-3 text-sm font-semibold text-[#c6f000] underline-offset-4 hover:underline max-sm:w-full"
            href={receipt.explorer}
            target="_blank"
            rel="noreferrer"
          >
            Read it on Stellar Expert
          </a>
        ) : null}
      </div>
    </main>
  );
}
