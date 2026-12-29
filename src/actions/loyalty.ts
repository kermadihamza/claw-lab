"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin-guard";
import { checkRateLimit } from "@/lib/rate-limit";
import { sendLoyaltyCardEmail } from "@/lib/mail";
import { pushWalletUpdateAll } from "@/lib/wallet";
import {
  addStampToCard,
  cardProgress,
  cardPublicPath,
  ensureCardForClient,
  findCardByContact,
  generateCardToken,
  getCardView,
  getLoyaltyProgram,
  normalizeEmail,
  normalizePhone,
  removeStamp,
  setRewardRedeemed,
  settleAllCards,
  type LoyaltyActionResult,
} from "@/lib/loyalty";

function revalidateLoyalty(cardId?: string) {
  revalidatePath("/admin/fidelite");
  if (cardId) revalidatePath(`/admin/fidelite/${cardId}`);
  revalidatePath("/admin/reservations");
  revalidatePath("/admin/clients");
}

// ---------------------------------------------------------------------------
// Réglages du programme
// ---------------------------------------------------------------------------

const programSchema = z.object({
  active: z.boolean(),
  stampsRequired: z.coerce.number().int().min(1, "Au moins 1 tampon").max(50, "50 tampons maximum"),
  rewardLabel: z.string().trim().min(2, "Décrivez la récompense").max(120, "Récompense trop longue (120 caractères max)"),
  countRemovalServices: z.boolean(),
});

