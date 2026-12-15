"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { BrandLoader, WaitingLabel, WalletConfirmNotice } from "@/components/mark";
import { MaterialCard } from "@/components/material-card";
import { WalletButton } from "@/components/wallet-button";
import { Button, TextArea } from "@/components/ui";
import { MILESTONE_STATUS } from "@/lib/abi";
import { postJson } from "@/lib/client-api";
import { errorText } from "@/lib/errors";
import { sameAddress, partyLine, shortAddress } from "@/lib/format";
import { signedBody } from "@/lib/sign";
import { formatUsdc } from "@/lib/usdc";
import { formatXlm } from "@/lib/xlm";
import { disputeRemaining } from "@/lib/dispute";
import { duty, partyOpen } from "@/lib/duty";
import { useSignMessage, useWallet } from "@/lib/wallet";

type Review = {
  available: boolean;
  summary?: string;
  question?: string;
  verdict?: "pass" | "gaps" | "fail" | null;
  checklist?: { item: string; met: boolean; note: string }[];
};

type StoredMilestone = {
  index: number;
  title: string;
  description: string;
  criteria: string;
  amount: string;
  status: number;
  evidenceText: string | null;
  evidenceHash: string | null;
  aiReview: string | null;
  disputedAt: string | null;
  clientResolution: string;
  freelancerResolution: string;
  settleTxHash?: string;
};

type StoredPact = {
  id: number;
  title: string;
  summary: string;
  client: string;
  freelancer: string;
  clientName: string;
  clientEmail: string;
  freelancerName: string;
  freelancerEmail: string;
  milestones: StoredMilestone[];
  asset?: string;
  escrowPactId?: string;
  fundTxHash?: string;
};

const verdictTone: Record<string, string> = {
  pass: "text-[#c6f000]",
  gaps: "text-amber-200",
  fail: "text-red-300",
};

