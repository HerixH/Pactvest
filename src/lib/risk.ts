import { isPublicKey, isTxHash, publicKey, txHash } from "@/lib/account";
import { horizon, stroops, usdcAsset, withHorizonRetry } from "@/lib/stellar";
import { usdcCode, usdcIssuer } from "@/lib/config";
import { shortAddress } from "@/lib/format";
import { formatUsdc } from "@/lib/usdc";

export type RiskLevel = "low" | "watch" | "high";

export type RiskFinding = {
  level: RiskLevel;
  title: string;
  detail: string;
};

export type RiskTrace = {
  hash: string;
  url: string;
  label: string;
};

export type RiskReport = {
  subject: string;
  kind: "wallet" | "transaction";
  level: RiskLevel;
  summary: string;
  findings: RiskFinding[];
  traces?: RiskTrace[];
};

function accountUrl(account: string): string {
  return `https://stellar.expert/explorer/testnet/account/${account}`;
}

function txUrl(hash: string): string {
  return `https://stellar.expert/explorer/testnet/tx/${hash}`;
}

type BalanceLine = { asset_type: string; asset_code?: string; asset_issuer?: string; balance: string };

type Activity = {
  type: string;
  created_at?: string;
  transaction_hash?: string;
  asset_code?: string;
  asset_issuer?: string;
  amount?: string;
  from?: string;
  to?: string;
};

function overall(findings: RiskFinding[]): RiskLevel {
  if (findings.some((finding) => finding.level === "high")) return "high";
  if (findings.some((finding) => finding.level === "watch")) return "watch";
  return "low";
}

function horizonStatus(error: unknown): number | undefined {
  if (typeof error !== "object" || !error || !("response" in error)) return undefined;
  const status = (error as { response?: { status?: number } }).response?.status;
  return typeof status === "number" ? status : undefined;
}

function amountLabel(amount: string): string {
  const [whole, fraction = ""] = amount.trim().split(".");
  const trimmed = fraction.replace(/0+$/, "");
  return trimmed ? `${whole}.${trimmed}` : whole;
}

function ageLabel(iso: string): string {
  const elapsed = Date.now() - Date.parse(iso);
  if (!Number.isFinite(elapsed) || elapsed < 0) return "just now";
  const minutes = Math.max(1, Math.floor(elapsed / 60_000));
  if (minutes < 60) return `${minutes.toString()} minute${minutes === 1 ? "" : "s"} ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return `${hours.toString()} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.floor(hours / 24);
  return `${days.toString()} day${days === 1 ? "" : "s"} ago`;
}

export async function analyzeRisk(subject: string): Promise<RiskReport> {
  const value = subject.trim();
  if (isTxHash(value)) return transactionRisk(txHash(value));
  if (isPublicKey(value)) return walletRisk(publicKey(value));
  throw new Error("Enter a Stellar public key or a transaction hash.");
}

