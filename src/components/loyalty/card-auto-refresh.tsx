"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

const POLL_MS = 5000;

/**
 * Met la carte à jour toute seule : vérifie sa version toutes les 5 s tant que la page est
 * visible, et dès que la cliente revient sur la page (appli de l'écran d'accueil rouverte,
 * onglet réaffiché). Indispensable sur iPhone en mode « écran d'accueil », sans bouton recharger.
 */
export function CardAutoRefresh({ token, version }: { token: string; version: number }) {
  const router = useRouter();

  useEffect(() => {
    let stopped = false;
    let inFlight = false;

    async function check() {
      if (stopped || inFlight || document.visibilityState !== "visible") return;
      inFlight = true;
      try {
        const res = await fetch(`/api/fidelite/${token}/version`, { cache: "no-store" });
        if (res.ok) {
          const data: { v?: number } = await res.json();
          if (!stopped && typeof data.v === "number" && data.v !== version) router.refresh();
        }
      } catch {
        // Hors connexion : on réessaiera au prochain passage.
      } finally {
        inFlight = false;
      }
    }

    const interval = window.setInterval(check, POLL_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible") check();
    };
    const onPageShow = (e: PageTransitionEvent) => {
      if (e.persisted) check();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    window.addEventListener("pageshow", onPageShow);

    return () => {
      stopped = true;
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
      window.removeEventListener("pageshow", onPageShow);
    };
  }, [token, version, router]);

  return null;
}
