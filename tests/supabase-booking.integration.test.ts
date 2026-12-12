import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const required = [
  "SUPABASE_TEST_URL",
  "SUPABASE_TEST_ANON_KEY",
  "SUPABASE_TEST_USER_EMAIL",
  "SUPABASE_TEST_USER_PASSWORD",
  "SUPABASE_TEST_SERVICE_ID",
  "SUPABASE_TEST_PROFESSIONAL_ID",
  "SUPABASE_TEST_DATE",
];
const enabled = process.env.SUPABASE_TEST_CONFIRM_STAGING === "true" && required.every((name) => Boolean(process.env[name]?.trim()));

describe.skipIf(!enabled)("Supabase booking flow (isolated staging only)", () => {
  let client: SupabaseClient;
  let appointmentId: string | null = null;

  beforeAll(async () => {
    client = createClient(process.env.SUPABASE_TEST_URL!, process.env.SUPABASE_TEST_ANON_KEY!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { error } = await client.auth.signInWithPassword({
      email: process.env.SUPABASE_TEST_USER_EMAIL!,
      password: process.env.SUPABASE_TEST_USER_PASSWORD!,
    });
    if (error) throw new Error("Could not sign in with the dedicated Supabase test account.");
  });

  afterAll(async () => {
    if (appointmentId) await client.rpc("cancel_appointment", { p_id: appointmentId, p_note: "Nettoyage du test automatisé" });
    await client?.auth.signOut();
  });

  it("creates, submits, then cancels a real booking in staging", async () => {
    const date = process.env.SUPABASE_TEST_DATE!;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date <= new Date().toISOString().slice(0, 10)) {
      throw new Error("SUPABASE_TEST_DATE must be a future calendar date.");
    }

    const { data: slots, error: slotsError } = await client.rpc("get_available_slots", {
      p_service: process.env.SUPABASE_TEST_SERVICE_ID!,
      p_professional: process.env.SUPABASE_TEST_PROFESSIONAL_ID!,
      p_date: date,
    });
    if (slotsError || !slots?.length) throw new Error("No available staging slot was returned for the configured test date.");

    const start = slots[0].slot_start as string;
    const { data: id, error: holdError } = await client.rpc("create_appointment_hold", {
      p_service: process.env.SUPABASE_TEST_SERVICE_ID!,
      p_professional: process.env.SUPABASE_TEST_PROFESSIONAL_ID!,
      p_start: start,
      p_contact_name: "Test automatisé COCON",
      p_contact_phone: "+237600000000",
      p_contact_email: null,
    });
    if (holdError || !id) throw new Error("Supabase rejected the test appointment hold.");
    appointmentId = id as string;

    const { error: duplicateError } = await client.rpc("create_appointment_hold", {
      p_service: process.env.SUPABASE_TEST_SERVICE_ID!,
      p_professional: process.env.SUPABASE_TEST_PROFESSIONAL_ID!,
      p_start: start,
      p_contact_name: "Test automatisé COCON",
      p_contact_phone: "+237600000000",
    });
    expect(duplicateError?.message).toContain("slot_unavailable");

    const { error: submitError } = await client.rpc("submit_appointment", { p_id: appointmentId });
    if (submitError) throw new Error("Supabase rejected the test appointment submission.");
    const { data: submitted, error: submittedError } = await client.from("appointments").select("status").eq("id", appointmentId).single();
    if (submittedError) throw new Error("Could not read the submitted test appointment.");
    expect(submitted.status).toBe("pending");

    const { error: cancelError } = await client.rpc("cancel_appointment", { p_id: appointmentId, p_note: "Nettoyage du test automatisé" });
    if (cancelError) throw new Error("Could not cancel the test appointment after submission.");
    const { data: cancelled, error: cancelledError } = await client.from("appointments").select("status").eq("id", appointmentId).single();
    if (cancelledError) throw new Error("Could not read the cancelled test appointment.");
    expect(cancelled.status).toBe("cancelled");
    appointmentId = null;
  });
});
