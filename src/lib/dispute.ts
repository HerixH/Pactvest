export const DISPUTE_MS = 60 * 60 * 1000;

export function disputeRemaining(openedAt: string | Date, now = Date.now()): number {
  const opened = openedAt instanceof Date ? openedAt.getTime() : new Date(openedAt).getTime();
  if (!Number.isFinite(opened)) return DISPUTE_MS;
  return Math.max(0, opened + DISPUTE_MS - now);
}
