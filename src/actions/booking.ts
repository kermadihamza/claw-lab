"use server";

import { cadeauActif, DOUBLE_LIGNE, NOEL_DEBUT } from "@/lib/noel";
import { getLoyaltyProgram, tamponPrevu, TAMPON_PREVU_LABELS, type TamponPrevu } from "@/lib/loyalty";
import { CADEAUX, NOTE_PREFIXE, cadeauDeLaVisiteuse, cadeauDesNotes, nettoyerRemarques } from "@/lib/cadeau";
import { addMinutes } from "date-fns";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { isSlotStillAvailable } from "@/lib/slots";
import {
  sendBookingConfirmationEmail,
  sendNewBookingNotification,
  sendCancellationNotification,
  sendReviewRequestEmail,
} from "@/lib/mail";
import {
  createCalendarEventForBooking,
  updateCalendarEventForBooking,
  deleteCalendarEvent,
} from "@/lib/google-calendar";
import { bookingSchema, manualBookingSchema, bookingUpdateSchema } from "@/lib/validation";
import { deposeExtraMinutes, deposeLabel, type DeposeChoice } from "@/lib/depose";

const CANCELLATION_CUTOFF_HOURS = 24;

function calendarEventDescription(params: {
  clientName: string;
  clientPhone?: string | null;
  clientEmail?: string | null;
  notes?: string | null;
  depose?: DeposeChoice;
  tampon: TamponPrevu;
}) {
  const lines = [`Cliente : ${params.clientName}`];
  if (params.clientPhone) lines.push(`Téléphone : ${params.clientPhone}`);
  if (params.clientEmail) lines.push(`Email : ${params.clientEmail}`);
  const depLabel = params.depose ? deposeLabel(params.depose) : null;
  if (depLabel) lines.push(depLabel);
  lines.push(`Fidélité : ${TAMPON_PREVU_LABELS[params.tampon].toLowerCase()}`);
  if (params.notes) lines.push(`Notes : ${params.notes}`);
  return lines.join("\n");
}

export type BookingFormState = {
  ok: boolean;
  error?: string;
};

export async function createBooking(input: unknown): Promise<BookingFormState> {
  const parsed = bookingSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Formulaire invalide" };
  }
  const { serviceId, startTime, clientName, clientPhone, clientEmail } = parsed.data;
  // Avant le 25 décembre, le cadeau de Noël tiré au sort est inscrit en tête des remarques
  // (visible dans l'admin, l'agenda et l'email du salon). Pas encore ouvert : il est tiré maintenant.
  // Un seul cadeau par cliente (même email, ou même téléphone) : s'il est déjà sur une réservation
  // non annulée, cette réservation-ci n'en a pas. Si cette réservation a été annulée, le cadeau revient,
  // et c'est le même qu'avant (même en changeant de navigateur).
  let cadeau = null;
  if (cadeauActif()) {
    const memeCliente = [
      { clientEmail: { equals: clientEmail, mode: "insensitive" as const } },
      ...(clientPhone ? [{ clientPhone }] : []),
    ];
    const avecCadeau = await prisma.booking.findMany({
      where: { OR: memeCliente, createdAt: { gte: NOEL_DEBUT }, notes: { startsWith: NOTE_PREFIXE } },
      orderBy: { createdAt: "asc" },
      select: { notes: true, status: true },
    });
    const dejaUtilise = avecCadeau.some((b) => b.status !== "CANCELLED");
    if (!dejaUtilise) cadeau = CADEAUX[cadeauDesNotes(avecCadeau[0]?.notes) ?? cadeauDeLaVisiteuse()];
  }
  // Ce que tape la cliente ne peut pas imiter un cadeau.
  const remarque = nettoyerRemarques(parsed.data.notes);
  const notes = cadeau
    ? [cadeau.note, remarque && `Remarque de la cliente : ${remarque}`].filter(Boolean).join(" · ")
    : remarque;
  const depose: DeposeChoice = parsed.data.depose;

  const service = await prisma.service.findUnique({ where: { id: serviceId } });
  if (!service || !service.active) {
    return { ok: false, error: "Cette prestation n'est plus disponible" };
  }
  const effectiveDepose: DeposeChoice = service.isRemovalService ? "NONE" : depose;

  const start = new Date(startTime);
  if (Number.isNaN(start.getTime())) {
    return { ok: false, error: "Créneau invalide" };
  }
  const end = addMinutes(start, service.durationMinutes + deposeExtraMinutes(effectiveDepose));

  const stillAvailable = await isSlotStillAvailable(serviceId, start, end);
  if (!stillAvailable) {
    return { ok: false, error: "Ce créneau vient d'être réservé, merci d'en choisir un autre." };
  }

  const booking = await prisma.booking.create({
    data: {
      serviceId,
      startTime: start,
      endTime: end,
      clientName,
      clientPhone: clientPhone || null,
      clientEmail,
      notes: notes || null,
      deposeType: effectiveDepose,
    },
  });

  const tampon = tamponPrevu(booking.createdAt, service, await getLoyaltyProgram());
  const settings = await prisma.settings.findUnique({ where: { id: "singleton" } });
  const address = settings?.address ?? "16, rue des Capucins, 6700 Arlon";

  const googleEventId = await createCalendarEventForBooking({
    summary: `${service.name} — ${clientName}`,
    description: calendarEventDescription({ clientName, clientPhone, clientEmail, notes, depose: effectiveDepose, tampon }),
    location: address,
    start,
    end,
  });
  if (googleEventId) {
    await prisma.booking.update({ where: { id: booking.id }, data: { googleEventId } });
  }

  try {
    await sendBookingConfirmationEmail({
      bookingId: booking.id,
      to: clientEmail,
      clientName,
      serviceName: service.name,
      startTime: start,
      endTime: end,
      priceMin: service.priceMin as unknown as string,
      priceMax: service.priceMax as unknown as string | null,
      address,
      deposeLabel: deposeLabel(effectiveDepose),
      cadeauLigne: [cadeau?.ligne, tampon === "double" ? DOUBLE_LIGNE : null].filter(Boolean).join("\n") || null,
    });
  } catch (err) {
    console.error("Échec de l'envoi de l'email de confirmation:", err);
  }

  try {
    await sendNewBookingNotification({
      bookingId: booking.id,
      clientName,
      clientEmail,
      clientPhone: clientPhone || null,
      serviceName: service.name,
      startTime: start,
      endTime: end,
      notes: notes || null,
      tampon,
      address,
      deposeLabel: deposeLabel(effectiveDepose),
    });
  } catch (err) {
    console.error("Échec de l'envoi de la notification de réservation:", err);
  }

  revalidatePath("/admin/reservations");
  redirect(`/reserver/confirmation/${booking.id}`);
}

