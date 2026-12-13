"use client";

import { useEffect, useRef, useState } from "react";
import { useAccount, useSignMessage } from "@/lib/wallet";
import { CardClose } from "@/components/card-close";
import { MaterialCard } from "@/components/material-card";
import { WalletButton } from "@/components/wallet-button";
import { WaitingLabel } from "@/components/mark";
import { Button, Field, TextArea } from "@/components/ui";
import { MILESTONE_STATUS } from "@/lib/abi";
import { postJson } from "@/lib/client-api";
import { errorText } from "@/lib/errors";
import { partyLine, sameAddress } from "@/lib/format";
import { signedBody } from "@/lib/sign";

type Review = {
  available: boolean;
  verdict: "pass" | "gaps" | "fail" | null;
  question: string;
  summary: string;
  checklist: { item: string; met: boolean; note: string }[];
};

type Verification = {
  id: number;
  title: string;
  criteria: string;
  evidence: string;
  review: Review;
  createdAt: string;
};

type WorkItem = {
  key: string;
  pactTitle: string;
  title: string;
  criteria: string;
  evidence: string;
  status: number;
  bucket: "pending" | "closed";
  party: string;
  context: string;
};

type StoredPact = {
  id: number;
  title: string;
  client: string;
  freelancer: string;
  clientName: string;
  freelancerName: string;
  milestones: { index: number; title: string; criteria: string; evidenceText: string | null; status: number }[];
};

