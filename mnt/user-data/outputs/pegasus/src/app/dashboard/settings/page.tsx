// src/app/dashboard/settings/page.tsx
import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { ProjectSettingsForm } from '@/components/settings/ProjectSettingsForm'

// ── Server Action ────────────────────────────────────────────

export async function upsertProject(formData: FormData) {
  'use server'

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autenticado' }

  const projectId = formData.get('project_id') as string | null

  const payload = {
    owner_id:             user.id,
    name:                 formData.get('name') as string,
    slug:                 (formData.get('name') as string)
                            .toLowerCase()
                            .replace(/\s+/g, '-')
                            .replace(/[^\w-]/g, ''),
    niche:                formData.get('niche') as string,
    currency:             (formData.get('currency') as string) || 'BRL',
    color_accent:         (formData.get('color_accent') as string) || '#6366F1',
    // Metric targets
    target_cpl:           parseFloat(formData.get('target_cpl') as string) || null,
    target_roas:          parseFloat(formData.get('target_roas') as string) || null,
    target_ctr:           parseFloat(formData.get('target_ctr') as string) / 100 || null,
    target_hook_rate:     parseFloat(formData.get('target_hook_rate') as string) / 100 || null,
    target_daily_budget:  parseFloat(formData.get('target_daily_budget') as string) || null,
    // Alert threshold
    alert_cpl_pct:        parseFloat(formData.get('alert_cpl_pct') as string) || 20,
    // Meta
    meta_ad_account_id:   (formData.get('meta_ad_account_id') as string) || null,
    meta_page_id:         (formData.get('meta_page_id') as string) || null,
  }

  if (projectId) {
    // UPDATE
    const { error } = await supabase
      .from('projects')
      .update(payload)
      .eq('id', projectId)
      .eq('owner_id', user.id)   // RLS double-check

    if (error) return { error: error.message }
  } else {
    // INSERT
    const { data: newProject, error } = await supabase
      .from('projects')
      .insert(payload)
      .select()
      .single()

    if (error) return { error: error.message }

    // If a token was provided, save it
    const accessToken = formData.get('access_token') as string | null
    if (accessToken && newProject) {
      await supabase.from('meta_tokens').upsert({
        project_id:   newProject.id,
        owner_id:     user.id,
        access_token: accessToken,
        token_type:   'USER',
      })
    }
  }

  revalidatePath('/dashboard/settings')
  revalidatePath('/dashboard')
}

// ── Page (RSC) ───────────────────────────────────────────────

export default async function SettingsPage() {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  // Load user's projects (for the project selector in the form)
  const { data: projects } = await supabase
    .from('projects')
    .select('*')
    .eq('owner_id', user.id)
    .order('created_at', { ascending: false })

  // Default to first project
  const activeProject = projects?.[0] ?? null

  // Load token if exists
  const { data: metaToken } = activeProject
    ? await supabase
        .from('meta_tokens')
        .select('app_id, is_valid, expires_at')
        .eq('project_id', activeProject.id)
        .single()
    : { data: null }

  return (
    <ProjectSettingsForm
      project={activeProject}
      metaToken={metaToken}
      action={upsertProject}
    />
  )
}
