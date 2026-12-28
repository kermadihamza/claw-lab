import Link from "next/link";

/** Bandeau du 24 décembre au 4 janvier : chaque réservation rapporte 2 tampons fidélité. */
export function DoubleTamponBandeau() {
  return (
    <div className="relative z-40 bg-chrome px-4 py-3 text-center text-sm font-bold text-ink shadow-md sm:text-base">
      Double tampon jusqu&rsquo;au 4 janvier{" "}
      <Link href="/reserver" className="ml-1 underline underline-offset-4">
        Réserver
      </Link>
    </div>
  );
}
