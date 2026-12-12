"use client";

import { useEffect } from "react";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("ui.error", error.digest);
  }, [error]);
  return (
    <div className="mx-auto max-w-xl px-4 py-20 text-center">
      <h1 className="text-4xl font-semibold text-forest-800">Une erreur est survenue</h1>
      <p className="mt-2 text-forest-700">Veuillez réessayer. Si le problème persiste, contactez-nous.</p>
      <button onClick={reset} className="mt-6 min-h-11 rounded-full bg-forest-700 px-6 text-sm font-semibold text-ivory">Réessayer</button>
    </div>
  );
}
