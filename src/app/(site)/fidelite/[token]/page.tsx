import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { headers } from "next/headers";
import type { Metadata, Viewport } from "next";
import { cardAdminPath, cardProgress, getCardView, getLoyaltyProgram } from "@/lib/loyalty";
import { formatDateShort, TIMEZONE } from "@/lib/format";
import { requestOrigin } from "@/lib/request-origin";
import { StampGrid } from "@/components/loyalty/stamp-grid";
import { QrCode } from "@/components/loyalty/qr-code";
import { CardAutoRefresh } from "@/components/loyalty/card-auto-refresh";
import { AppleWalletButton } from "@/components/loyalty/apple-wallet-button";
import { appleWalletDownloadPath, appleWalletEnabled } from "@/lib/apple-wallet";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Ma carte de fidélité · Claw lab",
  robots: { index: false, follow: false },
  // Le lien contient le jeton secret de la carte : il ne doit pas fuiter vers d'autres sites.
  referrer: "no-referrer",
  appleWebApp: { capable: true, title: "Claw lab", statusBarStyle: "default" },
  icons: { icon: "/logo_clawlab.png", apple: "/logo_clawlab.png" },
};

export const viewport: Viewport = {
  themeColor: "#f7f4ec",
};

function memberSince(date: Date) {
  return new Intl.DateTimeFormat("fr-BE", { month: "long", year: "numeric", timeZone: TIMEZONE }).format(date);
}

