export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: { ink: '#07070b', panel: '#101018', violet: { glow: '#8b5cf6' }, cyanx: '#22d3ee' },
      fontFamily: { display: ['"Space Grotesk"', 'sans-serif'], sans: ['Inter', 'system-ui', 'sans-serif'] },
    },
  },
}
