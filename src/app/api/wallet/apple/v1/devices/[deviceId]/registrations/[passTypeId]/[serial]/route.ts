import { prisma } from "@/lib/prisma";
import { authorizedCard, noStore } from "@/lib/apple-wallet-service";

export const dynamic = "force-dynamic";

type Params = { params: { deviceId: string; passTypeId: string; serial: string } };

/** Un iPhone ajoute la carte : on retient son jeton de notification. */
export async function POST(req: Request, { params }: Params) {
  const card = await authorizedCard(req, params.passTypeId, params.serial);
  if (!card) return new Response(null, { status: 401, headers: noStore });

  const body = (await req.json().catch(() => null)) as { pushToken?: unknown } | null;
  const pushToken = typeof body?.pushToken === "string" ? body.pushToken.trim() : "";
  if (!pushToken || pushToken.length > 200 || params.deviceId.length > 200) {
    return new Response(null, { status: 400, headers: noStore });
  }

  const existing = await prisma.appleWalletRegistration.findUnique({
    where: { deviceLibraryId_cardId: { deviceLibraryId: params.deviceId, cardId: card.id } },
  });
  if (existing) {
    if (existing.pushToken !== pushToken) {
      await prisma.appleWalletRegistration.update({ where: { id: existing.id }, data: { pushToken } });
    }
    return new Response(null, { status: 200, headers: noStore });
  }
  await prisma.appleWalletRegistration.create({
    data: { deviceLibraryId: params.deviceId, pushToken, cardId: card.id },
  });
  return new Response(null, { status: 201, headers: noStore });
}

/** La carte est supprimée de l'iPhone. */
export async function DELETE(req: Request, { params }: Params) {
  const card = await authorizedCard(req, params.passTypeId, params.serial);
  if (!card) return new Response(null, { status: 401, headers: noStore });
  await prisma.appleWalletRegistration.deleteMany({
    where: { deviceLibraryId: params.deviceId, cardId: card.id },
  });
  return new Response(null, { status: 200, headers: noStore });
}
