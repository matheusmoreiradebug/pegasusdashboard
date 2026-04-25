// src/components/ui/StatusBadge.tsx
import { cn } from '@/lib/utils'
import type { MetricStatus, AlertSeverity } from '@/types/database'

type BadgeVariant = MetricStatus | AlertSeverity | 'neutral' | 'accent'

const VARIANT_STYLES: Record<BadgeVariant, { bg: string; text: string; border: string; label: string }> = {
  on_track: { bg: 'rgba(16,185,129,0.12)',  text: '#34D399', border: 'rgba(16,185,129,0.25)', label: 'On Track'   },
  warning:  { bg: 'rgba(245,158,11,0.12)',  text: '#FCD34D', border: 'rgba(245,158,11,0.25)', label: 'Atenção'     },
  critical: { bg: 'rgba(239,68,68,0.12)',   text: '#FCA5A5', border: 'rgba(239,68,68,0.25)',  label: 'Crítico'     },
  no_data:  { bg: 'rgba(148,163,184,0.1)',  text: '#94A3B8', border: 'rgba(148,163,184,0.2)', label: 'Sem dados'   },
  info:     { bg: 'rgba(99,102,241,0.12)',  text: '#A5B4FC', border: 'rgba(99,102,241,0.25)', label: 'Info'        },
  neutral:  { bg: 'rgba(148,163,184,0.1)',  text: '#94A3B8', border: 'rgba(148,163,184,0.2)', label: 'Neutro'      },
  accent:   { bg: 'rgba(99,102,241,0.15)',  text: '#818CF8', border: 'rgba(99,102,241,0.3)',  label: 'Destaque'    },
}

interface StatusBadgeProps {
  variant: BadgeVariant
  label?: string
  className?: string
}

export function StatusBadge({ variant, label, className }: StatusBadgeProps) {
  const styles = VARIANT_STYLES[variant] ?? VARIANT_STYLES.neutral

  return (
    <span
      className={cn('inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold border', className)}
      style={{ background: styles.bg, color: styles.text, borderColor: styles.border }}
    >
      {label ?? styles.label}
    </span>
  )
}
