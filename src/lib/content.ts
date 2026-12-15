export const products = [
  {
    name: "Pactvest Pacts",
    detail: "Milestones locked in Soroban, released by the client",
    available: true,
    href: "/app",
  },
  {
    name: "Pactvest Pay",
    detail: "Send USDC or XLM with a stored receipt",
    available: true,
    href: "/pay",
  },
  {
    name: "Pactvest Verify",
    detail: "Check a deliverable against the criteria",
    available: true,
    href: "/verify",
  },
  {
    name: "Pactvest Risk",
    detail: "Read a wallet or a transaction before you pay",
    available: true,
    href: "/risk",
  },
  {
    name: "Pactvest Reputation",
    detail: "A public record of completed releases",
    available: true,
    href: "/reputation",
  },
  {
    name: "Pactvest API",
    detail: "Call pacts, pay, verify, agent, risk, and reputation",
    available: true,
    href: "/api",
  },
] as const;

export const flow = [
  { step: "01", title: "Agreement", detail: "The client describes the work" },
  { step: "02", title: "Structure", detail: "AI or the client shapes milestones" },
  { step: "03", title: "Milestones", detail: "Each milestone has acceptance criteria" },
  { step: "04", title: "Sign", detail: "The client confirms the pact" },
  { step: "05", title: "Lock", detail: "Client funds lock in Soroban escrow" },
  { step: "06", title: "Submit", detail: "The freelancer posts evidence" },
  { step: "07", title: "Advise", detail: "Optional AI review. Never moves money." },
  { step: "08", title: "Decide", detail: "Accept, refund, or open a one-hour dispute" },
  { step: "09", title: "Release", detail: "Client signs the Soroban release or refund" },
  { step: "10", title: "Receipt", detail: "Hash stored; reputation updates on Stellar" },
] as const;
