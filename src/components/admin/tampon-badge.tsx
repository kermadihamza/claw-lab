import { TAMPON_PREVU_LABELS, type TamponPrevu } from "@/lib/loyalty";

const STYLES: Record<TamponPrevu, string> = {
  double: "bg-ink text-cream-50",
  simple: "border border-ink/20 text-ink",
  aucun: "bg-gray-200 text-gray-700",
};

/** Dit à la prothésiste ce que rapporte le rendez-vous avant qu'elle tamponne. */
export function TamponBadge({ tampon }: { tampon: TamponPrevu }) {
  return (
    <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold ${STYLES[tampon]}`}>
      {TAMPON_PREVU_LABELS[tampon]}
    </span>
  );
}
