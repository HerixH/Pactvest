import { shortAddress } from "@/lib/format";
import { accountHoldings, horizon } from "@/lib/stellar";

export type NetworkTransaction = {
  hash: string;
  createdAt: string;
  successful: boolean;
  label: string;
  url: string;
  direction: "sent" | "received" | "other";
  asset: string | null;
};

type Activity = {
  type: string;
  transaction_hash?: string;
  created_at?: string;
  asset_type?: string;
  asset_code?: string;
  amount?: string;
  from?: string;
  to?: string;
  funder?: string;
  account?: string;
  starting_balance?: string;
};

export async function networkActivity(accountId: string): Promise<{
  found: boolean;
  xlm: string | null;
  usdc: string | null;
  transactions: NetworkTransaction[];
}> {
  const holdings = await accountHoldings(accountId);
  if (!holdings.found) return { found: false, xlm: null, usdc: null, transactions: [] };
  try {
    const page = await horizon().transactions().forAccount(accountId).limit(10).order("desc").call();
    const payments = await horizon().payments().forAccount(accountId).limit(20).order("desc").call();
    const byHash = new Map<string, Activity>();
    for (const record of payments.records as Activity[]) {
      if (record.transaction_hash && !byHash.has(record.transaction_hash)) byHash.set(record.transaction_hash, record);
    }
    return {
      found: true,
      xlm: holdings.xlm,
      usdc: holdings.usdcText,
      transactions: page.records.map((record) => {
        const activity = byHash.get(record.hash);
        const facts = activity
          ? activityFacts(accountId, activity)
          : {
              label: `${(record.operation_count ?? 1).toString()} operation${record.operation_count === 1 ? "" : "s"}`,
              direction: "other" as const,
              asset: null,
            };
        return {
          hash: record.hash,
          createdAt: record.created_at,
          successful: record.successful,
          url: `https://stellar.expert/explorer/testnet/tx/${record.hash}`,
          ...facts,
        };
      }),
    };
  } catch (error) {
    const status =
      typeof error === "object" && error && "response" in error
        ? (error as { response?: { status?: number } }).response?.status
        : undefined;
    if (status === 404) return { found: false, xlm: holdings.xlm, usdc: holdings.usdcText, transactions: [] };
    return { found: true, xlm: holdings.xlm, usdc: holdings.usdcText, transactions: [] };
  }
}

function activityFacts(accountId: string, record: Activity): Pick<NetworkTransaction, "label" | "direction" | "asset"> {
  if (record.type === "create_account") {
    const amount = trimAmount(record.starting_balance ?? "0");
    const incoming = record.account === accountId;
    return {
      label: incoming ? `Account created with ${amount} XLM` : `Created an account with ${amount} XLM`,
      direction: incoming ? "received" : "sent",
      asset: "XLM",
    };
  }
  const amount = trimAmount(record.amount ?? "0");
  const asset = record.asset_type === "native" ? "XLM" : record.asset_code || null;
  const outgoing = record.from === accountId || record.funder === accountId;
  const verb = outgoing ? "Sent" : "Received";
  const other = outgoing ? record.to || record.account : record.from || record.funder;
  const assetName = asset ?? "asset";
  return {
    label: other ? `${verb} ${amount} ${assetName} ${outgoing ? "to" : "from"} ${shortAddress(other)}` : `${verb} ${amount} ${assetName}`,
    direction: outgoing ? "sent" : "received",
    asset,
  };
}

function trimAmount(amount: string): string {
  const [whole, fraction = ""] = amount.split(".");
  const trimmed = fraction.replace(/0+$/, "");
  return trimmed ? `${whole}.${trimmed}` : whole;
}
