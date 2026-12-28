"use client";

import { useEffect, useRef } from "react";

type Confetti = { x: number; y: number; l: number; e: number; rond: boolean; vy: number; amp: number; phase: number; rot: number; vr: number; vf: number };

/**
 * Confettis argentés qui tombent doucement derrière le contenu, sans jamais capter un clic.
 * Si la personne a demandé à réduire les animations, ils restent immobiles.
 */
export function Confettis({ className = "" }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let w = 0;
    let h = 0;
    let pieces: Confetti[] = [];
    let raf = 0;
    let last = 0;

    const make = (y?: number): Confetti => {
      const l = 7 + Math.random() * 8;
      const rond = Math.random() < 0.3;
      return {
        x: Math.random() * w,
        y: y ?? Math.random() * h,
        l: rond ? l * 0.7 : l,
        e: rond ? l * 0.7 : l * 0.42,
        rond,
        vy: 22 + Math.random() * 30,
        amp: 8 + Math.random() * 18,
        phase: Math.random() * Math.PI * 2,
        rot: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 1.6,
        vf: 1 + Math.random() * 1.8,
      };
    };

    const draw = (t: number) => {
      ctx.clearRect(0, 0, w, h);
      for (const p of pieces) {
        ctx.save();
        ctx.translate(p.x + Math.sin(t * 0.6 + p.phase) * p.amp, p.y);
        ctx.rotate(p.rot + t * p.vr);
        // le confetti se retourne : il s'aplatit puis se rouvre
        ctx.scale(1, 0.3 + 0.7 * Math.abs(Math.cos(t * p.vf + p.phase)));
        const g = ctx.createLinearGradient(-p.l / 2, 0, p.l / 2, 0);
        g.addColorStop(0, "#f4f5f6");
        g.addColorStop(0.45, "#8a929c");
        g.addColorStop(0.65, "#ffffff");
        g.addColorStop(1, "#a9b0b9");
        ctx.fillStyle = g;
        ctx.beginPath();
        if (p.rond) ctx.arc(0, 0, p.l / 2, 0, Math.PI * 2);
        else ctx.rect(-p.l / 2, -p.e / 2, p.l, p.e);
        ctx.fill();
        ctx.restore();
      }
    };

    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.round(Math.min(80, Math.max(28, (w * h) / 13000)));
      pieces = Array.from({ length: count }, () => make());
      if (reduce) draw(0);
    };

    const tick = (now: number) => {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      for (let i = 0; i < pieces.length; i++) {
        const f = pieces[i];
        f.y += f.vy * dt;
        if (f.y - f.l > h) pieces[i] = make(-10);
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
