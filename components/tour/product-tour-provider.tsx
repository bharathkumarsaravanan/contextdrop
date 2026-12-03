"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import { createWorkspace, deleteWorkspace } from "@/app/dashboard/actions";
import { createMemoryBlock } from "@/app/dashboard/workspaces/[workspaceId]/actions";
import { setActiveMcpWorkspace } from "@/app/dashboard/config/actions";
import {
  completeTour,
  dismissTour,
  loadProductTourState,
  nextTourStep,
  previousTourStep,
  restartTour,
  resumeTour,
  saveProductTourState,
  shouldAutoStartTour,
  startTour,
  type ProductTourState,
} from "@/lib/tour/state";
import {
  extractWorkspaceIdFromPath,
  PRODUCT_TOUR_STEPS,
  PRODUCT_TOUR_TOTAL_STEPS,
  resolveTourNavigationTarget,
  type ProductTourStep,
} from "@/lib/tour/steps";
import { ProductTourOverlay } from "./product-tour-overlay";

type ProductTourContextValue = {
  state: ProductTourState;
  currentStep: ProductTourStep;
  totalSteps: number;
  hasWorkspace: boolean;
  isHydrated: boolean;
  isTransitioning: boolean;
  start: () => void;
  next: () => void;
  previous: () => void;
  dismiss: () => void;
  complete: () => void;
  resume: () => void;
  restart: () => void;
};

const ProductTourContext = createContext<ProductTourContextValue | null>(null);

type Props = {
  children: ReactNode;
  defaultWorkspaceId: string | null;
  defaultActiveMcpWorkspaceId: string | null;
};

const emptySubscribe = () => () => {};

