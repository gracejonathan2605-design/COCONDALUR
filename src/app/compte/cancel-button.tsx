"use client";

import { useActionState } from "react";
import { cancelMyAppointment } from "./actions";

export function CancelButton({ id }: { id: string }) {
  const [state, action, pending] = useActionState(cancelMyAppointment, {} as { error?: string });
  return (
    <form action={action} className="mt-2">
      <input type="hidden" name="id" value={id} />
      <button disabled={pending} className="min-h-10 rounded-full border border-forest-700 px-4 text-xs text-forest-800 disabled:opacity-50">{pending ? "Annulation…" : "Annuler ce rendez-vous"}</button>
      {state.error && <p role="alert" className="mt-1 text-xs text-red-800">{state.error}</p>}
    </form>
  );
}
