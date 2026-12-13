import { buildApplePassForCard } from "@/lib/apple-wallet";
import { authorizedCard, noStore } from "@/lib/apple-wallet-service";
import { requestOrigin } from "@/lib/request-origin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Dernière version du pass, demandée par l'iPhone après une notification. */
export async function GET(req: Request, { params }: { params: { passTypeId: string; serial: string } }) {
  const card = await authorizedCard(req, params.passTypeId, params.serial);
  if (!card) return new Response(null, { status: 401, headers: noStore });

  const result = await buildApplePassForCard(card.id, requestOrigin());
  if (!result) return new Response(null, { status: 404, headers: noStore });

  const lastModified = new Date(Math.floor(result.lastModified.getTime() / 1000) * 1000);
  const ifModifiedSince = req.headers.get("if-modified-since");
  if (ifModifiedSince && !Number.isNaN(Date.parse(ifModifiedSince)) && lastModified.getTime() <= Date.parse(ifModifiedSince)) {
    return new Response(null, { status: 304, headers: noStore });
  }

  return new Response(new Uint8Array(result.buffer), {
    headers: {
      "Content-Type": "application/vnd.apple.pkpass",
      "Last-Modified": lastModified.toUTCString(),
      ...noStore,
    },
  });
}