export async function createManualBooking(input: unknown): Promise<BookingFormState> {
  const parsed = manualBookingSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Formulaire invalide" };
  }
  const { serviceId, startTime, endTime, clientName, clientPhone, clientEmail, notes } = parsed.data;

  const start = new Date(startTime);
  const end = new Date(endTime);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) {
    return { ok: false, error: "Créneau invalide" };
  }

  const service = await prisma.service.findUnique({ where: { id: serviceId } });
  if (!service) {
    return { ok: false, error: "Prestation introuvable" };
  }
  const effectiveDepose: DeposeChoice = service.isRemovalService ? "NONE" : parsed.data.depose;

  const stillAvailable = await isSlotStillAvailable(serviceId, start, end);
  if (!stillAvailable) {
    return { ok: false, error: "Ce créneau chevauche un autre rendez-vous ou blocage." };
  }

  const booking = await prisma.booking.create({
    data: {
      serviceId,
      startTime: start,
      endTime: end,
      clientName,
      clientPhone: clientPhone || null,
      clientEmail: clientEmail || null,
      notes: notes || null,
      deposeType: effectiveDepose,
    },
    include: { service: true },
  });

  const tampon = tamponPrevu(booking.createdAt, service, await getLoyaltyProgram());
  const settings = await prisma.settings.findUnique({ where: { id: "singleton" } });
  const address = settings?.address ?? "16, rue des Capucins, 6700 Arlon";

  const googleEventId = await createCalendarEventForBooking({
    summary: `${booking.service.name} — ${clientName}`,
    description: calendarEventDescription({ clientName, clientPhone, clientEmail, notes, depose: effectiveDepose, tampon }),
    location: address,
    start,
    end,
  });
  if (googleEventId) {
    await prisma.booking.update({ where: { id: booking.id }, data: { googleEventId } });
  }

  if (clientEmail) {
    try {
      await sendBookingConfirmationEmail({
        bookingId: booking.id,
        to: clientEmail,
        clientName,
        serviceName: booking.service.name,
        startTime: start,
        endTime: end,
        priceMin: booking.service.priceMin as unknown as string,
        priceMax: booking.service.priceMax as unknown as string | null,
        address,
        deposeLabel: deposeLabel(effectiveDepose),
      });
    } catch (err) {
      console.error("Échec de l'envoi de l'email de confirmation:", err);
    }
  }

  revalidatePath("/admin/reservations");
  return { ok: true };
}

