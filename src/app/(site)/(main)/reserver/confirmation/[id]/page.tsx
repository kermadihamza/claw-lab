import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { formatDateLong, formatTime, formatEUR } from "@/lib/format";
import { InstagramIcon } from "@/components/instagram-icon";
import { cardPublicPath, ensureCardForClient, getLoyaltyProgram, tamponPrevu } from "@/lib/loyalty";
import type { Metadata } from "next";
import { CADEAUX, cadeauDesNotes } from "@/lib/cadeau";
import { cadeauActif, DOUBLE_LIGNE } from "@/lib/noel";

export const metadata: Metadata = {
  title: "Réservation confirmée — Claw lab",
};

export default async function ConfirmationPage({ params }: { params: { id: string } }) {
  const booking = await prisma.booking.findUnique({
    where: { id: params.id },
    include: { service: true },
  });

  if (!booking) notFound();
  const double = tamponPrevu(booking.createdAt, booking.service, await getLoyaltyProgram()) === "double";

  // Carte de fidélité créée (0 tampon) dès la réservation, pour donner son lien tout de suite.
  // Jamais bloquant : en cas d'erreur, la confirmation s'affiche simplement sans le bloc fidélité.
  let loyalty: { cardPath: string; stampsRequired: number; rewardLabel: string } | null = null;
  if (booking.clientEmail) {
    try {
      const program = await getLoyaltyProgram();
      if (program.active) {
        const card = await ensureCardForClient({
          name: booking.clientName,
          email: booking.clientEmail,
          phone: booking.clientPhone,
        });
        loyalty = {
          cardPath: cardPublicPath(card.token),
          stampsRequired: program.stampsRequired,
          rewardLabel: program.rewardLabel,
        };
      }
    } catch (err) {
      console.error("Carte de fidélité non créée:", err);
    }
  }

  return (
    <div className="mx-auto max-w-xl px-4 py-16 text-center sm:px-6 sm:py-20">
      <p className="text-xs uppercase tracking-[0.3em] text-slate-600 sm:text-sm">Réservation confirmée</p>
      <h1 className="mt-4 font-display text-3xl font-bold text-chrome sm:text-4xl">À bientôt !</h1>

      <div className="card-frosted mt-10 rounded-2xl p-8 text-left">
        <p className="font-display text-xl font-semibold">{booking.service.name}</p>
        <p className="mt-1 text-sm text-ink-light">
          {booking.service.category === "MANUCURE" ? "Manucure" : booking.service.category}
        </p>
        <div className="mt-4 space-y-1 text-sm">
          <p className="capitalize">{formatDateLong(booking.startTime)}</p>
          <p>
            {formatTime(booking.startTime)} - {formatTime(booking.endTime)}
          </p>
          <p className="mt-3 font-medium">
            À régler au salon : {formatEUR(booking.service.priceMin as unknown as string)}
            {booking.service.priceMax != null ? " et plus, selon complexité" : ""}
          </p>
          {cadeauActif(booking.createdAt) && cadeauDesNotes(booking.notes) && (
            <p className="font-semibold text-slate-700">{CADEAUX[cadeauDesNotes(booking.notes)!].ligne}</p>
          )}
          </div>
        {double && (
          <p className="mt-4 text-balance rounded-xl bg-chrome px-4 py-3 text-center text-base font-bold text-ink shadow">
            {DOUBLE_LIGNE}
          </p>
        )}
        <div className="mt-6 border-t border-ink/10 pt-4 text-sm">
          <p className="font-medium">{booking.clientName}</p>
          <p>{booking.clientEmail}</p>
          {booking.clientPhone && <p>{booking.clientPhone}</p>}
        </div>
      </div>

      <p className="mt-8 text-sm text-ink-light">
        Un email de confirmation vient de vous être envoyé à {booking.clientEmail}.
      </p>
      <p className="mt-2 text-sm text-ink-light">
        Blancaa Institut — 16, rue des Capucins, 6700 Arlon
      </p>

      {loyalty && (
        <div className="card-frosted mt-8 rounded-2xl p-6">
          <p className="font-display text-lg font-semibold text-ink">Votre carte de fidélité</p>
          <p className="mt-1 text-sm text-ink-light">
            Au bout de {loyalty.stampsRequired} visites : {loyalty.rewardLabel}. Gardez votre carte sur votre
            téléphone et montrez-la au salon.
          </p>
          <Link
            href={loyalty.cardPath}
            className="mt-4 block rounded-full border border-ink/20 bg-white px-5 py-3 text-sm font-semibold text-ink transition hover:bg-ink/5 sm:text-base"
          >
            Voir ma carte de fidélité
          </Link>
        </div>
      )}

      <div className="card-frosted mt-8 rounded-2xl p-6">
        <p className="font-display text-lg font-semibold text-ink">En attendant votre rendez-vous</p>
        <p className="mt-1 text-sm text-ink-light">
          Suivez-nous sur Instagram pour découvrir nos dernières réalisations.
        </p>
        <a
          href="https://www.instagram.com/the_clawlab/"
          target="_blank"
          rel="noopener noreferrer"
          className="mt-4 flex items-center justify-center gap-2 whitespace-nowrap rounded-full bg-chrome px-5 py-3 text-sm font-semibold text-ink shadow transition hover:scale-[1.02] sm:px-8 sm:text-base"
        >
          <InstagramIcon className="h-5 w-5 shrink-0" />
          Suivre @the_clawlab
        </a>
      </div>

      <Link
        href="/"
        className="mt-8 inline-block rounded-full border border-ink/20 px-8 py-3 font-semibold text-ink transition hover:bg-ink/5"
      >
        Retour à l&apos;accueil
      </Link>
    </div>
  );
}
