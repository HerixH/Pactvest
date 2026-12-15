"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { isPublicKey, publicKey } from "@/lib/account";
import { CardClose, CardOpen } from "@/components/card-close";
import { MaterialCard } from "@/components/material-card";
import { WalletButton } from "@/components/wallet-button";
import { WaitingLabel } from "@/components/mark";
import { Button, Field, TextArea } from "@/components/ui";
import { postJson } from "@/lib/client-api";
import { FAUCETS, friendbotUrl } from "@/lib/config";
import { errorText } from "@/lib/errors";
import { shortAddress, isEmail, sameAddress, partyLine } from "@/lib/format";
import { signedBody } from "@/lib/sign";
import { formatUsdc, parseUsdc } from "@/lib/usdc";
import { formatXlm, parseXlm, xlmUnits, XLM_RESERVE } from "@/lib/xlm";
import { balanceText, useAccount, useHoldings, useSignMessage } from "@/lib/wallet";

type Draft = { title: string; description: string; criteria: string; amount: string };
type KnownFreelancer = { wallet: string; name: string; email: string };

const emptyDraft = (): Draft => ({ title: "", description: "", criteria: "", amount: "" });
const draftKey = "pactvest-draft-v1";

type SavedDraft = {
  description: string;
  budget: string;
  freelancer: string;
  freelancerName: string;
  freelancerEmail: string;
  clientName: string;
  clientEmail: string;
  title: string;
  summary: string;
  milestones: Draft[];
  asset?: "USDC" | "XLM";
};

