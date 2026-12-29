import { TAMPON_PREVU_LABELS, type TamponPrevu } from "@/lib/loyalty";
import { formatDateLong, formatEUR, formatTime } from "@/lib/format";

/** Toujours le vrai domaine public, même si l'action est déclenchée depuis un serveur local en dev. */
function siteUrl() {
  return (process.env.PUBLIC_SITE_URL ?? process.env.NEXTAUTH_URL ?? "http://localhost:3000").replace(/\/$/, "");
}

function calendarUrl(bookingId: string) {
  return `${siteUrl()}/api/bookings/${bookingId}/ics`;
}

function cancelUrl(bookingId: string) {
  return `${siteUrl()}/reserver/annuler/${bookingId}`;
}

function calendarButtonHtml(bookingId: string) {
  return `<p style="margin:20px 0 0;text-align:center;">
  <a href="${calendarUrl(bookingId)}" style="display:inline-block;background-color:#4c6a97;color:#ffffff;text-decoration:none;font-family:Arial,Helvetica,sans-serif;font-size:14px;font-weight:700;padding:12px 24px;border-radius:9999px;">
    📅 Ajouter au calendrier
  </a>
</p>`;
}

function instagramButtonHtml() {
  return `<p style="margin:12px 0 0;text-align:center;">
  <a href="https://www.instagram.com/the_clawlab/" style="display:inline-block;background-color:#e2e5e8;color:#20242c;text-decoration:none;font-family:Arial,Helvetica,sans-serif;font-size:14px;font-weight:700;padding:12px 24px;border-radius:9999px;">
    📷 Suivre @the_clawlab
  </a>
</p>`;
}

function reviewButtonHtml(reviewUrl: string) {
  return `<p style="margin:24px 0 0;text-align:center;">
  <a href="${reviewUrl}" style="display:inline-block;background-color:#4c6a97;color:#ffffff;text-decoration:none;font-family:Arial,Helvetica,sans-serif;font-size:16px;font-weight:700;padding:16px 32px;border-radius:9999px;box-shadow:0 8px 20px rgba(76,106,151,0.35);">
    ⭐ Laisser un avis Google
  </a>
</p>
<p style="margin:10px 0 0;text-align:center;font-family:Arial,Helvetica,sans-serif;font-size:12px;color:#8a8f98;">
  Ça prend 30 secondes, promis.
</p>`;
}

