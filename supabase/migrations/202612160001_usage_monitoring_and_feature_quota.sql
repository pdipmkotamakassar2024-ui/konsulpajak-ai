-- Usage monitoring (AI tokens + login/DAU/MAU/YAU) and PPh 21 calculator feature quota.
-- Apply in Supabase SQL Editor before deploying API routes that rely on these objects.

CREATE INDEX IF NOT EXISTS usage_events_event_type_created_idx
  ON public.usage_events (event_type, created_at);

CREATE INDEX IF NOT EXISTS usage_events_subject_event_idx
  ON public.usage_events (subject_type, subject_id, event_type, created_at);

CREATE TABLE IF NOT EXISTS public.user_activity_days (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  day DATE NOT NULL,
  email TEXT,
  first_seen_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  PRIMARY KEY (user_id, day)
);

CREATE INDEX IF NOT EXISTS user_activity_days_day_idx
  ON public.user_activity_days (day);

ALTER TABLE public.user_activity_days ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.user_activity_days FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.user_activity_days TO service_role;

CREATE OR REPLACE FUNCTION public.consume_feature_quota(
  p_subject_type TEXT,
  p_subject_id TEXT,
  p_user_id UUID,
  p_email TEXT,
  p_subscribed BOOLEAN,
  p_event_type TEXT,
  p_limit INTEGER,
  p_window_start TIMESTAMPTZ
) RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  used_count INTEGER;
  new_event_id UUID := gen_random_uuid();
BEGIN
  IF p_subject_type NOT IN ('user', 'guest') OR p_subject_id IS NULL OR length(p_subject_id) < 1 THEN
    RAISE EXCEPTION 'invalid quota subject';
  END IF;

  IF p_event_type NOT IN ('pph21_calculation') THEN
    RAISE EXCEPTION 'invalid feature event_type: %', coalesce(p_event_type, 'null');
  END IF;

  -- Serialize concurrent attempts per subject + feature.
  PERFORM pg_advisory_xact_lock(hashtextextended(p_subject_type || ':' || p_subject_id || ':' || p_event_type, 0));

  IF NOT p_subscribed THEN
    SELECT count(*) INTO used_count
    FROM public.usage_events
    WHERE subject_type = p_subject_type
      AND subject_id = p_subject_id
      AND event_type = p_event_type
      AND (p_window_start IS NULL OR created_at >= p_window_start);

    IF used_count >= p_limit THEN
      RETURN NULL;
    END IF;
  END IF;

  INSERT INTO public.usage_events (id, subject_type, subject_id, user_id, email, event_type, metadata)
  VALUES (
    new_event_id,
    p_subject_type,
    p_subject_id,
    p_user_id,
    lower(p_email),
    p_event_type,
    jsonb_build_object('subscribed', p_subscribed)
  );

  RETURN new_event_id;
END;
$$;

REVOKE ALL ON FUNCTION public.consume_feature_quota(TEXT, TEXT, UUID, TEXT, BOOLEAN, TEXT, INTEGER, TIMESTAMPTZ) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_feature_quota(TEXT, TEXT, UUID, TEXT, BOOLEAN, TEXT, INTEGER, TIMESTAMPTZ) TO service_role;

CREATE OR REPLACE FUNCTION public.admin_usage_metrics(
  p_tz TEXT DEFAULT 'Asia/Makassar'
) RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_tz TEXT := COALESCE(NULLIF(trim(p_tz), ''), 'Asia/Makassar');
  v_local_now TIMESTAMP := now() AT TIME ZONE v_tz;
  v_today_date DATE := v_local_now::date;
  v_month_start_date DATE := date_trunc('month', v_local_now)::date;
  v_year_start_date DATE := date_trunc('year', v_local_now)::date;
  v_day_start TIMESTAMPTZ := (v_today_date::timestamp AT TIME ZONE v_tz);
  v_month_start TIMESTAMPTZ := (v_month_start_date::timestamp AT TIME ZONE v_tz);
  v_year_start TIMESTAMPTZ := (v_year_start_date::timestamp AT TIME ZONE v_tz);
  v_tokens_day JSONB;
  v_tokens_month JSONB;
  v_tokens_year JSONB;
  v_users_day JSONB;
  v_users_month JSONB;
  v_users_year JSONB;
  v_total_registered BIGINT;
  v_daily JSONB;
