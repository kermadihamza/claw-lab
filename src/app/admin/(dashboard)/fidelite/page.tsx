import Link from "next/link";
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";
import { prisma } from "@/lib/prisma";
import { formatDateShort, TIMEZONE } from "@/lib/format";
import { getLoyaltyProgram, normalizeEmail, normalizePhone } from "@/lib/loyalty";
import { appleWalletEnabled } from "@/lib/apple-wallet";
import { setRewardRedeemedAction } from "@/actions/loyalty";
import {
  CreateCardForClientButton,
  LoyaltyActionButton,
  LoyaltyProgramForm,
  WalletMessageForm,
  NewLoyaltyCardForm,
} from "@/components/admin/loyalty-controls";

export const dynamic = "force-dynamic";

type CardRow = { id: string; clientName: string; clientEmail: string | null; clientPhone: string | null; code: string };

function ProgressBar({ current, required }: { current: number; required: number }) {
  return (
    <div className="flex items-center gap-2">
      <div className="h-1.5 w-24 overflow-hidden rounded-full bg-ink/10">
        <div className="h-full rounded-full bg-slate-500" style={{ width: `${Math.min(100, (current / required) * 100)}%` }} />
      </div>
      <span className="text-xs text-ink-light">
        {current}/{required}
      </span>
    </div>
  );
}

