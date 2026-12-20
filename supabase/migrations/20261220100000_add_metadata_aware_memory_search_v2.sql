-- Additive V2 search RPC. This migration does not replace or alter V1.
--
-- Indexes are intentionally ordinary CREATE INDEX statements so this file
-- remains transaction-compatible. On a large table, build these indexes
-- concurrently as a separately reviewed, non-transactional operation first.
--
-- The candidate caps below bound rows carried into final ranking, not all
-- database work: GIN posting-list scans and top-N rank sorts can still inspect
-- many matches. The caps trade recall in very large result sets for a bounded
-- candidate set. Validate with EXPLAIN (ANALYZE, BUFFERS) before rollout.

CREATE INDEX memory_blocks_v2_weighted_search_idx
  ON public.memory_blocks
  USING gin (
    setweight(to_tsvector('simple'::regconfig, coalesce(title, '')), 'A') ||
    setweight(to_tsvector('simple'::regconfig, coalesce(content, '')), 'B') ||
    setweight(to_tsvector('simple'::regconfig, coalesce(category, '')), 'C') ||
    setweight(to_tsvector('simple'::regconfig, coalesce(memory_type, '')), 'C')
  );

CREATE INDEX memory_blocks_v2_title_search_idx
  ON public.memory_blocks
  USING gin (to_tsvector('simple'::regconfig, coalesce(title, '')));

CREATE INDEX memory_blocks_v2_content_search_idx
  ON public.memory_blocks
  USING gin (to_tsvector('simple'::regconfig, coalesce(content, '')));

CREATE INDEX memory_blocks_v2_category_search_idx
  ON public.memory_blocks
  USING gin (to_tsvector('simple'::regconfig, coalesce(category, '')));

CREATE INDEX memory_blocks_v2_type_search_idx
  ON public.memory_blocks
  USING gin (to_tsvector('simple'::regconfig, coalesce(memory_type, '')));

CREATE FUNCTION public.search_memory_ranked_v2(
  p_workspace_id uuid,
  p_query text
)
RETURNS SETOF public.memory_blocks
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path TO ''
AS $function$
DECLARE
  v_query text;
