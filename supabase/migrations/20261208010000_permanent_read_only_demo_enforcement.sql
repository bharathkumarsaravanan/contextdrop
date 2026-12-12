-- Stage 3: enforce permanent read-only demo workspaces at the database layer.
-- Depends on 20261208000000_permanent_read_only_demo_workspace.sql.
-- This migration preserves existing SELECT policies, including public shared-context reads.

DO $preflight$
DECLARE
  v_index oid;
BEGIN
  IF to_regnamespace('contextdrop_private') IS NULL
     OR to_regprocedure('public.get_or_create_demo_workspace()') IS NULL
     OR to_regprocedure('contextdrop_private.guard_demo_workspace_creation()') IS NULL
  THEN
    RAISE EXCEPTION 'Stage 1 demo workspace foundation is missing; apply its migration before this migration.';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_trigger AS t
    JOIN pg_class AS c ON c.oid = t.tgrelid
    JOIN pg_namespace AS table_schema ON table_schema.oid = c.relnamespace
    JOIN pg_proc AS p ON p.oid = t.tgfoid
    JOIN pg_namespace AS function_schema ON function_schema.oid = p.pronamespace
    WHERE table_schema.nspname = 'public'
      AND c.relname = 'workspaces'
      AND t.tgname = 'guard_demo_workspace_creation'
      AND function_schema.nspname = 'contextdrop_private'
      AND p.proname = 'guard_demo_workspace_creation'
      AND t.tgenabled IN ('O', 'A')
      AND NOT t.tgisinternal
  ) THEN
    RAISE EXCEPTION 'Stage 1 demo workspace creation guard is not correctly installed: expected an enabled guard_demo_workspace_creation trigger on public.workspaces executing contextdrop_private.guard_demo_workspace_creation().';
  END IF;

  SELECT c.oid INTO v_index
  FROM pg_class AS c
  JOIN pg_namespace AS n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public'
    AND c.relname = 'workspaces_one_demo_per_user';

  IF v_index IS NULL OR NOT EXISTS (
    SELECT 1 FROM pg_index AS i
    WHERE i.indexrelid = v_index
      AND i.indisunique
      AND pg_get_expr(i.indpred, i.indrelid) ILIKE '%is_demo%true%'
  ) THEN
    RAISE EXCEPTION 'Expected unique partial index public.workspaces_one_demo_per_user is missing or has an unexpected definition.';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.workspaces
    WHERE is_demo IS TRUE
    GROUP BY user_id
    HAVING count(*) > 1
  ) THEN
    RAISE EXCEPTION 'Duplicate demo workspaces exist; resolve them without deleting data before enforcing one demo per user.';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger AS t
    JOIN pg_class AS c ON c.oid = t.tgrelid
    JOIN pg_namespace AS n ON n.oid = c.relnamespace
    JOIN pg_proc AS p ON p.oid = t.tgfoid
    WHERE n.nspname = 'public'
      AND c.relname = 'workspaces'
      AND p.proname = 'enforce_contextdrop_workspace_limit'
      AND NOT t.tgisinternal
      AND t.tgenabled IN ('O', 'A')
  ) OR NOT EXISTS (
    SELECT 1 FROM pg_trigger AS t
    JOIN pg_class AS c ON c.oid = t.tgrelid
    JOIN pg_namespace AS n ON n.oid = c.relnamespace
    JOIN pg_proc AS p ON p.oid = t.tgfoid
    WHERE n.nspname = 'public'
      AND c.relname = 'memory_blocks'
      AND p.proname = 'enforce_contextdrop_memory_limit'
      AND NOT t.tgisinternal
      AND t.tgenabled IN ('O', 'A')
  ) THEN
    RAISE EXCEPTION 'Expected enabled production workspace and memory quota triggers are missing.';
  END IF;
END;
$preflight$;

-- Restrictive policies add a demo-specific constraint to the existing owner
-- policies. Existing SELECT policies are intentionally left unchanged.
DROP POLICY IF EXISTS contextdrop_personal_workspace_insert_only ON public.workspaces;
CREATE POLICY contextdrop_personal_workspace_insert_only
  ON public.workspaces
  AS RESTRICTIVE
  FOR INSERT
  TO public
  WITH CHECK (user_id = auth.uid() AND is_demo IS NOT TRUE);

DROP POLICY IF EXISTS contextdrop_personal_workspace_delete_only ON public.workspaces;
CREATE POLICY contextdrop_personal_workspace_delete_only
  ON public.workspaces
  AS RESTRICTIVE
  FOR DELETE
  TO public
  USING (user_id = auth.uid() AND is_demo IS NOT TRUE);

DROP POLICY IF EXISTS contextdrop_personal_memory_insert_only ON public.memory_blocks;
CREATE POLICY contextdrop_personal_memory_insert_only
  ON public.memory_blocks
  AS RESTRICTIVE
  FOR INSERT
  TO public
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.workspaces AS workspace
      WHERE workspace.id = memory_blocks.workspace_id
        AND workspace.user_id = auth.uid()
        AND workspace.is_demo IS NOT TRUE
    )
  );