export default async function FideliteAdminPage({ searchParams }: { searchParams: { q?: string } }) {
  const program = await getLoyaltyProgram();
  const required = Math.max(1, program.stampsRequired);
  const q = searchParams.q?.trim() ?? "";

  const monthStart = fromZonedTime(`${formatInTimeZone(new Date(), TIMEZONE, "yyyy-MM")}-01T00:00:00`, TIMEZONE);

  const [cardsCount, stampsThisMonth, redeemedCount, availableRewards, pendingGroups] = await Promise.all([
    prisma.loyaltyCard.count(),
    prisma.loyaltyStamp.count({ where: { createdAt: { gte: monthStart } } }),
    prisma.loyaltyReward.count({ where: { status: "REDEEMED" } }),
    prisma.loyaltyReward.findMany({
      where: { status: "AVAILABLE" },
      include: { card: true },
      orderBy: { earnedAt: "asc" },
    }),
    prisma.loyaltyStamp.groupBy({ by: ["cardId"], where: { rewardId: null }, _count: { _all: true } }),
  ]);
  const pendingByCard = new Map(pendingGroups.map((g) => [g.cardId, g._count._all]));

  // Recherche : cartes existantes + clientes connues par leurs rendez-vous mais sans carte.
  let cards: CardRow[] = [];
  let clientsWithoutCard: { key: string; name: string; email: string | null; phone: string | null }[] = [];
  if (q) {
    const digits = q.replace(/\D/g, "");
    const phoneQuery = digits.length >= 4 ? normalizePhone(q) ?? digits : null;
    cards = await prisma.loyaltyCard.findMany({
      where: {
        OR: [
          { clientName: { contains: q, mode: "insensitive" } },
          { clientEmail: { contains: q, mode: "insensitive" } },
          { clientPhone: { contains: q } },
          { code: q.toUpperCase() },
          ...(phoneQuery ? [{ phoneNormalized: { contains: phoneQuery } }] : []),
        ],
      },
      orderBy: { clientName: "asc" },
      take: 50,
    });

    const bookings = await prisma.booking.findMany({
      where: {
        OR: [
          { clientName: { contains: q, mode: "insensitive" } },
          { clientEmail: { contains: q, mode: "insensitive" } },
          { clientPhone: { contains: q } },
        ],
      },
      orderBy: { startTime: "desc" },
      take: 100,
    });
    const groups = new Map<string, { key: string; name: string; email: string | null; phone: string | null }>();
    for (const b of bookings) {
      const key = (b.clientEmail || b.clientPhone || b.clientName).trim().toLowerCase();
      if (!groups.has(key)) groups.set(key, { key, name: b.clientName, email: b.clientEmail, phone: b.clientPhone });
    }
    const candidates = Array.from(groups.values());
    const emails = candidates.map((c) => normalizeEmail(c.email)).filter((v): v is string => !!v);
    const phones = candidates.map((c) => normalizePhone(c.phone)).filter((v): v is string => !!v);
    const known = await prisma.loyaltyCard.findMany({
      where: { OR: [{ emailNormalized: { in: emails } }, { phoneNormalized: { in: phones } }] },
      select: { id: true, clientName: true, clientEmail: true, clientPhone: true, code: true, emailNormalized: true, phoneNormalized: true },
    });
    const knownEmails = new Set(known.map((k) => k.emailNormalized).filter(Boolean));
    const knownPhones = new Set(known.map((k) => k.phoneNormalized).filter(Boolean));
    clientsWithoutCard = candidates.filter(
      (c) => !knownEmails.has(normalizeEmail(c.email)) && !knownPhones.has(normalizePhone(c.phone))
    );
    // Les cartes retrouvées via les rendez-vous (ex. recherche par nom différent) complètent la liste.
    for (const k of known) if (!cards.some((c) => c.id === k.id)) cards.push(k);
  } else {
    cards = await prisma.loyaltyCard.findMany({ orderBy: { updatedAt: "desc" }, take: 20 });
  }

  const closeToReward = Array.from(pendingByCard.entries())
    .filter(([, n]) => n >= required - 2 && n < required)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10);
  const closeCards = closeToReward.length
    ? await prisma.loyaltyCard.findMany({ where: { id: { in: closeToReward.map(([id]) => id) } } })
    : [];

  const stats = [
    { label: "Cartes", value: cardsCount },
    { label: "Tampons ce mois-ci", value: stampsThisMonth },
    { label: "Récompenses à utiliser", value: availableRewards.length },
    { label: "Récompenses utilisées", value: redeemedCount },
  ];

  return (
    <div>
      <h1 className="font-display text-3xl font-bold">Fidélité</h1>
      <p className="mt-1 text-sm text-ink-light">
        {program.active ? (
          <>
            {required} tampons : {program.rewardLabel}.
          </>
        ) : (
          <span className="font-medium text-amber-700">Programme en pause.</span>
        )}{" "}
        <Link href="/fidelite" target="_blank" className="underline">
          Voir la page publique
        </Link>
      </p>

      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="rounded-2xl border border-ink/10 bg-white/60 p-4">
            <p className="text-xs text-ink-light">{s.label}</p>
            <p className="mt-1 font-display text-2xl font-bold">{s.value}</p>
          </div>
        ))}
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-3">
        <div className="min-w-0 space-y-8 lg:col-span-2">
          {/* Récompenses à utiliser */}
          <section>
            <h2 className="font-display text-lg font-semibold">Récompenses à utiliser</h2>
            {availableRewards.length === 0 ? (
              <p className="mt-2 text-sm text-ink-light">Aucune récompense en attente.</p>
            ) : (
              <ul className="mt-3 divide-y divide-ink/10 rounded-2xl border border-ink/10">
                {availableRewards.map((r) => (
                  <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
                    <div className="min-w-0">
                      <Link href={`/admin/fidelite/${r.cardId}`} className="font-medium hover:underline">
                        {r.card.clientName}
                      </Link>
                      <p className="text-xs text-ink-light">
                        {r.label} · gagnée le {formatDateShort(r.earnedAt)}
                      </p>
                    </div>
                    <LoyaltyActionButton
                      action={setRewardRedeemedAction.bind(null, r.id, true)}
                      label="Marquer comme utilisée"
                      pendingLabel="Enregistrement..."
                      variant="secondary"
                    />
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Recherche */}
          <section>
            <h2 className="font-display text-lg font-semibold">Retrouver une cliente</h2>
            <form method="get" className="mt-3">
              <input
                type="search"
                name="q"
                defaultValue={q}
                placeholder="Nom, email, téléphone ou n° de carte..."
                className="w-full max-w-md rounded-lg border border-ink/20 px-3 py-2 text-sm"
              />
            </form>

            <p className="mt-4 text-xs uppercase tracking-wider text-ink-light">
              {q ? `Cartes trouvées (${cards.length})` : "Cartes récemment mises à jour"}
            </p>
            {cards.length === 0 ? (
              <p className="mt-2 text-sm text-ink-light">{q ? "Aucune carte trouvée." : "Aucune carte pour le moment."}</p>
            ) : (
              <ul className="mt-2 divide-y divide-ink/10 rounded-2xl border border-ink/10">
                {cards.map((c) => (
                  <li key={c.id}>
                    <Link
                      href={`/admin/fidelite/${c.id}`}
                      className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm hover:bg-ink/5"
                    >
                      <div className="min-w-0">
                        <p className="font-medium">{c.clientName}</p>
                        <p className="truncate text-xs text-ink-light">
                          N° {c.code} · {c.clientEmail || c.clientPhone || "sans contact"}
                        </p>
                      </div>
                      <ProgressBar current={pendingByCard.get(c.id) ?? 0} required={required} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}

            {q && clientsWithoutCard.length > 0 && (
              <>
                <p className="mt-6 text-xs uppercase tracking-wider text-ink-light">
                  Clientes sans carte ({clientsWithoutCard.length})
                </p>
                <ul className="mt-2 divide-y divide-ink/10 rounded-2xl border border-ink/10">
                  {clientsWithoutCard.map((c) => (
                    <li key={c.key} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
                      <div className="min-w-0">
                        <p className="font-medium">{c.name}</p>
                        <p className="truncate text-xs text-ink-light">{c.email || c.phone || "sans contact"}</p>
                      </div>
                      <CreateCardForClientButton name={c.name} email={c.email} phone={c.phone} />
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>

          {closeCards.length > 0 && (
            <section>
              <h2 className="font-display text-lg font-semibold">Bientôt une récompense</h2>
              <ul className="mt-3 divide-y divide-ink/10 rounded-2xl border border-ink/10">
                {closeToReward.map(([cardId, n]) => {
                  const c = closeCards.find((x) => x.id === cardId);
                  if (!c) return null;
                  return (
                    <li key={cardId}>
                      <Link
                        href={`/admin/fidelite/${cardId}`}
                        className="flex items-center justify-between gap-3 px-4 py-3 text-sm hover:bg-ink/5"
                      >
                        <span className="font-medium">{c.clientName}</span>
                        <ProgressBar current={n} required={required} />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
        </div>

        <div className="space-y-8">
          {appleWalletEnabled() && (
            <WalletMessageForm
              devices={await prisma.appleWalletRegistration.count()}
              current={program.walletMessage}
              sentAt={program.walletMessageAt ? formatDateShort(program.walletMessageAt) : null}
            />
          )}
          <LoyaltyProgramForm
            program={{
              active: program.active,
              stampsRequired: program.stampsRequired,
              rewardLabel: program.rewardLabel,
              countRemovalServices: program.countRemovalServices,
            }}
          />
          <NewLoyaltyCardForm />
        </div>
      </div>
    </div>
  );
}
