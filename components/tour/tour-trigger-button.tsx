"use client";

import { Compass } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useProductTour } from "./product-tour-provider";

type Props = {
  className?: string;
  compact?: boolean;
};

export function TourTriggerButton({ className, compact = false }: Props) {
  const { state, isHydrated, start, resume, restart } = useProductTour();

  function handleClick() {
    if (state.status === "dismissed") {
      resume();
      return;
    }
    if (state.status === "completed") {
      restart();
      return;
    }
    if (state.status === "active") {
      return;
    }
    start();
  }

  let label = "Take a tour";
  if (isHydrated) {
    if (state.status === "dismissed") {
      label = "Resume tour";
    } else if (state.status === "completed") {
      label = "Restart tour";
    } else if (state.status === "active") {
      label = "Tour active";
    }
  }

  return (
    <Button
      type="button"
      variant="ghost"
      size={compact ? "sm" : "default"}
      onClick={handleClick}
      disabled={isHydrated && state.status === "active"}
      data-tour="tour-trigger"
      className={
        className ??
        "w-full justify-start gap-2 rounded-xl px-3 py-2 text-sm font-normal text-zinc-400 hover:bg-zinc-900 hover:text-white"
      }
    >
      <Compass className="h-4 w-4 shrink-0" />
      <span>{label}</span>
    </Button>
  );
}
