/** Bouton « Ajouter à Apple Wallet » : sur iPhone, Safari ouvre directement la fiche d'ajout du pass. */
export function AppleWalletButton({ href }: { href: string }) {
  return (
    <a
      href={href}
      className="flex w-full items-center justify-center gap-3 rounded-xl bg-black px-5 py-3 text-white shadow transition hover:bg-neutral-800"
    >
      <WalletGlyph className="h-7 w-7 shrink-0" />
      <span className="text-left leading-tight">
        <span className="block text-[11px] text-white/80">Ajouter à</span>
        <span className="block text-lg font-semibold">Apple Wallet</span>
      </span>
    </a>
  );
}

function WalletGlyph({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <rect x="3" y="6" width="26" height="20" rx="4" fill="#f4f5f6" />
      <rect x="3" y="6" width="26" height="6" rx="3" fill="#7f9dc7" />
      <rect x="3" y="10" width="26" height="5" fill="#f1c26b" />
      <rect x="3" y="14" width="26" height="5" fill="#e88a7a" />
      <path d="M3 18h9.5c1 0 1.6.6 2 1.4.5 1.1 1.4 1.8 2.5 1.8s2-.7 2.5-1.8c.4-.8 1-1.4 2-1.4H29v4a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4v-4z" fill="#20242c" />
    </svg>
  );
}