export default function NewPactPage() {
  const router = useRouter();
  const { address } = useAccount();
  const { signMessageAsync } = useSignMessage();
  const holdings = useHoldings(address);
  const balance = holdings?.usdc;

  const [description, setDescription] = useState("");
  const [budget, setBudget] = useState("");
  const [asset, setAsset] = useState<"USDC" | "XLM">("USDC");
  const [freelancer, setFreelancer] = useState("");
  const [freelancerName, setFreelancerName] = useState("");
  const [freelancerEmail, setFreelancerEmail] = useState("");
  const [clientName, setClientName] = useState("");
  const [clientEmail, setClientEmail] = useState("");
  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [milestones, setMilestones] = useState<Draft[]>([emptyDraft()]);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const [draftReady, setDraftReady] = useState(false);
  const [known, setKnown] = useState<KnownFreelancer[]>([]);
  const [enteringNew, setEnteringNew] = useState(false);
  const [formOpen, setFormOpen] = useState(true);

  useEffect(() => {
    const raw = window.localStorage.getItem(draftKey);
    if (raw) {
      try {
        const saved = JSON.parse(raw) as SavedDraft;
        if (Array.isArray(saved.milestones) && saved.milestones.length > 0) {
          setDescription(saved.description ?? "");
          setBudget(saved.budget ?? "");
          setAsset(saved.asset === "XLM" ? "XLM" : "USDC");
          setFreelancer(saved.freelancer ?? "");
          setFreelancerName(saved.freelancerName ?? "");
          setFreelancerEmail(saved.freelancerEmail ?? "");
          setClientName(saved.clientName ?? "");
          setClientEmail(saved.clientEmail ?? "");
          setTitle(saved.title ?? "");
          setSummary(saved.summary ?? "");
          setMilestones(saved.milestones);
        }
      } catch {
        window.localStorage.removeItem(draftKey);
      }
    }
    setDraftReady(true);
  }, []);

  useEffect(() => {
    if (!draftReady) return;
    const saved: SavedDraft = { description, budget, asset, freelancer, freelancerName, freelancerEmail, clientName, clientEmail, title, summary, milestones };
    window.localStorage.setItem(draftKey, JSON.stringify(saved));
  }, [draftReady, description, budget, asset, freelancer, freelancerName, freelancerEmail, clientName, clientEmail, title, summary, milestones]);

  useEffect(() => {
    if (!draftReady || !address) return;
    let cancelled = false;
    fetch(`/api/profile?wallet=${address}`)
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { profile?: { name: string; email: string } | null } | null) => {
        if (cancelled || !data?.profile) return;
        setClientName((current) => current || data.profile?.name || "");
        setClientEmail((current) => current || data.profile?.email || "");
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [draftReady, address]);

  useEffect(() => {
    if (!draftReady || !isPublicKey(freelancer)) return;
    let cancelled = false;
    fetch(`/api/profile?wallet=${freelancer}`)
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { profile?: { name: string; email: string } | null } | null) => {
        if (cancelled || !data?.profile) return;
        setFreelancerName((current) => current || data.profile?.name || "");
        setFreelancerEmail((current) => current || data.profile?.email || "");
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [draftReady, freelancer]);

  useEffect(() => {
    if (!address) return;
    let cancelled = false;
    fetch(`/api/pacts?wallet=${address}`)
      .then((response) => (response.ok ? response.json() : { pacts: [] }))
      .then((data: { pacts?: { client: string; freelancer: string; freelancerName: string; freelancerEmail: string }[] }) => {
        if (cancelled) return;
        const seen = new Map<string, KnownFreelancer>();
        for (const pact of data.pacts ?? []) {
          if (!sameAddress(pact.client, address) || !isPublicKey(pact.freelancer)) continue;
          const wallet = publicKey(pact.freelancer);
          const current = seen.get(wallet);
          seen.set(wallet, {
            wallet,
            name: pact.freelancerName || current?.name || "",
            email: pact.freelancerEmail || current?.email || "",
          });
        }
        setKnown([...seen.values()]);
      })
      .catch(() => {
        if (!cancelled) setKnown([]);
      });
    return () => {
      cancelled = true;
    };
  }, [address]);

  const total = useMemo(() => {
    try {
      return milestones.reduce((sum, milestone) => sum + (milestone.amount.trim() ? parseAmount(milestone.amount) : 0n), 0n);
    } catch {
      return null;
    }
  }, [milestones, asset]);

  const budgetTotal = useMemo(() => {
    try {
      return budget.trim() ? parseAmount(budget) : null;
    } catch {
      return null;
    }
  }, [budget, asset]);

  function parseAmount(value: string) {
    return asset === "XLM" ? parseXlm(value) : parseUsdc(value);
  }

  function showAmount(value: bigint) {
    return asset === "XLM" ? formatXlm(value) : formatUsdc(value);
  }

  function updateMilestone(index: number, patch: Partial<Draft>) {
    setMilestones((current) => current.map((milestone, itemIndex) => (itemIndex === index ? { ...milestone, ...patch } : milestone)));
  }

  function problems(): string | null {
    if (!address) return "Connect a Stellar wallet.";
    if (!isPublicKey(freelancer)) return "The freelancer seat is still open. Choose someone you have worked with, or enter a different freelancer.";
    if (sameAddress(freelancer, address)) return "The client and freelancer must be different wallets.";
    if (!isEmail(clientEmail.trim().toLowerCase()) || !isEmail(freelancerEmail.trim().toLowerCase())) return "Enter a valid email, or leave it blank.";
    if (!title.trim()) return "Give the agreement a title.";
    try {
      milestones.forEach((milestone) => parseAmount(milestone.amount));
    } catch (error) {
      return errorText(error);
    }
    if (milestones.some((milestone) => !milestone.title.trim() || !milestone.criteria.trim())) {
      return "Every milestone needs a title and acceptance criteria.";
    }
    return null;
  }

  function openReview() {
    const problem = problems();
    if (problem) {
      setNotice(problem);
      setReviewing(false);
      return;
    }
    setNotice("");
    setReviewing(true);
  }

  async function structure() {
    if (!address) {
      setNotice("Connect a wallet before asking Pactvest to structure the deal.");
      return;
    }
    setBusy(true);
    setNotice("");
    try {
      const payload = { description: description.trim(), budget: budget.trim(), asset };
      const signed = await signedBody(signMessageAsync, "structure", address, payload);
      const result = await postJson<{
        available: boolean;
        message?: string;
        title?: string;
        summary?: string;
        milestones?: Draft[];
      }>("/api/ai/structure", { ...payload, ...signed });
      if (!result.available || !result.milestones) {
        setNotice(result.message || "Automated structuring is unavailable. Add the milestones yourself.");
        if (!milestones.some((milestone) => milestone.amount || milestone.title)) {
          setMilestones([{ ...emptyDraft(), amount: budget }]);
        }
        return;
      }
      setTitle(result.title ?? "");
      setSummary(result.summary ?? "");
      setMilestones(result.milestones);
      setNotice("Review the milestones before anything is locked.");
    } catch (error) {
      setNotice(errorText(error));
    } finally {
      setBusy(false);
    }
  }

  async function createPact() {
    const problem = problems();
    if (problem || !address) {
      setNotice(problem || "Connect a Stellar wallet.");
      return;
    }

    let amounts: bigint[];
    try {
      amounts = milestones.map((milestone) => parseAmount(milestone.amount));
    } catch (error) {
      setNotice(errorText(error));
      return;
    }
    if (milestones.some((milestone) => !milestone.title.trim() || !milestone.criteria.trim())) {
      setNotice("Every milestone needs a title and acceptance criteria.");
      return;
    }

    const normalized = milestones.map((milestone, index) => ({
      index,
      title: milestone.title.trim(),
      description: milestone.description.trim(),
      criteria: milestone.criteria.trim(),
      amount: amounts[index].toString(),
    }));
    const payload = {
      title: title.trim(),
      summary: summary.trim(),
      freelancer: publicKey(freelancer),
      clientName: clientName.trim(),
      clientEmail: clientEmail.trim().toLowerCase(),
      freelancerName: freelancerName.trim(),
      freelancerEmail: freelancerEmail.trim().toLowerCase(),
      milestones: normalized,
      asset,
    };

    setBusy(true);
    setNotice(`Sign the agreement in your wallet. Next you lock ${asset} in Soroban escrow, then release each milestone.`);
    try {
      const signed = await signedBody(signMessageAsync, "save-pact", address, payload);
      const result = await postJson<{ pactId: number }>("/api/pacts", { ...payload, ...signed });
      window.localStorage.removeItem(draftKey);
      router.push(`/app/pacts/${result.pactId}`);
    } catch (error) {
      setNotice(errorText(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-3xl px-4 pt-8 pb-16 sm:px-5 md:pb-24">
      <h1 className="font-display text-[clamp(2.75rem,12vw,4.5rem)] uppercase leading-none text-white">New pact</h1>
      <p className="mt-4 max-w-xl text-sm leading-6 text-zinc-400">
        Describe the work and shape the milestones. After you sign, lock USDC or XLM in Soroban escrow, then release each milestone.
      </p>
      <ol className="mt-6 grid gap-2 sm:grid-cols-3">
        {["Describe", "Shape", "Sign"].map((step, index) => {
          const active =
            index ===
            (!description.trim() || !budget.trim() ? 0 : !title.trim() || milestones.some((item) => !item.title.trim() || !item.criteria.trim() || !item.amount.trim()) ? 1 : 2);
          return (
            <li key={step} className={`rounded-xl border px-4 py-3 ${active ? "border-[#c6f000] bg-[#141816]" : "border-white/10 bg-[#141816]"}`}>
              <p className="text-xs font-semibold text-[#c6f000]">{String(index + 1).padStart(2, "0")}</p>
              <p className="mt-1 text-sm font-semibold text-white">{step}</p>
            </li>
          );
        })}
      </ol>

      {!address ? (
        <MaterialCard className="mt-4">
          <p className="text-lg font-semibold text-white">Connect before funding</p>
          <p className="mt-2 text-sm leading-6 text-zinc-400">The wallet you connect becomes the client. It signs the agreement and later pays each release.</p>
          <WalletButton className="mt-4 w-full" />
        </MaterialCard>
      ) : (
        <p className="mt-4 text-sm text-zinc-400">
          {holdings ? `Wallet balance: ${balanceText(holdings)} · Stellar testnet` : <WaitingLabel>Reading XLM and USDC…</WaitingLabel>}
        </p>
      )}

      {formOpen ? (
        <>
      <MaterialCard className="mt-8">
        <div className="mb-4 flex justify-end">
          <CardClose onClose={() => setFormOpen(false)} />
        </div>
        <div className="grid gap-4">
          <TextArea
            label="What was agreed"
            value={description}
            placeholder="Design and ship a marketing site with two revision rounds."
            onChange={(event) => setDescription(event.target.value)}
          />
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
          <Field label={`Budget in ${asset}`} value={budget} inputMode="decimal" placeholder="1500" onChange={(event) => setBudget(event.target.value)} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Client name" value={clientName} placeholder="Alex Rivera" onChange={(event) => setClientName(event.target.value)} />
            <Field
              label="Client email"
              value={clientEmail}
              type="email"
              placeholder="alex@example.com"
              hint="Told when the freelancer submits evidence."
              onChange={(event) => setClientEmail(event.target.value)}
            />
          </div>
          <FreelancerSeat
            known={known}
            freelancer={freelancer}
            freelancerName={freelancerName}
            freelancerEmail={freelancerEmail}
            enteringNew={enteringNew}
            onChoose={(person) => {
              setFreelancer(person.wallet);
              setFreelancerName(person.name);
              setFreelancerEmail(person.email);
              setEnteringNew(false);
            }}
            onNew={() => {
              setFreelancer("");
              setFreelancerName("");
              setFreelancerEmail("");
              setEnteringNew(true);
            }}
            onName={setFreelancerName}
            onEmail={setFreelancerEmail}
            onWallet={(value) => setFreelancer(value.trim())}
          />
          <Button variant="ghost" disabled={busy} onClick={structure}>
            Structure with AI
          </Button>
        </div>
      </MaterialCard>

      <MaterialCard highlight className="mt-4">
        <div className="grid gap-4">
          <Field label="Title" value={title} onChange={(event) => setTitle(event.target.value)} />
          <TextArea label="Summary" value={summary} onChange={(event) => setSummary(event.target.value)} />
          {milestones.map((milestone, index) => (
            <div key={index} className="rounded-2xl border border-white/10 bg-black/30 p-4">
              <div className="mb-3 flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-400">Milestone {index + 1}</p>
                {milestones.length > 1 ? (
                  <button className="text-xs text-zinc-400 hover:text-white" type="button" onClick={() => setMilestones((current) => current.filter((_, item) => item !== index))}>
                    Remove
                  </button>
                ) : null}
              </div>
              <div className="grid gap-3">
                <Field label="Title" value={milestone.title} onChange={(event) => updateMilestone(index, { title: event.target.value })} />
                <TextArea label="Description" value={milestone.description} onChange={(event) => updateMilestone(index, { description: event.target.value })} />
                <TextArea label="Acceptance criteria" value={milestone.criteria} onChange={(event) => updateMilestone(index, { criteria: event.target.value })} />
                <Field label={`Amount in ${asset}`} value={milestone.amount} inputMode="decimal" onChange={(event) => updateMilestone(index, { amount: event.target.value })} />
              </div>
            </div>
          ))}
          <Button
            variant="ghost"
            disabled={milestones.length >= 10 || busy}
            onClick={() => setMilestones((current) => [...current, emptyDraft()])}
          >
            Add milestone
          </Button>
          <p className="text-sm text-zinc-300">
            Pact total: <span className="font-semibold text-[#c6f000]">{total === null ? "Check the amounts" : `${showAmount(total)} ${asset}`}</span>
            {budgetTotal !== null && total !== null ? (
              <span className={budgetTotal === total ? "text-zinc-400" : "text-orange-200"}>
                {" "}
                · Budget {showAmount(budgetTotal)} {asset}{budgetTotal === total ? "" : budgetTotal > total ? `, ${showAmount(budgetTotal - total)} still unassigned` : `, ${showAmount(total - budgetTotal)} over budget`}
              </span>
            ) : null}
          </p>
          <Button disabled={busy} onClick={openReview}>
            Review agreement
          </Button>
          {reviewing && total !== null ? (
            <div className="rounded-2xl border border-[#c6f000]/50 bg-black/40 p-4">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#c6f000]">Ready to sign</p>
              <p className="mt-2 text-lg font-semibold text-white">{title.trim()}</p>
              {summary.trim() ? <p className="mt-1 text-sm leading-6 text-zinc-400">{summary.trim()}</p> : null}
              <p className="mt-3 text-sm text-zinc-300">
                Client {clientName.trim() || "the connected wallet"}
                {clientEmail.trim() ? ` · ${clientEmail.trim()}` : ""}
              </p>
              <p className="mt-1 text-sm text-zinc-300">
                Freelancer {freelancerName.trim() || shortAddress(freelancer)}
                {freelancerEmail.trim() ? ` · ${freelancerEmail.trim()}` : ""}
              </p>
              <ul className="mt-3 grid gap-2">
                {milestones.map((milestone, index) => (
                  <li key={index} className="flex items-start justify-between gap-3 text-sm">
                    <span className="text-white">
                      {index + 1}. {milestone.title.trim()}
                    </span>
                    <span className="shrink-0 text-[#c6f000]">{milestone.amount} {asset}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-sm text-zinc-300">
                Signing records the agreement. Next you lock {showAmount(total)} {asset} in Soroban escrow. The AI review never moves it.
              </p>
              {asset === "USDC" && balance !== undefined ? (
                <p className={`mt-2 text-sm ${balance >= total ? "text-zinc-400" : "text-orange-200"}`}>
                  {balance >= total
                    ? `Balance can cover the releases (${formatUsdc(balance)} USDC).`
                    : `Short by ${formatUsdc(total - balance)} USDC when a release comes due.`}
                </p>
              ) : null}
              {asset === "XLM" && holdings?.xlm ? (
                <p className={`mt-2 text-sm ${xlmUnits(holdings.xlm) >= total + XLM_RESERVE ? "text-zinc-400" : "text-orange-200"}`}>
                  {xlmUnits(holdings.xlm) >= total + XLM_RESERVE
                    ? `Balance can cover the releases (${holdings.xlm} XLM).`
                    : `Short by ${formatXlm(total + XLM_RESERVE - xlmUnits(holdings.xlm))} XLM when a release comes due. Leave 1 XLM in the wallet.`}
                </p>
              ) : null}
              <div className="mt-4 grid gap-2">
                <Button disabled={busy} onClick={createPact}>
                  {busy ? <WaitingLabel /> : "Confirm agreement"}
                </Button>
                <button type="button" className="text-sm text-zinc-400 hover:text-white" onClick={() => setReviewing(false)}>
                  Back to edit
                </button>
              </div>
            </div>
          ) : null}
          <button
            type="button"
            className="text-left text-xs text-zinc-500 hover:text-white"
            onClick={() => {
              setDescription("");
              setBudget("");
              setFreelancer("");
              setFreelancerName("");
              setFreelancerEmail("");
              setClientName("");
              setClientEmail("");
              setEnteringNew(false);
              setTitle("");
              setSummary("");
              setMilestones([emptyDraft()]);
              setNotice("");
              setReviewing(false);
              window.localStorage.removeItem(draftKey);
            }}
          >
            Clear this draft
          </button>
        </div>
      </MaterialCard>
        </>
      ) : (
        <CardOpen label="Open new pact" onOpen={() => setFormOpen(true)} />
      )}

      {notice ? <p className="mt-4 text-sm leading-6 text-zinc-200">{notice}</p> : null}

      <MaterialCard className="mt-4">
        <p className="text-sm font-semibold">Need testnet funds?</p>
        <p className="mt-2 text-sm leading-6 text-zinc-400">
          Friendbot provides test XLM for fees. Circle&apos;s faucet provides test USDC after the account adds a USDC trustline.
        </p>
        <div className="mt-4 flex flex-wrap gap-3 text-sm">
          <a className="text-[#c6f000] underline-offset-4 hover:underline" href={address ? friendbotUrl(address) : FAUCETS.xlm} target="_blank" rel="noreferrer">
            Friendbot test XLM
          </a>
          <a className="text-[#c6f000] underline-offset-4 hover:underline" href={FAUCETS.usdc} target="_blank" rel="noreferrer">
            Circle USDC faucet
          </a>
        </div>
      </MaterialCard>
    </main>
  );
}

function FreelancerSeat({
  known,
  freelancer,
  freelancerName,
  freelancerEmail,
  enteringNew,
  onChoose,
  onNew,
  onName,
  onEmail,
  onWallet,
}: {
  known: KnownFreelancer[];
  freelancer: string;
  freelancerName: string;
  freelancerEmail: string;
  enteringNew: boolean;
  onChoose: (person: KnownFreelancer) => void;
  onNew: () => void;
  onName: (value: string) => void;
  onEmail: (value: string) => void;
  onWallet: (value: string) => void;
}) {
  const chosen = known.find((person) => sameAddress(person.wallet, freelancer));
  const open = !isPublicKey(freelancer);
  const showFields = enteringNew || known.length === 0 || (isPublicKey(freelancer) && !chosen);

  return (
    <div className="rounded-2xl border border-white/10 bg-black/30 p-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-400">Freelancer</p>
        <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide ${open ? "bg-[#c6f000]/15 text-[#c6f000]" : "bg-white/10 text-zinc-300"}`}>
          {open ? "Open" : "Chosen"}
        </span>
      </div>
      <p className="mt-2 text-sm leading-6 text-zinc-400">
        {open
          ? "This seat is open. Use a freelancer from an earlier pact, or enter a different one."
          : partyLine(freelancerName, freelancer)}
        {!open && freelancerEmail.trim() ? ` · ${freelancerEmail.trim()}` : ""}
      </p>
      {known.length > 0 ? (
        <div className="mt-3 flex flex-wrap gap-2">
          {known.map((person) => {
            const selected = sameAddress(person.wallet, freelancer) && !enteringNew;
            return (
              <button
                key={person.wallet}
                type="button"
                className={`rounded-full px-3 py-1.5 text-sm ${selected ? "bg-[#c6f000] text-black" : "bg-white/10 text-white hover:bg-white/15"}`}
                onClick={() => onChoose(person)}
              >
                {person.name || shortAddress(person.wallet)}
              </button>
            );
          })}
          <button type="button" className="rounded-full bg-white/5 px-3 py-1.5 text-sm text-zinc-300 hover:text-white" onClick={onNew}>
            Different freelancer
          </button>
        </div>
      ) : null}
      {showFields ? (
        <div className="mt-4 grid gap-4">
          <Field label="Freelancer name" value={freelancerName} placeholder="Jordan Lee" onChange={(event) => onName(event.target.value)} />
          <Field
            label="Freelancer email"
            value={freelancerEmail}
            type="email"
            placeholder="jordan@example.com"
            hint="Told when this pact is created, and when you agree or decline."
            onChange={(event) => onEmail(event.target.value)}
          />
          <Field label="Freelancer public key" value={freelancer} placeholder="G…" onChange={(event) => onWallet(event.target.value)} />
        </div>
      ) : null}
    </div>
  );
}
