"use client";
import { cloneElement, useState, type ReactElement } from "react";
import { LoaderCircle } from "lucide-react";
import { useRouter } from "next/navigation";

type Props = {
    children: ReactElement<React.ButtonHTMLAttributes<HTMLButtonElement>>;
}

export function LoginBtn({ children }: Props) {
    const router = useRouter();
    const [isRedirecting, setIsRedirecting] = useState(false);

    function handleLogin() {
        if (isRedirecting) return;
        setIsRedirecting(true);
        router.push("/login")
    } 

    return cloneElement(children, {
        onClick: handleLogin,
        disabled: isRedirecting || children.props.disabled,
        "aria-busy": isRedirecting,
        children: isRedirecting ? (
            <>
                <LoaderCircle aria-hidden="true" className="h-4 w-4 animate-spin" />
                Redirecting...
            </>
        ) : children.props.children,
    });
}