export default function VerifyPage() {
  const { address, isConnected } = useAccount();
  const { signMessageAsync } = useSignMessage();
  const [title, setTitle] = useState("");
  const [criteria, setCriteria] = useState("");
  const [evidence, setEvidence] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [context, setContext] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [current, setCurrent] = useState<Review | null>(null);
  const [history, setHistory] = useState<Verification[]>([]);
  const [pacts, setPacts] = useState<StoredPact[]>([]);
  const [query, setQuery] = useState("");
  const [bucket, setBucket] = useState<"pending" | "closed" | "all">("pending");
  const [openedKey, setOpenedKey] = useState("");
  const [historyOpen, setHistoryOpen] = useState<Verification | null>(null);
  const openPanel = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!address) return;
    let cancelled = false;
    fetch(`/api/pacts?wallet=${address}`)
      .then((response) => (response.ok ? response.json() : { pacts: [] }))
      .then((data: { pacts?: StoredPact[] }) => {
        if (!cancelled) setPacts(data.pacts ?? []);
      })
      .catch(() => {
        if (!cancelled) setPacts([]);
      });
    return () => {
      cancelled = true;
    };
  }, [address]);

  useEffect(() => {
    if (!address) return;
    let cancelled = false;
    fetch(`/api/verify?wallet=${address}`)
      .then((response) => (response.ok ? response.json() : { verifications: [] }))
      .then((data: { verifications?: Verification[] }) => {
        if (!cancelled) setHistory(data.verifications ?? []);
      })
      .catch(() => {
        if (!cancelled) setHistory([]);
      });
    return () => {
      cancelled = true;
    };
  }, [address, current]);

  useEffect(() => {
    if (!openedKey) return;
    openPanel.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [openedKey]);

  async function verify() {
    if (!address) return;
    setBusy(true);
    setNotice("");
    try {
      const payload = { title: title.trim(), criteria: criteria.trim(), evidence: evidence.trim(), context };
      if (payload.criteria.length < 8) throw new Error("Describe what done looks like.");
      if (payload.evidence.length < 8) throw new Error("Paste what was delivered.");
      const signed = await signedBody(signMessageAsync, "verify", address, payload);
      const result = await postJson<{ verification: Verification }>("/api/verify", { ...payload, ...signed });
      setCurrent(result.verification.review);
      setNotice("This comment does not release funds. Only a client release on a pact can do that.");
    } catch (error) {
      setNotice(errorText(error));
    } finally {
      setBusy(false);
    }
  }

  function editField(setter: (value: string) => void) {
    return (event: { target: { value: string } }) => {
      setter(event.target.value);
      setContext("");
    };
  }

  function loadWork(item: WorkItem) {
    setTitle(item.title);
    setCriteria(item.criteria);
    setEvidence(item.evidence);
    setContext(item.context);
    setOpenedKey(item.key);
    setFormOpen(false);
    setHistoryOpen(null);
    setCurrent(null);
    setNotice(
      item.evidence.trim().length < 8
        ? "This milestone has no evidence to check yet."
        : item.criteria.trim().length < 8
          ? "The acceptance criteria are too short to check."
          : "",
    );
  }

  function closeWork() {
    setOpenedKey("");
    setFormOpen(false);
    setCurrent(null);
    setNotice("");
  }

  const needle = query.trim().toLowerCase();
  const work = pacts.flatMap((pact) =>
    pact.milestones.flatMap((milestone) => {
      const bucket = milestone.status === 2 || milestone.status === 5 ? "pending" : milestone.status === 3 || milestone.status === 4 ? "closed" : null;
      if (!bucket || !address) return [];
      const status = MILESTONE_STATUS[milestone.status] ?? "Milestone";
      const party = sameAddress(pact.client, address) ? partyLine(pact.freelancerName, pact.freelancer) : partyLine(pact.clientName, pact.client);
      return [
        {
          key: `${pact.id}-${milestone.index}`,
          pactTitle: pact.title,
          title: milestone.title,
          criteria: milestone.criteria,
          evidence: milestone.evidenceText ?? "",
          status: milestone.status,
          bucket,
          party,
          context:
            bucket === "pending"
              ? `This milestone is ${status.toLowerCase()} on "${pact.title}". Comment on whether the evidence supports the criteria.`
              : `This milestone is already ${status.toLowerCase()} on "${pact.title}". Comment on whether the recorded evidence still supports the criteria.`,
        } satisfies WorkItem,
      ];
    }),
  );
  const visible = work.filter((item) => {
    if (bucket !== "all" && item.bucket !== bucket) return false;
    if (!needle) return true;
    return [item.title, item.pactTitle, item.criteria, item.evidence, item.party, MILESTONE_STATUS[item.status] ?? ""]
      .join(" ")
      .toLowerCase()
      .includes(needle);
  });
  const opened = openedKey ? work.find((item) => item.key === openedKey) ?? null : null;

  return (
    <main className="mx-auto max-w-3xl px-4 pt-8 pb-16 sm:px-5">
      <h1 className="font-display text-[clamp(2.5rem,10vw,4.5rem)] uppercase leading-none text-white">Verify</h1>
      <p className="mt-4 max-w-xl text-sm leading-6 text-zinc-400">
        Search pending and closed milestones, then check the evidence against the criteria. The comment is about integrity. It never moves funds.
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
        <>
        {opened ? (
          <div ref={openPanel} className="mt-8">
            <button
              type="button"
              className="mb-3 inline-flex w-full items-center justify-center rounded-xl border border-[#c6f000]/50 bg-[#c6f000] px-4 py-3 text-sm font-semibold text-black"
              onClick={closeWork}
            >
              Back to milestones
            </button>
            <MaterialCard highlight>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-500">
                    {opened.bucket === "pending" ? "Pending" : "Closed"} · {MILESTONE_STATUS[opened.status]}
                  </p>
                  <p className="mt-2 text-xl font-semibold text-white">{opened.title}</p>
                  <p className="mt-1 text-sm text-zinc-400">{opened.pactTitle} · {opened.party}</p>
                </div>
                <CardClose label="Close" onClose={closeWork} />
              </div>
              <div className="mt-6 grid gap-4">
                <Field label="Title" value={title} placeholder="Homepage delivery" onChange={editField(setTitle)} />
                <TextArea
                  label="Acceptance criteria"
                  value={criteria}
                  placeholder="Both pages are approved in writing."
                  onChange={editField(setCriteria)}
                />
                <TextArea
                  label="Evidence"
                  value={evidence}
                  placeholder="Links, files, and what was delivered."
                  onChange={editField(setEvidence)}
                />
                {context ? <p className="text-sm leading-6 text-zinc-400">{context}</p> : null}
                <Button disabled={busy} onClick={verify}>
                  {busy ? <WaitingLabel /> : "Check integrity"}
                </Button>
              </div>
            </MaterialCard>
          </div>
        ) : (
          <section className="mt-8">
            <Field label="Search milestones" value={query} placeholder="Title, pact, criteria, or evidence" onChange={(event) => setQuery(event.target.value)} />
            <div className="mt-3 flex flex-wrap gap-2">
              {(
                [
                  ["pending", "Pending"],
                  ["closed", "Closed"],
                  ["all", "All"],
                ] as const
              ).map(([choice, label]) => (
                <button
                  key={choice}
                  type="button"
                  className={`rounded-full border px-3 py-1.5 text-xs font-semibold uppercase tracking-wide ${bucket === choice ? "border-[#c6f000] bg-[#c6f000] text-black" : "border-white/15 text-zinc-300"}`}
                  onClick={() => setBucket(choice)}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="mt-3 grid gap-3">
              {visible.length === 0 ? (
                <p className="text-sm text-zinc-400">
                  {work.length === 0
                    ? "No submitted or closed milestones on this wallet yet."
                    : needle
                      ? "No milestones match that search."
                      : bucket === "pending"
                        ? "Nothing is pending. Closed milestones are under Closed."
                        : "No closed milestones yet."}
                </p>
              ) : null}
              {visible.map((item) => (
                <button key={item.key} type="button" className="w-full text-left" onClick={() => loadWork(item)}>
                  <MaterialCard>
                    <p className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-500">
                      {item.bucket === "pending" ? "Pending" : "Closed"} · {MILESTONE_STATUS[item.status]}
                    </p>
                    <p className="mt-2 font-semibold text-white">{item.title}</p>
                    <p className="mt-1 text-sm text-zinc-400">{item.pactTitle} · {item.party}</p>
                    <p className="mt-2 line-clamp-2 text-sm text-zinc-300">{item.evidence.trim() || "No evidence saved."}</p>
                    <p className="mt-3 text-sm font-semibold text-[#c6f000]">Open</p>
                  </MaterialCard>
                </button>
              ))}
            </div>
            {!formOpen ? (
              <button
                type="button"
                className="mt-6 w-full rounded-2xl border border-[#c6f000]/50 px-4 py-4 text-sm font-semibold text-[#c6f000]"
                onClick={() => {
                  setOpenedKey("");
                  setTitle("");
                  setCriteria("");
                  setEvidence("");
                  setContext("");
                  setFormOpen(true);
                  setCurrent(null);
                  setNotice("");
                }}
              >
                Open blank verify
              </button>
            ) : null}
          </section>
        )}
        {!opened && formOpen ? (
          <MaterialCard highlight className="mt-8">
            <div className="mb-4 flex items-start justify-between gap-3">
              <p className="text-lg font-semibold text-white">Verify</p>
              <CardClose
                label="Close"
                onClose={() => {
                  setFormOpen(false);
                  setCurrent(null);
                  setNotice("");
                }}
              />
            </div>
            <div className="grid gap-4">
              <Field label="Title" value={title} placeholder="Homepage delivery" onChange={editField(setTitle)} />
              <TextArea
                label="Acceptance criteria"
                value={criteria}
                placeholder="Both pages are approved in writing."
                onChange={editField(setCriteria)}
              />
              <TextArea
                label="Evidence"
                value={evidence}
                placeholder="Links, files, and what was delivered."
                onChange={editField(setEvidence)}
              />
              <Button disabled={busy} onClick={verify}>
                {busy ? <WaitingLabel /> : "Check integrity"}
              </Button>
            </div>
          </MaterialCard>
        ) : null}
        </>
      )}

      {notice ? <p className="mt-4 text-sm leading-6 text-zinc-300">{notice}</p> : null}

      {current ? (
        <MaterialCard className="mt-4">
          <div className="flex items-start justify-between gap-3">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#c6f000]">
              {current.available ? `Integrity · ${current.verdict}` : "Integrity unavailable"}
            </p>
            <CardClose onClose={() => setCurrent(null)} />
          </div>
          <p className="mt-2 text-lg font-semibold text-white">{current.question}</p>
          <p className="mt-2 text-sm leading-6 text-zinc-300">{current.summary}</p>
          {current.checklist.length > 0 ? (
            <ul className="mt-4 grid gap-2">
              {current.checklist.map((item) => (
                <li key={item.item} className="text-sm">
                  <span className={item.met ? "text-[#c6f000]" : "text-orange-200"}>{item.met ? "Met" : "Gap"}</span>
                  <span className="text-white"> · {item.item}</span>
                  {item.note ? <span className="block text-zinc-400">{item.note}</span> : null}
                </li>
              ))}
            </ul>
          ) : null}
        </MaterialCard>
      ) : null}

      {historyOpen ? (
        <MaterialCard highlight className="mt-8">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-500">
                {historyOpen.review.available ? historyOpen.review.verdict : "Unread"}
              </p>
              <p className="mt-2 text-xl font-semibold text-white">{historyOpen.title || "Untitled deliverable"}</p>
            </div>
            <CardClose
              onClose={() => {
                setHistoryOpen(null);
                setCurrent(null);
              }}
            />
          </div>
          <p className="mt-4 text-sm leading-6 text-zinc-300">{historyOpen.review.summary}</p>
          {historyOpen.review.checklist.length > 0 ? (
            <ul className="mt-4 grid gap-2">
              {historyOpen.review.checklist.map((item) => (
                <li key={item.item} className="text-sm">
                  <span className={item.met ? "text-[#c6f000]" : "text-orange-200"}>{item.met ? "Met" : "Gap"}</span>
                  <span className="text-white"> · {item.item}</span>
                  {item.note ? <span className="block text-zinc-400">{item.note}</span> : null}
                </li>
              ))}
            </ul>
          ) : null}
          <button
            type="button"
            className="mt-6 text-sm text-zinc-400 hover:text-white"
            onClick={() => {
              setHistoryOpen(null);
              setCurrent(null);
            }}
          >
            Back to history
          </button>
        </MaterialCard>
      ) : history.length > 0 ? (
        <div className="mt-8 grid gap-3">
          <h2 className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-500">Verification history</h2>
          {history.map((item) => (
            <button
              key={item.id}
              type="button"
              className="text-left"
              onClick={() => {
                setHistoryOpen(item);
                setCurrent(item.review);
                setOpenedKey("");
                setFormOpen(false);
              }}
            >
              <MaterialCard>
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-500">
                  {item.review.available ? item.review.verdict : "Unread"}
                </p>
                <p className="mt-2 font-semibold text-white">{item.title || "Untitled deliverable"}</p>
                <p className="mt-1 line-clamp-2 text-sm text-zinc-400">{item.review.summary}</p>
              </MaterialCard>
            </button>
          ))}
        </div>
      ) : null}
    </main>
  );
}
