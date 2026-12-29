import type { TamponPrevu } from "@/lib/loyalty";
import nodemailer from "nodemailer";
import {
  bookingConfirmationEmail,
  bookingReminderEmail,
  reviewRequestEmail,
  newBookingNotificationEmail,
  cancellationNotificationEmail,
  loyaltyCardEmail,
} from "@/lib/email-templates";
import { buildBookingICS } from "@/lib/ics";

function getTransporter() {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS } = process.env;
  if (!SMTP_HOST || !SMTP_PORT || !SMTP_USER || !SMTP_PASS) {
    return null;
  }

  return nodemailer.createTransport({
    host: SMTP_HOST,
    port: Number(SMTP_PORT),
    secure: Number(SMTP_PORT) === 465,
    auth: { user: SMTP_USER, pass: SMTP_PASS },
  });
}

function fromAddress() {
  return process.env.MAIL_FROM ?? process.env.SMTP_USER ?? "Claw lab <no-reply@clawlab.be>";
}

function icsAttachment(params: { bookingId: string; summary: string; location: string; startTime: Date; endTime: Date }) {
  const ics = buildBookingICS({
    uid: `${params.bookingId}@clawlab.be`,
    summary: params.summary,
    location: params.location,
    start: params.startTime,
    end: params.endTime,
  });
  return {
    filename: "rdv-clawlab.ics",
    content: ics,
    contentType: "text/calendar; charset=utf-8; method=PUBLISH",
  };
}

export async function sendBookingConfirmationEmail(params: {
  bookingId: string;
  to: string;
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
  const t = getTransporter();
  if (!t) {
    console.warn("SMTP non configuré (SMTP_HOST/PORT/USER/PASS manquants) : email de confirmation non envoyé.");
    return;
  }

  const { subject, text, html } = bookingConfirmationEmail(params);
  await t.sendMail({
    from: fromAddress(),
    replyTo: process.env.SMTP_USER,
    to: params.to,
    subject,
    text,
    html,
    attachments: [
      icsAttachment({
        bookingId: params.bookingId,
        summary: `${params.serviceName} — Claw lab`,
        location: params.address,
        startTime: params.startTime,
        endTime: params.endTime,
      }),
    ],
  });
}

/** Rappel envoyé la veille du rendez-vous, pour réduire les absences. */
export async function sendBookingReminderEmail(params: {
  bookingId: string;
  to: string;
  clientName: string;
  serviceName: string;
  startTime: Date;
  endTime: Date;
  address: string;
}) {
  const t = getTransporter();
  if (!t) {
    console.warn("SMTP non configuré : rappel de rendez-vous non envoyé.");
    return;
  }

  const { subject, text, html } = bookingReminderEmail(params);
  await t.sendMail({
    from: fromAddress(),
    replyTo: process.env.SMTP_USER,
    to: params.to,
    subject,
    text,
    html,
  });
}

/** Envoyée manuellement par l'admin (bouton "Demander un avis") après la visite d'une cliente. */
export async function sendReviewRequestEmail(params: { to: string; clientName: string }) {
  const reviewUrl = process.env.GOOGLE_REVIEW_URL;
  const t = getTransporter();
  if (!t || !reviewUrl) {
    console.warn("SMTP ou GOOGLE_REVIEW_URL non configuré : demande d'avis non envoyée.");
    return;
  }

  const { subject, text, html } = reviewRequestEmail({ clientName: params.clientName, reviewUrl });
  await t.sendMail({
    from: fromAddress(),
    replyTo: process.env.SMTP_USER,
    to: params.to,
    subject,
    text,
    html,
  });
}

/** Notifie le salon (adresse NOTIFY_EMAIL, ou SMTP_USER par défaut) d'une nouvelle réservation. */
export async function sendNewBookingNotification(params: {
  bookingId: string;
  clientName: string;
  clientEmail: string;
  clientPhone: string | null;
  serviceName: string;
  startTime: Date;
  endTime: Date;
  notes: string | null;
  tampon: TamponPrevu;
  address: string;
  deposeLabel?: string | null;
}) {
  const t = getTransporter();
  const notifyTo = process.env.NOTIFY_EMAIL || process.env.SMTP_USER;
  if (!t || !notifyTo) {
    console.warn("SMTP non configuré : notification de nouvelle réservation non envoyée.");
    return;
  }

  const { subject, text, html } = newBookingNotificationEmail(params);
  await t.sendMail({
    from: fromAddress(),
    replyTo: params.clientEmail,
    to: notifyTo,
    subject,
    text,
    html,
    attachments: [
      icsAttachment({
        bookingId: params.bookingId,
        summary: `${params.serviceName} — ${params.clientName}`,
        location: params.address,
        startTime: params.startTime,
        endTime: params.endTime,
      }),
    ],
  });
}

/** Notifie le salon qu'une cliente a annulé son rendez-vous en ligne. */
export async function sendCancellationNotification(params: {
  clientName: string;
  serviceName: string;
  startTime: Date;
  endTime: Date;
}) {
  const t = getTransporter();
  const notifyTo = process.env.NOTIFY_EMAIL || process.env.SMTP_USER;
  if (!t || !notifyTo) {
    console.warn("SMTP non configuré : notification d'annulation non envoyée.");
    return;
  }

  const { subject, text, html } = cancellationNotificationEmail(params);
  await t.sendMail({ from: fromAddress(), to: notifyTo, subject, text, html });
}

/** Envoie à la cliente le lien de sa carte de fidélité. Renvoie false si le SMTP n'est pas configuré. */
export async function sendLoyaltyCardEmail(params: {
  to: string;
  clientName: string;
  cardPath: string;
  stampsCurrent: number;
  stampsRequired: number;
  rewardLabel: string;
  rewardsAvailable: number;
}): Promise<boolean> {
  const t = getTransporter();
  if (!t) {
    console.warn("SMTP non configuré : lien de carte de fidélité non envoyé.");
    return false;
  }

  const { to, ...templateParams } = params;
  const { subject, text, html } = loyaltyCardEmail(templateParams);
  await t.sendMail({ from: fromAddress(), replyTo: process.env.SMTP_USER, to, subject, text, html });
  return true;
}
