// Thème de Noël du site public : logo au bonnet, neige sur l'accueil, neige posée sur les boutons chromés.
// Il s'allume et s'éteint tout seul selon ces dates (heure de Bruxelles) : rien à redéployer pour le retirer.
export const NOEL_DEBUT = new Date("2026-12-21T00:00:00+01:00");
const DEBUT = NOEL_DEBUT; // lundi 21 décembre, minuit
const FIN = new Date("2026-12-28T00:00:00+01:00"); // le 27 décembre inclus

export function isNoel(now: Date = new Date()): boolean {
  return now >= DEBUT && now < FIN;
}

// Cadeau de Noël tiré au sort (lib/cadeau.ts) pour toute réservation faite sur le site avant le 25 décembre.
export const CADEAU_FIN = new Date("2026-12-25T00:00:00+01:00");
const FIN_CADEAU = CADEAU_FIN; // le 24 décembre inclus

export function cadeauActif(now: Date = new Date()): boolean {
  return now >= DEBUT && now < FIN_CADEAU;
}

/** Logo carré sur fond bleu (navigation, pied de page). */
export const NOEL_LOGO = "/noel/logo-noel.jpg";
/** Même logo sans son fond bleu, pour l'accueil. */
export const NOEL_LOGO_DETOURE = "/noel/logo-noel-detoure.png";
/** Bleu exact du fond du logo de Noël. */
export const NOEL_BLEU = "#abc4e2";
