/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        siat: {
          50: '#f0f5fa',
          100: '#e1ecf5',
          200: '#c3daec',
          600: '#1e5f8a',
          700: '#174a6d',
          800: '#133d59',
          900: '#0c273a',
        }
      }
    },
  },
  plugins: [],
}
