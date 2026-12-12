import { describe, expect, it } from "vitest";
import { isPaymentConfirmed } from "@/lib/payments";

describe("isPaymentConfirmed", () => {
  it("exige statut réussi et montant exact", () => {
    expect(isPaymentConfirmed({ status: "succeeded", amountFcfa: 5000 }, 5000)).toBe(true);
    expect(isPaymentConfirmed({ status: "succeeded", amountFcfa: 4000 }, 5000)).toBe(false);
    expect(isPaymentConfirmed({ status: "pending", amountFcfa: 5000 }, 5000)).toBe(false);
    expect(isPaymentConfirmed({ status: "failed", amountFcfa: 5000 }, 5000)).toBe(false);
  });
});
