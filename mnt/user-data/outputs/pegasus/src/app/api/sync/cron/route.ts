// src/app/api/sync/cron/route.ts
// ─────────────────────────────────────────────────────────────
// Called by Vercel Cron every 4h
// vercel.json:
//   { "crons": [{ "path": "/api/sync/cron", "schedule": "0 */4 * * *" }] }
// ─────────────────────────────────────────────────────────────

import { NextRequest, NextResponse } from 'next/server'
import { createClient as createServerClient } from '@supabase/supabase-js'
import { isCplSpiking } from '@/lib/metrics'

export const runtime = 'nodejs'
export const maxDuration = 300 // 5 min Vercel limit (Pro plan)

async function fetchInsights(adAccountId: string, accessToken: string) {
  const fields = 'spend,actions,impressions,clicks,video_3_sec_watched_actions,ad_id,adset_id,campaign_id,date_start,date_stop'
  const url = `https://graph.facebook.com/v19.0/${adAccountId}/insights?fields=${fields}&date_preset=yesterday&level=ad&access_token=${accessToken}`
  const res = await fetch(url)
  if (!res.ok) throw new Error(`Meta API error: ${res.status}`)
  return res.json()
}

function extractLeads(actions: Array<{ action_type: string; value: string }> = []) {
  return parseInt(
    actions.find((a) => a.action_type === 'lead' || a.action_type === 'onsite_conversion.lead_grouped')?.value ?? '0',
    10
  )
}

export async function GET(req: NextRequest) {
  // Verify cron secret to prevent unauthorized invocations
  const authHeader = req.headers.get('authorization')
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  // Use service role for cron (bypasses RLS intentionally for system jobs)
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false } }
  )

  // Fetch all active projects with valid tokens
  const { data: tokens } = await supabase
    .from('meta_tokens')
    .select('project_id, access_token, projects(id, name, meta_ad_account_id, target_cpl, alert_cpl_pct)')
    .eq('is_valid', true)

  if (!tokens?.length) {
    return NextResponse.json({ ok: true, synced: 0, message: 'No active tokens' })
  }

  const results: Array<{ project_id: string; synced: number; alert?: boolean; error?: string }> = []

  for (const tokenRow of tokens) {
    const project = tokenRow.projects as any
    if (!project?.meta_ad_account_id) continue

    try {
      const data = await fetchInsights(project.meta_ad_account_id, tokenRow.access_token)

      const snapshots = (data.data ?? []).map((row: Record<string, unknown>) => ({
        project_id:    tokenRow.project_id,
        date_start:    row.date_start,
        date_stop:     row.date_stop,
        granularity:   'day',
        spend:         parseFloat((row.spend as string) || '0'),
        leads:         extractLeads(row.actions as any),
        impressions:   parseInt((row.impressions as string) || '0', 10),
        clicks:        parseInt((row.clicks as string) || '0', 10),
        video_3s_views: parseInt(((row.video_3_sec_watched_actions as any)?.[0]?.value || '0'), 10),
        ad_id:         row.ad_id,
        adset_id:      row.adset_id,
        campaign_id:   row.campaign_id,
        raw_payload:   row,
      }))

      if (snapshots.length) {
        await supabase.from('ad_snapshots').upsert(snapshots, {
          onConflict: 'project_id,date_start,granularity,ad_id',
        })
      }

      // Radar de Risco check
      const { data: radarRow } = await supabase
        .from('vw_cpl_radar')
        .select('*')
        .eq('project_id', tokenRow.project_id)
        .single()

      let alertFired = false
      if (radarRow?.should_alert) {
        const { count } = await supabase
          .from('alerts')
          .select('id', { count: 'exact', head: true })
          .eq('project_id', tokenRow.project_id)
          .eq('alert_type', 'cpl_spike')
          .eq('is_resolved', false)
          .gte('created_at', new Date(Date.now() - 6 * 60 * 60 * 1000).toISOString())

        if (!count) {
          await supabase.from('alerts').insert({
            project_id:  tokenRow.project_id,
            alert_type:  'cpl_spike',
            severity:    'critical',
            title:       `Pico de CPL — ${project.name}`,
            body:        `CPL 24h: R$${radarRow.cpl_24h?.toFixed(2)} vs. média 7d: R$${radarRow.cpl_7d_avg?.toFixed(2)} (+${radarRow.cpl_pct_diff?.toFixed(1)}%)`,
            metadata: {
              cpl_24h: radarRow.cpl_24h, cpl_7d_avg: radarRow.cpl_7d_avg,
              pct_diff: radarRow.cpl_pct_diff, threshold: project.alert_cpl_pct,
            },
          })
          alertFired = true
        }
      }

      // Update token last_used_at
      await supabase.from('meta_tokens')
        .update({ last_used_at: new Date().toISOString() })
        .eq('project_id', tokenRow.project_id)

      results.push({ project_id: tokenRow.project_id, synced: snapshots.length, alert: alertFired })
    } catch (err) {
      console.error(`[cron] Project ${tokenRow.project_id} failed:`, err)
      results.push({
        project_id: tokenRow.project_id,
        synced: 0,
        error: err instanceof Error ? err.message : 'Unknown error',
      })

      // Mark token invalid if Meta auth error
      if (err instanceof Error && err.message.includes('190')) {
        await supabase.from('meta_tokens')
          .update({ is_valid: false })
          .eq('project_id', tokenRow.project_id)
      }
    }
  }

  return NextResponse.json({
    ok: true,
    processed: results.length,
    alerts_fired: results.filter((r) => r.alert).length,
    errors: results.filter((r) => r.error).length,
    results,
  })
}
