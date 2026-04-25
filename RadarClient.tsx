'use client'
// src/components/radar/RadarClient.tsx

import { useState, useTransition } from 'react'
import { AlertTriangle, CheckCircle, ShieldAlert, Clock, TrendingUp, Zap, X } from 'lucide-react'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { formatCurrency, formatRelativeTime } from '@/lib/utils'
import type { CplRadarRow, Alert } from '@/types/database'

interface RadarProject {
  id: string
  name: string
  niche: string
  target_cpl: number | null
  alert_cpl_pct: number
  color_accent: string
}

interface RadarClientProps {
  radarRows: CplRadarRow[]
  alerts: Alert[]
  projects: RadarProject[]
  resolveAction: (alertId: string) => Promise<{ ok?: boolean; error?: string }>
}

// ── Severity config ───────────────────────────────────────────

const SEVERITY_CONFIG = {
  critical: {
    icon: ShieldAlert,
    dotColor: '#EF4444',
    bg: 'rgba(239,68,68,0.06)',
    border: 'rgba(239,68,68,0.2)',
    text: '#FCA5A5',
    label: 'Crítico',
  },
  warning: {
    icon: AlertTriangle,
    dotColor: '#F59E0B',
    bg: 'rgba(245,158,11,0.06)',
    border: 'rgba(245,158,11,0.2)',
    text: '#FCD34D',
    label: 'Atenção',
  },
  info: {
    icon: Zap,
    dotColor: '#6366F1',
    bg: 'rgba(99,102,241,0.06)',
    border: 'rgba(99,102,241,0.2)',
    text: '#A5B4FC',
    label: 'Info',
  },
} as const

type Severity = keyof typeof SEVERITY_CONFIG

// ── Component ─────────────────────────────────────────────────

