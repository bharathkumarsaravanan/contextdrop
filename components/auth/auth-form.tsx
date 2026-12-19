"use client";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "../ui/button";

type AuthFormProps = {
    hasPendingOAuth?: boolean;
    errorMessage?: string | null;
};

export function AuthForm({
    hasPendingOAuth = false,
    errorMessage = null,
}: AuthFormProps) {
    const supabase = createClient();
    const [loading, setLoading] = useState(false);
    const [authError, setAuthError] = useState<string | null>(null);

    const visibleError = authError ?? errorMessage;

    async function signInWithGoogle() {
        setLoading(true);
        setAuthError(null);

        const { data, error } = await supabase.auth.signInWithOAuth({
            provider: "google",
            options: {
                redirectTo: `${location.origin}/auth/callback`,
            },
        });

        if (error || !data?.url) {
            setAuthError("Unable to start Google sign-in. Please try again.");
            setLoading(false);
        }
    }

    return (
        <div className="w-full max-w-sm space-y-4 rounded-2xl border border-zinc-800 bg-zinc-900 p-6">
            <div className="space-y-2 text-center">
                <h1 className="text-2xl font-bold">
                    Welcome to ContextDrop
                </h1>
                <p className="text-sm text-zinc-400">
                    {hasPendingOAuth
                        ? "Sign in to continue authorizing your MCP client."
                        : "Persistent memory for AI workflows."}
                </p>
            </div>

            {visibleError ? (
                <p
                    role="alert"
                    className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-center text-sm text-red-200"
                >
                    {visibleError}
                </p>
            ) : null}

            <Button
                className="h-11 rounded-xl bg-white px-5 text-black hover:bg-zinc-200 w-full"
                variant="secondary"
                onClick={signInWithGoogle}
                disabled={loading}
            >
                {loading ? "Loading..." : "Continue with Google"}
            </Button>
        </div>
    );
}