export function bookingConfirmationEmail(params: {
  bookingId: string;
  clientName: string;
  serviceName: string;
  startTime: Date;
  endTime: Date;
  priceMin: number | string;
  priceMax: number | string | null;
  address: string;
  deposeLabel?: string | null;
  cadeauLigne?: string | null;
}) {
  const { bookingId, clientName, serviceName, startTime, endTime, priceMin, priceMax, address, deposeLabel, cadeauLigne } = params;
  const logoUrl = `${siteUrl()}/logo_clawlab.png`;

  const priceLabel =
    priceMax != null
      ? `${formatEUR(priceMin).replace(",00", "")} - ${formatEUR(priceMax)} (selon complexité)`
      : formatEUR(priceMin);

  const subject = "Confirmation de votre rendez-vous — Claw lab";

  const text = `À bientôt, ${clientName} !

${serviceName}
${formatDateLong(startTime)}
${formatTime(startTime)} - ${formatTime(endTime)}
À régler au salon : ${priceLabel}
${cadeauLigne ? `${cadeauLigne}\n` : ""}${deposeLabel ? `${deposeLabel}\n` : ""}
Blancaa Institut — ${address}
Paiement au salon.

Ajouter au calendrier : ${calendarUrl(bookingId)}

En attendant votre rendez-vous, suivez-nous sur Instagram : https://www.instagram.com/the_clawlab/

Besoin d'annuler ? C'est possible jusqu'à 24h avant votre rendez-vous : ${cancelUrl(bookingId)}`;

  const html = `<!doctype html>
<html lang="fr">
  <body style="margin:0;padding:32px 16px;background-color:#faf7f0;font-family:Georgia,'Times New Roman',serif;color:#20242c;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;margin:0 auto;">
      <tr>
        <td style="text-align:center;padding-bottom:24px;">
          <img src="${logoUrl}" alt="Claw lab" width="72" height="72" style="border-radius:9999px;display:inline-block;" />
        </td>
      </tr>
      <tr>
        <td style="text-align:center;">
          <p style="margin:0;font-family:Arial,Helvetica,sans-serif;font-size:12px;letter-spacing:3px;text-transform:uppercase;color:#4c6a97;">
            Réservation confirmée
          </p>
          <h1 style="margin:12px 0 0;font-size:28px;font-weight:700;color:#20242c;">À bientôt, ${clientName} !</h1>
        </td>
      </tr>
      <tr>
        <td style="padding-top:28px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#ffffff;border:1px solid rgba(32,36,44,0.1);border-radius:16px;">
            <tr>
              <td style="padding:24px;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.6;">
                <p style="margin:0;font-size:17px;font-weight:700;font-family:Georgia,serif;color:#20242c;">${serviceName}</p>
                <p style="margin:12px 0 0;text-transform:capitalize;">${formatDateLong(startTime)}</p>
                <p style="margin:4px 0 0;">${formatTime(startTime)} - ${formatTime(endTime)}</p>
                <p style="margin:16px 0 0;font-weight:700;">À régler au salon : ${priceLabel}</p>
                ${cadeauLigne ? cadeauLigne.split("\n").map((l) => `<p style="margin:8px 0 0;font-weight:700;color:#3e567b;">${l}</p>`).join("") : ""}
                ${deposeLabel ? `<p style="margin:8px 0 0;color:#4c6a97;">${deposeLabel}</p>` : ""}
              </td>
            </tr>
          </table>
          ${calendarButtonHtml(bookingId)}
          ${instagramButtonHtml()}
        </td>
      </tr>
      <tr>
        <td style="padding-top:28px;text-align:center;font-family:Arial,Helvetica,sans-serif;font-size:13px;color:#454c5a;">
          <p style="margin:0;">Blancaa Institut — ${address}</p>
          <p style="margin:8px 0 0;">Paiement au salon.</p>
          <p style="margin:16px 0 0;">
            Besoin d&apos;annuler ? C&apos;est possible jusqu&apos;à 24h avant votre rendez-vous :
            <a href="${cancelUrl(bookingId)}" style="color:#4c6a97;">annuler ma réservation</a>.
          </p>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  return { subject, text, html };
}

export function bookingReminderEmail(params: {
  bookingId: string;
  clientName: string;
  serviceName: string;
  startTime: Date;
  endTime: Date;
  address: string;
}) {
  const { bookingId, clientName, serviceName, startTime, endTime, address } = params;
  const logoUrl = `${siteUrl()}/logo_clawlab.png`;
  const subject = "Rappel — votre rendez-vous demain chez Claw lab";

  const text = `À demain, ${clientName} !

Petit rappel de votre rendez-vous :
${serviceName}
${formatDateLong(startTime)}
${formatTime(startTime)} - ${formatTime(endTime)}

Blancaa Institut — ${address}
Paiement au salon.

Un empêchement ? Merci de nous prévenir en annulant directement : ${cancelUrl(bookingId)}`;

  const html = `<!doctype html>
<html lang="fr">
  <body style="margin:0;padding:32px 16px;background-color:#faf7f0;font-family:Georgia,'Times New Roman',serif;color:#20242c;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;margin:0 auto;">
      <tr>
        <td style="text-align:center;padding-bottom:24px;">
          <img src="${logoUrl}" alt="Claw lab" width="72" height="72" style="border-radius:9999px;display:inline-block;" />
        </td>
      </tr>
      <tr>
        <td style="text-align:center;">
          <p style="margin:0;font-family:Arial,Helvetica,sans-serif;font-size:12px;letter-spacing:3px;text-transform:uppercase;color:#4c6a97;">
            Rappel de rendez-vous
          </p>
          <h1 style="margin:12px 0 0;font-size:28px;font-weight:700;color:#20242c;">À demain, ${clientName} !</h1>
        </td>
      </tr>
      <tr>
        <td style="padding-top:28px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#ffffff;border:1px solid rgba(32,36,44,0.1);border-radius:16px;">
            <tr>
              <td style="padding:24px;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.6;">
                <p style="margin:0;font-size:17px;font-weight:700;font-family:Georgia,serif;color:#20242c;">${serviceName}</p>
                <p style="margin:12px 0 0;text-transform:capitalize;">${formatDateLong(startTime)}</p>
                <p style="margin:4px 0 0;">${formatTime(startTime)} - ${formatTime(endTime)}</p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
      <tr>
        <td style="padding-top:28px;text-align:center;font-family:Arial,Helvetica,sans-serif;font-size:13px;color:#454c5a;">
          <p style="margin:0;">Blancaa Institut — ${address}</p>
          <p style="margin:8px 0 0;">Paiement au salon.</p>
          <p style="margin:16px 0 0;">
            Un empêchement ? Merci de nous prévenir en annulant directement :
            <a href="${cancelUrl(bookingId)}" style="color:#4c6a97;">annuler ma réservation</a>.
          </p>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  return { subject, text, html };
}

