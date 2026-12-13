import Link from "next/link";
import type { Metadata } from "next";
import { getLoyaltyProgram } from "@/lib/loyalty";
import { FindCardForm } from "@/components/loyalty/find-card-form";

export const metadata: Metadata = {
  title: "Carte de fidélité — Claw lab",
  description: "La carte de fidélité numérique de Claw lab, à garder sur votre téléphone.",
};

export default async function FidelitePage() {
  const program = await getLoyaltyProgram();

  const steps = [
    {
      title: "Votre carte, sur votre téléphone",
      text: "Pas d'application ni de carte papier : votre carte est une page à garder sur l'écran d'accueil.",
    },
    {
      title: "Un tampon à chaque visite",
      text: "En fin de rendez-vous, montrez le QR code de votre carte : votre praticienne ajoute votre tampon.",
    },
    {
      title: `${program.stampsRequired} tampons, une récompense`,
      text: `Au ${program.stampsRequired}e tampon : ${program.rewardLabel}.`,
    },
  ];

  return (
    <div className="mx-auto max-w-xl px-4 py-12 sm:px-6 sm:py-16">
      <p className="text-center text-xs uppercase tracking-[0.3em] text-slate-600 sm:text-sm">Fidélité</p>
      <h1 className="mt-4 text-center font-display text-3xl font-bold text-chrome sm:text-4xl">
        Votre carte de fidélité
      </h1>

      {!program.active ? (
        <p className="card-frosted mt-10 rounded-2xl p-6 text-center text-sm text-ink-light">
          Le programme de fidélité est en pause pour le moment. Vos tampons restent enregistrés.
        </p>
      ) : (
        <>
          <ol className="mt-10 space-y-3">
            {steps.map((s, i) => (
              <li key={s.title} className="card-frosted flex gap-4 rounded-2xl p-5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-chrome font-display font-bold text-ink">
                  {i + 1}
                </span>
                <div>
                  <p className="font-display text-lg font-semibold">{s.title}</p>
                  <p className="mt-1 text-sm text-ink-light">{s.text}</p>
                </div>
              </li>
            ))}
          </ol>

          <section className="card-frosted mt-8 rounded-2xl p-6">
            <h2 className="font-display text-xl font-semibold">Retrouver ma carte</h2>
            <p className="mt-1 text-sm text-ink-light">
              Déjà venue chez Claw lab ? Recevez le lien de votre carte par email.
            </p>
            <div className="mt-4">
              <FindCardForm />
            </div>
          </section>

          <p className="mt-8 text-center text-sm text-ink-light">
            Pas encore cliente ?{" "}
            <Link href="/reserver" className="font-medium text-ink underline">
              Réservez votre premier rendez-vous
            </Link>
            , votre carte est créée avec votre réservation.
          </p>
          <p className="mt-3 text-center text-xs text-ink-light">
            <Link href="/mentions-legales#fidelite" className="underline">
              Conditions du programme et confidentialité
            </Link>
          </p>
        </>
      )}
    </div>
  );
}
