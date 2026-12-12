export type RuntimeEnvironment = Record<string, string | undefined>;

export const REQUIRED_PRODUCTION_ENV = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
] as const;

export function isStrictProduction(env: RuntimeEnvironment = process.env): boolean {
  return env.NODE_ENV === "production" && env.VERCEL_ENV !== "preview";
}

export function missingProductionEnvironment(env: RuntimeEnvironment = process.env): string[] {
  return REQUIRED_PRODUCTION_ENV.filter((name) => !env[name]?.trim());
}
