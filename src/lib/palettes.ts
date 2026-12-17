/**
 * Colour palettes for the site. Each is a full set of design tokens exposed as CSS variables
 * (`--c-<token>` as "r g b") and consumed by Tailwind (see tailwind.config.ts).
 *
 * The brand logo (design/brand/logo-source.jpg) measures:
 *   ink #1B212C · slate #8C99A5 · steel #303C48 → #48546C → #909CA8 · teal #2BA0BA · white #F8F9FB
 * The product itself is walnut wood with a matte black back, so each palette is judged
 * by how it sits next to the wood as much as by how close it is to the logo.
 */
export const TOKENS = [
  'ivory', // page background
  'paper', // raised / alternate background
  'surface', // cards, fields, drawers
  'walnut', 'walnut-dark', 'walnut-light', // accent (eyebrows, focus, highlights, accent buttons)
  'charcoal', 'charcoal-soft', // ink: headings, body text, primary buttons
  'stone', 'stone-light', // lines, borders, quiet fills
  'signal', // logo teal: used sparingly (focus rings, small marks)
  'slate', // logo slate: secondary wordmark tone
  'studio', // edge tone of the 3D studio backdrop
  'glow', // centre light of the opening scene
] as const;
export type Token = (typeof TOKENS)[number];

export type PaletteId = 'graphite' | 'ivory' | 'slate' | 'midnight';

export interface Palette {
  id: PaletteId;
  name: string;
  summary: string;
  dark: boolean;
  /** 3D lighting: warm studio light vs neutral daylight. */
  warmLight: boolean;
  shadow: string;
  tokens: Record<Token, string>;
}

export const PALETTES: Palette[] = [
  {
    id: 'graphite',
    name: 'Graphite & Walnut',
    summary: 'Recommended. The logo’s graphite ink and steel greys on a warm porcelain ground, with walnut as the accent — the brand and the wood in balance.',
    dark: false,
    warmLight: true,
    shadow: '#3a2d24',
    tokens: {
      ivory: '#F2F0EC', paper: '#F9F8F6', surface: '#FFFFFF',
      walnut: '#6E4A35', 'walnut-dark': '#563826', 'walnut-light': '#9A6E52',
      charcoal: '#1B212C', 'charcoal-soft': '#48546C',
      stone: '#D9D6D0', 'stone-light': '#E9E6E1',
      signal: '#2BA0BA', slate: '#8C99A5',
      studio: '#E2DED7', glow: '#FFFDF8',
    },
  },
  {
    id: 'ivory',
    name: 'Ivory & Walnut',
    summary: 'The original brief: warm ivory, walnut brown and soft charcoal. Warmest and most domestic; the logo’s cool greys sit slightly apart from it.',
    dark: false,
    warmLight: true,
    shadow: '#4a3628',
    tokens: {
      ivory: '#F5F1EB', paper: '#FAF9F6', surface: '#FFFFFF',
      walnut: '#765039', 'walnut-dark': '#5E3F2C', 'walnut-light': '#9A6E52',
      charcoal: '#292929', 'charcoal-soft': '#4A4A48',
      stone: '#D8D5CF', 'stone-light': '#E8E5DF',
      signal: '#765039', slate: '#8C8A85',
      studio: '#E6DED2', glow: '#FFF8EE',
    },
  },
  {
    id: 'slate',
    name: 'Logo Slate',
    summary: 'Taken straight from the logo: cool white, graphite and slate with the teal as the accent. Crisp and technical; the walnut reads as a contrast rather than a match.',
    dark: false,
    warmLight: false,
    shadow: '#1B212C',
    tokens: {
      ivory: '#EEF1F4', paper: '#F8F9FB', surface: '#FFFFFF',
      walnut: '#1F7F95', 'walnut-dark': '#186A7D', 'walnut-light': '#2BA0BA',
      charcoal: '#1B212C', 'charcoal-soft': '#48546C',
      stone: '#D5DBE1', 'stone-light': '#E6EAEE',
      signal: '#2BA0BA', slate: '#8C99A5',
      studio: '#DCE1E7', glow: '#FFFFFF',
    },
  },
  {
    id: 'midnight',
    name: 'Midnight Studio',
    summary: 'A dark gallery built from the logo’s deepest graphite, with a warm brass-walnut accent. Most dramatic; the lit wood and paper-white screen become the light in the room.',
    dark: true,
    warmLight: true,
    shadow: '#000000',
    tokens: {
      ivory: '#101318', paper: '#161A21', surface: '#1D222B',
      walnut: '#C9A27E', 'walnut-dark': '#B48C68', 'walnut-light': '#DDBB98',
      charcoal: '#ECEEF0', 'charcoal-soft': '#A9B2BC',
      stone: '#2C333D', 'stone-light': '#232932',
      signal: '#4CC0D6', slate: '#8C99A5',
      studio: '#07090C', glow: '#2A2F38',
    },
  },
];

export const DEFAULT_PALETTE: PaletteId =
  (PALETTES.find((p) => p.id === process.env.NEXT_PUBLIC_DEFAULT_PALETTE)?.id as PaletteId | undefined) ?? 'graphite';

export const getPalette = (id: string | undefined | null) => PALETTES.find((p) => p.id === id) ?? PALETTES.find((p) => p.id === DEFAULT_PALETTE)!;

const rgb = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return `${(n >> 16) & 255} ${(n >> 8) & 255} ${n & 255}`;
};

const vars = (p: Palette) => TOKENS.map((t) => `--c-${t}:${rgb(p.tokens[t])};`).join('') + `color-scheme:${p.dark ? 'dark' : 'light'};`;

/** CSS for every palette: the default on :root, each one under [data-palette="id"] (works on any element). */
export function paletteCss() {
  const def = getPalette(DEFAULT_PALETTE);
  return `:root{${vars(def)}}` + PALETTES.map((p) => `[data-palette="${p.id}"]{${vars(p)}}`).join('');
}

export const PALETTE_STORAGE_KEY = 'gd.palette';

/** Runs before first paint: applies ?palette=… or the saved choice, so there is no flash of the wrong colours. */
export const paletteBootScript = `(function(){try{var ids=${JSON.stringify(PALETTES.map((p) => p.id))};var q=new URLSearchParams(location.search).get('palette');var s=q&&ids.indexOf(q)>-1?q:localStorage.getItem('${PALETTE_STORAGE_KEY}');if(q&&ids.indexOf(q)>-1)localStorage.setItem('${PALETTE_STORAGE_KEY}',q);if(!(s&&ids.indexOf(s)>-1))s='${DEFAULT_PALETTE}';document.documentElement.setAttribute('data-palette',s);}catch(e){}})();`;

/** The comparison switcher shows in development, or anywhere when NEXT_PUBLIC_PALETTE_SWITCHER=on. */
export const paletteSwitcherEnabled = () =>
  process.env.NEXT_PUBLIC_PALETTE_SWITCHER === 'on' || (process.env.NODE_ENV !== 'production' && process.env.NEXT_PUBLIC_PALETTE_SWITCHER !== 'off');