async function walletRisk(accountId: string): Promise<RiskReport> {
  const traces: RiskTrace[] = [{ hash: accountId, url: accountUrl(accountId), label: "Account on Stellar Expert" }];
  try {
    const account = await withHorizonRetry(() => horizon().loadAccount(accountId));
    const [payments, oldest] = await withHorizonRetry(() =>
      Promise.all([
        horizon().payments().forAccount(accountId).limit(20).order("desc").call(),
        horizon().operations().forAccount(accountId).limit(1).order("asc").call(),
      ]),
    );
    const records = payments.records as Activity[];
    const first = (oldest.records as Activity[])[0];
    const balances = account.balances as BalanceLine[];
    const usdc = balances.find((balance) => balance.asset_code === usdcCode() && balance.asset_issuer === usdcIssuer());
    const native = balances.find((balance) => balance.asset_type === "native");
    const movements = records.filter((record) => record.type === "payment" || record.type.startsWith("path_payment"));
    const usdcPayments = movements.filter((record) => record.asset_code === usdcCode() && record.asset_issuer === usdcIssuer());
    const findings: RiskFinding[] = [];

    if (first?.created_at) {
      const age = Date.now() - Date.parse(first.created_at);
      const fresh = Number.isFinite(age) && age < 24 * 60 * 60 * 1000;
      const young = Number.isFinite(age) && age < 14 * 24 * 60 * 60 * 1000;
      findings.push({
        level: fresh ? "high" : young ? "watch" : "low",
        title: fresh ? "New account" : "Account age",
        detail: `Horizon's oldest operation for this account is ${first.created_at} (${ageLabel(first.created_at)}).`,
      });
    }
    if (first?.transaction_hash) {
      traces.push({ hash: first.transaction_hash, url: txUrl(first.transaction_hash), label: "Oldest operation" });
    }
    if (native) {
      findings.push({
        level: "low",
        title: "XLM balance",
        detail: `${shortAddress(accountId)} holds ${amountLabel(native.balance)} testnet XLM.`,
      });
    }
    if (!usdc) {
      findings.push({
        level: "watch",
        title: "No USDC trustline",
        detail: "This account cannot hold testnet USDC until it adds a trustline. A payment to it would fail.",
      });
    } else {
      findings.push({
        level: "low",
        title: "USDC balance",
        detail: `${shortAddress(accountId)} holds ${formatUsdc(stroops(usdc.balance))} testnet USDC.`,
      });
    }
    findings.push({
      level: usdcPayments.length === 0 ? "watch" : "low",
      title: usdcPayments.length === 0 ? "No USDC payments" : "Recent USDC payments",
      detail:
        movements.length === 0
          ? "The latest 20 operations include no payment."
          : `Horizon returned ${movements.length.toString()} recent payments, ${usdcPayments.length.toString()} of them USDC.`,
    });
    for (const movement of movements.slice(0, 3)) {
      if (!movement.transaction_hash || traces.some((trace) => trace.hash === movement.transaction_hash)) continue;
      traces.push({ hash: movement.transaction_hash, url: txUrl(movement.transaction_hash), label: "Recent payment" });
    }

    const level = overall(findings);
    return {
      subject: accountId,
      kind: "wallet",
      level,
      summary:
        level === "high"
          ? "This Stellar testnet account is new. Confirm who controls it before you pay it."
          : level === "watch"
            ? "This account is missing USDC history or a trustline. A payment can fail, and the counterparty is hard to confirm."
            : "Public history on Stellar testnet shows an established account with a USDC trustline.",
      findings,
      traces,
    };
  } catch (error) {
    if (horizonStatus(error) === 404) {
      return {
        subject: accountId,
        kind: "wallet",
        level: "high",
        summary: "This public key is not funded on Stellar testnet.",
        findings: [
          {
            level: "high",
            title: "Account not found",
            detail: "Horizon has no account for this key. Friendbot can create one. Pactvest does not block the key.",
          },
        ],
        traces,
      };
    }
    throw new Error("Stellar Horizon was slow or unavailable. Wait a moment and read again.");
  }
}

async function transactionRisk(hash: string): Promise<RiskReport> {
  try {
    const [tx, ops] = await withHorizonRetry(() =>
      Promise.all([
        horizon().transactions().transaction(hash).call(),
        horizon().operations().forTransaction(hash).limit(10).call(),
      ]),
    );
    const payment = ops.records.find((record) => record.type === "payment");
    const findings: RiskFinding[] = [];
    if (!tx.successful) {
      findings.push({
        level: "high",
        title: "Transaction failed",
        detail: "Stellar testnet did not apply this transaction. Do not treat it as payment.",
      });
    } else if (payment && payment.type === "payment" && payment.asset_code === usdcAsset().getCode()) {
      findings.push({
        level: "low",
        title: "USDC payment",
        detail: `${amountLabel(payment.amount)} USDC moved from ${shortAddress(payment.from)} to ${shortAddress(payment.to)}.`,
      });
    } else if (tx.successful) {
      findings.push({
        level: "watch",
        title: "Not a USDC payment",
        detail: "The transaction succeeded, and Pactvest did not find a USDC payment in its operations.",
      });
    }
    const level = overall(findings);
    return {
      subject: hash,
      kind: "transaction",
      level,
      summary:
        level === "high"
          ? "This transaction did not complete. Read the findings before you treat it as payment."
          : level === "watch"
            ? "This transaction is on Stellar testnet. Confirm the counterparty before you rely on it."
            : "This transaction succeeded and includes a USDC payment.",
      findings,
      traces: [
        { hash, url: txUrl(hash), label: "Transaction on Stellar Expert" },
        { hash: tx.source_account, url: accountUrl(tx.source_account), label: "Source account" },
      ],
    };
  } catch (error) {
    if (horizonStatus(error) === 404) throw new Error("That transaction is not on Stellar testnet.");
    throw new Error("Stellar Horizon was slow or unavailable. Wait a moment and read again.");
  }
}
