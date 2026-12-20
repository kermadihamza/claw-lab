"use client";

import { useEffect, useRef } from "react";

type Flake = { x: number; y: number; r: number; vy: number; amp: number; freq: number; phase: number; a: number };

/**
 * Neige qui tombe doucement par-dessus la page, sans jamais capter un clic.
 * Si la personne a demandé à réduire les animations, les flocons restent immobiles.
 */
export function Snowfall({ className = "" }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let w = 0;
    let h = 0;
    let flakes: Flake[] = [];
    let raf = 0;
    let last = 0;

    const make = (y?: number): Flake => {
      const r = 1 + Math.random() ** 2 * 3.2;
      return {
        x: Math.random() * w,
        y: y ?? Math.random() * h,
        r,
        vy: 14 + r * 11 + Math.random() * 10,
        amp: 6 + Math.random() * 20,
        freq: 0.25 + Math.random() * 0.55,
        phase: Math.random() * Math.PI * 2,
        a: 0.6 + Math.random() * 0.4,
      };
    };

    const draw = (t: number) => {
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = "#ffffff";
      for (const f of flakes) {
        const x = f.x + Math.sin(t * f.freq + f.phase) * f.amp;
        ctx.globalAlpha = f.a * 0.35;
        ctx.beginPath();
        ctx.arc(x, f.y, f.r * 1.9, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = f.a;
        ctx.beginPath();
        ctx.arc(x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.round(Math.min(120, (w * h) / 8000));
      flakes = Array.from({ length: count }, () => make());
      if (reduce) draw(0);
    };

    const tick = (now: number) => {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i];
        f.y += f.vy * dt;
        if (f.y - f.r * 2 > h) flakes[i] = make(-10);
      }
      draw(now / 1000);
      raf = requestAnimationFrame(tick);
    };

    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    resize();
    if (!reduce) raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);

  return <canvas ref={ref} aria-hidden="true" className={`pointer-events-none absolute inset-0 h-full w-full ${className}`} />;
}
