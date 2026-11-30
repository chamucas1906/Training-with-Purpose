export default {
  content: ['./index.html','./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Tema claro: navy/off/slate são SEMÂNTICOS (variáveis em index.css). Na zona clara: navy = fundo (branco), off = texto (navy da marca).
        // Dentro de .theme-dark (sidebar) voltam aos valores escuros originais.
        navy: 'rgb(var(--c-navy) / <alpha-value>)',
        off: 'rgb(var(--c-off) / <alpha-value>)',
        slate: 'rgb(var(--c-slate) / <alpha-value>)',
        goldink: 'rgb(var(--c-goldink) / <alpha-value>)', // texto dourado: #8A6A1F no claro (5:1), #C9A961 no escuro
        // Fixos da marca, nunca mudam com o tema
        paper: '#FFFFFF',
        ink: '#0F1B2D',
        bone: '#EDEAE5',
        gold: '#C9A961',
      },
      fontFamily: {
        display: ['Oswald','Impact','sans-serif'],
        sans: ['Inter','system-ui','sans-serif'],
        mono: ['"JetBrains Mono"','ui-monospace','monospace'],
        logo: ['"Black Ops One"','Oswald','sans-serif'],
      },
      borderRadius: { none: '0', DEFAULT: '2px' },
    },
  },
  plugins: [],
}
