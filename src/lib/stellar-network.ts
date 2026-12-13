const SOURCE = "https://chainspect.app/chain/stellar/__data.json";

export function readChainspectTotal(payload: { nodes?: { data?: unknown[] }[] }): number | null {
  const lists = (payload.nodes ?? []).flatMap((node) => (node && Array.isArray(node.data) ? [node.data] : []));
  for (const data of lists) {
    const chain = data.find((item) => !!item && typeof item === "object" && "totalTxns" in item) as { totalTxns?: number } | undefined;
    if (!chain || typeof chain.totalTxns !== "number") continue;
    const pointed = data[chain.totalTxns];
    if (typeof pointed === "number" && pointed > 1_000_000) return pointed;
    if (pointed && typeof pointed === "object" && "value" in pointed) {
      const valueIndex = (pointed as { value?: unknown }).value;
      if (typeof valueIndex === "number") {
        const value = data[valueIndex];
        if (typeof value === "number" && value > 1_000_000) return value;
      }
    }
  }
  return null;
}

export function formatTransactionTotal(value: number): string {
  if (value >= 1_000_000_000) return `${(value / 1_000_000_000).toFixed(1)}B`;
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  return value.toLocaleString("en-US");
}

export async function stellarTransactionTotal(): Promise<string | null> {
  try {
    const response = await fetch(SOURCE, { next: { revalidate: 3600 } });
    if (!response.ok) return null;
    const total = readChainspectTotal((await response.json()) as { nodes?: { data?: unknown[] }[] });
    return total === null ? null : formatTransactionTotal(total);
  } catch {
    return null;
  }
}
