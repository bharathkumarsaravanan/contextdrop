import assert from "node:assert/strict";
import test from "node:test";
import {
  PRODUCT_TOUR_STATE_VERSION,
  PRODUCT_TOUR_STORAGE_KEY,
  completeTour,
  createInitialTourState,
  dismissTour,
  loadProductTourState,
  nextTourStep,
  parseProductTourState,
  previousTourStep,
  restartTour,
  resumeTour,
  saveProductTourState,
  shouldAutoStartTour,
  startTour,
} from "./state.ts";

function createMemoryStorage(initial = {}) {
  const store = new Map(Object.entries(initial));
  return {
    getItem(key) {
      return store.has(key) ? store.get(key) : null;
    },
    setItem(key, value) {
      store.set(key, String(value));
    },
    snapshot() {
      return Object.fromEntries(store.entries());
    },
  };
}

test("1. Initial idle state", () => {
  const initial = createInitialTourState();
  assert.equal(initial.version, PRODUCT_TOUR_STATE_VERSION);
  assert.equal(initial.status, "idle");
  assert.equal(initial.stepIndex, 0);
});

test("2. Starting the tour transitions from idle to active at step 0", () => {
  const initial = createInitialTourState();
  const active = startTour(initial, 4);
  assert.equal(active.status, "active");
  assert.equal(active.stepIndex, 0);
  assert.equal(typeof active.updatedAt, "string");
});

test("3. Forward and backward navigation", () => {
  const totalSteps = 4;
  let state = startTour(createInitialTourState(), totalSteps);
  state = nextTourStep(state, totalSteps);
  assert.equal(state.stepIndex, 1);

  state = nextTourStep(state, totalSteps);
  assert.equal(state.stepIndex, 2);

  state = previousTourStep(state, totalSteps);
  assert.equal(state.stepIndex, 1);
  assert.equal(state.status, "active");
});

test("4. First and last step boundaries prevent out-of-bounds movement", () => {
  const totalSteps = 3;
  let state = startTour(createInitialTourState(), totalSteps);

  // Cannot move before step 0
  state = previousTourStep(state, totalSteps);
  assert.equal(state.stepIndex, 0);

  // Move to last step (index 2)
  state = nextTourStep(state, totalSteps);
  state = nextTourStep(state, totalSteps);
  assert.equal(state.stepIndex, 2);

  // Cannot move past last step
  state = nextTourStep(state, totalSteps);
  assert.equal(state.stepIndex, 2);
  assert.equal(state.status, "active");
});

test("5. Dismissal sets dismissed status and preserves current step for resume", () => {
  const totalSteps = 4;
  let state = startTour(createInitialTourState(), totalSteps);
  state = nextTourStep(state, totalSteps);
  state = dismissTour(state, totalSteps);

  assert.equal(state.status, "dismissed");
  assert.equal(state.stepIndex, 1);

  // Next/previous do not advance while dismissed
  assert.equal(nextTourStep(state, totalSteps).stepIndex, 1);
  assert.equal(previousTourStep(state, totalSteps).stepIndex, 1);

  // Resume restores active status at the preserved step
  const resumed = resumeTour(state, totalSteps);
  assert.equal(resumed.status, "active");
  assert.equal(resumed.stepIndex, 1);
});

test("6. Completion sets completed status distinct from dismissed", () => {
  const totalSteps = 4;
  let state = startTour(createInitialTourState(), totalSteps);
  state = nextTourStep(state, totalSteps);
  state = nextTourStep(state, totalSteps);
  state = nextTourStep(state, totalSteps);

  const completed = completeTour(state, totalSteps);
  assert.equal(completed.status, "completed");
  assert.notEqual(completed.status, "dismissed");
  assert.equal(completed.stepIndex, 3);
});

test("7. Restart resets progress to active at step 0 from completed or dismissed", () => {
  const totalSteps = 4;
  let state = startTour(createInitialTourState(), totalSteps);
  state = nextTourStep(state, totalSteps);
  state = nextTourStep(state, totalSteps);
  const completed = completeTour(state, totalSteps);
  assert.equal(completed.status, "completed");

  const restartedFromCompleted = restartTour();
  assert.equal(restartedFromCompleted.status, "active");
  assert.equal(restartedFromCompleted.stepIndex, 0);

  const dismissed = dismissTour(nextTourStep(restartedFromCompleted, totalSteps), totalSteps);
  const restartedFromDismissed = restartTour();
  assert.equal(dismissed.status, "dismissed");
  assert.equal(restartedFromDismissed.status, "active");
  assert.equal(restartedFromDismissed.stepIndex, 0);
});

