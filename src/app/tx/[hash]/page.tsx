import Link from "next/link";
import { toString as qrToString } from "qrcode";
import { MaterialCard } from "@/components/material-card";
import { Logo, Mark } from "@/components/mark";
import { ReceiptActions } from "@/components/receipt-actions";
import { confirmTransaction } from "@/lib/tx-confirm";
import { formatUsdc } from "@/lib/usdc";
import { formatXlm } from "@/lib/xlm";

export const dynamic = "force-dynamic";

const backClassName =
  "no-print inline-flex items-center justify-center rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-sm font-semibold text-white transition hover:bg-white/10 max-sm:w-full";

export default async function TransactionPage({ params }: { params: Promise<{ hash: string }> }) {
  const { hash } = await params;
  const result = await confirmTransaction(decodeURIComponent(hash));
  const explorer = isExplorerHash(result.hash) ? `https://stellar.expert/explorer/testnet/tx/${result.hash}` : "";
  const qr = explorer ? await receiptQr(explorer) : "";

  return (
    <main className="mx-auto max-w-3xl px-4 pt-8 pb-16 sm:px-5">
      <Link href="/pay" className={backClassName}>
        Back
      </Link>
      <h1 className="no-print mt-6 font-display text-[clamp(2.5rem,10vw,4.5rem)] uppercase leading-none text-white">Transaction</h1>
      <p className="no-print mt-4 max-w-xl text-sm leading-6 text-zinc-400">This page confirms the hash on Stellar testnet.</p>

      <article id="receipt">
      <MaterialCard highlight className="mt-8">
        {result.found ? (
          <>
            <Logo className="h-14 w-auto text-white" titleClassName="text-3xl" />
            <p className="mt-5 text-xs font-semibold uppercase tracking-[0.16em] text-[#c6f000]">{result.success ? "Receipt · Confirmed" : "Failed"}</p>
            <p className="mt-3 text-2xl font-semibold text-white">{result.title}</p>
            {result.amount !== null && result.asset ? (
              <p className="mt-3 text-lg font-semibold text-[#c6f000]">
                {result.asset === "XLM" ? formatXlm(result.amount) : formatUsdc(result.amount)} {result.asset}
              </p>
            ) : null}
            <p className="mt-3 text-sm leading-6 text-zinc-300">{result.detail}</p>
            {result.from || result.to ? (
              <dl className="mt-5 grid gap-3">
                {result.from ? (
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-500">From</dt>
                    <dd className="mt-1 break-all font-mono text-xs text-zinc-300">{result.from}</dd>
                  </div>
                ) : null}
                {result.to ? (
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-500">To</dt>
                    <dd className="mt-1 break-all font-mono text-xs text-zinc-300">{result.to}</dd>
                  </div>
                ) : null}
              </dl>
            ) : null}
            {result.note ? <p className="mt-4 text-sm text-white">{result.note}</p> : null}
            {result.when ? <p className="mt-4 text-sm text-zinc-400">{result.when}</p> : null}
            <div className="mt-6 border-t border-white/10 pt-5">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-500">Blockchain transaction hash</p>
              <p className="mt-2 break-all font-mono text-sm text-white">{result.hash}</p>
              {explorer ? <p className="mt-2 break-all text-xs text-zinc-500">{explorer}</p> : null}
              <div className="receipt-seal mt-6 flex flex-wrap items-center gap-6">
                <Mark className="h-20 w-20 text-white" />
                {qr ? (
                  <div className="receipt-qr w-fit rounded-2xl border border-black/10 bg-white p-2 text-[#161811]" role="img" aria-label="QR code for this transaction on Stellar Expert">
                    <div dangerouslySetInnerHTML={{ __html: qr }} />
                    <p className="mt-1 text-center text-[10px] font-semibold uppercase tracking-[0.14em]">Scan to verify</p>
                  </div>
                ) : null}
              </div>
            </div>
          </>
        ) : (
          <>
            <p className="text-2xl font-semibold text-white">{result.reason === "invalid" ? "That is not a transaction hash" : "Not on Stellar testnet yet"}</p>
            <p className="mt-3 text-sm leading-6 text-zinc-300">
              {result.reason === "invalid"
                ? "Open the hash from Pay or from the pact after the wallet confirms."
                : "The wallet may already show the transfer. Horizon has not published this hash to Pactvest yet. Refresh in a moment."}
            </p>
            {result.reason === "missing" ? <p className="mt-4 break-all font-mono text-xs text-zinc-500">{result.hash}</p> : null}
          </>
        )}
      </MaterialCard>
      </article>

      {result.found && result.success && result.amount !== null ? <ReceiptActions hash={result.hash} /> : null}

      <div className="no-print mt-6 flex flex-wrap gap-3">
        <Link href="/pay" className={backClassName}>
          Back
        </Link>
        {explorer ? (
          <a className="inline-flex items-center justify-center rounded-xl px-4 py-3 text-sm font-semibold text-[#c6f000] underline-offset-4 hover:underline max-sm:w-full" href={explorer} target="_blank" rel="noreferrer">
            Read it on Stellar Expert
          </a>
        ) : null}
      </div>
    </main>
  );
}

function isExplorerHash(value: string): boolean {
  return /^[0-9a-fA-F]{64}$/.test(value);
}

async function receiptQr(value: string): Promise<string> {
  const svg = await qrToString(value, {
    type: "svg",
    margin: 1,
    width: 148,
    errorCorrectionLevel: "M",
    color: { dark: "#161811", light: "#ffffff" },
  });
  return svg.replace("<svg ", '<svg class="h-24 w-24" aria-hidden="true" ');
}
