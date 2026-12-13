import { headers } from "next/headers";

/**
 * Origine de la requête en cours (ex. https://www.clawlab.be), pour les liens et QR codes affichés
 * à l'écran : ils pointent ainsi vers le même site que la page (prod, préprod ou local).
 */
export function requestOrigin() {
  const h = headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  if (!host) return (process.env.PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https");
  return `${proto}://${host}`;
}
