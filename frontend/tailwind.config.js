export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        cream: '#fbf6ee', paper: '#fffdf9', line: '#e9e0d3', ink: '#2b2733', muted: '#675f73',
        plum: { DEFAULT: '#6246b8', dark: '#4e3799' },
        lavender: '#e3d9f8', pink: '#f9d5de', peach: '#fbdcc6', sky: '#cfe2f6',
      },
      fontFamily: { display: ['Gloock', 'Georgia', 'serif'], sans: ['Figtree', 'system-ui', 'sans-serif'] },
      boxShadow: { soft: '0 1px 2px rgb(80 60 110 / .05), 0 14px 34px -18px rgb(80 60 110 / .28)', lift: '0 2px 4px rgb(80 60 110 / .06), 0 26px 50px -20px rgb(80 60 110 / .38)' },
      borderRadius: { pin: '1.75rem' },
    },
  },
}