BEGIN
  IF p_query IS NULL THEN
    RETURN;
  END IF;

  -- Validate the original input before trimming or parsing it.
  IF pg_catalog.char_length(p_query) > 500 THEN
    RAISE EXCEPTION 'Search query exceeds 500 characters'
      USING ERRCODE = '22023';
  END IF;

  v_query := pg_catalog.btrim(p_query);

  IF v_query = '' THEN
    RETURN;
  END IF;

  RETURN QUERY
  WITH input AS MATERIALIZED (
    SELECT
      v_query AS query_text,
      pg_catalog.websearch_to_tsquery(
        'simple'::pg_catalog.regconfig,
        v_query
      ) AS primary_query,
      (
        v_query !~ '"' AND
        v_query !~* '(^|[[:space:]])OR([[:space:]]|$)' AND
        v_query !~ '(^|[[:space:]])-'
      ) AS fallback_eligible
  ),
  -- Conservative phrase extraction supplements, but never rewrites, the
  -- primary websearch query. The regex excludes an immediately negated phrase
  -- ( -"phrase" ); positive phrases beside OR remain eligible. If a query has
  -- escaped/backslash quotes, unbalanced quotes, empty/doubled quotes, or a
  -- spaced negative-phrase form, phrase classification is disabled entirely.
  -- websearch_to_tsquery still handles the original query in all those cases.
  positive_phrase_queries AS MATERIALIZED (
    SELECT
      pg_catalog.phraseto_tsquery(
        'simple'::pg_catalog.regconfig,
        raw_phrase.phrase_text
      ) AS phrase_query
    FROM (
      SELECT
        phrase_match.captures[2] AS phrase_text,
        phrase_match.ordinality,
        pg_catalog.row_number() OVER (
          PARTITION BY phrase_match.captures[2]
          ORDER BY phrase_match.ordinality
        ) AS duplicate_number
      FROM input
      CROSS JOIN LATERAL pg_catalog.regexp_matches(
        input.query_text,
        '(^|[^[:alnum:]_-])"([^"]+)"',
        'g'
      ) WITH ORDINALITY AS phrase_match(captures, ordinality)
      WHERE phrase_match.captures[2] <> ''
        AND pg_catalog.strpos(
          input.query_text,
          pg_catalog.chr(92)
        ) = 0
        AND (
          pg_catalog.char_length(input.query_text) -
          pg_catalog.char_length(
            pg_catalog.replace(input.query_text, '"', '')
          )
        ) % 2 = 0
        AND input.query_text !~ '""'
        AND input.query_text !~ '"[^"]+"[^[:space:]]'
        AND input.query_text !~ '-[[:space:]]+"'
    ) AS raw_phrase
    WHERE raw_phrase.duplicate_number = 1
      AND pg_catalog.phraseto_tsquery(
        'simple'::pg_catalog.regconfig,
        raw_phrase.phrase_text
      ) <> ''::pg_catalog.tsquery
    ORDER BY raw_phrase.ordinality
  ),
  split_tokens AS (
    SELECT
      split.token,
      split.ordinality
    FROM input
    CROSS JOIN LATERAL
      pg_catalog.regexp_split_to_table(
        input.query_text,
        '[[:space:]]+'
      ) WITH ORDINALITY AS split(token, ordinality)
  ),
  normalized_tokens AS (
    SELECT
      pg_catalog.regexp_replace(
        pg_catalog.regexp_replace(
          split_tokens.token,
          '[,?!;:]+$',
          '',
          'g'
        ),
        '^"|"$',
        '',
        'g'
      ) AS token_text,
      split_tokens.ordinality,
      pg_catalog.plainto_tsquery(
        'simple'::pg_catalog.regconfig,
        pg_catalog.regexp_replace(split_tokens.token, '[,?!;:]+$', '', 'g')
      ) AS token_query,
      pg_catalog.plainto_tsquery(
        'english'::pg_catalog.regconfig,
        pg_catalog.regexp_replace(split_tokens.token, '[,?!;:]+$', '', 'g')
      ) AS english_query,
      (
        pg_catalog.regexp_replace(
          split_tokens.token,
          '[,?!;:]+$',
          '',
          'g'
        ) ~ '[[:alnum:]]'
        AND
        pg_catalog.regexp_replace(
          split_tokens.token,
          '[,?!;:]+$',
          '',
          'g'
        ) ~ '[.+/#]'
        AND
        pg_catalog.regexp_replace(
          pg_catalog.regexp_replace(
            split_tokens.token,
            '[,?!;:]+$',
            '',
            'g'
          ),
          '^"|"$',
          '',
          'g'
        ) ~ '^[[:alnum:]][[:alnum:]_.+/#-]*$'
      ) AS is_punctuated_identifier
    FROM split_tokens
  ),
  -- Punctuation-bearing identifiers use case-insensitive regex matching
  -- with boundaries. Letters, digits, underscore, and . + / # - are treated
  -- as identifier characters: C++ matches C++ but not XC++Y or C++++, and
  -- Node.js/React.js do not match longer adjacent identifiers. C++ does not
  -- match C++11; users must query C++11 to match that versioned identifier.
  -- A single quoted identifier is eligible; compound quoted phrases and
  -- OR/negative queries retain websearch semantics. Boundary predicates have
  -- no matching GIN expression, so LIMIT bounds candidates, not rows scanned.
  identifier_tokens AS MATERIALIZED (
    SELECT DISTINCT normalized_tokens.token_text AS identifier_text
    FROM normalized_tokens
    CROSS JOIN input
    WHERE normalized_tokens.is_punctuated_identifier
      AND (
        input.fallback_eligible
        OR input.query_text ~ '^"[^"[:space:]]+"$'
      )
    LIMIT 12
  ),
  -- English is used only to discard ordinary stopwords from fallback; it
  -- does not rewrite the simple token query. Compact uppercase and
  -- punctuation-bearing forms are retained even when English normalization
  -- removes them. Since PostgreSQL parser treatment of '+', '.', and similar
  -- punctuation can collapse distinct spellings, exact identifier fallback
  -- uses literal matching rather than relying on parser output.
  token_queries AS MATERIALIZED (
    SELECT
      normalized.token_query,
      normalized.ordinality,
      normalized.token_text,
      normalized.is_punctuated_identifier
    FROM (
      SELECT
        normalized_tokens.token_text,
        normalized_tokens.token_query,
        normalized_tokens.ordinality,
        normalized_tokens.is_punctuated_identifier,
        pg_catalog.row_number() OVER (
          PARTITION BY
            normalized_tokens.token_query,
            normalized_tokens.token_text,
            normalized_tokens.is_punctuated_identifier
          ORDER BY normalized_tokens.ordinality
        ) AS duplicate_number
      FROM normalized_tokens
      WHERE normalized_tokens.is_punctuated_identifier
        OR (
          normalized_tokens.token_query <> ''::pg_catalog.tsquery
          AND (
          normalized_tokens.english_query <> ''::pg_catalog.tsquery
          -- Retain common compact/punctuation-bearing identifier shapes. The
          -- simple query itself is still used for matching, never English.
            OR normalized_tokens.token_text ~ '^[[:upper:]][[:lower:]]?$'
            OR normalized_tokens.token_text ~ '^[[:upper:]]{1,6}$'
          )
        )
    ) AS normalized
    WHERE normalized.duplicate_number = 1
    ORDER BY normalized.ordinality
    LIMIT 12
  ),

  -- Each primary field has its own candidate limit and workspace predicate.
  -- The limits cap IDs carried forward, not the number of GIN postings or
  -- rows that top-N ranking may inspect. Larger limits improve recall at a
  -- potentially higher sorting and memory cost.
  primary_title_phrase AS MATERIALIZED (
    SELECT phrase_candidates.id
    FROM (
      SELECT
        mb.id,
        mb.updated_at,
        pg_catalog.max(ts_rank_cd(
          to_tsvector('simple'::regconfig, coalesce(mb.title, '')),
          positive_phrase_queries.phrase_query
        )) AS phrase_rank
      FROM public.memory_blocks AS mb
      CROSS JOIN input
      CROSS JOIN positive_phrase_queries
      WHERE mb.workspace_id = p_workspace_id
        AND input.primary_query <> ''::pg_catalog.tsquery
        AND pg_catalog.querytree(input.primary_query) NOT IN ('', 'T')
        AND (
          setweight(to_tsvector('simple'::regconfig, coalesce(mb.title, '')), 'A') ||
          setweight(to_tsvector('simple'::regconfig, coalesce(mb.content, '')), 'B') ||
          setweight(to_tsvector('simple'::regconfig, coalesce(mb.category, '')), 'C') ||
          setweight(to_tsvector('simple'::regconfig, coalesce(mb.memory_type, '')), 'C')
        ) @@ input.primary_query
        AND to_tsvector(
          'simple'::regconfig, coalesce(mb.title, '')
        ) @@ positive_phrase_queries.phrase_query
        AND NOT EXISTS (
          SELECT 1 FROM identifier_tokens AS identifier
          WHERE NOT (pg_catalog.lower(coalesce(mb.title, '')) ~* (
                '(^|[^[:alnum:]_.+/#-])' ||
                pg_catalog.replace(pg_catalog.replace(pg_catalog.lower(identifier.identifier_text), '.', pg_catalog.chr(92) || '.'), '+' , pg_catalog.chr(92) || '+') ||
                '([^[:alnum:]_.+/#-]|$)'
              ))
        )
      GROUP BY mb.id, mb.updated_at
      ORDER BY phrase_rank DESC, mb.updated_at DESC, mb.id ASC
      LIMIT 50
    ) AS phrase_candidates
  ),
  primary_title AS MATERIALIZED (
    SELECT mb.id
    FROM public.memory_blocks AS mb
    CROSS JOIN input
    WHERE mb.workspace_id = p_workspace_id
      AND input.primary_query <> ''::pg_catalog.tsquery
      AND pg_catalog.querytree(input.primary_query) NOT IN ('', 'T')
      AND to_tsvector(
        'simple'::regconfig, coalesce(mb.title, '')
      ) @@ input.primary_query
      AND NOT EXISTS (
          SELECT 1 FROM identifier_tokens AS identifier
          WHERE NOT (pg_catalog.lower(coalesce(mb.title, '')) ~* (
                '(^|[^[:alnum:]_.+/#-])' ||
                pg_catalog.replace(pg_catalog.replace(pg_catalog.lower(identifier.identifier_text), '.', pg_catalog.chr(92) || '.'), '+' , pg_catalog.chr(92) || '+') ||
                '([^[:alnum:]_.+/#-]|$)'
              ))
        )
    ORDER BY
      ts_rank_cd(
        to_tsvector('simple'::regconfig, coalesce(mb.title, '')),
        input.primary_query
      ) DESC,
      mb.updated_at DESC,
      mb.id ASC
    LIMIT 50
  ),
  primary_content AS MATERIALIZED (
    SELECT mb.id
    FROM public.memory_blocks AS mb
    CROSS JOIN input
    WHERE mb.workspace_id = p_workspace_id
      AND input.primary_query <> ''::pg_catalog.tsquery
      AND pg_catalog.querytree(input.primary_query) NOT IN ('', 'T')
      AND to_tsvector(
        'simple'::regconfig, coalesce(mb.content, '')
      ) @@ input.primary_query
      AND NOT EXISTS (
          SELECT 1 FROM identifier_tokens AS identifier
          WHERE NOT (pg_catalog.lower(coalesce(mb.content, '')) ~* (
                '(^|[^[:alnum:]_.+/#-])' ||
                pg_catalog.replace(pg_catalog.replace(pg_catalog.lower(identifier.identifier_text), '.', pg_catalog.chr(92) || '.'), '+' , pg_catalog.chr(92) || '+') ||
                '([^[:alnum:]_.+/#-]|$)'
              ))
        )
    ORDER BY
      ts_rank_cd(
        to_tsvector('simple'::regconfig, coalesce(mb.content, '')),
        input.primary_query
      ) DESC,
      mb.updated_at DESC,
      mb.id ASC
    LIMIT 50
  ),
  primary_category AS MATERIALIZED (
    SELECT mb.id
    FROM public.memory_blocks AS mb
    CROSS JOIN input
    WHERE mb.workspace_id = p_workspace_id
      AND input.primary_query <> ''::pg_catalog.tsquery
      AND pg_catalog.querytree(input.primary_query) NOT IN ('', 'T')
      AND to_tsvector(
        'simple'::regconfig, coalesce(mb.category, '')
      ) @@ input.primary_query
      AND NOT EXISTS (
          SELECT 1 FROM identifier_tokens AS identifier
          WHERE NOT (pg_catalog.lower(coalesce(mb.category, '')) ~* (
                '(^|[^[:alnum:]_.+/#-])' ||
                pg_catalog.replace(pg_catalog.replace(pg_catalog.lower(identifier.identifier_text), '.', pg_catalog.chr(92) || '.'), '+' , pg_catalog.chr(92) || '+') ||
                '([^[:alnum:]_.+/#-]|$)'
              ))
        )
    ORDER BY
      ts_rank_cd(
        to_tsvector('simple'::regconfig, coalesce(mb.category, '')),
        input.primary_query
      ) DESC,
      mb.updated_at DESC,
      mb.id ASC
    LIMIT 50
  ),
  primary_memory_type AS MATERIALIZED (
    SELECT mb.id
    FROM public.memory_blocks AS mb
    CROSS JOIN input
    WHERE mb.workspace_id = p_workspace_id
      AND input.primary_query <> ''::pg_catalog.tsquery
      AND pg_catalog.querytree(input.primary_query) NOT IN ('', 'T')
      AND to_tsvector(
        'simple'::regconfig, coalesce(mb.memory_type, '')
      ) @@ input.primary_query
      AND NOT EXISTS (
          SELECT 1 FROM identifier_tokens AS identifier
          WHERE NOT (pg_catalog.lower(coalesce(mb.memory_type, '')) ~* (
                '(^|[^[:alnum:]_.+/#-])' ||
                pg_catalog.replace(pg_catalog.replace(pg_catalog.lower(identifier.identifier_text), '.', pg_catalog.chr(92) || '.'), '+' , pg_catalog.chr(92) || '+') ||
                '([^[:alnum:]_.+/#-]|$)'
              ))
        )
    ORDER BY
      ts_rank_cd(
        to_tsvector('simple'::regconfig, coalesce(mb.memory_type, '')),
        input.primary_query
      ) DESC,
      mb.updated_at DESC,
      mb.id ASC
    LIMIT 50
  ),
  primary_combined AS MATERIALIZED (
    SELECT mb.id
    FROM public.memory_blocks AS mb
    CROSS JOIN input
    WHERE mb.workspace_id = p_workspace_id
      AND input.primary_query <> ''::pg_catalog.tsquery
      AND pg_catalog.querytree(input.primary_query) NOT IN ('', 'T')
      AND (
        setweight(to_tsvector('simple'::regconfig, coalesce(mb.title, '')), 'A') ||
        setweight(to_tsvector('simple'::regconfig, coalesce(mb.content, '')), 'B') ||
        setweight(to_tsvector('simple'::regconfig, coalesce(mb.category, '')), 'C') ||
        setweight(to_tsvector('simple'::regconfig, coalesce(mb.memory_type, '')), 'C')
      ) @@ input.primary_query
      AND NOT EXISTS (
          SELECT 1 FROM identifier_tokens AS identifier
          WHERE NOT (
              (pg_catalog.lower(coalesce(mb.title, '')) ~* (
                '(^|[^[:alnum:]_.+/#-])' ||
                pg_catalog.replace(pg_catalog.replace(pg_catalog.lower(identifier.identifier_text), '.', pg_catalog.chr(92) || '.'), '+' , pg_catalog.chr(92) || '+') ||
                '([^[:alnum:]_.+/#-]|$)'
              ))
              OR (pg_catalog.lower(coalesce(mb.content, '')) ~* (
                '(^|[^[:alnum:]_.+/#-])' ||
                pg_catalog.replace(pg_catalog.replace(pg_catalog.lower(identifier.identifier_text), '.', pg_catalog.chr(92) || '.'), '+' , pg_catalog.chr(92) || '+') ||
                '([^[:alnum:]_.+/#-]|$)'
              ))
              OR (pg_catalog.lower(coalesce(mb.category, '')) ~* (
                '(^|[^[:alnum:]_.+/#-])' ||
                pg_catalog.replace(pg_catalog.replace(pg_catalog.lower(identifier.identifier_text), '.', pg_catalog.chr(92) || '.'), '+' , pg_catalog.chr(92) || '+') ||
                '([^[:alnum:]_.+/#-]|$)'
              ))
              OR (pg_catalog.lower(coalesce(mb.memory_type, '')) ~* (
                '(^|[^[:alnum:]_.+/#-])' ||
                pg_catalog.replace(pg_catalog.replace(pg_catalog.lower(identifier.identifier_text), '.', pg_catalog.chr(92) || '.'), '+' , pg_catalog.chr(92) || '+') ||
                '([^[:alnum:]_.+/#-]|$)'
              ))
            )
        )
    ORDER BY
      ts_rank_cd(
        '{0.05,0.15,0.4,1.0}'::real[],
        (
          setweight(to_tsvector('simple'::regconfig, coalesce(mb.title, '')), 'A') ||
          setweight(to_tsvector('simple'::regconfig, coalesce(mb.content, '')), 'B') ||
          setweight(to_tsvector('simple'::regconfig, coalesce(mb.category, '')), 'C') ||
          setweight(to_tsvector('simple'::regconfig, coalesce(mb.memory_type, '')), 'C')
        ),
        input.primary_query,
        32
      ) DESC,
      mb.updated_at DESC,
      mb.id ASC
    LIMIT 50
  ),
  primary_ids AS MATERIALIZED (
    SELECT id FROM primary_title_phrase
    UNION
    SELECT id FROM primary_title
    UNION
    SELECT id FROM primary_content
    UNION
    SELECT id FROM primary_category
    UNION
    SELECT id FROM primary_memory_type
    UNION
    SELECT id FROM primary_combined
  ),
  fallback_gate AS MATERIALIZED (
    -- At most 300 primary IDs are counted. No unbounded match count occurs.
    -- Each fallback token then has four independent field branches capped at
    -- 10 rows each (at most 12 * 4 * 10 = 480 fallback IDs before dedup).
    -- These are output bounds, not bounds on GIN scans or rank-sort work.
    SELECT
      (SELECT pg_catalog.count(*) FROM primary_ids) < 5
        AND (
          input.fallback_eligible
          OR EXISTS (SELECT 1 FROM identifier_tokens)
        )
        AND (
          (SELECT pg_catalog.count(*) FROM token_queries) > 1
          OR EXISTS (
            SELECT 1
            FROM token_queries
            WHERE token_queries.is_punctuated_identifier
          )
        )
        AS run_fallback
    FROM input
  ),
  fallback_seeds AS MATERIALIZED (
    -- Empty seeds prevent all lateral fallback branches from running.
    SELECT
      token_queries.token_query,
      token_queries.token_text,
      token_queries.is_punctuated_identifier,
      token_queries.ordinality
    FROM fallback_gate
    CROSS JOIN token_queries
    WHERE fallback_gate.run_fallback
  ),
  fallback_ids AS MATERIALIZED (
    SELECT DISTINCT per_field.id
    FROM fallback_seeds
    CROSS JOIN LATERAL (
      (
        SELECT mb.id
        FROM public.memory_blocks AS mb
        WHERE mb.workspace_id = p_workspace_id
          AND (
            (
              NOT fallback_seeds.is_punctuated_identifier
              AND to_tsvector(
                'simple'::regconfig, coalesce(mb.title, '')
              ) @@ fallback_seeds.token_query
            )
            OR (
              fallback_seeds.is_punctuated_identifier
              AND pg_catalog.lower(coalesce(mb.title, '')) ~* (
                '(^|[^[:alnum:]_.+/#-])' ||
                pg_catalog.replace(pg_catalog.replace(pg_catalog.lower(fallback_seeds.token_text), '.', pg_catalog.chr(92) || '.'), '+' , pg_catalog.chr(92) || '+') ||
                '([^[:alnum:]_.+/#-]|$)'
              )
            )
          )
        ORDER BY
          ts_rank_cd(
            to_tsvector('simple'::regconfig, coalesce(mb.title, '')),
            fallback_seeds.token_query
          ) DESC,
          mb.updated_at DESC,
          mb.id ASC
        LIMIT 10
      )
      UNION ALL
      (
        SELECT mb.id
        FROM public.memory_blocks AS mb
        WHERE mb.workspace_id = p_workspace_id
          AND (
            (
              NOT fallback_seeds.is_punctuated_identifier
              AND to_tsvector(
                'simple'::regconfig, coalesce(mb.content, '')
              ) @@ fallback_seeds.token_query
            )
            OR (
              fallback_seeds.is_punctuated_identifier
              AND pg_catalog.lower(coalesce(mb.content, '')) ~* (
                '(^|[^[:alnum:]_.+/#-])' ||
                pg_catalog.replace(pg_catalog.replace(pg_catalog.lower(fallback_seeds.token_text), '.', pg_catalog.chr(92) || '.'), '+' , pg_catalog.chr(92) || '+') ||
                '([^[:alnum:]_.+/#-]|$)'
              )
            )
          )
        ORDER BY
          ts_rank_cd(
            to_tsvector('simple'::regconfig, coalesce(mb.content, '')),
            fallback_seeds.token_query
          ) DESC,
          mb.updated_at DESC,
          mb.id ASC
        LIMIT 10
      )
      UNION ALL
      (
        SELECT mb.id
        FROM public.memory_blocks AS mb
        WHERE mb.workspace_id = p_workspace_id
          AND (
            (
              NOT fallback_seeds.is_punctuated_identifier
              AND to_tsvector(
                'simple'::regconfig, coalesce(mb.category, '')
              ) @@ fallback_seeds.token_query
            )
            OR (
              fallback_seeds.is_punctuated_identifier
              AND pg_catalog.lower(coalesce(mb.category, '')) ~* (
                '(^|[^[:alnum:]_.+/#-])' ||
                pg_catalog.replace(pg_catalog.replace(pg_catalog.lower(fallback_seeds.token_text), '.', pg_catalog.chr(92) || '.'), '+' , pg_catalog.chr(92) || '+') ||
                '([^[:alnum:]_.+/#-]|$)'
              )
            )
          )
        ORDER BY
          ts_rank_cd(
            to_tsvector('simple'::regconfig, coalesce(mb.category, '')),
            fallback_seeds.token_query
          ) DESC,
          mb.updated_at DESC,
          mb.id ASC
        LIMIT 10
      )
      UNION ALL
      (
        SELECT mb.id
        FROM public.memory_blocks AS mb
        WHERE mb.workspace_id = p_workspace_id
          AND (
            (
              NOT fallback_seeds.is_punctuated_identifier
              AND to_tsvector(
                'simple'::regconfig, coalesce(mb.memory_type, '')
              ) @@ fallback_seeds.token_query
            )
            OR (
              fallback_seeds.is_punctuated_identifier
              AND pg_catalog.lower(coalesce(mb.memory_type, '')) ~* (
                '(^|[^[:alnum:]_.+/#-])' ||
                pg_catalog.replace(pg_catalog.replace(pg_catalog.lower(fallback_seeds.token_text), '.', pg_catalog.chr(92) || '.'), '+' , pg_catalog.chr(92) || '+') ||
                '([^[:alnum:]_.+/#-]|$)'
              )
            )
          )
        ORDER BY
          ts_rank_cd(
            to_tsvector('simple'::regconfig, coalesce(mb.memory_type, '')),
            fallback_seeds.token_query
          ) DESC,
          mb.updated_at DESC,
          mb.id ASC
        LIMIT 10
      )
    ) AS per_field
  ),
  candidate_ids AS MATERIALIZED (
    SELECT id FROM primary_ids
    UNION
    SELECT id FROM fallback_ids
  ),
  candidates AS MATERIALIZED (
    SELECT
      mb AS memory_row,
      mb.id,
      mb.updated_at,
      input.query_text,
      input.primary_query,
      to_tsvector(
        'simple'::pg_catalog.regconfig, coalesce(mb.title, '')
      ) AS title_vector,
      to_tsvector(
        'simple'::pg_catalog.regconfig, coalesce(mb.content, '')
      ) AS content_vector,
      to_tsvector(
        'simple'::pg_catalog.regconfig, coalesce(mb.category, '')
      ) AS category_vector,
      to_tsvector(
        'simple'::pg_catalog.regconfig, coalesce(mb.memory_type, '')
      ) AS type_vector,
      (
        setweight(to_tsvector('simple'::regconfig, coalesce(mb.title, '')), 'A') ||
        setweight(to_tsvector('simple'::regconfig, coalesce(mb.content, '')), 'B') ||
        setweight(to_tsvector('simple'::regconfig, coalesce(mb.category, '')), 'C') ||
        setweight(to_tsvector('simple'::regconfig, coalesce(mb.memory_type, '')), 'C')
      ) AS weighted_vector,
      (
        to_tsvector('simple'::pg_catalog.regconfig, coalesce(mb.category, '')) ||
        to_tsvector('simple'::pg_catalog.regconfig, coalesce(mb.memory_type, ''))
      ) AS metadata_vector,
      NOT EXISTS (
        SELECT 1 FROM identifier_tokens AS identifier
        WHERE NOT (pg_catalog.lower(coalesce(mb.title, '')) ~* (
                '(^|[^[:alnum:]_.+/#-])' ||
                pg_catalog.replace(pg_catalog.replace(pg_catalog.lower(identifier.identifier_text), '.', pg_catalog.chr(92) || '.'), '+' , pg_catalog.chr(92) || '+') ||
                '([^[:alnum:]_.+/#-]|$)'
              ))
      ) AS identifier_matches_title,
      NOT EXISTS (
        SELECT 1 FROM identifier_tokens AS identifier
        WHERE NOT (pg_catalog.lower(coalesce(mb.content, '')) ~* (
                '(^|[^[:alnum:]_.+/#-])' ||
                pg_catalog.replace(pg_catalog.replace(pg_catalog.lower(identifier.identifier_text), '.', pg_catalog.chr(92) || '.'), '+' , pg_catalog.chr(92) || '+') ||
                '([^[:alnum:]_.+/#-]|$)'
              ))
      ) AS identifier_matches_content,
      NOT EXISTS (
        SELECT 1 FROM identifier_tokens AS identifier
        WHERE NOT (pg_catalog.lower(coalesce(mb.category, '')) ~* (
                '(^|[^[:alnum:]_.+/#-])' ||
                pg_catalog.replace(pg_catalog.replace(pg_catalog.lower(identifier.identifier_text), '.', pg_catalog.chr(92) || '.'), '+' , pg_catalog.chr(92) || '+') ||
                '([^[:alnum:]_.+/#-]|$)'
              ))
      ) AS identifier_matches_category,
      NOT EXISTS (
        SELECT 1 FROM identifier_tokens AS identifier
        WHERE NOT (pg_catalog.lower(coalesce(mb.memory_type, '')) ~* (
                '(^|[^[:alnum:]_.+/#-])' ||
                pg_catalog.replace(pg_catalog.replace(pg_catalog.lower(identifier.identifier_text), '.', pg_catalog.chr(92) || '.'), '+' , pg_catalog.chr(92) || '+') ||
                '([^[:alnum:]_.+/#-]|$)'
              ))
      ) AS identifier_matches_memory_type,
      NOT EXISTS (
        SELECT 1 FROM identifier_tokens AS identifier
        WHERE NOT ((pg_catalog.lower(coalesce(mb.category, '')) ~* (
                '(^|[^[:alnum:]_.+/#-])' ||
                pg_catalog.replace(pg_catalog.replace(pg_catalog.lower(identifier.identifier_text), '.', pg_catalog.chr(92) || '.'), '+' , pg_catalog.chr(92) || '+') ||
                '([^[:alnum:]_.+/#-]|$)'
              ))
          OR (pg_catalog.lower(coalesce(mb.memory_type, '')) ~* (
                '(^|[^[:alnum:]_.+/#-])' ||
                pg_catalog.replace(pg_catalog.replace(pg_catalog.lower(identifier.identifier_text), '.', pg_catalog.chr(92) || '.'), '+' , pg_catalog.chr(92) || '+') ||
                '([^[:alnum:]_.+/#-]|$)'
              )))
      ) AS identifier_matches_metadata,
      NOT EXISTS (
        SELECT 1 FROM identifier_tokens AS identifier
        WHERE NOT ((pg_catalog.lower(coalesce(mb.title, '')) ~* (
                '(^|[^[:alnum:]_.+/#-])' ||
                pg_catalog.replace(pg_catalog.replace(pg_catalog.lower(identifier.identifier_text), '.', pg_catalog.chr(92) || '.'), '+' , pg_catalog.chr(92) || '+') ||
                '([^[:alnum:]_.+/#-]|$)'
              ))
          OR (pg_catalog.lower(coalesce(mb.content, '')) ~* (
                '(^|[^[:alnum:]_.+/#-])' ||
                pg_catalog.replace(pg_catalog.replace(pg_catalog.lower(identifier.identifier_text), '.', pg_catalog.chr(92) || '.'), '+' , pg_catalog.chr(92) || '+') ||
                '([^[:alnum:]_.+/#-]|$)'
              ))
          OR (pg_catalog.lower(coalesce(mb.category, '')) ~* (
                '(^|[^[:alnum:]_.+/#-])' ||
                pg_catalog.replace(pg_catalog.replace(pg_catalog.lower(identifier.identifier_text), '.', pg_catalog.chr(92) || '.'), '+' , pg_catalog.chr(92) || '+') ||
                '([^[:alnum:]_.+/#-]|$)'
              ))
          OR (pg_catalog.lower(coalesce(mb.memory_type, '')) ~* (
                '(^|[^[:alnum:]_.+/#-])' ||
                pg_catalog.replace(pg_catalog.replace(pg_catalog.lower(identifier.identifier_text), '.', pg_catalog.chr(92) || '.'), '+' , pg_catalog.chr(92) || '+') ||
                '([^[:alnum:]_.+/#-]|$)'
              )))
      ) AS identifier_matches_combined
    FROM public.memory_blocks AS mb
    JOIN candidate_ids ON candidate_ids.id = mb.id
    CROSS JOIN input
    WHERE mb.workspace_id = p_workspace_id
  ),
  fallback_field_scores AS (
    SELECT
      candidates.id,
      pg_catalog.count(*) FILTER (
        WHERE (
          NOT fallback_seeds.is_punctuated_identifier
          AND candidates.title_vector @@ fallback_seeds.token_query
        ) OR (
          fallback_seeds.is_punctuated_identifier
          AND pg_catalog.lower(coalesce((candidates.memory_row).title, '')) ~* (
            '(^|[^[:alnum:]_.+/#-])' ||
            pg_catalog.replace(pg_catalog.replace(pg_catalog.lower(fallback_seeds.token_text), '.', pg_catalog.chr(92) || '.'), '+' , pg_catalog.chr(92) || '+') ||
            '([^[:alnum:]_.+/#-]|$)'
          )
        )
      ) AS title_hits,
      pg_catalog.count(*) FILTER (
        WHERE (
          NOT fallback_seeds.is_punctuated_identifier
          AND candidates.content_vector @@ fallback_seeds.token_query
        ) OR (
          fallback_seeds.is_punctuated_identifier
          AND pg_catalog.lower(coalesce((candidates.memory_row).content, '')) ~* (
            '(^|[^[:alnum:]_.+/#-])' ||
            pg_catalog.replace(pg_catalog.replace(pg_catalog.lower(fallback_seeds.token_text), '.', pg_catalog.chr(92) || '.'), '+' , pg_catalog.chr(92) || '+') ||
            '([^[:alnum:]_.+/#-]|$)'
          )
        )
      ) AS content_hits,
      pg_catalog.count(*) FILTER (
        WHERE (
          NOT fallback_seeds.is_punctuated_identifier
          AND candidates.category_vector @@ fallback_seeds.token_query
        ) OR (
          fallback_seeds.is_punctuated_identifier
          AND pg_catalog.lower(coalesce((candidates.memory_row).category, '')) ~* (
            '(^|[^[:alnum:]_.+/#-])' ||
            pg_catalog.replace(pg_catalog.replace(pg_catalog.lower(fallback_seeds.token_text), '.', pg_catalog.chr(92) || '.'), '+' , pg_catalog.chr(92) || '+') ||
            '([^[:alnum:]_.+/#-]|$)'
          )
        )
      ) AS category_hits,
      pg_catalog.count(*) FILTER (
        WHERE (
          NOT fallback_seeds.is_punctuated_identifier
          AND candidates.type_vector @@ fallback_seeds.token_query
        ) OR (
          fallback_seeds.is_punctuated_identifier
          AND pg_catalog.lower(coalesce((candidates.memory_row).memory_type, '')) ~* (
            '(^|[^[:alnum:]_.+/#-])' ||
            pg_catalog.replace(pg_catalog.replace(pg_catalog.lower(fallback_seeds.token_text), '.', pg_catalog.chr(92) || '.'), '+' , pg_catalog.chr(92) || '+') ||
            '([^[:alnum:]_.+/#-]|$)'
          )
        )
      ) AS type_hits,
      pg_catalog.max(ts_rank_cd(
        candidates.title_vector, fallback_seeds.token_query
      )) FILTER (
        WHERE candidates.title_vector @@ fallback_seeds.token_query
      ) AS title_rank,
      pg_catalog.max(ts_rank_cd(
        candidates.content_vector, fallback_seeds.token_query
      )) FILTER (
        WHERE candidates.content_vector @@ fallback_seeds.token_query
      ) AS content_rank,
      pg_catalog.max(ts_rank_cd(
        candidates.category_vector, fallback_seeds.token_query
      )) FILTER (
        WHERE candidates.category_vector @@ fallback_seeds.token_query
      ) AS category_rank,
      pg_catalog.max(ts_rank_cd(
        candidates.type_vector, fallback_seeds.token_query
      )) FILTER (
        WHERE candidates.type_vector @@ fallback_seeds.token_query
      ) AS type_rank
    FROM candidates
    JOIN fallback_ids ON fallback_ids.id = candidates.id
    CROSS JOIN fallback_seeds
    GROUP BY candidates.id
  ),
  classified AS (
    SELECT
      candidates.*,
      fallback_field_scores.title_hits,
      fallback_field_scores.content_hits,
      fallback_field_scores.category_hits,
      fallback_field_scores.type_hits,
      fallback_field_scores.title_rank,
      fallback_field_scores.content_rank,
      fallback_field_scores.category_rank,
      fallback_field_scores.type_rank,
      CASE
        WHEN EXISTS (
          SELECT 1
          FROM positive_phrase_queries AS phrase
          WHERE candidates.title_vector @@ phrase.phrase_query
            AND candidates.identifier_matches_title
        ) THEN 1
        WHEN candidates.title_vector @@ candidates.primary_query
          AND candidates.identifier_matches_title THEN 2
        WHEN candidates.content_vector @@ candidates.primary_query
          AND candidates.identifier_matches_content THEN 3
        WHEN candidates.weighted_vector @@ candidates.primary_query
          AND candidates.identifier_matches_combined
          AND NOT (
            candidates.title_vector @@ candidates.primary_query
            AND candidates.identifier_matches_title
          )
          AND NOT (
            candidates.content_vector @@ candidates.primary_query
            AND candidates.identifier_matches_content
          )
          AND NOT (
            candidates.metadata_vector @@ candidates.primary_query
            AND candidates.identifier_matches_metadata
          ) THEN 4
        WHEN coalesce(fallback_field_scores.title_hits, 0) > 0
          AND candidates.identifier_matches_title THEN 5
        WHEN coalesce(fallback_field_scores.content_hits, 0) > 0
          AND candidates.identifier_matches_content THEN 6
        WHEN candidates.metadata_vector @@ candidates.primary_query
          AND candidates.identifier_matches_metadata THEN 7
        WHEN (
          coalesce(fallback_field_scores.category_hits, 0) > 0
          OR coalesce(fallback_field_scores.type_hits, 0) > 0
        ) AND candidates.identifier_matches_metadata THEN 8
        ELSE 9
      END AS match_class
    FROM candidates
    LEFT JOIN fallback_field_scores
      ON fallback_field_scores.id = candidates.id
  ),
  ordered AS (
    SELECT
      classified.*,
      CASE classified.match_class
        WHEN 1 THEN coalesce((
          SELECT pg_catalog.max(ts_rank_cd(
            classified.title_vector,
            phrase.phrase_query
          ))
          FROM positive_phrase_queries AS phrase
          WHERE classified.title_vector @@ phrase.phrase_query
        ), 0)
        WHEN 2 THEN ts_rank_cd(
          classified.title_vector,
          classified.primary_query
        )
        WHEN 3 THEN ts_rank_cd(
          classified.content_vector,
          classified.primary_query
        )
        WHEN 4 THEN ts_rank_cd(
          '{0.05,0.15,0.4,1.0}'::real[],
          classified.weighted_vector,
          classified.primary_query,
          32
        )
        WHEN 5 THEN coalesce(classified.title_hits, 0)
        WHEN 6 THEN coalesce(classified.content_hits, 0)
        WHEN 7 THEN ts_rank_cd(
          classified.metadata_vector,
          classified.primary_query
        )
        WHEN 8 THEN coalesce(classified.category_hits, 0) +
                   coalesce(classified.type_hits, 0)
        ELSE 0
      END AS within_class_rank,
      CASE
        WHEN classified.match_class = 7 THEN
          (classified.category_vector @@ classified.primary_query)::integer +
          (classified.type_vector @@ classified.primary_query)::integer
        WHEN classified.match_class = 8 THEN
          (coalesce(classified.category_hits, 0) > 0)::integer +
          (coalesce(classified.type_hits, 0) > 0)::integer
        ELSE 0
      END AS metadata_fields_matched
    FROM classified
  )
  SELECT (ordered.memory_row).*
  FROM ordered
  ORDER BY
    ordered.match_class ASC,
    ordered.metadata_fields_matched DESC,
    ordered.within_class_rank DESC,
    ordered.updated_at DESC,
    ordered.id ASC
  LIMIT 20;
