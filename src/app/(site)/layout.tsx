import type { Metadata } from "next";
import { GiftSurprise } from "@/components/gift-surprise";
import { cadeauActif, doubleTamponActif, isNoel } from "@/lib/noel";
import { DoubleTamponBandeau } from "@/components/double-tampon-bandeau";

export function generateMetadata(): Metadata {
  return isNoel() ? { icons: { icon: "/noel/favicon.png", apple: "/noel/favicon.png" } } : {};
}

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  // data-noel allume la neige posée sur les boutons chromés (globals.css).
  return (
    <div data-noel={isNoel() ? "" : undefined} className="bg-cream-100 text-ink">
      {doubleTamponActif() && <DoubleTamponBandeau />}
      {children}
      {cadeauActif() && <GiftSurprise />}
    </div>
  );
}
