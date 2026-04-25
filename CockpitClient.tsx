'use client'
// src/components/cockpit/CockpitClient.tsx

import { useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { KpiCard } from '@/components/ui/KpiCard'
import { SparkLine } from '@/components/ui/SparkLine'
import { formatCurrency, formatNumber, formatPercent } from '@/lib/utils'
import type { DashboardKPI, Project } from '@/types/database'

// ── Period tabs ───────────────────────────────────────────────

const PERIODS = [
  { key: 'today', label: 'Hoje'       },
  { key: '7d',    label: '7 dias'     },
  { key: '30d',   label: '30 dias'    },
] as const

type Period = typeof PERIODS[number]['key']

// ── Format KPI value by unit ──────────────────────────────────

function formatKpiValue(kpi: DashboardKPI): string {
  if (kpi.value === null) return '—'
  if (kpi.unit === 'currency') return formatCurrency(kpi.value)
  if (kpi.unit === 'percent')  return formatPercent(kpi.value)
  if (kpi.label === 'ROAS')    return `${kpi.value.toFixed(1)}x`
  return formatNumber(kpi.value)
}

function formatKpiTarget(kpi: DashboardKPI): string | undefined {
  if (kpi.target === null) return undefined
  if (kpi.unit === 'currency') return formatCurrency(kpi.target)
  if (kpi.unit === 'percent')  return formatPercent(kpi.target)
  if (kpi.label === 'ROAS')    return `${kpi.target.toFixed(1)}x`
  return formatNumber(kpi.target)
}

// ── Trend label per KPI ───────────────────────────────────────

const TREND_LABELS: Record<string, string> = {
  'Gasto Total': 'vs. período anterior',
  'Leads':       'vs. período anterior',
  'CPL':         'vs. período anterior',
  'ROAS':        'vs. período anterior',
}

// ── Component ─────────────────────────────────────────────────

interface CockpitClientProps {
  project: Project
  kpis: DashboardKPI[]
  sparklines: { spend: number[]; leads: number[]; cpl: number[] }
  period: Period
}

export function CockpitClient({ project, kpis, sparklines, period }: CockpitClientProps) {
  const router = useRouter()
  const [activePeriod, setActivePeriod] = useState<Period>(period)

  function switchPeriod(p: Period) {
    setActivePeriod(p)
    const url = new URL(window.location.href)
    url.searchParams.set('period', p)
    router.push(url.toString())
  }

  return (
    <div className="flex flex-col gap-4">

      {/* Period tabs */}
      <div className="flex border-b" style={{ borderColor: 'var(--border)' }}>
        {PERIODS.map((p) => (
          <button
            key={p.key}
            onClick={() => switchPeriod(p.key)}
            className="px-4 py-2 text-[11px] font-semibold border-b-2 transition-all -mb-px tracking-[0.5px]"
            style={{
              color: activePeriod === p.key ? 'var(--accent-2)' : 'var(--muted)',
              borderColor: activePeriod === p.key ? 'var(--accent-2)' : 'transparent',
              background: 'transparent',
            }}
          >
            {p.label}
          </button>
        ))}

        {/* Project nicho pill */}
        <div className="ml-auto flex items-center">
          <span
            className="text-[10px] font-semibold px-3 py-1 rounded-full border"
            style={{
              background: 'rgba(99,102,241,0.1)',
              borderColor: 'rgba(99,102,241,0.3)',
              color: 'var(--accent-2)',
            }}
          >
            {project.niche}
          </span>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-4 gap-3">
        {kpis.map((kpi, i) => (
          <KpiCard
            key={kpi.label}
            label={kpi.label}
            value={formatKpiValue(kpi)}
            target={formatKpiTarget(kpi)}
            status={kpi.status}
            trend={kpi.trend}
            trendLabel={TREND_LABELS[kpi.label]}
          />
        ))}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-3 gap-3">

        {/* Spend trend */}
        <div className="col-span-2 rounded-xl border p-4" style={{ background: 'var(--bg-card)', borderColor: 'var(--border)' }}>
          <div className="flex items-center justify-between mb-3">
            <p className="text-[9px] tracking-[1.5px] uppercase" style={{ color: 'var(--muted)' }}>
              Gasto × Leads — Tendência
            </p>
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-1.5">
                <div className="w-4 h-px" style={{ background: '#6366F1' }} />
                <span className="text-[10px]" style={{ color: 'var(--muted)' }}>Gasto</span>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="w-4 h-px border-t border-dashed" style={{ borderColor: '#10B981' }} />
                <span className="text-[10px]" style={{ color: 'var(--muted)' }}>Leads</span>
              </div>
            </div>
          </div>
          <TrendChart
            spendData={sparklines.spend}
            leadsData={sparklines.leads}
          />
        </div>

        {/* Metric progress */}
        <div className="rounded-xl border p-4" style={{ background: 'var(--bg-card)', borderColor: 'var(--border)' }}>
          <p className="text-[9px] tracking-[1.5px] uppercase mb-3" style={{ color: 'var(--muted)' }}>
            Métricas do Projeto
          </p>
          <div className="flex flex-col gap-3">
            <MetricBar
              label="CTR"
              value={null}
              target={project.target_ctr}
              format={(v) => formatPercent(v)}
            />
            <MetricBar
              label="Hook Rate"
              value={null}
              target={project.target_hook_rate}
              format={(v) => formatPercent(v)}
            />
            <MetricBar
              label="Orçamento Diário"
              value={kpis[0]?.value}
              target={project.target_daily_budget}
              format={(v) => formatCurrency(v)}
            />
            <div className="pt-1 border-t" style={{ borderColor: 'var(--border)' }}>
              <p className="text-[10px]" style={{ color: 'var(--muted)' }}>Nicho</p>
              <p className="text-[12px] font-semibold mt-0.5" style={{ color: 'var(--accent-2)' }}>
                {project.niche}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

// ── Sub-components ────────────────────────────────────────────

function TrendChart({ spendData, leadsData }: { spendData: number[]; leadsData: number[] }) {
  if (!spendData.length) {
    return (
      <div className="h-24 flex items-center justify-center text-[11px]"
           style={{ color: 'var(--muted)' }}>
        Sem dados para o período selecionado
      </div>
    )
  }

  const allSpend = spendData.length > 0 ? spendData : [0]
  const maxSpend = Math.max(...allSpend)

  return (
    <div className="relative h-24">
      <svg viewBox="0 0 400 96" className="w-full h-full" preserveAspectRatio="none">
        <defs>
          <linearGradient id="grad-spend" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%"   stopColor="#6366F1" stopOpacity="0.25" />
            <stop offset="100%" stopColor="#6366F1" stopOpacity="0"    />
          </linearGradient>
          <linearGradient id="grad-leads" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%"   stopColor="#10B981" stopOpacity="0.2" />
            <stop offset="100%" stopColor="#10B981" stopOpacity="0"   />
          </linearGradient>
        </defs>

        {/* Grid */}
        {[24, 48, 72].map((y) => (
          <line key={y} x1="0" y1={y} x2="400" y2={y}
                stroke="rgba(148,163,184,0.07)" strokeWidth="1" />
        ))}

        {/* Spend path */}
        <SvgPath data={spendData} width={400} height={96} color="#6366F1" gradientId="grad-spend" />

        {/* Leads path (normalized to spend scale) */}
        {leadsData.length > 0 && (
          <SvgPath data={leadsData} width={400} height={96} color="#10B981" gradientId="grad-leads" dashed />
        )}
      </svg>
    </div>
  )
}

function SvgPath({
  data, width, height, color, gradientId, dashed = false,
}: {
  data: number[]
  width: number
  height: number
  color: string
  gradientId: string
  dashed?: boolean
}) {
  if (data.length < 2) return null

  const min = Math.min(...data)
  const max = Math.max(...data)
  const range = max - min || 1
  const pad = 4

  const pts = data.map((v, i) => {
    const x = (i / (data.length - 1)) * width
    const y = pad + (height - pad * 2) - ((v - min) / range) * (height - pad * 2)
    return `${x.toFixed(1)},${y.toFixed(1)}`
  })

  const linePath = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p}`).join(' ')
  const lastPt = pts[pts.length - 1].split(',')
  const firstPt = pts[0].split(',')
  const areaPath = `${linePath} L${lastPt[0]},${height} L${firstPt[0]},${height} Z`

  return (
    <>
      <path d={areaPath} fill={`url(#${gradientId})`} />
      <path
        d={linePath}
        fill="none"
        stroke={color}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray={dashed ? '5,3' : undefined}
      />
    </>
  )
}

function MetricBar({
  label, value, target, format,
}: {
  label: string
  value: number | null
  target: number | null
  format: (v: number) => string
}) {
  const pct = value !== null && target !== null && target > 0
    ? Math.min((value / target) * 100, 100)
    : 0

  const barColor =
    pct >= 100 ? '#10B981' :
    pct >= 70  ? '#F59E0B' : '#6366F1'

  return (
    <div>
      <div className="flex justify-between mb-1">
        <span className="text-[10px]" style={{ color: 'var(--muted)' }}>{label}</span>
        <span className="text-[10px]" style={{ color: 'var(--text)' }}>
          {value !== null ? format(value) : '—'}
          {target !== null && <span style={{ color: 'var(--muted)' }}> / {format(target)}</span>}
        </span>
      </div>
      <div className="h-[3px] rounded-full" style={{ background: 'var(--bg-card2)' }}>
        <div
          className="h-full rounded-full transition-all duration-500"
          style={{ width: `${pct}%`, background: barColor }}
        />
      </div>
    </div>
  )
}