END;
$function$;

-- Copy V1's effective EXECUTE ACL to V2. Clear grants that may have been
-- applied to V2 by custom default privileges before copying V1's ACL. V1 is
-- read only in this block. Ownership transfer happens after ACL setup.
DO $copy_v1_acl$
DECLARE
  v_v1_oid oid;
  v_v2_oid oid;
  v_v1_owner_oid oid;
  v_v1_owner_name name;
  v_v1_acl aclitem[];
  v_current_role_oid oid;
  v_current_is_superuser boolean;
  v_entry record;
  v_grantee text;
BEGIN
  v_v1_oid := pg_catalog.to_regprocedure(
    'public.search_memory_ranked(uuid,text)'
  )::oid;
  v_v2_oid := pg_catalog.to_regprocedure(
    'public.search_memory_ranked_v2(uuid,text)'
  )::oid;

  IF v_v1_oid IS NULL THEN
    RAISE EXCEPTION 'V1 search RPC is missing; refusing to copy ACL';
  END IF;

  IF v_v2_oid IS NULL THEN
    RAISE EXCEPTION 'V2 search RPC is missing; refusing ACL changes';
  END IF;

  SELECT procedure.proowner, owner_role.rolname, procedure.proacl
    INTO v_v1_owner_oid, v_v1_owner_name, v_v1_acl
  FROM pg_catalog.pg_proc AS procedure
  JOIN pg_catalog.pg_roles AS owner_role
    ON owner_role.oid = procedure.proowner
  WHERE procedure.oid = v_v1_oid;

  SELECT current_role.oid, current_role.rolsuper
    INTO v_current_role_oid, v_current_is_superuser
  FROM pg_catalog.pg_roles AS current_role
  WHERE current_role.rolname = current_user;

  IF NOT v_current_is_superuser
     AND NOT pg_catalog.pg_has_role(
       v_current_role_oid,
       v_v1_owner_oid,
       'MEMBER'
     )
  THEN
    RAISE EXCEPTION
      'Migration role must be superuser or a member of the V1 function owner';
  END IF;

  IF NOT pg_catalog.has_schema_privilege(
    v_v1_owner_oid,
    'public',
    'CREATE'
  ) THEN
    RAISE EXCEPTION 'V1 function owner must have CREATE on schema public';
  END IF;

  -- V2 is still owned by the migration role. Remove every non-owner ACL entry,
  -- including PUBLIC and custom-default grantees.
  FOR v_entry IN
    SELECT DISTINCT acl.grantee, grantee_role.rolname, procedure.proowner
    FROM pg_catalog.pg_proc AS procedure
    CROSS JOIN LATERAL pg_catalog.aclexplode(
      coalesce(
        procedure.proacl,
        pg_catalog.acldefault('f', procedure.proowner)
      )
    ) AS acl
    LEFT JOIN pg_catalog.pg_roles AS grantee_role
      ON grantee_role.oid = acl.grantee
    WHERE procedure.oid = v_v2_oid
      AND acl.grantee <> procedure.proowner
  LOOP
    IF v_entry.grantee = 0 THEN
      v_grantee := 'PUBLIC';
    ELSE
      v_grantee := pg_catalog.quote_ident(v_entry.rolname);
    END IF;

    EXECUTE pg_catalog.format(
      'REVOKE ALL ON FUNCTION public.search_memory_ranked_v2(uuid,text) FROM %s',
      v_grantee
    );
  END LOOP;

  -- A NULL V1 proacl is expanded to PostgreSQL's effective default function
  -- ACL. Copy execute grants and grant-option bits, but not grantor provenance.
  FOR v_entry IN
    SELECT exploded.grantee, exploded.is_grantable, grantee_role.rolname
    FROM pg_catalog.aclexplode(
      coalesce(
        v_v1_acl,
        pg_catalog.acldefault('f', v_v1_owner_oid)
      )
    ) AS exploded
    LEFT JOIN pg_catalog.pg_roles AS grantee_role
      ON grantee_role.oid = exploded.grantee
    WHERE exploded.privilege_type = 'EXECUTE'
      AND exploded.grantee <> v_v1_owner_oid
  LOOP
    IF v_entry.grantee = 0 THEN
      v_grantee := 'PUBLIC';
    ELSE
      v_grantee := pg_catalog.quote_ident(v_entry.rolname);
    END IF;

    EXECUTE pg_catalog.format(
      'GRANT EXECUTE ON FUNCTION public.search_memory_ranked_v2(uuid,text) TO %s%s',
      v_grantee,
      CASE
        WHEN v_entry.is_grantable THEN ' WITH GRANT OPTION'
        ELSE ''
      END
    );
  END LOOP;

  -- Requires the migration role to be superuser or a member of the V1 owner;
  -- the V1 owner must have CREATE on schema public.
  EXECUTE pg_catalog.format(
    'ALTER FUNCTION public.search_memory_ranked_v2(uuid,text) OWNER TO %I',
    v_v1_owner_name
  );
