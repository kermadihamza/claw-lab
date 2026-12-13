import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { appleWalletConfig } from "@/lib/apple-wallet";
import { getLoyaltyProgram } from "@/lib/loyalty";
import { noStore } from "@/lib/apple-wallet-service";

export const dynamic = "force-dynamic";

/**
 * Cartes de cet iPhone modifiées depuis `passesUpdatedSince` (horodatage renvoyé lors de
 * l'appel précédent, en millisecondes). 204 si rien n'a changé.
 */
export async function GET(req: Request, { params }: { params: { deviceId: string; passTypeId: string } }) {
  const config = appleWalletConfig();
  if (!config || params.passTypeId !== config.passTypeId) return new Response(null, { status: 404, headers: noStore });

  const sinceRaw = new URL(req.url).searchParams.get("passesUpdatedSince");
  const sinceMs = sinceRaw && /^\d+$/.test(sinceRaw) ? Number(sinceRaw) : null;

  const [registrations, program] = await Promise.all([
    prisma.appleWalletRegistration.findMany({
      where: { deviceLibraryId: params.deviceId },
      select: { card: { select: { id: true, updatedAt: true } } },
    }),
    getLoyaltyProgram(),
  ]);
  if (registrations.length === 0) return new Response(null, { status: 404, headers: noStore });

  const programMs = program.updatedAt.getTime();
  const cards = registrations.map((r) => ({ id: r.card.id, ms: Math.max(r.card.updatedAt.getTime(), programMs) }));
  const changed = sinceMs === null ? cards : cards.filter((c) => c.ms > sinceMs);
  if (changed.length === 0) return new Response(null, { status: 204, headers: noStore });

  return NextResponse.json(
    {
      serialNumbers: changed.map((c) => c.id),
      lastUpdated: String(Math.max(...cards.map((c) => c.ms))),
    },
    { headers: noStore },
  );
}
