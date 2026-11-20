/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        'bg-base': 'var(--color-bg-base)',
        'text-primary': 'var(--text-primary)',
        'text-secondary': 'var(--text-secondary)',
        'text-tertiary': 'var(--text-tertiary)',
        'glass-border': 'var(--glass-border)',
        ios: {
          blue: '#007AFF',
          green: '#34C759',
          red: '#FF3B30',
          orange: '#FF9500',
          yellow: '#FFCC00',
          purple: '#AF52DE',
          pink: '#FF2D55',
          teal: '#5AC8FA',
          indigo: '#5856D6',
        },
        obsidian: {
          bg: '#05070c',
          card: 'rgba(18, 25, 42, 0.48)',
          cardElevated: 'rgba(22, 30, 50, 0.65)',
          border: 'rgba(255, 255, 255, 0.18)',
          borderSubtle: 'rgba(255, 255, 255, 0.08)',
          text: '#f5f8ff',
          textMuted: '#9aa8c2',
        },
        porcelain: {
          bg: '#eaf0f8',
          card: 'rgba(255, 255, 255, 0.65)',
          cardElevated: 'rgba(255, 255, 255, 0.82)',
          border: 'rgba(255, 255, 255, 0.6)',
          borderSubtle: 'rgba(0, 0, 0, 0.04)',
          text: '#0f172a',
          textMuted: '#475569',
        }
      },
      borderRadius: {
        'squircle-sm': '12px',
        'squircle-md': '16px',
        'squircle-lg': '20px',
        'squircle-xl': '24px',
        'squircle-2xl': '28px',
        'squircle-3xl': '32px',
        'capsule': '9999px',
      },
      boxShadow: {
        'glass-subtle': '0 4px 20px rgba(0, 0, 0, 0.25)',
        'glass-elevated': '0 16px 44px rgba(0, 0, 0, 0.45)',
        'glass-glow-blue': '0 0 28px rgba(0, 122, 255, 0.55)',
        'glass-glow-green': '0 0 28px rgba(52, 199, 89, 0.55)',
        'glass-glow-red': '0 0 28px rgba(255, 59, 48, 0.55)',
        'glass-glow-capsule': '0 0 35px rgba(0, 122, 255, 0.25)',
      },
      backdropBlur: {
        'liquid': '36px',
        'deep': '48px',
      }
    },
  },
  plugins: [],
};
