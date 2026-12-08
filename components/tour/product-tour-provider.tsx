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
import { getOrCreateDemoWorkspace } from "@/app/dashboard/actions";
import { setActiveMcpWorkspace } from "@/app/dashboard/config/actions";
import { toast } from "sonner";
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

  const start = useCallback(() => {
    const nextState = startTour(state, PRODUCT_TOUR_TOTAL_STEPS);
    updateAndPersist(nextState, true);
  }, [state, updateAndPersist]);

  const next = useCallback(() => {
    if (isTransitioning) {
      return;
    }

    if (state.stepIndex >= PRODUCT_TOUR_TOTAL_STEPS - 1) {
      const completed = completeTour(state, PRODUCT_TOUR_TOTAL_STEPS);
      updateAndPersist(completed, false);
      return;
    }

    void (async () => {
      setIsTransitioning(true);
      try {
        let workingState = state;
        let workspaceOverride: string | null | undefined;

        // The RPC returns the existing permanent demo or creates it once.
        if (state.stepIndex <= 2) {
          const result = await getOrCreateDemoWorkspace();
          if (!result.success) {
            toast.error(result.error);
            return;
          }

          workspaceOverride = result.data.id;
          workingState = {
            ...workingState,
            tourWorkspaceId: result.data.id,
          };
          router.refresh();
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
    const dismissed = dismissTour(state, PRODUCT_TOUR_TOTAL_STEPS);
    updateAndPersist(dismissed, false);
  }, [state, updateAndPersist]);

  const complete = useCallback(() => {
    const completed = completeTour(state, PRODUCT_TOUR_TOTAL_STEPS);
    updateAndPersist(completed, false);
  }, [state, updateAndPersist]);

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
