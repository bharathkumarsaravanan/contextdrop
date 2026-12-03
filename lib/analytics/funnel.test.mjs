import assert from "node:assert/strict";
import test from "node:test";
import {
  buildPostHogCapturePayload,
  isNewSignupUser,
  resolvePaddlePaidEvent,
  sanitizeAnalyticsProperties,
} from "./funnel.ts";

test("isNewSignupUser distinguishes new signups from returning logins", () => {
  const now = Date.parse("2026-12-03T12:00:00.000Z");

  // Brand-new signup within 5 seconds
  assert.equal(
    isNewSignupUser("2026-12-03T11:59:50.000Z", "2026-12-03T11:59:51.000Z", now),
    true
  );

  // Returning user created days ago
  assert.equal(
    isNewSignupUser("2026-11-20T10:00:00.000Z", "2026-12-03T11:59:55.000Z", now),
    false
  );

  // User created recently but signing in again later (>60s gap)
  assert.equal(
    isNewSignupUser("2026-12-03T11:58:10.000Z", "2026-12-03T11:59:55.000Z", now),
    false
  );

  // Missing or invalid timestamps fail closed to false
  assert.equal(isNewSignupUser(null, null, now), false);
  assert.equal(isNewSignupUser("not-a-date", null, now), false);
});

test("buildPostHogCapturePayload strips sensitive fields and attaches $insert_id", () => {
  const clean = sanitizeAnalyticsProperties({
    plan: "pro",
    email: "user@example.com",
    access_token: "secret-token",
    content: "private memory body",
    title: "private title",
    card: "4242",
    workspace_id: "ws-123",
  });

  assert.deepEqual(clean, {
    plan: "pro",
    workspace_id: "ws-123",
  });

  const payload = buildPostHogCapturePayload({
    apiKey: "phc_test_key",
    event: "mcp.connected",
    distinctId: "user-123",
    insertId: "mcp_connected:user-123:auth-1",
    properties: {
      client_name: "Cursor",
      token: "oauth-secret",
    },
  });

  assert.equal(payload.event, "mcp.connected");
  assert.equal(payload.distinct_id, "user-123");
  assert.deepEqual(payload.properties, {
    client_name: "Cursor",
    $insert_id: "mcp_connected:user-123:auth-1",
  });
});

test("resolvePaddlePaidEvent emits subscription.paid once for active Pro activation and suppresses duplicates/non-paid states", () => {
  // First active activation -> emits
  const activated = resolvePaddlePaidEvent({
    eventType: "subscription.activated",
    status: "active",
    previousStatus: null,
    subscriptionId: "sub_123",
    priceId: "pri_pro",
    proPriceId: "pri_pro",
  });
  assert.equal(activated.shouldCapture, true);
  if (activated.shouldCapture) {
    assert.equal(activated.event, "subscription.paid");
    assert.equal(activated.insertId, "subscription_paid:sub_123");
    assert.equal(activated.properties.plan, "pro");
    assert.equal(activated.properties.amount, 9);
  }

  // Duplicate webhook / already active subscription -> suppressed
  const duplicateActive = resolvePaddlePaidEvent({
    eventType: "subscription.activated",
    status: "active",
    previousStatus: "active",
    subscriptionId: "sub_123",
    priceId: "pri_pro",
    proPriceId: "pri_pro",
  });
  assert.equal(duplicateActive.shouldCapture, false);

  // Non-paid statuses (trialing, past_due, canceled) -> suppressed
  assert.equal(
    resolvePaddlePaidEvent({
      eventType: "subscription.created",
      status: "trialing",
      previousStatus: null,
      subscriptionId: "sub_456",
      priceId: "pri_pro",
      proPriceId: "pri_pro",
    }).shouldCapture,
    false
  );
  assert.equal(
    resolvePaddlePaidEvent({
      eventType: "subscription.updated",
      status: "active",
      previousStatus: null,
      subscriptionId: "sub_456",
      priceId: "pri_pro",
      proPriceId: "pri_pro",
    }).shouldCapture,
    false
  );
  assert.equal(
    resolvePaddlePaidEvent({
      eventType: "subscription.activated",
      status: "active",
      previousStatus: null,
      subscriptionId: "sub_789",
      priceId: "pri_other",
      proPriceId: "pri_pro",
    }).shouldCapture,
    false
  );
});
