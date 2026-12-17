import type { Config } from 'tailwindcss';

/** Colours come from the active palette (src/lib/palettes.ts) via CSS variables. */
const c = (token: string) => `rgb(var(--c-${token}) / <alpha-value>)`;

const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ivory: c('ivory'),
        paper: c('paper'),
        surface: c('surface'),
        walnut: { DEFAULT: c('walnut'), dark: c('walnut-dark'), light: c('walnut-light') },
        charcoal: { DEFAULT: c('charcoal'), soft: c('charcoal-soft') },
        stone: { DEFAULT: c('stone'), light: c('stone-light') },
        signal: c('signal'),
        slate: c('slate'),
        studio: c('studio'),
        glow: c('glow'),
      },
      fontFamily: {
        sans: ['var(--font-body)', 'system-ui', 'sans-serif'],
        display: ['var(--font-display)', 'var(--font-body)', 'system-ui', 'sans-serif'],
        brand: ['var(--font-brand)', 'var(--font-display)', 'system-ui', 'sans-serif'],
      },
      letterSpacing: { brand: '0.32em' },
      boxShadow: {
        soft: '0 1px 2px rgb(16 19 24 / 0.05), 0 8px 32px rgb(16 19 24 / 0.07)',
        lift: '0 2px 4px rgb(16 19 24 / 0.06), 0 24px 64px rgb(16 19 24 / 0.12)',
      },
      transitionTimingFunction: { gentle: 'cubic-bezier(0.22, 1, 0.36, 1)' },
    },
  },
  plugins: [],
};
export default config;
