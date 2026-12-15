import type { Metadata } from "next";
import { InfoPage, InfoSection } from "@/components/info-page";

export const metadata: Metadata = {
  title: "About · Pactvest",
  description: "What Pactvest is, and what the v0.1 escrow does.",
};

export default function AboutPage() {
  return (
    <InfoPage eyebrow="Pactvest" title="About">
      <InfoSection title="What it is">
        <p>
          Pactvest is trust infrastructure for digital commerce. It protects a digital agreement by combining an AI reading of the deal with
          escrow and settlement on a blockchain.
        </p>
        <p>
          The first product is freelancer escrow. A client and a freelancer agree milestones. The freelancer submits
          evidence. The client decides whether to pay that milestone from their Stellar wallet.
        </p>
      </InfoSection>
      <InfoSection title="What the AI does">
        <p>
          The model can turn a description into milestones and can review submitted evidence against the acceptance criteria. That review is
          shown to the parties. It never releases, refunds, or freezes funds.
        </p>
      </InfoSection>
      <InfoSection title="What v0.1 includes">
        <p>
          Pactvest MVP v0.1 runs on Stellar testnet. A pact has a client, a freelancer, and up to ten milestones. The client locks USDC
          or XLM in a Soroban escrow, then signs release or refund. A milestone can be submitted, paid by the client, cancelled by the client before submission, or
          disputed by either party.
        </p>
        <p>A dispute gives both parties one hour to agree. If they do not, the milestone returns to the client. Nothing leaves that wallet, and no admin key can move it.</p>
      </InfoSection>
      <InfoSection title="Pay, Verify, Risk, and Reputation">
        <p>
          Pay sends testnet USDC from the connected wallet and stores a receipt. Verify checks a deliverable against criteria. Risk reads a
          account or a transaction on Stellar testnet, including recent activity that is not a Pactvest pact. Reputation is a public card: the count and volume of milestones paid to a
          wallet, plus the pact counts around it. None of these move funds except Pay, and Pay only moves what the wallet signs.
        </p>
        <p>
          The API is the same set of HTTP routes the app uses. Another product can read reputation, pacts, and receipts, and can write only with
          the wallet signature of the party who is allowed to act.
        </p>
      </InfoSection>
    </InfoPage>
  );
}
