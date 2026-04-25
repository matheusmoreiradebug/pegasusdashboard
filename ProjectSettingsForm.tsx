'use client'
// src/components/settings/ProjectSettingsForm.tsx

import { useState, useTransition } from 'react'
import { Save, CheckCircle, AlertTriangle, Wifi, Target, Shield } from 'lucide-react'
import type { Project } from '@/types/database'
import { cn } from '@/lib/utils'

// ── Types ────────────────────────────────────────────────────

interface MetaTokenInfo {
  app_id: string | null
  is_valid: boolean
  expires_at: string | null
}

interface ProjectSettingsFormProps {
  project: Project | null
  metaToken: MetaTokenInfo | null
  action: (formData: FormData) => Promise<{ error?: string } | void>
}

// ── Sub-components ───────────────────────────────────────────

function SectionHeader({ icon: Icon, label }: { icon: React.ElementType; label: string }) {
  return (
    <div className="flex items-center gap-2 pb-2 mb-4 border-b"
         style={{ borderColor: 'rgba(99,102,241,0.2)' }}>
      <Icon size={12} style={{ color: 'var(--accent-2)' }} />
      <p className="text-[9px] tracking-[2px] uppercase font-bold" style={{ color: 'var(--accent-2)' }}>
        {label}
      </p>
    </div>
  )
}

function FormField({
  label,
  hint,
  children,
  full = false,
}: {
  label: string
  hint?: string
  children: React.ReactNode
  full?: boolean
}) {
  return (
    <div className={cn('flex flex-col gap-1', full && 'col-span-2')}>
      <label className="text-[10px] tracking-[0.5px]" style={{ color: 'var(--muted)' }}>
        {label}
      </label>
      {children}
      {hint && (
        <p className="text-[10px]" style={{ color: 'var(--muted)', opacity: 0.7 }}>
          {hint}
        </p>
      )}
    </div>
  )
}

function FormInput({ highlighted = false, ...props }: React.InputHTMLAttributes<HTMLInputElement> & { highlighted?: boolean }) {
  return (
    <input
      {...props}
      className={cn(
        'w-full px-3 py-1.5 rounded-md text-[12px] outline-none border transition-all font-mono',
        highlighted ? 'border-[rgba(99,102,241,0.4)] bg-[rgba(99,102,241,0.05)]' : 'border-[var(--border-2)]'
      )}
      style={{ background: highlighted ? 'rgba(99,102,241,0.05)' : 'var(--bg-card2)', color: 'var(--text)', ...props.style }}
    />
  )
}

// ── Main Form ────────────────────────────────────────────────

const TABS = ['Identidade', 'Metas & Thresholds', 'Integração Meta'] as const
type Tab = typeof TABS[number]

