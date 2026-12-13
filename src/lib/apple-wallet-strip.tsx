/* eslint-disable @next/next/no-img-element -- rendu en PNG par next/og (Satori), pas dans une page. */
import { ImageResponse } from "next/og";
import { WALLET_DROPS_PNG, WALLET_STAMP_LOGO_CHROME } from "@/lib/wallet-assets";

/**
 * Bandeau « strip » du pass Apple Wallet, copie de la carte web (/fidelite/<token>) :
 * fond encre, gouttes chromées en haut à droite (opacité 70 %), tampons = logo Claw lab chromé
 * dans un anneau chrome,
 * cases vides en pointillés numérotées, étoile sur la dernière case.
 * Taille Apple pour une storeCard : 375 x 144 points (rendu en @2x et @3x).
 */
const INK = "#20242c";
const CHROME = "linear-gradient(135deg, #f4f5f6 0%, #c9ced4 22%, #8a929c 45%, #eef0f1 60%, #a9b0b9 78%, #f4f5f6 100%)";
const SILVER_400 = "#a9b0b9";
const DROPS_SRC = `data:image/png;base64,${WALLET_DROPS_PNG}`;

const STAMP_LOGO_SRC = `data:image/png;base64,${WALLET_STAMP_LOGO_CHROME}`;

export async function renderStampStrip(options: {
  required: number;
  current: number;
  available: number;
  scale: number;
}): Promise<Buffer> {
  const { required, current, available, scale } = options;
  const s = (n: number) => Math.round(n * scale);

  const cols = required > 5 ? Math.ceil(required / 2) : required;
  const rows = Math.ceil(required / cols);
  const gap = 10;
  const padX = 22;
  const size = Math.floor(
    Math.min((375 - 2 * padX - gap * (cols - 1)) / cols, (144 - 2 * 12 - gap * (rows - 1)) / rows, 54),
  );

  const slots = Array.from({ length: required }, (_, i) => i);
  const lines = Array.from({ length: rows }, (_, r) => slots.slice(r * cols, r * cols + cols));
  const rewardReady = available > 0 && current === 0;

  const image = new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", background: INK }}>
        <img
          src={DROPS_SRC}
          width={s(190)}
          height={s(174)}
          style={{ position: "absolute", right: s(-46), top: s(-58), opacity: 0.7 }}
          alt=""
        />
        <div
          style={{
            position: "absolute",
            left: s(padX),
            top: 0,
            bottom: 0,
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            gap: s(gap),
          }}
        >
          {lines.map((line, r) => (
            <div key={r} style={{ display: "flex", gap: s(gap) }}>
              {line.map((i) => {
                const filled = i < current;
                const isLast = i === required - 1;
                const highlight = rewardReady && isLast;
                return (
                  <div
                    key={i}
                    style={{
                      width: s(size),
                      height: s(size),
                      borderRadius: s(size),
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      ...(filled
                        ? { backgroundImage: CHROME, boxShadow: `0 ${s(2)}px ${s(6)}px rgba(0,0,0,0.25)`, padding: s(2.5) }
                        : highlight
                          ? { backgroundImage: CHROME, boxShadow: `0 ${s(2)}px ${s(6)}px rgba(0,0,0,0.25)` }
                          : { border: `${s(1)}px dashed rgba(169,176,185,0.5)` }),
                    }}
                  >
                    {filled ? (
                      <div
                        style={{
                          width: "100%",
                          height: "100%",
                          borderRadius: s(size),
                          background: INK,
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        <img
                          src={STAMP_LOGO_SRC}
                          width={s(size * 0.86)}
                          height={s(size * 0.86)}
                          alt=""
                        />
                      </div>
                    ) : isLast ? (
                      <svg width={s(size * 0.4)} height={s(size * 0.4)} viewBox="0 0 24 24">
                        <path
                          d="M12 3.5l2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8L12 3.5z"
                          fill={highlight ? INK : "none"}
                          stroke={highlight ? INK : SILVER_400}
                          strokeWidth={1.6}
                          strokeLinejoin="round"
                        />
                      </svg>
                    ) : (
                      <div style={{ display: "flex", color: SILVER_400, fontSize: s(12) }}>{i + 1}</div>
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    ),
    { width: s(375), height: s(144) },
  );
  return Buffer.from(await image.arrayBuffer());
}
