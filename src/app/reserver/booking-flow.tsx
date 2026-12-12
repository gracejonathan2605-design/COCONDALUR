"use client";

import { useEffect, useState, useTransition } from "react";
import type { Professional, ServiceItem } from "@/lib/catalog";
import { formatDuration, formatFcfa } from "@/lib/format";
import { requestAppointment } from "./actions";

const field = "min-h-11 w-full rounded-xl border border-gold-300 bg-white px-3 text-sm";
const time = (iso: string) => new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Douala" }).format(new Date(iso));
const todayInDouala = () => {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Douala", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const value = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${value.year}-${value.month}-${value.day}`;
};

export function BookingFlow({ services, professionals, initialService }: { services: ServiceItem[]; professionals: Professional[]; initialService?: string }) {
  const [serviceId, setServiceId] = useState(initialService ?? "");
  const service = services.find((s) => s.id === serviceId);
  const pros = professionals.filter((p) => service?.professionalIds.includes(p.id));
  const [proId, setProId] = useState("");
  const [date, setDate] = useState("");
  const [result, setResult] = useState<{ q: string; slots: string[]; error?: string } | null>(null);
  const [rawSlot, setSlot] = useState("");
  const [contact, setContact] = useState({ name: "", phone: "", email: "" });
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();

  const query = serviceId && proId && date ? `service=${serviceId}&professional=${proId}&date=${date}` : "";
  const slots = query && result?.q === query ? result.slots : null;
  const slot = slots?.includes(rawSlot) ? rawSlot : "";

  useEffect(() => {
    if (!query) return;
    const ctl = new AbortController();
    fetch(`/api/slots?${query}`, { signal: ctl.signal })
      .then(async (r) => {
        const json = await r.json();
        if (!r.ok) throw new Error(json.error || "Créneaux indisponibles.");
        return json;
      })
      .then((j) => setResult({ q: query, slots: j.slots ?? [] }))
      .catch(() => { if (!ctl.signal.aborted) setResult({ q: query, slots: [], error: "Impossible de charger les créneaux. Réessayez dans un instant." }); });
    return () => ctl.abort();
  }, [query]);

  const submit = () =>
    start(async () => {
      const r = await requestAppointment({ service: serviceId, professional: proId, start: slot, ...contact });
      setMsg(r.ok ? { ok: true, text: "Demande enregistrée. Elle sera confirmée par l’équipe ; aucun message n’est considéré comme envoyé tant que le prestataire de notification ne l’a pas confirmé." } : { ok: false, text: r.error });
    });

  return (
    <div className="space-y-5">
      <label className="block text-sm font-medium">1. Prestation
        <select className={field} required value={serviceId} onChange={(e) => { setServiceId(e.target.value); setProId(""); }}>
          <option value="">Choisir…</option>
          {services.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
      </label>
      {service && <p className="text-sm text-forest-700">{service.description} — {formatDuration(service.durationMinutes)} · {formatFcfa(service.priceFcfa)}</p>}
      {service && (
        <label className="block text-sm font-medium">2. Professionnel
          <select className={field} required value={proId} onChange={(e) => setProId(e.target.value)}>
            <option value="">Choisir…</option>
            {pros.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </label>
      )}
      {proId && (
        <label className="block text-sm font-medium">3. Date
          <input type="date" className={field} value={date} min={todayInDouala()} onChange={(e) => setDate(e.target.value)} />
        </label>
      )}
      {date && proId && (
        <fieldset>
          <legend className="text-sm font-medium">4. Horaires disponibles (heure de Douala)</legend>
          {slots === null ? <p role="status" className="text-sm">Chargement des créneaux…</p> : result?.error ? <p role="alert" className="text-sm text-red-800">{result.error}</p> : slots.length === 0 ? <p className="text-sm">Aucun créneau disponible ce jour-là.</p> : (
            <div className="mt-2 flex flex-wrap gap-2">
              {slots.map((s) => (
                <button key={s} type="button" aria-pressed={slot === s} onClick={() => setSlot(s)}
                  className={`min-h-11 rounded-full border px-4 text-sm ${slot === s ? "border-forest-700 bg-forest-700 text-ivory" : "border-gold-300 bg-white hover:bg-blush-50"}`}>{time(s)}</button>
              ))}
            </div>
          )}
        </fieldset>
      )}
      {slot && (
        <div className="space-y-3">
          <p className="text-sm font-medium">5. Vos coordonnées</p>
          <label htmlFor="booking-name" className="block text-sm">Nom complet<input id="booking-name" className={field} autoComplete="name" required minLength={2} maxLength={100} value={contact.name} onChange={(e) => setContact({ ...contact, name: e.target.value })} /></label>
          <label htmlFor="booking-phone" className="block text-sm">Téléphone<input id="booking-phone" className={field} type="tel" autoComplete="tel" inputMode="tel" required minLength={8} maxLength={20} value={contact.phone} onChange={(e) => setContact({ ...contact, phone: e.target.value })} /></label>
          <label htmlFor="booking-email" className="block text-sm">E-mail (facultatif)<input id="booking-email" className={field} type="email" autoComplete="email" maxLength={254} value={contact.email} onChange={(e) => setContact({ ...contact, email: e.target.value })} /></label>
          <p className="text-xs text-forest-700/70">N’indiquez aucune information de santé ici.</p>
          <button type="button" disabled={pending || !contact.name || !contact.phone} onClick={submit} className="min-h-11 rounded-full bg-gold-500 px-6 text-sm font-semibold text-white hover:bg-gold-700 disabled:opacity-50">
            {pending ? "Envoi…" : "Confirmer la demande"}
          </button>
        </div>
      )}
      {msg && <p role={msg.ok ? "status" : "alert"} aria-live="polite" className={`rounded-xl p-3 text-sm ${msg.ok ? "bg-forest-50 text-forest-900" : "bg-blush-100 text-red-800"}`}>{msg.text}</p>}
    </div>
  );
}
