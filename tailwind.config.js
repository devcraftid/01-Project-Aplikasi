/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        cream: {
          50: '#FDFBF7',
          100: '#FAF6F0',
          200: '#F5EFE6',
        },
        beige: {
          100: '#EFE7DA',
          200: '#E6D9C6',
          300: '#D8C5AB',
        },
        brown: {
          400: '#A68A73',
          500: '#8B6B52',
          600: '#6F523C',
          700: '#5C4033',
          800: '#463026',
          900: '#32211A',
        },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'sans-serif'],
      },
      boxShadow: {
        soft: '0 2px 12px -2px rgba(70, 48, 38, 0.07)',
        card: '0 4px 20px -4px rgba(70, 48, 38, 0.08)',
      },
    },
  },
  plugins: [],
};
