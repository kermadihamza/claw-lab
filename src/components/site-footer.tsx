import Image from "next/image";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { InstagramIcon } from "@/components/instagram-icon";
import { isNoel, NOEL_LOGO } from "@/lib/noel";

export async function SiteFooter() {
  const settings = await prisma.settings.findUnique({ where: { id: "singleton" } });
  const address = settings?.address ?? "16, rue des Capucins, 6700 Arlon";

  return (
    <footer className="border-t border-ink/10 py-8 text-sm text-ink-light [padding-bottom:max(2rem,env(safe-area-inset-bottom))]">
      <div className="mx-auto max-w-5xl px-4 sm:px-6">
        <div className="flex items-center justify-between gap-4">
          <Image
            src={isNoel() ? NOEL_LOGO : "/logo_clawlab.png"}
            alt="Claw lab"
            width={1024}
            height={1024}
            className="h-12 w-12 rounded-full shadow-md"
          />
          <a
            href="https://www.instagram.com/the_clawlab/"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Claw lab sur Instagram"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-chrome text-ink shadow transition hover:scale-105"
          >
            <InstagramIcon className="h-4 w-4" />
          </a>
        </div>
        <p className="mt-3">Blancaa Institut — {address}</p>
        <p className="mt-1">Paiement au salon.</p>
        <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-xs">
          <Link href="/fidelite" className="text-ink-light underline">
            Carte de fidélité
          </Link>
          <Link href="/mentions-legales" className="text-ink-light/70 underline">
            Mentions légales &amp; confidentialité
          </Link>
        </div>
        <p className="mt-2 text-xs text-ink-light/70">
          Made by{" "}
          <a
            href="https://octoberstudio.agency/"
            target="_blank"
            rel="noopener"
            className="underline underline-offset-2 transition hover:text-ink"
          >
            October Studio
          </a>
        </p>
      </div>
    </footer>
  );
}
