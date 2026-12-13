"use client";

import { useEffect, useState } from "react";
import { isPublicKey, publicKey } from "@/lib/account";
import { useAccount } from "@/lib/wallet";
import { CardClose, CardOpen } from "@/components/card-close";
import { MaterialCard } from "@/components/material-card";
import { WaitingLabel } from "@/components/mark";
import { Button, Field } from "@/components/ui";
import { errorText } from "@/lib/errors";
import { shortAddress } from "@/lib/format";
import type { ReputationCard } from "@/lib/reputation";
import { formatUsdc } from "@/lib/usdc";

export default function ReputationPage() {
  const { address } = useAccount();
  const [wallet, setWallet] = useState("");
  const [card, setCard] = useState<ReputationCard | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [formOpen, setFormOpen] = useState(true);

  useEffect(() => {
    const query = new URLSearchParams(window.location.search).get("wallet") ?? "";
    if (isPublicKey(query)) {
      setWallet(query);
      void load(query);
    }
  }, []);

  async function load(value: string) {
    if (!isPublicKey(value)) {
      setNotice("Enter a wallet address.");
      setCard(null);
      return;
    }
    setBusy(true);
    setNotice("");
    try {
      const response = await fetch(`/api/reputation?wallet=${publicKey(value)}`);
      const data = (await response.json()) as { card?: ReputationCard | null; error?: string };
      if (!response.ok) throw new Error(data.error || "Could not read reputation");
      setCard(data.card ?? null);
      const next = `${window.location.pathname}?wallet=${publicKey(value)}`;
      window.history.replaceState(null, "", next);
    } catch (error) {
      setCard(null);
      setNotice(errorText(error));
    } finally {
      setBusy(false);
    }
  }

  async function copyLink() {
    if (!card) return;
    const url = `${window.location.origin}/reputation?wallet=${card.wallet}`;
    await navigator.clipboard.writeText(url);
    setNotice("Link copied. Anyone with it can read this record.");
  }

  return (
    <main className="mx-auto max-w-3xl px-4 pt-8 pb-16 sm:px-5">
      <h1 className="font-display text-[clamp(2.5rem,10vw,4.5rem)] uppercase leading-none text-white">Reputation</h1>
      <p className="mt-4 max-w-xl text-sm leading-6 text-zinc-400">
        A public record for any Stellar account. Pact counts come from agreements saved here. The transaction list is read from Stellar testnet. This page does not show email addresses.
      </p>

      {formOpen ? (
      <MaterialCard highlight className="mt-8">
        <div className="mb-4 flex justify-end">
          <CardClose onClose={() => setFormOpen(false)} />
        </div>
        <div className="grid gap-4">
          <Field label="Wallet" value={wallet} placeholder="G…" onChange={(event) => setWallet(event.target.value.trim())} />
          <div className="flex flex-col gap-3 sm:flex-row">
            <Button disabled={busy} onClick={() => void load(wallet)}>
              {busy ? <WaitingLabel>Reading Stellar testnet…</WaitingLabel> : "Read reputation"}
            </Button>
            {address ? (
              <Button
                variant="ghost"
                disabled={busy}
                onClick={() => {
                  setWallet(address);
                  void load(address);
                }}
              >
                Use connected wallet
              </Button>
            ) : null}
          </div>
        </div>
      </MaterialCard>
      ) : (
        <CardOpen label="Open reputation" onOpen={() => setFormOpen(true)} />
      )}

      {notice ? <p className="mt-4 text-sm leading-6 text-zinc-300">{notice}</p> : null}

      {card ? (
        <MaterialCard className="mt-4">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#c6f000]">Portable record</p>
          <p className="mt-2 text-lg font-semibold text-white">{card.name || shortAddress(card.wallet)}</p>
          <p className="mt-1 break-all text-sm text-zinc-400">{card.wallet}</p>
          {card.network ? (
            <div className="mt-5 grid gap-6 sm:grid-cols-2">
              <Stat label="XLM on Stellar testnet" value={card.network.xlm ?? "Not funded"} accent />
              <Stat label="USDC on Stellar testnet" value={card.network.usdc ?? "Not funded"} accent />
            </div>
          ) : null}
          {card.onChain ? (
            <div className="mt-5 grid gap-6 sm:grid-cols-2">
              <Stat label="Milestones released to this wallet" value={card.onChain.releasedCount} />
              <Stat label="USDC volume released to this wallet" value={formatUsdc(BigInt(card.onChain.releasedVolume))} accent />
              <Stat label="Pacts as client" value={card.onChain.asClient.toString()} />
              <Stat label="Pacts as freelancer" value={card.onChain.asFreelancer.toString()} />
              <Stat label="Funded milestones" value={card.onChain.funded.toString()} />
              <Stat label="Awaiting release" value={card.onChain.submitted.toString()} />
              <Stat label="Released milestones" value={card.onChain.released.toString()} />
              <Stat label="Refunded milestones" value={card.onChain.refunded.toString()} />
              <Stat label="Disputed milestones" value={card.onChain.disputed.toString()} />
            </div>
          ) : (
            <p className="mt-4 text-sm leading-6 text-zinc-400">
              Release counts appear after a milestone is released to this wallet. Saved agreements in this app are still listed below.
            </p>
          )}
          {card.onChain?.truncated ? (
            <p className="mt-4 text-sm text-zinc-400">Milestone counts cover the first 40 pacts. The release counter covers every release.</p>
          ) : null}
          <p className="mt-4 text-sm text-zinc-400">
            {`Saved in this app: ${card.saved.asClient} as client, ${card.saved.asFreelancer} as freelancer.`}
          </p>
          <NetworkHistory key={card.wallet} network={card.network} />
          <Button className="mt-5" variant="ghost" onClick={() => void copyLink()}>
            Copy portable link
          </Button>
        </MaterialCard>
      ) : null}
    </main>
  );
}

