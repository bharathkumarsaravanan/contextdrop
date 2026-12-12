"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, Compass, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useProductTour } from "./product-tour-provider";

type TargetRect = {
  top: number;
  left: number;
  width: number;
  height: number;
};

const HIGHLIGHT_PADDING = 6;
const CARD_MAX_WIDTH = 360;
const VIEWPORT_MARGIN = 16;

function findVisibleTarget(selectors: string[]): HTMLElement | null {
  if (typeof document === "undefined") {
    return null;
  }

  for (const selector of selectors) {
    const el = document.querySelector<HTMLElement>(selector);
    if (!el) {
      continue;
    }
    const rect = el.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      return el;
    }
  }

  return null;
}

export function ProductTourOverlay() {
  const {
    state,
    currentStep,
    totalSteps,
    hasWorkspace,
    isHydrated,
    isTransitioning,
    next,
    previous,
    dismiss,
    complete,
  } = useProductTour();

  const pathname = usePathname();
  const cardRef = useRef<HTMLDivElement | null>(null);
  const lastScrolledKeyRef = useRef<string | null>(null);
  const [targetRect, setTargetRect] = useState<TargetRect | null>(null);
  const [viewport, setViewport] = useState({ width: 1280, height: 800 });

  const isActive = isHydrated && state.status === "active";
  const isFirstStep = state.stepIndex === 0;
  const isLastStep = state.stepIndex >= totalSteps - 1;

  const measureTarget = useCallback(
    (shouldScroll: boolean) => {
      if (!isActive || typeof window === "undefined") {
        setTargetRect(null);
        return;
      }

      setViewport({
        width: window.innerWidth,
        height: window.innerHeight,
      });

      const target = findVisibleTarget(currentStep.targetSelectors);
      if (!target) {
        setTargetRect(null);
        return;
      }

      const scrollKey = `${currentStep.id}:${pathname}`;
      if (shouldScroll && lastScrolledKeyRef.current !== scrollKey) {
        lastScrolledKeyRef.current = scrollKey;
        target.scrollIntoView({
          behavior: "smooth",
          block: "center",
          inline: "nearest",
        });
      }

      const rect = target.getBoundingClientRect();
      setTargetRect({
        top: rect.top,
        left: rect.left,
        width: rect.width,
        height: rect.height,
      });
    },
    [currentStep.id, currentStep.targetSelectors, isActive, pathname],
  );

  useEffect(() => {
    if (!isActive) {
      lastScrolledKeyRef.current = null;
      return;
    }

    const rafId = window.requestAnimationFrame(() => measureTarget(true));
    const settleTimer = window.setTimeout(() => measureTarget(false), 250);

    const handleViewportChange = () => measureTarget(false);
    window.addEventListener("resize", handleViewportChange);
    window.addEventListener("scroll", handleViewportChange, true);

    const observer = new MutationObserver(() => {
      measureTarget(false);
    });
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: false,
    });

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(settleTimer);
      window.removeEventListener("resize", handleViewportChange);
      window.removeEventListener("scroll", handleViewportChange, true);
      observer.disconnect();
    };
  }, [isActive, measureTarget, pathname, state.stepIndex]);

  useEffect(() => {
    if (!isActive) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        dismiss();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [dismiss, isActive]);

  useEffect(() => {
    if (!isActive) {
      return;
    }
    cardRef.current?.focus({ preventScroll: true });
  }, [isActive, state.stepIndex]);

  if (!isActive) {
    return null;
  }

  const isMobile = viewport.width < 640;
  const cardWidth = Math.min(CARD_MAX_WIDTH, viewport.width - VIEWPORT_MARGIN * 2);

  let cardStyle: React.CSSProperties;
  if (!targetRect || isMobile) {
    if (isMobile) {
      cardStyle = {
        left: `${VIEWPORT_MARGIN}px`,
        right: `${VIEWPORT_MARGIN}px`,
        bottom: `${VIEWPORT_MARGIN}px`,
      };
    } else {
      cardStyle = {
        width: `${cardWidth}px`,
        top: "50%",
        left: "50%",
        transform: "translate(-50%, -50%)",
      };
    }
  } else {
    const estimatedCardHeight = 250;
    const spaceBelow = viewport.height - (targetRect.top + targetRect.height);
    const placeBelow = spaceBelow >= estimatedCardHeight + VIEWPORT_MARGIN;

    const rawTop = placeBelow
      ? targetRect.top + targetRect.height + HIGHLIGHT_PADDING + 12
      : Math.max(
          VIEWPORT_MARGIN,
          targetRect.top - HIGHLIGHT_PADDING - estimatedCardHeight - 12,
        );

    const clampedTop = Math.min(
      Math.max(VIEWPORT_MARGIN, rawTop),
      Math.max(VIEWPORT_MARGIN, viewport.height - estimatedCardHeight - VIEWPORT_MARGIN),
    );

    const clampedLeft = Math.min(
      Math.max(VIEWPORT_MARGIN, targetRect.left),
      Math.max(VIEWPORT_MARGIN, viewport.width - cardWidth - VIEWPORT_MARGIN),
    );

    cardStyle = {
      width: `${cardWidth}px`,
      top: `${clampedTop}px`,
      left: `${clampedLeft}px`,
    };
  }

  const missingWorkspaceHint =
    !hasWorkspace && currentStep.routeType === "workspace"
      ? "Create or open a workspace on the Dashboard to access this control."
      : null;

  return (
    <>
      {/* Screen reader live announcement */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        Product tour step {state.stepIndex + 1} of {totalSteps}:{" "}
        {currentStep.title}
      </div>

      {/* Non-blocking highlight ring or centered backdrop */}
      {targetRect ? (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed z-40 rounded-xl border-2 border-primary/80 shadow-[0_0_0_9999px_rgba(9,9,11,0.58)] transition-[top,left,width,height] duration-150"
          style={{
            top: `${Math.max(4, targetRect.top - HIGHLIGHT_PADDING)}px`,
            left: `${Math.max(4, targetRect.left - HIGHLIGHT_PADDING)}px`,
            width: `${targetRect.width + HIGHLIGHT_PADDING * 2}px`,
            height: `${targetRect.height + HIGHLIGHT_PADDING * 2}px`,
          }}
        />
      ) : (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-40 bg-zinc-950/60"
        />
      )}

      {/* Guided tour card */}
      <div
        ref={cardRef}
        role="dialog"
        aria-modal="false"
        aria-labelledby="product-tour-title"
        aria-describedby="product-tour-description"
        tabIndex={-1}
        data-tour-card="true"
        className="fixed z-50 rounded-2xl border border-zinc-800 bg-zinc-950 p-5 text-white shadow-2xl shadow-black/70 outline-none focus-visible:ring-2 focus-visible:ring-primary"
        style={cardStyle}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary">
            <Compass className="h-3.5 w-3.5" />
            <span>
              Step {state.stepIndex + 1} of {totalSteps}
            </span>
          </div>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={dismiss}
            className="h-7 px-2 text-xs text-zinc-400 hover:bg-zinc-900 hover:text-white"
            aria-label="Skip product tour"
          >
            Skip
            <X className="ml-1 h-3.5 w-3.5" />
          </Button>
        </div>

        <h2
          id="product-tour-title"
          className="mt-3 text-base font-semibold tracking-tight text-white"
        >
          {currentStep.title}
        </h2>

        <p
          id="product-tour-description"
          className="mt-1.5 text-sm leading-6 text-zinc-400"
        >
          {currentStep.description}
        </p>

        {(missingWorkspaceHint || currentStep.helperText) && (
          <p className="mt-2.5 rounded-lg border border-zinc-800/80 bg-zinc-900/50 px-3 py-2 text-xs leading-5 text-zinc-400">
            {missingWorkspaceHint ?? currentStep.helperText}
          </p>
        )}

        <div className="mt-4 flex items-center justify-between gap-2 border-t border-zinc-800/80 pt-3">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={previous}
            disabled={isFirstStep || isTransitioning}
            className="text-zinc-300 hover:bg-zinc-900 hover:text-white disabled:opacity-40"
          >
            <ArrowLeft className="mr-1.5 h-3.5 w-3.5" />
            Previous
          </Button>

          {isLastStep ? (
            <Button
              type="button"
              size="sm"
              onClick={complete}
              disabled={isTransitioning}
              className="rounded-lg px-4"
            >
              Finish
              <Check className="ml-1.5 h-3.5 w-3.5" />
            </Button>
          ) : (
            <Button
              type="button"
              size="sm"
              onClick={next}
              disabled={isTransitioning}
              className="rounded-lg px-4"
            >
              {isTransitioning ? (
                <>
                  <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                  Working...
                </>
              ) : (
                <>
                  Next
                  <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
                </>
              )}
            </Button>
          )}
        </div>
      </div>
    </>
  );
}
