-- PREPARATION ONLY: this release does not execute this migration.
-- No schedules, network calls, browser policies or automatic fetching are created.
BEGIN;
CREATE TABLE public.g15_live_provider_quote_cache (
  selection_key text PRIMARY KEY,
  provider_event_id text NOT NULL,
  payload jsonb NOT NULL,
  provider_at timestamptz NOT NULL,
  expires_at timestamptz NOT NULL CHECK (expires_at > provider_at)
);
ALTER TABLE public.g15_live_provider_quote_cache ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.g15_live_provider_quote_cache FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.g15_live_provider_quote_cache FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.g15_live_provider_quote_cache TO service_role;
CREATE TABLE public.g15_live_provider_activation (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  fetching_enabled boolean NOT NULL DEFAULT false,
  coverage_verified boolean NOT NULL DEFAULT false,
  budget_approved boolean NOT NULL DEFAULT false,
  daily_credit_limit integer NOT NULL DEFAULT 0 CHECK (daily_credit_limit >= 0)
);
INSERT INTO public.g15_live_provider_activation DEFAULT VALUES;
ALTER TABLE public.g15_live_provider_activation ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.g15_live_provider_activation FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.g15_live_provider_activation FROM PUBLIC, anon, authenticated;
GRANT SELECT, UPDATE ON public.g15_live_provider_activation TO service_role;
COMMIT;