function NetworkHistory({ network }: { network: ReputationCard["network"] }) {
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState<"all" | "sent" | "received" | "USDC" | "XLM" | "failed">("all");

  if (!network?.found) {
    return <p className="mt-5 text-sm leading-6 text-zinc-400">Horizon has no account for this key, so there are no network transactions yet.</p>;
  }
  if (network.transactions.length === 0) {
    return <p className="mt-5 text-sm leading-6 text-zinc-400">Horizon did not return transactions for this account.</p>;
  }

  const needle = query.trim().toLowerCase();
  const visible = network.transactions.filter((tx) => {
    if (kind === "sent" && tx.direction !== "sent") return false;
    if (kind === "received" && tx.direction !== "received") return false;
    if (kind === "USDC" && tx.asset !== "USDC") return false;
    if (kind === "XLM" && tx.asset !== "XLM") return false;
    if (kind === "failed" && tx.successful) return false;
    if (!needle) return true;
    return [tx.label, tx.hash, tx.asset ?? "", tx.direction, tx.successful ? "confirmed" : "failed", tx.createdAt]
      .join(" ")
      .toLowerCase()
      .includes(needle);
  });

  return (
    <div className="mt-6 grid gap-3">
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-500">Network transactions</p>
      <Field label="Search transactions" value={query} placeholder="Amount, asset, address, or hash" onChange={(event) => setQuery(event.target.value)} />
      <div className="flex flex-wrap gap-2">
        {(
          [
            ["all", "All"],
            ["sent", "Sent"],
            ["received", "Received"],
            ["XLM", "XLM"],
            ["USDC", "USDC"],
            ["failed", "Failed"],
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
      {visible.length === 0 ? <p className="text-sm text-zinc-400">No transactions match that search.</p> : null}
      {visible.map((tx) => (
        <a
          key={tx.hash}
          href={tx.url}
          target="_blank"
          rel="noreferrer"
          className="rounded-xl border border-white/10 px-4 py-3 text-sm leading-6 text-[#c6f000]"
        >
          {tx.successful ? tx.label : `${tx.label} · failed`}
          <span className="mt-1 block font-mono text-xs text-zinc-300">{tx.hash}</span>
        </a>
      ))}
    </div>
  );
}

function Stat({ label, value, accent = false }: { label: string; value: string; accent?: boolean }) {
  return (
    <div>
      <p className={`break-all font-display text-3xl ${accent ? "text-[#c6f000]" : "text-white"}`}>{value}</p>
      <p className="mt-1 text-sm text-zinc-400">{label}</p>
    </div>
  );
}
