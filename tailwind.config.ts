import type { Config } from 'tailwindcss'

const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: { DEFAULT: '#0A1430', 2: '#0F1B3D', 3: '#14224A', 4: '#1A2A57' },
        rule: { DEFAULT: '#22305E', strong: '#2E3F78' },
        fg: { DEFAULT: '#E4EAFF', muted: '#8A98C4', faint: '#5B6894' },
        tide: { DEFAULT: '#4C6BFF', hover: '#5F7CFF', deep: '#1833B2', brand: '#001C82' },
        gain: { DEFAULT: '#2EC28F', soft: 'rgba(46,194,143,0.14)' },
        loss: { DEFAULT: '#F0646C', soft: 'rgba(240,100,108,0.14)' },
        warn: { DEFAULT: '#E9B649', soft: 'rgba(233,182,73,0.14)' },
      },
      fontFamily: {
        sans: ['"IBM Plex Sans"', 'system-ui', 'sans-serif'],
      },
      fontSize: {
        '2xs': ['0.6875rem', { lineHeight: '1rem' }],
      },
      keyframes: {
        up: { '0%': { backgroundColor: 'rgba(46,194,143,0.38)' }, '100%': { backgroundColor: 'transparent' } },
        down: { '0%': { backgroundColor: 'rgba(240,100,108,0.38)' }, '100%': { backgroundColor: 'transparent' } },
        pulse2: { '0%,100%': { opacity: '1' }, '50%': { opacity: '0.35' } },
      },
      animation: {
        up: 'up 900ms ease-out',
        down: 'down 900ms ease-out',
        pulse2: 'pulse2 2s ease-in-out infinite',
      },
    },
  },
  plugins: [],
}

export default config
