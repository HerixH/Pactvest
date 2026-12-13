CREATE TABLE "Activity" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "kind" TEXT NOT NULL,
    "pactId" INTEGER,
    "wallet" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "txHash" TEXT NOT NULL DEFAULT '',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO "Activity" ("kind", "pactId", "wallet", "summary", "txHash", "createdAt")
SELECT 'pact.opened', "id", "client", "title", '', "createdAt" FROM "PactRecord";

INSERT INTO "Activity" ("kind", "pactId", "wallet", "summary", "txHash", "createdAt")
SELECT 'payment.sent', NULL, "sender", CASE WHEN "note" = '' THEN 'Payment' ELSE "note" END, "txHash", "createdAt" FROM "PaymentRecord";
