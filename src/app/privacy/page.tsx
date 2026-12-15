import type { Metadata } from "next";
import { InfoPage, InfoSection } from "@/components/info-page";

export const metadata: Metadata = {
  title: "Privacy · Pactvest",
  description: "What Pactvest stores, what is public on Stellar, and what is sent to AI or mail providers.",
};

export default function PrivacyPage() {
  return (
    <InfoPage eyebrow="Pactvest" title="Privacy">
      <p>Effective 16 December 2026. This notice describes the Pactvest MVP v0.1 app you are using on Stellar testnet.</p>
      <InfoSection title="Wallet">
        <p>
          You connect a Stellar wallet in your browser. Pactvest does not receive your seed phrase or private key. It cannot move USDC or XLM
          without a transaction you sign. The app reads your public address and testnet balances so it can show them and prepare payments for
          you to approve.
        </p>
      </InfoSection>
      <InfoSection title="What we store">
        <p>
          Agreement text is stored off-chain so the app can show it later. That includes the title, summary, milestone text, amounts, the
          asset (USDC or XLM), the client and freelancer addresses, evidence you submit, and any AI review of that evidence.
        </p>
        <p>
          Pay stores a receipt after a successful transfer: the wallets, the amount, the asset, your note, and the transaction hash. Verify
          stores the criteria, the evidence, and the review. Risk stores the account or transaction you asked about and the reading that came
          back. A used signature nonce is stored so the same signed request cannot be replayed. Profile name and email are optional and stay
          beside your wallet.
        </p>
        <p>
          In this deployment those records live in a Postgres database operated for the app (for example Neon). Hosting for the app itself may
          run on Vercel. The operator of the deployment controls that storage.
        </p>
      </InfoSection>
      <InfoSection title="What is public">
        <p>
          A milestone release and a Pay transfer are Stellar testnet payments. Those transactions, addresses, amounts, and assets are public
          on the network and can be opened in explorers such as Stellar Expert. Agreement text, evidence, names, and emails stay in this
          app’s database; they are not written into the Stellar transaction.
        </p>
        <p>
          In v0.1, when Soroban escrow is configured, the client locks funds in the on-chain contract until they sign a release or refund. Pactvest is not a custodian of those assets and has no
          admin key that can move them.
        </p>
      </InfoSection>
      <InfoSection title="Name and email">
        <p>
          A wallet can save a name and an email. A pact can also store the names and emails the client entered for both parties. Those stay
          off-chain. Anyone who can open the pact in this app can read them, the same way they can read the agreement text.
        </p>
        <p>
          If the operator configures a mail provider (for example Resend), both parties may be emailed when a milestone is released or when a
          Pay transfer completes. The freelancer may also be emailed when they are named on a pact, the client when evidence is submitted, and
          the freelancer when the client declines. The message may carry the amount, a link to the pact or Pay receipt, and the transaction
          hash when one exists. Addresses come from the profile, the pact, or the emails entered for that payment. Connecting the assigned
          wallet is still required to act. If no mail provider is configured, the name and email stay stored and no message is sent.
        </p>
      </InfoSection>
      <InfoSection title="AI provider">
        <p>
          If the operator has configured an AI key, the deal description and the evidence text are sent to that model provider so it can
          structure milestones or review a delivery. That review is advisory only; it never releases funds. If no key is configured, those
          requests stay in the app and automated review is unavailable.
        </p>
      </InfoSection>
      <InfoSection title="API">
        <p>
          The same records are available over HTTP at the routes listed on the API page and in the developer docs. A read does not require a
          signature. Reputation responses leave out email. Writes still require the wallet signature of the party who is allowed to act, or a
          confirmed transaction when money has already moved.
        </p>
      </InfoSection>
      <InfoSection title="Other services">
        <p>
          Account and transaction reads go through Horizon on Stellar testnet. Faucet links leave Pactvest and are run by their own operators.
          Optional Neon realtime or function features, when enabled, only support app health and live activity surfaces; they do not move
          funds. We do not sell personal information.
        </p>
      </InfoSection>
      <InfoSection title="Retention">
        <p>
          Off-chain records stay until the operator of this deployment deletes them. On-chain records cannot be deleted. This testnet app does
          not publish a support inbox; ask the operator of the deployment you are using if you want a stored agreement or profile removed.
        </p>
      </InfoSection>
    </InfoPage>
  );
}
