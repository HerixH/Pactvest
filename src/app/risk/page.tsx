"use client";

import { useEffect, useState } from "react";
import { isPublicKey, isTxHash } from "@/lib/account";
import { useAccount, useSignMessage } from "@/lib/wallet";
import { CardClose, CardOpen } from "@/components/card-close";
import { MaterialCard } from "@/components/material-card";
import { WalletButton } from "@/components/wallet-button";
import { WaitingLabel } from "@/components/mark";
import { Button, Field } from "@/components/ui";
import { deleteJson, postJson } from "@/lib/client-api";
import { errorText } from "@/lib/errors";
import { shortAddress } from "@/lib/format";
import { signedBody } from "@/lib/sign";
import type { RiskReport } from "@/lib/risk";

type Check = {
  id: number;
  subject: string;
  report: RiskReport;
  createdAt: string;
};

const tone: Record<RiskReport["level"], string> = {
  low: "text-[#c6f000]",
  watch: "text-zinc-200",
  high: "text-orange-200",
};

export default function RiskPage() {
  const { address, isConnected } = useAccount();
  const { signMessageAsync } = useSignMessage();
  const [subject, setSubject] = useState("");
  const [busy, setBusy] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [step, setStep] = useState<"sign" | "read" | "idle">("idle");
  const [notice, setNotice] = useState("");
  const [formOpen, setFormOpen] = useState(true);
  const [current, setCurrent] = useState<{ report: RiskReport; readAt: string } | null>(null);
  const [reading, setReading] = useState(false);
  const [history, setHistory] = useState<Check[]>([]);

  useEffect(() => {
    if (!address) {
      setHistory([]);
      return;
    }
    let cancelled = false;
    fetch(`/api/risk?wallet=${encodeURIComponent(address)}`)
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { checks?: Check[] } | null) => {
        if (!cancelled) setHistory(data?.checks ?? []);
      })
      .catch(() => {
        if (!cancelled) setHistory([]);
      });
    return () => {
      cancelled = true;
    };
  }, [address]);

  async function check() {
    if (!address) return;
    setBusy(true);
    setStep("sign");
    setNotice("");
    try {
      const payload = { subject: subject.trim() || address };
      if (!isPublicKey(payload.subject) && !isTxHash(payload.subject)) {
        throw new Error("Enter a Stellar public key or a transaction hash.");
      }
      const signed = await signedBody(signMessageAsync, "risk", address, payload);
      setStep("read");
      const result = await postJson<{ check: Check }>("/api/risk", { ...payload, ...signed });
      setHistory((checks) => [result.check, ...checks.filter((check) => check.id !== result.check.id)]);
      await loadLive(payload.subject);
      setNotice("This reading does not move USDC and does not block a wallet.");
    } catch (error) {
      setNotice(errorText(error));
    } finally {
      setBusy(false);
      setStep("idle");
    }
  }

  async function loadLive(value: string) {
    setReading(true);
    try {
      const response = await fetch(`/api/risk/live?subject=${encodeURIComponent(value)}`);
      const data = (await response.json()) as { report?: RiskReport; readAt?: string; error?: string };
      if (!response.ok || !data.report || !data.readAt) throw new Error(data.error || "Horizon could not be reached.");
      setCurrent({ report: data.report, readAt: data.readAt });
    } finally {
      setReading(false);
    }
  }

  function saveReads() {
    const blob = new Blob(
      [
        JSON.stringify(
          {
            wallet: address,
            exportedAt: new Date().toISOString(),
            readings: history,
          },
          null,
          2,
        ),
      ],
      { type: "application/json" },
    );
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `pactvest-risk-${address?.slice(0, 8) ?? "reads"}.json`;
    link.click();
    URL.revokeObjectURL(url);
    setNotice("Saved readings as a JSON file.");
  }

  async function clearReads() {
    if (!address || clearing) return;
    setClearing(true);
    setNotice("");
    try {
      const signed = await signedBody(signMessageAsync, "risk-clear", address, { clear: true });
      const result = await deleteJson<{ cleared: number }>("/api/risk", signed);
      setHistory([]);
      setCurrent(null);
      setConfirmClear(false);
      setNotice(result.cleared > 0 ? `Cleared ${result.cleared} saved reading${result.cleared === 1 ? "" : "s"}.` : "No saved readings to clear.");
    } catch (error) {
      setNotice(errorText(error));
    } finally {
      setClearing(false);
    }
  }

  return (
    <main className="mx-auto max-w-3xl px-4 pt-8 pb-16 sm:px-5">
      <h1 className="font-display text-[clamp(2.5rem,10vw,4.5rem)] uppercase leading-none text-white">Risk</h1>
      <p className="mt-4 max-w-xl text-sm leading-6 text-zinc-400">
        Pactvest reads a Stellar testnet account or transaction, including activity outside a pact. Each hash opens on Stellar Expert. The result is advisory. It never moves USDC and it cannot freeze an account.
      </p>

      {!isConnected || !address ? (
        <MaterialCard className="mt-8">
          <p className="text-lg font-semibold text-white">Connect a wallet</p>
          <p className="mt-2 text-sm leading-6 text-zinc-400">Your wallet signs the request. It does not pay anything.</p>
          <div className="mt-6">
            <WalletButton className="w-full" label="Connect wallet" />
          </div>
        </MaterialCard>
      ) : (
        formOpen ? (
        <MaterialCard highlight className="mt-8">
          <div className="mb-4 flex justify-end">
            <CardClose onClose={() => setFormOpen(false)} />
          </div>
          <div className="grid gap-4">
            <Field
              label="Wallet or transaction"
              value={subject}
              placeholder="Leave blank to read the connected wallet"
              onChange={(event) => setSubject(event.target.value.trim())}
            />
            <Button disabled={busy} onClick={check}>
              {step === "sign" ? <WaitingLabel>Approve in your wallet</WaitingLabel> : step === "read" ? <WaitingLabel>Reading…</WaitingLabel> : "Read the risk"}
            </Button>
          </div>
        </MaterialCard>
        ) : (
          <CardOpen label="Open risk" onOpen={() => setFormOpen(true)} />
        )
      )}

      {notice ? <p className="mt-4 text-sm leading-6 text-zinc-300">{notice}</p> : null}

      {reading ? <p className="mt-4 text-sm text-zinc-300"><WaitingLabel>Reading Horizon</WaitingLabel></p> : null}
      {current ? <Report report={current.report} readAt={current.readAt} /> : null}

      {history.length > 0 ? (
        <div className="mt-6 grid gap-2">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-500">Earlier readings</p>
              <p className="mt-1 text-sm leading-6 text-zinc-400">Opening one reads Horizon again. The saved level stays on the row.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="ghost" disabled={clearing} onClick={saveReads}>
                Save reads
              </Button>
              {confirmClear ? (
                <>
                  <Button type="button" variant="danger" disabled={clearing} onClick={() => void clearReads()}>
                    {clearing ? <WaitingLabel>Clearing…</WaitingLabel> : `Clear ${history.length}`}
                  </Button>
                  <Button type="button" variant="ghost" disabled={clearing} onClick={() => setConfirmClear(false)}>
                    Cancel
                  </Button>
                </>
              ) : (
                <Button type="button" variant="ghost" disabled={clearing} onClick={() => setConfirmClear(true)}>
                  Clear
                </Button>
              )}
            </div>
          </div>
          {history.map((check) => (
            <button
              key={check.id}
              type="button"
              onClick={() => {
                setNotice("");
                void loadLive(check.subject).catch((error) => setNotice(errorText(error)));
              }}
              className="rounded-xl border border-white/10 px-4 py-3 text-left"
            >
              <span className={`text-xs font-semibold uppercase tracking-[0.16em] ${tone[check.report.level]}`}>{check.report.level}</span>
              <span className="mt-1 block break-all text-sm text-zinc-200">{check.subject}</span>
            </button>
          ))}
        </div>
      ) : null}
    </main>
  );
}

