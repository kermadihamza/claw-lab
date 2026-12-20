"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ouvrirCadeau } from "@/actions/cadeau";

const OUVERT = "clawlab-cadeau-noel-2026";

// Éclats lancés quand le cadeau s'ouvre (angles fixes : même rendu côté serveur et navigateur).
const ECLATS = Array.from({ length: 16 }, (_, i) => {
  const a = (i / 16) * Math.PI * 2 + (i % 2 ? 0.2 : 0);
  const d = i % 3 === 0 ? 150 : i % 3 === 1 ? 115 : 85;
  return { dx: Math.cos(a) * d, dy: Math.sin(a) * d - 30, s: i % 4 === 0 ? 10 : 6, delay: (i % 5) * 0.03 };
});

type Phase = "ferme" | "secoue" | "ouvert";
type Resultat = { titre: string; sousTitre: string; badge: string };

/**
 * Le cadeau de Noël de Claw lab : à la première visite, une boîte apparaît (« Une surprise vous attend »).
 * Trois boîtes : on en choisit une, elle tremble, s'ouvre, et révèle le cadeau tiré au sort côté serveur : -10 %, -5 % ou une huile à cuticules.
 * Ensuite un petit cadeau reste en bas de l'écran pour revoir la surprise.
 */
export function GiftSurprise() {
  const pathname = usePathname();
  const [visible, setVisible] = useState(false);
  const [phase, setPhase] = useState<Phase>("ferme");
  const [dejaOuvert, setDejaOuvert] = useState(true);
  const [resultat, setResultat] = useState<Resultat | null>(null);
  const [choisie, setChoisie] = useState<number | null>(null);

  // Pas sur la carte de fidélité ni sur les pages après réservation.
  const page = !pathname.startsWith("/fidelite/") && !pathname.startsWith("/reserver/");

  useEffect(() => {
    let ouvert = false;
    try {
      ouvert = localStorage.getItem(OUVERT) === "1";
    } catch {}
    setDejaOuvert(ouvert);
    if (ouvert) {
      // Déjà ouvert : on retrouve le même cadeau (cookie) pour le badge.
      ouvrirCadeau().then(setResultat).catch(() => {});
      return;
    }
    if (!page) return;
    const t = setTimeout(() => setVisible(true), 1400);
    return () => clearTimeout(t);
  }, [page]);

  const fermer = useCallback(() => setVisible(false), []);

  useEffect(() => {
    if (!visible) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && fermer();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [visible, fermer]);

  const ouvrir = async (boite: number) => {
    if (phase !== "ferme") return;
    setChoisie(boite);
    const reduit = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setPhase("secoue");
    // Le tirage (côté serveur) et le suspense se déroulent en même temps.
    const [r] = await Promise.all([
      ouvrirCadeau().catch(() => null),
      new Promise((ok) => setTimeout(ok, reduit ? 0 : 1300)),
    ]);
    if (!r) {
      setChoisie(null);
      setPhase("ferme");
      return;
    }
    setResultat(r);
    setPhase("ouvert");
    setDejaOuvert(true);
    try {
      localStorage.setItem(OUVERT, "1");
    } catch {}
  };

  const revoir = () => {
    setPhase(dejaOuvert && resultat ? "ouvert" : "ferme");
    setVisible(true);
  };

  if (!page) return null;

  return (
    <>
      {!visible && (
        <button
          type="button"
          onClick={revoir}
          aria-label="Voir votre cadeau de Noël"
          className="cadeau-flotte fixed left-5 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-white/90 shadow-lg ring-1 ring-ink/10 backdrop-blur transition hover:scale-105"
          // Sur l'accueil, en haut à gauche (les boutons occupent le bas) ; ailleurs, en bas à gauche.
          style={
            pathname === "/"
              ? { top: "max(1.5rem, env(safe-area-inset-top))" }
              : { bottom: "max(1.25rem, env(safe-area-inset-bottom))" }
          }
        >
          <Boite className="h-9 w-9" />
          {dejaOuvert && resultat && (
            <span className="absolute -right-1 -top-1 whitespace-nowrap rounded-full bg-[#c8323c] px-1.5 py-0.5 text-[10px] font-bold text-white">
              {resultat.badge}
            </span>
          )}
        </button>
      )}

      {visible && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Votre cadeau de Noël"
          className="cadeau-fond fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 px-6 backdrop-blur-sm"
          onClick={fermer}
        >
          <div
            className="cadeau-carte relative w-full max-w-sm overflow-hidden rounded-[2rem] px-6 pb-8 pt-10 text-center shadow-2xl"
            style={{
              background:
                "radial-gradient(ellipse 80% 55% at 50% 38%, rgba(255,255,255,0.5), rgba(255,255,255,0) 70%), #abc4e2",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={fermer}
              aria-label="Fermer"
              className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full bg-white/60 text-lg leading-none text-slate-800 transition hover:bg-white"
            >
              ×
            </button>

            <p className="text-xs uppercase tracking-[0.3em] text-slate-800">
              {phase === "ouvert" ? "Cadeau de Claw lab" : "Psst..."}
            </p>

            {phase !== "ouvert" || !resultat ? (
              <>
                <p className="mt-3 font-display text-3xl font-bold text-chrome">Une surprise vous attend</p>
                <p className="mt-3 text-sm font-medium text-slate-800">
                  {phase === "secoue" ? "Ça vient..." : "Trois cadeaux, un seul pour vous. Choisissez votre boîte."}
                </p>
                <div className="mt-8 flex items-end justify-center gap-2">
                  {[0, 1, 2].map((i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => ouvrir(i)}
                      disabled={phase !== "ferme"}
                      aria-label={`Ouvrir la boîte ${i + 1}`}
                      className={`relative block h-24 w-24 transition-all duration-500 ${
                        choisie === null
                          ? "cadeau-attend"
                          : choisie === i
                            ? "cadeau-secoue z-10"
                            : "scale-75 opacity-30"
                      }`}
                      style={choisie === null ? { animationDelay: `${i * 0.8}s` } : undefined}
                    >
                      <Boite className="h-full w-full" />
                    </button>
                  ))}
                </div>
                <div className="mt-2 flex justify-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-slate-700">
                  {[1, 2, 3].map((n) => (
                    <span key={n} className="w-24">
                      {n}
                    </span>
                  ))}
                </div>
              </>
            ) : (
              <div className="relative">
                <div className="pointer-events-none absolute inset-x-0 top-0 flex h-48 items-center justify-center">
                  <div className="cadeau-rayons h-80 w-80 shrink-0" />
                </div>
                <div className="pointer-events-none absolute left-1/2 top-24">
                  {ECLATS.map((e, i) => (
                    <span
                      key={i}
                      className="cadeau-eclat absolute rounded-full bg-white"
                      style={
                        {
                          width: e.s,
                          height: e.s,
                          "--dx": `${e.dx}px`,
                          "--dy": `${e.dy}px`,
                          animationDelay: `${e.delay}s`,
                        } as React.CSSProperties
                      }
                    />
                  ))}
                </div>
                <p
                  className={`cadeau-revele relative mt-6 font-display font-black leading-none text-chrome ${
                    resultat.titre.length > 6 ? "text-5xl leading-tight" : "whitespace-nowrap text-[5rem]"
                  }`}
                >
                  {resultat.titre}
                </p>
                <p className="cadeau-suite relative mt-4 font-display text-xl font-semibold text-slate-900">
                  {resultat.sousTitre}
                </p>
                <p className="cadeau-suite relative mt-2 text-sm text-slate-800" style={{ animationDelay: "0.15s" }}>
                  Réservez en ligne jusqu’au 24 décembre à 23h59, pour un rendez-vous à la date de votre choix. Un cadeau par cliente, il vous attend au salon.
                </p>
                <Link
                  href="/reserver"
                  onClick={fermer}
                  className="cadeau-suite relative mt-6 block rounded-full bg-chrome px-6 py-4 font-semibold text-ink shadow transition hover:scale-[1.02]"
                  style={{ animationDelay: "0.3s" }}
                >
                  Réserver mon créneau
                </Link>
                <button
                  type="button"
                  onClick={fermer}
                  className="cadeau-suite relative mt-3 text-sm font-medium text-slate-800 underline"
                  style={{ animationDelay: "0.4s" }}
                >
                  Plus tard
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}

/** Boîte cadeau chromée, ruban rouge comme le bonnet du logo. */
function Boite({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 200" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="cadeau-chrome" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f4f5f6" />
          <stop offset="0.22" stopColor="#c9ced4" />
          <stop offset="0.45" stopColor="#8a929c" />
          <stop offset="0.6" stopColor="#eef0f1" />
          <stop offset="0.78" stopColor="#a9b0b9" />
          <stop offset="1" stopColor="#f4f5f6" />
        </linearGradient>
        <linearGradient id="cadeau-ruban" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#a5222c" />
          <stop offset="0.5" stopColor="#d9434d" />
          <stop offset="1" stopColor="#a5222c" />
        </linearGradient>
      </defs>
      <ellipse cx="100" cy="188" rx="72" ry="7" fill="#20242c" opacity="0.18" />
      <g className="cadeau-corps">
        <rect x="32" y="92" width="136" height="92" rx="10" fill="url(#cadeau-chrome)" />
        <rect x="32" y="92" width="136" height="14" fill="#20242c" opacity="0.12" />
        <rect x="90" y="92" width="20" height="92" fill="url(#cadeau-ruban)" />
      </g>
      <g className="cadeau-couvercle">
        <rect x="24" y="68" width="152" height="30" rx="8" fill="url(#cadeau-chrome)" />
        <rect x="90" y="68" width="20" height="30" fill="url(#cadeau-ruban)" />
        <path d="M100 66C86 40 60 38 58 52C56 66 82 68 100 66Z" fill="url(#cadeau-ruban)" />
        <path d="M100 66C114 40 140 38 142 52C144 66 118 68 100 66Z" fill="url(#cadeau-ruban)" />
        <path d="M70 52C76 48 88 54 96 62" stroke="#ffffff" strokeOpacity="0.35" strokeWidth="3" fill="none" />
        <circle cx="100" cy="64" r="9" fill="#c0303a" />
      </g>
    </svg>
  );
}
