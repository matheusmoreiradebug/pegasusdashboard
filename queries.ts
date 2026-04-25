// src/lib/queries.ts
// ─────────────────────────────────────────────────────────────
// All Supabase data fetching — always runs server-side (RSC)
// ─────────────────────────────────────────────────────────────

import { createClient } from './supabase/server'
import { evaluateCPL, evaluateHigherIsBetter } from './metrics'
import type { AdSnapshot, CplRadarRow, CreativeRanking, DashboardKPI, Project } from '@/types/database'

// ── Cockpit: aggregate KPIs for a date range ─────────────────

export async function getCockpitKPIs(
  projectId: string,
  datePreset: 'today' | '7d' | '30d' = 'today'
): Promise<{
  kpis: DashboardKPI[]
  prevKpis: DashboardKPI[]
  sparklines: { spend: number[]; leads: number[]; cpl: number[] }
}> {
  const supabase = await createClient()

  const dateRanges = {
    today: { current: 1,  prev: 2  },
    '7d':  { current: 7,  prev: 14 },
    '30d': { current: 30, prev: 60 },
  }

  const { current, prev } = dateRanges[datePreset]
  const now = new Date()

  const startCurrent = new Date(now); startCurrent.setDate(now.getDate() - current)
  const startPrev    = new Date(now); startPrev.setDate(now.getDate() - prev)

  // Current period
  const { data: currentRows } = await supabase
    .from('ad_snapshots')
    .select('spend, leads, cpl, impressions, clicks, ctr, revenue, roas, date_start')
    .eq('project_id', projectId)
    .eq('granularity', 'day')
    .gte('date_start', startCurrent.toISOString().split('T')[0])
    .order('date_start', { ascending: true })

  // Previous period (for trend calculation)
  const { data: prevRows } = await supabase
    .from('ad_snapshots')
    .select('spend, leads, cpl, roas')
    .eq('project_id', projectId)
    .eq('granularity', 'day')
    .gte('date_start', startPrev.toISOString().split('T')[0])
    .lt('date_start', startCurrent.toISOString().split('T')[0])

  // Project for targets
  const { data: project } = await supabase
    .from('projects')
    .select('target_cpl, target_roas, target_ctr, target_hook_rate, currency')
    .eq('id', projectId)
    .single<Pick<Project, 'target_cpl' | 'target_roas' | 'target_ctr' | 'target_hook_rate' | 'currency'>>()

  // Aggregate helper
  const agg = (rows: Partial<AdSnapshot>[] | null) => {
    if (!rows?.length) return { spend: 0, leads: 0, cpl: null as null | number, roas: null as null | number }
    const spend  = rows.reduce((s, r) => s + (r.spend  ?? 0), 0)
    const leads  = rows.reduce((s, r) => s + (r.leads  ?? 0), 0)
    const revenue = rows.reduce((s, r) => s + (r.revenue ?? 0), 0)
    return {
      spend,
      leads,
      cpl:  leads  > 0 ? spend / leads  : null,
      roas: spend  > 0 ? revenue / spend : null,
    }
  }

  const cur  = agg(currentRows)
  const prev2 = agg(prevRows)

  const trend = (cur: number | null, prev: number | null) =>
    cur !== null && prev !== null && prev !== 0
      ? ((cur - prev) / prev) * 100
      : undefined

  const kpis: DashboardKPI[] = [
    { label: 'Gasto Total', value: cur.spend,  target: null, status: 'no_data',                                        unit: 'currency', trend: trend(cur.spend,  prev2.spend)  },
    { label: 'Leads',       value: cur.leads,  target: null, status: 'no_data',                                        unit: 'number',   trend: trend(cur.leads,  prev2.leads)  },
    { label: 'CPL',         value: cur.cpl,    target: project?.target_cpl  ?? null, status: evaluateCPL(cur.cpl, project?.target_cpl ?? null),                    unit: 'currency', trend: trend(cur.cpl,   prev2.cpl)   },
    { label: 'ROAS',        value: cur.roas,   target: project?.target_roas ?? null, status: evaluateHigherIsBetter(cur.roas, project?.target_roas ?? null),        unit: 'number',   trend: trend(cur.roas,  prev2.roas)  },
  ]

  const prevKpis: DashboardKPI[] = [
    { label: 'Gasto Total', value: prev2.spend,  target: null, status: 'no_data', unit: 'currency' },
    { label: 'Leads',       value: prev2.leads,  target: null, status: 'no_data', unit: 'number'   },
    { label: 'CPL',         value: prev2.cpl,    target: project?.target_cpl  ?? null, status: evaluateCPL(prev2.cpl, project?.target_cpl ?? null),               unit: 'currency' },
    { label: 'ROAS',        value: prev2.roas,   target: project?.target_roas ?? null, status: evaluateHigherIsBetter(prev2.roas, project?.target_roas ?? null),   unit: 'number'   },
  ]

  const sparklines = {
    spend:  (currentRows ?? []).map((r) => r.spend  ?? 0),
    leads:  (currentRows ?? []).map((r) => r.leads  ?? 0),
    cpl:    (currentRows ?? []).filter((r) => r.cpl !== null).map((r) => r.cpl!),
  }

  return { kpis, prevKpis, sparklines }
}

