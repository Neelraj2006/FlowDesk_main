export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: { extend: {
    fontFamily: { sans: ['Manrope', 'Inter', 'system-ui', 'sans-serif'] },
    colors: { navy: '#0B2545', sky: { 50: '#F2F9FF', 100: '#DDEFFF', 200: '#BFE2FF' }, flow: { cyan: '#17B8E8', blue: '#2F6BFF' } }
  } },
  plugins: []
};
