export const SENSITIVE_ANALYTICS_KEYS = new Set([
  "email",
  "password",
  "token",
  "access_token",
  "refresh_token",
  "id_token",
  "authorization",
  "secret",
  "api_key",
  "apikey",
  "content",
  "title",
  "memory_content",
  "card",
  "payment_method",
  "billing_details",
  "customer_email",
]);

export function sanitizeAnalyticsProperties(
  properties: Record<string, unknown> = {}
): Record<string, unknown> {
  const sanitized: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(properties)) {
    const normalized = key.trim().toLowerCase();
    if (!normalized || SENSITIVE_ANALYTICS_KEYS.has(normalized)) {
      continue;
    }
    if (value !== undefined) {
      sanitized[key] = value;
    }
  }
  return sanitized;
}

export function buildPostHogCapturePayload(input: {
  apiKey: string;
  event: string;
  distinctId: string;
  properties?: Record<string, unknown>;
  insertId?: string;
  timestamp?: string;
}) {
  const cleanProps = sanitizeAnalyticsProperties(input.properties);
  return {
    api_key: input.apiKey,
    event: input.event,
    distinct_id: input.distinctId,
    properties: {
      ...cleanProps,
      ...(input.insertId ? { $insert_id: input.insertId } : {}),
    },
    ...(input.timestamp ? { timestamp: input.timestamp } : {}),
  };
}

/**
 * Distinguish a newly created Supabase user from a returning login.
 */
export function isNewSignupUser(
  createdAt?: string | null,
  lastSignInAt?: string | null,
  nowMs = Date.now()
): boolean {
  if (!createdAt) return false;
  const createdMs = Date.parse(createdAt);
  if (!Number.isFinite(createdMs)) return false;
  if (nowMs - createdMs > 120_000) return false;
  if (!lastSignInAt) return true;
  const lastSignInMs = Date.parse(lastSignInAt);
  if (!Number.isFinite(lastSignInMs)) return false;
  return Math.abs(lastSignInMs - createdMs) <= 60_000;
}

export type PaddlePaidResolution =
  | {
      shouldCapture: true;
      event: "subscription.paid";
      insertId: string;
      properties: Record<string, unknown>;
    }
  | { shouldCapture: false };

/**
 * Emit `subscription.paid` at most once per confirmed active Pro subscription.
 */
export function resolvePaddlePaidEvent(params: {
  eventType: string;
  status: string;
  previousStatus?: string | null;
  subscriptionId: string;
  priceId: string | null;
  proPriceId: string;
}): PaddlePaidResolution {
  const isPaidActivationEvent =
    params.eventType === "subscription.activated" ||
    params.eventType === "subscription.created";
  if (
    !isPaidActivationEvent ||
    params.status !== "active" ||
    params.priceId !== params.proPriceId ||
    params.previousStatus === "active"
  ) {
    return { shouldCapture: false };
  }

  return {
    shouldCapture: true,
    event: "subscription.paid",
    insertId: `subscription_paid:${params.subscriptionId}`,
    properties: {
      plan: "pro",
      provider: "paddle",
      subscription_id: params.subscriptionId,
      event_type: params.eventType,
      currency: "USD",
      amount: 9,
    },
  };
}
