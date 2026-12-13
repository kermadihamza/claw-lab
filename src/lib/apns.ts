import http2 from "node:http2";
import type { AppleWalletConfig } from "@/lib/apple-wallet";

const APNS_HOST = "https://api.push.apple.com";

/**
 * Notifications APNs pour les passes Wallet : charge utile vide, sujet = Pass Type ID,
 * authentification par le certificat du pass. L'iPhone retélécharge ensuite le pass
 * (web service Apple), et affiche un message si un champ « changeMessage » a changé.
 *
 * Renvoie les jetons refusés définitivement (appareil qui a supprimé la carte), à oublier.
 */
export async function sendPassPushes(pushTokens: string[], config: AppleWalletConfig): Promise<{ sent: number; invalid: string[] }> {
  const tokens = Array.from(new Set(pushTokens)).filter((t) => /^[0-9a-fA-F]{32,200}$/.test(t));
  if (tokens.length === 0) return { sent: 0, invalid: [] };

  const client = http2.connect(APNS_HOST, {
    cert: config.signerCert,
    key: config.signerKey,
    passphrase: config.passphrase,
  });
  client.on("error", (err) => console.error("[apns] connexion", err.message));

  const invalid: string[] = [];
  let sent = 0;
  try {
    await Promise.all(
      tokens.map(
        (token) =>
          new Promise<void>((resolve) => {
            const req = client.request({
              ":method": "POST",
              ":path": `/3/device/${token}`,
              "apns-topic": config.passTypeId,
              "content-type": "application/json",
            });
            let status = 0;
            let body = "";
            req.setTimeout(10_000, () => req.close(http2.constants.NGHTTP2_CANCEL));
            req.on("response", (headers) => (status = Number(headers[":status"] ?? 0)));
            req.on("data", (chunk) => (body += chunk));
            req.on("error", (err) => {
              console.error("[apns] envoi", err.message);
              resolve();
            });
            req.on("close", () => {
              if (status === 200) sent++;
              else if (status === 410 || (status === 400 && body.includes("BadDeviceToken"))) invalid.push(token);
              else if (status) console.error("[apns] refus", status, body.slice(0, 200));
              resolve();
            });
            req.end("{}");
          }),
      ),
    );
  } finally {
    client.close();
  }
  return { sent, invalid };
}