export default function PactPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const numeric = /^\d+$/.test(id);
  const { address, ready } = useWallet();
  const [hidden, setHidden] = useState(false);
  const { signMessageAsync } = useSignMessage();
  const { signTransaction } = useWallet();
  const [record, setRecord] = useState<StoredPact | null>(null);
  const [loading, setLoading] = useState(true);
  const [evidence, setEvidence] = useState<Record<number, string>>({});
  const [notice, setNotice] = useState("");
  const [receiptHash, setReceiptHash] = useState("");
  const [busy, setBusy] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [copied, setCopied] = useState(false);
  const [pending, setPending] = useState<{ action: "submit" | "refund" | "dispute" | "release"; index: number } | null>(null);
  const [declined, setDeclined] = useState<Record<number, boolean>>({});

  useEffect(() => {
    if (!numeric || !ready) return;
    if (!address) {
      setRecord(null);
      setHidden(false);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setRecord(null);
    setLoading(true);
    setHidden(false);
    fetch(`/api/pacts/${id}?wallet=${encodeURIComponent(address)}`)
      .then(async (response) => {
        if (cancelled) return null;
        if (response.status === 401 || response.status === 403) {
          setHidden(true);
          return null;
        }
        if (response.status === 404) return null;
        if (!response.ok) {
          const data = (await response.json().catch(() => ({}))) as { error?: string };
          throw new Error(data.error || "Could not load the agreement text");
        }
        return response.json() as Promise<{ pact: StoredPact }>;
      })
      .then((data) => {
        if (!cancelled) setRecord(data?.pact ?? null);
      })
      .catch((error: unknown) => {
        if (!cancelled) setNotice(errorText(error));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [id, numeric, refreshKey, address, ready]);

  function reload() {
    setRefreshKey((value) => value + 1);
  }

  async function saveEvidence(index: number) {
    if (!address) throw new Error("Connect the freelancer wallet");
    const text = evidence[index]?.trim();
    if (!text) throw new Error("Describe the work that was delivered");
    const payload = { pactId: Number(id), index, evidenceText: text };
    const signed = await signedBody(signMessageAsync, "save-evidence", address, payload);
    await postJson(`/api/pacts/${id}/evidence`, { index, evidenceText: text, ...signed });
  }

  async function submit(index: number) {
    if (!address) return;
    setBusy(true);
    setNotice("");
    try {
      await saveEvidence(index);
      reload();
      setPending(null);
      setNotice("Evidence is saved. The client can review it and pay this milestone.");
    } catch (error) {
      setNotice(errorText(error));
    } finally {
      setBusy(false);
    }
  }

  async function fundEscrow() {
    if (!address) return;
    setBusy(true);
    setNotice("");
    try {
      setNotice("Confirm locking funds in the Soroban escrow.");
      const prepared = await postJson<{ xdr: string }>(`/api/pacts/${id}/fund`, {});
      const signedXdr = await signTransaction(prepared.xdr);
      const result = await postJson<{ hash: string; escrowPactId: string }>(`/api/pacts/${id}/fund`, { signedXdr });
      setReceiptHash(result.hash);
      reload();
      setNotice(`Funds locked in Soroban escrow #${result.escrowPactId}.`);
    } catch (error) {
      setNotice(errorText(error));
    } finally {
      setBusy(false);
    }
  }

  async function act(action: "release" | "refund" | "dispute", index: number) {
    if (!address) return;
    setBusy(true);
    setNotice("");
    try {
      if (action === "release") {
        setNotice(
          record?.escrowPactId
            ? "Confirm the Soroban escrow release in your wallet."
            : `Confirm the ${record?.asset === "XLM" ? "XLM" : "USDC"} payment in your wallet.`,
        );
        const prepared = await postJson<{ xdr: string; mode?: string }>(`/api/pacts/${id}/release`, { index });
        const signedXdr = await signTransaction(prepared.xdr);
        const result = await postJson<{ hash: string; mailed?: boolean; mode?: string }>(`/api/pacts/${id}/release`, { index, signedXdr });
        setReceiptHash(result.hash);
        reload();
        setPending(null);
        setNotice(
          result.mode === "escrow"
            ? result.mailed
              ? "Released from escrow. You and the freelancer were emailed."
              : "Released from Soroban escrow on Stellar testnet."
            : result.mailed
              ? "Payment sent. You and the freelancer were emailed."
              : "Payment sent on Stellar testnet.",
        );
        return;
      }
      const payload = { pactId: Number(id), index };
      const signed = await signedBody(signMessageAsync, action, address, payload);
      if (action === "refund" && record?.escrowPactId) {
        setNotice("Confirm the Soroban escrow refund in your wallet.");
        const prepared = await postJson<{ xdr?: string; mode?: string; mailed?: boolean; hash?: string }>(`/api/pacts/${id}/settle`, {
          action,
          index,
          ...signed,
        });
        if (prepared.xdr) {
          const signedXdr = await signTransaction(prepared.xdr);
          const result = await postJson<{ hash: string; mailed?: boolean }>(`/api/pacts/${id}/settle`, {
            action,
            index,
            signedXdr,
            ...signed,
          });
          setReceiptHash(result.hash);
          reload();
          setPending(null);
          setNotice(result.mailed ? "Refunded from escrow. Both parties were emailed." : "Refunded from Soroban escrow.");
          return;
        }
      }
      const result = await postJson<{ mailed?: boolean }>(`/api/pacts/${id}/settle`, { action, index, ...signed });
      reload();
      setPending(null);
      setNotice(
        action === "refund"
          ? result.mailed
            ? "Milestone cancelled. You and the freelancer were emailed."
            : `Milestone cancelled. No ${record?.asset === "XLM" ? "XLM" : "USDC"} left your wallet.`
          : "Dispute is open. Agree within the hour, or this milestone returns to the client.",
      );
    } catch (error) {
      setNotice(errorText(error));
    } finally {
      setBusy(false);
    }
  }

  async function agree(index: number, resolution: "release" | "refund") {
    if (!address) return;
    setBusy(true);
    setNotice("");
    try {
      const payload = { pactId: Number(id), index, resolution };
      const signed = await signedBody(signMessageAsync, "agree", address, payload);
      const result = await postJson<{ agreed?: boolean; needsEscrowRefund?: boolean }>(`/api/pacts/${id}/settle`, {
        action: "agree",
        index,
        resolution,
        ...signed,
      });
      reload();
      if (result.needsEscrowRefund && isClient) {
        setNotice("Both parties agreed. Confirm the Soroban refund to return locked funds.");
        await act("refund", index);
        return;
      }
      setNotice(
        result.agreed
          ? resolution === "refund"
            ? result.needsEscrowRefund
              ? "Both sides matched on refund. Waiting for the client to sign the Soroban refund."
              : "Both sides matched. The milestone returns to the client."
            : "Both sides matched on pay. Waiting for the client to sign the Soroban release."
          : resolution === "release"
            ? "Your vote is saved. Waiting for the other party to accept payment."
            : "Your vote is saved. Waiting for the other party to accept the refund.",
      );
    } catch (error) {
      setNotice(errorText(error));
    } finally {
      setBusy(false);
    }
  }

  function openPending(action: "submit" | "refund" | "dispute" | "release", index: number) {
    if (action === "submit" && !evidence[index]?.trim()) {
      setPending(null);
      setNotice("Describe the work that was delivered.");
      return;
    }
    setNotice("");
    setPending({ action, index });
  }

  async function declineDelivery(index: number) {
    if (!address) return;
    setBusy(true);
    setNotice("");
    try {
      const payload = { pactId: Number(id), index };
      const signed = await signedBody(signMessageAsync, "decline-delivery", address, payload);
      const result = await postJson<{ mailed?: boolean }>(`/api/pacts/${id}/notice`, { kind: "declined", index, ...signed });
      setDeclined((current) => ({ ...current, [index]: true }));
      setNotice(result.mailed ? `${record?.asset === "XLM" ? "XLM" : "USDC"} stays in your wallet. The freelancer was emailed.` : `${record?.asset === "XLM" ? "XLM" : "USDC"} stays in your wallet. No email was sent.`);
    } catch (error) {
      setNotice(errorText(error));
    } finally {
      setBusy(false);
    }
  }

  async function review(index: number) {
    if (!address) return;
    setBusy(true);
    setNotice("");
    try {
      const payload = { pactId: Number(id), index };
      const signed = await signedBody(signMessageAsync, "review", address, payload);
      const result = await postJson<Review>("/api/ai/review", { ...payload, ...signed });
      reload();
      setNotice(result.summary || "Review updated.");
    } catch (error) {
      setNotice(errorText(error));
    } finally {
      setBusy(false);
    }
  }

  if (!numeric) {
    return <main className="mx-auto max-w-3xl px-5 py-16 text-sm text-zinc-300">This pact id is not valid.</main>;
  }

  if (!ready) {
    return (
      <main className="mx-auto max-w-3xl px-4 pt-8 pb-16 sm:px-5">
        <p className="text-sm text-zinc-400">Loading…</p>
      </main>
    );
  }

  if (!address || hidden) {
    return (
      <main className="mx-auto max-w-3xl px-4 pt-8 pb-16 sm:px-5">
        <Link
          href="/app"
          className="inline-flex w-full items-center justify-center rounded-xl border border-[#c6f000]/50 bg-[#c6f000] px-4 py-3 text-sm font-semibold text-black"
        >
          Back to agreements
        </Link>
        <h1 className="mt-6 text-3xl font-semibold text-white">Agreement</h1>
        <MaterialCard className="mt-6">
          <p className="text-lg font-semibold text-white">{address ? "This stays between the client and the freelancer" : "Connect a wallet"}</p>
          <p className="mt-2 text-sm leading-6 text-zinc-400">
            {address
              ? "This agreement is not for the connected wallet. Disputes, evidence, and milestones are visible only to those two parties."
              : "Disputes, evidence, and milestones appear only after the client or freelancer wallet connects."}
          </p>
          {!address ? (
            <div className="mt-6">
              <WalletButton className="w-full" label="Connect wallet" />
            </div>
          ) : null}
        </MaterialCard>
      </main>
    );
  }

  const ordered = [...(record?.milestones ?? [])].sort((left, right) => left.index - right.index);
  const chain = record
    ? {
        client: record.client,
        freelancer: record.freelancer,
        amounts: ordered.map((milestone) => BigInt(milestone.amount)),
        statuses: ordered.map((milestone) => milestone.status),
      }
    : undefined;
  const isClient = sameAddress(chain?.client, address);
  const isFreelancer = sameAddress(chain?.freelancer, address);
  if (record && !isClient && !isFreelancer) {
    return (
      <main className="mx-auto max-w-3xl px-4 pt-8 pb-16 sm:px-5">
        <Link
          href="/app"
          className="inline-flex w-full items-center justify-center rounded-xl border border-[#c6f000]/50 bg-[#c6f000] px-4 py-3 text-sm font-semibold text-black"
        >
          Back to agreements
        </Link>
        <h1 className="mt-6 text-3xl font-semibold text-white">Agreement</h1>
        <MaterialCard className="mt-6">
          <p className="text-lg font-semibold text-white">This stays between the client and the freelancer</p>
          <p className="mt-2 text-sm leading-6 text-zinc-400">This agreement is not for the connected wallet. Disputes, evidence, and milestones are visible only to those two parties.</p>
        </MaterialCard>
      </main>
    );
  }
  const asset = record?.asset === "XLM" ? "XLM" : "USDC";
  const money = (amount: bigint) => `${asset === "XLM" ? formatXlm(amount) : formatUsdc(amount)} ${asset}`;

  return (
    <main className="mx-auto max-w-3xl px-4 pt-8 pb-16 sm:px-5 md:pb-24">
      <Link
        href="/app"
        className="inline-flex w-full items-center justify-center rounded-xl border border-[#c6f000]/50 bg-[#c6f000] px-4 py-3 text-sm font-semibold text-black"
      >
        Back to agreements
      </Link>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#c6f000]">Pact #{id}</p>
        <button
          type="button"
          className="text-sm text-zinc-300 hover:text-white"
          onClick={() => {
            void navigator.clipboard.writeText(window.location.href).then(() => {
              setCopied(true);
              window.setTimeout(() => setCopied(false), 1600);
            });
          }}
        >
          {copied ? "Link copied" : "Copy link"}
        </button>
      </div>
      <h1 className="mt-2 break-words text-3xl font-semibold text-white sm:text-4xl">{record?.title || "Untitled pact"}</h1>
      <p className="mt-3 text-sm leading-6 text-zinc-400">{record?.summary || "Agreement text has not been saved for this pact."}</p>
      {chain && address ? (
        <p className="mt-4 text-sm leading-6 text-zinc-400">
          {isClient
            ? "You’re the client. Lock the milestone, then release or refund from escrow."
            : isFreelancer
              ? "You’re the freelancer. Submit evidence; the client signs the release."
              : "This wallet is not on this pact."}
        </p>
      ) : null}
      {record?.escrowPactId ? (
        <p className="mt-2 text-xs text-zinc-400">
          Soroban escrow #{record.escrowPactId}
          {record.fundTxHash ? (
            <>
              {" · "}
              <Link href={`/tx/${record.fundTxHash}`} className="text-[#c6f000] underline-offset-4 hover:underline">
                fund tx
              </Link>
            </>
          ) : null}
        </p>
      ) : null}
      {loading ? (
        <div className="mt-6 rounded-[22px] border border-[#c6f000]/35 bg-[#141816] p-5 sm:p-6">
          <BrandLoader title="Loading the agreement" detail="Reading this pact from Pactvest and Stellar." />
        </div>
      ) : null}
      {!loading && !record ? (
        <MaterialCard className="mt-6">
          <p className="text-sm text-zinc-300">This agreement is not saved on Pactvest.</p>
        </MaterialCard>
      ) : null}

      {chain ? (
        <>
          <MaterialCard highlight className="mt-6">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-400">Next</p>
            <p className="mt-2 text-sm leading-6 text-white">
              {(() => {
                const item = chain.statuses
                  .map((status, index) => ({ index, text: duty(Number(status), isClient, isFreelancer) }))
                  .find((entry) => entry.text);
                if (!item?.text) return "Nothing is waiting. Released and refunded milestones stay on the record.";
                return `Milestone ${item.index + 1}. ${item.text}`;
              })()}
            </p>
            {isClient && chain.statuses.some((status) => Number(status) === 0) ? (
              <Button className="mt-4" disabled={busy || !address} onClick={() => void fundEscrow()}>
                {busy ? <WaitingLabel /> : `Lock ${asset} in Soroban escrow`}
              </Button>
            ) : null}
          </MaterialCard>
          <MaterialCard className="mt-4">
            <div className="grid gap-4 text-sm sm:grid-cols-3">
              <p>
                <span className="text-zinc-500">Client</span>
                <br />
                {partyLine(record?.clientName, chain.client)}
                {partyOpen(chain.statuses, "client") ? <span className="ml-2 rounded-full bg-[#c6f000]/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#c6f000]">Open</span> : null}
                {record?.clientEmail ? <><br />{record.clientEmail}</> : null}
              </p>
              <p>
                <span className="text-zinc-500">Freelancer</span>
                <br />
                {partyLine(record?.freelancerName, chain.freelancer)}
                {partyOpen(chain.statuses, "freelancer") ? <span className="ml-2 rounded-full bg-[#c6f000]/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#c6f000]">Open</span> : null}
                {record?.freelancerEmail ? <><br />{record.freelancerEmail}</> : null}
              </p>
              <p>
                <span className="text-zinc-500">Progress</span>
                <br />
                {chain.statuses.filter((status) => Number(status) === 3).length} released · {chain.statuses.filter((status) => Number(status) === 2).length} awaiting release
              </p>
            </div>
          </MaterialCard>
        </>
      ) : null}

      <div className="mt-4 grid gap-4">
        {chain?.amounts.map((amount, index) => {
          const status = Number(chain.statuses[index]);
          const stored = record?.milestones.find((milestone) => milestone.index === index);
          const reviewData = parseReview(stored?.aiReview);
          const highlight = status === 2 || status === 3;
          const canRelease = isClient && status === 1 && pending?.index !== index;
          const settleHash = stored?.settleTxHash?.trim() || "";
          const isReceipt = status === 3 || status === 4;
          return (
            <MaterialCard
              key={index}
              highlight={highlight}
              tone={status === 1 || status === 2 || status === 5 ? "ink" : undefined}
              onClick={canRelease ? () => openPending("release", index) : undefined}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs uppercase tracking-[0.16em] text-zinc-500">
                    {isReceipt ? (status === 3 ? "Receipt · Released" : "Receipt · Refunded") : `Milestone ${index + 1}`}
                  </p>
                  <p className="mt-1 text-xl font-semibold">{stored?.title || `Milestone ${index + 1}`}</p>
                </div>
                <div className="text-right">
                  <p className="text-sm text-[#c6f000]">{money(amount)}</p>
                  <p className={`mt-1 text-xs uppercase tracking-wide ${status === 3 ? "text-[#c6f000]" : "text-zinc-400"}`}>
                    {status === 3 ? "Confirmed" : MILESTONE_STATUS[status] ?? "Unknown"}
                  </p>
                </div>
              </div>
              {isReceipt ? (
                <div className="mt-4 rounded-2xl border border-[#c6f000]/35 bg-black/35 p-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#c6f000]">
                    {status === 3 ? "Payment receipt" : "Refund receipt"}
                  </p>
                  <p className="mt-2 text-sm leading-6 text-zinc-200">
                    {status === 3
                      ? `Released to ${partyLine(record?.freelancerName, chain.freelancer)} on Stellar testnet.`
                      : `Returned to ${partyLine(record?.clientName, chain.client)} on Stellar testnet.`}
                  </p>
                  {settleHash ? (
                    <div className="mt-4 border-t border-white/10 pt-4">
                      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-500">Transaction hash</p>
                      <p className="mt-2 break-all font-mono text-xs text-white">{settleHash}</p>
                      <p className="mt-1 font-mono text-[11px] text-zinc-500">{shortAddress(settleHash)}</p>
                      <div className="mt-3 flex flex-wrap gap-3 text-sm">
                        <Link
                          href={`/tx/${settleHash}`}
                          className="text-[#c6f000] underline-offset-4 hover:underline"
                          onClick={(event) => event.stopPropagation()}
                        >
                          Confirm on Pactvest
                        </Link>
                        <a
                          href={`https://stellar.expert/explorer/testnet/tx/${settleHash}`}
                          target="_blank"
                          rel="noreferrer"
                          className="text-zinc-300 underline-offset-4 hover:underline"
                          onClick={(event) => event.stopPropagation()}
                        >
                          Stellar Expert
                        </a>
                      </div>
                    </div>
                  ) : (
                    <p className="mt-3 text-sm text-zinc-400">Hash will appear after backfill from activity, or on the next release.</p>
                  )}
                </div>
              ) : null}
              {!isReceipt && stored?.description ? <p className="mt-4 text-sm leading-6 text-zinc-300">{stored.description}</p> : null}
              {!isReceipt && stored?.criteria ? (
                <p className="mt-3 text-sm leading-6 text-zinc-400">
                  <span className="text-zinc-200">Acceptance criteria. </span>
                  {stored.criteria}
                </p>
              ) : null}
              {isReceipt && stored?.description ? <p className="mt-3 text-sm leading-6 text-zinc-500">{stored.description}</p> : null}
              {isReceipt && stored?.evidenceText ? (
                <div className="mt-3 rounded-2xl border border-white/10 bg-black/30 p-4">
                  <p className="text-xs uppercase tracking-[0.16em] text-zinc-500">Evidence</p>
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-zinc-300">{stored.evidenceText}</p>
                </div>
              ) : null}
              {status === 5 && stored?.disputedAt ? (
                <div className="mt-4 rounded-2xl border border-orange-300/40 bg-black/40 p-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-orange-200">Dispute</p>
                  <p className="mt-2 text-sm font-semibold text-white">
                    {isClient ? "You are voting as the client." : isFreelancer ? "You are voting as the freelancer." : "Only the client and freelancer can vote."}
                  </p>
                  <DisputeClock openedAt={stored.disputedAt} onElapsed={reload} />
                  <DisputeWaitNotice
                    isClient={isClient}
                    isFreelancer={isFreelancer}
                    clientResolution={stored.clientResolution}
                    freelancerResolution={stored.freelancerResolution}
                  />
                  <p className="mt-2 text-sm leading-6 text-zinc-300">
                    Both sides must pick the same outcome within the hour. Matching &quot;pay&quot; lets the client release from Soroban. Matching
                    &quot;return&quot; lets the client refund escrow.
                  </p>
                  <div className="mt-3 grid gap-2 rounded-xl border border-white/10 bg-black/30 p-3 text-sm">
                    <p className={isClient ? "text-[#c6f000]" : "text-zinc-400"}>
                      <span className="font-semibold text-white">Client</span>
                      {isClient ? " (you)" : ""} · {resolutionLabel(stored.clientResolution)}
                    </p>
                    <p className={isFreelancer ? "text-[#c6f000]" : "text-zinc-400"}>
                      <span className="font-semibold text-white">Freelancer</span>
                      {isFreelancer ? " (you)" : ""} · {resolutionLabel(stored.freelancerResolution)}
                    </p>
                  </div>
                  {isClient && address ? (
                    <div className="mt-4 grid gap-2">
                      <Button
                        disabled={busy}
                        onClick={(event) => {
                          event.stopPropagation();
                          void agree(index, "release");
                        }}
                      >
                        {busy ? <WaitingLabel /> : stored.clientResolution ? "Change client vote: release payment" : "Client vote: release payment"}
                      </Button>
                      <Button
                        variant="ghost"
                        disabled={busy}
                        onClick={(event) => {
                          event.stopPropagation();
                          void agree(index, "refund");
                        }}
                      >
                        {stored.clientResolution ? "Change client vote: refund escrow to me" : "Client vote: refund escrow to me"}
                      </Button>
                    </div>
                  ) : null}
                  {isFreelancer && address ? (
                    <div className="mt-4 grid gap-2">
                      <Button
                        disabled={busy}
                        onClick={(event) => {
                          event.stopPropagation();
                          void agree(index, "release");
                        }}
                      >
                        {busy ? (
                          <WaitingLabel />
                        ) : stored.freelancerResolution === "release" ? (
                          "You accepted payment"
                        ) : stored.clientResolution === "release" && !stored.freelancerResolution ? (
                          "Accept payment"
                        ) : stored.freelancerResolution ? (
                          "Change vote: I should be paid"
                        ) : (
                          "I should be paid"
                        )}
                      </Button>
                      <Button
                        variant="ghost"
                        disabled={busy}
                        onClick={(event) => {
                          event.stopPropagation();
                          void agree(index, "refund");
                        }}
                      >
                        {stored.freelancerResolution === "refund"
                          ? "You accepted a refund"
                          : stored.clientResolution === "refund" && !stored.freelancerResolution
                            ? "Accept refund to the client"
                            : stored.freelancerResolution
                              ? "Change vote: return funds to the client"
                              : "Return funds to the client"}
                      </Button>
                    </div>
                  ) : null}
                </div>
              ) : null}
              {isFreelancer && status === 2 ? (
                <div className="mt-4 rounded-2xl border border-[#c6f000]/40 bg-[#c6f000]/10 p-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#c6f000]">Waiting</p>
                  <p className="mt-2 text-sm leading-6 text-white">
                    Evidence is submitted. Waiting for the client to accept and release payment from Soroban escrow.
                  </p>
                </div>
              ) : null}
              {isClient && status === 1 ? (
                <div className="mt-4 rounded-2xl border border-white/15 bg-black/30 p-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-400">Waiting</p>
                  <p className="mt-2 text-sm leading-6 text-zinc-300">
                    Waiting for the freelancer to submit evidence. You can still release early if you already accept the work.
                  </p>
                </div>
              ) : null}
              {!isReceipt && stored?.evidenceText ? (
                <div className="mt-4 rounded-2xl border border-white/10 bg-black/30 p-4">
                  <p className="text-xs uppercase tracking-[0.16em] text-zinc-500">Evidence</p>
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-zinc-200">{stored.evidenceText}</p>
                </div>
              ) : null}
              {reviewData ? (
                <div className="mt-4 rounded-2xl border border-white/10 bg-black/30 p-4">
                  <p className="text-xs uppercase tracking-[0.16em] text-zinc-500">AI review</p>
                  <p className={`mt-2 text-sm font-semibold ${reviewData.verdict ? verdictTone[reviewData.verdict] : "text-zinc-300"}`}>
                    {reviewData.verdict ? reviewData.verdict : "Unavailable"}
                  </p>
                  <p className="mt-2 text-sm leading-6 text-zinc-300">{reviewData.summary}</p>
                  <ul className="mt-3 grid gap-2">
                    {reviewData.checklist?.map((item) => (
                      <li key={item.item} className="text-sm text-zinc-400">
                        <span className={item.met ? "text-[#c6f000]" : "text-orange-200"}>{item.met ? "Met" : "Gap"}</span>
                        {" · "}
                        {item.item}
                        {item.note ? ` — ${item.note}` : ""}
                      </li>
                    ))}
                  </ul>
                  <p className="mt-3 text-xs text-zinc-500">The model cannot move funds. Your answer below is what releases them.</p>
                </div>
              ) : null}

              {isFreelancer && status === 1 && pending?.index !== index ? (
                <div className="mt-4 grid gap-3">
                  <TextArea
                    label="Evidence"
                    value={evidence[index] ?? ""}
                    placeholder="Links, files, and what was delivered."
                    onChange={(event) => setEvidence((current) => ({ ...current, [index]: event.target.value }))}
                  />
                  <Button
                    disabled={busy}
                    onClick={(event) => {
                      event.stopPropagation();
                      openPending("submit", index);
                    }}
                  >
                    Review submission
                  </Button>
                </div>
              ) : null}

              {stored?.evidenceText && isFreelancer && pending?.index !== index ? (
                <Button
                  className="mt-4"
                  variant="ghost"
                  disabled={busy}
                  onClick={(event) => {
                    event.stopPropagation();
                    void review(index);
                  }}
                >
                  Run AI review
                </Button>
              ) : null}

              {isClient && status === 2 && pending?.index !== index ? (
                <div className="mt-4 rounded-2xl border border-[#c6f000]/50 bg-black/40 p-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#c6f000]">Pactvest</p>
                  <p className="mt-2 text-lg font-semibold text-white">{reviewData?.question || "Was this delivered?"}</p>
                  <p className="mt-2 text-sm leading-6 text-zinc-400">
                    Agree and escrow releases {money(amount)} to {partyLine(record?.freelancerName, chain.freelancer)}. Decline and the {asset} stays locked until you release, refund, or dispute.
                  </p>
                  {declined[index] ? <p className="mt-2 text-sm text-orange-200">You declined. Funds stay in escrow until you release, refund, or dispute.</p> : null}
                  <div className="mt-4 grid gap-2">
                    <Button
                      variant="ghost"
                      disabled={busy || !address}
                      onClick={(event) => {
                        event.stopPropagation();
                        void review(index);
                      }}
                    >
                      {busy ? <WaitingLabel>Asking…</WaitingLabel> : reviewData ? "Ask again" : "Ask Pactvest"}
                    </Button>
                    <Button
                      disabled={busy || !address}
                      onClick={(event) => {
                        event.stopPropagation();
                        setDeclined((current) => ({ ...current, [index]: false }));
                        void act("release", index);
                      }}
                    >
                      {busy ? <WaitingLabel /> : `Yes, pay ${money(amount)}`}
                    </Button>
                    <Button
                      variant="ghost"
                      disabled={busy}
                      onClick={(event) => {
                        event.stopPropagation();
                        void declineDelivery(index);
                      }}
                    >
                      No, it was not delivered
                    </Button>
                  </div>
                </div>
              ) : null}
              {canRelease ? (
                <Button
                  className="mt-4"
                  disabled={busy || !address}
                  onClick={(event) => {
                    event.stopPropagation();
                    openPending("release", index);
                  }}
                >
                  {busy ? <WaitingLabel /> : `Release ${money(amount)}`}
                </Button>
              ) : null}
              {isClient && status === 1 && pending?.index !== index ? (
                <Button
                  className="mt-3"
                  variant="ghost"
                  disabled={busy}
                  onClick={(event) => {
                    event.stopPropagation();
                    openPending("refund", index);
                  }}
                >
                  Review cancellation
                </Button>
              ) : null}
              {(isClient || isFreelancer) && (status === 1 || status === 2) && pending?.index !== index ? (
                <Button
                  className="mt-3"
                  variant="danger"
                  disabled={busy}
                  onClick={(event) => {
                    event.stopPropagation();
                    openPending("dispute", index);
                  }}
                >
                  Review dispute
                </Button>
              ) : null}
              {pending?.index === index ? (
                <ActionReview
                  action={pending.action}
                  amount={money(amount)}
                  evidenceText={pending.action === "submit" ? evidence[index]?.trim() : stored?.evidenceText}
                  busy={busy}
                  onConfirm={() => {
                    if (pending.action === "submit") void submit(index);
                    else if (pending.action === "release") void act("release", index);
                    else void act(pending.action, index);
                  }}
                  onBack={() => setPending(null)}
                />
              ) : null}
            </MaterialCard>
          );
        })}
      </div>
      {notice && busy ? <WalletConfirmNotice message={notice} /> : notice ? <p className="mt-4 text-sm leading-6 text-zinc-200">{notice}</p> : null}
      {receiptHash ? (
        <Link href={`/tx/${receiptHash}`} className="mt-3 inline-block text-sm text-[#c6f000] underline-offset-4 hover:underline">
          Confirm this transaction
        </Link>
      ) : null}
    </main>
  );
}

function resolutionLabel(value: string): string {
  if (value === "release") return "Voted to release payment";
  if (value === "refund") return "Voted to refund the client";
  return "Has not voted yet";
}

function DisputeWaitNotice({
  isClient,
  isFreelancer,
  clientResolution,
  freelancerResolution,
}: {
  isClient: boolean;
  isFreelancer: boolean;
  clientResolution: string;
  freelancerResolution: string;
}) {
  const mine = isClient ? clientResolution : isFreelancer ? freelancerResolution : "";
  const theirs = isClient ? freelancerResolution : isFreelancer ? clientResolution : "";
  const other = isClient ? "freelancer" : "client";

  if (!isClient && !isFreelancer) return null;

  if (mine && theirs && mine === theirs) {
    return (
      <div className="mt-3 rounded-xl border border-[#c6f000]/50 bg-[#c6f000]/10 px-3 py-3">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#c6f000]">Matched</p>
        <p className="mt-1 text-sm leading-6 text-white">
          {mine === "release"
            ? "Both sides agreed to pay. Waiting for the client to sign the Soroban release."
            : "Both sides agreed to refund. Waiting for the client to sign the Soroban refund."}
        </p>
      </div>
    );
  }

  if (mine && theirs && mine !== theirs) {
    return (
      <div className="mt-3 rounded-xl border border-orange-300/50 bg-orange-300/10 px-3 py-3">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-orange-200">Votes differ</p>
        <p className="mt-1 text-sm leading-6 text-white">
          Waiting for one side to change their vote so both accept the same outcome.
        </p>
      </div>
    );
  }

  if (mine && !theirs) {
    const waitingForPay = isClient && mine === "release";
    const waitingForRefund = isClient && mine === "refund";
    return (
      <div className="mt-3 rounded-xl border border-[#c6f000]/50 bg-[#c6f000]/10 px-3 py-3">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#c6f000]">Waiting</p>
        <p className="mt-1 text-sm leading-6 text-white">
          {waitingForPay
            ? "Your release vote is saved. Waiting for the freelancer to accept payment."
            : waitingForRefund
              ? "Your refund vote is saved. Waiting for the freelancer to accept the refund."
              : `Your vote is saved. Waiting for the ${other} to accept the same outcome.`}
        </p>
      </div>
    );
  }

  if (!mine && theirs) {
    const acceptPay = isFreelancer && theirs === "release";
    const acceptRefund = isFreelancer && theirs === "refund";
    return (
      <div className="mt-3 rounded-xl border border-orange-300/50 bg-orange-300/10 px-3 py-3">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-orange-200">
          {acceptPay ? "Accept payment" : acceptRefund ? "Accept refund" : "Your turn"}
        </p>
        <p className="mt-1 text-sm leading-6 text-white">
          {acceptPay
            ? "The client voted to release payment. Accept payment to match, or choose a refund and wait for them to match."
            : acceptRefund
              ? "The client voted to refund escrow. Accept the refund to match, or choose payment and wait for them to match."
              : `The ${other} already voted. Accept the same outcome, or choose differently and wait for them to match.`}
        </p>
      </div>
    );
  }

  return (
    <div className="mt-3 rounded-xl border border-orange-300/40 bg-black/30 px-3 py-3">
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-orange-200">Waiting</p>
      <p className="mt-1 text-sm leading-6 text-zinc-300">Neither side has voted yet. Cast your vote, then wait for the other party.</p>
    </div>
  );
}

function DisputeClock({ openedAt, onElapsed }: { openedAt: string; onElapsed: () => void }) {
  const notify = useRef(onElapsed);
  notify.current = onElapsed;
  const [left, setLeft] = useState(() => disputeRemaining(openedAt));

  useEffect(() => {
    const timer = window.setInterval(() => {
      const next = disputeRemaining(openedAt);
      setLeft(next);
      if (next === 0) {
        window.clearInterval(timer);
        notify.current();
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [openedAt]);

  const minutes = Math.floor(left / 60000);
  const seconds = Math.floor((left % 60000) / 1000);
  return (
    <p className="mt-2 font-display text-4xl text-white">
      {String(minutes).padStart(2, "0")}:{String(seconds).padStart(2, "0")}
    </p>
  );
}

function ActionReview({
  action,
  amount,
  evidenceText,
  busy,
  onConfirm,
  onBack,
}: {
  action: "submit" | "refund" | "dispute" | "release";
  amount: string;
  evidenceText?: string | null;
  busy: boolean;
  onConfirm: () => void;
  onBack: () => void;
}) {
  const copy = {
    submit: {
      label: "Ready to submit",
      body: "This evidence is saved on the agreement. v0.1 does not replace it after you confirm.",
      confirm: "Confirm and submit",
    },
    refund: {
      label: "Ready to refund",
      body: `This cancels the milestone. If funds are locked in Soroban escrow, ${amount} returns to the client wallet on-chain.`,
      confirm: "Confirm cancellation",
    },
    dispute: {
      label: "Ready to dispute",
      body: "Both parties have one hour to agree. If you do not agree, the milestone returns to the client. Locked escrow stays on-chain until refund or release.",
      confirm: "Confirm and dispute",
    },
    release: {
      label: "Ready to release",
      body: `This pays ${amount} to the freelancer from Soroban escrow when locked, or from your wallet if this pact is on the classic payment path.`,
      confirm: `Release ${amount}`,
    },
  }[action];

  return (
    <div className={`mt-4 rounded-2xl border bg-black/40 p-4 ${action === "dispute" ? "border-orange-300/40" : "border-[#c6f000]/50"}`}>
      <p className={`text-xs font-semibold uppercase tracking-[0.16em] ${action === "dispute" ? "text-orange-200" : "text-[#c6f000]"}`}>{copy.label}</p>
      <p className="mt-2 text-sm leading-6 text-zinc-300">{copy.body}</p>
      {action === "submit" && evidenceText ? (
        <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-zinc-200">{evidenceText}</p>
      ) : null}
      <div className="mt-4 grid gap-2">
        <Button variant={action === "dispute" ? "danger" : "primary"} disabled={busy} onClick={onConfirm}>
          {busy ? <WaitingLabel /> : copy.confirm}
        </Button>
        <button type="button" className="text-sm text-zinc-400 hover:text-white" onClick={onBack}>
          Back
        </button>
      </div>
    </div>
  );
}

function parseReview(value?: string | null): Review | null {
  if (!value) return null;
  try {
    return JSON.parse(value) as Review;
  } catch {
    return null;
  }
}