BEGIN
  SELECT COALESCE(jsonb_agg(row_to_json(t)::jsonb ORDER BY t.total_tokens DESC, t.requests DESC), '[]'::jsonb)
  INTO v_tokens_day
  FROM (
    SELECT
      NULLIF(ue.metadata->>'provider', '') AS provider,
      NULLIF(ue.metadata->>'model', '') AS model,
      COUNT(*)::bigint AS requests,
      COALESCE(SUM(CASE WHEN (ue.metadata->>'input_tokens') ~ '^\d+$' THEN (ue.metadata->>'input_tokens')::bigint ELSE 0 END), 0)::bigint AS input_tokens,
      COALESCE(SUM(CASE WHEN (ue.metadata->>'output_tokens') ~ '^\d+$' THEN (ue.metadata->>'output_tokens')::bigint ELSE 0 END), 0)::bigint AS output_tokens,
      COALESCE(SUM(CASE WHEN (ue.metadata->>'total_tokens') ~ '^\d+$' THEN (ue.metadata->>'total_tokens')::bigint ELSE 0 END), 0)::bigint AS total_tokens,
      COALESCE(SUM(CASE WHEN (ue.metadata->>'reasoning_tokens') ~ '^\d+$' THEN (ue.metadata->>'reasoning_tokens')::bigint ELSE 0 END), 0)::bigint AS reasoning_tokens
    FROM public.usage_events ue
    WHERE ue.event_type = 'chat_message'
      AND ue.created_at >= v_day_start
    GROUP BY NULLIF(ue.metadata->>'provider', ''), NULLIF(ue.metadata->>'model', '')
  ) t;

  SELECT COALESCE(jsonb_agg(row_to_json(t)::jsonb ORDER BY t.total_tokens DESC, t.requests DESC), '[]'::jsonb)
  INTO v_tokens_month
  FROM (
    SELECT
      NULLIF(ue.metadata->>'provider', '') AS provider,
      NULLIF(ue.metadata->>'model', '') AS model,
      COUNT(*)::bigint AS requests,
      COALESCE(SUM(CASE WHEN (ue.metadata->>'input_tokens') ~ '^\d+$' THEN (ue.metadata->>'input_tokens')::bigint ELSE 0 END), 0)::bigint AS input_tokens,
      COALESCE(SUM(CASE WHEN (ue.metadata->>'output_tokens') ~ '^\d+$' THEN (ue.metadata->>'output_tokens')::bigint ELSE 0 END), 0)::bigint AS output_tokens,
      COALESCE(SUM(CASE WHEN (ue.metadata->>'total_tokens') ~ '^\d+$' THEN (ue.metadata->>'total_tokens')::bigint ELSE 0 END), 0)::bigint AS total_tokens,
      COALESCE(SUM(CASE WHEN (ue.metadata->>'reasoning_tokens') ~ '^\d+$' THEN (ue.metadata->>'reasoning_tokens')::bigint ELSE 0 END), 0)::bigint AS reasoning_tokens
    FROM public.usage_events ue
    WHERE ue.event_type = 'chat_message'
      AND ue.created_at >= v_month_start
    GROUP BY NULLIF(ue.metadata->>'provider', ''), NULLIF(ue.metadata->>'model', '')
  ) t;

  SELECT COALESCE(jsonb_agg(row_to_json(t)::jsonb ORDER BY t.total_tokens DESC, t.requests DESC), '[]'::jsonb)
  INTO v_tokens_year
  FROM (
    SELECT
      NULLIF(ue.metadata->>'provider', '') AS provider,
      NULLIF(ue.metadata->>'model', '') AS model,
      COUNT(*)::bigint AS requests,
      COALESCE(SUM(CASE WHEN (ue.metadata->>'input_tokens') ~ '^\d+$' THEN (ue.metadata->>'input_tokens')::bigint ELSE 0 END), 0)::bigint AS input_tokens,
      COALESCE(SUM(CASE WHEN (ue.metadata->>'output_tokens') ~ '^\d+$' THEN (ue.metadata->>'output_tokens')::bigint ELSE 0 END), 0)::bigint AS output_tokens,
      COALESCE(SUM(CASE WHEN (ue.metadata->>'total_tokens') ~ '^\d+$' THEN (ue.metadata->>'total_tokens')::bigint ELSE 0 END), 0)::bigint AS total_tokens,
      COALESCE(SUM(CASE WHEN (ue.metadata->>'reasoning_tokens') ~ '^\d+$' THEN (ue.metadata->>'reasoning_tokens')::bigint ELSE 0 END), 0)::bigint AS reasoning_tokens
    FROM public.usage_events ue
    WHERE ue.event_type = 'chat_message'
      AND ue.created_at >= v_year_start
    GROUP BY NULLIF(ue.metadata->>'provider', ''), NULLIF(ue.metadata->>'model', '')
  ) t;

  SELECT COUNT(*)::bigint INTO v_total_registered FROM auth.users;

  SELECT jsonb_build_object(
    'active_users', (SELECT COUNT(DISTINCT user_id)::bigint FROM public.user_activity_days WHERE day >= v_today_date),
    'logins', (SELECT COUNT(*)::bigint FROM public.usage_events WHERE event_type = 'user_login' AND created_at >= v_day_start),
    'login_users', (SELECT COUNT(DISTINCT user_id)::bigint FROM public.usage_events WHERE event_type = 'user_login' AND user_id IS NOT NULL AND created_at >= v_day_start),
    'new_registrations', (SELECT COUNT(*)::bigint FROM auth.users WHERE created_at >= v_day_start),
    'guest_chats', (SELECT COUNT(*)::bigint FROM public.usage_events WHERE event_type = 'chat_message' AND subject_type = 'guest' AND created_at >= v_day_start)
  ) INTO v_users_day;

  SELECT jsonb_build_object(
    'active_users', (SELECT COUNT(DISTINCT user_id)::bigint FROM public.user_activity_days WHERE day >= v_month_start_date),
    'logins', (SELECT COUNT(*)::bigint FROM public.usage_events WHERE event_type = 'user_login' AND created_at >= v_month_start),
    'login_users', (SELECT COUNT(DISTINCT user_id)::bigint FROM public.usage_events WHERE event_type = 'user_login' AND user_id IS NOT NULL AND created_at >= v_month_start),
    'new_registrations', (SELECT COUNT(*)::bigint FROM auth.users WHERE created_at >= v_month_start),
    'guest_chats', (SELECT COUNT(*)::bigint FROM public.usage_events WHERE event_type = 'chat_message' AND subject_type = 'guest' AND created_at >= v_month_start)
  ) INTO v_users_month;

  SELECT jsonb_build_object(
    'active_users', (SELECT COUNT(DISTINCT user_id)::bigint FROM public.user_activity_days WHERE day >= v_year_start_date),
    'logins', (SELECT COUNT(*)::bigint FROM public.usage_events WHERE event_type = 'user_login' AND created_at >= v_year_start),
    'login_users', (SELECT COUNT(DISTINCT user_id)::bigint FROM public.usage_events WHERE event_type = 'user_login' AND user_id IS NOT NULL AND created_at >= v_year_start),
    'new_registrations', (SELECT COUNT(*)::bigint FROM auth.users WHERE created_at >= v_year_start),
    'guest_chats', (SELECT COUNT(*)::bigint FROM public.usage_events WHERE event_type = 'chat_message' AND subject_type = 'guest' AND created_at >= v_year_start)
  ) INTO v_users_year;

  WITH days AS (
    SELECT generate_series(v_today_date - 13, v_today_date, interval '1 day')::date AS d
  ),
  chat_daily AS (
    SELECT
      (ue.created_at AT TIME ZONE v_tz)::date AS d,
      COUNT(*)::bigint AS requests,
      COALESCE(SUM(CASE WHEN (ue.metadata->>'total_tokens') ~ '^\d+$' THEN (ue.metadata->>'total_tokens')::bigint ELSE 0 END), 0)::bigint AS total_tokens
    FROM public.usage_events ue
    WHERE ue.event_type = 'chat_message'
      AND ue.created_at >= ((v_today_date - 13)::timestamp AT TIME ZONE v_tz)
    GROUP BY (ue.created_at AT TIME ZONE v_tz)::date
  ),
  active_daily AS (
    SELECT
      uad.day AS d,
      COUNT(DISTINCT uad.user_id)::bigint AS active_users
    FROM public.user_activity_days uad
    WHERE uad.day >= (v_today_date - 13)
    GROUP BY uad.day
  )
  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'day', to_char(days.d, 'YYYY-MM-DD'),
      'total_tokens', COALESCE(chat_daily.total_tokens, 0),
      'requests', COALESCE(chat_daily.requests, 0),
      'active_users', COALESCE(active_daily.active_users, 0)
    )
    ORDER BY days.d ASC
  ), '[]'::jsonb)
  INTO v_daily
  FROM days
  LEFT JOIN chat_daily ON chat_daily.d = days.d
  LEFT JOIN active_daily ON active_daily.d = days.d;

  RETURN jsonb_build_object(
    'timezone', v_tz,
    'total_registered', v_total_registered,
    'tokens', jsonb_build_object(
      'day', v_tokens_day,
      'month', v_tokens_month,
      'year', v_tokens_year
    ),
    'users', jsonb_build_object(
      'day', v_users_day,
      'month', v_users_month,
      'year', v_users_year
    ),
    'daily', v_daily
  );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_usage_metrics(TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_usage_metrics(TEXT) TO service_role;
