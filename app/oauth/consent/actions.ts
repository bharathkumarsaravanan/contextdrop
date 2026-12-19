"use server";

import { createClient } from "@/lib/supabase/server";
import { isProSubscription } from "@/lib/billing/plans";
import { captureServerEvent } from "@/lib/analytics/server";
import {
    isValidAuthorizationId,
    matchesRegisteredRedirectUri,
    validateAndBuildConsentRedirect,
} from "@/lib/oauth/flow";

export async function approveAuth(authorizationId: string) {
    if (!isValidAuthorizationId(authorizationId)) {
        throw new Error("Invalid authorization request.");
    }

    const supabase = await createClient();
    const {
        data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
        throw new Error("Sign in to connect an AI client.");
    }

    const { data: authorization, error: authorizationError } =
        await supabase.auth.oauth.getAuthorizationDetails(authorizationId);

    if (authorizationError || !authorization || !("authorization_id" in authorization)) {
        throw new Error("This authorization request is invalid or has expired.");
    }

    if (authorization.user?.id !== user.id) {
        throw new Error("This authorization request belongs to a different account.");
    }

    const { data: grants, error: grantsError } = await supabase.auth.oauth.listGrants();

    if (grantsError) {
        throw new Error("Unable to check connected AI clients.");
    }

    const { data: subscription, error: subscriptionError } = await supabase
        .from("billing_subscriptions")
        .select("status, current_period_end")
        .eq("user_id", user.id)
        .maybeSingle();

    if (subscriptionError) {
        throw new Error("Unable to check your plan.");
    }

    const isFounder =
      user.id === "6cbae704-06e1-4fea-8838-3f98d8f00999";
    const limit = isFounder ? Infinity : isProSubscription(subscription) ? 5 : 2;
    const alreadyConnected = grants.some(
        (grant) => grant.client.id === authorization.client.id,
    );

    if (!isFounder && !alreadyConnected && grants.length >= limit) {
        throw new Error(
            `Your plan allows up to ${limit} connected AI clients. Disconnect one or upgrade to ContextDrop Pro.`,
        );
    }

    const { data, error } = await supabase.auth.oauth.approveAuthorization(authorizationId);

    if (error) {
        throw new Error("Unable to approve authorization request.");
    }

    if (
        !data?.redirect_url ||
        !matchesRegisteredRedirectUri(data.redirect_url, authorization.redirect_uri, {
            decision: "approve",
        })
    ) {
        throw new Error("Invalid OAuth redirect URI.");
    }

    await captureServerEvent({
        event: "mcp.connected",
        distinctId: user.id,
        insertId: `mcp_connected:${user.id}:${authorizationId}`,
        properties: {
            client_id: authorization.client.id,
            client_name: authorization.client.name,
            is_first_mcp_connection: grants.length === 0,
            already_connected: alreadyConnected,
        },
    });

    return data;
}

export async function denyAuth(authorizationId: string) {
    const supabase = await createClient();
    const {
        data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
        throw new Error("Sign in to respond to this authorization request.");
    }

    const result = await validateAndBuildConsentRedirect({
        decision: "deny",
        authorizationId,
        currentUserId: user.id,
        getAuthorizationDetails: (id) =>
            supabase.auth.oauth.getAuthorizationDetails(id),
        performDecision: (id) =>
            supabase.auth.oauth.denyAuthorization(id),
    });

    if (!result.ok) {
        throw new Error(result.error);
    }

    return { redirect_url: result.redirect_url };
}