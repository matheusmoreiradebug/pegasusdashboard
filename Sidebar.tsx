'use client'
// src/components/layout/Sidebar.tsx

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/utils'
import {
  LayoutGrid,
  Hexagon,
  RadioTower,
  Settings,
  Plus,
  ChevronDown,
  Zap,
} from 'lucide-react'
import type { Project, Profile } from '@/types/database'

// ── Nav config ───────────────────────────────────────────────

interface NavItem {
  label: string
  href: string
  icon: React.ElementType
  badgeCount?: number
}

const NAV_ITEMS: NavItem[] = [
  { label: 'Cockpit',           href: '/dashboard',          icon: LayoutGrid   },
  { label: 'Creative Intel',    href: '/dashboard/creative', icon: Hexagon      },
  { label: 'Radar de Risco',    href: '/dashboard/radar',    icon: RadioTower,  badgeCount: 2 },
  { label: 'Configurações',     href: '/dashboard/settings', icon: Settings     },
]

// ── Props ────────────────────────────────────────────────────

interface SidebarProps {
  profile: Profile | null
  projects: Project[]
  activeProject: Project | null
  onProjectChange?: (project: Project) => void
}

// ── Component ────────────────────────────────────────────────

export function Sidebar({ profile, projects, activeProject, onProjectChange }: SidebarProps) {
  const pathname = usePathname()

  return (
    <aside className="flex flex-col w-[220px] min-w-[220px] h-full border-r"
           style={{ background: 'var(--bg-card)', borderColor: 'var(--border)' }}>

      {/* Logo */}
      <div className="flex items-center gap-2 px-4 border-b"
           style={{ height: 56, borderColor: 'var(--border)' }}>
        <div className="flex items-center justify-center w-7 h-7 rounded-[6px] text-white font-bold text-sm"
             style={{ background: 'linear-gradient(135deg, #6366F1 0%, #A78BFA 100%)' }}>
          P
        </div>
        <div>
          <p className="text-[13px] font-bold tracking-[2px]" style={{ color: 'var(--text)' }}>
            PEGASUS
          </p>
          <p className="text-[9px] tracking-[1px]" style={{ color: 'var(--muted)' }}>
            COMMAND SYSTEM
          </p>
        </div>
      </div>

      {/* Project Selector */}
      <div className="px-2 py-3">
        <button
          className="w-full text-left px-3 py-2 rounded-lg border transition-colors hover:border-[var(--accent)]"
          style={{ background: 'var(--bg-card2)', borderColor: 'var(--border-2)' }}
        >
          <p className="text-[9px] tracking-[1px] uppercase mb-1" style={{ color: 'var(--muted)' }}>
            Projeto ativo
          </p>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[12px] font-semibold" style={{ color: 'var(--text)' }}>
                {activeProject?.name ?? '—'}
              </p>
              <p className="text-[10px]" style={{ color: 'var(--accent-2)' }}>
                {activeProject?.niche ?? '—'}
              </p>
            </div>
            <ChevronDown size={12} style={{ color: 'var(--muted)' }} />
          </div>
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-2 space-y-0.5">
        <p className="text-[9px] tracking-[2px] uppercase px-2 py-1.5" style={{ color: 'var(--muted)' }}>
          Navegação
        </p>
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon
          const isActive = pathname === item.href || pathname.startsWith(item.href + '/')

          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'flex items-center gap-2 px-2 py-1.5 rounded-md text-[12px] transition-all',
                isActive
                  ? 'text-[var(--accent-2)]'
                  : 'hover:text-[var(--text)]'
              )}
              style={{
                color: isActive ? 'var(--accent-2)' : 'var(--muted)',
                background: isActive ? 'rgba(99,102,241,0.15)' : 'transparent',
              }}
            >
              <Icon size={14} />
              <span>{item.label}</span>
              {item.badgeCount ? (
                <span className="ml-auto text-[9px] font-bold px-1.5 py-0.5 rounded-full"
                      style={{ background: 'var(--status-crit)', color: '#fff' }}>
                  {item.badgeCount}
                </span>
              ) : null}
            </Link>
          )
        })}
      </nav>

      {/* Project list */}
      <div className="px-2 pb-2 border-t" style={{ borderColor: 'var(--border)' }}>
        <p className="text-[9px] tracking-[2px] uppercase px-2 py-2" style={{ color: 'var(--muted)' }}>
          Projetos
        </p>
        <div className="space-y-0.5 max-h-28 overflow-y-auto">
          {projects.map((p) => (
            <button
              key={p.id}
              onClick={() => onProjectChange?.(p)}
              className={cn(
                'w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-[12px] text-left transition-all',
                p.id === activeProject?.id
                  ? 'text-[var(--text)]'
                  : 'text-[var(--muted)] hover:text-[var(--text)]'
              )}
              style={{ background: p.id === activeProject?.id ? 'rgba(99,102,241,0.08)' : 'transparent' }}
            >
              <div className="w-2 h-2 rounded-full flex-shrink-0"
                   style={{ background: p.color_accent }} />
              <span className="truncate">{p.name}</span>
            </button>
          ))}
        </div>
        <button
          className="flex items-center gap-2 w-full px-2 py-1.5 rounded-md text-[12px] transition-colors"
          style={{ color: 'var(--muted)', opacity: 0.6 }}
        >
          <Plus size={14} />
          Novo Projeto
        </button>
      </div>

      {/* User */}
      <div className="flex items-center gap-2 px-4 py-3 border-t" style={{ borderColor: 'var(--border)' }}>
        <div className="flex items-center justify-center w-7 h-7 rounded-full text-white font-bold text-[11px] flex-shrink-0"
             style={{ background: 'linear-gradient(135deg, #6366F1, #A78BFA)' }}>
          {profile?.full_name?.split(' ').map((n) => n[0]).slice(0, 2).join('') ?? '?'}
        </div>
        <div className="min-w-0">
          <p className="text-[11px] font-medium truncate" style={{ color: 'var(--text)' }}>
            {profile?.full_name ?? 'Usuário'}
          </p>
          <p className="text-[9px] flex items-center gap-1" style={{ color: 'var(--accent-2)' }}>
            <Zap size={8} />
            {profile?.plan?.toUpperCase() ?? 'FREE'}
          </p>
        </div>
      </div>
    </aside>
  )
}
