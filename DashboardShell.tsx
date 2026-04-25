'use client'
// src/components/layout/DashboardShell.tsx

import { useState, useCallback } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { Sidebar } from './Sidebar'
import { Topbar } from './Topbar'
import type { Profile, Project } from '@/types/database'

const PAGE_TITLES: Record<string, { crumb: string; title: string }> = {
  '/dashboard':          { crumb: 'Cockpit',         title: 'Dashboard Principal'       },
  '/dashboard/creative': { crumb: 'Creative Intel',  title: 'Ranking de Criativos'      },
  '/dashboard/radar':    { crumb: 'Radar de Risco',  title: 'Monitor de Anomalias'      },
  '/dashboard/settings': { crumb: 'Configurações',   title: 'Configurações de Projeto'  },
}

interface DashboardShellProps {
  profile: Profile | null
  projects: Project[]
  alertCount: number
  children: React.ReactNode
}

export function DashboardShell({ profile, projects, alertCount, children }: DashboardShellProps) {
  const pathname = usePathname()
  const router = useRouter()
  const [activeProject, setActiveProject] = useState<Project | null>(projects[0] ?? null)
  const [isSyncing, setIsSyncing] = useState(false)

  const pageInfo = PAGE_TITLES[pathname] ?? { crumb: 'Pegasus', title: '' }

  const handleSync = useCallback(async () => {
    if (!activeProject || isSyncing) return
    setIsSyncing(true)
    try {
      await fetch(`/api/sync/${activeProject.id}`, { method: 'POST' })
    } finally {
      setIsSyncing(false)
    }
  }, [activeProject, isSyncing])

  const handleAlerts = useCallback(() => {
    router.push('/dashboard/radar')
  }, [router])

  return (
    <div className="flex h-screen overflow-hidden" style={{ background: 'var(--bg-primary)' }}>
      <Sidebar
        profile={profile}
        projects={projects}
        activeProject={activeProject}
        onProjectChange={setActiveProject}
      />

      <div className="flex flex-col flex-1 overflow-hidden">
        <Topbar
          crumb={pageInfo.crumb}
          title={pageInfo.title}
          alertCount={alertCount}
          isSyncing={isSyncing}
          onSync={handleSync}
          onRefresh={() => router.refresh()}
          onAlertsClick={handleAlerts}
        />

        <main className="flex-1 overflow-y-auto p-5">
          {children}
        </main>
      </div>
    </div>
  )
}
