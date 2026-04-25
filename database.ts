// ============================================================
// Pegasus – Shared TypeScript Types
// src/types/database.ts
// ============================================================

export type Plan = 'free' | 'pro' | 'enterprise'
export type Granularity = 'hour' | 'day' | 'week'
export type AlertType = 'cpl_spike' | 'budget_exceeded' | 'ctr_drop' | 'hook_rate_low' | 'custom'
export type AlertSeverity = 'info' | 'warning' | 'critical'

// ── Database Row types ────────────────────────────────────────

export interface Profile {
  id: string
  full_name: string | null
  avatar_url: string | null
  agency_name: string | null
  plan: Plan
  timezone: string
  created_at: string
  updated_at: string
}

export interface Project {
  id: string
  owner_id: string
  name: string
  slug: string
  niche: string
  logo_url: string | null
  color_accent: string
  meta_ad_account_id: string | null
  meta_page_id: string | null
  currency: string
  // Thresholds
  target_cpl: number | null
  alert_cpl_pct: number
  target_ctr: number | null
  target_hook_rate: number | null
  target_roas: number | null
  target_daily_budget: number | null
  //
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface MetaToken {
  id: string
  project_id: string
  owner_id: string
  access_token: string
  token_type: 'USER' | 'SYSTEM'
  expires_at: string | null
  scopes: string[] | null
  app_id: string | null
  app_secret_hash: string | null
  is_valid: boolean
  last_used_at: string | null
  created_at: string
  updated_at: string
}

export interface AdSnapshot {
  id: string
  project_id: string
  date_start: string
  date_stop: string
  granularity: Granularity
  spend: number
  leads: number
  cpl: number | null          // generated column
  impressions: number
  clicks: number
  ctr: number | null          // generated column
  video_3s_views: number | null
  hook_rate: number | null    // generated column
  revenue: number | null
  roas: number | null         // generated column
  ad_id: string | null
  adset_id: string | null
  campaign_id: string | null
  creative_id: string | null
  raw_payload: Record<string, unknown> | null
  fetched_at: string
}

export interface Alert {
  id: string
  project_id: string
  alert_type: AlertType
  severity: AlertSeverity
  title: string
  body: string | null
  metadata: Record<string, unknown> | null
  is_read: boolean
  is_resolved: boolean
  resolved_at: string | null
  created_at: string
}

// ── View types ────────────────────────────────────────────────

export interface CplRadarRow {
  project_id: string
  project_name: string
  target_cpl: number | null
  alert_cpl_pct: number
  cpl_24h: number | null
  cpl_7d_avg: number | null
  cpl_pct_diff: number | null
  should_alert: boolean
}

// ── Insert / Update helpers ───────────────────────────────────

export type ProjectInsert = Omit<Project, 'id' | 'owner_id' | 'created_at' | 'updated_at'>
export type ProjectUpdate = Partial<ProjectInsert>

export type ProfileUpdate = Partial<Omit<Profile, 'id' | 'created_at' | 'updated_at'>>

// ── Dashboard / UI derived types ──────────────────────────────

export type MetricStatus = 'on_track' | 'warning' | 'critical' | 'no_data'

export interface DashboardKPI {
  label: string
  value: number | null
  target: number | null
  status: MetricStatus
  unit: 'currency' | 'percent' | 'number'
  trend?: number  // % change vs previous period
}

export interface CreativeRanking {
  creative_id: string
  ad_id: string | null
  hook_rate: number | null
  ctr: number | null
  leads: number
  spend: number
  cpl: number | null
  status: MetricStatus
}
