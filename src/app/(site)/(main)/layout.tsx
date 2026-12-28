import { SiteNav } from "@/components/site-nav";
import { SiteFooter } from "@/components/site-footer";
import { DoubleTamponBandeau } from "@/components/double-tampon-bandeau";
import { doubleTamponActif, isNoel, NOEL_LOGO } from "@/lib/noel";

// Le footer affiche les horaires/adresse en base : rendu à chaque requête,
// jamais figé au build, pour rester à jour avec les changements admin.
export const dynamic = "force-dynamic";

export default function MainLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      {doubleTamponActif() && <DoubleTamponBandeau />}
      <SiteNav logo={isNoel() ? NOEL_LOGO : undefined} />
      <main className="flex-1">{children}</main>
      <SiteFooter />
    </div>
  );
}
