"use client";

import { useEffect, useState } from "react";
import { WaitingLabel } from "@/components/mark";
import { Button, Field } from "@/components/ui";
import { postJson } from "@/lib/client-api";
import { errorText } from "@/lib/errors";
import { isEmail } from "@/lib/format";

type ReceiptResult = { sent: boolean; already: boolean; needsEmail: boolean };

export function ReceiptActions({ hash }: { hash: string }) {
  const [sent, setSent] = useState(false);
  const [ask, setAsk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [senderEmail, setSenderEmail] = useState("");
  const [recipientEmail, setRecipientEmail] = useState("");

  useEffect(() => {
    let live = true;
    postJson<ReceiptResult>("/api/pay/receipt", { txHash: hash, automatic: true })
      .then((result) => {
        if (!live) return;
        if (result.sent) {
          setSent(true);
          setNotice("Receipt sent.");
        }
      })
      .catch((error) => {
        if (live) setNotice(errorText(error));
      });
    return () => {
      live = false;
    };
  }, [hash]);

  async function send() {
    if (!isEmail(senderEmail.trim().toLowerCase()) || !isEmail(recipientEmail.trim().toLowerCase())) {
      setNotice("Enter a valid email, or leave it blank.");
      return;
    }
    if (!senderEmail.trim() && !recipientEmail.trim()) {
      setNotice("Enter an email to send the receipt.");
      return;
    }
    setBusy(true);
    setNotice("");
    try {
      const result = await postJson<ReceiptResult>("/api/pay/receipt", {
        txHash: hash,
        senderEmail: senderEmail.trim().toLowerCase(),
        recipientEmail: recipientEmail.trim().toLowerCase(),
        resend: sent,
      });
      if (result.needsEmail) {
        setAsk(true);
        setNotice("Enter an email to send the receipt.");
        return;
      }
      setSent(true);
      setAsk(false);
      setNotice("Receipt sent.");
    } catch (error) {
      setNotice(errorText(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="no-print mt-6">
      <div className="flex flex-wrap gap-3">
        <Button type="button" onClick={() => window.print()}>
          Print receipt
        </Button>
        <Button type="button" variant="ghost" disabled={busy} onClick={() => setAsk(true)}>
          {sent ? "Send receipt again" : "Send receipt"}
        </Button>
      </div>
      {ask ? (
        <div className="mt-4 grid gap-4">
          <Field label="Your email" value={senderEmail} type="email" placeholder="you@example.com" onChange={(event) => setSenderEmail(event.target.value)} />
          <Field label="Recipient email" value={recipientEmail} type="email" placeholder="them@example.com" onChange={(event) => setRecipientEmail(event.target.value)} />
          <Button type="button" disabled={busy} onClick={() => void send()}>
            {busy ? <WaitingLabel>Sending receipt…</WaitingLabel> : "Send receipt"}
          </Button>
        </div>
      ) : null}
      {notice ? <p className="mt-3 text-sm text-zinc-300">{notice}</p> : null}
    </div>
  );
}
