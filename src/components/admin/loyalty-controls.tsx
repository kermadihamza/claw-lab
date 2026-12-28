"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  clearWalletMessage,
  createLoyaltyCard,
  sendWalletMessage,
  updateCardContact,
  updateLoyaltyProgram,
} from "@/actions/loyalty";
import type { LoyaltyActionResult } from "@/lib/loyalty";

type ActionFn = (force?: boolean) => Promise<LoyaltyActionResult | void>;

/**
 * Bouton générique pour une action fidélité (tampon, récompense utilisée, nouveau lien...).
 * Si l'action répond ALREADY_TODAY (déjà un tampon aujourd'hui), propose « Ajouter quand même ».
 */
export function LoyaltyActionButton({
  action,
  label,
  pendingLabel = "...",
  confirmMessage,
  successMessage,
  variant = "link",
}: {
  action: ActionFn;
  label: string;
  pendingLabel?: string;
  confirmMessage?: string;
  successMessage?: string;
  variant?: "link" | "primary" | "secondary" | "danger";
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [canForce, setCanForce] = useState(false);
  const [isPending, startTransition] = useTransition();

  function run(force = false) {
    if (confirmMessage && !force && !window.confirm(confirmMessage)) return;
    startTransition(async () => {
      setError(null);
      setNotice(null);
      const result = await action(force);
      if (result && !result.ok) {
        setCanForce(result.code === "ALREADY_TODAY");
        setError(result.error);
        return;
      }
      setCanForce(false);
      if (result?.ok && result.rewardsEarned) setNotice(result.bonus ? "Double tampon ajouté. Récompense débloquée !" : "Récompense débloquée !");
      else if (result?.ok && result.bonus) setNotice("Double tampon ajouté (réservation du 24 décembre au 4 janvier).");
      else if (successMessage) setNotice(successMessage);
      router.refresh();
    });
  }

  const styles: Record<typeof variant, string> = {
    link: "text-xs font-medium underline",
    primary: "rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-cream-50 hover:bg-ink-light",
    secondary: "rounded-lg border border-ink/20 px-3 py-1.5 text-sm font-medium hover:bg-ink/5",
    danger: "text-xs font-medium text-red-700 underline",
  };

  return (
    <div>
      <button type="button" disabled={isPending} onClick={() => run(false)} className={`${styles[variant]} disabled:opacity-60`}>
        {isPending ? pendingLabel : label}
      </button>
      {error && (
        <p className="mt-1 text-xs font-medium text-red-700">
          {error}
          {canForce && (
            <button type="button" onClick={() => run(true)} disabled={isPending} className="ml-2 underline">
              Ajouter quand même
            </button>
          )}
        </p>
      )}
      {notice && <p className="mt-1 text-xs font-medium text-green-700">{notice}</p>}
    </div>
  );
}

export function CopyLinkButton({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }}
      className="rounded-lg border border-ink/20 px-3 py-1.5 text-sm font-medium hover:bg-ink/5"
    >
      {copied ? "Lien copié" : "Copier le lien"}
    </button>
  );
}

type ProgramData = {
  active: boolean;
  stampsRequired: number;
  rewardLabel: string;
  countRemovalServices: boolean;
};

