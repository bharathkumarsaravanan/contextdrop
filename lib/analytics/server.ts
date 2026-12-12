import "server-only";
import { buildPostHogCapturePayload } from "./funnel";

export async function captureServerEvent(input: {
  event: string;
  distinctId: string;
  properties?: Record<string, unknown>;
  insertId?: string;
  timestamp?: string;
}): Promise<void> {
  const apiKey =
    process.env.POSTHOG_PROJECT_API_KEY || process.env.NEXT_PUBLIC_POSTHOG_KEY;
  if (!apiKey || !input.distinctId) {
    return;
  }

  const host = (
    process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://us.i.posthog.com"
  ).replace(/\/+$/, "");

  const payload = buildPostHogCapturePayload({
    apiKey,
    event: input.event,
    distinctId: input.distinctId,
    properties: input.properties,
    insertId: input.insertId,
    timestamp: input.timestamp,
  });

  try {
    await fetch(`${host}/capture/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      cache: "no-store",
      signal: AbortSignal.timeout(3000),
    });
  } catch {
    // Analytics must never interrupt user or webhook flows.
  }
}
