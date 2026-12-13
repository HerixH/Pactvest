export function partyOpen(statuses: ReadonlyArray<bigint | number> | undefined, role: "client" | "freelancer"): boolean {
  if (!statuses) return false;
  const waiting = role === "freelancer" ? 1 : 2;
  return statuses.some((status) => Number(status) === waiting);
}

export function duty(status: number, isClient: boolean, isFreelancer: boolean): string | null {
  if (isFreelancer && status === 1) return "Submit evidence for this milestone.";
  if (isClient && status === 2) return "Pactvest is asking if this was delivered. Agree to release payment.";
  if (isClient && status === 1) return "You can release this milestone now, or wait for the freelancer to deliver.";
  if (isFreelancer && status === 2) return "Waiting for the client to release payment.";
  if ((isClient || isFreelancer) && status === 5) return "Agree within the hour, or this milestone returns to the client.";
  return null;
}
