/** Cores em variáveis CSS (src/styles/index.css): troque ali para mudar o tema. */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        creme: 'rgb(var(--creme) / <alpha-value>)',
        laranja: 'rgb(var(--laranja) / <alpha-value>)',
        amarelo: 'rgb(var(--amarelo) / <alpha-value>)',
        coral: 'rgb(var(--coral) / <alpha-value>)',
        tinta: 'rgb(var(--tinta) / <alpha-value>)',
      },
      fontFamily: { titulo: ['Fraunces', 'Georgia', 'serif'], corpo: ['Nunito', 'system-ui', 'sans-serif'] },
      borderRadius: { festa: '1.5rem' },
    },
  },
  plugins: [],
}
