/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        serif: ['"Instrument Serif"', 'Georgia', 'serif'],
        sans: ['"DM Sans"', 'system-ui', 'sans-serif'],
        mono: ['"IBM Plex Mono"', 'monospace'],
      },
      colors: {
        bone: '#F4F2EC',
        paper: '#EAE6DC',
        linen: '#DCD6C6',
        forest: '#122119',
        obsidian: '#0A1611',
        canopy: '#0F2018',
        panel: '#13281E',
        moss: '#3D8C5A',
        sprout: '#63A375',
        amberforge: '#C78A3B',
        terracotta: '#C25949',
      },
      borderRadius: {
        none: '0px',
        sm: '4px',
        DEFAULT: '6px',
        md: '8px',
        lg: '10px',
        full: '9999px',
      },
    },
  },
  plugins: [],
};
