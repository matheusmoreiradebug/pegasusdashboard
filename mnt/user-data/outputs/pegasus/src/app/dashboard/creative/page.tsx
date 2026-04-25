// src/app/dashboard/creative/page.tsx
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getCreativeRanking } from '@/lib/queries'
import { CreativeIntelClient } from '@/components/creative/CreativeIntelClient'

export default async function CreativePage({
  searchParams,
}: {
  searchParams: Promise<{ project?: string; days?: string }>
}) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const params = await searchParams

  const { data: projects } = await supabase
    .from('projects')
    .select('id, name, niche, target_hook_rate, target_ctr, target_cpl')
    .eq('owner_id', user.id)
    .eq('is_active', true)
    .order('created_at', { ascending: false })

  if (!projects?.length) {
    return (
      <div className="flex items-center justify-center h-full text-[12px]" style={{ color: 'var(--muted)' }}>
        Nenhum projeto configurado.
      </div>
    )
  }

  const activeProject = projects.find((p) => p.id === params.project) ?? projects[0]
  const days = parseInt(params.days ?? '7', 10)

  const ranking = await getCreativeRanking(activeProject.id, days)

  return (
    <CreativeIntelClient
      project={activeProject as any}
      ranking={ranking}
      days={days}
    />
  )
}
