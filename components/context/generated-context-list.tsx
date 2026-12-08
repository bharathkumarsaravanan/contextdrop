"use client";
import { GeneratedContext } from "@/types/generated-context";
import { GeneratedContextCard } from "./generated-context-card";

type Props = {
    contexts: GeneratedContext[];
    readOnly?: boolean;
}

export function GeneratedContextList({
    contexts,
    readOnly = false,
}: Props) {

    return (
        <>
            <div className="grid gap-4">
                {contexts.map(context => (
                    <GeneratedContextCard 
                      key={context.id}
                      context={context}
                      readOnly={readOnly}
                    />
                ))}
            </div>
        </>
    )
}
