import { toString as qrToString } from "qrcode";
import { TxReceiptGate, type ReceiptView } from "@/components/tx-receipt-gate";
import { confirmTransaction } from "@/lib/tx-confirm";

export const dynamic = "force-dynamic";

export default async function TransactionPage({ params }: { params: Promise<{ hash: string }> }) {
  const { hash } = await params;
  const result = await confirmTransaction(decodeURIComponent(hash));
  const explorer = result.found && isExplorerHash(result.hash) ? `https://stellar.expert/explorer/testnet/tx/${result.hash}` : "";
  const qr = explorer ? await receiptQr(explorer) : "";

  const receipt: ReceiptView = result.found
    ? {
        found: true,
        hash: result.hash,
        success: result.success,
        title: result.title,
        detail: result.detail,
        from: result.from,
        to: result.to,
        amount: result.amount !== null ? result.amount.toString() : null,
        asset: result.asset,
        note: result.note,
        when: result.when,
        explorer,
        qr,
      }
    : {
        found: false,
        hash: result.hash,
        success: false,
        title: "",
        detail: "",
        from: null,
        to: null,
        amount: null,
        asset: null,
        note: "",
        when: "",
        reason: result.reason,
        explorer: "",
        qr: "",
      };

  return <TxReceiptGate receipt={receipt} />;
}

function isExplorerHash(value: string): boolean {
  return /^[0-9a-fA-F]{64}$/.test(value);
}

async function receiptQr(value: string): Promise<string> {
  const svg = await qrToString(value, {
    type: "svg",
    margin: 1,
    width: 148,
    errorCorrectionLevel: "M",
    color: { dark: "#161811", light: "#ffffff" },
  });
  return svg.replace("<svg ", '<svg class="h-24 w-24" aria-hidden="true" ');
}
