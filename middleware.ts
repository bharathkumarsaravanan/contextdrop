import { NextRequest, NextResponse } from "next/server";
import { updateSession } from "./lib/supabase/middleware";
import {
    OAUTH_RETURN_TO_COOKIE,
    buildClearedOAuthCookieOptions,
    buildOAuthCookieOptions,
    isSecureRequest,
    resolveMiddlewareDecision,
} from "./lib/oauth/flow";

export async function middleware(request: NextRequest) {
    const { response, sb_user } = await updateSession(request);
    const {
        data: { user },
    } = sb_user;

    const decision = resolveMiddlewareDecision({
        pathname: request.nextUrl.pathname,
        searchParams: request.nextUrl.searchParams,
        isAuthenticated: Boolean(user),
        hasReturnToCookie: request.cookies.has(OAUTH_RETURN_TO_COOKIE),
    });

    const isSecure = isSecureRequest(request);
    const targetResponse =
        decision.action === "redirect"
            ? NextResponse.redirect(new URL(decision.destination, request.url))
            : response;

    if (decision.action === "redirect") {
        response.cookies.getAll().forEach((cookie) => {
            targetResponse.cookies.set(cookie);
        });
    }

    if (decision.cookie?.mode === "set") {
        targetResponse.cookies.set(
            OAUTH_RETURN_TO_COOKIE,
            decision.cookie.value,
            buildOAuthCookieOptions(isSecure),
        );
    } else if (decision.cookie?.mode === "clear") {
        targetResponse.cookies.set(
            OAUTH_RETURN_TO_COOKIE,
            "",
            buildClearedOAuthCookieOptions(isSecure),
        );
    }

    return targetResponse;
}

export const config = {
    matcher: ["/dashboard/:path*", "/login", "/oauth/consent"],
};