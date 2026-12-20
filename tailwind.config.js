/** @type {import('tailwindcss').Config} */
// Paleta: płaskie, ciemne neutralne + JEDEN akcent (różowy). Czerwień = Oszukista, niebieski = info.
const accent = '#f472b6';
const shades = (hex) => Object.fromEntries([50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950].map((s) => [s, hex]));

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Pixelify Sans"', 'monospace'],
        sans: ['"Pixelify Sans"', 'monospace'],
        pixel: ['Silkscreen', '"Pixelify Sans"', 'monospace'],
        mono: ['Silkscreen', 'monospace'],
      },
      colors: {
        ink: { 950: '#0f0f13', 900: '#141419', 800: '#1a1a21', 700: '#23232c', 600: '#2e2e39' },
        line: '#2e2e39',
        accent,
        danger: '#ff5a5f',
        ok: '#46d483',
        info: '#5aa9ff',
        // stare rodziny kolorów sprowadzone do spójnej palety
        violet: shades(accent),
        fuchsia: shades(accent),
        pink: shades(accent),
        purple: shades(accent),
        amber: shades(accent),
        cyan: shades('#5aa9ff'),
        blue: shades('#5aa9ff'),
        rose: shades('#ff5a5f'),
        emerald: shades('#46d483'),
      },
      boxShadow: {
        px: '4px 4px 0 0 #000',
        'px-sm': '2px 2px 0 0 #000',
        'px-accent': '4px 4px 0 0 #f472b6',
        'px-danger': '4px 4px 0 0 #ff5a5f',
      },
    },
  },
  plugins: [],
};
