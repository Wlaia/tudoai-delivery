// Tema TudoAi Delivery: os tokens vivem em variaveis CSS (src/styles/index.css).
// Troque ali para mudar o tema; o modo escuro inverte as variaveis com a classe .dark.
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        creme: 'rgb(var(--fundo) / <alpha-value>)',
        card: 'rgb(var(--cartao) / <alpha-value>)',
        tinta: 'rgb(var(--tinta) / <alpha-value>)',
        suave: 'rgb(var(--suave) / <alpha-value>)',
        linha: 'rgb(var(--linha) / <alpha-value>)',
        laranja: 'rgb(var(--vermelho) / <alpha-value>)',
        coral: 'rgb(var(--vermelho2) / <alpha-value>)',
        amarelo: 'rgb(var(--amarelo) / <alpha-value>)',
        verde: 'rgb(var(--verde) / <alpha-value>)',
        whats: 'rgb(var(--whats) / <alpha-value>)',
        macio: 'rgb(var(--macio) / <alpha-value>)',
      },
      fontFamily: {
        titulo: ['Archivo', 'system-ui', 'sans-serif'],
        corpo: ['Archivo', 'system-ui', 'sans-serif'],
        estreita: ['Archivo Narrow', 'Archivo', 'system-ui', 'sans-serif'],
      },
      // cantos discretos (pedido do dono): valem para o app inteiro. `full` em 8px mantém
      // redondos os pontos de até 16px e deixa botões e chips levemente arredondados.
      borderRadius: { lg: '0.375rem', xl: '0.5rem', '2xl': '0.625rem', '3xl': '0.75rem', full: '0.5rem', festa: '0.625rem' },
    },
  },
  plugins: [],
}
