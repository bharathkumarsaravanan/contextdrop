export const PRODUCT_TOUR_STORAGE_KEY = "contextdrop-product-tour";
export const PRODUCT_TOUR_STATE_VERSION = 1;

export type ProductTourStatus = "idle" | "active" | "completed" | "dismissed";

export interface ProductTourState {
  version: number;
  status: ProductTourStatus;
  stepIndex: number;
  updatedAt?: string;
  tourWorkspaceId?: string | null;
  tourMemorySeeded?: boolean;
  previousActiveMcpWorkspaceId?: string | null;
}

export type StorageLike = Pick<Storage, "getItem" | "setItem">;

const VALID_STATUSES: ReadonlySet<string> = new Set<ProductTourStatus>([
  "idle",
  "active",
  "completed",
  "dismissed",
]);

function normalizeTotalSteps(totalSteps: number): number {
  if (!Number.isFinite(totalSteps) || totalSteps < 1) {
    return 1;
  }
  return Math.floor(totalSteps);
}

export function isValidStepIndex(stepIndex: unknown, totalSteps: number): stepIndex is number {
  const maxSteps = normalizeTotalSteps(totalSteps);
  return (
    typeof stepIndex === "number" &&
    Number.isInteger(stepIndex) &&
    stepIndex >= 0 &&
    stepIndex < maxSteps
  );
}

export function clampStepIndex(stepIndex: number, totalSteps: number): number {
  const maxSteps = normalizeTotalSteps(totalSteps);
  if (!Number.isFinite(stepIndex)) {
    return 0;
  }
  const integerStep = Math.trunc(stepIndex);
  if (integerStep < 0) {
    return 0;
  }
  if (integerStep >= maxSteps) {
    return maxSteps - 1;
  }
  return integerStep;
}

export function createInitialTourState(): ProductTourState {
  return {
    version: PRODUCT_TOUR_STATE_VERSION,
    status: "idle",
    stepIndex: 0,
  };
}

export function startTour(
  state: ProductTourState,
  totalSteps: number,
): ProductTourState {
  const stepIndex = state.status === "idle" ? 0 : clampStepIndex(state.stepIndex, totalSteps);
  return {
    version: PRODUCT_TOUR_STATE_VERSION,
    status: "active",
    stepIndex,
    updatedAt: new Date().toISOString(),
  };
}

export function nextTourStep(
  state: ProductTourState,
  totalSteps: number,
): ProductTourState {
  if (state.status !== "active") {
    return state;
  }

  const maxIndex = normalizeTotalSteps(totalSteps) - 1;
  const currentStep = clampStepIndex(state.stepIndex, totalSteps);
  const nextStep = Math.min(currentStep + 1, maxIndex);

  return {
    ...state,
    version: PRODUCT_TOUR_STATE_VERSION,
    stepIndex: nextStep,
    updatedAt: new Date().toISOString(),
  };
}

export function previousTourStep(
  state: ProductTourState,
  totalSteps: number,
): ProductTourState {
  if (state.status !== "active") {
    return state;
  }

  const currentStep = clampStepIndex(state.stepIndex, totalSteps);
  const prevStep = Math.max(currentStep - 1, 0);

  return {
    ...state,
    version: PRODUCT_TOUR_STATE_VERSION,
    stepIndex: prevStep,
    updatedAt: new Date().toISOString(),
  };
}

export function dismissTour(
  state: ProductTourState,
  totalSteps: number,
): ProductTourState {
  return {
    version: PRODUCT_TOUR_STATE_VERSION,
    status: "dismissed",
    stepIndex: clampStepIndex(state.stepIndex, totalSteps),
    updatedAt: new Date().toISOString(),
  };
}

export function resumeTour(
  state: ProductTourState,
  totalSteps: number,
): ProductTourState {
  return {
    ...state,
    version: PRODUCT_TOUR_STATE_VERSION,
    status: "active",
    stepIndex: clampStepIndex(state.stepIndex, totalSteps),
    updatedAt: new Date().toISOString(),
  };
}

