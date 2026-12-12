import assert from "node:assert/strict";
import test from "node:test";
import {
  PRODUCT_TOUR_STEPS,
  PRODUCT_TOUR_TOTAL_STEPS,
  extractWorkspaceIdFromPath,
  resolveTourNavigationTarget,
} from "./steps.ts";

test("PRODUCT_TOUR_STEPS defines 5 steps with stable data-tour selectors", () => {
  assert.equal(PRODUCT_TOUR_TOTAL_STEPS, 5);
  assert.equal(PRODUCT_TOUR_STEPS.length, 5);

  for (const step of PRODUCT_TOUR_STEPS) {
    assert.ok(step.id.length > 0);
    assert.ok(step.title.length > 0);
    assert.ok(step.description.length > 0);
    assert.ok(step.targetSelectors.length > 0);
    for (const selector of step.targetSelectors) {
      assert.ok(selector.startsWith("[data-tour="));
    }
  }
});

test("extractWorkspaceIdFromPath extracts workspaceId from workspace routes", () => {
  assert.equal(
    extractWorkspaceIdFromPath("/dashboard/workspaces/ws-123"),
    "ws-123",
  );
  assert.equal(
    extractWorkspaceIdFromPath("/dashboard/workspaces/ws-123/contexts"),
    "ws-123",
  );
  assert.equal(extractWorkspaceIdFromPath("/dashboard"), null);
  assert.equal(extractWorkspaceIdFromPath("/dashboard/config"), null);
});

test("resolveTourNavigationTarget routes correctly across dashboard, workspace, and mcp-config", () => {
  // Step 0 -> /dashboard
  assert.equal(resolveTourNavigationTarget(0, "/dashboard", "ws-1"), null);
  assert.equal(
    resolveTourNavigationTarget(0, "/dashboard/workspaces/ws-1", "ws-1"),
    "/dashboard",
  );

  // Step 1 -> workspace (existing workspace)
  assert.equal(
    resolveTourNavigationTarget(1, "/dashboard", "ws-1"),
    "/dashboard/workspaces/ws-1",
  );
  assert.equal(
    resolveTourNavigationTarget(1, "/dashboard/workspaces/ws-2", "ws-1"),
    null,
  );

  // Step 1 -> workspace (empty workspace state: no navigation, falls back to centered card)
  assert.equal(resolveTourNavigationTarget(1, "/dashboard", null), null);

  // Step 2 -> workspace (from contexts subpage returns to workspace memories)
  assert.equal(
    resolveTourNavigationTarget(2, "/dashboard/workspaces/ws-2/contexts", "ws-1"),
    "/dashboard/workspaces/ws-2",
  );

  // Step 3 & 4 -> MCP config tab
  assert.equal(
    resolveTourNavigationTarget(3, "/dashboard/workspaces/ws-1", "ws-1"),
    "/dashboard/config?tab=mcp",
  );
  assert.equal(
    resolveTourNavigationTarget(4, "/dashboard/config", "ws-1"),
    "/dashboard/config?tab=mcp",
  );
});
