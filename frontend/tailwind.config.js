/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: { sans: ['Poppins', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'] },
      colors: {
        ink: { DEFAULT: '#0f0f10', 2: '#2a2a2e', 3: '#6b6b73', 4: '#a1a1aa' },
        surface: { DEFAULT: '#f5f5f4', 2: '#ededeb' },
        brand: { 50: '#fff1f1', 100: '#ffe1e1', 200: '#ffc7c7', 500: '#ef3b2d', 600: '#e0261a', 700: '#bb1d13', 800: '#9a1b14' },
        flame: { 400: '#fb923c', 500: '#f97316' },
      },
      borderRadius: { '4xl': '2rem' },
      boxShadow: {
        card: '0 1px 2px rgba(15,15,16,.04), 0 8px 24px -12px rgba(15,15,16,.12)',
        lift: '0 2px 4px rgba(15,15,16,.06), 0 18px 40px -16px rgba(15,15,16,.25)',
        brand: '0 10px 24px -10px rgba(224,38,26,.6)',
      },
      keyframes: {
        shimmer: { '100%': { transform: 'translateX(100%)' } },
        'fade-up': { from: { opacity: 0, transform: 'translateY(8px)' }, to: { opacity: 1, transform: 'none' } },
        'slide-up': { from: { transform: 'translateY(100%)' }, to: { transform: 'none' } },
        pop: { '0%': { transform: 'scale(1)' }, '40%': { transform: 'scale(1.25)' }, '100%': { transform: 'scale(1)' } },
      },
      animation: {
        shimmer: 'shimmer 1.4s infinite',
        'fade-up': 'fade-up .35s ease-out both',
        'slide-up': 'slide-up .28s cubic-bezier(.2,.8,.2,1) both',
        pop: 'pop .35s ease-out',
      },
    },
  },
  plugins: [],
};
