-- ============================================================
-- PEGASUS – Marketing Command System
-- Supabase Schema v1.0
-- ============================================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================
-- TABLE: profiles
-- Extends Supabase auth.users with SaaS-specific fields
-- ============================================================
CREATE TABLE public.profiles (
  id            UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name     TEXT,
  avatar_url    TEXT,
  agency_name   TEXT,
  plan          TEXT NOT NULL DEFAULT 'free' CHECK (plan IN ('free', 'pro', 'enterprise')),
  timezone      TEXT NOT NULL DEFAULT 'America/Sao_Paulo',
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE public.profiles IS 'User profile extending auth.users. Each profile can manage multiple projects (multi-tenancy).';

-- ============================================================
-- TABLE: projects
-- A "project" maps to one client / ad account / niche
-- ============================================================
CREATE TABLE public.projects (
  id                    UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  owner_id              UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,

  -- Identity
  name                  TEXT NOT NULL,
  slug                  TEXT NOT NULL,
  niche                 TEXT NOT NULL,                  -- e.g. 'Móveis Modulados', 'Planejados'
  logo_url              TEXT,
  color_accent          TEXT DEFAULT '#3B82F6',          -- hex, used for visual tagging

  -- Meta Ads integration
  meta_ad_account_id    TEXT,                            -- act_XXXXXXXX
  meta_page_id          TEXT,
  currency              TEXT NOT NULL DEFAULT 'BRL',

  -- ── Dynamic Thresholds (O Cérebro) ──────────────────────
  -- Cost Per Lead targets
  target_cpl            NUMERIC(10,2),                  -- target CPL in project currency
  alert_cpl_pct         NUMERIC(5,2) NOT NULL DEFAULT 20.00,  -- % above 7-day avg to trigger alert

  -- Other metric targets
  target_ctr            NUMERIC(5,4),                   -- e.g. 0.0150 = 1.50%
  target_hook_rate      NUMERIC(5,4),                   -- 3s view / impressions
  target_roas           NUMERIC(8,2),                   -- Return on Ad Spend
  target_daily_budget   NUMERIC(10,2),

  -- Status
  is_active             BOOLEAN NOT NULL DEFAULT TRUE,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  UNIQUE(owner_id, slug)
);

COMMENT ON TABLE public.projects IS 'Each project represents one client/niche with its own CPL targets and alert thresholds.';
COMMENT ON COLUMN public.projects.alert_cpl_pct IS 'Radar de Risco: fires alert when last-24h CPL exceeds N% above 7-day moving average.';

-- ============================================================
-- TABLE: meta_tokens
-- Encrypted OAuth tokens per project
-- ============================================================
CREATE TABLE public.meta_tokens (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  project_id      UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  owner_id        UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,

  access_token    TEXT NOT NULL,          -- store encrypted in production (pgcrypto / Vault)
  token_type      TEXT NOT NULL DEFAULT 'USER',   -- USER | SYSTEM
  expires_at      TIMESTAMPTZ,
  scopes          TEXT[],                 -- e.g. ARRAY['ads_read', 'ads_management']

  -- App-level
  app_id          TEXT,
  app_secret_hash TEXT,                   -- SHA-256 of app secret, never plain text

  is_valid        BOOLEAN NOT NULL DEFAULT TRUE,
  last_used_at    TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  UNIQUE(project_id)
);

COMMENT ON TABLE public.meta_tokens IS 'Stores Meta Graph API OAuth tokens per project. Encrypt access_token column in production using Supabase Vault or pgcrypto.';

-- ============================================================
-- TABLE: ad_snapshots
-- Daily/hourly cache of Meta API data (fed by cron/webhook)
-- ============================================================
CREATE TABLE public.ad_snapshots (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  project_id      UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,

  -- Window
  date_start      DATE NOT NULL,
  date_stop       DATE NOT NULL,
  granularity     TEXT NOT NULL DEFAULT 'day' CHECK (granularity IN ('hour', 'day', 'week')),

  -- Spend & Leads
  spend           NUMERIC(12,2) NOT NULL DEFAULT 0,
  leads           INTEGER NOT NULL DEFAULT 0,
  cpl             NUMERIC(10,2) GENERATED ALWAYS AS (
                    CASE WHEN leads > 0 THEN spend / leads ELSE NULL END
                  ) STORED,

  -- Engagement
  impressions     BIGINT NOT NULL DEFAULT 0,
  clicks          BIGINT NOT NULL DEFAULT 0,
  ctr             NUMERIC(8,6) GENERATED ALWAYS AS (
                    CASE WHEN impressions > 0 THEN clicks::NUMERIC / impressions ELSE NULL END
                  ) STORED,
  video_3s_views  BIGINT DEFAULT 0,
  hook_rate       NUMERIC(8,6) GENERATED ALWAYS AS (
                    CASE WHEN impressions > 0 THEN video_3s_views::NUMERIC / impressions ELSE NULL END
                  ) STORED,

  -- Revenue (if conversion tracking enabled)
  revenue         NUMERIC(12,2) DEFAULT 0,
  roas            NUMERIC(8,4) GENERATED ALWAYS AS (
                    CASE WHEN spend > 0 THEN revenue / spend ELSE NULL END
                  ) STORED,

  -- Meta-level
  ad_id           TEXT,
  adset_id        TEXT,
  campaign_id     TEXT,
  creative_id     TEXT,

  raw_payload     JSONB,                  -- full API response for debugging
  fetched_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  UNIQUE(project_id, date_start, granularity, ad_id)
);

CREATE INDEX idx_ad_snapshots_project_date ON public.ad_snapshots(project_id, date_start DESC);
CREATE INDEX idx_ad_snapshots_creative ON public.ad_snapshots(project_id, creative_id, date_start DESC);

COMMENT ON TABLE public.ad_snapshots IS 'Caches Meta API data for dashboards and alert processing. Populated by cron jobs or webhooks.';

-- ============================================================
-- TABLE: alerts
-- Stores fired alerts from Radar de Risco
-- ============================================================
CREATE TABLE public.alerts (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  project_id      UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,

  alert_type      TEXT NOT NULL CHECK (alert_type IN ('cpl_spike', 'budget_exceeded', 'ctr_drop', 'hook_rate_low', 'custom')),
  severity        TEXT NOT NULL DEFAULT 'warning' CHECK (severity IN ('info', 'warning', 'critical')),

  title           TEXT NOT NULL,
  body            TEXT,
  metadata        JSONB,                  -- { cpl_24h, cpl_7d_avg, pct_diff, ... }

  is_read         BOOLEAN NOT NULL DEFAULT FALSE,
  is_resolved     BOOLEAN NOT NULL DEFAULT FALSE,
  resolved_at     TIMESTAMPTZ,

  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_alerts_project_unread ON public.alerts(project_id, is_read, created_at DESC);

-- ============================================================
-- UPDATED_AT TRIGGER (shared function)
-- ============================================================
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_profiles_updated_at   BEFORE UPDATE ON public.profiles   FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
CREATE TRIGGER trg_projects_updated_at   BEFORE UPDATE ON public.projects   FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
CREATE TRIGGER trg_meta_tokens_updated_at BEFORE UPDATE ON public.meta_tokens FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- ============================================================
-- NEW USER TRIGGER: auto-create profile on signup
-- ============================================================
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, avatar_url)
  VALUES (
    NEW.id,
    NEW.raw_user_meta_data->>'full_name',
    NEW.raw_user_meta_data->>'avatar_url'
  );
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ============================================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================================

ALTER TABLE public.profiles    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.meta_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ad_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.alerts      ENABLE ROW LEVEL SECURITY;

-- profiles: users see only their own row
CREATE POLICY "profiles: owner access" ON public.profiles
  FOR ALL USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

-- projects: owner sees own projects
CREATE POLICY "projects: owner access" ON public.projects
  FOR ALL USING (auth.uid() = owner_id) WITH CHECK (auth.uid() = owner_id);

-- meta_tokens: owner access only
CREATE POLICY "meta_tokens: owner access" ON public.meta_tokens
  FOR ALL USING (auth.uid() = owner_id) WITH CHECK (auth.uid() = owner_id);

-- ad_snapshots: access via project ownership
CREATE POLICY "ad_snapshots: owner access" ON public.ad_snapshots
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.projects p
      WHERE p.id = project_id AND p.owner_id = auth.uid()
    )
  );

