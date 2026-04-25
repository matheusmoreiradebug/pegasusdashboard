'use client'
// src/components/layout/Topbar.tsx

import { RefreshCw, Wifi, BellDot } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

interface TopbarProps {
  crumb: string
  title: string
  alertCount?: number
  isSyncing?: boolean
  onSync?: () => void
  onRefresh?: () => void
  onAlertsClick?: () => void
}

export function Topbar({
  crumb,
  title,
  alertCount = 0,
  isSyncing = false,
  onSync,
  onRefresh,
  onAlertsClick,
}: TopbarProps) {
  return (
    <header
      className="flex items-center gap-3 px-5 border-b flex-shrink-0"
      style={{ height: 56, background: 'var(--bg-card)', borderColor: 'var(--border)' }}
    >
      {/* Breadcrumb */}
      <span className="text-[11px]" style={{ color: 'var(--muted)' }}>{crumb}</span>
      <span style={{ color: 'var(--border-2)' }}>›</span>
      <span className="text-[13px] font-bold tracking-[1px]" style={{ color: 'var(--text)' }}>
        {title}
      </span>

      <div className="flex-1" />

      {/* Alert pill */}
      {alertCount > 0 && (
        <button
          onClick={onAlertsClick}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[10px] font-semibold border transition-all hover:opacity-80"
          style={{
            background: 'rgba(239,68,68,0.08)',
            borderColor: 'rgba(239,68,68,0.3)',
            color: '#FCA5A5',
          }}
        >
          <span
            className="w-1.5 h-1.5 rounded-full pulse-status flex-shrink-0"
            style={{ background: 'var(--status-crit)' }}
          />
          {alertCount} alerta{alertCount !== 1 ? 's' : ''} ativo{alertCount !== 1 ? 's' : ''}
        </button>
      )}

      {/* Sync Meta button */}
      <button
        onClick={onSync}
        disabled={isSyncing}
        className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[11px] font-semibold border transition-all hover:border-[var(--accent)] disabled:opacity-50"
        style={{ borderColor: 'var(--border-2)', color: 'var(--muted)', background: 'transparent' }}
      >
        <Wifi size={12} className={isSyncing ? 'animate-pulse' : ''} />
        {isSyncing ? 'Sincronizando...' : 'Sincronizar Meta'}
      </button>

      {/* Refresh */}
      <button
        onClick={onRefresh}
        className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[11px] font-semibold border transition-all"
        style={{ borderColor: 'var(--accent)', background: 'var(--accent)', color: '#fff' }}
      >
        <RefreshCw size={12} />
        Atualizar
      </button>
    </header>
  )
}
