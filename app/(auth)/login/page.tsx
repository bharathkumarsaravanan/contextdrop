import { AuthForm } from "@/components/auth/auth-form";
import {
    firstSearchParam,
    resolveOAuthErrorMessage,
    sanitizeAuthRedirect,
} from "@/lib/oauth/flow";

type LoginPageProps = {
    searchParams: Promise<{
        redirect?: string | string[];
        error?: string | string[];
    }>;
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
    const params = await searchParams;
    const safeRedirect = sanitizeAuthRedirect(firstSearchParam(params.redirect));
    const errorMessage = resolveOAuthErrorMessage(firstSearchParam(params.error));

    return (
        <main className="flex min-h-screen items-center justify-center p-6">
            <AuthForm
                hasPendingOAuth={Boolean(safeRedirect)}
                errorMessage={errorMessage}
            />
        </main>
    );
}