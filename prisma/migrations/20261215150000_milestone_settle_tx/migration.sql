-- AlterTable
ALTER TABLE "MilestoneRecord" ADD COLUMN IF NOT EXISTS "settleTxHash" TEXT NOT NULL DEFAULT '';
