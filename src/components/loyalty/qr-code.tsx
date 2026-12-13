import QRCode from "qrcode";

/** QR code SVG généré côté serveur (aucune requête vers un service externe). */
export async function QrCode({ value, label, className }: { value: string; label: string; className?: string }) {
  const svg = await QRCode.toString(value, {
    type: "svg",
    margin: 0,
    errorCorrectionLevel: "M",
    color: { dark: "#20242c", light: "#ffffff" },
  });
  return (
    <div
      role="img"
      aria-label={label}
      className={`[&>svg]:block [&>svg]:h-full [&>svg]:w-full ${className ?? ""}`}
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}
