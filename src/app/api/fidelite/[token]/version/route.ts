import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

/**
 * Version de la carte (date de dernière modification), interrogée par la page de la carte
 * pour se rafraîchir seule quand un tampon ou une récompense change. Ne renvoie aucune donnée
 * personnelle.
 */
export async function GET(_req: Request, { params }: { params: { token: string } }) {
  const card = await prisma.loyaltyCard.findUnique({
    where: { token: params.token },
    select: { updatedAt: true },
  });
  if (!card) return NextResponse.json({ error: "not_found" }, { status: 404, headers: { "Cache-Control": "no-store" } });
  return NextResponse.json({ v: card.updatedAt.getTime() }, { headers: { "Cache-Control": "no-store" } });
}
