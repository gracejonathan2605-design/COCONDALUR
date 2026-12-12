import { describe, expect, it } from "vitest";
import { isStrictProduction, missingProductionEnvironment } from "@/lib/runtime-config";

describe("production readiness configuration", () => {
  it("requires all server-side Supabase keys for a production deployment", () => {
    expect(missingProductionEnvironment({ NODE_ENV: "production" })).toEqual([
      "NEXT_PUBLIC_SUPABASE_URL",
      "NEXT_PUBLIC_SUPABASE_ANON_KEY",
      "SUPABASE_SERVICE_ROLE_KEY",
    ]);
  });

  it("accepts a complete configuration without exposing its values", () => {
    expect(missingProductionEnvironment({
      NODE_ENV: "production",
      NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "public-test-key",
      SUPABASE_SERVICE_ROLE_KEY: "server-test-key",
    })).toEqual([]);
  });

  it("keeps preview deployments outside the production startup gate", () => {
    expect(isStrictProduction({ NODE_ENV: "production", VERCEL_ENV: "preview" })).toBe(false);
    expect(isStrictProduction({ NODE_ENV: "production", VERCEL_ENV: "production" })).toBe(true);
    expect(isStrictProduction({ NODE_ENV: "development" })).toBe(false);
  });
});
