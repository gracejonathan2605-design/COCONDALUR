import { describe, expect, it } from "vitest";
import { computeSlots, formatSlotTime, weekdayOf } from "@/lib/availability/slots";

const base = {
  date: "2030-01-07",
  durationMinutes: 60,
  windows: [{ start: "09:00", end: "13:00" }],
  now: new Date("2020-01-01T00:00:00Z"),
};

describe("computeSlots", () => {
  it("génère des créneaux alignés sur l'heure de Douala", () => {
    const slots = computeSlots({ ...base, stepMinutes: 60 });
    expect(slots.map((s) => formatSlotTime(s.start))).toEqual(["09:00", "10:00", "11:00", "12:00"]);
  });

  it("exclut les pauses et les créneaux pris, sans double réservation", () => {
    const busy = computeSlots({ ...base, stepMinutes: 60 })[1]; // 10:00
    const slots = computeSlots({ ...base, stepMinutes: 60, breaks: [{ start: "12:00", end: "12:30" }], busy: [busy] });
    expect(slots.map((s) => formatSlotTime(s.start))).toEqual(["09:00", "11:00"]);
  });

  it("applique le temps de préparation après un rendez-vous", () => {
    const busy = { start: new Date("2030-01-07T10:00:00Z"), end: new Date("2030-01-07T10:30:00Z") }; // 11:00–11:30 Douala
    const slots = computeSlots({ ...base, durationMinutes: 30, prepMinutes: 15, stepMinutes: 30, busy: [busy] });
    expect(slots.map((s) => formatSlotTime(s.start))).not.toContain("11:00");
  });

  it("exclut congés et créneaux passés", () => {
    const timeOff = [{ start: new Date("2030-01-07T08:00:00Z"), end: new Date("2030-01-07T09:00:00Z") }];
    const slots = computeSlots({ ...base, stepMinutes: 60, timeOff, now: new Date("2030-01-07T08:30:00Z") });
    expect(slots.map((s) => formatSlotTime(s.start))).toEqual(["10:00", "11:00", "12:00"]);
  });

  it("calcule le jour de la semaine", () => {
    expect(weekdayOf("2030-01-07")).toBe(1);
  });
});