-- alerts: access via project ownership
CREATE POLICY "alerts: owner access" ON public.alerts
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.projects p
      WHERE p.id = project_id AND p.owner_id = auth.uid()
    )
  );

-- ============================================================
-- HELPER VIEW: cpl_radar (powers the Radar de Risco module)
-- ============================================================
CREATE OR REPLACE VIEW public.vw_cpl_radar AS
SELECT
  s.project_id,
  p.name                AS project_name,
  p.target_cpl,
  p.alert_cpl_pct,
  -- Last 24h CPL
  AVG(CASE WHEN s.date_start >= CURRENT_DATE - INTERVAL '1 day' THEN s.cpl END) AS cpl_24h,
  -- 7-day rolling CPL
  AVG(CASE WHEN s.date_start >= CURRENT_DATE - INTERVAL '7 days' THEN s.cpl END) AS cpl_7d_avg,
  -- Percentage above 7d avg
  CASE
    WHEN AVG(CASE WHEN s.date_start >= CURRENT_DATE - INTERVAL '7 days' THEN s.cpl END) > 0
    THEN (
      (AVG(CASE WHEN s.date_start >= CURRENT_DATE - INTERVAL '1 day'  THEN s.cpl END)
     - AVG(CASE WHEN s.date_start >= CURRENT_DATE - INTERVAL '7 days' THEN s.cpl END))
     / AVG(CASE WHEN s.date_start >= CURRENT_DATE - INTERVAL '7 days' THEN s.cpl END) * 100
    )
    ELSE NULL
  END AS cpl_pct_diff,
  -- Alert flag
  CASE
    WHEN AVG(CASE WHEN s.date_start >= CURRENT_DATE - INTERVAL '7 days' THEN s.cpl END) > 0
     AND (
       (AVG(CASE WHEN s.date_start >= CURRENT_DATE - INTERVAL '1 day'  THEN s.cpl END)
      - AVG(CASE WHEN s.date_start >= CURRENT_DATE - INTERVAL '7 days' THEN s.cpl END))
      / AVG(CASE WHEN s.date_start >= CURRENT_DATE - INTERVAL '7 days' THEN s.cpl END) * 100
     ) > p.alert_cpl_pct
    THEN TRUE ELSE FALSE
  END AS should_alert
FROM public.ad_snapshots s
JOIN public.projects p ON p.id = s.project_id
WHERE s.granularity = 'day'
  AND s.date_start >= CURRENT_DATE - INTERVAL '7 days'
GROUP BY s.project_id, p.name, p.target_cpl, p.alert_cpl_pct;

COMMENT ON VIEW public.vw_cpl_radar IS 'Powers the Radar de Risco: compares last-24h CPL against 7-day rolling average per project.';