export async function updateLoyaltyProgram(input: unknown): Promise<LoyaltyActionResult> {
  await requireAdmin();
  const parsed = programSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Formulaire invalide" };

  await getLoyaltyProgram(); // crée la ligne si besoin
  await prisma.loyaltyProgram.update({ where: { id: "singleton" }, data: parsed.data });
  // Si le nombre de tampons a baissé, certaines cartes atteignent déjà la récompense.
  await settleAllCards();
  // Les règles apparaissent sur les cartes Wallet : on les met à jour (sans notification).
  await pushWalletUpdateAll();

  revalidateLoyalty();
  revalidatePath("/fidelite");
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Message sur les cartes Wallet
// ---------------------------------------------------------------------------

const walletMessageSchema = z
  .string()
  .trim()
  .min(3, "Message trop court")
  .max(180, "Message trop long (180 caractères max)");

/**
 * Envoie un message sur toutes les cartes Apple Wallet : il s'affiche au dos de la carte et en
 * notification sur l'écran verrouillé (si la cliente n'a pas coupé les notifications de la carte).
 */
export async function sendWalletMessage(
  input: unknown,
): Promise<{ ok: true; devices: number } | { ok: false; error: string }> {
  await requireAdmin();
  const parsed = walletMessageSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Message invalide" };

  await getLoyaltyProgram();
  await prisma.loyaltyProgram.update({
    where: { id: "singleton" },
    data: { walletMessage: parsed.data, walletMessageAt: new Date() },
  });
  const { sent } = await pushWalletUpdateAll();
  revalidatePath("/admin/fidelite");
  return { ok: true, devices: sent };
}

/** Retire le message du dos des cartes (sans notification). */
export async function clearWalletMessage(): Promise<LoyaltyActionResult> {
  await requireAdmin();
  await getLoyaltyProgram();
  await prisma.loyaltyProgram.update({ where: { id: "singleton" }, data: { walletMessage: null, walletMessageAt: null } });
  await pushWalletUpdateAll();
  revalidatePath("/admin/fidelite");
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Cartes
// ---------------------------------------------------------------------------

const contactSchema = z
  .object({
    name: z.string().trim().min(2, "Nom requis"),
    email: z.string().trim().email("Email invalide").optional().or(z.literal("")),
    phone: z.string().trim().optional().or(z.literal("")),
  })
  .refine((v) => !v.phone || normalizePhone(v.phone), { message: "Téléphone invalide", path: ["phone"] });

export async function createLoyaltyCard(input: unknown): Promise<{ ok: true; cardId: string } | { ok: false; error: string }> {
  await requireAdmin();
  const parsed = contactSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Formulaire invalide" };

  const card = await ensureCardForClient({
    name: parsed.data.name,
    email: parsed.data.email || null,
    phone: parsed.data.phone || null,
  });
  revalidateLoyalty(card.id);
  return { ok: true, cardId: card.id };
}

export async function updateCardContact(cardId: string, input: unknown): Promise<LoyaltyActionResult> {
  await requireAdmin();
  const parsed = contactSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Formulaire invalide" };

  const email = parsed.data.email || null;
  const emailNormalized = normalizeEmail(email);
  if (emailNormalized) {
    const other = await prisma.loyaltyCard.findUnique({ where: { emailNormalized } });
    if (other && other.id !== cardId) return { ok: false, error: "Une autre carte utilise déjà cet email." };
  }

  await prisma.loyaltyCard.update({
    where: { id: cardId },
    data: {
      clientName: parsed.data.name,
      clientEmail: email,
      emailNormalized,
      clientPhone: parsed.data.phone || null,
      phoneNormalized: normalizePhone(parsed.data.phone),
    },
  });
  revalidateLoyalty(cardId);
  return { ok: true };
}

/** Invalide l'ancien lien (ex. partagé par erreur) en générant un nouveau jeton. */
export async function regenerateCardLink(cardId: string): Promise<LoyaltyActionResult> {
  await requireAdmin();
  await prisma.loyaltyCard.update({ where: { id: cardId }, data: { token: generateCardToken() } });
  revalidateLoyalty(cardId);
  return { ok: true };
}

/** Suppression définitive (demande RGPD par exemple) : la carte, ses tampons et récompenses. */
export async function deleteLoyaltyCard(cardId: string) {
  await requireAdmin();
  await prisma.loyaltyCard.delete({ where: { id: cardId } });
  revalidateLoyalty();
  redirect("/admin/fidelite");
}

export async function emailCardLink(cardId: string): Promise<LoyaltyActionResult> {
  await requireAdmin();
  const [card, program] = await Promise.all([getCardView({ id: cardId }), getLoyaltyProgram()]);
  if (!card) return { ok: false, error: "Carte introuvable." };
  if (!card.clientEmail) return { ok: false, error: "Aucun email enregistré pour cette cliente." };

  const progress = cardProgress(card, program);
  try {
    const sent = await sendLoyaltyCardEmail({
      to: card.clientEmail,
      clientName: card.clientName,
      cardPath: cardPublicPath(card.token),
      stampsCurrent: progress.current,
      stampsRequired: progress.required,
      rewardLabel: program.rewardLabel,
      rewardsAvailable: progress.available.length,
    });
    if (!sent) return { ok: false, error: "L'envoi d'emails n'est pas configuré (SMTP)." };
  } catch (err) {
    console.error("Échec de l'envoi du lien de carte de fidélité:", err);
    return { ok: false, error: "Échec de l'envoi de l'email." };
  }
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Tampons et récompenses
// ---------------------------------------------------------------------------

/** Tampon depuis la fiche carte : lié au rendez-vous du jour si `bookingId`, sinon tampon libre. */
export async function stampCard(
  cardId: string,
  bookingId: string | null,
  simple = false,
  force = false
): Promise<LoyaltyActionResult> {
  await requireAdmin();
  const result = await addStampToCard(cardId, { bookingId, simple, force });
  if (result.ok) revalidateLoyalty(cardId);
  return result;
}

/** Bouton « Tampon » d'un rendez-vous : retrouve ou crée la carte de la cliente, puis tamponne. */
export async function stampBooking(bookingId: string, simple = false, force = false): Promise<LoyaltyActionResult> {
  await requireAdmin();
  const booking = await prisma.booking.findUnique({ where: { id: bookingId } });
  if (!booking) return { ok: false, error: "Rendez-vous introuvable." };
  if (!normalizeEmail(booking.clientEmail) && !normalizePhone(booking.clientPhone)) {
    return { ok: false, error: "Ajoutez un email ou un téléphone au rendez-vous pour créer sa carte." };
  }

  const card = await ensureCardForClient({
    name: booking.clientName,
    email: booking.clientEmail,
    phone: booking.clientPhone,
  });
  const result = await addStampToCard(card.id, { bookingId, simple, force });
  if (result.ok) revalidateLoyalty(card.id);
  return result;
}

export async function removeStampAction(stampId: string): Promise<LoyaltyActionResult> {
  await requireAdmin();
  const stamp = await prisma.loyaltyStamp.findUnique({ where: { id: stampId }, select: { cardId: true } });
  const result = await removeStamp(stampId);
  if (result.ok) revalidateLoyalty(stamp?.cardId);
  return result;
}

export async function setRewardRedeemedAction(rewardId: string, redeemed: boolean): Promise<LoyaltyActionResult> {
  await requireAdmin();
  const reward = await prisma.loyaltyReward.findUnique({ where: { id: rewardId }, select: { cardId: true } });
  const result = await setRewardRedeemed(rewardId, redeemed);
  if (result.ok) revalidateLoyalty(reward?.cardId);
  return result;
}

// ---------------------------------------------------------------------------
// Public : « Retrouver ma carte »
// ---------------------------------------------------------------------------

export type CardLinkRequestState = { status: "idle" | "sent" | "error"; message?: string };

const SENT_MESSAGE =
  "Si une carte ou un rendez-vous existe pour cette adresse, vous allez recevoir le lien de votre carte par email dans quelques minutes.";

/**
 * Envoie le lien de la carte par email, sans jamais l'afficher : seule la titulaire de
 * l'adresse peut l'ouvrir. La réponse est la même que l'adresse soit connue ou non.
 */
export async function requestCardLink(_prev: CardLinkRequestState, formData: FormData): Promise<CardLinkRequestState> {
  const email = String(formData.get("email") ?? "").trim();
  if (!z.string().email().safeParse(email).success) {
    return { status: "error", message: "Merci d'indiquer une adresse email valide." };
  }

  const forwardedFor = headers().get("x-forwarded-for");
  const ip = forwardedFor?.split(",")[0]?.trim() || "unknown";
  if (!checkRateLimit(`fidelite:${ip}`) || !checkRateLimit(`fidelite:${normalizeEmail(email)}`)) {
    return { status: "error", message: "Trop de demandes. Réessayez dans un quart d'heure." };
  }

  const program = await getLoyaltyProgram();
  if (!program.active) {
    return { status: "error", message: "Le programme de fidélité est en pause pour le moment." };
  }

  let card = await findCardByContact({ email });
  if (!card) {
    // Cliente déjà venue (ou ayant réservé) mais sans carte : on la crée à partir de son dernier rendez-vous.
    const lastBooking = await prisma.booking.findFirst({
      where: { clientEmail: { equals: email, mode: "insensitive" } },
      orderBy: { startTime: "desc" },
    });
    if (lastBooking) {
      card = await ensureCardForClient({
        name: lastBooking.clientName,
        email: lastBooking.clientEmail,
        phone: lastBooking.clientPhone,
      });
    }
  }

  if (card?.clientEmail) {
    const view = await getCardView({ id: card.id });
    if (view) {
      const progress = cardProgress(view, program);
      try {
        await sendLoyaltyCardEmail({
          to: view.clientEmail!,
          clientName: view.clientName,
          cardPath: cardPublicPath(view.token),
          stampsCurrent: progress.current,
          stampsRequired: progress.required,
          rewardLabel: program.rewardLabel,
          rewardsAvailable: progress.available.length,
        });
      } catch (err) {
        console.error("Échec de l'envoi du lien de carte de fidélité:", err);
      }
    }
  }

  return { status: "sent", message: SENT_MESSAGE };
}
