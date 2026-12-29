import Link from "next/link";
import { notFound } from "next/navigation";
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";
import { addDays } from "date-fns";
import { prisma } from "@/lib/prisma";
import { formatDateShort, formatTime, TIMEZONE } from "@/lib/format";
import { requestOrigin } from "@/lib/request-origin";
import {
  cardProgress,
  cardPublicPath,
  getCardView,
  getLoyaltyProgram,
  normalizeEmail,
  normalizePhone,
  tamponPrevu,
} from "@/lib/loyalty";
import {
  deleteLoyaltyCard,
  emailCardLink,
  regenerateCardLink,
  removeStampAction,
  setRewardRedeemedAction,
  stampCard,
} from "@/actions/loyalty";
import { TamponBadge } from "@/components/admin/tampon-badge";
import { StampGrid } from "@/components/loyalty/stamp-grid";
import { QrCode } from "@/components/loyalty/qr-code";
import { CardContactForm, CopyLinkButton, LoyaltyActionButton } from "@/components/admin/loyalty-controls";

export const dynamic = "force-dynamic";

export default async function LoyaltyCardAdminPage({ params }: { params: { cardId: string } }) {
  const [card, program] = await Promise.all([getCardView({ id: params.cardId }), getLoyaltyProgram()]);
  if (!card) notFound();

  const progress = cardProgress(card, program);
  const publicUrl = `${requestOrigin()}${cardPublicPath(card.token)}`;

  // Rendez-vous du jour de cette cliente, pour lier le tampon à la visite.
  const todayStr = formatInTimeZone(new Date(), TIMEZONE, "yyyy-MM-dd");
  const dayStart = fromZonedTime(`${todayStr}T00:00:00`, TIMEZONE);
  const todaysBookings = (
    await prisma.booking.findMany({
      where: {
        startTime: { gte: dayStart, lt: addDays(dayStart, 1) },
        status: { in: ["CONFIRMED", "COMPLETED"] },
      },
      include: { service: true, loyaltyStamp: true },
      orderBy: { startTime: "asc" },
    })
  ).filter(
    (b) =>
      (card.emailNormalized && normalizeEmail(b.clientEmail) === card.emailNormalized) ||
      (card.phoneNormalized && normalizePhone(b.clientPhone) === card.phoneNormalized)
  );

  const clientKey = (card.clientEmail || card.clientPhone || card.clientName).trim().toLowerCase();

  return (
    <div>
      <Link href="/admin/fidelite" className="text-sm text-ink-light underline">
        Retour à Fidélité
      </Link>
      <div className="mt-3 flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="font-display text-3xl font-bold">{card.clientName}</h1>
        <p className="text-sm text-ink-light">
          Carte n° <span className="font-mono font-semibold text-ink">{card.code}</span> · créée le{" "}
          {formatDateShort(card.createdAt)}
        </p>
      </div>
      {!program.active && (
        <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
          Le programme est en pause : impossible d&apos;ajouter des tampons.
        </p>
      )}

      <div className="mt-6 grid gap-8 lg:grid-cols-3">
        <div className="min-w-0 space-y-8 lg:col-span-2">
          {/* Progression + tampon */}
          <section className="rounded-2xl border border-ink/10 bg-white/60 p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-display text-lg font-semibold">
                {progress.current} / {progress.required} tampons
              </h2>
              <p className="text-sm text-ink-light">
                {progress.totalVisits} visite{progress.totalVisits > 1 ? "s" : ""} au total
              </p>
            </div>
            <div className="mt-4 max-w-sm">
              <StampGrid required={progress.required} current={progress.current} variant="light" />
            </div>

            <div className="mt-6 space-y-3 border-t border-ink/10 pt-4">
              {todaysBookings.map((b) => {
                const tampon = tamponPrevu(b.createdAt, b.service, program);
                return (
                  <div key={b.id} className="flex flex-wrap items-center justify-between gap-3 text-sm">
                    <div>
                      <p>
                        Aujourd&apos;hui {formatTime(b.startTime)} · {b.service.name}
                      </p>
                      <p className="mt-1 flex flex-wrap items-center gap-2">
                        <TamponBadge tampon={tampon} />
                        <span className="text-xs text-ink-light">Réservé le {formatDateShort(b.createdAt)}</span>
                      </p>
                    </div>
                    {b.loyaltyStamp ? (
                      <span className="text-xs font-medium text-green-700">Tampon déjà ajouté</span>
                    ) : tampon === "aucun" ? (
                      <span className="text-xs text-ink-light">
                        {program.active ? "Dépose seule : pas de tampon" : "Programme en pause"}
                      </span>
                    ) : (
                      <div className="flex flex-wrap items-start gap-2">
                        {tampon === "double" && (
                          <LoyaltyActionButton
                            action={stampCard.bind(null, card.id, b.id, false)}
                            label="Double tampon"
                            pendingLabel="Ajout..."
                            variant="primary"
                          />
                        )}
                        <LoyaltyActionButton
                          action={stampCard.bind(null, card.id, b.id, true)}
                          label="Tampon simple"
                          pendingLabel="Ajout..."
                          successMessage="Tampon simple ajouté."
                          variant={tampon === "double" ? "secondary" : "primary"}
                        />
                      </div>
                    )}
                  </div>
                );
              })}
              <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
                <p className="text-ink-light">
                  {todaysBookings.length > 0 ? "Ou un tampon sans rendez-vous lié" : "Aucun rendez-vous aujourd'hui pour cette cliente"}
                </p>
                <LoyaltyActionButton
                  action={stampCard.bind(null, card.id, null, true)}
                  label="Ajouter un tampon simple"
                  pendingLabel="Ajout..."
                  variant={todaysBookings.length > 0 ? "secondary" : "primary"}
                />
              </div>
            </div>
          </section>

          {/* Récompenses */}
          <section>
            <h2 className="font-display text-lg font-semibold">Récompenses</h2>
            {card.rewards.length === 0 ? (
              <p className="mt-2 text-sm text-ink-light">
                Pas encore de récompense : encore {progress.remaining} tampon{progress.remaining > 1 ? "s" : ""}.
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-ink/10 rounded-2xl border border-ink/10">
                {card.rewards.map((r) => (
                  <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
                    <div>
                      <p className="font-medium">{r.label}</p>
                      <p className="text-xs text-ink-light">
                        Gagnée le {formatDateShort(r.earnedAt)}
                        {r.redeemedAt && <> · utilisée le {formatDateShort(r.redeemedAt)}</>}
                      </p>
                    </div>
                    {r.status === "AVAILABLE" ? (
                      <LoyaltyActionButton
                        action={setRewardRedeemedAction.bind(null, r.id, true)}
                        label="Marquer comme utilisée"
                        pendingLabel="Enregistrement..."
                        variant="primary"
                      />
                    ) : (
                      <div className="flex items-center gap-3">
                        <span className="rounded-full bg-gray-200 px-2 py-0.5 text-xs font-medium text-gray-700">Utilisée</span>
                        <LoyaltyActionButton
                          action={setRewardRedeemedAction.bind(null, r.id, false)}
                          label="Annuler"
                          confirmMessage="Remettre cette récompense comme disponible ?"
                        />
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Historique des tampons */}
          <section>
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="font-display text-lg font-semibold">Tampons</h2>
              <Link href={`/admin/clients?client=${encodeURIComponent(clientKey)}`} className="text-xs underline">
                Historique des rendez-vous
              </Link>
            </div>
            {card.stamps.length === 0 ? (
              <p className="mt-2 text-sm text-ink-light">Aucun tampon pour le moment.</p>
            ) : (
              <ul className="mt-3 divide-y divide-ink/10 rounded-2xl border border-ink/10">
                {card.stamps.map((s) => (
                  <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
                    <div>
                      <p className="font-medium">{formatDateShort(s.createdAt)}</p>
                      <p className="text-xs text-ink-light">
                        {s.booking
                          ? `${s.booking.service.name} (RDV du ${formatDateShort(s.booking.startTime)})`
                          : s.note || "Tampon sans rendez-vous lié"}
                        {s.reward && (s.reward.status === "REDEEMED" ? " · récompense utilisée" : " · récompense gagnée")}
                      </p>
                    </div>
                    {s.reward?.status !== "REDEEMED" && (
                      <LoyaltyActionButton
                        action={removeStampAction.bind(null, s.id)}
                        label="Retirer"
                        variant="danger"
                        confirmMessage={
                          s.reward
                            ? "Ce tampon a débloqué une récompense pas encore utilisée : elle sera annulée. Retirer le tampon ?"
                            : "Retirer ce tampon ?"
                        }
                      />
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <div className="space-y-8">
          {/* Lien et QR de la carte */}
          <section className="rounded-2xl border border-ink/10 p-5">
            <h2 className="font-display text-lg font-semibold">Carte de la cliente</h2>
            <p className="mt-1 text-xs text-ink-light">
              Faites scanner ce QR code à la cliente : sa carte s&apos;ouvre sur son téléphone, elle peut
              l&apos;ajouter à son écran d&apos;accueil.
            </p>
            <div className="mx-auto mt-4 w-48 rounded-2xl border border-ink/10 bg-white p-3">
              <QrCode value={publicUrl} label="QR code du lien de la carte" className="aspect-square w-full" />
            </div>
            <p className="mt-3 break-all rounded-lg bg-ink/5 px-3 py-2 font-mono text-xs">{publicUrl}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <CopyLinkButton url={publicUrl} />
              <a
                href={cardPublicPath(card.token)}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-lg border border-ink/20 px-3 py-1.5 text-sm font-medium hover:bg-ink/5"
              >
                Ouvrir la carte
              </a>
              {card.clientEmail && (
                <LoyaltyActionButton
                  action={emailCardLink.bind(null, card.id)}
                  label="Envoyer par email"
                  pendingLabel="Envoi..."
                  successMessage={`Lien envoyé à ${card.clientEmail}.`}
                  variant="secondary"
                />
              )}
            </div>
            <div className="mt-4 border-t border-ink/10 pt-3">
              <LoyaltyActionButton
                action={regenerateCardLink.bind(null, card.id)}
                label="Générer un nouveau lien"
                confirmMessage="L'ancien lien (et le QR code) de la carte ne fonctionnera plus. Continuer ?"
                successMessage="Nouveau lien généré."
              />
            </div>
          </section>

          <section className="rounded-2xl border border-ink/10 p-5">
            <h2 className="font-display text-lg font-semibold">Coordonnées</h2>
            <div className="mt-4">
              <CardContactForm
                cardId={card.id}
                contact={{ name: card.clientName, email: card.clientEmail ?? "", phone: card.clientPhone ?? "" }}
              />
            </div>
          </section>

          <section className="rounded-2xl border border-red-200 p-5">
            <h2 className="font-display text-lg font-semibold">Supprimer la carte</h2>
            <p className="mt-1 text-xs text-ink-light">
              Efface définitivement la carte, ses tampons et ses récompenses (demande de suppression des données par
              exemple). Les rendez-vous ne sont pas touchés.
            </p>
            <div className="mt-3">
              <LoyaltyActionButton
                action={deleteLoyaltyCard.bind(null, card.id)}
                label="Supprimer définitivement"
                variant="danger"
                confirmMessage={`Supprimer définitivement la carte de ${card.clientName} ? Cette action est irréversible.`}
              />
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
