export default {
  darkMode: 'class',
  content: ['./index.html','./src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        primary: { DEFAULT: '#534AB7', dark: '#3d3687', light: '#7B73D4' },
        vault:   { DEFAULT: '#1D9E75', dark: '#0F6E56', light: '#4CC4A0' },
      },
      fontFamily: {
        mono: ['JetBrains Mono', 'Fira Code', 'ui-monospace', 'monospace'],
      },
    },
  },
  plugins: [],
}
