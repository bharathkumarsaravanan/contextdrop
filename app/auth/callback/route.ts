import { createClient } from "@/lib/supabase/server";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { isNewSignupUser } from "@/lib/analytics/funnel";
import { captureServerEvent } from "@/lib/analytics/server";
import {
  OAUTH_RETURN_TO_COOKIE,
  buildClearedOAuthCookieOptions,
  isSecureRequest,
  resolveAuthCallback,
} from "@/lib/oauth/flow";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const oauthError = searchParams.get("error");
  const isSecure = isSecureRequest(request);
  const cookieStore = await cookies();
  const rawReturnToCookie = cookieStore.get(OAUTH_RETURN_TO_COOKIE)?.value;

  const result = await resolveAuthCallback({
    code,
    oauthError,
    rawReturnToCookie,
    exchangeCodeForSession: async (authCode) => {
      const supabase = await createClient();
      const { data, error } = await supabase.auth.exchangeCodeForSession(authCode);
      return {
        user: data?.user ?? null,
        error,
      };
    },
    onAuthenticated: async (user) => {
      const isNewSignup = isNewSignupUser(user.created_at, user.last_sign_in_at);
      await captureServerEvent({
        event: isNewSignup ? "signup.completed" : "login.completed",
        distinctId: user.id,
        insertId: isNewSignup
          ? `signup:${user.id}`
          : `login:${user.id}:${user.last_sign_in_at ?? ""}`,
        properties: {
          provider: "google",
          is_new_user: isNewSignup,
        },
      });
    },
  });

  const response = NextResponse.redirect(new URL(result.destination, origin));

  if (result.kind === "redirect_success" || result.clearCookie) {
    response.cookies.set(
      OAUTH_RETURN_TO_COOKIE,
      "",
      buildClearedOAuthCookieOptions(isSecure),
    );
  }

  return response;
}
