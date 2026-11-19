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
          bg: '#080a10',
          card: '#0e131d',
          cardElevated: '#141b29',
          border: 'rgba(255, 255, 255, 0.12)',
          borderSubtle: 'rgba(255, 255, 255, 0.06)',
          text: '#f2f5fb',
          textMuted: '#8b96a8',
        },
        porcelain: {
          bg: '#f4f6fa',
          card: 'rgba(255, 255, 255, 0.85)',
          cardElevated: 'rgba(255, 255, 255, 0.95)',
          border: 'rgba(0, 0, 0, 0.08)',
          borderSubtle: 'rgba(0, 0, 0, 0.04)',
          text: '#111827',
          textMuted: '#6b7280',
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
        'glass-subtle': '0 4px 20px rgba(0, 0, 0, 0.15)',
        'glass-elevated': '0 12px 40px rgba(0, 0, 0, 0.28)',
        'glass-glow-blue': '0 0 24px rgba(0, 122, 255, 0.35)',
        'glass-glow-green': '0 0 24px rgba(52, 199, 89, 0.35)',
        'glass-glow-red': '0 0 24px rgba(255, 59, 48, 0.35)',
      },
      backdropBlur: {
        'liquid': '28px',
        'deep': '40px',
      }
    },
  },
  plugins: [],
};