END;
$copy_v1_acl$;

-- Validation plan (run only in an approved nonproduction PostgreSQL database):
-- 1. Title-only fixture: title full-query class returns the row.
-- 2. Content-only fixture: content full-query class returns the row.
-- 3. Category-only fixture: category full-query class returns the row.
-- 4. Memory-type-only fixture: memory_type full-query class returns the row.
-- 5. Title full-query match sorts before metadata-only match.
-- 6. Strong content full-query match sorts before metadata-only match.
-- 7. Positive phrase: "project memory"; exact title phrase gets class 1.
-- 8. Positive phrase with OR: "project memory" OR architecture; a title
--    matching the phrase gets class 1, while architecture-only does not.
-- 9. Negative phrase: architecture -"project memory" and architecture -
--    "project memory"; neither negated form supplies positive phrase evidence.
-- 10. Multiple phrases: "project memory" OR "architecture decision"; test
--     each distinct positive phrase. Escaped quotes and unbalanced quotes
--     disable phrase boosting; verify those queries never get class 1 from
--     extracted phrase evidence. The 500-character cap bounds phrase count.
-- 11. Identifier fallback: Node.js, React.js, C++, and single-quoted C++ use
--     case-insensitive boundary matching; C++ matches neither generic C,
--     XC++Y, C++++, nor C++11. Query C++11 explicitly for the versioned form.
--     Node.js must not match Node.jsomething; React.js must not match
--     MyReact.jsExtra. TypeScript, MCP, API, and short uppercase identifiers
--     use simple full-text token matching; compound/operator queries retain
--     websearch rules.
-- 12. Put one ID in multiple branches and confirm UNION deduplicates it.
-- 13. Use two workspaces and authenticated roles; verify isolation and RLS.
-- 14. NULL/empty/punctuation-only/stopword-only input returns safely; >500
--     characters raises SQLSTATE 22023 before text-search parsing.
-- 15. More than 20 matching rows return no more than 20 in deterministic order.
-- Also run EXPLAIN (ANALYZE, BUFFERS) for every primary and fallback branch.
-- These tests have not been executed by this migration authoring step.

-- Rollback (execute after switching all callers back to V1):
-- DROP FUNCTION IF EXISTS public.search_memory_ranked_v2(uuid,text);
-- DROP INDEX IF EXISTS public.memory_blocks_v2_weighted_search_idx;
-- DROP INDEX IF EXISTS public.memory_blocks_v2_title_search_idx;
-- DROP INDEX IF EXISTS public.memory_blocks_v2_content_search_idx;
-- DROP INDEX IF EXISTS public.memory_blocks_v2_category_search_idx;
-- DROP INDEX IF EXISTS public.memory_blocks_v2_type_search_idx;