export async function updateBooking(bookingId: string, input: unknown): Promise<BookingFormState> {
  const parsed = bookingUpdateSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Formulaire invalide" };
  }
  const { serviceId, startTime, endTime, clientName, clientPhone, clientEmail, notes } = parsed.data;

  const start = new Date(startTime);
  const end = new Date(endTime);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) {
    return { ok: false, error: "Créneau invalide" };
  }

  const stillAvailable = await isSlotStillAvailable(serviceId, start, end, bookingId);
  if (!stillAvailable) {
    return { ok: false, error: "Ce créneau chevauche un autre rendez-vous ou blocage." };
  }

  const service = await prisma.service.findUnique({ where: { id: serviceId } });
  if (!service) {
    return { ok: false, error: "Prestation introuvable" };
  }
  const effectiveDepose: DeposeChoice = service.isRemovalService ? "NONE" : parsed.data.depose;

  const existing = await prisma.booking.update({
    where: { id: bookingId },
    data: {
      serviceId,
      startTime: start,
      endTime: end,
      clientName,
      clientPhone: clientPhone || null,
      clientEmail: clientEmail || null,
      notes: notes || null,
      deposeType: effectiveDepose,
    },
  });

  const tampon = tamponPrevu(existing.createdAt, service, await getLoyaltyProgram());
  const settings = await prisma.settings.findUnique({ where: { id: "singleton" } });
  const address = settings?.address ?? "16, rue des Capucins, 6700 Arlon";
  const calendarParams = {
    summary: `${service.name} — ${clientName}`,
    description: calendarEventDescription({ clientName, clientPhone, clientEmail, notes, depose: effectiveDepose, tampon }),
    location: address,
    start,
    end,
  };

  if (existing.googleEventId) {
    await updateCalendarEventForBooking(existing.googleEventId, calendarParams);
  } else {
    const googleEventId = await createCalendarEventForBooking(calendarParams);
    if (googleEventId) {
      await prisma.booking.update({ where: { id: bookingId }, data: { googleEventId } });
    }
  }

  revalidatePath("/admin/reservations");
  revalidatePath("/admin/calendrier");
  revalidatePath("/admin/clients");
  return { ok: true };
}

export async function updateBookingStatus(
  bookingId: string,
  status: "CONFIRMED" | "CANCELLED" | "COMPLETED" | "NO_SHOW"
) {
  const booking = await prisma.booking.update({ where: { id: bookingId }, data: { status } });

  if (status === "CANCELLED" && booking.googleEventId) {
    await deleteCalendarEvent(booking.googleEventId);
    await prisma.booking.update({ where: { id: bookingId }, data: { googleEventId: null } });
  }

  revalidatePath("/admin/reservations");
  revalidatePath("/admin");
}

/** Déclenchée manuellement par l'admin (bouton "Demander un avis"), jamais automatiquement. */
export async function sendReviewRequest(bookingId: string): Promise<{ ok: boolean; error?: string }> {
  const booking = await prisma.booking.findUnique({ where: { id: bookingId } });
  if (!booking) return { ok: false, error: "Rendez-vous introuvable" };
  if (!booking.clientEmail) return { ok: false, error: "Ce client n'a pas d'email enregistré" };

  try {
    await sendReviewRequestEmail({ to: booking.clientEmail, clientName: booking.clientName });
  } catch (err) {
    console.error("Échec de l'envoi de la demande d'avis:", err);
    return { ok: false, error: "Échec de l'envoi de l'email" };
  }

  await prisma.booking.update({ where: { id: bookingId }, data: { reviewRequestSentAt: new Date() } });

  revalidatePath("/admin/clients");
  revalidatePath("/admin/reservations");
  return { ok: true };
}

/** Annulation par la cliente elle-même, autorisée jusqu'à 24h avant le rendez-vous. */
export async function cancelBookingByClient(bookingId: string): Promise<BookingFormState> {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: { service: true },
  });
  if (!booking) {
    return { ok: false, error: "Réservation introuvable." };
  }
  if (booking.status === "CANCELLED") {
    return { ok: true };
  }

  const hoursUntil = (booking.startTime.getTime() - Date.now()) / (60 * 60 * 1000);
  if (hoursUntil < CANCELLATION_CUTOFF_HOURS) {
    return {
      ok: false,
      error: "Il n'est plus possible d'annuler en ligne moins de 24h avant le rendez-vous.",
    };
  }

  await prisma.booking.update({ where: { id: bookingId }, data: { status: "CANCELLED" } });
  revalidatePath("/admin/reservations");
  revalidatePath("/admin");

  if (booking.googleEventId) {
    await deleteCalendarEvent(booking.googleEventId);
    await prisma.booking.update({ where: { id: bookingId }, data: { googleEventId: null } });
  }

  try {
    await sendCancellationNotification({
      clientName: booking.clientName,
      serviceName: booking.service.name,
      startTime: booking.startTime,
      endTime: booking.endTime,
    });
  } catch (err) {
    console.error("Échec de l'envoi de la notification d'annulation:", err);
  }

  return { ok: true };
}

/** Action liée au formulaire de la page d'annulation : annule puis recharge la page pour refléter le nouvel état. */
export async function cancelBookingAction(bookingId: string) {
  await cancelBookingByClient(bookingId);
  redirect(`/reserver/annuler/${bookingId}`);
}

export async function createBlockedSlot(input: { startTime: string; endTime: string; reason?: string }) {
  const start = new Date(input.startTime);
  const end = new Date(input.endTime);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) {
    return { ok: false, error: "Plage invalide" };
  }
  await prisma.blockedSlot.create({
    data: { startTime: start, endTime: end, reason: input.reason || null },
  });
  revalidatePath("/admin/reservations");
  return { ok: true };
}

export async function deleteBlockedSlot(id: string) {
  await prisma.blockedSlot.delete({ where: { id } });
  revalidatePath("/admin/reservations");
}
