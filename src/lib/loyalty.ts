import { randomBytes, randomInt } from "node:crypto";
import { doubleTamponActif } from "@/lib/noel";
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";
import { Prisma, type LoyaltyProgram } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { TIMEZONE } from "@/lib/format";
import { pushWalletUpdate } from "@/lib/wallet";

// ---------------------------------------------------------------------------
// Programme
// ---------------------------------------------------------------------------

const PROGRAM_ID = "singleton";

/** Réglages du programme ; la ligne est créée avec les valeurs par défaut du schéma au premier appel. */
export async function getLoyaltyProgram(): Promise<LoyaltyProgram> {
  const existing = await prisma.loyaltyProgram.findUnique({ where: { id: PROGRAM_ID } });
  if (existing) return existing;
  try {
    return await prisma.loyaltyProgram.create({ data: { id: PROGRAM_ID } });
  } catch (err) {
    if (isUniqueViolation(err)) {
      return prisma.loyaltyProgram.findUniqueOrThrow({ where: { id: PROGRAM_ID } });
    }
    throw err;
  }
}

/** Une prestation « dépose seule » ne donne pas de tampon, sauf si le programme l'autorise. */
export function serviceEarnsStamp(service: { isRemovalService: boolean }, program: LoyaltyProgram) {
  return !service.isRemovalService || program.countRemovalServices;
}

export type TamponPrevu = "double" | "simple" | "aucun";

/** Ce que rapporte un rendez-vous : c'est la date à laquelle il a été réservé qui compte, pas la date du rendez-vous. */
export function tamponPrevu(
  reserveLe: Date,
  service: { isRemovalService: boolean },
  program: LoyaltyProgram
): TamponPrevu {
  if (!program.active || !serviceEarnsStamp(service, program)) return "aucun";
  return doubleTamponActif(reserveLe) ? "double" : "simple";
}

export const TAMPON_PREVU_LABELS: Record<TamponPrevu, string> = {
  double: "Double tampon",
  simple: "Tampon simple",
  aucun: "Pas de tampon",
};

// ---------------------------------------------------------------------------
// Identité de la cliente
// ---------------------------------------------------------------------------

export function normalizeEmail(email: string | null | undefined): string | null {
  const v = email?.trim().toLowerCase();
  return v ? v : null;
}

/**
 * Ramène un numéro à une forme comparable : "0470 12 34 56", "+32 470 12 34 56" et
 * "0032470123456" donnent tous "32470123456". Un numéro sans indicatif ni 0 initial
 * (ex. Luxembourg "621 12 34 56") est gardé tel quel.
 */
export function normalizePhone(phone: string | null | undefined): string | null {
  if (!phone) return null;
  let digits = phone.replace(/[^\d+]/g, "");
  if (digits.startsWith("+")) digits = digits.slice(1);
  else if (digits.startsWith("00")) digits = digits.slice(2);
  else if (digits.startsWith("0") && (digits.length === 9 || digits.length === 10)) digits = `32${digits.slice(1)}`;
  digits = digits.replace(/\D/g, "");
  return digits.length >= 8 ? digits : null;
}

type ClientContact = { name: string; email?: string | null; phone?: string | null };

/** Carte d'une cliente : par email d'abord, sinon par téléphone (seulement si une seule carte correspond). */
export async function findCardByContact(contact: { email?: string | null; phone?: string | null }) {
  const emailNormalized = normalizeEmail(contact.email);
  if (emailNormalized) {
    const byEmail = await prisma.loyaltyCard.findUnique({ where: { emailNormalized } });
    if (byEmail) return byEmail;
  }
  const phoneNormalized = normalizePhone(contact.phone);
  if (phoneNormalized) {
    const byPhone = await prisma.loyaltyCard.findMany({ where: { phoneNormalized }, take: 2 });
    if (byPhone.length === 1) return byPhone[0];
  }
  return null;
}

/** Retrouve la carte de la cliente ou la crée (0 tampon). Complète l'email / le téléphone s'ils manquaient. */
export async function ensureCardForClient(contact: ClientContact) {
  const emailNormalized = normalizeEmail(contact.email);
  const phoneNormalized = normalizePhone(contact.phone);

  const existing = await findCardByContact(contact);
  if (existing) {
    const data: Prisma.LoyaltyCardUpdateInput = {};
    if (!existing.emailNormalized && emailNormalized) {
      const taken = await prisma.loyaltyCard.findUnique({ where: { emailNormalized } });
      if (!taken) {
        data.clientEmail = contact.email!.trim();
        data.emailNormalized = emailNormalized;
      }
    }
    if (!existing.phoneNormalized && phoneNormalized) {
      data.clientPhone = contact.phone!.trim();
      data.phoneNormalized = phoneNormalized;
    }
    if (Object.keys(data).length === 0) return existing;
    return prisma.loyaltyCard.update({ where: { id: existing.id }, data });
  }

  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      return await prisma.loyaltyCard.create({
        data: {
          token: generateCardToken(),
          code: generateCardCode(),
          clientName: contact.name.trim(),
          clientEmail: contact.email?.trim() || null,
          clientPhone: contact.phone?.trim() || null,
          emailNormalized,
          phoneNormalized,
        },
      });
    } catch (err) {
      if (!isUniqueViolation(err)) throw err;
      // Course avec une autre requête sur le même email : on reprend la carte créée entre-temps.
      if (emailNormalized) {
        const raced = await prisma.loyaltyCard.findUnique({ where: { emailNormalized } });
        if (raced) return raced;
      }
      // Sinon collision de jeton / code : on retente avec de nouvelles valeurs.
    }
  }
  throw new Error("Impossible de générer une carte de fidélité unique");
}

