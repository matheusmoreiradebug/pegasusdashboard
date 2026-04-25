// tailwind.config.ts
import type { Config } from 'tailwindcss'

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        // ── Pegasus Command Center palette ──
        'pg-bg':      '#0F172A',
        'pg-card':    '#1E293B',
        'pg-card2':   '#253347',
        'pg-accent':  '#6366F1',
        'pg-accent2': '#818CF8',
        'pg-ok':      '#10B981',
        'pg-warn':    '#F59E0B',
        'pg-crit':    '#EF4444',
      },
      fontFamily: {
        mono: ['var(--font-mono)', 'JetBrains Mono', 'Fira Code', 'monospace'],
      },
      animation: {
        'pulse-dot': 'pulseDot 1.5s ease-in-out infinite',
      },
      keyframes: {
        pulseDot: {
          '0%, 100%': { opacity: '1' },
          '50%':      { opacity: '0.3' },
        },
      },
    },
  },
  plugins: [],
}

export default config
