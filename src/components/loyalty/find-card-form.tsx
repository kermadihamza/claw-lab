"use client";

import { useFormState, useFormStatus } from "react-dom";
import { requestCardLink, type CardLinkRequestState } from "@/actions/loyalty";

const initialState: CardLinkRequestState = { status: "idle" };

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="w-full rounded-full bg-chrome px-6 py-3 font-semibold text-ink shadow transition hover:scale-[1.01] disabled:opacity-60 sm:w-auto"
    >
      {pending ? "Envoi..." : "Recevoir ma carte"}
    </button>
  );
}

export function FindCardForm() {
  const [state, formAction] = useFormState(requestCardLink, initialState);

  if (state.status === "sent") {
    return (
      <p className="rounded-2xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-900">{state.message}</p>
    );
  }

  return (
    <form action={formAction} className="space-y-3">
      <label className="block text-sm">
        Votre adresse email
        <input
          type="email"
          name="email"
          required
          autoComplete="email"
          inputMode="email"
          placeholder="prenom@exemple.com"
          className="mt-1 w-full rounded-xl border border-ink/20 bg-white px-4 py-3 text-base"
        />
      </label>
      {state.status === "error" && <p className="text-sm font-medium text-red-700">{state.message}</p>}
      <SubmitButton />
      <p className="text-xs text-ink-light">
        Utilisez l&apos;adresse donnée lors de votre réservation. Le lien de votre carte vous est envoyé par email.
      </p>
    </form>
  );
}