export function reviewRequestEmail(params: { clientName: string; reviewUrl: string }) {
  const { clientName, reviewUrl } = params;
  const logoUrl = `${siteUrl()}/logo_clawlab.png`;
  const subject = "⭐ Un petit mot pour nous, ça compte énormément — Claw lab";

  const text = `Merci de votre visite, ${clientName} !

Nous espérons que vous repartez avec de jolis ongles et le sourire. Si vous avez 30 secondes, un avis Google nous aiderait énormément à nous faire connaître :

${reviewUrl}

Merci du fond du cœur !
L'équipe Claw Lab`;

  const html = `<!doctype html>
<html lang="fr">
  <body style="margin:0;padding:32px 16px;background-color:#faf7f0;font-family:Georgia,'Times New Roman',serif;color:#20242c;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;margin:0 auto;">
      <tr>
        <td style="text-align:center;padding-bottom:24px;">
          <img src="${logoUrl}" alt="Claw lab" width="72" height="72" style="border-radius:9999px;display:inline-block;" />
        </td>
      </tr>
      <tr>
        <td style="text-align:center;">
          <p style="margin:0;font-family:Arial,Helvetica,sans-serif;font-size:12px;letter-spacing:3px;text-transform:uppercase;color:#4c6a97;">
            Merci de votre visite
          </p>
          <h1 style="margin:12px 0 0;font-size:28px;font-weight:700;color:#20242c;">Merci, ${clientName} !</h1>
        </td>
      </tr>
      <tr>
        <td style="padding-top:24px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#ffffff;border:1px solid rgba(32,36,44,0.1);border-radius:16px;">
            <tr>
              <td style="padding:28px 24px;font-family:Arial,Helvetica,sans-serif;text-align:center;">
                <p style="margin:0;font-size:24px;letter-spacing:4px;">⭐️⭐️⭐️⭐️⭐️</p>
                <p style="margin:16px 0 0;font-size:14px;line-height:1.6;">
                  Nous espérons que vous repartez avec de jolis ongles et le sourire.
                  Un petit avis Google ne vous prendra que 30 secondes, et ça nous aide
                  <strong>énormément</strong> à nous faire connaître.
                </p>
                ${reviewButtonHtml(reviewUrl)}
              </td>
            </tr>
          </table>
        </td>
      </tr>
      <tr>
        <td style="padding-top:28px;text-align:center;font-family:Arial,Helvetica,sans-serif;font-size:13px;color:#454c5a;">
          <p style="margin:0;">Merci du fond du cœur !</p>
          <p style="margin:4px 0 0;text-transform:none;">L&apos;équipe Claw Lab</p>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  return { subject, text, html };
}

export function newBookingNotificationEmail(params: {
  bookingId: string;
  clientName: string;
  clientEmail: string;
  clientPhone: string | null;
  serviceName: string;
  startTime: Date;
  endTime: Date;
  notes: string | null;
  tampon: TamponPrevu;
  deposeLabel?: string | null;
}) {
  const { bookingId, clientName, clientEmail, clientPhone, serviceName, startTime, endTime, notes, deposeLabel, tampon } = params;
  const subject = `Nouvelle réservation — ${clientName}${tampon === "double" ? " (double tampon)" : ""}`;
  const fidelite = `Fidélité : ${TAMPON_PREVU_LABELS[tampon].toLowerCase()}`;

  const text = `Nouvelle réservation reçue.

${serviceName}
${formatDateLong(startTime)}
${formatTime(startTime)} - ${formatTime(endTime)}
${deposeLabel ? `${deposeLabel}\n` : ""}${fidelite}

Client : ${clientName}
Email : ${clientEmail}
Téléphone : ${clientPhone ?? "non renseigné"}
${notes ? `Remarques : ${notes}` : ""}

Ajouter au calendrier : ${calendarUrl(bookingId)}`;

  const html = `<!doctype html>
<html lang="fr">
  <body style="margin:0;padding:32px 16px;background-color:#faf7f0;font-family:Arial,Helvetica,sans-serif;color:#20242c;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;margin:0 auto;">
      <tr>
        <td>
          <p style="margin:0;font-size:12px;letter-spacing:3px;text-transform:uppercase;color:#4c6a97;">
            Nouvelle réservation
          </p>
          <h1 style="margin:8px 0 0;font-size:22px;font-weight:700;font-family:Georgia,serif;color:#20242c;">${serviceName}</h1>
        </td>
      </tr>
      <tr>
        <td style="padding-top:20px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#ffffff;border:1px solid rgba(32,36,44,0.1);border-radius:16px;">
            <tr>
              <td style="padding:20px;font-size:14px;line-height:1.6;">
                <p style="margin:0;text-transform:capitalize;">${formatDateLong(startTime)}</p>
                <p style="margin:4px 0 0;">${formatTime(startTime)} - ${formatTime(endTime)}</p>
                ${deposeLabel ? `<p style="margin:8px 0 0;font-weight:700;color:#4c6a97;">${deposeLabel}</p>` : ""}
                <p style="margin:12px 0 0;"><span style="display:inline-block;padding:6px 12px;border-radius:999px;font-weight:700;${tampon === "double" ? "background-color:#20242c;color:#faf7f0;" : "background-color:#eef0f1;color:#20242c;"}">${fidelite}</span></p>
                <hr style="margin:16px 0;border:none;border-top:1px solid rgba(32,36,44,0.1);" />
                <p style="margin:0;font-weight:700;">${clientName}</p>
                <p style="margin:4px 0 0;">${clientEmail}</p>
                <p style="margin:4px 0 0;">${clientPhone ?? "Téléphone non renseigné"}</p>
                ${notes ? `<p style="margin:12px 0 0;font-style:italic;">${notes}</p>` : ""}
              </td>
            </tr>
          </table>
          ${calendarButtonHtml(bookingId)}
        </td>
      </tr>
    </table>
  </body>
</html>`;

  return { subject, text, html };
}

export function cancellationNotificationEmail(params: {
  clientName: string;
  serviceName: string;
  startTime: Date;
  endTime: Date;
}) {
  const { clientName, serviceName, startTime, endTime } = params;
  const subject = `Réservation annulée — ${clientName}`;

  const text = `${clientName} vient d'annuler son rendez-vous.

${serviceName}
${formatDateLong(startTime)}
${formatTime(startTime)} - ${formatTime(endTime)}

Ce créneau est de nouveau disponible.`;

  const html = `<!doctype html>
<html lang="fr">
  <body style="margin:0;padding:32px 16px;background-color:#faf7f0;font-family:Arial,Helvetica,sans-serif;color:#20242c;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;margin:0 auto;">
      <tr>
        <td>
          <p style="margin:0;font-size:12px;letter-spacing:3px;text-transform:uppercase;color:#b23b3b;">
            Réservation annulée
          </p>
          <h1 style="margin:8px 0 0;font-size:22px;font-weight:700;font-family:Georgia,serif;color:#20242c;">${serviceName}</h1>
        </td>
      </tr>
      <tr>
        <td style="padding-top:20px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#ffffff;border:1px solid rgba(32,36,44,0.1);border-radius:16px;">
            <tr>
              <td style="padding:20px;font-size:14px;line-height:1.6;">
                <p style="margin:0;text-transform:capitalize;">${formatDateLong(startTime)}</p>
                <p style="margin:4px 0 0;">${formatTime(startTime)} - ${formatTime(endTime)}</p>
                <hr style="margin:16px 0;border:none;border-top:1px solid rgba(32,36,44,0.1);" />
                <p style="margin:0;">${clientName} a annulé ce rendez-vous. Ce créneau est de nouveau disponible.</p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  return { subject, text, html };
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Lien vers la carte de fidélité numérique (demandé depuis /fidelite ou envoyé par l'admin). */
export function loyaltyCardEmail(params: {
  clientName: string;
  cardPath: string;
  stampsCurrent: number;
  stampsRequired: number;
  rewardLabel: string;
  rewardsAvailable: number;
}) {
  const { stampsCurrent, stampsRequired, rewardsAvailable } = params;
  const clientName = escapeHtml(params.clientName);
  const rewardLabel = escapeHtml(params.rewardLabel);
  const cardUrl = `${siteUrl()}${params.cardPath}`;
  const logoUrl = `${siteUrl()}/logo_clawlab.png`;
  const remaining = Math.max(0, stampsRequired - stampsCurrent);
  const subject = "Votre carte de fidélité Claw lab";

  const status =
    rewardsAvailable > 0
      ? `Vous avez une récompense à utiliser : ${params.rewardLabel}.`
      : `${stampsCurrent} tampon${stampsCurrent > 1 ? "s" : ""} sur ${stampsRequired}. Encore ${remaining} visite${remaining > 1 ? "s" : ""} avant : ${params.rewardLabel}.`;

  const text = `Bonjour ${params.clientName},

Voici le lien de votre carte de fidélité Claw lab :
${cardUrl}

${status}

Gardez-la sur votre téléphone : ouvrez le lien puis ajoutez la page à votre écran d'accueil. Au salon, montrez le QR code de la carte pour recevoir votre tampon.

À bientôt !
L'équipe Claw Lab`;

  const html = `<!doctype html>
<html lang="fr">
  <body style="margin:0;padding:32px 16px;background-color:#faf7f0;font-family:Georgia,'Times New Roman',serif;color:#20242c;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;margin:0 auto;">
      <tr>
        <td style="text-align:center;padding-bottom:24px;">
          <img src="${logoUrl}" alt="Claw lab" width="72" height="72" style="border-radius:9999px;display:inline-block;" />
        </td>
      </tr>
      <tr>
        <td style="text-align:center;">
          <p style="margin:0;font-family:Arial,Helvetica,sans-serif;font-size:12px;letter-spacing:3px;text-transform:uppercase;color:#4c6a97;">
            Carte de fidélité
          </p>
          <h1 style="margin:12px 0 0;font-size:28px;font-weight:700;color:#20242c;">Bonjour ${clientName}</h1>
        </td>
      </tr>
      <tr>
        <td style="padding-top:24px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#20242c;border-radius:20px;">
            <tr>
              <td style="padding:28px 24px;font-family:Arial,Helvetica,sans-serif;text-align:center;color:#f1ede1;">
                <p style="margin:0;font-size:40px;font-weight:700;font-family:Georgia,'Times New Roman',serif;">${stampsCurrent}<span style="font-size:20px;color:#a9b0b9;"> / ${stampsRequired}</span></p>
                <p style="margin:6px 0 0;font-size:12px;letter-spacing:2px;text-transform:uppercase;color:#a9b0b9;">tampons</p>
                <p style="margin:18px 0 0;font-size:14px;line-height:1.6;">
                  ${
                    rewardsAvailable > 0
                      ? `Vous avez une récompense à utiliser : <strong>${rewardLabel}</strong>.`
                      : `Encore ${remaining} visite${remaining > 1 ? "s" : ""} avant : <strong>${rewardLabel}</strong>.`
                  }
                </p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
      <tr>
        <td style="padding-top:24px;text-align:center;">
          <a href="${cardUrl}" style="display:inline-block;background-color:#4c6a97;color:#ffffff;text-decoration:none;font-family:Arial,Helvetica,sans-serif;font-size:16px;font-weight:700;padding:16px 32px;border-radius:9999px;">
            Ouvrir ma carte
          </a>
          <p style="margin:16px 0 0;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.6;color:#454c5a;">
            Ajoutez la page à votre écran d&apos;accueil pour la garder sous la main.
            Au salon, montrez le QR code de la carte pour recevoir votre tampon.
          </p>
        </td>
      </tr>
      <tr>
        <td style="padding-top:28px;text-align:center;font-family:Arial,Helvetica,sans-serif;font-size:13px;color:#454c5a;">
          <p style="margin:0;">À bientôt !</p>
          <p style="margin:4px 0 0;">L&apos;équipe Claw Lab</p>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  return { subject, text, html };
}
