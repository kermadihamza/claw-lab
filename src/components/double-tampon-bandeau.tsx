import Link from "next/link";

/** Bandeau du 24 au 31 décembre : chaque réservation rapporte 2 tampons fidélité. */
export function DoubleTamponBandeau() {
  return (
    <div className="relative z-40 bg-[#abc4e2] px-4 py-2 text-center text-xs font-semibold uppercase tracking-[0.15em] text-slate-800 sm:text-sm">
      Jusqu&rsquo;au 31 décembre : double tampon fidélité à chaque réservation{" "}
      <Link href="/reserver" className="ml-1 underline underline-offset-4">
        Réserver
      </Link>
    </div>
  );
}