DROP POLICY IF EXISTS contextdrop_personal_memory_update_only ON public.memory_blocks;
CREATE POLICY contextdrop_personal_memory_update_only
  ON public.memory_blocks
  AS RESTRICTIVE
  FOR UPDATE
  TO public
  USING (
    EXISTS (
      SELECT 1
      FROM public.workspaces AS workspace
      WHERE workspace.id = memory_blocks.workspace_id
        AND workspace.user_id = auth.uid()
        AND workspace.is_demo IS NOT TRUE
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.workspaces AS workspace
      WHERE workspace.id = memory_blocks.workspace_id
        AND workspace.user_id = auth.uid()
        AND workspace.is_demo IS NOT TRUE
    )
  );

DROP POLICY IF EXISTS contextdrop_personal_memory_delete_only ON public.memory_blocks;
CREATE POLICY contextdrop_personal_memory_delete_only
  ON public.memory_blocks
  AS RESTRICTIVE
  FOR DELETE
  TO public
  USING (
    EXISTS (
      SELECT 1
      FROM public.workspaces AS workspace
      WHERE workspace.id = memory_blocks.workspace_id
        AND workspace.user_id = auth.uid()
        AND workspace.is_demo IS NOT TRUE
    )
  );

DROP POLICY IF EXISTS contextdrop_personal_context_insert_only ON public.generated_contexts;
CREATE POLICY contextdrop_personal_context_insert_only
  ON public.generated_contexts
  AS RESTRICTIVE
  FOR INSERT
  TO public
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.workspaces AS workspace
      WHERE workspace.id = generated_contexts.workspace_id
        AND workspace.user_id = auth.uid()
        AND workspace.is_demo IS NOT TRUE
    )
  );

DROP POLICY IF EXISTS contextdrop_personal_context_update_only ON public.generated_contexts;
CREATE POLICY contextdrop_personal_context_update_only
  ON public.generated_contexts
  AS RESTRICTIVE
  FOR UPDATE
  TO public
  USING (
    EXISTS (
      SELECT 1
      FROM public.workspaces AS workspace
      WHERE workspace.id = generated_contexts.workspace_id
        AND workspace.user_id = auth.uid()
        AND workspace.is_demo IS NOT TRUE
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.workspaces AS workspace
      WHERE workspace.id = generated_contexts.workspace_id
        AND workspace.user_id = auth.uid()
        AND workspace.is_demo IS NOT TRUE
    )
  );

DROP POLICY IF EXISTS contextdrop_personal_context_delete_only ON public.generated_contexts;
CREATE POLICY contextdrop_personal_context_delete_only
  ON public.generated_contexts
  AS RESTRICTIVE
  FOR DELETE
  TO public
  USING (
    EXISTS (
      SELECT 1
      FROM public.workspaces AS workspace
      WHERE workspace.id = generated_contexts.workspace_id
        AND workspace.user_id = auth.uid()
        AND workspace.is_demo IS NOT TRUE
    )
  );

-- Trigger functions run as postgres to inspect parent workspace metadata despite
-- RLS. They use a fixed search_path and contain no caller-controlled identifiers.
CREATE OR REPLACE FUNCTION contextdrop_private.protect_demo_workspace_rows()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, contextdrop_private, auth
AS $protect_workspace$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.is_demo IS TRUE THEN
      RAISE EXCEPTION 'Demo workspaces cannot be deleted.' USING ERRCODE = '42501';
    END IF;
    RETURN OLD;
  END IF;

  IF OLD.is_demo IS TRUE OR NEW.is_demo IS TRUE THEN
    RAISE EXCEPTION 'Demo workspace information is read-only.' USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$protect_workspace$;
ALTER FUNCTION contextdrop_private.protect_demo_workspace_rows() OWNER TO postgres;
REVOKE ALL ON FUNCTION contextdrop_private.protect_demo_workspace_rows()
  FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION contextdrop_private.protect_demo_child_rows()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, contextdrop_private, auth
AS $protect_child$
DECLARE
  v_is_demo boolean;
BEGIN
  IF TG_OP IN ('UPDATE', 'DELETE') THEN
    SELECT workspace.is_demo INTO v_is_demo
    FROM public.workspaces AS workspace
    WHERE workspace.id = OLD.workspace_id;

    IF v_is_demo IS TRUE THEN
      RAISE EXCEPTION 'Data in a demo workspace is read-only.' USING ERRCODE = '42501';
    END IF;
  END IF;

  IF TG_OP IN ('INSERT', 'UPDATE') THEN
    SELECT workspace.is_demo INTO v_is_demo
    FROM public.workspaces AS workspace
    WHERE workspace.id = NEW.workspace_id;

    IF v_is_demo IS TRUE THEN
      RAISE EXCEPTION 'Data in a demo workspace is read-only.' USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
  END IF;

  RETURN OLD;
