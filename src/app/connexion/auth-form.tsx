"use client";

import { useActionState, useState } from "react";
import { authenticate, type AuthState } from "./actions";

const field = "min-h-11 w-full rounded-xl border border-gold-300 bg-white px-3 text-sm";

export function AuthForm({ configured, audience, returnTo }: { configured: boolean; audience: "customer" | "staff"; returnTo?: string }) {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [state, action, pending] = useActionState<AuthState, FormData>(authenticate, { message: null });
  const activeMode = audience === "staff" ? "login" : mode;

  return (
    <form action={action} className="auth-form max-w-sm space-y-3">
      <input type="hidden" name="audience" value={audience} />
      <input type="hidden" name="mode" value={activeMode} />
      {returnTo && <input type="hidden" name="returnTo" value={returnTo} />}
      {audience === "customer" && (
        <div role="tablist" aria-label="Connexion ou inscription client" className="flex gap-2 text-sm">
          <button type="button" role="tab" aria-selected={activeMode === "login"} onClick={() => setMode("login")} className={`rounded-full px-4 py-2 ${activeMode === "login" ? "bg-forest-700 text-ivory" : "bg-blush-100"}`}>Connexion</button>
          <button type="button" role="tab" aria-selected={activeMode === "signup"} onClick={() => setMode("signup")} className={`rounded-full px-4 py-2 ${activeMode === "signup" ? "bg-forest-700 text-ivory" : "bg-blush-100"}`}>Créer un compte</button>
        </div>
      )}
      {activeMode === "signup" && <input name="name" className={field} placeholder="Nom complet" autoComplete="name" required />}
      <input name="email" className={field} type="email" placeholder={audience === "staff" ? "E-mail professionnel" : "E-mail"} autoComplete="email" required />
      <input name="password" className={field} type="password" placeholder="Mot de passe (8 caractères min.)" minLength={8} autoComplete={activeMode === "login" ? "current-password" : "new-password"} required />
      <button disabled={pending || !configured} className="min-h-11 w-full rounded-full bg-forest-700 text-sm font-semibold text-ivory disabled:opacity-50">
        {pending ? "Chargement…" : activeMode === "login" ? "Se connecter" : "Créer mon compte"}
      </button>
      {state.message && <p role="alert" className="text-sm text-red-800">{state.message}</p>}
    </form>
  );
}