/** Jeton secret de l'URL publique (144 bits d'aléa). */
export function generateCardToken() {
  return randomBytes(18).toString("base64url");
}

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // sans 0/O ni 1/I, pour une lecture sans erreur

/** Code court lisible, affiché sur la carte pour la retrouver à la main. */
export function generateCardCode() {
  let code = "";
  for (let i = 0; i < 6; i++) code += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  return code;
}

export function cardPublicPath(token: string) {
  return `/fidelite/${token}`;
}

export function cardAdminPath(cardId: string) {
  return `/admin/fidelite/${cardId}`;
}

// ---------------------------------------------------------------------------
// Tampons et récompenses
// ---------------------------------------------------------------------------

export type LoyaltyActionResult =
  | { ok: true; rewardsEarned?: number; bonus?: boolean }
  | { ok: false; error: string; code?: "ALREADY_TODAY" };

function startOfTodayBrussels() {
  const today = formatInTimeZone(new Date(), TIMEZONE, "yyyy-MM-dd");
  return fromZonedTime(`${today}T00:00:00`, TIMEZONE);
}

/** Verrouille la carte le temps de la transaction (évite les doubles tampons sur un double clic). */
async function lockCard(tx: Prisma.TransactionClient, cardId: string) {
  const rows = await tx.$queryRaw<{ id: string }[]>`SELECT "id" FROM "LoyaltyCard" WHERE "id" = ${cardId} FOR UPDATE`;
  return rows.length > 0;
}

/**
 * Convertit les tampons en cours en récompenses tant qu'il y en a assez.
 * Les tampons les plus anciens sont consommés en premier.
 */
async function settleCard(tx: Prisma.TransactionClient, cardId: string, program: LoyaltyProgram) {
  const required = Math.max(1, program.stampsRequired);
  let earned = 0;
  for (;;) {
    const pending = await tx.loyaltyStamp.findMany({
      where: { cardId, rewardId: null },
      orderBy: { createdAt: "asc" },
      take: required,
      select: { id: true },
    });
    if (pending.length < required) break;
    const reward = await tx.loyaltyReward.create({
      data: { cardId, label: program.rewardLabel, stampsUsed: required },
    });
    await tx.loyaltyStamp.updateMany({
      where: { id: { in: pending.map((s) => s.id) } },
      data: { rewardId: reward.id },
    });
    earned++;
  }
  return earned;
}

async function touchCard(tx: Prisma.TransactionClient, cardId: string) {
  await tx.loyaltyCard.update({ where: { id: cardId }, data: { updatedAt: new Date() } });
}

/**
 * Ajoute un tampon. Règles : programme actif, un seul tampon par rendez-vous, pas de tampon
 * pour une dépose seule (sauf réglage contraire), un tampon par jour et par carte sauf `force`.
 * `simple` : un seul tampon, même si la réservation donne droit au double.
 */
export async function addStampToCard(
  cardId: string,
  opts: { bookingId?: string | null; note?: string | null; force?: boolean; simple?: boolean } = {}
): Promise<LoyaltyActionResult> {
  const program = await getLoyaltyProgram();
  if (!program.active) {
    return { ok: false, error: "Le programme de fidélité est en pause (à réactiver dans Fidélité)." };
  }

  // Réservation faite pendant l'offre « double tampon » : un tampon bonus en plus.
  let bonus = false;
  if (opts.bookingId) {
    const booking = await prisma.booking.findUnique({
      where: { id: opts.bookingId },
      include: { service: true, loyaltyStamp: true },
    });
    if (!booking) return { ok: false, error: "Rendez-vous introuvable." };
    if (booking.status === "CANCELLED" || booking.status === "NO_SHOW") {
      return { ok: false, error: "Ce rendez-vous est annulé ou noté absent : pas de tampon." };
    }
    if (booking.loyaltyStamp) return { ok: false, error: "Ce rendez-vous a déjà donné un tampon." };
    if (!serviceEarnsStamp(booking.service, program)) {
      return { ok: false, error: "Les déposes seules ne donnent pas de tampon." };
    }
    bonus = !opts.simple && tamponPrevu(booking.createdAt, booking.service, program) === "double";
  }

  try {
    const result = await prisma.$transaction(async (tx): Promise<LoyaltyActionResult> => {
      if (!(await lockCard(tx, cardId))) return { ok: false, error: "Carte introuvable." };

      if (!opts.force) {
        const today = await tx.loyaltyStamp.findFirst({
          where: { cardId, createdAt: { gte: startOfTodayBrussels() } },
          select: { id: true },
        });
        if (today) {
          return {
            ok: false,
            code: "ALREADY_TODAY",
            error: "Cette cliente a déjà reçu un tampon aujourd'hui.",
          };
        }
      }

      await tx.loyaltyStamp.create({
        data: { cardId, bookingId: opts.bookingId || null, note: opts.note?.trim() || null },
      });
      if (bonus) {
        await tx.loyaltyStamp.create({
          data: { cardId, bookingId: null, note: "Double tampon (réservation du 24 décembre au 4 janvier)" },
        });
      }
      const rewardsEarned = await settleCard(tx, cardId, program);
      await touchCard(tx, cardId);
      return { ok: true, rewardsEarned, bonus };
    });
    if (result.ok) await pushWalletUpdate(cardId);
    return result;
  } catch (err) {
    if (isUniqueViolation(err)) return { ok: false, error: "Ce rendez-vous a déjà donné un tampon." };
    throw err;
  }
}

