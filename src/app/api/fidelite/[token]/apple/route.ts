import { prisma } from "@/lib/prisma";
import { buildApplePassForCard } from "@/lib/apple-wallet";
import { requestOrigin } from "@/lib/request-origin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Téléchargement du pass Apple Wallet d'une carte (lien « Ajouter à Apple Wallet »). */
export async function GET(_req: Request, { params }: { params: { token: string } }) {
  const card = await prisma.loyaltyCard.findUnique({ where: { token: params.token }, select: { id: true } });
  if (!card) return new Response("Carte introuvable", { status: 404 });
  try {
    const result = await buildApplePassForCard(card.id, requestOrigin());
    if (!result) return new Response("Apple Wallet n'est pas disponible.", { status: 404 });
    return new Response(new Uint8Array(result.buffer), {
      headers: {
        "Content-Type": "application/vnd.apple.pkpass",
        "Content-Disposition": 'attachment; filename="clawlab-fidelite.pkpass"',
        "Cache-Control": "no-store",
        "Last-Modified": result.lastModified.toUTCString(),
      },
    });
  } catch (err) {
    console.error("[apple-wallet] génération du pass", err);
    return new Response("Impossible de générer la carte.", { status: 500 });
  }
}
