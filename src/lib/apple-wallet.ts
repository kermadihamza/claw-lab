import { randomBytes, timingSafeEqual } from "node:crypto";
import { PKPass } from "passkit-generator";
import type { LoyaltyProgram } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { TIMEZONE } from "@/lib/format";
import {
  cardAdminPath,
  cardProgress,
  cardPublicPath,
  getCardView,
  getLoyaltyProgram,
  type LoyaltyCardView,
} from "@/lib/loyalty";
import { renderStampStrip } from "@/lib/apple-wallet-strip";
import { WALLET_STATIC_IMAGES } from "@/lib/wallet-assets";

/**
 * Apple Wallet : génération du pass .pkpass signé d'une carte de fidélité.
 *
 * Variables d'environnement (toutes requises, sinon le bouton Wallet est masqué) :
 * - APPLE_PASS_TYPE_ID   ex. pass.be.clawlab.fidelite
 * - APPLE_TEAM_ID        Team ID du compte Apple Developer
 * - APPLE_PASS_CERT      certificat du Pass Type ID (PEM, ou PEM encodé en base64)
 * - APPLE_PASS_KEY       clé privée correspondante (PEM, ou base64) : SECRÈTE
 * - APPLE_WWDR_CERT      certificat intermédiaire Apple WWDR G4 (PEM, ou base64)
 * - APPLE_PASS_KEY_PASSPHRASE  facultatif, si la clé est chiffrée
 */
export type AppleWalletConfig = {
  passTypeId: string;
  teamId: string;
  signerCert: string;
  signerKey: string;
  wwdr: string;
  passphrase?: string;
};

function readPem(value: string | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim().replace(/\\n/g, "\n");
  if (trimmed.startsWith("-----BEGIN")) return trimmed;
  try {
    const decoded = Buffer.from(trimmed, "base64").toString("utf8").trim();
    return decoded.startsWith("-----BEGIN") ? decoded : null;
  } catch {
    return null;
  }
}

export function appleWalletConfig(): AppleWalletConfig | null {
  const passTypeId = process.env.APPLE_PASS_TYPE_ID?.trim();
  const teamId = process.env.APPLE_TEAM_ID?.trim();
  const signerCert = readPem(process.env.APPLE_PASS_CERT);
  const signerKey = readPem(process.env.APPLE_PASS_KEY);
  const wwdr = readPem(process.env.APPLE_WWDR_CERT);
  if (!passTypeId || !teamId || !signerCert || !signerKey || !wwdr) return null;
  return {
    passTypeId,
    teamId,
    signerCert,
    signerKey,
    wwdr,
    passphrase: process.env.APPLE_PASS_KEY_PASSPHRASE || undefined,
  };
}

export function appleWalletEnabled() {
  return appleWalletConfig() !== null;
}

export function appleWalletDownloadPath(token: string) {
  return `/api/fidelite/${token}/apple`;
}

/** URL du web service Apple : HTTPS obligatoire, sinon la carte ne se met simplement pas à jour. */
export function appleWebServiceUrl(requestOrigin: string): string | null {
  const candidates = [process.env.PUBLIC_SITE_URL, requestOrigin];
  for (const c of candidates) {
    const origin = c?.trim().replace(/\/$/, "");
    if (origin?.startsWith("https://")) return `${origin}/api/wallet/apple`;
  }
  return null;
}

/** Jeton d'authentification propre au pass (créé au premier téléchargement). */
export async function ensureAppleAuthToken(cardId: string, current: string | null): Promise<string> {
  if (current) return current;
  const token = randomBytes(24).toString("base64url");
  const updated = await prisma.loyaltyCard.updateMany({
    where: { id: cardId, appleAuthToken: null },
    data: { appleAuthToken: token },
  });
  if (updated.count === 1) return token;
  const card = await prisma.loyaltyCard.findUniqueOrThrow({ where: { id: cardId }, select: { appleAuthToken: true } });
  return card.appleAuthToken!;
}

