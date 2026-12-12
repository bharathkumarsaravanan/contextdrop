import { createClient } from "@/lib/supabase/server";
import { NextResponse } from "next/server";
import { isNewSignupUser } from "@/lib/analytics/funnel";
import { captureServerEvent } from "@/lib/analytics/server";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");

  if (code) {
    const supabase = await createClient();
    const { data } = await supabase.auth.exchangeCodeForSession(code);
    const user = data?.user;

    if (user?.id) {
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
    }
  }

  return NextResponse.redirect(`${origin}/dashboard`);
}
