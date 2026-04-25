'use client'
// src/components/creative/CreativeIntelClient.tsx

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { ChevronUp, ChevronDown, Flame, MousePointerClick, Users, DollarSign } from 'lucide-react'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { SparkLine } from '@/components/ui/SparkLine'
import { formatCurrency, formatPercent, formatNumber } from '@/lib/utils'
import { evaluateHigherIsBetter, evaluateCPL } from '@/lib/metrics'
import type { CreativeRanking, Project } from '@/types/database'

// ── Sort config ───────────────────────────────────────────────

type SortKey = 'hook_rate' | 'ctr' | 'leads' | 'cpl' | 'spend'
type SortDir = 'asc' | 'desc'

const DAYS_OPTIONS = [7, 14, 30] as const

const STATUS_LABELS = {
  on_track: 'Top Performer',
  warning:  'Atenção',
  critical: 'Pausar',
  no_data:  '—',
}

interface CreativeIntelClientProps {
  project: Pick<Project, 'id' | 'name' | 'niche' | 'target_hook_rate' | 'target_ctr' | 'target_cpl'>
  ranking: CreativeRanking[]
  days: number
}

export function CreativeIntelClient({ project, ranking, days }: CreativeIntelClientProps) {
  const router = useRouter()
  const [sortKey, setSortKey] = useState<SortKey>('hook_rate')
  const [sortDir, setSortDir] = useState<SortDir>('desc')

  function handleSort(key: SortKey) {
    if (key === sortKey) {
      setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'))
    } else {
      setSortKey(key)
      setSortDir('desc')
    }
  }

  function switchDays(d: number) {
    const url = new URL(window.location.href)
    url.searchParams.set('days', String(d))
    router.push(url.toString())
  }

  const sorted = [...ranking].sort((a, b) => {
    const av = a[sortKey] ?? (sortDir === 'desc' ? -Infinity : Infinity)
    const bv = b[sortKey] ?? (sortDir === 'desc' ? -Infinity : Infinity)
    return sortDir === 'desc' ? bv - av : av - bv
  })

  const maxHookRate = Math.max(...ranking.map((r) => r.hook_rate ?? 0), 0.001)
  const maxCtr      = Math.max(...ranking.map((r) => r.ctr      ?? 0), 0.001)

  function SortHeader({ col, label }: { col: SortKey; label: string }) {
    const active = sortKey === col
    const Icon = active && sortDir === 'asc' ? ChevronUp : ChevronDown
    return (
      <th
        onClick={() => handleSort(col)}
        className="text-left pb-2 cursor-pointer select-none transition-colors"
        style={{
          color: active ? 'var(--accent-2)' : 'var(--muted)',
          fontSize: 9,
          letterSpacing: '1.5px',
          textTransform: 'uppercase',
          borderBottom: '1px solid var(--border)',
          paddingRight: 12,
        }}
      >
        <span className="flex items-center gap-1">
          {label}
          <Icon size={9} style={{ opacity: active ? 1 : 0.3 }} />
        </span>
      </th>
    )
  }

  return (
    <div className="flex flex-col gap-4">

      {/* Header row */}
      <div className="flex items-center gap-3">
        <div className="flex border rounded-lg overflow-hidden" style={{ borderColor: 'var(--border)' }}>
          {DAYS_OPTIONS.map((d) => (
            <button
              key={d}
              onClick={() => switchDays(d)}
              className="px-3 py-1.5 text-[11px] font-semibold transition-all"
              style={{
                background: days === d ? 'var(--accent)' : 'transparent',
                color:      days === d ? '#fff' : 'var(--muted)',
                borderRight: d !== 30 ? '1px solid var(--border)' : 'none',
              }}
            >
              {d}d
            </button>
          ))}
        </div>

        <span className="text-[10px] px-3 py-1.5 rounded-lg border"
              style={{ background: 'rgba(99,102,241,0.1)', borderColor: 'rgba(99,102,241,0.25)', color: 'var(--accent-2)' }}>
          {project.niche}
        </span>

        <div className="ml-auto flex items-center gap-4 text-[10px]" style={{ color: 'var(--muted)' }}>
          {project.target_hook_rate && (
            <span>
              Meta Hook Rate:{' '}
              <strong style={{ color: 'var(--text)' }}>{formatPercent(project.target_hook_rate)}</strong>
            </span>
          )}
          {project.target_ctr && (
            <span>
              Meta CTR:{' '}
              <strong style={{ color: 'var(--text)' }}>{formatPercent(project.target_ctr)}</strong>
            </span>
          )}
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-4 gap-3">
        <SummaryCard
          icon={Flame}
          label="Melhor Hook Rate"
          value={ranking[0]?.hook_rate !== undefined ? formatPercent(ranking[0].hook_rate) : '—'}
          sub={`AD: ${ranking[0]?.ad_id?.slice(-8) ?? '—'}`}
          color="#6366F1"
        />
        <SummaryCard
          icon={MousePointerClick}
          label="Melhor CTR"
          value={(() => {
            const best = [...ranking].sort((a, b) => (b.ctr ?? 0) - (a.ctr ?? 0))[0]
            return best?.ctr !== undefined ? formatPercent(best.ctr) : '—'
          })()}
          sub="Top CTR criativo"
          color="#10B981"
        />
        <SummaryCard
          icon={Users}
          label="Total de Leads"
          value={formatNumber(ranking.reduce((s, r) => s + r.leads, 0))}
          sub={`${ranking.length} criativos ativos`}
          color="#F59E0B"
        />
        <SummaryCard
          icon={DollarSign}
          label="Melhor CPL"
          value={(() => {
            const best = [...ranking].filter((r) => r.cpl !== null).sort((a, b) => (a.cpl ?? Infinity) - (b.cpl ?? Infinity))[0]
            return best?.cpl !== undefined ? formatCurrency(best.cpl) : '—'
          })()}
          sub="CPL mais baixo"
          color="#EF4444"
        />
      </div>

      {/* Ranking Table */}
      <div className="rounded-xl border" style={{ background: 'var(--bg-card)', borderColor: 'var(--border)' }}>
        <div className="px-5 py-4 border-b" style={{ borderColor: 'var(--border)' }}>
          <p className="text-[9px] tracking-[1.5px] uppercase" style={{ color: 'var(--muted)' }}>
            Ranking de Criativos — Hook Rate & CTR
          </p>
        </div>

        {sorted.length === 0 ? (
          <div className="flex items-center justify-center py-12 text-[12px]" style={{ color: 'var(--muted)' }}>
            Nenhum dado disponível. Sincronize a conta Meta para carregar criativos.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full" style={{ borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ padding: '0 20px' }}>
                  <th className="text-left pb-2 pl-5" style={{ color: 'var(--muted)', fontSize: 9, letterSpacing: '1.5px', textTransform: 'uppercase', borderBottom: '1px solid var(--border)', paddingRight: 12 }}>
                    #
                  </th>
                  <th className="text-left pb-2" style={{ color: 'var(--muted)', fontSize: 9, letterSpacing: '1.5px', textTransform: 'uppercase', borderBottom: '1px solid var(--border)', paddingRight: 12 }}>
                    Criativo
                  </th>
                  <SortHeader col="hook_rate" label="Hook Rate" />
                  <SortHeader col="ctr"       label="CTR"       />
                  <SortHeader col="leads"     label="Leads"     />
                  <SortHeader col="spend"     label="Gasto"     />
                  <SortHeader col="cpl"       label="CPL"       />
                  <th className="text-left pb-2 pr-5" style={{ color: 'var(--muted)', fontSize: 9, letterSpacing: '1.5px', textTransform: 'uppercase', borderBottom: '1px solid var(--border)' }}>
                    Status
                  </th>
                </tr>
              </thead>
              <tbody>
                {sorted.map((row, i) => {
                  const cplStatus = evaluateCPL(row.cpl, project.target_cpl ?? null)
                  return (
                    <tr
                      key={row.creative_id + i}
                      className="transition-colors"
                      style={{ borderBottom: '1px solid rgba(148,163,184,0.05)' }}
                      onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(99,102,241,0.04)')}
                      onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                    >
                      {/* Rank */}
                      <td className="pl-5 py-3" style={{ color: 'var(--muted)', fontSize: 10 }}>
                        {String(i + 1).padStart(2, '0')}
                      </td>

                      {/* Creative ID */}
                      <td className="py-3 pr-3">
                        <p className="text-[12px] font-medium" style={{ color: 'var(--text)' }}>
                          {row.creative_id.length > 20
                            ? `...${row.creative_id.slice(-12)}`
                            : row.creative_id}
                        </p>
                        {row.ad_id && (
                          <p className="text-[9px]" style={{ color: 'var(--muted)' }}>
                            AD: {row.ad_id.slice(-10)}
                          </p>
                        )}
                      </td>

                      {/* Hook Rate with bar */}
                      <td className="py-3 pr-3">
                        <p className="text-[12px] font-bold mb-1"
                           style={{ color: row.status === 'on_track' ? '#34D399' : row.status === 'warning' ? '#FCD34D' : '#FCA5A5' }}>
                          {row.hook_rate !== null ? formatPercent(row.hook_rate) : '—'}
                        </p>
                        <div className="h-[2px] w-16 rounded-full" style={{ background: 'var(--bg-card2)' }}>
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${((row.hook_rate ?? 0) / maxHookRate) * 100}%`,
                              background: row.status === 'on_track' ? '#10B981' : row.status === 'warning' ? '#F59E0B' : '#EF4444',
                            }}
                          />
                        </div>
                      </td>

                      {/* CTR with bar */}
                      <td className="py-3 pr-3">
                        <p className="text-[12px] mb-1" style={{ color: 'var(--text)' }}>
                          {row.ctr !== null ? formatPercent(row.ctr) : '—'}
                        </p>
                        <div className="h-[2px] w-16 rounded-full" style={{ background: 'var(--bg-card2)' }}>
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${((row.ctr ?? 0) / maxCtr) * 100}%`,
                              background: '#6366F1',
                            }}
                          />
                        </div>
                      </td>

                      {/* Leads */}
                      <td className="py-3 pr-3 text-[12px]" style={{ color: 'var(--text)' }}>
                        {formatNumber(row.leads)}
                      </td>

                      {/* Spend */}
                      <td className="py-3 pr-3 text-[12px]" style={{ color: 'var(--text)' }}>
                        {formatCurrency(row.spend)}
                      </td>

                      {/* CPL */}
                      <td className="py-3 pr-3 text-[12px]">
                        <span style={{ color: cplStatus === 'on_track' ? '#34D399' : cplStatus === 'warning' ? '#FCD34D' : '#FCA5A5' }}>
                          {row.cpl !== null ? formatCurrency(row.cpl) : '—'}
                        </span>
                      </td>

                      {/* Status badge */}
                      <td className="py-3 pr-5">
                        <StatusBadge
                          variant={row.status}
                          label={STATUS_LABELS[row.status]}
                        />
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}

// ── Summary card ──────────────────────────────────────────────

function SummaryCard({
  icon: Icon, label, value, sub, color,
}: {
  icon: React.ElementType
  label: string
  value: string
  sub: string
  color: string
}) {
  return (
    <div className="rounded-xl border p-4" style={{ background: 'var(--bg-card)', borderColor: 'var(--border)' }}>
      <div className="flex items-center gap-2 mb-2">
        <div className="w-6 h-6 rounded-md flex items-center justify-center"
             style={{ background: `${color}20` }}>
          <Icon size={12} style={{ color }} />
        </div>
        <p className="text-[9px] tracking-[1px] uppercase" style={{ color: 'var(--muted)' }}>{label}</p>
      </div>
      <p className="text-[20px] font-bold" style={{ color: 'var(--text)' }}>{value}</p>
      <p className="text-[10px] mt-0.5" style={{ color: 'var(--muted)' }}>{sub}</p>
    </div>
  )
}