function Report({ report, readAt }: { report: RiskReport; readAt: string }) {
  const traces = report.traces?.length ? report.traces : fallbackTraces(report);
  const score = riskScore(report);
  const subject = report.kind === "wallet" ? shortAddress(report.subject) : `${report.subject.slice(0, 10)}…${report.subject.slice(-6)}`;
  return (
    <MaterialCard className="mt-4">
      <div className="flex items-center gap-5">
        <ScoreRing percent={score} level={report.level} />
        <div className="min-w-0">
          <p className={`text-xs font-semibold uppercase tracking-[0.16em] ${tone[report.level]}`}>{report.level}</p>
          <p className="mt-2 break-all text-sm font-semibold text-white">{subject}</p>
          <p className="mt-2 text-sm leading-6 text-zinc-300">{report.summary}</p>
          <p className="mt-2 text-xs leading-5 text-zinc-500">Horizon {stamp(readAt)}</p>
        </div>
      </div>
      <div className="mt-5 grid gap-3">
        {report.findings.map((finding) => (
          <div key={`${finding.title}-${finding.detail}`} className="rounded-xl border border-white/10 px-4 py-3">
            <p className={`text-xs font-semibold uppercase tracking-[0.16em] ${tone[finding.level]}`}>{finding.title}</p>
            <p className="mt-1 text-sm leading-6 text-zinc-300">{finding.detail}</p>
          </div>
        ))}
      </div>
      {traces.length > 0 ? (
        <div className="mt-4 grid gap-2">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-500">Stellar Expert</p>
          {traces.map((trace) => (
            <a
              key={`${trace.label}-${trace.hash}`}
              href={trace.url}
              target="_blank"
              rel="noreferrer"
              className="break-all rounded-xl border border-white/10 px-4 py-3 text-sm leading-6 text-[#c6f000] underline"
            >
              {trace.label}
              <span className="mt-1 block font-mono text-xs text-zinc-300 no-underline">{trace.hash}</span>
            </a>
          ))}
        </div>
      ) : null}
    </MaterialCard>
  );
}

function stamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return `${date.toISOString().slice(0, 16).replace("T", " ")} UTC`;
}

function riskScore(report: RiskReport): number {
  if (report.findings.length === 0) return 0;
  const weight = { low: 0, watch: 1, high: 2 };
  const raw = report.findings.reduce((total, finding) => total + weight[finding.level], 0);
  return Math.round((raw / (report.findings.length * 2)) * 100);
}

function ScoreRing({ percent, level }: { percent: number; level: RiskReport["level"] }) {
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (percent / 100) * circumference;
  const stroke = level === "high" ? "#fdba74" : level === "watch" ? "#d4d4d8" : "#c6f000";
  return (
    <div className="relative h-28 w-28 shrink-0" aria-label={`Risk score ${percent}%`}>
      <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
        <circle cx="50" cy="50" r={radius} fill="none" className="stroke-white/10" strokeWidth="8" />
        <circle
          cx="50"
          cy="50"
          r={radius}
          fill="none"
          stroke={stroke}
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-display text-2xl leading-none text-white">{percent}</span>
        <span className="mt-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-400">%</span>
      </div>
    </div>
  );
}

function fallbackTraces(report: RiskReport): NonNullable<RiskReport["traces"]> {
  if (report.kind === "transaction") {
    return [{ hash: report.subject, url: `https://stellar.expert/explorer/testnet/tx/${report.subject}`, label: "This transaction" }];
  }
  return [{ hash: report.subject, url: `https://stellar.expert/explorer/testnet/account/${report.subject}`, label: "Account on Stellar Expert" }];
}
