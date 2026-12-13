import { chosenEmail, contactFor, partyLabel } from "@/lib/contacts";
import { sendMail } from "@/lib/mail";
import { prisma } from "@/lib/prisma";
import { confirmTransaction } from "@/lib/tx-confirm";
import { formatUsdc } from "@/lib/usdc";
import { formatXlm } from "@/lib/xlm";

export async function sendPaymentReceipt(input: {
  txHash: string;
  senderEmail?: string;
  recipientEmail?: string;
  origin: string;
  resend?: boolean;
  automatic?: boolean;
}): Promise<{ sent: boolean; already: boolean; needsEmail: boolean }> {
  const confirmed = await confirmTransaction(input.txHash);
  if (!confirmed.found || !confirmed.success || confirmed.amount === null || !confirmed.asset || !confirmed.from || !confirmed.to) {
    throw new Error("The receipt is sent after the transaction completes.");
  }

  const saved = await prisma.paymentRecord.findUnique({ where: { txHash: confirmed.hash } });
  if (input.automatic && !saved?.senderEmail && !saved?.recipientEmail) {
    return { sent: false, already: false, needsEmail: true };
  }
  if (saved?.receiptSentAt && !input.resend) return { sent: true, already: true, needsEmail: false };

  const [senderContact, recipientContact] = await Promise.all([contactFor(confirmed.from), contactFor(confirmed.to)]);
  const senderEmail = chosenEmail(input.senderEmail ?? "", saved?.senderEmail || (input.automatic ? "" : senderContact.email));
  const recipientEmail = chosenEmail(input.recipientEmail ?? "", saved?.recipientEmail || (input.automatic ? "" : recipientContact.email));
  if (!senderEmail && !recipientEmail) return { sent: false, already: false, needsEmail: true };

  if (saved && !input.resend) {
    const claim = await prisma.paymentRecord.updateMany({
      where: { txHash: confirmed.hash, receiptSentAt: null },
      data: {
        senderEmail: senderEmail || saved.senderEmail,
        recipientEmail: recipientEmail || saved.recipientEmail,
        receiptSentAt: new Date(),
      },
    });
    if (claim.count === 0) return { sent: true, already: true, needsEmail: false };
  }

  const amount = confirmed.asset === "XLM" ? formatXlm(confirmed.amount) : formatUsdc(confirmed.amount);
  const noteLine = confirmed.note ? `\n\nNote: ${confirmed.note}` : "";
  const txLink = `${input.origin}/tx/${confirmed.hash}`;
  const textFor = (lead: string) => `${lead}${noteLine}\n\nTransaction ${txLink}\nThis receipt was sent because the payment is complete on Stellar testnet.`;
  const [senderMailed, recipientMailed] = await Promise.all([
    sendMail({
      to: senderEmail,
      subject: `Receipt: you sent ${amount} ${confirmed.asset}`,
      text: textFor(`You sent ${amount} ${confirmed.asset} to ${partyLabel(recipientContact.name, confirmed.to)}.`),
    }),
    sendMail({
      to: recipientEmail,
      subject: `Receipt: you received ${amount} ${confirmed.asset}`,
      text: textFor(`${partyLabel(senderContact.name, confirmed.from)} sent you ${amount} ${confirmed.asset} on Pactvest.`),
    }),
  ]);
  if (!senderMailed && !recipientMailed) {
    if (saved && !input.resend) {
      await prisma.paymentRecord.update({ where: { txHash: confirmed.hash }, data: { receiptSentAt: null } });
    }
    throw new Error("The receipt could not be emailed. Check the address and try again.");
  }

  if (saved && input.resend) {
    await prisma.paymentRecord.update({
      where: { txHash: confirmed.hash },
      data: {
        senderEmail: senderEmail || saved.senderEmail,
        recipientEmail: recipientEmail || saved.recipientEmail,
        receiptSentAt: new Date(),
      },
    });
  }
  return { sent: true, already: false, needsEmail: false };
}