export function completeTour(
  state: ProductTourState,
  totalSteps: number,
): ProductTourState {
  return {
    version: PRODUCT_TOUR_STATE_VERSION,
    status: "completed",
    stepIndex: clampStepIndex(state.stepIndex, totalSteps),
    updatedAt: new Date().toISOString(),
  };
}

export function restartTour(): ProductTourState {
  return {
    version: PRODUCT_TOUR_STATE_VERSION,
    status: "active",
    stepIndex: 0,
    updatedAt: new Date().toISOString(),
  };
}

export function shouldAutoStartTour(params: {
  hasWorkspaces: boolean;
  tourStatus: ProductTourStatus;
  hasLegacyOnboardingDismissed: boolean;
}): boolean {
  return (
    !params.hasWorkspaces &&
    params.tourStatus === "idle" &&
    !params.hasLegacyOnboardingDismissed
  );
}

export function parseProductTourState(
  raw: string | null | undefined,
  totalSteps: number,
): ProductTourState {
  if (!raw) {
    return createInitialTourState();
  }

  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
      return createInitialTourState();
    }

    const record = parsed as Record<string, unknown>;

    if (record.version !== PRODUCT_TOUR_STATE_VERSION) {
      return createInitialTourState();
    }

    if (typeof record.status !== "string" || !VALID_STATUSES.has(record.status)) {
      return createInitialTourState();
    }

    if (!isValidStepIndex(record.stepIndex, totalSteps)) {
      return createInitialTourState();
    }

    const result: ProductTourState = {
      version: PRODUCT_TOUR_STATE_VERSION,
      status: record.status as ProductTourStatus,
      stepIndex: record.stepIndex,
    };

    if (typeof record.updatedAt === "string") {
      result.updatedAt = record.updatedAt;
    }

    if (typeof record.tourWorkspaceId === "string" || record.tourWorkspaceId === null) {
      result.tourWorkspaceId = record.tourWorkspaceId;
    }

    if (typeof record.tourMemorySeeded === "boolean") {
      result.tourMemorySeeded = record.tourMemorySeeded;
    }

    if (
      typeof record.previousActiveMcpWorkspaceId === "string" ||
      record.previousActiveMcpWorkspaceId === null
    ) {
      result.previousActiveMcpWorkspaceId = record.previousActiveMcpWorkspaceId;
    }

    return result;
  } catch {
    return createInitialTourState();
  }
}

function getDefaultStorage(): StorageLike | null {
  if (typeof window === "undefined") {
    return null;
  }

  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function loadProductTourState(
  totalSteps: number,
  storage?: StorageLike | null,
): ProductTourState {
  const resolvedStorage = storage !== undefined ? storage : getDefaultStorage();
  if (!resolvedStorage) {
    return createInitialTourState();
  }

  try {
    const raw = resolvedStorage.getItem(PRODUCT_TOUR_STORAGE_KEY);
    return parseProductTourState(raw, totalSteps);
  } catch {
    return createInitialTourState();
  }
}

export function saveProductTourState(
  state: ProductTourState,
  totalSteps: number,
  storage?: StorageLike | null,
): boolean {
  const resolvedStorage = storage !== undefined ? storage : getDefaultStorage();
  if (!resolvedStorage) {
    return false;
  }

  const normalized: ProductTourState = {
    version: PRODUCT_TOUR_STATE_VERSION,
    status: VALID_STATUSES.has(state.status) ? state.status : "idle",
    stepIndex: clampStepIndex(state.stepIndex, totalSteps),
    ...(state.updatedAt ? { updatedAt: state.updatedAt } : {}),
    ...(state.tourWorkspaceId !== undefined ? { tourWorkspaceId: state.tourWorkspaceId } : {}),
    ...(state.tourMemorySeeded !== undefined ? { tourMemorySeeded: state.tourMemorySeeded } : {}),
    ...(state.previousActiveMcpWorkspaceId !== undefined
      ? { previousActiveMcpWorkspaceId: state.previousActiveMcpWorkspaceId }
      : {}),
  };

  try {
    resolvedStorage.setItem(PRODUCT_TOUR_STORAGE_KEY, JSON.stringify(normalized));
    return true;
  } catch {
    return false;
  }
}