/**
 * Retire un tampon (erreur de saisie). S'il faisait partie d'une récompense pas encore utilisée,
 * cette récompense est annulée et ses autres tampons redeviennent « en cours ».
 */
export async function removeStamp(stampId: string): Promise<LoyaltyActionResult> {
  const stamp = await prisma.loyaltyStamp.findUnique({ where: { id: stampId }, include: { reward: true } });
  if (!stamp) return { ok: false, error: "Tampon introuvable." };
  if (stamp.reward?.status === "REDEEMED") {
    return { ok: false, error: "Ce tampon fait partie d'une récompense déjà utilisée : il ne peut plus être retiré." };
  }

  const program = await getLoyaltyProgram();
  await prisma.$transaction(async (tx) => {
    await lockCard(tx, stamp.cardId);
    if (stamp.rewardId) {
      // La clé étrangère (ON DELETE SET NULL) libère les autres tampons de la récompense.
      await tx.loyaltyReward.delete({ where: { id: stamp.rewardId } });
    }
    await tx.loyaltyStamp.delete({ where: { id: stamp.id } });
    await settleCard(tx, stamp.cardId, program);
    await touchCard(tx, stamp.cardId);
  });
  await pushWalletUpdate(stamp.cardId);
  return { ok: true };
}

export async function setRewardRedeemed(rewardId: string, redeemed: boolean): Promise<LoyaltyActionResult> {
  const reward = await prisma.loyaltyReward.findUnique({ where: { id: rewardId } });
  if (!reward) return { ok: false, error: "Récompense introuvable." };

  await prisma.$transaction(async (tx) => {
    await tx.loyaltyReward.update({
      where: { id: rewardId },
      data: redeemed ? { status: "REDEEMED", redeemedAt: new Date() } : { status: "AVAILABLE", redeemedAt: null },
    });
    await touchCard(tx, reward.cardId);
  });
  await pushWalletUpdate(reward.cardId);
  return { ok: true };
}

/** Après un changement du nombre de tampons requis : crée les récompenses désormais atteintes. */
export async function settleAllCards() {
  const program = await getLoyaltyProgram();
  const required = Math.max(1, program.stampsRequired);
  const groups = await prisma.loyaltyStamp.groupBy({
    by: ["cardId"],
    where: { rewardId: null },
    _count: { _all: true },
  });
  const cardIds = groups.filter((g) => g._count._all >= required).map((g) => g.cardId);
  for (const cardId of cardIds) {
    await prisma.$transaction(async (tx) => {
      await lockCard(tx, cardId);
      await settleCard(tx, cardId, program);
      await touchCard(tx, cardId);
    });
    await pushWalletUpdate(cardId);
  }
  return cardIds.length;
}

// ---------------------------------------------------------------------------
// Lecture
// ---------------------------------------------------------------------------

const cardViewInclude = {
  stamps: {
    orderBy: { createdAt: "desc" },
    include: { booking: { include: { service: true } }, reward: { select: { status: true } } },
  },
  rewards: { orderBy: { earnedAt: "desc" } },
} satisfies Prisma.LoyaltyCardInclude;

export type LoyaltyCardView = Prisma.LoyaltyCardGetPayload<{ include: typeof cardViewInclude }>;

export async function getCardView(where: Prisma.LoyaltyCardWhereUniqueInput) {
  return prisma.loyaltyCard.findUnique({ where, include: cardViewInclude });
}

/** Résumé affiché sur la carte : tampons en cours, récompenses disponibles / utilisées. */
export function cardProgress(card: LoyaltyCardView, program: LoyaltyProgram) {
  const required = Math.max(1, program.stampsRequired);
  const current = card.stamps.filter((s) => s.rewardId === null).length;
  const available = card.rewards.filter((r) => r.status === "AVAILABLE");
  const redeemed = card.rewards.filter((r) => r.status === "REDEEMED");
  return {
    required,
    current: Math.min(current, required),
    remaining: Math.max(0, required - current),
    available,
    redeemed,
    totalVisits: card.stamps.length,
  };
}

// ---------------------------------------------------------------------------

function isUniqueViolation(err: unknown) {
  return err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002";
}
