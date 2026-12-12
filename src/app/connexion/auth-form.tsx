"use client";

import { useActionState, useState } from "react";
import { authenticate, type AuthState } from "./actions";

const field = "min-h-11 w-full rounded-xl border border-gold-300 bg-white px-3 text-sm";

export function AuthForm({ configured }: { configured: boolean }) {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [state, action, pending] = useActionState<AuthState, FormData>(authenticate, { message: null });

  return (
    <form action={action} className="max-w-sm space-y-3">
      <input type="hidden" name="mode" value={mode} />
      <div role="tablist" className="flex gap-2 text-sm">
        <button type="button" onClick={() => setMode("login")} className={`rounded-full px-4 py-2 ${mode === "login" ? "bg-forest-700 text-ivory" : "bg-blush-100"}`}>Connexion</button>
        <button type="button" onClick={() => setMode("signup")} className={`rounded-full px-4 py-2 ${mode === "signup" ? "bg-forest-700 text-ivory" : "bg-blush-100"}`}>Créer un compte</button>
      </div>
      {mode === "signup" && <input name="name" className={field} placeholder="Nom complet" autoComplete="name" required />}
      <input name="email" className={field} type="email" placeholder="E-mail" autoComplete="email" required />
      <input name="password" className={field} type="password" placeholder="Mot de passe (8 caractères min.)" minLength={8} autoComplete={mode === "login" ? "current-password" : "new-password"} required />
      <button disabled={pending || !configured} className="min-h-11 w-full rounded-full bg-forest-700 text-sm font-semibold text-ivory disabled:opacity-50">
        {pending ? "Chargement…" : mode === "login" ? "Se connecter" : "Créer mon compte"}
      </button>
      {state.message && <p role="alert" className="text-sm text-red-800">{state.message}</p>}
    </form>
  );
}