export function LoyaltyProgramForm({ program }: { program: ProgramData }) {
  const router = useRouter();
  const [form, setForm] = useState(program);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaved(false);
    startTransition(async () => {
      const result = await updateLoyaltyProgram(form);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setSaved(true);
      router.refresh();
    });
  }

  return (
    <div className="rounded-2xl border border-ink/10 p-5">
      <h2 className="font-display text-lg font-semibold">Règles du programme</h2>
      <form onSubmit={handleSubmit} className="mt-4 space-y-3 text-sm">
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={form.active}
            onChange={(e) => setForm({ ...form, active: e.target.checked })}
          />
          Programme actif
        </label>
        <label className="block">
          Nombre de tampons pour une récompense
          <input
            type="number"
            min={1}
            max={50}
            required
            value={form.stampsRequired}
            onChange={(e) => setForm({ ...form, stampsRequired: Number(e.target.value) })}
            className="mt-1 w-full rounded-lg border border-ink/20 px-3 py-2"
          />
        </label>
        <label className="block">
          Récompense
          <input
            required
            maxLength={120}
            value={form.rewardLabel}
            onChange={(e) => setForm({ ...form, rewardLabel: e.target.value })}
            className="mt-1 w-full rounded-lg border border-ink/20 px-3 py-2"
          />
        </label>
        <label className="flex items-start gap-2">
          <input
            type="checkbox"
            className="mt-0.5"
            checked={form.countRemovalServices}
            onChange={(e) => setForm({ ...form, countRemovalServices: e.target.checked })}
          />
          Les déposes seules donnent aussi un tampon
        </label>
        <p className="text-xs text-ink-light">
          Un tampon par jour et par cliente. Une récompense déjà gagnée garde son libellé si vous le changez ensuite.
        </p>
        {error && <p className="font-medium text-red-700">{error}</p>}
        {saved && <p className="font-medium text-green-700">Enregistré.</p>}
        <button
          type="submit"
          disabled={isPending}
          className="rounded-lg bg-ink px-4 py-2 font-semibold text-cream-50 hover:bg-ink-light disabled:opacity-60"
        >
          {isPending ? "Enregistrement..." : "Enregistrer"}
        </button>
      </form>
    </div>
  );
}

type Contact = { name: string; email: string; phone: string };

function ContactFields({ form, setForm }: { form: Contact; setForm: (c: Contact) => void }) {
  return (
    <>
      <label className="block">
        Nom
        <input
          required
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
          className="mt-1 w-full rounded-lg border border-ink/20 px-3 py-2"
        />
      </label>
      <label className="block">
        Email
        <input
          type="email"
          value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })}
          className="mt-1 w-full rounded-lg border border-ink/20 px-3 py-2"
        />
      </label>
      <label className="block">
        Téléphone
        <input
          type="tel"
          value={form.phone}
          onChange={(e) => setForm({ ...form, phone: e.target.value })}
          className="mt-1 w-full rounded-lg border border-ink/20 px-3 py-2"
        />
      </label>
    </>
  );
}

export function NewLoyaltyCardForm() {
  const router = useRouter();
  const [form, setForm] = useState<Contact>({ name: "", email: "", phone: "" });
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = await createLoyaltyCard(form);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      router.push(`/admin/fidelite/${result.cardId}`);
    });
  }

  return (
    <div className="rounded-2xl border border-ink/10 p-5">
      <h2 className="font-display text-lg font-semibold">Nouvelle carte</h2>
      <p className="mt-1 text-xs text-ink-light">
        Si une carte existe déjà pour cet email ou ce téléphone, elle est simplement ouverte.
      </p>
      <form onSubmit={handleSubmit} className="mt-4 space-y-3 text-sm">
        <ContactFields form={form} setForm={setForm} />
        {error && <p className="font-medium text-red-700">{error}</p>}
        <button
          type="submit"
          disabled={isPending}
          className="rounded-lg bg-ink px-4 py-2 font-semibold text-cream-50 hover:bg-ink-light disabled:opacity-60"
        >
          {isPending ? "Création..." : "Créer la carte"}
        </button>
      </form>
    </div>
  );
}