export default async function LoyaltyCardPage({ params }: { params: { token: string } }) {
  const [card, program] = await Promise.all([getCardView({ token: params.token }), getLoyaltyProgram()]);
  if (!card) notFound();

  const progress = cardProgress(card, program);
  const firstName = card.clientName.trim().split(/\s+/)[0];
  const scanUrl = `${requestOrigin()}${cardAdminPath(card.id)}`;
  const recentVisits = card.stamps.slice(0, 6);
  // Apple Wallet : proposé partout sauf sur Android (Google Wallet viendra plus tard).
  const isAndroid = /android/i.test(headers().get("user-agent") ?? "");
  const showAppleWallet = appleWalletEnabled() && !isAndroid;

  return (
    <div className="mx-auto min-h-screen max-w-md px-4 pb-12 pt-6 [padding-bottom:max(3rem,env(safe-area-inset-bottom))]">
      <CardAutoRefresh token={card.token} version={card.updatedAt.getTime()} />
      <header className="flex items-center justify-between">
        <Link href="/" aria-label="Claw lab, accueil">
          <Image
            src="/logo_clawlab.png"
            alt="Claw lab"
            width={2000}
            height={2000}
            priority
            className="h-12 w-12 rounded-full shadow-md"
          />
        </Link>
        <p className="text-xs uppercase tracking-[0.3em] text-slate-600">Carte de fidélité</p>
      </header>

      {!program.active && (
        <p className="mt-6 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Le programme de fidélité est en pause pour le moment. Vos tampons restent enregistrés.
        </p>
      )}

      {/* La carte */}
      <section className="relative mt-6 overflow-hidden rounded-[28px] bg-ink p-6 text-cream-100 shadow-2xl">
        <Image
          src="/p.png"
          alt=""
          aria-hidden
          width={545}
          height={498}
          priority
          className="pointer-events-none absolute -right-14 -top-10 w-56 select-none opacity-70"
        />
        <div className="relative">
          <p className="text-[11px] uppercase tracking-[0.35em] text-silver-300">Claw lab</p>
          <h1 className="mt-2 font-display text-3xl font-bold">{firstName}</h1>
          <p className="mt-1 text-sm text-silver-300">
            <span className="font-semibold text-cream-100">{progress.current}</span> / {progress.required} tampons
          </p>

          <div className="mt-6">
            <StampGrid required={progress.required} current={progress.current} />
          </div>

          <p className="mt-6 text-sm leading-relaxed">
            {progress.remaining === 0 ? (
              <>Bravo, votre récompense est débloquée !</>
            ) : (
              <>
                Encore <strong>{progress.remaining}</strong> visite{progress.remaining > 1 ? "s" : ""} avant :{" "}
                <strong>{program.rewardLabel}</strong>
              </>
            )}
          </p>

          <div className="mt-6 flex items-end justify-between text-[11px] uppercase tracking-[0.2em] text-silver-400">
            <span>N° {card.code}</span>
            <span>Depuis {memberSince(card.createdAt)}</span>
          </div>
        </div>
      </section>

      {/* Récompenses à utiliser */}
      {progress.available.length > 0 && (
        <section className="mt-5 rounded-2xl border-2 border-slate-400 bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-slate-600">
            {progress.available.length > 1
              ? `${progress.available.length} récompenses à utiliser`
              : "Récompense à utiliser"}
          </p>
          <ul className="mt-2 space-y-1">
            {progress.available.map((r) => (
              <li key={r.id} className="font-display text-xl font-semibold">
                {r.label}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-sm text-ink-light">
            Montrez cette carte au salon lors de votre prochain rendez-vous.
          </p>
        </section>
      )}

      {/* QR à faire scanner au salon */}
      <section className="card-frosted mt-5 rounded-2xl p-5 text-center">
        <p className="font-display text-lg font-semibold">À montrer au salon</p>
        <div className="mx-auto mt-4 w-44 rounded-2xl bg-white p-3 shadow-sm">
          <QrCode value={scanUrl} label={`QR code de la carte ${card.code}`} className="aspect-square w-full" />
        </div>
        <p className="mt-3 text-sm text-ink-light">
          Votre praticienne scanne ce code pour ajouter votre tampon.
        </p>
      </section>

      <Link
        href="/reserver"
        className="mt-5 block rounded-full bg-chrome px-6 py-3.5 text-center font-semibold text-ink shadow transition hover:scale-[1.01]"
      >
        Prendre rendez-vous
      </Link>

      {/* Garder la carte */}
      <section className="card-frosted mt-5 rounded-2xl p-5">
        <p className="font-display text-lg font-semibold">Garder ma carte sur mon téléphone</p>
        {showAppleWallet && (
          <div className="mt-4">
            <AppleWalletButton href={appleWalletDownloadPath(card.token)} />
            <p className="mt-2 text-xs text-ink-light">
              Votre carte se met à jour toute seule à chaque tampon, avec une notification.
            </p>
            <p className="mt-1 text-xs text-ink-light/80">
              En l&apos;ajoutant, vous acceptez de recevoir sur cette carte des notifications de Claw lab
              (tampons, récompenses, créneaux libérés). Vous pouvez les couper à tout moment dans Wallet.
            </p>
          </div>
        )}
        <ul className="mt-4 space-y-2 text-sm text-ink-light">
          {showAppleWallet && <li className="text-xs uppercase tracking-[0.2em]">Ou sur l&apos;écran d&apos;accueil</li>}
          <li>
            <strong className="text-ink">iPhone :</strong> dans Safari, touchez le bouton Partager puis
            « Sur l&apos;écran d&apos;accueil ».
          </li>
          <li>
            <strong className="text-ink">Android :</strong> dans Chrome, ouvrez le menu puis « Ajouter à
            l&apos;écran d&apos;accueil ».
          </li>
        </ul>
      </section>

      {/* Historique */}
      {recentVisits.length > 0 && (
        <section className="mt-5 rounded-2xl border border-ink/10 bg-white/60 p-5">
          <p className="font-display text-lg font-semibold">Mes dernières visites</p>
          <ul className="mt-3 divide-y divide-ink/10 text-sm">
            {recentVisits.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-3 py-2">
                <span className="text-ink-light">{s.booking ? s.booking.service.name : "Visite"}</span>
                <span className="shrink-0">{formatDateShort(s.createdAt)}</span>
              </li>
            ))}
          </ul>
          {progress.redeemed.length > 0 && (
            <p className="mt-3 text-xs text-ink-light">
              {progress.redeemed.length} récompense{progress.redeemed.length > 1 ? "s" : ""} déjà utilisée
              {progress.redeemed.length > 1 ? "s" : ""}.
            </p>
          )}
        </section>
      )}

      <footer className="mt-8 text-center text-xs text-ink-light">
        <p>Claw lab, Blancaa Institut, Arlon</p>
        <div className="mt-2 flex flex-wrap justify-center gap-x-4 gap-y-1">
          <Link href="/fidelite" className="underline">
            Comment fonctionne la carte
          </Link>
          <Link href="/mentions-legales#fidelite" className="underline">
            Conditions et confidentialité
          </Link>
        </div>
      </footer>
    </div>
  );
}
