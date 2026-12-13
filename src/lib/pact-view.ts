export type ChainPactView = {
  client: string;
  freelancer: string;
  token: string;
  termsHash: string;
  createdAt: bigint;
  amounts: readonly bigint[];
  statuses: readonly number[];
  evidenceHashes: readonly string[];
};

export function asChainPact(value: ChainPactView): ChainPactView {
  return value;
}
