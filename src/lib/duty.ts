export function partyOpen(statuses: ReadonlyArray<bigint | number> | undefined, role: "client" | "freelancer"): boolean {
  if (!statuses) return false;
  const waiting = role === "freelancer" ? 1 : 2;
  return statuses.some((status) => Number(status) === waiting);
}

export function duty(status: number, isClient: boolean, isFreelancer: boolean): string | null {
  if (isClient && status === 0) return "Lock funds in the Soroban escrow so this pact is funded on-chain.";
  if (isFreelancer && status === 0) return "Waiting for the client to lock funds in escrow.";
  if (isFreelancer && status === 1) return "Submit evidence for this milestone.";
  if (isClient && status === 1) return "Waiting for the freelancer to submit evidence, or you can release now.";
  if (isClient && status === 2) return "Evidence is in. Accept and release, or decline and dispute.";
  if (isFreelancer && status === 2) return "Waiting for the client to accept and release payment.";
  if ((isClient || isFreelancer) && status === 5) return "Dispute open. Vote, then wait for the other party to match.";
  return null;
}
