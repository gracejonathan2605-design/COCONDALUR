"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import type { Professional, ServiceItem } from "@/lib/catalog";
import { formatDuration, formatFcfa } from "@/lib/format";
import { requestAppointment } from "./actions";

const field = "min-h-11 w-full rounded-xl border border-gold-300 bg-white px-3 text-sm";
const time = (iso: string) => new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Douala" }).format(new Date(iso));
const earliestDateInDouala = (hours: number) => {
  const earliest = new Date(Date.now() + hours * 60 * 60 * 1000);
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Douala", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(earliest);
  const value = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${value.year}-${value.month}-${value.day}`;
};

const DRAFT_KEY = "cocon-dalur.booking-draft";

export function BookingFlow({ services, professionals, initialService, resume = false }: { services: ServiceItem[]; professionals: Professional[]; initialService?: string; resume?: boolean }) {
  const [serviceId, setServiceId] = useState(initialService ?? "");
  const service = services.find((s) => s.id === serviceId);
  const leadHours = service?.group === "aesthetic" ? 3 : 24;
  const pros = professionals.filter((p) => service?.professionalIds.includes(p.id));
  const [participants, setParticipants] = useState(1);
  const [proId, setProId] = useState("");
  const [date, setDate] = useState("");
  const [result, setResult] = useState<{ q: string; slots: string[]; error?: string } | null>(null);
  const [rawSlot, setSlot] = useState("");
  const [contact, setContact] = useState({ name: "", phone: "", email: "", benefitCode: "" });
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();

  /* eslint-disable react-hooks/set-state-in-effect -- reprise du brouillon depuis sessionStorage */
  useEffect(() => {
    if (!resume) return;
    try {
      const raw = sessionStorage.getItem(DRAFT_KEY);
      if (!raw) return;
      const draft = JSON.parse(raw) as { serviceId?: string; proId?: string; date?: string; slot?: string; participants?: number; contact?: typeof contact };
      if (draft.serviceId && services.some((item) => item.id === draft.serviceId)) setServiceId(draft.serviceId);
      if (draft.proId && professionals.some((item) => item.id === draft.proId)) setProId(draft.proId);
      if (draft.date) setDate(draft.date);
      if (draft.participants && draft.participants >= 1 && draft.participants <= 4) setParticipants(draft.participants);
      if (draft.slot) setSlot(draft.slot);
      if (draft.contact) setContact(draft.contact);
      setMsg({ ok: true, text: "Votre sélection a été retrouvée. Vérifiez que le créneau est toujours disponible avant de confirmer." });
    } catch {
      sessionStorage.removeItem(DRAFT_KEY);
    }
  }, [resume, services, professionals]);
  /* eslint-enable react-hooks/set-state-in-effect */

  const query = serviceId && proId && date ? `service=${serviceId}&professional=${proId}&date=${date}&participants=${participants}` : "";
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
      const r = await requestAppointment({ service: serviceId, professional: proId, start: slot, participants, ...contact });
      if (r.ok) {
        sessionStorage.removeItem(DRAFT_KEY);
        setMsg({ ok: true, text: "Votre demande est enregistrée. Le paiement se fera directement au centre à votre arrivée. Vous recevrez la confirmation du créneau dans votre espace client." });
      } else if (r.errorCode === "auth_required") {
        sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ serviceId, proId, date, slot, participants, contact }));
        setMsg({ ok: false, text: "Connectez-vous à votre espace client : votre sélection sera reprise à votre retour." });
      } else {
        setMsg({ ok: false, text: r.error });
      }
    });

  return (
    <div className="space-y-5">
      <label className="block text-sm font-medium">1. Prestation
        <select className={field} required value={serviceId} onChange={(e) => { setServiceId(e.target.value); setProId(""); setParticipants(1); setDate(""); setSlot(""); }}>
          <option value="">Choisir…</option>
          {services.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
      </label>
      {service && <div className="rounded-xl border border-gold-300/50 bg-ivory p-3 text-sm text-forest-800"><p>{service.description} — {formatDuration(service.durationMinutes)} · {formatFcfa(service.priceFcfa)} par personne</p>
        {service.group === "aesthetic" && <label className="mt-3 block font-medium">Réserver pour
          <select className={`${field} mt-1`} value={participants} onChange={(e) => { setParticipants(Number(e.target.value)); setSlot(""); }}>
            <option value={1}>1 personne · individuel</option><option value={2}>2 personnes · duo</option><option value={3}>3 personnes · famille</option><option value={4}>4 personnes · famille</option>
          </select>
          <span className="mt-1 block text-xs text-forest-700/75">Réservation groupée et tarif calculé par personne, sans remise automatique. Le centre confirmera l’organisation du pack.</span>
        </label>}
        {participants > 1 && service.group === "aesthetic" && <p className="mt-2 font-semibold">Total estimé : {formatFcfa(service.priceFcfa * participants)} · {formatDuration(service.durationMinutes * participants)} réservés</p>}
      </div>}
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
          <input type="date" className={field} value={date} min={earliestDateInDouala(leadHours)} onChange={(e) => setDate(e.target.value)} />
          <span className="mt-1 block text-xs font-normal text-forest-700/75">{service?.group === "aesthetic" ? "Soins esthétiques : réservation possible au moins 3 heures à l’avance." : "Consultations : réservation possible à partir de 24 heures à l’avance."}</span>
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
          {resume && rawSlot && slots !== null && !slots.includes(rawSlot) && <p role="status" className="mt-2 text-sm text-gold-700">Le créneau que vous aviez choisi n’est plus disponible. Sélectionnez un nouvel horaire.</p>}
        </fieldset>
      )}
      {slot && (
        <div className="space-y-3">
          <p className="text-sm font-medium">5. Vos coordonnées</p>
          <label htmlFor="booking-name" className="block text-sm">Nom complet<input id="booking-name" className={field} autoComplete="name" required minLength={2} maxLength={100} value={contact.name} onChange={(e) => setContact({ ...contact, name: e.target.value })} /></label>
          <label htmlFor="booking-phone" className="block text-sm">Téléphone<input id="booking-phone" className={field} type="tel" autoComplete="tel" inputMode="tel" required minLength={8} maxLength={20} value={contact.phone} onChange={(e) => setContact({ ...contact, phone: e.target.value })} /></label>
          <label htmlFor="booking-email" className="block text-sm">E-mail (facultatif)<input id="booking-email" className={field} type="email" autoComplete="email" maxLength={254} value={contact.email} onChange={(e) => setContact({ ...contact, email: e.target.value })} /></label>
          <label htmlFor="booking-benefit" className="block text-sm">Code avantage (facultatif)<input id="booking-benefit" className={field} autoComplete="off" maxLength={40} value={contact.benefitCode} onChange={(e) => setContact({ ...contact, benefitCode: e.target.value.toUpperCase() })} /><span className="text-xs text-forest-700/70">Bon découverte : soin d’au moins 30 000 FCFA · Fidélité : -20 % après 10 soins.</span></label>
          <p className="rounded-xl bg-forest-50 p-3 text-sm text-forest-800">Le règlement se fait directement au centre, à votre arrivée. Aucun paiement en ligne n’est demandé pour ce rendez-vous.</p>
          <p className="text-xs text-forest-700/70">N’indiquez aucune information de santé ici.</p>
          <button type="button" disabled={pending || !contact.name || !contact.phone} onClick={submit} className="min-h-11 rounded-full bg-gold-500 px-6 text-sm font-semibold text-white hover:bg-gold-700 disabled:opacity-50">
            {pending ? "Envoi…" : "Confirmer la demande"}
          </button>
        </div>
      )}
      {msg && <div role={msg.ok ? "status" : "alert"} aria-live="polite" className={`rounded-xl p-3 text-sm ${msg.ok ? "bg-forest-50 text-forest-900" : "bg-blush-100 text-red-800"}`}>
        <p>{msg.text}</p>
        {!msg.ok && msg.text.startsWith("Connectez-vous") && <Link className="mt-2 inline-block font-semibold underline" href="/connexion?retour=reservation">Connexion client · reprendre ma réservation</Link>}
        {msg.ok && msg.text.startsWith("Votre demande est enregistrée") && <Link className="mt-2 inline-block font-semibold underline" href="/compte">Suivre mon rendez-vous dans mon espace client</Link>}
      </div>}
    </div>
  );
}
