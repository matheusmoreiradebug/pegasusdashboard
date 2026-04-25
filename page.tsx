// src/app/dashboard/page.tsx
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getCockpitKPIs } from '@/lib/queries'
import { CockpitClient } from '@/components/cockpit/CockpitClient'

export default async function CockpitPage({
  searchParams,
}: {
  searchParams: Promise<{ project?: string; period?: string }>
}) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const params = await searchParams

  // Get projects
  const { data: projects } = await supabase
    .from('projects')
    .select('*')
    .eq('owner_id', user.id)
    .eq('is_active', true)
    .order('created_at', { ascending: false })

  if (!projects?.length) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-3"
           style={{ color: 'var(--muted)' }}>
        <p className="text-[14px]">Nenhum projeto ativo.</p>
        <a href="/dashboard/settings" className="text-[12px]" style={{ color: 'var(--accent-2)' }}>
          → Criar primeiro projeto
        </a>
      </div>
    )
  }

  const activeProject = projects.find((p) => p.id === params.project) ?? projects[0]
  const period = (params.period as 'today' | '7d' | '30d') ?? 'today'

  const { kpis, sparklines } = await getCockpitKPIs(activeProject.id, period)

  return (
    <CockpitClient
      project={activeProject}
      kpis={kpis}
      sparklines={sparklines}
      period={period}
    />
  )
}
