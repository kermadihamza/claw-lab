import Image from "next/image";

/**
 * Grille de tampons de la carte de fidélité (variante sombre pour la cliente, claire pour l'admin).
 * Un tampon = le logo Claw lab chromé dans un anneau chrome, comme sur la carte Apple Wallet.
 */
export function StampGrid({
  required,
  current,
  variant = "dark",
}: {
  required: number;
  current: number;
  variant?: "dark" | "light";
}) {
  const slots = Array.from({ length: required }, (_, i) => i);
  const emptyStyle =
    variant === "dark"
      ? "border-silver-400/50 text-silver-400"
      : "border-ink/25 text-ink-light";

  return (
    <ol className="grid grid-cols-5 gap-2.5 sm:gap-3" aria-label={`${current} tampon(s) sur ${required}`}>
      {slots.map((i) => {
        const filled = i < current;
        const isLast = i === required - 1;
        return (
          <li
            key={i}
            className={`flex aspect-square items-center justify-center rounded-full text-xs font-semibold ${
              filled
                ? "bg-chrome p-[5%] shadow-[0_2px_6px_rgba(0,0,0,0.25)]"
                : `border border-dashed ${emptyStyle}`
            }`}
          >
            {filled ? (
              <span className="flex h-full w-full items-center justify-center rounded-full bg-ink">
                <Image src="/fidelite-tampon.png" alt="" width={240} height={240} className="h-[86%] w-[86%]" />
              </span>
            ) : isLast ? (
              <StarIcon className="h-2/5 w-2/5" />
            ) : (
              <span aria-hidden>{i + 1}</span>
            )}
          </li>
        );
      })}
    </ol>
  );
}

function StarIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden fill="none" stroke="currentColor" strokeWidth={1.6}>
      <path
        strokeLinejoin="round"
        d="M12 3.5l2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8L12 3.5z"
      />
    </svg>
  );
}
