export const dynamic = "force-dynamic";

/** Erreurs remontées par les iPhone (pass refusé, web service injoignable...). */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { logs?: unknown } | null;
  const logs = Array.isArray(body?.logs) ? body.logs.slice(0, 20) : [];
  for (const line of logs) console.warn("[apple-wallet] log iPhone :", String(line).slice(0, 500));
  return new Response(null, { status: 200 });
}
