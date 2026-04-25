// src/components/ui/KpiCard.tsx
import { TrendingUp, TrendingDown, Minus } from 'lucide-react'
import { cn } from '@/lib/utils'
import { STATUS_COLORS } from '@/lib/metrics'
import type { MetricStatus } from '@/types/database'

interface KpiCardProps {
  label: string
  value: string
  target?: string
  status: MetricStatus
  trend?: number       // positive = up, negative = down
  trendLabel?: string  // "vs. ontem", "vs. 7d avg"
  accentColor?: string // override accent bar color
  unit?: string
  className?: string
}

const STATUS_ACCENT: Record<MetricStatus, string> = {
  on_track: 'var(--pg-ok, #10B981)',
  warning:  'var(--pg-warn, #F59E0B)',
  critical: 'var(--pg-crit, #EF4444)',
  no_data:  'rgba(148,163,184,0.2)',
}

export function KpiCard({
  label,
  value,
  target,
  status,
  trend,
  trendLabel,
  className,
}: KpiCardProps) {
  const colors = STATUS_COLORS[status]

  const TrendIcon =
    trend === undefined ? null :
    trend > 0 ? TrendingUp :
    trend < 0 ? TrendingDown : Minus

  // For CPL: up is bad. For Leads/ROAS: up is good.
  // The parent decides trend sign accordingly.
  const trendColor =
    trend === undefined ? 'var(--muted)' :
    trend > 0 ? 'var(--pg-crit, #EF4444)' :
    trend < 0 ? 'var(--pg-ok, #10B981)' : 'var(--muted)'

  return (
    <div
      className={cn('relative rounded-xl border overflow-hidden flex flex-col p-4', className)}
      style={{ background: 'var(--bg-card)', borderColor: 'var(--border)' }}
    >
      {/* Status dot */}
      <div
        className={cn(
          'absolute top-3 right-3 w-2 h-2 rounded-full',
          status === 'critical' && 'pulse-status'
        )}
        style={{ background: STATUS_ACCENT[status] }}
      />

      {/* Label */}
      <p
        className="text-[9px] tracking-[1.5px] uppercase mb-2"
        style={{ color: 'var(--muted)' }}
      >
        {label}
      </p>

      {/* Value */}
      <p
        className="text-[26px] font-bold tracking-tight leading-none mb-1"
        style={{ color: 'var(--text)' }}
      >
        {value}
      </p>

      {/* Target */}
      {target && (
        <p className={cn('text-[10px] mb-2', colors.text)}>
          meta: {target}
          {status === 'on_track' && ' ✓'}
          {status === 'warning'  && ' ⚠'}
          {status === 'critical' && ' ✕'}
        </p>
      )}

      {/* Trend */}
      {trend !== undefined && TrendIcon && (
        <div className="flex items-center gap-1 mt-auto" style={{ color: trendColor }}>
          <TrendIcon size={10} />
          <span className="text-[10px]">
            {trend > 0 ? '+' : ''}{trend.toFixed(1)}%
            {trendLabel && ` ${trendLabel}`}
          </span>
        </div>
      )}

      {/* Bottom accent bar */}
      <div
        className="absolute bottom-0 left-0 right-0 h-[2px]"
        style={{ background: STATUS_ACCENT[status] }}
      />
    </div>
  )
}
