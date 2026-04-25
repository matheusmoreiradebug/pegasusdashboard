'use server'
// src/app/dashboard/radar/actions.ts

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'

export async function resolveAlertAction(alertId: string) {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autenticado' }

  // Verify ownership via project join (RLS also enforces this)
  const { error } = await supabase
    .from('alerts')
    .update({
      is_resolved: true,
      is_read:     true,
      resolved_at: new Date().toISOString(),
    })
    .eq('id', alertId)

  if (error) return { error: error.message }

  revalidatePath('/dashboard/radar')
  revalidatePath('/dashboard')
  return { ok: true }
}

export async function markAllReadAction(projectId: string) {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autenticado' }

  await supabase
    .from('alerts')
    .update({ is_read: true })
    .eq('project_id', projectId)
    .eq('is_read', false)

  revalidatePath('/dashboard/radar')
  revalidatePath('/dashboard')
  return { ok: true }
}
