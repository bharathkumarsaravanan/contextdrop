"use client";
import { createClient } from "@/lib/supabase/client";
import { Button } from "../ui/button";
import { useRouter } from "next/navigation";
import { analytics } from "@/lib/analytics/events";
import { Loader2, LogOut } from "lucide-react";
import { useState } from "react";

export function LogoutButton() {
    const supabase = createClient();
    const router = useRouter();
    const [isLoading, setIsLoading] = useState(false);

    async function handleLogout() {
        if (isLoading) return;
        setIsLoading(true);
        try {
            const { error } = await supabase.auth.signOut();
            if (error) return;
            analytics.reset();
            router.push("/login");
            router.refresh();
        } finally {
            setIsLoading(false);
        }
    }

    return(
        <Button
            type="button"
            variant="destructive"
            size="sm"
            onClick={handleLogout}
            disabled={isLoading}
            className="h-8 gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900/70 px-2.5 text-xs text-zinc-300 hover:bg-zinc-900 hover:text-white"
        >
            {isLoading ? (
                <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
            ) : (
                <LogOut className="h-4 w-4 shrink-0" />
            )}
            {isLoading ? "Logging out..." : "Logout"}
        </Button>
    )
} 