test("8. Persistence and restoration round-trips via storage", () => {
  const totalSteps = 5;
  const storage = createMemoryStorage();
  let state = startTour(createInitialTourState(), totalSteps);
  state = nextTourStep(state, totalSteps);
  state = nextTourStep(state, totalSteps);

  const saved = saveProductTourState(state, totalSteps, storage);
  assert.equal(saved, true);

  const loaded = loadProductTourState(totalSteps, storage);
  assert.equal(loaded.version, PRODUCT_TOUR_STATE_VERSION);
  assert.equal(loaded.status, "active");
  assert.equal(loaded.stepIndex, 2);
});

test("9. Malformed stored data falls back safely to initial idle state", () => {
  const totalSteps = 4;
  for (const raw of ["not-json{", "null", "[]", "\"string\"", "{\"status\":123}"]) {
    const parsed = parseProductTourState(raw, totalSteps);
    assert.equal(parsed.status, "idle");
    assert.equal(parsed.stepIndex, 0);
    assert.equal(parsed.version, PRODUCT_TOUR_STATE_VERSION);
  }
});

test("10. Unsupported stored version falls back safely to initial idle state", () => {
  const totalSteps = 4;
  const raw = JSON.stringify({
    version: 999,
    status: "active",
    stepIndex: 2,
  });
  const parsed = parseProductTourState(raw, totalSteps);
  assert.equal(parsed.status, "idle");
  assert.equal(parsed.stepIndex, 0);
  assert.equal(parsed.version, PRODUCT_TOUR_STATE_VERSION);
});

test("11. Invalid step index falls back safely to initial idle state", () => {
  const totalSteps = 4;
  for (const badStep of [-1, 4, 99, 1.5, "1", null]) {
    const raw = JSON.stringify({
      version: PRODUCT_TOUR_STATE_VERSION,
      status: "active",
      stepIndex: badStep,
    });
    const parsed = parseProductTourState(raw, totalSteps);
    assert.equal(parsed.status, "idle");
    assert.equal(parsed.stepIndex, 0);
  }
});

test("12. Existing onboarding key (contextdrop-onboarding) remains untouched", () => {
  const totalSteps = 4;
  const storage = createMemoryStorage({
    "contextdrop-onboarding": "true",
  });

  let state = startTour(createInitialTourState(), totalSteps);
  state = nextTourStep(state, totalSteps);
  saveProductTourState(state, totalSteps, storage);
  loadProductTourState(totalSteps, storage);

  const snapshot = storage.snapshot();
  assert.equal(snapshot["contextdrop-onboarding"], "true");
  assert.ok(PRODUCT_TOUR_STORAGE_KEY in snapshot);
  assert.notEqual(PRODUCT_TOUR_STORAGE_KEY, "contextdrop-onboarding");
});

test("Server-side (no window / null storage) never throws", () => {
  const loaded = loadProductTourState(4);
  assert.equal(loaded.status, "idle");
  assert.equal(loaded.stepIndex, 0);

  const saved = saveProductTourState(loaded, 4);
  assert.equal(saved, false);
});

test("shouldAutoStartTour only auto-starts for brand-new users without workspaces or prior onboarding", () => {
  assert.equal(
    shouldAutoStartTour({
      hasWorkspaces: false,
      tourStatus: "idle",
      hasLegacyOnboardingDismissed: false,
    }),
    true,
  );

  // Returning user with existing workspaces
  assert.equal(
    shouldAutoStartTour({
      hasWorkspaces: true,
      tourStatus: "idle",
      hasLegacyOnboardingDismissed: false,
    }),
    false,
  );

  // Returning user who already dismissed legacy onboarding
  assert.equal(
    shouldAutoStartTour({
      hasWorkspaces: false,
      tourStatus: "idle",
      hasLegacyOnboardingDismissed: true,
    }),
    false,
  );

  // User who already completed or dismissed the tour
  for (const tourStatus of ["active", "completed", "dismissed"]) {
    assert.equal(
      shouldAutoStartTour({
        hasWorkspaces: false,
        tourStatus,
        hasLegacyOnboardingDismissed: false,
      }),
      false,
    );
  }
});
