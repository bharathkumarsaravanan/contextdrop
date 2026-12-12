import assert from "node:assert/strict";
import test from "node:test";
import { getPersonalWorkspaceUsage } from "./personal-usage.ts";

test("personal usage includes false and null demo flags and excludes demos", async () => {
  let countedWorkspaceIds;
  const result = await getPersonalWorkspaceUsage(
    [
      { id: "personal-false", is_demo: false },
      { id: "demo", is_demo: true },
      { id: "personal-null", is_demo: null },
    ],
    async (workspaceIds) => {
      countedWorkspaceIds = workspaceIds;
      return 7;
    },
  );

  assert.deepEqual(countedWorkspaceIds, ["personal-false", "personal-null"]);
  assert.deepEqual(result, { workspaceCount: 2, memoryBlockCount: 7 });
});

test("no personal workspaces returns zero memories without counting an empty ID list", async () => {
  let countCalled = false;
  const result = await getPersonalWorkspaceUsage(
    [{ id: "demo", is_demo: true }],
    async () => {
      countCalled = true;
      return 1;
    },
  );

  assert.equal(countCalled, false);
  assert.deepEqual(result, { workspaceCount: 0, memoryBlockCount: 0 });
});

test("missing workspace data returns zero usage without querying memories", async () => {
  let countCalled = false;
  const result = await getPersonalWorkspaceUsage(null, async () => {
    countCalled = true;
    return 1;
  });

  assert.equal(countCalled, false);
  assert.deepEqual(result, { workspaceCount: 0, memoryBlockCount: 0 });
});
