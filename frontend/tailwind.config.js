/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: { sans: ['Poppins', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'], brand: ['Fredoka', 'Poppins', 'sans-serif'] },
      colors: {
        ink: { DEFAULT: 'rgb(var(--ink) / <alpha-value>)', 2: 'rgb(var(--ink-2) / <alpha-value>)', 3: 'rgb(var(--ink-3) / <alpha-value>)', 4: 'rgb(var(--ink-4) / <alpha-value>)' },
        // always-dark brand surfaces (header, hero, footer)
        night: '#151515',
        card: 'rgb(var(--card) / <alpha-value>)',
        line: 'rgb(var(--line) / <alpha-value>)',
        paper: 'rgb(var(--paper) / <alpha-value>)',
        surface: { DEFAULT: 'rgb(var(--surface) / <alpha-value>)', 2: 'rgb(var(--surface-2) / <alpha-value>)' },
        brand: { 50: '#fff3f2', 100: '#ffe3e0', 200: '#ffc8c2', 500: '#ee4b3f', 600: '#e63226', 700: '#c4271c', 800: '#a12017' },
        flame: { 400: '#fb923c', 500: '#f97316' },
      },
      borderRadius: { '4xl': '2rem' },
      boxShadow: {
        card: '0 1px 2px rgba(15,15,16,.04), 0 8px 24px -12px rgba(15,15,16,.12)',
        lift: '0 2px 4px rgba(15,15,16,.06), 0 18px 40px -16px rgba(15,15,16,.25)',
        brand: '0 10px 24px -10px rgba(230,50,38,.55)',
      },
      keyframes: {
        shimmer: { '100%': { transform: 'translateX(100%)' } },
        'fade-up': { from: { opacity: 0, transform: 'translateY(8px)' }, to: { opacity: 1, transform: 'none' } },
        // opacity only: a transform on the page wrapper would break position:fixed children
        'page-in': { from: { opacity: 0 }, to: { opacity: 1 } },
        'splash-mark': { '0%': { opacity: 0, transform: 'scale(.4)' }, '100%': { opacity: 1, transform: 'scale(1)' } },
        'splash-word': { '0%': { opacity: 0, transform: 'translateY(14px) scale(.96)' }, '100%': { opacity: 1, transform: 'none' } },
        'slide-in': { from: { opacity: 0, transform: 'translateX(24px)' }, to: { opacity: 1, transform: 'none' } },
        'slide-up': { from: { transform: 'translateY(100%)' }, to: { transform: 'none' } },
        // the tab-bar lens stretches like a drop of liquid while it travels
        liquid: { '0%': { transform: 'scale(1)' }, '30%': { transform: 'scale(1.16, 1.12)' }, '60%': { transform: 'scale(.97, 1.02)' }, '100%': { transform: 'scale(1)' } },
        pop: { '0%': { transform: 'scale(1)' }, '40%': { transform: 'scale(1.25)' }, '100%': { transform: 'scale(1)' } },
      },
      animation: {
        shimmer: 'shimmer 1.4s infinite',
        'fade-up': 'fade-up .35s ease-out both',
        'page-in': 'page-in .25s ease-out',
        'slide-in': 'slide-in .3s cubic-bezier(.2,.8,.2,1) both',
        'slide-up': 'slide-up .28s cubic-bezier(.2,.8,.2,1) both',
        pop: 'pop .35s ease-out',
        liquid: 'liquid .6s cubic-bezier(.3,1.2,.5,1)',
      },
    },
  },
  plugins: [],
};
