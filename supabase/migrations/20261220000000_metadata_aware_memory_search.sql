-- Search all durable memory fields without relying on search_vector's
-- deployment-specific generated-column or trigger definition.
-- The expression index matches the weighted vector used by the RPC.
CREATE INDEX IF NOT EXISTS memory_blocks_metadata_search_idx
  ON public.memory_blocks
  USING gin (
    setweight(to_tsvector('english'::regconfig, coalesce(title, '')), 'A') ||
    setweight(to_tsvector('english'::regconfig, coalesce(content, '')), 'B') ||
    setweight(to_tsvector('english'::regconfig, coalesce(category, '')), 'C') ||
    setweight(to_tsvector('english'::regconfig, coalesce(memory_type, '')), 'C')
  );

CREATE OR REPLACE FUNCTION public.search_memory_ranked(
  p_workspace_id uuid,
  p_query text
)
RETURNS SETOF public.memory_blocks
LANGUAGE sql
STABLE
SET search_path TO ''
AS $function$
  WITH input AS (
    SELECT
      pg_catalog.btrim(p_query) AS query_text,
      pg_catalog.websearch_to_tsquery(
        'english'::pg_catalog.regconfig,
        pg_catalog.left(pg_catalog.btrim(p_query), 500)
      ) AS query
  ), searchable AS (
    SELECT
      mb AS memory_row,
      mb.title AS title_for_rank,
      setweight(to_tsvector('english'::regconfig, coalesce(mb.title, '')), 'A') ||
      setweight(to_tsvector('english'::regconfig, coalesce(mb.content, '')), 'B') ||
      setweight(to_tsvector('english'::regconfig, coalesce(mb.category, '')), 'C') ||
      setweight(to_tsvector('english'::regconfig, coalesce(mb.memory_type, '')), 'C')
        AS weighted_vector,
      input.query,
      input.query_text
    FROM public.memory_blocks AS mb
    CROSS JOIN input
    WHERE mb.workspace_id = p_workspace_id
      AND pg_catalog.length(input.query_text) BETWEEN 1 AND 500
      AND input.query <> ''::pg_catalog.tsquery
  )
  SELECT (searchable.memory_row).*
  FROM searchable
  WHERE searchable.weighted_vector @@ searchable.query
  ORDER BY
    CASE
      WHEN pg_catalog.strpos(
        pg_catalog.lower(searchable.title_for_rank),
        pg_catalog.lower(searchable.query_text)
      ) > 0 THEN 1
      ELSE 0
    END DESC,
    pg_catalog.ts_rank_cd(
      '{0.05,0.15,0.4,1.0}'::real[],
      searchable.weighted_vector,
      searchable.query,
      32
    ) DESC,
    searchable.updated_at DESC,
    searchable.id ASC
  LIMIT 20;
$function$;

-- CREATE OR REPLACE preserves the existing function privileges. The function
-- remains invoker-security and the workspace predicate is retained.
