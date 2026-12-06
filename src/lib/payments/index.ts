import type { PaymentProvider } from "@/lib/settings";

// Thin adapters over Paystack and Flutterwave. Secret keys are read from the
// environment and never logged or returned. Card details are collected on the
// gateway's own hosted checkout — this app only creates and verifies the
// transaction server-to-server.

const PAYSTACK_BASE = "https://api.paystack.co";
const FLW_BASE = "https://api.flutterwave.com/v3";

export type InitParams = {
  amount: number; // naira
  email: string;
  reference: string;
  callbackUrl: string;
};

export type InitResult = { ok: true; authorizationUrl: string } | { ok: false; error: string };

export type VerifyParams = { reference?: string; transactionId?: string };

export type VerifyResult =
  | { ok: true; success: boolean; amount: number; reference: string }
  | { ok: false; error: string };

function secretKey(provider: PaymentProvider): string | undefined {
  if (provider === "paystack") return process.env.PAYSTACK_SECRET_KEY;
  if (provider === "flutterwave") return process.env.FLUTTERWAVE_SECRET_KEY;
  return undefined;
}

export async function initializePayment(
  provider: PaymentProvider,
  params: InitParams,
): Promise<InitResult> {
  const key = secretKey(provider);
  if (!key) return { ok: false, error: `${provider} is not configured.` };

  try {
    if (provider === "paystack") {
      const res = await fetch(`${PAYSTACK_BASE}/transaction/initialize`, {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          email: params.email,
          amount: Math.round(params.amount * 100), // kobo
          reference: params.reference,
          callback_url: params.callbackUrl,
        }),
        cache: "no-store",
      });
      const json = await res.json();
      if (!res.ok || !json.status) return { ok: false, error: json.message ?? "Paystack error." };
      return { ok: true, authorizationUrl: json.data.authorization_url };
    }

    if (provider === "flutterwave") {
      const res = await fetch(`${FLW_BASE}/payments`, {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          tx_ref: params.reference,
          amount: params.amount,
          currency: "NGN",
          redirect_url: params.callbackUrl,
          customer: { email: params.email },
        }),
        cache: "no-store",
      });
      const json = await res.json();
      if (!res.ok || json.status !== "success") {
        return { ok: false, error: json.message ?? "Flutterwave error." };
      }
      return { ok: true, authorizationUrl: json.data.link };
    }

    return { ok: false, error: "Unknown provider." };
  } catch {
    return { ok: false, error: "Could not reach the payment gateway." };
  }
}

export async function verifyPayment(
  provider: PaymentProvider,
  params: VerifyParams,
): Promise<VerifyResult> {
  const key = secretKey(provider);
  if (!key) return { ok: false, error: `${provider} is not configured.` };

  try {
    if (provider === "paystack") {
      if (!params.reference) return { ok: false, error: "Missing reference." };
      const res = await fetch(
        `${PAYSTACK_BASE}/transaction/verify/${encodeURIComponent(params.reference)}`,
        { headers: { Authorization: `Bearer ${key}` }, cache: "no-store" },
      );
      const json = await res.json();
      if (!res.ok || !json.status) return { ok: false, error: json.message ?? "Verification failed." };
      return {
        ok: true,
        success: json.data.status === "success",
        amount: json.data.amount / 100,
        reference: json.data.reference,
      };
    }

    if (provider === "flutterwave") {
      if (!params.transactionId) return { ok: false, error: "Missing transaction id." };
      const res = await fetch(
        `${FLW_BASE}/transactions/${encodeURIComponent(params.transactionId)}/verify`,
        { headers: { Authorization: `Bearer ${key}` }, cache: "no-store" },
      );
      const json = await res.json();
      if (!res.ok || json.status !== "success") {
        return { ok: false, error: json.message ?? "Verification failed." };
      }
      return {
        ok: true,
        success: json.data.status === "successful",
        amount: json.data.amount,
        reference: json.data.tx_ref,
      };
    }

    return { ok: false, error: "Unknown provider." };
  } catch {
    return { ok: false, error: "Could not reach the payment gateway." };
  }
}
