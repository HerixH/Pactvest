ALTER TABLE "PaymentRecord" ADD COLUMN "senderEmail" TEXT NOT NULL DEFAULT '';
ALTER TABLE "PaymentRecord" ADD COLUMN "recipientEmail" TEXT NOT NULL DEFAULT '';
ALTER TABLE "PaymentRecord" ADD COLUMN "receiptSentAt" DATETIME;
