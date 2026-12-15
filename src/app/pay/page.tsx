"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { isPublicKey, publicKey } from "@/lib/account";
import { BrandLoader } from "@/components/brand-loader";
import { CardClose, CardOpen } from "@/components/card-close";
import { MaterialCard } from "@/components/material-card";
import { WalletButton } from "@/components/wallet-button";
import { WaitingLabel } from "@/components/mark";
import { Button, Field, TextArea } from "@/components/ui";
import { postJson } from "@/lib/client-api";
import { FAUCETS, friendbotUrl } from "@/lib/config";
import { errorText } from "@/lib/errors";
import { isEmail, sameAddress, shortAddress } from "@/lib/format";
import { formatUsdc, parseUsdc } from "@/lib/usdc";
import { formatXlm, parseXlm, xlmUnits, XLM_RESERVE } from "@/lib/xlm";
import { balanceText, useAccount, useHoldings, useWallet } from "@/lib/wallet";

type Payment = {
  id: number;
  sender: string;
  recipient: string;
  amount: string;
  asset?: "USDC" | "XLM";
  note: string;
  txHash: string;
};

export default function PayPage() {
  const router = useRouter();
  const { address, isConnected } = useAccount();
  const { signTransaction } = useWallet();
  const holdings = useHoldings(address);
  const balance = holdings?.usdc;
  const [recipient, setRecipient] = useState("");
  const [senderEmail, setSenderEmail] = useState("");
  const [recipientEmail, setRecipientEmail] = useState("");
  const [asset, setAsset] = useState<"USDC" | "XLM">("USDC");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [performing, setPerforming] = useState(false);
  const [notice, setNotice] = useState("");
  const [formOpen, setFormOpen] = useState(true);
  const [historyOpen, setHistoryOpen] = useState(true);
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState<"all" | "sent" | "received" | "USDC" | "XLM">("all");
  const [payments, setPayments] = useState<Payment[]>([]);
  const [previewProcessing, setPreviewProcessing] = useState(false);
  const showProcessing = previewProcessing || busy || performing;

  useEffect(() => {
    setPreviewProcessing(new URLSearchParams(window.location.search).get("preview") === "processing");
  }, []);

  useEffect(() => {
    if (!address) return;
    let cancelled = false;
    fetch(`/api/profile?wallet=${address}`)
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { profile?: { email?: string } | null } | null) => {
        if (!cancelled) setSenderEmail((current) => current || data?.profile?.email || "");
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [address]);

  useEffect(() => {
    if (!isPublicKey(recipient)) return;
    let cancelled = false;
    fetch(`/api/profile?wallet=${recipient}`)
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { profile?: { email?: string } | null } | null) => {
        if (!cancelled) setRecipientEmail((current) => current || data?.profile?.email || "");
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [recipient]);

  useEffect(() => {
    if (!address) return;
    let cancelled = false;
    fetch(`/api/pay?wallet=${address}`)
      .then((response) => (response.ok ? response.json() : { payments: [] }))
      .then((data: { payments?: Payment[] }) => {
        if (!cancelled) setPayments(data.payments ?? []);
      })
      .catch(() => {
        if (!cancelled) setPayments([]);
      });
    return () => {
      cancelled = true;
    };
  }, [address, notice]);

  async function send() {
    if (!address) return;
    setBusy(true);
    setNotice("");
    try {
      if (!isPublicKey(recipient)) throw new Error("Enter the recipient public key.");
      if (sameAddress(recipient, address)) throw new Error("Choose a different recipient.");
      if (!isEmail(senderEmail.trim().toLowerCase()) || !isEmail(recipientEmail.trim().toLowerCase())) {
        throw new Error("Enter a valid email, or leave it blank.");
      }
      if (asset === "XLM") {
        const value = parseXlm(amount);
        if (holdings?.xlm && xlmUnits(holdings.xlm) < value + XLM_RESERVE) {
          throw new Error("Leave at least 1 XLM in the wallet for the reserve and the fee.");
        }
      } else {
        const value = parseUsdc(amount);
        if (balance !== undefined && balance < value) {
          throw new Error("This wallet does not have enough testnet USDC. Use the faucet below.");
        }
      }
      setNotice(`Confirm the ${asset} payment in your wallet.`);
      const prepared = await postJson<{ xdr: string }>("/api/stellar/payment", {
        from: address,
        to: publicKey(recipient),
        amount: asset === "XLM" ? formatXlm(parseXlm(amount)) : formatUsdc(parseUsdc(amount)),
        asset,
      });
      const signedXdr = await signTransaction(prepared.xdr);
      setNotice("");
      setPerforming(true);
      const result = await postJson<{ hash: string }>("/api/pay", {
        signedXdr,
        note: note.trim(),
        senderEmail: senderEmail.trim().toLowerCase(),
        recipientEmail: recipientEmail.trim().toLowerCase(),
      });
      setRecipient("");
      setRecipientEmail("");
      setAmount("");
      setNote("");
      router.push(`/tx/${result.hash}`);
    } catch (error) {
      setPerforming(false);
      setNotice(errorText(error));
    } finally {
      setBusy(false);
    }
  }

  const needle = query.trim().toLowerCase();
  const filtered = payments.filter((payment) => {
    const outgoing = sameAddress(payment.sender, address);
    const assetName = payment.asset ?? "USDC";
    if (kind === "sent" && !outgoing) return false;
    if (kind === "received" && outgoing) return false;
    if ((kind === "USDC" || kind === "XLM") && assetName !== kind) return false;
    if (!needle) return true;
    const shown = payment.asset === "XLM" ? formatXlm(BigInt(payment.amount)) : formatUsdc(BigInt(payment.amount));
    return [shown, assetName, outgoing ? "sent" : "received", payment.note, payment.sender, payment.recipient, payment.txHash, shortAddress(payment.sender), shortAddress(payment.recipient)]
      .join(" ")
      .toLowerCase()
      .includes(needle);
  });

  return (
    <main className="mx-auto max-w-3xl px-4 pt-8 pb-16 sm:px-5">
      <h1 className="font-display text-[clamp(2.5rem,10vw,4.5rem)] uppercase leading-none text-white">Pay</h1>
      <p className="mt-4 max-w-xl text-sm leading-6 text-zinc-400">
        Send USDC or XLM.
      </p>

      {!isConnected || !address ? (
        <MaterialCard className="mt-8">
          <p className="text-lg font-semibold text-white">Connect the paying wallet</p>
          <p className="mt-2 text-sm leading-6 text-zinc-400">The wallet you connect sends the USDC or XLM.</p>
          <div className="mt-6">
            <WalletButton className="w-full" label="Connect wallet" />
          </div>
        </MaterialCard>
      ) : (
        formOpen ? (
        <MaterialCard highlight className="mt-8">
          <div className="flex items-start justify-between gap-3">
            <p className="text-sm text-zinc-400">
              {holdings ? `${shortAddress(address)} · ${balanceText(holdings)} · Stellar testnet` : <WaitingLabel>Reading XLM and USDC…</WaitingLabel>}
            </p>
            <CardClose onClose={() => setFormOpen(false)} />
          </div>
          <div className="mt-4 grid gap-4">
            <Field label="Recipient public key" value={recipient} placeholder="G…" onChange={(event) => setRecipient(event.target.value.trim())} />
            <Field label="Your email" value={senderEmail} type="email" placeholder="you@example.com" hint="The receipt is emailed after the transaction completes." onChange={(event) => setSenderEmail(event.target.value)} />
            <Field label="Recipient email" value={recipientEmail} type="email" placeholder="them@example.com" hint="They receive the same receipt once the payment is complete. Leave blank if you do not have it." onChange={(event) => setRecipientEmail(event.target.value)} />
            <div className="grid grid-cols-2 gap-2">
              {(["USDC", "XLM"] as const).map((choice) => (
                <button
                  key={choice}
                  type="button"
                  onClick={() => setAsset(choice)}
                  className={`rounded-xl border px-3 py-2 text-sm font-semibold ${asset === choice ? "border-[#c6f000] bg-[#c6f000] text-black" : "border-white/15 text-zinc-300"}`}
                >
                  {choice}
                </button>
              ))}
            </div>
            <Field label={`Amount in ${asset}`} value={amount} inputMode="decimal" placeholder="25" onChange={(event) => setAmount(event.target.value)} />
            <TextArea label="Note" value={note} placeholder="What this payment is for." onChange={(event) => setNote(event.target.value)} />
            <Button disabled={busy} onClick={send}>
              {busy ? "Processing…" : `Send ${asset}`}
            </Button>
          </div>
        </MaterialCard>
        ) : (
          <CardOpen label="Open payment" onOpen={() => setFormOpen(true)} />
        )
      )}

      {notice && !showProcessing ? <p className="mt-4 text-sm leading-6 text-zinc-300">{notice}</p> : null}

      {showProcessing ? (
        <BrandLoader
          label={performing || previewProcessing ? "Processing payment" : "Waiting for wallet"}
          detail={
            performing || previewProcessing
              ? "Submitting the payment on Stellar testnet…"
              : notice || "Confirm the payment in your wallet."
          }
        />
      ) : null}

      {payments.length > 0 ? (
        historyOpen ? (
          <section className="mt-8">
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-500">Transaction history</h2>
              <button type="button" className="text-sm text-zinc-400 hover:text-white" onClick={() => setHistoryOpen(false)}>
                Archive
              </button>
            </div>
            <Field
              label="Search history"
              value={query}
              placeholder="Amount, note, address, or transaction"
              onChange={(event) => setQuery(event.target.value)}
            />
            <div className="mt-3 flex flex-wrap gap-2">
              {(
                [
                  ["all", "All"],
                  ["sent", "Sent"],
                  ["received", "Received"],
                  ["USDC", "USDC"],
                  ["XLM", "XLM"],
                ] as const
              ).map(([choice, label]) => (
                <button
                  key={choice}
                  type="button"
                  className={`rounded-full border px-3 py-1.5 text-xs font-semibold uppercase tracking-wide ${kind === choice ? "border-[#c6f000] bg-[#c6f000] text-black" : "border-white/15 text-zinc-300"}`}
                  onClick={() => setKind(choice)}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="mt-3 grid gap-2">
              {filtered.length === 0 ? <p className="text-sm text-zinc-400">No payments match that search.</p> : null}
              {filtered.map((payment) => {
                const outgoing = sameAddress(payment.sender, address);
                const assetName = payment.asset ?? "USDC";
                const shown = `${payment.asset === "XLM" ? formatXlm(BigInt(payment.amount)) : formatUsdc(BigInt(payment.amount))} ${assetName}`;
                return (
                  <Link
                    key={payment.id}
                    href={`/tx/${payment.txHash}`}
                    className="block rounded-xl border border-white/10 bg-[#141816] px-3.5 py-2.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#c6f000]"
                  >
                    <div className="flex items-baseline justify-between gap-3">
                      <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-zinc-500">{outgoing ? "Sent" : "Received"}</p>
                      <p className="text-sm font-semibold text-[#c6f000]">{shown}</p>
                    </div>
                    <p className="mt-0.5 truncate text-xs text-zinc-400">
                      {outgoing ? `To ${shortAddress(payment.recipient)}` : `From ${shortAddress(payment.sender)}`}
                      {payment.note ? ` · ${payment.note}` : ""}
                    </p>
                    <p className="mt-0.5 font-mono text-[11px] text-zinc-500">{shortAddress(payment.txHash)}</p>
                  </Link>
                );
              })}
            </div>
          </section>
        ) : (
          <button
            type="button"
            className="mt-8 w-full rounded-2xl border border-[#c6f000]/50 px-4 py-4 text-sm font-semibold text-[#c6f000]"
            onClick={() => setHistoryOpen(true)}
          >
            Open transaction history
          </button>
        )
      ) : null}

      <div className="mt-8 flex flex-wrap gap-3 text-sm">
        <a className="text-[#c6f000] underline-offset-4 hover:underline" href={FAUCETS.usdc} target="_blank" rel="noreferrer">
          Circle USDC faucet
        </a>
        <a className="text-[#c6f000] underline-offset-4 hover:underline" href={address ? friendbotUrl(address) : FAUCETS.xlm} target="_blank" rel="noreferrer">
          Friendbot test XLM
        </a>
      </div>
    </main>
  );
}

