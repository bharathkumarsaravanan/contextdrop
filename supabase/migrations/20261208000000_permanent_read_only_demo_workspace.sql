-- Permanent demo workspace foundation and personal quota enforcement.
-- Preflight: this migration aborts if any user already has multiple demo workspaces.

DO $preflight$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM public.workspaces
    WHERE is_demo IS TRUE
    GROUP BY user_id
    HAVING count(*) > 1
  ) THEN
    RAISE EXCEPTION
      'Cannot create workspaces_one_demo_per_user: duplicate demo workspaces exist. Resolve duplicates and preserve their data before retrying.'
      USING ERRCODE = '23505';
  END IF;
END;
$preflight$;

CREATE UNIQUE INDEX workspaces_one_demo_per_user
  ON public.workspaces (user_id)
  WHERE is_demo IS TRUE;

-- Authenticated users cannot access this schema/table. The trusted RPC writes a
-- one-transaction authorization record consumed by the workspace insert guard.
CREATE SCHEMA contextdrop_private AUTHORIZATION postgres;
REVOKE ALL ON SCHEMA contextdrop_private FROM PUBLIC, anon, authenticated;

CREATE TABLE contextdrop_private.demo_workspace_creation_authorizations (
  user_id uuid NOT NULL,
  transaction_id bigint NOT NULL,
  PRIMARY KEY (user_id, transaction_id)
);
ALTER TABLE contextdrop_private.demo_workspace_creation_authorizations OWNER TO postgres;
REVOKE ALL ON TABLE contextdrop_private.demo_workspace_creation_authorizations
  FROM PUBLIC, anon, authenticated;

CREATE FUNCTION contextdrop_private.guard_demo_workspace_creation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, contextdrop_private
AS $guard$
DECLARE
  v_user_id uuid;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF NEW.is_demo IS DISTINCT FROM OLD.is_demo THEN
      RAISE EXCEPTION 'Demo workspace status cannot be changed directly.'
        USING ERRCODE = '42501';
    END IF;

    RETURN NEW;
  END IF;

  IF NEW.is_demo IS NOT TRUE THEN
    RETURN NEW;
  END IF;

  v_user_id := auth.uid();

  IF v_user_id IS NULL
     OR NEW.user_id IS DISTINCT FROM v_user_id
     OR NOT EXISTS (
       SELECT 1
       FROM contextdrop_private.demo_workspace_creation_authorizations AS authorization
       WHERE authorization.user_id = v_user_id
         AND authorization.transaction_id = pg_catalog.txid_current()
     )
  THEN
    RAISE EXCEPTION 'Demo workspaces can only be created through the trusted demo function.'
      USING ERRCODE = '42501';
  END IF;

  DELETE FROM contextdrop_private.demo_workspace_creation_authorizations AS authorization
  WHERE authorization.user_id = v_user_id
    AND authorization.transaction_id = pg_catalog.txid_current();

  RETURN NEW;
END;
$guard$;
ALTER FUNCTION contextdrop_private.guard_demo_workspace_creation() OWNER TO postgres;
REVOKE ALL ON FUNCTION contextdrop_private.guard_demo_workspace_creation()
  FROM PUBLIC, anon, authenticated;

CREATE TRIGGER guard_demo_workspace_creation
BEFORE INSERT OR UPDATE OF is_demo ON public.workspaces
FOR EACH ROW
EXECUTE FUNCTION contextdrop_private.guard_demo_workspace_creation();

CREATE FUNCTION public.get_or_create_demo_workspace()
RETURNS public.workspaces
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $demo$
DECLARE
  v_user_id uuid;
  v_workspace public.workspaces%ROWTYPE;
BEGIN
  v_user_id := auth.uid();

  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.'
      USING ERRCODE = '28000';
  END IF;

  -- Serialize this user's get-or-create calls. The unique index is the final
  -- integrity guarantee if any concurrent writer does not take this lock.
  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtext(v_user_id::text),
    74125
  );

  SELECT workspace.*
    INTO v_workspace
  FROM public.workspaces AS workspace
  WHERE workspace.user_id = v_user_id
    AND workspace.is_demo IS TRUE
  LIMIT 1;

  IF FOUND THEN
    RETURN v_workspace;
  END IF;

  INSERT INTO contextdrop_private.demo_workspace_creation_authorizations (
    user_id,
    transaction_id
  )
  VALUES (
    v_user_id,
    pg_catalog.txid_current()
  )
  ON CONFLICT (user_id, transaction_id) DO NOTHING;

  INSERT INTO public.workspaces (
    user_id,
    name,
    description,
    is_demo
  )
  VALUES (
    v_user_id,
    'My SaaS Startup',
    'Demo workspace.',
    TRUE
  )
  RETURNING * INTO v_workspace;

  INSERT INTO public.memory_blocks (
    workspace_id,
    title,
    content,
    category,
    memory_type,
    created_at,
    updated_at
  )
  VALUES
    (
      v_workspace.id,
      'Product Vision',
      E'ContextDrop helps developers\nturn scattered notes into\nAI-ready context instantly.',
      'Development',
      'Decision',
      now(),
      now()
    ),
    (
      v_workspace.id,
      'Target Users',
      E'Developers\nFounders\nProduct Managers',
      'Development',
      'Decision',
      now(),
      now()
    ),
    (
      v_workspace.id,
      'Tech Stack',
      E'Next.js\nTypeScript\nSupabase\nTailwind',
      'Development',
      'Decision',
      now(),
      now()
    ),
    (
      v_workspace.id,
      'Roadmap',
      E'Authentication\nWorkspaces\nContext Generation\nSharing',
      'Development',
      'Decision',
      now(),
      now()
    );

  RETURN v_workspace;
END;
$demo$;
ALTER FUNCTION public.get_or_create_demo_workspace() OWNER TO postgres;
REVOKE ALL ON FUNCTION public.get_or_create_demo_workspace()
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_or_create_demo_workspace() TO authenticated;

CREATE OR REPLACE FUNCTION public.enforce_contextdrop_workspace_limit()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  v_limit integer := 1;
BEGIN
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
  v_limit integer := 50;
BEGIN
  SELECT user_id INTO v_user_id
  FROM public.workspaces
  WHERE id = NEW.workspace_id;

  IF v_user_id IS NULL THEN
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