END;
$protect_child$;
ALTER FUNCTION contextdrop_private.protect_demo_child_rows() OWNER TO postgres;
REVOKE ALL ON FUNCTION contextdrop_private.protect_demo_child_rows()
  FROM PUBLIC, anon, authenticated, service_role;

DROP TRIGGER IF EXISTS contextdrop_protect_demo_workspace_rows ON public.workspaces;
CREATE TRIGGER contextdrop_protect_demo_workspace_rows
  BEFORE UPDATE OR DELETE ON public.workspaces
  FOR EACH ROW
  EXECUTE FUNCTION contextdrop_private.protect_demo_workspace_rows();

DROP TRIGGER IF EXISTS contextdrop_protect_demo_memory_rows ON public.memory_blocks;
CREATE TRIGGER contextdrop_protect_demo_memory_rows
  BEFORE INSERT OR UPDATE OR DELETE ON public.memory_blocks
  FOR EACH ROW
  EXECUTE FUNCTION contextdrop_private.protect_demo_child_rows();

DROP TRIGGER IF EXISTS contextdrop_protect_demo_context_rows ON public.generated_contexts;
CREATE TRIGGER contextdrop_protect_demo_context_rows
  BEFORE INSERT OR UPDATE OR DELETE ON public.generated_contexts
  FOR EACH ROW
  EXECUTE FUNCTION contextdrop_private.protect_demo_child_rows();

-- The RPC is the only application entry point for demo creation. Its existing
-- private authorization table and creation trigger remain the gate for is_demo.
REVOKE ALL ON FUNCTION public.get_or_create_demo_workspace()
  FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.get_or_create_demo_workspace() TO authenticated;

-- Quota trigger functions are not application RPCs; trigger invocation remains
-- attached to the existing triggers. Preserve owner, locking, billing checks,
-- limits, messages, SQLSTATE and the production search_path.
CREATE OR REPLACE FUNCTION public.enforce_contextdrop_workspace_limit()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  v_limit integer := 1;
BEGIN
  IF NEW.is_demo IS TRUE THEN
    RETURN NEW;
  END IF;

  IF NEW.user_id IS NULL THEN
    RETURN NEW;
  END IF;

  PERFORM pg_advisory_xact_lock(hashtext(NEW.user_id::text), 74123);

  IF EXISTS (
    SELECT 1 FROM public.billing_subscriptions
    WHERE user_id = NEW.user_id
      AND status IN ('active', 'trialing')
      AND (current_period_end IS NULL OR current_period_end > now())
  ) THEN
    v_limit := 5;
  END IF;

  IF (
    SELECT count(*)
    FROM public.workspaces
    WHERE user_id = NEW.user_id
      AND is_demo IS NOT TRUE
  ) >= v_limit THEN
    RAISE EXCEPTION 'Your plan allows up to % workspaces. Upgrade to ContextDrop Pro for a higher limit.', v_limit
      USING ERRCODE = 'P0001';
  END IF;

  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.enforce_contextdrop_memory_limit()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  v_user_id uuid;
  v_is_demo boolean;
  v_limit integer := 50;
BEGIN
  SELECT user_id, is_demo
    INTO v_user_id, v_is_demo
  FROM public.workspaces
  WHERE id = NEW.workspace_id;

  IF v_user_id IS NULL OR v_is_demo IS TRUE THEN
    RETURN NEW;
  END IF;

  PERFORM pg_advisory_xact_lock(hashtext(v_user_id::text), 74124);

  IF EXISTS (
    SELECT 1 FROM public.billing_subscriptions
    WHERE user_id = v_user_id
      AND status IN ('active', 'trialing')
      AND (current_period_end IS NULL OR current_period_end > now())
  ) THEN
    v_limit := 500;
  END IF;

  IF (
    SELECT count(*)
    FROM public.memory_blocks AS memory
    JOIN public.workspaces AS workspace
      ON workspace.id = memory.workspace_id
    WHERE workspace.user_id = v_user_id
      AND workspace.is_demo IS NOT TRUE
  ) >= v_limit THEN
    RAISE EXCEPTION 'Your plan allows up to % memory blocks. Upgrade to ContextDrop Pro for a higher limit.', v_limit
      USING ERRCODE = 'P0001';
  END IF;

  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public.enforce_contextdrop_workspace_limit()
  FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.enforce_contextdrop_memory_limit()
  FROM PUBLIC, anon, authenticated, service_role;

-- Anon retains SELECT on generated_contexts for the existing public share page,
-- but has no table write privileges. No API role needs REFERENCES, TRIGGER or
-- TRUNCATE on these application tables.
REVOKE INSERT, UPDATE, DELETE, REFERENCES, TRIGGER, TRUNCATE
  ON TABLE public.workspaces, public.memory_blocks, public.generated_contexts
  FROM anon;
REVOKE REFERENCES, TRIGGER, TRUNCATE
  ON TABLE public.workspaces, public.memory_blocks, public.generated_contexts
  FROM authenticated, service_role;
GRANT SELECT ON TABLE public.generated_contexts TO anon;
