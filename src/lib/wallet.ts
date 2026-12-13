import { prisma } from "@/lib/prisma";
import { appleWalletConfig } from "@/lib/apple-wallet";
import { sendPassPushes } from "@/lib/apns";

/**
 * Mise à jour des cartes Wallet après un changement (tampon, récompense, message du salon).
 *
 * - Apple Wallet : notification APNs vide aux iPhone qui ont ajouté la carte ; l'iPhone
 *   retélécharge le pass via le web service (/api/wallet/apple/v1/...), en se basant sur
 *   LoyaltyCard.updatedAt et LoyaltyProgram.updatedAt.
 * - Google Wallet : pas encore branché (LoyaltyObject à mettre à jour via l'API Google Wallet).
 *
 * N'échoue jamais : une erreur Wallet ne doit pas bloquer un tampon.
 */
export async function pushWalletUpdate(cardId: string): Promise<void> {
  await pushToRegistrations({ cardId });
}

/** Toutes les cartes (message du salon, changement des règles du programme). */
export async function pushWalletUpdateAll(): Promise<{ sent: number }> {
  return pushToRegistrations({});
}

async function pushToRegistrations(where: { cardId?: string }): Promise<{ sent: number }> {
  const config = appleWalletConfig();
  if (!config) return { sent: 0 };
  try {
    const registrations = await prisma.appleWalletRegistration.findMany({ where, select: { pushToken: true } });
    if (registrations.length === 0) return { sent: 0 };
    const { sent, invalid } = await sendPassPushes(
      registrations.map((r) => r.pushToken),
      config,
    );
    if (invalid.length > 0) {
      await prisma.appleWalletRegistration.deleteMany({ where: { pushToken: { in: invalid } } });
    }
    return { sent };
  } catch (err) {
    console.error("[wallet] mise à jour impossible", err);
    return { sent: 0 };
  }
}
