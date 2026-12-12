"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

const field = "min-h-11 w-full rounded-xl border border-gold-300 bg-white px-3 text-sm";

export function AuthForm({ configured }: { configured: boolean }) {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [f, setF] = useState({ email: "", password: "", name: "" });
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!configured) return;
    setBusy(true);
    setMsg(null);
    const sb = createClient();
    const res = mode === "login"
      ? await sb.auth.signInWithPassword({ email: f.email, password: f.password })
      : await sb.auth.signUp({ email: f.email, password: f.password, options: { data: { full_name: f.name } } });
    setBusy(false);
    if (res.error) return setMsg(res.error.message);
    if (mode === "signup" && !res.data.session) return setMsg("Compte créé. Vérifiez votre e-mail pour confirmer l’inscription.");
    router.replace("/compte");
    router.refresh();
  }

  return (
    <form onSubmit={submit} className="max-w-sm space-y-3">
      <div role="tablist" className="flex gap-2 text-sm">
        <button type="button" onClick={() => setMode("login")} className={`rounded-full px-4 py-2 ${mode === "login" ? "bg-forest-700 text-ivory" : "bg-blush-100"}`}>Connexion</button>
        <button type="button" onClick={() => setMode("signup")} className={`rounded-full px-4 py-2 ${mode === "signup" ? "bg-forest-700 text-ivory" : "bg-blush-100"}`}>Créer un compte</button>
      </div>
      {mode === "signup" && <input className={field} placeholder="Nom complet" autoComplete="name" required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />}
      <input className={field} type="email" placeholder="E-mail" autoComplete="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
      <input className={field} type="password" placeholder="Mot de passe (8 caractères min.)" minLength={8} autoComplete={mode === "login" ? "current-password" : "new-password"} required value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} />
      <button disabled={busy || !configured} className="min-h-11 w-full rounded-full bg-forest-700 text-sm font-semibold text-ivory disabled:opacity-50">{mode === "login" ? "Se connecter" : "Créer mon compte"}</button>
      {msg && <p role="alert" className="text-sm text-red-800">{msg}</p>}
    </form>
  );
}
