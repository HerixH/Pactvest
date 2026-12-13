"use client";

import Link from "next/link";
import { useState } from "react";
import { MaterialCard } from "@/components/material-card";
import { WaitingLabel } from "@/components/mark";
import { WalletButton } from "@/components/wallet-button";
import { Button } from "@/components/ui";
import type { AdminView } from "@/lib/admin";
import { postJson } from "@/lib/client-api";
import { errorText } from "@/lib/errors";
import { shortAddress } from "@/lib/format";
import { signedBody } from "@/lib/sign";
import { useAccount, useSignMessage } from "@/lib/wallet";

export default function AdminPage() {
  const { address, isConnected } = useAccount();
  const { signMessageAsync } = useSignMessage();
  const [view, setView] = useState<AdminView | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  async function open() {
    if (!address) return;
    setBusy(true);
    setNotice("");
    try {
      const signed = await signedBody(signMessageAsync, "admin", address, {});
      setView(await postJson<AdminView>("/api/admin", signed));
    } catch (error) {
      setNotice(errorText(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-5xl px-4 pt-8 pb-16 sm:px-5">
      <h1 className="font-display text-[clamp(2.5rem,10vw,4.5rem)] uppercase leading-none text-white">Admin</h1>
      <p className="mt-4 max-w-xl text-sm leading-6 text-zinc-400">
        A read of every pact and payment saved here. This page cannot move USDC or XLM.
      </p>

      {!isConnected || !address ? (
        <MaterialCard className="mt-8">
          <p className="text-lg font-semibold text-white">Connect the admin wallet</p>
          <p className="mt-2 text-sm leading-6 text-zinc-400">Only a wallet listed for admin can open this view.</p>
          <div className="mt-6">
            <WalletButton className="w-full" label="Connect wallet" />
          </div>
        </MaterialCard>
      ) : !view ? (
        <MaterialCard className="mt-8">
          <p className="text-lg font-semibold text-white">{shortAddress(address)}</p>
          <p className="mt-2 text-sm leading-6 text-zinc-400">Sign once to open the admin view. The signature does not send a payment.</p>
          <Button className="mt-6" disabled={busy} onClick={open}>
            {busy ? <WaitingLabel>Waiting for wallet…</WaitingLabel> : "Open admin"}
          </Button>
        </MaterialCard>
      ) : (
        <>
          <dl className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3">
            <Stat label="Pacts" value={String(view.pacts)} />
            <Stat label="Released" value={String(view.released)} />
            <Stat label="Disputed" value={String(view.disputed)} />
            <Stat label="Payments" value={String(view.payments)} />
            <Stat label="USDC released" value={view.usdc} />
            <Stat label="XLM released" value={view.xlm} />
          </dl>

          <section className="mt-8">
            <h2 className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-500">Ledger</h2>
            <div className="mt-3 grid gap-2">
              {view.activity.length === 0 ? <p className="text-sm text-zinc-400">No activity yet.</p> : null}
              {view.activity.map((entry) => (
                <div key={entry.id} className="flex flex-wrap items-baseline justify-between gap-2 border-b border-white/10 py-3">
                  <div>
                    <p className="text-sm font-semibold text-white">{entry.summary}</p>
                    <p className="mt-1 text-xs text-zinc-500">
                      {entry.kind}
                      {entry.pactId !== null ? ` · pact ${entry.pactId}` : ""} · {shortAddress(entry.wallet)}
                    </p>
                  </div>
                  <p className="text-xs text-zinc-400">{entry.createdAt}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="mt-8">
            <h2 className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-500">Operations</h2>
            <div className="mt-3 grid gap-3">
              {view.operations.length === 0 ? <p className="text-sm text-zinc-400">No milestones yet.</p> : null}
              {view.operations.map((item) => (
                <MaterialCard key={`${item.pactId}-${item.index}`} highlight={item.open}>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className={`text-xs font-semibold uppercase tracking-[0.16em] ${item.open ? "text-[#c6f000]" : "text-zinc-500"}`}>{item.operation}</p>
                      <p className="mt-2 text-lg font-semibold text-white">
                        {item.pactTitle} · {item.title}
                      </p>
                      <p className="mt-1 text-sm text-zinc-400">
                        {item.amount} {item.asset} · {item.status}
                        {item.disputeLeft ? ` · ${item.disputeLeft}` : ""} · {item.opened}
                      </p>
                    </div>
                    <Link className="shrink-0 text-sm text-[#c6f000]" href={`/app/pacts/${item.pactId}`}>
                      Open
                    </Link>
                  </div>
                  <dl className="mt-4 grid gap-3 sm:grid-cols-2">
                    <Detail label="Client" value={item.clientName} extra={item.clientEmail} />
                    <Detail label="Freelancer" value={item.freelancerName} extra={item.freelancerEmail} />
                  </dl>
                  {item.evidence ? <p className="mt-4 text-sm leading-6 text-zinc-300">{item.evidence}</p> : null}
                  {item.clientResolution || item.freelancerResolution ? (
                    <p className="mt-3 text-sm text-zinc-400">
                      Client chose {item.clientResolution || "nothing"}. Freelancer chose {item.freelancerResolution || "nothing"}.
                    </p>
                  ) : null}
                </MaterialCard>
              ))}
            </div>
          </section>

          <section className="mt-8">
            <h2 className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-500">Payments</h2>
            <div className="mt-3 grid gap-3">
              {view.transfers.length === 0 ? <p className="text-sm text-zinc-400">No payments yet.</p> : null}
              {view.transfers.map((payment) => (
                <MaterialCard key={payment.hash}>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-lg font-semibold text-white">
                        {payment.amount} {payment.asset}
                      </p>
                      <p className="mt-1 text-sm text-zinc-400">
                        {shortAddress(payment.sender)} to {shortAddress(payment.recipient)} · {payment.when}
                      </p>
                    </div>
                    <Link className="shrink-0 text-sm text-[#c6f000]" href={`/tx/${payment.hash}`}>
                      Receipt
                    </Link>
                  </div>
                  <p className="mt-3 text-sm text-zinc-300">{payment.receipt}</p>
                  {payment.senderEmail || payment.recipientEmail ? (
                    <p className="mt-1 text-sm text-zinc-400">
                      {payment.senderEmail || "No sender email"} · {payment.recipientEmail || "No recipient email"}
                    </p>
                  ) : null}
                  {payment.note ? <p className="mt-2 text-sm text-white">{payment.note}</p> : null}
                </MaterialCard>
              ))}
            </div>
          </section>
        </>
      )}

      {notice ? <p className="mt-4 text-sm leading-6 text-zinc-300">{notice}</p> : null}
    </main>
  );
}

function Detail({ label, value, extra }: { label: string; value: string; extra: string }) {
  return (
    <div>
      <dt className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-500">{label}</dt>
      <dd className="mt-1 text-sm text-white">{value.trim() || "No name"}</dd>
      {extra ? <dd className="text-sm text-zinc-400">{extra}</dd> : <dd className="text-sm text-zinc-500">No email</dd>}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-[#141816] px-4 py-3">
      <dt className="text-lg font-semibold text-white">{value}</dt>
      <dd className="mt-0.5 text-xs text-zinc-400">{label}</dd>
    </div>
  );
}