export function RadarClient({ radarRows, alerts, projects, resolveAction }: RadarClientProps) {
  const [resolvedIds, setResolvedIds] = useState<Set<string>>(new Set())
  const [isPending, startTransition] = useTransition()
  const [filter, setFilter] = useState<'all' | 'unresolved'>('unresolved')

  const activeAlerts  = alerts.filter((a) => !a.is_resolved && !resolvedIds.has(a.id))
  const allVisible    = filter === 'all'
    ? alerts.filter((a) => !resolvedIds.has(a.id))
    : activeAlerts

  const criticalCount = activeAlerts.filter((a) => a.severity === 'critical').length
  const warningCount  = activeAlerts.filter((a) => a.severity === 'warning').length

  function handleResolve(alertId: string) {
    setResolvedIds((prev) => new Set(prev).add(alertId))
    startTransition(async () => {
      await resolveAction(alertId)
    })
  }

  return (
    <div className="flex flex-col gap-4">

      {/* Status banner */}
      {activeAlerts.length > 0 ? (
        <div
          className="flex items-center gap-3 px-4 py-2.5 rounded-xl border"
          style={{
            background: 'rgba(239,68,68,0.06)',
            borderColor: 'rgba(239,68,68,0.2)',
          }}
        >
          <div
            className="w-2 h-2 rounded-full flex-shrink-0 pulse-status"
            style={{ background: '#EF4444' }}
          />
          <p className="text-[11px] font-bold" style={{ color: '#FCA5A5' }}>
            RADAR ATIVO
          </p>
          <span className="text-[11px]" style={{ color: 'var(--muted)' }}>
            —{' '}
            {criticalCount > 0 && (
              <span style={{ color: '#FCA5A5' }}>{criticalCount} crítico{criticalCount > 1 ? 's' : ''}</span>
            )}
            {criticalCount > 0 && warningCount > 0 && ', '}
            {warningCount > 0 && (
              <span style={{ color: '#FCD34D' }}>{warningCount} aviso{warningCount > 1 ? 's' : ''}</span>
            )}
            {' '}detectados
          </span>
        </div>
      ) : (
        <div
          className="flex items-center gap-3 px-4 py-2.5 rounded-xl border"
          style={{ background: 'rgba(16,185,129,0.06)', borderColor: 'rgba(16,185,129,0.2)' }}
        >
          <CheckCircle size={14} style={{ color: '#34D399' }} />
          <p className="text-[11px] font-semibold" style={{ color: '#34D399' }}>
            Tudo certo — Nenhuma anomalia detectada nas últimas 24h
          </p>
        </div>
      )}

      {/* CPL Radar table */}
      <div className="rounded-xl border" style={{ background: 'var(--bg-card)', borderColor: 'var(--border)' }}>
        <div className="flex items-center justify-between px-5 py-4 border-b" style={{ borderColor: 'var(--border)' }}>
          <p className="text-[9px] tracking-[1.5px] uppercase" style={{ color: 'var(--muted)' }}>
            Monitor CPL — 24h vs. Média 7 Dias
          </p>
          <p className="text-[10px]" style={{ color: 'var(--muted)' }}>
            Atualizado automaticamente após cada sync
          </p>
        </div>

        {radarRows.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-10 gap-2">
            <p className="text-[12px]" style={{ color: 'var(--muted)' }}>
              Sem dados de CPL. Sincronize as contas Meta para ativar o Radar.
            </p>
          </div>
        ) : (
          <table className="w-full" style={{ borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                {['Projeto', 'Nicho', 'CPL 24h', 'CPL 7d avg', 'Variação', 'Meta CPL', 'Threshold', 'Status'].map((h) => (
                  <th
                    key={h}
                    className="text-left px-5 pb-3 pt-1"
                    style={{
                      color: 'var(--muted)',
                      fontSize: 9,
                      letterSpacing: '1.5px',
                      textTransform: 'uppercase',
                      borderBottom: '1px solid var(--border)',
                    }}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {radarRows.map((row) => {
                const project = projects.find((p) => p.id === row.project_id)
                const pctDiff = row.cpl_pct_diff ?? 0
                const status = row.should_alert
                  ? pctDiff > (row.alert_cpl_pct * 1.5) ? 'critical' : 'warning'
                  : 'on_track'

                return (
                  <tr
                    key={row.project_id}
                    style={{ borderBottom: '1px solid rgba(148,163,184,0.05)' }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(99,102,241,0.03)')}
                    onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                  >
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-2">
                        <div
                          className="w-2 h-2 rounded-full flex-shrink-0"
                          style={{ background: project?.color_accent ?? '#6366F1' }}
                        />
                        <p className="text-[12px] font-medium" style={{ color: 'var(--text)' }}>
                          {row.project_name}
                        </p>
                      </div>
                    </td>

                    <td className="px-5 py-3 text-[11px]" style={{ color: 'var(--accent-2)' }}>
                      {project?.niche ?? '—'}
                    </td>

                    <td className="px-5 py-3 text-[12px] font-bold"
                        style={{ color: row.should_alert ? '#FCA5A5' : 'var(--text)' }}>
                      {row.cpl_24h !== null ? formatCurrency(row.cpl_24h) : '—'}
                    </td>

                    <td className="px-5 py-3 text-[12px]" style={{ color: 'var(--muted)' }}>
                      {row.cpl_7d_avg !== null ? formatCurrency(row.cpl_7d_avg) : '—'}
                    </td>

                    <td className="px-5 py-3">
                      {row.cpl_pct_diff !== null ? (
                        <span
                          className="inline-flex items-center gap-1 text-[11px] font-bold"
                          style={{ color: row.should_alert ? '#FCA5A5' : '#34D399' }}
                        >
                          <TrendingUp size={10} />
                          {row.cpl_pct_diff > 0 ? '+' : ''}{row.cpl_pct_diff.toFixed(1)}%
                        </span>
                      ) : '—'}
                    </td>

                    <td className="px-5 py-3 text-[12px]" style={{ color: 'var(--muted)' }}>
                      {row.target_cpl !== null ? formatCurrency(row.target_cpl) : '—'}
                    </td>

                    <td className="px-5 py-3 text-[12px]" style={{ color: 'var(--muted)' }}>
                      +{row.alert_cpl_pct}%
                    </td>

                    <td className="px-5 py-3">
                      <StatusBadge
                        variant={status === 'on_track' ? 'on_track' : status}
                        label={status === 'on_track' ? 'Normal' : status === 'warning' ? 'Atenção' : 'Crítico'}
                      />
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Alerts list */}
      <div className="rounded-xl border" style={{ background: 'var(--bg-card)', borderColor: 'var(--border)' }}>
        <div className="flex items-center justify-between px-5 py-4 border-b" style={{ borderColor: 'var(--border)' }}>
          <p className="text-[9px] tracking-[1.5px] uppercase" style={{ color: 'var(--muted)' }}>
            Histórico de Alertas
          </p>
          <div className="flex items-center gap-2">
            {['unresolved', 'all'].map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f as any)}
                className="px-3 py-1 rounded-md text-[10px] font-semibold transition-all border"
                style={{
                  background: filter === f ? 'rgba(99,102,241,0.15)' : 'transparent',
                  borderColor: filter === f ? 'rgba(99,102,241,0.3)' : 'var(--border)',
                  color: filter === f ? 'var(--accent-2)' : 'var(--muted)',
                }}
              >
                {f === 'unresolved' ? 'Ativos' : 'Todos'}
              </button>
            ))}
          </div>
        </div>

        <div className="divide-y" style={{ '--tw-divide-opacity': 1 } as any}>
          {allVisible.length === 0 ? (
            <div className="flex items-center justify-center py-8 text-[12px]" style={{ color: 'var(--muted)' }}>
              {filter === 'unresolved' ? 'Nenhum alerta ativo no momento.' : 'Nenhum alerta registrado.'}
            </div>
          ) : (
            allVisible.map((alert) => {
              const cfg = SEVERITY_CONFIG[alert.severity as Severity] ?? SEVERITY_CONFIG.info
              const Icon = cfg.icon
              const isResolved = alert.is_resolved

              return (
                <div
                  key={alert.id}
                  className="flex items-start gap-3 px-5 py-4 transition-all"
                  style={{
                    background: isResolved ? 'transparent' : cfg.bg,
                    opacity: isResolved ? 0.5 : 1,
                    borderBottom: '1px solid rgba(148,163,184,0.05)',
                  }}
                >
                  {/* Dot / icon */}
                  <div className="mt-0.5 flex-shrink-0">
                    <div
                      className={`w-2 h-2 rounded-full ${!isResolved && alert.severity === 'critical' ? 'pulse-status' : ''}`}
                      style={{ background: cfg.dotColor }}
                    />
                  </div>

                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    <p className="text-[12px] font-semibold mb-0.5" style={{ color: 'var(--text)' }}>
                      {alert.title}
                    </p>
                    {alert.body && (
                      <p className="text-[11px]" style={{ color: 'var(--muted)' }}>
                        {alert.body}
                      </p>
                    )}
                    <div className="flex items-center gap-2 mt-1.5">
                      <StatusBadge variant={alert.severity as any} label={cfg.label} />
                      <span className="flex items-center gap-1 text-[10px]" style={{ color: 'var(--muted)' }}>
                        <Clock size={9} />
                        {formatRelativeTime(alert.created_at)}
                      </span>
                      {isResolved && (
                        <span className="flex items-center gap-1 text-[10px]" style={{ color: '#34D399' }}>
                          <CheckCircle size={9} />
                          Resolvido
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Resolve button */}
                  {!isResolved && (
                    <button
                      onClick={() => handleResolve(alert.id)}
                      disabled={isPending}
                      className="flex-shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[10px] font-semibold border transition-all disabled:opacity-50"
                      style={{
                        borderColor: 'var(--border-2)',
                        color: 'var(--muted)',
                        background: 'transparent',
                      }}
                    >
                      <X size={10} />
                      Resolver
                    </button>
                  )}
                </div>
              )
            })
          )}
        </div>
      </div>
    </div>
  )
}