/** Vérifie l'en-tête « Authorization: ApplePass <jeton> » envoyé par l'iPhone. */
export function appleAuthMatches(header: string | null, expected: string | null): boolean {
  if (!header || !expected) return false;
  const match = /^ApplePass\s+(.+)$/.exec(header.trim());
  if (!match) return false;
  const a = Buffer.from(match[1]);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Date de dernière modification du pass : la carte ou les réglages du programme (message, règles). */
export function passLastModified(card: { updatedAt: Date }, program: { updatedAt: Date }) {
  return new Date(Math.max(card.updatedAt.getTime(), program.updatedAt.getTime()));
}

// Mêmes couleurs que la carte web : fond encre, texte crème, libellés argent.
const COLORS = {
  background: "rgb(32, 36, 44)", // ink
  foreground: "rgb(247, 244, 236)", // cream-100
  label: "rgb(201, 206, 212)", // silver-300
};

function memberSince(date: Date) {
  return new Intl.DateTimeFormat("fr-BE", { month: "long", year: "numeric", timeZone: TIMEZONE }).format(date);
}

function plural(n: number, word: string) {
  return `${n} ${word}${n > 1 ? "s" : ""}`;
}

export async function buildApplePass(options: {
  card: LoyaltyCardView;
  program: LoyaltyProgram;
  origin: string;
  config: AppleWalletConfig;
}): Promise<Buffer> {
  const { card, program, origin, config } = options;
  const progress = cardProgress(card, program);
  const authToken = await ensureAppleAuthToken(card.id, card.appleAuthToken);
  const webServiceURL = appleWebServiceUrl(origin);

  const firstName = card.clientName.trim().split(/\s+/)[0] || card.clientName;
  const availableCount = progress.available.length;
  const statusField =
    availableCount > 0
      ? {
          key: "status",
          label: availableCount > 1 ? `${availableCount} RÉCOMPENSES DISPONIBLES` : "RÉCOMPENSE DISPONIBLE",
          value: progress.available[0]?.label ?? program.rewardLabel,
          changeMessage: "Votre récompense est prête : %@",
        }
      : {
          key: "status",
          label: "PROCHAINE RÉCOMPENSE",
          value: `Encore ${plural(progress.remaining, "visite")}`,
          changeMessage: "%@",
        };

  const backFields: Record<string, unknown>[] = [];
  if (program.walletMessage) {
    backFields.push({ key: "message", label: "Message de Claw lab", value: program.walletMessage, changeMessage: "%@" });
  }
  backFields.push(
    {
      key: "rules",
      label: "Comment ça marche",
      value: `Un tampon à chaque visite (hors dépose seule). Après ${plural(program.stampsRequired, "tampon")} : ${program.rewardLabel}. Montrez le QR code au salon.`,
    },
    { key: "visits", label: "Visites", value: String(progress.totalVisits) },
    { key: "code", label: "Code de la carte", value: card.code },
    { key: "booking", label: "Prendre rendez-vous", value: `${origin}/reserver` },
    { key: "web", label: "Ma carte en ligne", value: `${origin}${cardPublicPath(card.token)}` },
  );

  const passJson = {
    formatVersion: 1,
    passTypeIdentifier: config.passTypeId,
    teamIdentifier: config.teamId,
    serialNumber: card.id,
    authenticationToken: authToken,
    ...(webServiceURL ? { webServiceURL } : {}),
    organizationName: "Claw lab",
    description: "Carte de fidélité Claw lab",
    logoText: "Fidélité",
    backgroundColor: COLORS.background,
    foregroundColor: COLORS.foreground,
    labelColor: COLORS.label,
    sharingProhibited: true,
    barcodes: [
      {
        format: "PKBarcodeFormatQR",
        message: `${origin}${cardAdminPath(card.id)}`,
        messageEncoding: "iso-8859-1",
        altText: card.code,
      },
    ],
    storeCard: {
      headerFields: [{ key: "stamps", label: "TAMPONS", value: `${progress.current}/${progress.required}` }],
      primaryFields: [],
      secondaryFields: [
        { key: "client", label: "CLIENTE", value: firstName },
        statusField,
      ],
      // Comme le bas de la carte web : récompense, numéro de carte, date d'inscription.
      auxiliaryFields: [
        ...(availableCount > 0 ? [] : [{ key: "reward", label: "RÉCOMPENSE", value: program.rewardLabel }]),
        { key: "number", label: "N°", value: card.code },
        { key: "since", label: "DEPUIS", value: memberSince(card.createdAt) },
      ],
      backFields,
    },
  };

  const [strip2x, strip3x] = await Promise.all([
    renderStampStrip({ required: progress.required, current: progress.current, available: availableCount, scale: 2 }),
    renderStampStrip({ required: progress.required, current: progress.current, available: availableCount, scale: 3 }),
  ]);

  const buffers: Record<string, Buffer> = {
    "pass.json": Buffer.from(JSON.stringify(passJson)),
    "strip@2x.png": strip2x,
    "strip@3x.png": strip3x,
  };
  for (const [name, b64] of Object.entries(WALLET_STATIC_IMAGES)) buffers[name] = Buffer.from(b64, "base64");

  const pass = new PKPass(buffers, {
    wwdr: config.wwdr,
    signerCert: config.signerCert,
    signerKey: config.signerKey,
    signerKeyPassphrase: config.passphrase,
  });
  return pass.getAsBuffer();
}

/** Charge la carte + le programme et fabrique le pass (null si Wallet non configuré ou carte absente). */
export async function buildApplePassForCard(cardId: string, origin: string) {
  const config = appleWalletConfig();
  if (!config) return null;
  const [card, program] = await Promise.all([getCardView({ id: cardId }), getLoyaltyProgram()]);
  if (!card) return null;
  const buffer = await buildApplePass({ card, program, origin, config });
  return { buffer, lastModified: passLastModified(card, program) };
}
