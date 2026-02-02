/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./views/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/**/*.{js,ts,jsx,tsx,mdx}"
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'sans-serif'],
        display: ['Outfit', 'sans-serif'],
      },
      colors: {
        primary: '#EAB308', // OBPC Gold
        brand: {
          950: '#020617', // Deep Navy Background
          900: '#0b1120', // Card Secondary
          800: '#1e293b', // Borders/Hover
          700: '#334155',
        },
      },
      borderRadius: {
        'obpc': '40px',
        'xl': '1rem',
        '2xl': '1.5rem',
        '3xl': '2rem',
      },
      letterSpacing: {
        tighter: '-0.05em',
        widest: '0.2em',
        extreme: '0.3em',
      },
      animation: {
        'pulse-slow': 'pulse 4s cubic-bezier(0.4, 0, 0.6, 1) infinite',
      }
    }
  },
  plugins: [],
}