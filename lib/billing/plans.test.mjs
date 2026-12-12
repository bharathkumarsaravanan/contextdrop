import assert from "node:assert/strict";
import test from "node:test";
import { PLAN_LIMITS } from "./plans.ts";

test("Free and Pro workspace, AI client, and memory limits match pricing", () => {
  assert.deepEqual(
    [PLAN_LIMITS.free.workspaces, PLAN_LIMITS.free.aiClients, PLAN_LIMITS.free.memoryBlocks],
    [1, 2, 50],
  );
  assert.deepEqual(
    [PLAN_LIMITS.pro.workspaces, PLAN_LIMITS.pro.aiClients, PLAN_LIMITS.pro.memoryBlocks],
    [5, 5, 500],
  );
});