/** Crée (ou retrouve) la carte d'une cliente déjà connue par ses rendez-vous, puis l'ouvre. */
export function CreateCardForClientButton({
  name,
  email,
  phone,
  label = "Créer sa carte",
}: {
  name: string;
  email: string | null;
  phone: string | null;
  label?: string;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  return (
    <div>
      <button
        type="button"
        disabled={isPending}
        onClick={() =>
          startTransition(async () => {
            setError(null);
            const result = await createLoyaltyCard({ name, email: email ?? "", phone: phone ?? "" });
            if (!result.ok) {
              setError(result.error);
              return;
            }
            router.push(`/admin/fidelite/${result.cardId}`);
          })
        }
        className="text-xs font-medium underline disabled:opacity-60"
      >
        {isPending ? "Création..." : label}
      </button>
      {error && <p className="mt-1 text-xs font-medium text-red-700">{error}</p>}
    </div>
  );
}

export function CardContactForm({ cardId, contact }: { cardId: string; contact: Contact }) {
  const router = useRouter();
  const [form, setForm] = useState<Contact>(contact);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaved(false);
    startTransition(async () => {
      const result = await updateCardContact(cardId, form);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setSaved(true);
      router.refresh();
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3 text-sm">
      <ContactFields form={form} setForm={setForm} />
      {error && <p className="font-medium text-red-700">{error}</p>}
      {saved && <p className="font-medium text-green-700">Enregistré.</p>}
      <button
        type="submit"
        disabled={isPending}
        className="rounded-lg border border-ink/20 px-4 py-2 font-semibold hover:bg-ink/5 disabled:opacity-60"
      >
        {isPending ? "Enregistrement..." : "Enregistrer"}
      </button>
    </form>
  );
}

/** Message envoyé sur toutes les cartes Apple Wallet (ex. « Un créneau s'est libéré demain à 14h »). */
export function WalletMessageForm({
  devices,
  current,
  sentAt,
}: {
  devices: number;
  current: string | null;
  sentAt: string | null;
}) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [info, setInfo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    if (!window.confirm(`Envoyer ce message sur ${devices} carte${devices > 1 ? "s" : ""} Apple Wallet ?`)) return;
    startTransition(async () => {
      const result = await sendWalletMessage(message);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setMessage("");
      setInfo(`Message envoyé (${result.devices} appareil${result.devices > 1 ? "s" : ""} notifié${result.devices > 1 ? "s" : ""}).`);
      router.refresh();
    });
  }

  function handleClear() {
    setError(null);
    setInfo(null);
    startTransition(async () => {
      await clearWalletMessage();
      setInfo("Message retiré des cartes.");
      router.refresh();
    });
  }

  return (
    <div className="rounded-2xl border border-ink/10 p-5">
      <h2 className="font-display text-lg font-semibold">Message sur les cartes Wallet</h2>
      <p className="mt-1 text-sm text-ink-light">
        {devices === 0
          ? "Aucune cliente n'a encore ajouté sa carte dans Apple Wallet."
          : `${devices} carte${devices > 1 ? "s" : ""} dans Apple Wallet. Les clientes reçoivent une notification.`}
      </p>
      {current && (
        <div className="mt-3 rounded-lg bg-cream-100 px-3 py-2 text-sm">
          <p className="text-xs uppercase tracking-[0.2em] text-ink-light">Message actuel{sentAt ? `, ${sentAt}` : ""}</p>
          <p className="mt-1">{current}</p>
          <button
            type="button"
            onClick={handleClear}
            disabled={isPending}
            className="mt-2 text-xs font-medium underline disabled:opacity-60"
          >
            Retirer le message
          </button>
        </div>
      )}
      <form onSubmit={handleSubmit} className="mt-4 space-y-3 text-sm">
        <textarea
          required
          minLength={3}
          maxLength={180}
          rows={3}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Un créneau s'est libéré demain à 14h, réservez sur clawlab.be"
          className="w-full rounded-lg border border-ink/20 px-3 py-2"
        />
        <p className="text-xs text-ink-light">
          À réserver aux infos utiles (créneau libéré, offre de la carte) : trop de messages et les clientes coupent les
          notifications. {message.length}/180
        </p>
        {error && <p className="font-medium text-red-700">{error}</p>}
        {info && <p className="font-medium text-green-700">{info}</p>}
        <button
          type="submit"
          disabled={isPending || devices === 0}
          className="rounded-lg bg-ink px-4 py-2 font-semibold text-cream-50 hover:bg-ink-light disabled:opacity-60"
        >
          {isPending ? "Envoi..." : "Envoyer le message"}
        </button>
      </form>
    </div>
  );
}
