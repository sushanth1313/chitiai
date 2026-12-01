/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      colors: {
        chitti: {
          bg: '#F6F4FF',
          surface: '#FFFFFF',
          lavender: '#EDE9FE',
          indigo: '#5B4DF5',
          violet: '#6D5DF6',
          deep: '#4338CA',
          ink: '#1A1833',
          muted: '#6B6A85',
        },
      },
      boxShadow: {
        'chitti-card': '0 8px 30px rgba(91, 77, 245, 0.06)',
        'chitti-card-hover': '0 14px 36px rgba(91, 77, 245, 0.12)',
        'chitti-input': '0 10px 35px rgba(91, 77, 245, 0.10)',
        'chitti-btn': '0 8px 22px rgba(91, 77, 245, 0.30)',
      },
      keyframes: {
        'fade-in': {
          '0%': { opacity: '0', transform: 'translateY(-6px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
      },
      animation: {
        'fade-in': 'fade-in 0.2s ease-out',
      },
    },
  },
  plugins: [],
};
