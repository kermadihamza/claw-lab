import { prisma } from "@/lib/prisma";
import { appleAuthMatches, appleWalletConfig } from "@/lib/apple-wallet";

/**
 * Outils communs du web service Apple Wallet (spécification « Wallet Passes web service »).
 * L'iPhone s'authentifie avec l'en-tête « Authorization: ApplePass <authenticationToken du pass> ».
 */
export async function authorizedCard(req: Request, passTypeId: string, serial: string) {
  const config = appleWalletConfig();
  if (!config || passTypeId !== config.passTypeId) return null;
  const card = await prisma.loyaltyCard.findUnique({
    where: { id: serial },
    select: { id: true, appleAuthToken: true, updatedAt: true },
  });
  if (!card || !appleAuthMatches(req.headers.get("authorization"), card.appleAuthToken)) return null;
  return card;
}

export const noStore = { "Cache-Control": "no-store" };