export function ProjectSettingsForm({ project, metaToken, action }: ProjectSettingsFormProps) {
  const [activeTab, setActiveTab] = useState<Tab>('Identidade')
  const [isPending, startTransition] = useTransition()
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [cplThreshold, setCplThreshold] = useState(project?.alert_cpl_pct ?? 20)

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    setError(null)

    startTransition(async () => {
      const result = await action(fd)
      if (result?.error) {
        setError(result.error)
      } else {
        setSaved(true)
        setTimeout(() => setSaved(false), 3000)
      }
    })
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">

      {/* Tabs */}
      <div className="flex border-b" style={{ borderColor: 'var(--border)' }}>
        {TABS.map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setActiveTab(tab)}
            className="px-4 py-2 text-[11px] font-semibold border-b-2 transition-all -mb-px tracking-[0.5px]"
            style={{
              color: activeTab === tab ? 'var(--accent-2)' : 'var(--muted)',
              borderColor: activeTab === tab ? 'var(--accent-2)' : 'transparent',
              background: 'transparent',
            }}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Hidden fields */}
      {project?.id && <input type="hidden" name="project_id" value={project.id} />}

      {/* ── CARD ────────────────────────────────────────────── */}
      <div className="rounded-xl border p-5"
           style={{ background: 'var(--bg-card)', borderColor: 'var(--border)' }}>

        {/* ─── TAB 1: IDENTIDADE ─────────────────────────── */}
        {activeTab === 'Identidade' && (
          <div>
            <SectionHeader icon={Target} label="Identidade do Projeto" />
            <div className="grid grid-cols-2 gap-3">
              <FormField label="Nome do Projeto">
                <FormInput name="name" type="text" defaultValue={project?.name ?? ''} required placeholder="Ex: Modular Design Co." />
              </FormField>

              <FormField label="Nicho de Mercado"
                hint="Define benchmarks e alertas específicos para o segmento">
                <FormInput name="niche" type="text" defaultValue={project?.niche ?? ''} required
                  placeholder="Ex: Móveis Modulados, Planejados..." highlighted />
              </FormField>

              <FormField label="Moeda">
                <FormInput name="currency" type="text" defaultValue={project?.currency ?? 'BRL'} />
              </FormField>

              <FormField label="Cor de destaque (hex)">
                <div className="flex items-center gap-2">
                  <input type="color" name="color_accent" defaultValue={project?.color_accent ?? '#6366F1'}
                    className="w-8 h-8 rounded cursor-pointer border-0 bg-transparent" />
                  <FormInput name="color_accent_text" type="text" defaultValue={project?.color_accent ?? '#6366F1'}
                    placeholder="#6366F1" style={{ flex: 1 }} />
                </div>
              </FormField>
            </div>
          </div>
        )}

        {/* ─── TAB 2: METAS & THRESHOLDS ─────────────────── */}
        {activeTab === 'Metas & Thresholds' && (
          <div className="space-y-6">
            <div>
              <SectionHeader icon={Target} label="Metas de Performance — O Cérebro" />
              <div className="grid grid-cols-2 gap-3">
                <FormField label="Meta de CPL (R$)" hint="Custo por Lead alvo para este nicho">
                  <FormInput name="target_cpl" type="number" step="0.10" min="0"
                    defaultValue={project?.target_cpl ?? ''} placeholder="Ex: 3.50" highlighted />
                </FormField>

                <FormField label="Meta de ROAS">
                  <FormInput name="target_roas" type="number" step="0.1" min="0"
                    defaultValue={project?.target_roas ?? ''} placeholder="Ex: 3.5" />
                </FormField>

                <FormField label="Meta de CTR (%)" hint="Valor em percentual, ex: 2.0 = 2%">
                  <FormInput name="target_ctr" type="number" step="0.1" min="0" max="100"
                    defaultValue={project?.target_ctr ? project.target_ctr * 100 : ''}
                    placeholder="Ex: 2.0" />
                </FormField>

                <FormField label="Meta de Hook Rate (%)" hint="3s views / Impressões × 100">
                  <FormInput name="target_hook_rate" type="number" step="0.5" min="0" max="100"
                    defaultValue={project?.target_hook_rate ? project.target_hook_rate * 100 : ''}
                    placeholder="Ex: 22.0" />
                </FormField>

                <FormField label="Orçamento Diário (R$)">
                  <FormInput name="target_daily_budget" type="number" step="100" min="0"
                    defaultValue={project?.target_daily_budget ?? ''} placeholder="Ex: 6000" />
                </FormField>
              </div>
            </div>

            <div>
              <SectionHeader icon={Shield} label="Radar de Risco — Threshold de Alerta" />
              <div className="rounded-lg border p-4"
                   style={{ background: 'var(--bg-card2)', borderColor: 'var(--border)' }}>
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1">
                    <p className="text-[12px] font-semibold mb-1" style={{ color: 'var(--text)' }}>
                      Pico de CPL — 24h vs. média 7 dias
                    </p>
                    <p className="text-[10px]" style={{ color: 'var(--muted)' }}>
                      Dispara alerta crítico se o CPL das últimas 24h superar{' '}
                      <strong style={{ color: 'var(--accent-2)' }}>{cplThreshold}%</strong>{' '}
                      acima da média dos últimos 7 dias
                    </p>
                  </div>
                  <div className="flex flex-col items-center gap-1">
                    <input
                      name="alert_cpl_pct"
                      type="range"
                      min="5" max="100" step="5"
                      value={cplThreshold}
                      onChange={(e) => setCplThreshold(Number(e.target.value))}
                      className="w-28"
                    />
                    <div className="text-center px-3 py-1 rounded-md text-[14px] font-bold border"
                         style={{ background: 'var(--bg-primary)', borderColor: 'var(--border-2)', color: 'var(--accent-2)', minWidth: 56 }}>
                      {cplThreshold}%
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ─── TAB 3: META API ───────────────────────────── */}
        {activeTab === 'Integração Meta' && (
          <div>
            <SectionHeader icon={Wifi} label="Meta Graph API" />
            <div className="grid grid-cols-2 gap-3">
              <FormField label="ID da Conta de Anúncios">
                <FormInput name="meta_ad_account_id" type="text"
                  defaultValue={project?.meta_ad_account_id ?? ''}
                  placeholder="act_XXXXXXXXXX" />
              </FormField>

              <FormField label="ID da Página">
                <FormInput name="meta_page_id" type="text"
                  defaultValue={project?.meta_page_id ?? ''}
                  placeholder="123456789" />
              </FormField>

              <FormField label="Access Token" hint="Salvo e criptografado via Supabase Vault. Nunca exposto no cliente." full>
                <FormInput name="access_token" type="password"
                  placeholder="EAAxxxxxxxxxxxxx..."
                  autoComplete="off" />
              </FormField>
            </div>

            {metaToken && (
              <div className="mt-4 flex items-center gap-2 text-[11px] px-3 py-2 rounded-md border"
                   style={{
                     background: metaToken.is_valid ? 'rgba(16,185,129,0.08)' : 'rgba(239,68,68,0.08)',
                     borderColor: metaToken.is_valid ? 'rgba(16,185,129,0.25)' : 'rgba(239,68,68,0.25)',
                     color: metaToken.is_valid ? '#34D399' : '#FCA5A5',
                   }}>
                {metaToken.is_valid ? <CheckCircle size={12} /> : <AlertTriangle size={12} />}
                {metaToken.is_valid
                  ? `Token ativo${metaToken.expires_at ? ` · Expira em ${new Date(metaToken.expires_at).toLocaleDateString('pt-BR')}` : ''}`
                  : 'Token inválido ou expirado — insira um novo token acima'}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Save bar */}
      <div className="flex items-center justify-end gap-3 pt-1">
        {error && (
          <p className="text-[11px] flex items-center gap-1.5 mr-auto" style={{ color: 'var(--status-crit)' }}>
            <AlertTriangle size={12} /> {error}
          </p>
        )}
        {saved && (
          <p className="text-[11px] flex items-center gap-1.5 mr-auto" style={{ color: 'var(--status-ok)' }}>
            <CheckCircle size={12} /> Configurações salvas com sucesso
          </p>
        )}
        <button
          type="reset"
          className="px-4 py-2 rounded-md text-[11px] font-semibold border transition-all"
          style={{ borderColor: 'var(--border-2)', color: 'var(--muted)', background: 'transparent' }}
        >
          Cancelar
        </button>
        <button
          type="submit"
          disabled={isPending}
          className="flex items-center gap-1.5 px-4 py-2 rounded-md text-[11px] font-semibold border transition-all disabled:opacity-60"
          style={{ background: 'var(--accent)', borderColor: 'var(--accent)', color: '#fff' }}
        >
          <Save size={12} />
          {isPending ? 'Salvando...' : project?.id ? 'Salvar Alterações' : 'Criar Projeto'}
        </button>
      </div>
    </form>
  )
}
