"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { rescheduleMyAppointment } from "./actions";

const earliestDate = (hours: number) => {
  const p = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Douala", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date(Date.now() + hours * 60 * 60 * 1000));
  const v = Object.fromEntries(p.map((x) => [x.type, x.value]));
  return `${v.year}-${v.month}-${v.day}`;
};
const timeLabel = (value: string) => new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Douala" }).format(new Date(value));

export function RescheduleButton({ id, serviceId, professionalId, participantCount = 1, leadHours = 3 }: { id: string; serviceId: string; professionalId: string; participantCount?: number; leadHours?: number }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState("");
  const [slots, setSlots] = useState<string[]>([]);
  const [slot, setSlot] = useState("");
  const [message, setMessage] = useState("");
  const [pending, start] = useTransition();

  /* eslint-disable react-hooks/set-state-in-effect -- synchronisation avec une source externe (API créneaux) */
  useEffect(() => {
    if (!date) { setSlots([]); setSlot(""); return; }
    const controller = new AbortController();
    fetch(`/api/slots?service=${serviceId}&professional=${professionalId}&date=${date}&participants=${participantCount}`, { signal: controller.signal })
      .then(async (response) => { const body = await response.json(); if (!response.ok) throw new Error("Créneaux indisponibles."); return body.slots as string[]; })
      .then((values) => { setSlots(values); setSlot(""); })
      .catch(() => { if (!controller.signal.aborted) { setSlots([]); setMessage("Impossible de charger les créneaux."); } });
    return () => controller.abort();
  }, [date, serviceId, professionalId, participantCount]);
  /* eslint-enable react-hooks/set-state-in-effect */

  const save = () => {
    if (!slot) return;
    const form = new FormData(); form.set("id", id); form.set("start", slot);
    start(async () => {
      const result = await rescheduleMyAppointment({}, form);
      setMessage(result.error ?? result.success ?? "");
      if (result.success) { setOpen(false); router.refresh(); }
    });
  };

  return <div className="mt-2">
    <button type="button" onClick={() => { setOpen((value) => !value); setMessage(""); }} className="min-h-10 rounded-full border border-gold-500 px-4 text-xs text-forest-800">{open ? "Fermer" : "Déplacer"}</button>
    {open && <div className="mt-2 space-y-2 rounded-xl bg-blush-50 p-3">
      <label className="block text-xs">Nouvelle date<input className="mt-1 min-h-10 w-full rounded-lg border border-gold-300 bg-white px-2" type="date" min={earliestDate(leadHours)} value={date} onChange={(e) => { setDate(e.target.value); setMessage(""); }} /></label>
      {date && <div className="flex flex-wrap gap-2">{slots.length ? slots.map((value) => <button type="button" key={value} aria-pressed={slot === value} onClick={() => setSlot(value)} className={`min-h-9 rounded-full border px-3 text-xs ${slot === value ? "border-forest-700 bg-forest-700 text-white" : "border-gold-300 bg-white"}`}>{timeLabel(value)}</button>) : <p className="text-xs">Aucun créneau libre pour cette date.</p>}</div>}
      {slot && <button type="button" disabled={pending} onClick={save} className="min-h-10 rounded-full bg-forest-700 px-4 text-xs text-white disabled:opacity-50">{pending ? "Enregistrement…" : "Confirmer le nouvel horaire"}</button>}
      {message && <p role="status" className="text-xs text-forest-800">{message}</p>}
    </div>}
  </div>;
}
