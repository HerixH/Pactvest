# Pactvest — Non-custodial Stellar escrow for freelance work

**Pactvest** locks milestone funds in a **Soroban** escrow on **Stellar testnet**. Clients and freelancers run the deal in-app. Optional AI can review evidence, but it **never moves money**. Only a **client wallet signature** releases or refunds escrow.

**Live:** https://pactvest.vercel.app

**Repo:** https://github.com/HerixH/Pactvest

**Escrow:** https://stellar.expert/explorer/testnet/contract/CD5VI6KX43KFOCRXTRRPZQXFAY67F7CLAFDUQXEBYD2QGWYKY2WYHLLG

![Pactvest on Stellar](https://raw.githubusercontent.com/HerixH/Pactvest/main/docs/dorahacks-images/hero-banner.png)

---

## The problem

Freelance work still fails on trust:

- Clients fear paying for work that never ships
- Freelancers fear shipping and never getting paid
- Platform escrow adds fees, delays, and a custodian
- AI tools that “decide” outcomes without a clear settlement path

Pactvest’s answer is settlement-first: **funds on Stellar**, judgment optional and separate.

![Traditional vault vs Pactvest Soroban escrow](https://raw.githubusercontent.com/HerixH/Pactvest/main/docs/dorahacks-images/vs-traditional.png)

*Traditional platforms hold funds. Pactvest locks them in Soroban until the client signs.*

---

## Two lanes

Gray = advice. Lime = money. AI never pays.

![Judgment vs settlement](https://raw.githubusercontent.com/HerixH/Pactvest/main/docs/dorahacks-images/judgment-settlement.png)

*Judgment can advise. Settlement is Soroban + client wallet signatures.*

### Where the money sits

![Client funds Soroban escrow then release or refund](https://raw.githubusercontent.com/HerixH/Pactvest/main/docs/dorahacks-images/wallet-holds.png)

*Client wallet → Soroban escrow → freelancer (release) or client (refund).*

---

## How it works

![How a pact moves](https://raw.githubusercontent.com/HerixH/Pactvest/main/docs/dorahacks-images/pact-orbit.png)

*Lime steps touch money (lock, release/refund). Gray steps are agreement and advice only.*

1. **Agree** — Client and freelancer set milestones and acceptance criteria
2. **Lock** — Client funds USDC or XLM into the Pactvest Soroban contract
3. **Submit** — Freelancer posts evidence
4. **Review (optional)** — AI can check evidence against criteria; it cannot release funds
5. **Decide** — Accept, refund, or open a one-hour dispute (both sides must match votes)
6. **Release / refund** — Client signs the Soroban invoke (Freighter, Lobstr, or Wallets Kit)
7. **Receipt** — Tx hash stored; open in-app and on Stellar Expert

**Settlement rule:** Pactvest prepares the XDR → the client wallet signs → Soroban settles → the app stores the receipt. If the wallet refuses, nothing moves.

### Milestone states

0 Unlocked → 1 Funded → 2 Submitted → 3 Released · 4 Refunded · 5 Disputed

![Milestone lifecycle](https://raw.githubusercontent.com/HerixH/Pactvest/main/docs/dorahacks-images/milestone-lifecycle.png)

---

## Release sequence (critical path)

The only path that pays the freelancer from escrow.

![Release sequence](https://raw.githubusercontent.com/HerixH/Pactvest/main/docs/dorahacks-images/release-sequence.png)

*Client → Pactvest → Wallet → Soroban → DB. Follow the numbered arrows.*

---

## Who it is for

![Roles](https://raw.githubusercontent.com/HerixH/Pactvest/main/docs/dorahacks-images/roles.png)

| Audience | What they get |
| --- | --- |
| **Clients** | Milestone deals, evidence review, Soroban lock, wallet-signed release/refund |
| **Freelancers** | Clear criteria, submit evidence, dispute votes, reputation from releases |
| **Builders** | Same HTTP API the UI uses |

---

## Products

![Product constellation](https://raw.githubusercontent.com/HerixH/Pactvest/main/docs/dorahacks-images/product-constellation.png)

| Product | Role | Moves pact escrow? |
| --- | --- | --- |
| **Pacts** | Milestone escrow: fund, submit, dispute, release, refund | Yes, when the client signs |
| **Pay** | Direct USDC/XLM with stored receipts | Separate payment |
| **Verify** | Criteria vs evidence checks | No |
| **Risk** | Horizon wallet/tx readings | No |
| **Reputation** | Public record of completed releases | No |
| **Agent** | Separate x402 paid advice | No |
| **API** | Same routes as the UI | Only fund / release / refund / Pay |

---

## System map

![System map](https://raw.githubusercontent.com/HerixH/Pactvest/main/docs/dorahacks-images/system-map.png)

**Stack:** Next.js · React · Prisma · Neon Postgres · Stellar SDK + Wallets Kit · Soroban (Rust) · optional OpenAI · x402 · Vercel

---

## Verify on Stellar

Do not trust screenshots alone.

![Verify path](https://raw.githubusercontent.com/HerixH/Pactvest/main/docs/dorahacks-images/verify-path.png)

1. Open https://pactvest.vercel.app
2. Connect a Stellar **testnet** wallet
3. Create a pact → lock escrow → submit evidence → client release
4. Open `/tx/<hash>` and confirm on Stellar Expert

**Horizon:** https://horizon-testnet.stellar.org

**Test USDC issuer (Circle):** GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5

---

## Why this fits Stellar Full Orbit

- Real **Soroban** escrow on testnet (lock / release / refund), not a simulated vault
- Non-custodial: no admin key can move escrow
- End-to-end wallet UX on Stellar testnet
- Optional AI and x402 as **extra layers**, not the settlement path
- Judges can verify: live app + contract explorer + open source repo

### Honest scope

Testnet MVP. Escrow is unaudited. Test assets have no cash value. Do not send mainnet funds.