// ── Creative Intelligence: ranking by hook rate / CTR ────────

export async function getCreativeRanking(
  projectId: string,
  days = 7,
  limit = 20
): Promise<CreativeRanking[]> {
  const supabase = await createClient()

  const since = new Date()
  since.setDate(since.getDate() - days)

  const { data } = await supabase
    .from('ad_snapshots')
    .select('ad_id, creative_id, hook_rate, ctr, leads, spend, cpl')
    .eq('project_id', projectId)
    .eq('granularity', 'day')
    .gte('date_start', since.toISOString().split('T')[0])
    .not('hook_rate', 'is', null)
    .order('hook_rate', { ascending: false })
    .limit(limit)

  // Load project targets for status evaluation
  const { data: project } = await supabase
    .from('projects')
    .select('target_hook_rate, target_ctr, target_cpl')
    .eq('id', projectId)
    .single<Pick<Project, 'target_hook_rate' | 'target_ctr' | 'target_cpl'>>()

  return (data ?? []).map((row) => ({
    creative_id: row.creative_id ?? '—',
    ad_id:       row.ad_id ?? null,
    hook_rate:   row.hook_rate,
    ctr:         row.ctr,
    leads:       row.leads ?? 0,
    spend:       row.spend ?? 0,
    cpl:         row.cpl,
    status:      evaluateHigherIsBetter(row.hook_rate, project?.target_hook_rate ?? null),
  }))
}

// ── Radar de Risco: CPL anomaly data ─────────────────────────

export async function getCplRadar(ownerProjects: string[]): Promise<CplRadarRow[]> {
  const supabase = await createClient()

  if (!ownerProjects.length) return []

  const { data } = await supabase
    .from('vw_cpl_radar')
    .select('*')
    .in('project_id', ownerProjects)
    .order('cpl_pct_diff', { ascending: false, nullsFirst: false })

  return (data ?? []) as CplRadarRow[]
}

// ── Alerts: unread list ───────────────────────────────────────

export async function getAlerts(projectIds: string[], onlyUnread = false) {
  const supabase = await createClient()

  let query = supabase
    .from('alerts')
    .select('*')
    .in('project_id', projectIds)
    .order('created_at', { ascending: false })
    .limit(50)

  if (onlyUnread) query = query.eq('is_read', false)

  const { data } = await query
  return data ?? []
}

// ── Mark alert resolved ───────────────────────────────────────

export async function resolveAlert(alertId: string) {
  const supabase = await createClient()
  await supabase
    .from('alerts')
    .update({ is_resolved: true, resolved_at: new Date().toISOString() })
    .eq('id', alertId)
}
