// src/lib/metrics.ts
// ─────────────────────────────────────────────────────────────
// Pegasus – Metric evaluation helpers (O Cérebro)
// ─────────────────────────────────────────────────────────────

import type { MetricStatus, DashboardKPI } from '@/types/database'

/**
 * Evaluate CPL status relative to a target.
 * CPL is a "lower is better" metric.
 */
export function evaluateCPL(
  actual: number | null,
  target: number | null
): MetricStatus {
  if (actual === null || target === null) return 'no_data'
  const ratio = actual / target
  if (ratio <= 1.0) return 'on_track'
  if (ratio <= 1.2) return 'warning'
  return 'critical'
}

/**
 * Evaluate CTR / Hook Rate / ROAS status (higher is better).
 */
export function evaluateHigherIsBetter(
  actual: number | null,
  target: number | null
): MetricStatus {
  if (actual === null || target === null) return 'no_data'
  const ratio = actual / target
  if (ratio >= 1.0) return 'on_track'
  if (ratio >= 0.8) return 'warning'
  return 'critical'
}

/**
 * Radar de Risco: check if 24h CPL is >N% above 7-day average.
 */
export function isCplSpiking(
  cpl24h: number | null,
  cpl7dAvg: number | null,
  thresholdPct: number = 20
): boolean {
  if (!cpl24h || !cpl7dAvg || cpl7dAvg === 0) return false
  const pctDiff = ((cpl24h - cpl7dAvg) / cpl7dAvg) * 100
  return pctDiff > thresholdPct
}

/**
 * Format a number as BRL currency.
 */
export function formatCurrency(
  value: number | null,
  currency: string = 'BRL'
): string {
  if (value === null) return '—'
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
  }).format(value)
}

/**
 * Format a number as percentage.
 */
export function formatPercent(value: number | null, decimals: number = 2): string {
  if (value === null) return '—'
  return `${(value * 100).toFixed(decimals)}%`
}

/**
 * Map a MetricStatus to Tailwind color classes (text + border).
 */
export const STATUS_COLORS: Record<MetricStatus, { text: string; bg: string; border: string; dot: string }> = {
  on_track: {
    text: 'text-emerald-400',
    bg: 'bg-emerald-400/10',
    border: 'border-emerald-400/30',
    dot: 'bg-emerald-400',
  },
  warning: {
    text: 'text-amber-400',
    bg: 'bg-amber-400/10',
    border: 'border-amber-400/30',
    dot: 'bg-amber-400',
  },
  critical: {
    text: 'text-red-400',
    bg: 'bg-red-400/10',
    border: 'border-red-400/30',
    dot: 'bg-red-400',
  },
  no_data: {
    text: 'text-slate-500',
    bg: 'bg-slate-500/10',
    border: 'border-slate-500/30',
    dot: 'bg-slate-500',
  },
}

/**
 * Build KPI objects for the Dashboard cockpit.
 */
export function buildCockpitKPIs(
  data: {
    spend: number | null
    leads: number | null
    cpl: number | null
    roas: number | null
  },
  project: {
    target_cpl: number | null
    target_roas: number | null
    currency: string
  }
): DashboardKPI[] {
  return [
    {
      label: 'Gasto Total',
      value: data.spend,
      target: null,
      status: 'no_data',
      unit: 'currency',
    },
    {
      label: 'Leads',
      value: data.leads,
      target: null,
      status: 'no_data',
      unit: 'number',
    },
    {
      label: 'CPL',
      value: data.cpl,
      target: project.target_cpl,
      status: evaluateCPL(data.cpl, project.target_cpl),
      unit: 'currency',
    },
    {
      label: 'ROAS',
      value: data.roas,
      target: project.target_roas,
      status: evaluateHigherIsBetter(data.roas, project.target_roas),
      unit: 'number',
    },
  ]
}
