# 🦅 Pegasus — Marketing Command System

> Inteligência estratégica para gestores de tráfego e empresários.

---

## Stack

| Camada       | Tecnologia                                  |
|--------------|---------------------------------------------|
| Frontend     | Next.js 14 (App Router) + TypeScript        |
| Estilo       | Tailwind CSS + Shadcn/UI                    |
| Banco        | Supabase (PostgreSQL + RLS)                 |
| Auth         | Supabase Auth                               |
| API externa  | Meta Graph API v19.0                        |
| Cron / Sync  | Route Handler + Vercel Cron (ou cron.io)    |

---

## Estrutura de Pastas

```
pegasus/
├── supabase/
│   └── schema.sql              # Esquema completo com RLS e views
├── src/
│   ├── app/
│   │   ├── layout.tsx
│   │   ├── globals.css
│   │   └── dashboard/
│   │       ├── layout.tsx       # RSC: auth + dados
│   │       ├── page.tsx         # Cockpit
│   │       ├── creative/page.tsx
│   │       ├── radar/page.tsx
│   │       ├── settings/page.tsx
│   │       └── api/
│   │           └── sync/[projectId]/route.ts
│   ├── components/
│   │   ├── layout/
│   │   │   ├── Sidebar.tsx
│   │   │   ├── Topbar.tsx
│   │   │   └── DashboardShell.tsx
│   │   └── settings/
│   │       └── ProjectSettingsForm.tsx
│   ├── lib/
│   │   ├── supabase/
│   │   │   ├── client.ts        # Browser client
│   │   │   └── server.ts        # Server/RSC client
│   │   ├── metrics.ts           # O Cérebro: avaliação de KPIs
│   │   └── utils.ts             # cn(), formatters
│   └── types/
│       └── database.ts          # Tipos derivados do schema
```

---

## Setup

### 1. Supabase

```bash
# Instale a CLI
npm install -g supabase

# Login e linkagem ao projeto
supabase login
supabase link --project-ref SEU_PROJECT_REF

# Aplique o schema
supabase db push --db-url postgresql://...
# OU copie o conteúdo de supabase/schema.sql no SQL Editor do dashboard
```

### 2. Variáveis de ambiente

```bash
# .env.local
NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGc...
SUPABASE_SERVICE_ROLE_KEY=eyJhbGc...  # apenas no servidor
META_WEBHOOK_VERIFY_TOKEN=seu_token_secreto
```

### 3. Instalar e rodar

```bash
npm install
npm run dev
```

### 4. Adicionar Shadcn/UI (opcional)

```bash
npx shadcn-ui@latest init
npx shadcn-ui@latest add button input label select tabs
```

---

## Arquitetura de Segurança

### Row Level Security (RLS)

Todas as tabelas têm RLS ativado. As policies garantem:

- `profiles`: cada usuário acessa apenas o próprio perfil
- `projects`: owner vê apenas seus projetos
- `meta_tokens`: owner acessa apenas seus tokens
- `ad_snapshots`: acesso via ownership do projeto
- `alerts`: acesso via ownership do projeto

### Token de Meta

O `access_token` é salvo no Supabase. Em produção, use o **Supabase Vault** para criptografia em repouso:

```sql
-- Ativar Vault
SELECT vault.create_secret('meta_token_project_xyz', 'EAAxxxxx');
```

---

## Módulos do MVP

### 1. Cockpit (`/dashboard`)
- KPIs: Gasto, Leads, CPL, ROAS com status por cor (verde/amarelo/vermelho)
- Thresholds dinâmicos por nicho (via `projects.target_cpl`)
- Gráfico de tendência 14 dias

### 2. Creative Intelligence (`/dashboard/creative`)
- Ranking por Hook Rate (3s views / impressões)
- Ranking por CTR
- Status badge automático baseado em metas do projeto

### 3. Radar de Risco (`/dashboard/radar`)
- View `vw_cpl_radar` compara CPL 24h vs. média 7 dias
- Dispara alerta se `Δ% > alert_cpl_pct` (padrão: 20%)
- Deduplicação: só 1 alerta por projeto a cada 6h

---

## Sync com Meta API

### Manual (botão "Sincronizar")
```
POST /api/sync/:projectId
Authorization: Cookie (Supabase session)
```

### Cron Job (Vercel)
```json
// vercel.json
{
  "crons": [
    {
      "path": "/api/sync/cron",
      "schedule": "0 */4 * * *"
    }
  ]
}
```

### Webhook Meta
Registre a URL no Meta App Dashboard:
```
https://seu-dominio.com/api/sync/:projectId
```
Token de verificação: `META_WEBHOOK_VERIFY_TOKEN` no `.env`

---

## Roadmap (pós-MVP)

- [ ] Multi-usuário por agência (team members com roles)
- [ ] Relatórios automáticos por e-mail/WhatsApp
- [ ] Integração com CRM (HubSpot, RD Station)
- [ ] AI Copilot: sugestões de ação baseadas nos alertas
- [ ] Comparativo de nichos (benchmarking cross-project)
