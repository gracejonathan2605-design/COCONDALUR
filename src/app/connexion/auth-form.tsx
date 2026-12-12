"use client";

import { useState } from "react";
import { createBrowserClient } from "@supabase/ssr";

const field = "min-h-11 w-full rounded-xl border border-gold-300 bg-white px-3 text-sm";

function frError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("invalid login")) return "E-mail ou mot de passe incorrect.";
  if (m.includes("email not confirmed")) return "Adresse e-mail non confirmée. Vérifiez votre boîte de réception.";
  if (m.includes("already registered")) return "Un compte existe déjà avec cet e-mail.";
  if (m.includes("rate limit")) return "Trop de tentatives. Réessayez dans quelques minutes.";
  if (m.includes("fetch") || m.includes("network")) return "Connexion au serveur impossible. Vérifiez votre réseau.";
  return `Erreur : ${message}`;
}

export function AuthForm({ config }: { config: { url: string; anonKey: string } | null }) {
  const configured = config !== null;
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [f, setF] = useState({ email: "", password: "", name: "" });
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!config) return setMsg("Connexion indisponible : le service n’est pas configuré.");
    setBusy(true);
    setMsg(null);
    try {
      const sb = createBrowserClient(config.url, config.anonKey);
      const res = mode === "login"
        ? await sb.auth.signInWithPassword({ email: f.email, password: f.password })
        : await sb.auth.signUp({ email: f.email, password: f.password, options: { data: { full_name: f.name } } });
      if (res.error) return setMsg(frError(res.error.message));
      if (mode === "signup" && !res.data.session) return setMsg("Compte créé. Vérifiez votre e-mail pour confirmer l’inscription.");
      const uid = res.data.user?.id;
      let target = "/compte";
      if (uid) {
        const { data: roles } = await sb.from("user_roles").select("role_id").eq("user_id", uid);
        const ids = (roles ?? []).map((r) => r.role_id as string);
        if (ids.some((r) => ["super_admin", "direction", "pharmacy_manager", "wellness_manager", "stock_manager"].includes(r))) target = "/admin";
        else if (ids.some((r) => ["esthetician", "physiotherapist", "nutritionist"].includes(r))) target = "/pro";
      }
      setMsg("Connexion réussie, redirection…");
      // Navigation complète pour que les cookies de session soient pris en compte côté serveur.
      window.location.href = target;
    } catch (err) {
      setMsg(frError(err instanceof Error ? err.message : "inconnue"));
    } finally {
      setBusy(false);
    }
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
      <button disabled={busy || !configured} className="min-h-11 w-full rounded-full bg-forest-700 text-sm font-semibold text-ivory disabled:opacity-50">      {busy ? "Chargement…" : mode === "login" ? "Se connecter" : "Créer mon compte"}</button>
      {msg && <p role="alert" className="text-sm text-red-800">{msg}</p>}
    </form>
  );
}
