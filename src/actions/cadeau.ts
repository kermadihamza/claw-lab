"use server";

import { CADEAUX, cadeauDeLaVisiteuse } from "@/lib/cadeau";
import { cadeauActif } from "@/lib/noel";

/** Ouvre le cadeau de Noël : renvoie le cadeau tiré au sort (toujours le même pour une visiteuse). */
export async function ouvrirCadeau() {
  if (!cadeauActif()) return null;
  const c = CADEAUX[cadeauDeLaVisiteuse()];
  return { titre: c.titre, sousTitre: c.sousTitre, badge: c.badge };
}
