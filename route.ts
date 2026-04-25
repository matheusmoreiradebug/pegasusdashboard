// src/app/api/sync/[projectId]/route.ts
// ─────────────────────────────────────────────────────────────
// POST  /api/sync/:projectId  — Manual or cron-triggered Meta sync
// POST  /api/sync/webhook     — Meta Graph API Webhook receiver
// ─────────────────────────────────────────────────────────────

import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { isCplSpiking } from '@/lib/metrics'

interface RouteParams {
  params: Promise<{ projectId: string }>
}

// ── Fetch insights from Meta Graph API ───────────────────────

async function fetchMetaInsights(
  adAccountId: string,
  accessToken: string,
  datePreset: 'today' | 'last_7d' = 'today'
) {
  const fields = [
    'spend',
    'actions',          // includes lead events
    'impressions',
    'clicks',
    'video_3_sec_watched_actions',
    'ad_id',
    'adset_id',
    'campaign_id',
    'date_start',
    'date_stop',
  ].join(',')

  const url = new URL(`https://graph.facebook.com/v19.0/${adAccountId}/insights`)
  url.searchParams.set('fields', fields)
  url.searchParams.set('date_preset', datePreset)
  url.searchParams.set('level', 'ad')
  url.searchParams.set('access_token', accessToken)

  const res = await fetch(url.toString())
  if (!res.ok) {
    const err = await res.json()
    throw new Error(err.error?.message ?? 'Meta API error')
  }
  return res.json()
}

// ── Extract lead count from Meta actions array ────────────────

function extractLeads(actions: Array<{ action_type: string; value: string }> = []): number {
  const leadAction = actions.find(
    (a) => a.action_type === 'lead' || a.action_type === 'onsite_conversion.lead_grouped'
  )
  return leadAction ? parseInt(leadAction.value, 10) : 0
}

// ── POST handler ─────────────────────────────────────────────

export async function POST(req: NextRequest, { params }: RouteParams) {
  const { projectId } = await params
  const supabase = await createClient()

  // Auth check
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  // Load project + token (RLS ensures ownership)
  const { data: project, error: pErr } = await supabase
    .from('projects')
    .select('*, meta_tokens(*)')
    .eq('id', projectId)
    .eq('owner_id', user.id)
    .single()

  if (pErr || !project) {
    return NextResponse.json({ error: 'Project not found' }, { status: 404 })
  }

  const token = project.meta_tokens?.[0]
  if (!token?.access_token || !project.meta_ad_account_id) {
    return NextResponse.json({ error: 'Meta token or ad account not configured' }, { status: 400 })
  }

  try {
    // 1. Fetch today's data from Meta
    const todayData = await fetchMetaInsights(
      project.meta_ad_account_id,
      token.access_token,
      'today'
    )

    // 2. Upsert snapshots
    const snapshots = (todayData.data ?? []).map((row: Record<string, unknown>) => ({
      project_id:    projectId,
      date_start:    row.date_start,
      date_stop:     row.date_stop,
      granularity:   'day',
      spend:         parseFloat((row.spend as string) || '0'),
      leads:         extractLeads(row.actions as Array<{ action_type: string; value: string }>),
      impressions:   parseInt((row.impressions as string) || '0', 10),
      clicks:        parseInt((row.clicks as string) || '0', 10),
      video_3s_views: parseInt(
        ((row.video_3_sec_watched_actions as Array<{ value: string }>)?.[0]?.value || '0'),
        10
      ),
      ad_id:         row.ad_id as string,
      adset_id:      row.adset_id as string,
      campaign_id:   row.campaign_id as string,
      raw_payload:   row,
    }))

    if (snapshots.length > 0) {
      await supabase.from('ad_snapshots').upsert(snapshots, {
        onConflict: 'project_id,date_start,granularity,ad_id',
      })
    }

    // 3. Radar de Risco — check CPL spike
    const { data: radarRow } = await supabase
      .from('vw_cpl_radar')
      .select('*')
      .eq('project_id', projectId)
      .single()

    if (radarRow?.should_alert) {
      // Only fire if no unresolved alert exists in the last 6h
      const { count } = await supabase
        .from('alerts')
        .select('id', { count: 'exact', head: true })
        .eq('project_id', projectId)
        .eq('alert_type', 'cpl_spike')
        .eq('is_resolved', false)
        .gte('created_at', new Date(Date.now() - 6 * 60 * 60 * 1000).toISOString())

      if (!count || count === 0) {
        await supabase.from('alerts').insert({
          project_id:  projectId,
          alert_type:  'cpl_spike',
          severity:    'critical',
          title:       `Pico de CPL detectado — ${project.name}`,
          body:        `CPL 24h: R$${radarRow.cpl_24h?.toFixed(2)} vs. média 7d: R$${radarRow.cpl_7d_avg?.toFixed(2)} (+${radarRow.cpl_pct_diff?.toFixed(1)}%)`,
          metadata: {
            cpl_24h:     radarRow.cpl_24h,
            cpl_7d_avg:  radarRow.cpl_7d_avg,
            pct_diff:    radarRow.cpl_pct_diff,
            threshold:   project.alert_cpl_pct,
          },
        })
      }
    }

    // 4. Update token last_used_at
    await supabase
      .from('meta_tokens')
      .update({ last_used_at: new Date().toISOString() })
      .eq('project_id', projectId)

    return NextResponse.json({
      ok: true,
      synced: snapshots.length,
      alert_fired: radarRow?.should_alert ?? false,
    })
  } catch (err) {
    console.error('[sync] Error:', err)
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Sync failed' },
      { status: 500 }
    )
  }
}

// ── Webhook handler (GET for verification) ────────────────────
// Register this URL in Meta App Dashboard as your webhook endpoint

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const mode      = searchParams.get('hub.mode')
  const token     = searchParams.get('hub.verify_token')
  const challenge = searchParams.get('hub.challenge')

  if (mode === 'subscribe' && token === process.env.META_WEBHOOK_VERIFY_TOKEN) {
    return new NextResponse(challenge, { status: 200 })
  }

  return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
}
