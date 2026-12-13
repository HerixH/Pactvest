export const products = [
  {
    name: "Pactvest Escrow",
    detail: "Freelancer and client protection",
    available: true,
    href: "/app",
  },
  {
    name: "Pactvest Pay",
    detail: "Send USDC or XLM",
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
    detail: "Call escrow, pay, verify, risk, and reputation from your product",
    available: true,
    href: "/api",
  },
] as const;

export const flow = [
  { step: "01", title: "Agreement", detail: "The client describes the work" },
  { step: "02", title: "Structure", detail: "AI breaks the deal into milestones" },
  { step: "03", title: "Milestones", detail: "Each milestone has an acceptance test" },
  { step: "04", title: "Sign", detail: "The client signs the agreement" },
  { step: "05", title: "Submit", detail: "The freelancer delivers evidence" },
  { step: "06", title: "Ask", detail: "Pactvest asks if the work was delivered" },
  { step: "07", title: "Agree", detail: "The client agrees, and the wallet releases" },
  { step: "08", title: "Pay", detail: "The client wallet sends that milestone" },
  { step: "09", title: "Reputation", detail: "Completed payments settle on Stellar" },
] as const;
