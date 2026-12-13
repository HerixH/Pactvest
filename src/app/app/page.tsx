"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Mark, WaitingLabel } from "@/components/mark";
import { MaterialCard } from "@/components/material-card";
import { WalletButton } from "@/components/wallet-button";
import { Field, IconBadge } from "@/components/ui";
import { MILESTONE_STATUS } from "@/lib/abi";
import { ProfileCard } from "@/components/profile-card";
import { shortAddress, sameAddress, partyLine } from "@/lib/format";
import { formatUsdc } from "@/lib/usdc";
import { formatXlm } from "@/lib/xlm";
import { duty, partyOpen } from "@/lib/duty";
import { balanceText, useAccount, useHoldings } from "@/lib/wallet";

type StoredMilestone = { index: number; amount: string; status: number };
type StoredPact = {
  id: number;
  title: string;
  summary: string;
  client: string;
  freelancer: string;
  clientName: string;
  freelancerName: string;
  milestones: StoredMilestone[];
  asset?: string;
};

export default function AppHomePage() {
  const { address, isConnected } = useAccount();
  const holdings = useHoldings(address);
  const [records, setRecords] = useState<StoredPact[]>([]);
  const [loading, setLoading] = useState(false);
  const [query, setQuery] = useState("");
  const [view, setView] = useState<"all" | "client" | "freelancer" | "open">("all");

  useEffect(() => {
    if (!address) return;
    let cancelled = false;
    setLoading(true);
    fetch(`/api/pacts?wallet=${encodeURIComponent(address)}`)
      .then((response) => (response.ok ? response.json() : { pacts: [] }))
      .then((data: { pacts?: StoredPact[] }) => {
        if (!cancelled) setRecords(data.pacts ?? []);
      })
      .catch(() => {
        if (!cancelled) setRecords([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [address]);

  const needle = query.trim().toLowerCase();
  const visible = records.filter((record) => {
    if (!address) return false;
    const isClient = sameAddress(record.client, address);
    const statuses = record.milestones.map((milestone) => milestone.status);
    const open = partyOpen(statuses, isClient ? "freelancer" : "client");
    if (view === "client" && !isClient) return false;
    if (view === "freelancer" && isClient) return false;
    if (view === "open" && !open) return false;
    if (!needle) return true;
    return [record.title, record.summary, record.clientName, record.freelancerName, record.client, record.freelancer, String(record.id)]
      .join(" ")
      .toLowerCase()
      .includes(needle);
  });

  if (!isConnected || !address) {
    return (
      <main className="mx-auto max-w-5xl px-4 pt-8 pb-16 text-center sm:px-5 md:pt-16 md:pb-20">
        <h1 className="font-display text-[clamp(3rem,14vw,6rem)] uppercase leading-none text-white">Connect</h1>
        <p className="mx-auto mt-5 max-w-xl text-xl font-semibold text-white sm:text-2xl">Open a Stellar wallet to agree, deliver, and pay.</p>
        <p className="mx-auto mt-3 max-w-lg text-sm leading-6 text-zinc-400">
          Pactvest on Stellar testnet. The review is advisory. Only the client pays a milestone.
        </p>
        <div className="mt-10 grid gap-4 text-left md:grid-cols-2">
          <MaterialCard>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-500">Wallet</p>
            <p className="mt-1 text-lg font-semibold">Stellar wallet</p>
            <div className="py-8">
              <IconBadge>
                <svg viewBox="0 0 24 24" className="h-9 w-9" fill="none" stroke="currentColor" strokeWidth="1.6">
                  <rect x="3" y="6" width="18" height="12" rx="2" />
                  <path d="M3 10h18" />
                </svg>
              </IconBadge>
              <p className="mt-4 text-center text-sm text-zinc-400">Use the account that will act as client or freelancer. Freighter, Lobstr, and other Stellar wallets work.</p>
            </div>
            <WalletButton className="w-full" />
          </MaterialCard>
          <MaterialCard highlight>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-400">What moves</p>
            <p className="mt-1 text-lg font-semibold">Milestone USDC or XLM</p>
            <div className="py-8">
              <IconBadge>
                <Mark className="h-10 w-10" />
              </IconBadge>
              <p className="mt-4 text-center text-sm text-zinc-300">
                USDC or XLM stays in the client wallet until they release a milestone. A dispute gives both parties one hour to agree, or the milestone returns to the client.
              </p>
            </div>
          </MaterialCard>
        </div>
      </main>
    );
  }

  const released = records.flatMap((pact) =>
    pact.milestones.filter((milestone) => milestone.status === 3 && sameAddress(pact.freelancer, address)),
  );
  const releasedUsdc = records.reduce((sum, pact) => {
    if (pact.asset === "XLM") return sum;
    return pact.milestones.reduce((inner, milestone) => (milestone.status === 3 && sameAddress(pact.freelancer, address) ? inner + BigInt(milestone.amount) : inner), sum);
  }, 0n);
  const releasedXlm = records.reduce((sum, pact) => {
    if (pact.asset !== "XLM") return sum;
    return pact.milestones.reduce((inner, milestone) => (milestone.status === 3 && sameAddress(pact.freelancer, address) ? inner + BigInt(milestone.amount) : inner), sum);
  }, 0n);

  return (
    <main className="mx-auto max-w-6xl px-4 pt-8 pb-16 sm:px-5 md:pb-20">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="font-display text-[clamp(2.5rem,10vw,4.5rem)] uppercase leading-none text-white">Agreements</h1>
          <p className="mt-3 break-words text-sm text-zinc-400">
            {holdings ? `${shortAddress(address)} · ${balanceText(holdings)} · Stellar testnet` : <WaitingLabel>Reading XLM and USDC…</WaitingLabel>}
          </p>
        </div>
        <Link href="/app/new" className="rounded-xl bg-[#c6f000] px-4 py-3 text-center text-sm font-semibold text-black sm:shrink-0">
          New pact
        </Link>
      </div>
      <ProfileCard />

      <MaterialCard highlight className="mt-8">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-400">Release record</p>
        <div className="mt-4 grid gap-6 sm:grid-cols-2">
          <div>
            <p className="font-display text-3xl text-white sm:text-4xl">{released.length.toString()}</p>
            <p className="mt-1 text-sm text-zinc-400">Milestones paid to this account</p>
          </div>
          <div>
            <p className="break-all font-display text-3xl text-[#c6f000] sm:text-4xl">{formatUsdc(releasedUsdc)}</p>
            <p className="mt-1 text-sm text-zinc-400">USDC volume paid to this account</p>
            {releasedXlm > 0n ? <p className="mt-3 break-all font-display text-3xl text-[#c6f000] sm:text-4xl">{formatXlm(releasedXlm)} XLM</p> : null}
          </div>
        </div>
        <Link href={`/reputation?wallet=${address}`} className="mt-5 inline-flex text-sm font-semibold text-[#c6f000]">
          Open the portable record
        </Link>
      </MaterialCard>

      {records.length > 0 ? (
        <div className="mt-6 grid gap-3">
          <Field label="Search agreements" value={query} placeholder="Title, name, or address" onChange={(event) => setQuery(event.target.value)} />
          <div className="flex flex-wrap gap-2">
            {(
              [
                ["all", "All"],
                ["client", "Client"],
                ["freelancer", "Freelancer"],
                ["open", "Open"],
              ] as const
            ).map(([choice, label]) => (
              <button
                key={choice}
                type="button"
                className={`rounded-full border px-3 py-1.5 text-xs font-semibold uppercase tracking-wide ${view === choice ? "border-[#c6f000] bg-[#c6f000] text-black" : "border-white/15 text-zinc-300"}`}
                onClick={() => setView(choice)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      <div className="mt-6 grid gap-4">
        {loading ? <WaitingLabel>Loading agreements…</WaitingLabel> : null}
        {!loading && records.length === 0 ? (
          <MaterialCard>
            <p className="text-lg font-semibold">No pacts for this account yet</p>
            <p className="mt-2 text-sm text-zinc-400">Create one as the client, or wait for a client to name this public key as the freelancer.</p>
          </MaterialCard>
        ) : null}
        {!loading && records.length > 0 && visible.length === 0 ? <p className="text-sm text-zinc-400">No agreements match that search.</p> : null}
        {visible.map((record) => {
          const isClient = sameAddress(record.client, address);
          const role = isClient ? "Client" : "Freelancer";
          const counterparty = isClient ? partyLine(record.freelancerName, record.freelancer) : partyLine(record.clientName, record.client);
          const statuses = record.milestones.map((milestone) => milestone.status);
          const next = record.milestones
            .map((milestone) => {
              const text = duty(milestone.status, isClient, !isClient);
              return text ? `Milestone ${milestone.index + 1}: ${text}` : null;
            })
            .find((text) => text && !text.includes("Waiting"));
          const waiting = record.milestones
            .map((milestone) => {
              const text = duty(milestone.status, isClient, !isClient);
              return text ? `Milestone ${milestone.index + 1}: ${text}` : null;
            })
            .find(Boolean);
          const open = record.milestones.reduce((total, milestone) => {
            return milestone.status === 1 || milestone.status === 2 || milestone.status === 5 ? total + BigInt(milestone.amount) : total;
          }, 0n);
          return (
            <Link key={record.id} href={`/app/pacts/${record.id}`}>
              <MaterialCard className="transition hover:border-[#c6f000]/40">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs uppercase tracking-[0.16em] text-zinc-500">{role}</p>
                    <p className="mt-1 text-xl font-semibold">{record.title || `Pact #${record.id}`}</p>
                    <p className="mt-1 text-sm text-zinc-400">
                      {role === "Client" ? "Freelancer" : "Client"} {counterparty}
                      {partyOpen(statuses, role === "Client" ? "freelancer" : "client") ? (
                        <span className="ml-2 rounded-full bg-[#c6f000]/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#c6f000]">Open</span>
                      ) : null}
                    </p>
                  </div>
                  <p className="text-sm text-[#c6f000]">{record.asset === "XLM" ? `${formatXlm(open)} XLM` : `${formatUsdc(open)} USDC`} open</p>
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  {record.milestones.map((milestone) => (
                    <span key={milestone.index} className="rounded-full bg-white/5 px-2.5 py-1 text-xs text-zinc-300">
                      {milestone.index + 1}. {MILESTONE_STATUS[milestone.status] ?? "Unknown"}
                    </span>
                  ))}
                </div>
                {next || waiting ? <p className="mt-4 text-sm text-[#c6f000]">{next || waiting}</p> : null}
              </MaterialCard>
            </Link>
          );
        })}
      </div>
    </main>
  );
}
