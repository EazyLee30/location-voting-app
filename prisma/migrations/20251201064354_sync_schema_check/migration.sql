-- AlterTable
ALTER TABLE "Vote" ADD COLUMN "deviceHash" TEXT;

-- CreateIndex
CREATE INDEX "Vote_pollId_userIp_idx" ON "Vote"("pollId", "userIp");

-- CreateIndex
CREATE INDEX "Vote_pollId_deviceHash_idx" ON "Vote"("pollId", "deviceHash");
