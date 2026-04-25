// src/app/dashboard/radar/page.tsx
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getCplRadar, getAlerts } from '@/lib/queries'
import { RadarClient } from '@/components/radar/RadarClient'
import { resolveAlertAction } from './actions'

export default async function RadarPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: projects } = await supabase
    .from('projects')
    .select('id, name, niche, target_cpl, alert_cpl_pct, color_accent')
    .eq('owner_id', user.id)
    .eq('is_active', true)

  const projectIds = (projects ?? []).map((p) => p.id)

  const [radarRows, alerts] = await Promise.all([
    getCplRadar(projectIds),
    getAlerts(projectIds),
  ])

  return (
    <RadarClient
      radarRows={radarRows}
      alerts={alerts}
      projects={projects ?? []}
      resolveAction={resolveAlertAction}
    />
  )
}
