/** Escrow columns on PactRecord (avoids stale Prisma client types in the IDE). */
export type PactEscrowFields = {
  escrowPactId: string;
  fundTxHash: string;
};

export function withEscrowFields<T extends object>(pact: T): T & PactEscrowFields {
  const row = pact as T & Partial<PactEscrowFields>;
  return {
    ...row,
    escrowPactId: typeof row.escrowPactId === "string" ? row.escrowPactId : "",
    fundTxHash: typeof row.fundTxHash === "string" ? row.fundTxHash : "",
  };
}