export function ProductTourProvider({
  children,
  defaultWorkspaceId,
  defaultActiveMcpWorkspaceId,
}: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const isHydrated = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
  const [isTransitioning, setIsTransitioning] = useState(false);

  const [state, setState] = useState<ProductTourState>(() => {
    const loaded = loadProductTourState(PRODUCT_TOUR_TOTAL_STEPS);
    if (typeof window === "undefined") {
      return loaded;
    }

    let hasLegacyOnboardingDismissed = false;
    try {
      hasLegacyOnboardingDismissed =
        window.localStorage.getItem("contextdrop-onboarding") === "true";
    } catch {
      hasLegacyOnboardingDismissed = false;
    }

    if (
      shouldAutoStartTour({
        hasWorkspaces: Boolean(defaultWorkspaceId),
        tourStatus: loaded.status,
        hasLegacyOnboardingDismissed,
      })
    ) {
      const started = startTour(loaded, PRODUCT_TOUR_TOTAL_STEPS);
      saveProductTourState(started, PRODUCT_TOUR_TOTAL_STEPS);
      return started;
    }

    return loaded;
  });

  const currentPathWorkspaceId = useMemo(
    () => extractWorkspaceIdFromPath(pathname),
    [pathname],
  );
  const effectiveWorkspaceId =
    state.tourWorkspaceId ?? currentPathWorkspaceId ?? defaultWorkspaceId;

  const updateAndPersist = useCallback(
    (
      nextState: ProductTourState,
      navigateForStep = false,
      preferredWorkspaceOverride?: string | null,
    ) => {
      setState(nextState);
      saveProductTourState(nextState, PRODUCT_TOUR_TOTAL_STEPS);

      if (navigateForStep && nextState.status === "active") {
        const targetRoute = resolveTourNavigationTarget(
          nextState.stepIndex,
          pathname,
          preferredWorkspaceOverride ?? effectiveWorkspaceId,
        );
        if (targetRoute) {
          router.push(targetRoute);
        }
      }
    },
    [effectiveWorkspaceId, pathname, router],
  );

  const cleanupTourSandbox = useCallback(
    async (
      tourWorkspaceId: string | null | undefined,
      previousActiveMcpWorkspaceId: string | null | undefined,
    ) => {
      if (!tourWorkspaceId) {
        return;
      }

      try {
        if (
          previousActiveMcpWorkspaceId &&
          previousActiveMcpWorkspaceId !== tourWorkspaceId
        ) {
          await setActiveMcpWorkspace(previousActiveMcpWorkspaceId);
        }
        await deleteWorkspace(tourWorkspaceId);
      } catch (error) {
        console.error("Failed to clean up tour workspace:", error);
      } finally {
        if (pathname.includes(tourWorkspaceId)) {
          router.push("/dashboard");
        } else {
          router.refresh();
        }
      }
    },
    [pathname, router],
  );

  const start = useCallback(() => {
    const nextState = startTour(state, PRODUCT_TOUR_TOTAL_STEPS);
    updateAndPersist(nextState, true);
  }, [state, updateAndPersist]);

  const next = useCallback(() => {
    if (isTransitioning) {
      return;
    }

    if (state.stepIndex >= PRODUCT_TOUR_TOTAL_STEPS - 1) {
      const tourWorkspaceId = state.tourWorkspaceId;
      const previousActiveMcpWorkspaceId = state.previousActiveMcpWorkspaceId;
      const completed = completeTour(state, PRODUCT_TOUR_TOTAL_STEPS);
      updateAndPersist(completed, false);
      void cleanupTourSandbox(tourWorkspaceId, previousActiveMcpWorkspaceId);
      return;
    }

    void (async () => {
      setIsTransitioning(true);
      try {
        let workingState = state;
        let workspaceOverride: string | null | undefined;

        // Step 0 -> Step 1: simulate creating a temporary tour workspace
        if (state.stepIndex === 0 && !state.tourWorkspaceId) {
          const workspaceForm = new FormData();
          workspaceForm.set("name", "Atlas Project (Tour)");
          workspaceForm.set(
            "description",
            "Temporary workspace created for the ContextDrop product tour.",
          );
          const created = await createWorkspace(workspaceForm, true);
          if (created?.success && created.data?.id) {
            workspaceOverride = created.data.id;
            workingState = {
              ...workingState,
              tourWorkspaceId: created.data.id,
              tourMemorySeeded: false,
              previousActiveMcpWorkspaceId: defaultActiveMcpWorkspaceId,
            };
            router.refresh();
          }
        }

        // Step 1 -> Step 2: simulate adding a sample memory inside the tour workspace
        if (
          state.stepIndex === 1 &&
          workingState.tourWorkspaceId &&
          !workingState.tourMemorySeeded
        ) {
          const memoryForm = new FormData();
          memoryForm.set("title", "Tech Stack & Architecture");
          memoryForm.set(
            "content",
            "Next.js App Router, Tailwind CSS, and Supabase with Cloudflare Workers deployment.",
          );
          memoryForm.set("category", "Technical");
          memoryForm.set("memory_type", "Decision");

          const memoryResult = await createMemoryBlock(
            workingState.tourWorkspaceId,
            memoryForm,
          );
          if (memoryResult?.success) {
            workingState = {
              ...workingState,
              tourMemorySeeded: true,
            };
            router.refresh();
          }
        }

        // Step 2 -> Step 3: select the tour workspace as Active MCP Workspace
        if (state.stepIndex === 2 && workingState.tourWorkspaceId) {
          await setActiveMcpWorkspace(workingState.tourWorkspaceId);
          router.refresh();
        }

        const nextState = nextTourStep(workingState, PRODUCT_TOUR_TOTAL_STEPS);
        updateAndPersist(nextState, true, workspaceOverride);
      } finally {
        setIsTransitioning(false);
      }
    })();
  }, [
    cleanupTourSandbox,
    defaultActiveMcpWorkspaceId,
    isTransitioning,
    router,
    state,
    updateAndPersist,
  ]);

  const previous = useCallback(() => {
    if (isTransitioning) {
      return;
    }
    const prevState = previousTourStep(state, PRODUCT_TOUR_TOTAL_STEPS);
    updateAndPersist(prevState, true);
  }, [isTransitioning, state, updateAndPersist]);

  const dismiss = useCallback(() => {
    const tourWorkspaceId = state.tourWorkspaceId;
    const previousActiveMcpWorkspaceId = state.previousActiveMcpWorkspaceId;
    const dismissed = dismissTour(state, PRODUCT_TOUR_TOTAL_STEPS);
    updateAndPersist(dismissed, false);
    void cleanupTourSandbox(tourWorkspaceId, previousActiveMcpWorkspaceId);
  }, [cleanupTourSandbox, state, updateAndPersist]);

  const complete = useCallback(() => {
    const tourWorkspaceId = state.tourWorkspaceId;
    const previousActiveMcpWorkspaceId = state.previousActiveMcpWorkspaceId;
    const completed = completeTour(state, PRODUCT_TOUR_TOTAL_STEPS);
    updateAndPersist(completed, false);
    void cleanupTourSandbox(tourWorkspaceId, previousActiveMcpWorkspaceId);
  }, [cleanupTourSandbox, state, updateAndPersist]);

  const resume = useCallback(() => {
    const resumed = resumeTour(state, PRODUCT_TOUR_TOTAL_STEPS);
    updateAndPersist(resumed, true);
  }, [state, updateAndPersist]);

  const restart = useCallback(() => {
    const restarted = restartTour();
    updateAndPersist(restarted, true);
  }, [updateAndPersist]);

  const currentStep =
    PRODUCT_TOUR_STEPS[state.stepIndex] ?? PRODUCT_TOUR_STEPS[0];

  const value = useMemo<ProductTourContextValue>(
    () => ({
      state,
      currentStep,
      totalSteps: PRODUCT_TOUR_TOTAL_STEPS,
      hasWorkspace: Boolean(effectiveWorkspaceId),
      isHydrated,
      isTransitioning,
      start,
      next,
      previous,
      dismiss,
      complete,
      resume,
      restart,
    }),
    [
      state,
      currentStep,
      effectiveWorkspaceId,
      isHydrated,
      isTransitioning,
      start,
      next,
      previous,
      dismiss,
      complete,
      resume,
      restart,
    ],
  );

  return (
    <ProductTourContext.Provider value={value}>
      {children}
      <ProductTourOverlay />
    </ProductTourContext.Provider>
  );
}

export function useProductTour(): ProductTourContextValue {
  const ctx = useContext(ProductTourContext);
  if (!ctx) {
    throw new Error("useProductTour must be used inside ProductTourProvider");
  }
  return ctx;
}
