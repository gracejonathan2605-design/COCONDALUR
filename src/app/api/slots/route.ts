import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { computeSlots, weekdayOf } from "@/lib/availability/slots";
import { DEMO_SCHEDULE, SERVICES } from "@/lib/demo-data";
import { logger } from "@/lib/logger";

const schema = z.object({
  service: z.string().min(1),
  professional: z.string().min(1),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  participants: z.coerce.number().int().min(1).max(4).default(1),
});

export async function GET(req: Request) {
  const parsed = schema.safeParse(Object.fromEntries(new URL(req.url).searchParams));
  if (!parsed.success) return NextResponse.json({ error: "Paramètres invalides" }, { status: 400 });
  const { service, professional, date, participants } = parsed.data;

  if (!isSupabaseConfigured()) {
    const svc = SERVICES.find((s) => s.id === service);
    if (!svc || !svc.professionalIds.includes(professional)) return NextResponse.json({ slots: [], demo: true });
    const windows = DEMO_SCHEDULE.weekdays.includes(weekdayOf(date)) ? [{ start: DEMO_SCHEDULE.start, end: DEMO_SCHEDULE.end }] : [];
    if (svc.group !== "aesthetic" && participants !== 1) return NextResponse.json({ slots: [], demo: true });
    const durationMinutes = svc.durationMinutes * (svc.group === "aesthetic" ? participants : 1);
    const slots = computeSlots({ date, durationMinutes, windows, breaks: DEMO_SCHEDULE.breaks, stepMinutes: 30 })
      .filter((s) => s.start.getTime() >= Date.now() + (svc.group === "aesthetic" ? 3 : 24) * 60 * 60 * 1000);
    return NextResponse.json({ demo: true, slots: slots.map((s) => s.start.toISOString()) });
  }

  const sb = await createClient();
  const { data, error } = await sb.rpc("get_available_slots_for_booking", { p_service: service, p_professional: professional, p_date: date, p_participants: participants });
  if (error) {
    logger.error("slots.rpc", { error: error.message });
    return NextResponse.json({ error: "Indisponible" }, { status: 500 });
  }
  return NextResponse.json({ demo: false, slots: (data as { slot_start: string }[]).map((r) => r.slot_start) });
}
