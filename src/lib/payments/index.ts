import { logger } from "@/lib/logger";

export type PaymentStatus = "pending" | "succeeded" | "failed" | "cancelled";
export type PaymentMethod = "mtn_momo" | "orange_money" | "card";

export type InitiateInput = {
  reference: string; // référence unique de transaction (payments.reference)
  amountFcfa: number;
  method: PaymentMethod;
  phone?: string;
  description: string;
};

export type InitiateResult = { providerReference: string; redirectUrl?: string };

/**
 * Contrat d'un prestataire de paiement. Aucune implémentation ne doit renvoyer "succeeded"
 * sans avoir interrogé le prestataire : verify() est la seule source de vérité.
 */
export interface PaymentProvider {
  readonly name: string;
  initiate(input: InitiateInput): Promise<InitiateResult>;
  /** Vérifie la signature du webhook ; retourne l'identifiant d'événement et la référence concernée. */
  parseWebhook(rawBody: string, headers: Headers): { eventId: string; providerReference: string } | null;
  /** Interroge le prestataire (appel serveur à serveur) pour connaître le statut réel. */
  verify(providerReference: string): Promise<{ status: PaymentStatus; amountFcfa: number }>;
}

export function getPaymentProvider(): PaymentProvider | null {
  const name = process.env.PAYMENT_PROVIDER;
  if (!name || !process.env.PAYMENT_API_KEY) return null;
  // Aucun prestataire n'est encore intégré : Campay, Monetbil et Flutterwave restent à évaluer
  // (conditions, frais, disponibilité Cameroun) et nécessitent des identifiants sandbox.
  logger.warn("payment.provider_not_implemented", { provider: name });
  return null;
}

export const paymentsEnabled = () => getPaymentProvider() !== null;

/** Une commande n'est "payée" que si le prestataire confirme le statut ET le montant attendu. */
export function isPaymentConfirmed(
  verified: { status: PaymentStatus; amountFcfa: number },
  expectedAmountFcfa: number,
): boolean {
  return verified.status === "succeeded" && verified.amountFcfa === expectedAmountFcfa;
}
