import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { getLoyaltyProgram } from "@/lib/loyalty";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Mentions légales & confidentialité — Claw lab",
};

const sectionTitle = "font-display text-lg font-semibold text-ink";
const link = "text-slate-600 underline";

export default async function MentionsLegalesPage() {
  const [settings, program] = await Promise.all([
    prisma.settings.findUnique({ where: { id: "singleton" } }),
    getLoyaltyProgram(),
  ]);
  const address = settings?.address ?? "16, rue des Capucins, 6700 Arlon";

  return (
    <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6 sm:py-16">
      <h1 className="font-display text-3xl font-bold text-chrome sm:text-4xl">
        Mentions légales &amp; confidentialité
      </h1>

      <div className="card-frosted mt-10 space-y-8 rounded-2xl p-6 text-sm leading-relaxed sm:p-8">
        <section>
          <h2 className={sectionTitle}>Éditeur du site</h2>
          <p className="mt-2 text-ink-light">
            Claw lab — Blancaa Institut
            <br />
            {address}
            {settings?.bceNumber ? (
              <>
                <br />
                N° d&apos;entreprise (BCE) : {settings.bceNumber}
              </>
            ) : null}
            {settings?.tvaNumber ? (
              <>
                <br />
                TVA : {settings.tvaNumber}
              </>
            ) : null}
          </p>
          <p className="mt-2 text-ink-light">
            Claw lab est responsable du traitement des données personnelles collectées sur ce site.
          </p>
        </section>

        <section>
          <h2 className={sectionTitle}>Hébergement et prestataires</h2>
          <p className="mt-2 text-ink-light">
            Ce site est hébergé par Vercel Inc. La base de données est hébergée par Neon, dans un centre
            de données situé en Europe (Francfort, Allemagne). Le site est développé et maintenu par un
            prestataire technique qui agit uniquement pour le compte de Claw lab.
          </p>
          <p className="mt-2 text-ink-light">
            Vos rendez-vous sont aussi inscrits dans l&apos;agenda Google du salon (Google), et les
            notifications de la carte Apple Wallet passent par le service de notifications d&apos;Apple
            (Apple Inc.). Ces prestataires peuvent traiter certaines données hors de l&apos;Union
            européenne, avec les garanties prévues par le RGPD.
          </p>
        </section>

        <section>
          <h2 className={sectionTitle}>Données collectées</h2>
          <p className="mt-2 text-ink-light">
            Lorsque vous réservez un créneau, nous collectons votre nom, votre adresse email, votre
            numéro de téléphone (facultatif) et d&apos;éventuelles remarques. Ces informations sont
            utilisées uniquement pour :
          </p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-ink-light">
            <li>gérer votre rendez-vous et vous en envoyer la confirmation par email ;</li>
            <li>vous contacter en cas de besoin concernant votre réservation ;</li>
            <li>gérer votre carte de fidélité (voir ci-dessous) ;</li>
            <li>établir les documents comptables requis par la loi (facturation).</li>
          </ul>
          <p className="mt-2 text-ink-light">
            Ces données ne sont jamais vendues ni transmises à des tiers à des fins commerciales. Elles
            sont conservées le temps nécessaire à la gestion de la relation client et aux obligations
            comptables légales, puis supprimées.
          </p>
        </section>

        <section>
          <h2 className={sectionTitle}>Carte de fidélité</h2>
          <p className="mt-2 text-ink-light">
            Votre carte de fidélité est créée avec votre réservation, au salon, ou quand vous demandez
            le lien de votre carte sur la page{" "}
            <Link href="/fidelite" className={link}>
              Carte de fidélité
            </Link>
            . Elle contient votre nom, vos coordonnées (email, téléphone), vos tampons avec la date et la
            prestation de chaque visite, et vos récompenses.
          </p>
          <p className="mt-2 text-ink-light">
            Ces données servent uniquement à faire fonctionner le programme de fidélité et à vous
            envoyer le lien de votre carte par email. Ce traitement repose sur l&apos;intérêt légitime de
            Claw lab à récompenser ses clientes fidèles ; vous pouvez vous y opposer à tout moment.
          </p>
          <p className="mt-2 text-ink-light">
            Le lien de votre carte est personnel : toute personne qui le connaît peut voir votre carte.
            Il n&apos;est pas référencé par les moteurs de recherche, et Claw lab peut en générer un
            nouveau sur demande. Les données de la carte sont conservées tant que vous participez au
            programme ; sur simple demande, la carte est supprimée avec tout son historique.
          </p>
        </section>

        <section>
          <h2 className={sectionTitle}>Apple Wallet et notifications</h2>
          <p className="mt-2 text-ink-light">
            Si vous ajoutez votre carte à Apple Wallet, votre iPhone transmet à notre site un
            identifiant technique de l&apos;appareil et un jeton de notification. Ils servent uniquement
            à mettre à jour votre carte et à vous prévenir quand elle change. Apple ne reçoit que ce
            jeton : le contenu de la carte va directement de notre site à votre téléphone.
          </p>
          <p className="mt-2 text-ink-light">
            Les notifications concernent votre carte (tampons, récompenses) et, à l&apos;occasion, des
            informations du salon comme un créneau qui se libère. Vous pouvez les couper à tout moment
            dans les réglages de la carte, dans Wallet. Si vous retirez la carte de Wallet, ces
            identifiants sont supprimés de notre côté.
          </p>
        </section>

        <section id="fidelite" className="scroll-mt-24">
          <h2 className={sectionTitle}>Conditions du programme de fidélité</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-ink-light">
            <li>Le programme est gratuit et réservé aux clientes de Claw lab.</li>
            <li>
              Chaque visite au salon donne un tampon, ajouté par Claw lab lors de votre passage (un
              tampon par jour au maximum).
              {!program.countRemovalServices && " Une dépose seule ne donne pas de tampon."}
            </li>
            <li>
              Au bout de {program.stampsRequired} tampons, vous obtenez : {program.rewardLabel}. La
              récompense est à utiliser au salon et Claw lab la marque comme utilisée.
            </li>
            <li>La carte est personnelle. La récompense n&apos;est pas échangeable contre de l&apos;argent.</li>
            <li>
              Claw lab peut faire évoluer ou arrêter le programme. Les récompenses déjà obtenues restent
              utilisables.
            </li>
          </ul>
        </section>

        <section>
          <h2 className={sectionTitle}>Cookies</h2>
          <p className="mt-2 text-ink-light">
            Ce site n&apos;utilise aucun cookie publicitaire ou de suivi statistique.
          </p>
        </section>

        <section>
          <h2 className={sectionTitle}>Vos droits</h2>
          <p className="mt-2 text-ink-light">
            Conformément au RGPD, vous disposez d&apos;un droit d&apos;accès, de rectification,
            d&apos;opposition et de suppression de vos données, y compris de votre carte de fidélité.
            Pour l&apos;exercer, contactez-nous via Instagram (
            <a href="https://www.instagram.com/the_clawlab/" target="_blank" rel="noopener noreferrer" className={link}>
              @the_clawlab
            </a>
            ) ou lors de votre passage au salon.
          </p>
          <p className="mt-2 text-ink-light">
            Vous pouvez aussi introduire une réclamation auprès de l&apos;Autorité de protection des
            données (
            <a href="https://www.autoriteprotectiondonnees.be" target="_blank" rel="noopener noreferrer" className={link}>
              autoriteprotectiondonnees.be
            </a>
            ).
          </p>
          <p className="mt-6 text-xs text-ink-light/70">Dernière mise à jour : décembre 2026.</p>
        </section>
      </div>
    </div>
  );
}
