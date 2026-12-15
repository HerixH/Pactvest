-- CreateTable
CREATE TABLE "PactRecord" (
    "id" INTEGER NOT NULL,
    "client" TEXT NOT NULL,
    "freelancer" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "termsHash" TEXT NOT NULL,
    "clientName" TEXT NOT NULL DEFAULT '',
    "clientEmail" TEXT NOT NULL DEFAULT '',
    "freelancerName" TEXT NOT NULL DEFAULT '',
    "freelancerEmail" TEXT NOT NULL DEFAULT '',
    "asset" TEXT NOT NULL DEFAULT 'USDC',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PactRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Profile" (
    "wallet" TEXT NOT NULL,
    "name" TEXT NOT NULL DEFAULT '',
    "email" TEXT NOT NULL DEFAULT '',
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Profile_pkey" PRIMARY KEY ("wallet")
);

-- CreateTable
CREATE TABLE "MilestoneRecord" (
    "id" SERIAL NOT NULL,
    "pactId" INTEGER NOT NULL,
    "index" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "criteria" TEXT NOT NULL,
    "amount" TEXT NOT NULL,
    "status" INTEGER NOT NULL DEFAULT 1,
    "evidenceText" TEXT,
    "evidenceHash" TEXT,
    "aiReview" TEXT,
    "disputedAt" TIMESTAMP(3),
    "clientResolution" TEXT NOT NULL DEFAULT '',
    "freelancerResolution" TEXT NOT NULL DEFAULT '',

    CONSTRAINT "MilestoneRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UsedSignature" (
    "signature" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "UsedSignature_pkey" PRIMARY KEY ("signature")
);

-- CreateTable
CREATE TABLE "PaymentRecord" (
    "id" SERIAL NOT NULL,
    "sender" TEXT NOT NULL,
    "recipient" TEXT NOT NULL,
    "amount" TEXT NOT NULL,
    "asset" TEXT NOT NULL DEFAULT 'USDC',
    "note" TEXT NOT NULL DEFAULT '',
    "txHash" TEXT NOT NULL,
    "senderEmail" TEXT NOT NULL DEFAULT '',
    "recipientEmail" TEXT NOT NULL DEFAULT '',
    "receiptSentAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PaymentRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VerificationRecord" (
    "id" SERIAL NOT NULL,
    "wallet" TEXT NOT NULL,
    "title" TEXT NOT NULL DEFAULT '',
    "criteria" TEXT NOT NULL,
    "evidence" TEXT NOT NULL,
    "review" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VerificationRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RiskRecord" (
    "id" SERIAL NOT NULL,
    "wallet" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "report" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RiskRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Activity" (
    "id" SERIAL NOT NULL,
    "kind" TEXT NOT NULL,
    "pactId" INTEGER,
    "wallet" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "txHash" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Activity_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "MilestoneRecord_pactId_index_key" ON "MilestoneRecord"("pactId", "index");

-- CreateIndex
CREATE UNIQUE INDEX "PaymentRecord_txHash_key" ON "PaymentRecord"("txHash");

-- AddForeignKey
ALTER TABLE "MilestoneRecord" ADD CONSTRAINT "MilestoneRecord_pactId_fkey" FOREIGN KEY ("pactId") REFERENCES "PactRecord"("id") ON DELETE CASCADE ON UPDATE CASCADE;
