import { createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

// Cadeau de Noël tiré au sort, une seule fois par visiteuse (cookie signé : impossible de relancer
// le tirage ou de choisir son cadeau en modifiant le cookie).
export type Cadeau = "moins10" | "moins5" | "huile";

export const NOTE_PREFIXE = "Cadeau de Noël : ";

export const CADEAUX: Record<Cadeau, { titre: string; sousTitre: string; note: string; ligne: string; badge: string }> = {
  moins10: {
    titre: "-10 %",
    sousTitre: "sur votre réservation",
    note: "Cadeau de Noël : -10 %",
    ligne: "Votre cadeau de Noël : -10 %, déduit au salon",
    badge: "-10 %",
  },
  moins5: {
    titre: "-5 %",
    sousTitre: "sur votre réservation",
    note: "Cadeau de Noël : -5 %",
    ligne: "Votre cadeau de Noël : -5 %, déduit au salon",
    badge: "-5 %",
  },
  huile: {
    titre: "Huile à cuticules",
    sousTitre: "offerte avec votre réservation",
    note: "Cadeau de Noël : huile à cuticules offerte",
    ligne: "Votre cadeau de Noël : une huile à cuticules offerte au salon",
    badge: "Cadeau",
  },
};

const ORDRE: Cadeau[] = ["moins10", "moins5", "huile"];
const COOKIE = "clawlab-cadeau-noel";

// Sans secret configuré, une clé aléatoire : le cookie ne survit pas à un redémarrage, mais reste infalsifiable.
const SECRET = process.env.NEXTAUTH_SECRET || randomBytes(32).toString("hex");

function signe(c: Cadeau) {
  return createHmac("sha256", `${SECRET}:cadeau-noel-2026`).update(c).digest("base64url");
}

/** Le cadeau déjà tiré pour cette visiteuse, ou null. */
export function lireCadeau(): Cadeau | null {
  const v = cookies().get(COOKIE)?.value;
  if (!v) return null;
  const [c, sig] = v.split(".");
  if (!ORDRE.includes(c as Cadeau) || !sig) return null;
  const a = Buffer.from(sig);
  const b = Buffer.from(signe(c as Cadeau));
  return a.length === b.length && timingSafeEqual(a, b) ? (c as Cadeau) : null;
}

/** Le cadeau de cette visiteuse ; le tire au sort (une chance sur trois chacun) s'il ne l'a pas encore été.
 *  À appeler seulement depuis une action serveur (pose un cookie). */
export function cadeauDeLaVisiteuse(): Cadeau {
  const deja = lireCadeau();
  if (deja) return deja;
  const c = ORDRE[randomInt(ORDRE.length)];
  cookies().set(COOKIE, `${c}.${signe(c)}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: new Date("2027-01-31T00:00:00+01:00"),
  });
  return c;
}

/** Retire de ce que la cliente tape toute mention qui imiterait un cadeau (« Cadeau de Noël : -10 % »). */
export function nettoyerRemarques(s: string | null | undefined): string {
  return (s ?? "").replace(/cadeau\s*de\s*no[eë]l\s*:?/gi, "").replace(/\s{2,}/g, " ").trim();
}

/** Retrouve le cadeau inscrit dans les remarques d'une réservation. */
export function cadeauDesNotes(notes: string | null | undefined): Cadeau | null {
  if (!notes) return null;
  return ORDRE.find((c) => notes.startsWith(CADEAUX[c].note)) ?? null;
}
