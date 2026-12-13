-- AlterTable
ALTER TABLE "LoyaltyProgram" ADD COLUMN     "walletMessage" TEXT,
ADD COLUMN     "walletMessageAt" TIMESTAMPTZ(3);

-- AlterTable
ALTER TABLE "LoyaltyCard" ADD COLUMN     "appleAuthToken" TEXT;

-- CreateTable
CREATE TABLE "AppleWalletRegistration" (
    "id" TEXT NOT NULL,
    "deviceLibraryId" TEXT NOT NULL,
    "pushToken" TEXT NOT NULL,
    "cardId" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "AppleWalletRegistration_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AppleWalletRegistration_cardId_idx" ON "AppleWalletRegistration"("cardId");

-- CreateIndex
CREATE UNIQUE INDEX "AppleWalletRegistration_deviceLibraryId_cardId_key" ON "AppleWalletRegistration"("deviceLibraryId", "cardId");

-- CreateIndex
CREATE UNIQUE INDEX "LoyaltyCard_appleAuthToken_key" ON "LoyaltyCard"("appleAuthToken");

-- AddForeignKey
ALTER TABLE "AppleWalletRegistration" ADD CONSTRAINT "AppleWalletRegistration_cardId_fkey" FOREIGN KEY ("cardId") REFERENCES "LoyaltyCard"("id") ON DELETE CASCADE ON UPDATE CASCADE;

