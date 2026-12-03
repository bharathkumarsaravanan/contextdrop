<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

## CRITICAL — Existing Product Feature Preservation

The existing ContextDrop application is a working production product. The Product Tour must never compromise existing functionality.

Treat this as a strictly additive, isolated enhancement.

Before implementation:
- Inspect the current implementation and identify existing working flows.
- Record the current Git status and branch.
- Identify shared components and state that must not be disrupted.
- Preserve all existing modifications and untracked files.

During implementation:
- Do not rewrite or replace existing workspace, memory, authentication, MCP, billing, subscription, or dashboard functionality.
- Reuse existing routes, components, APIs, and actions.
- Do not alter existing business logic merely to accommodate the tour.
- Keep tour state separate from core application state.
- Make the tour optional, dismissible, and non-blocking.
- Do not change existing behavior for returning users.
- Avoid database migrations and schema changes unless essential and explicitly approved.

Verification:
- Run existing relevant regression tests.
- Add tests for tour progression, dismissal, persistence, and users with existing workspaces/memories/connections.
- Verify that existing core features still work after the changes.
- Report any existing functionality that could not be regression-tested.

If implementing the tour requires changing a critical existing feature or risks breaking a working flow, STOP and explain the dependency instead of modifying that feature.

No branch operations, commits, pushes, merges, deployments, or production configuration changes.
