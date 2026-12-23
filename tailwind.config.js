/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          '-apple-system',
          'BlinkMacSystemFont',
          '"Segoe UI"',
          'Roboto',
          'Helvetica',
          'Arial',
          'sans-serif',
        ],
      },
      colors: {
        ig: {
          bg: '#000000',
          surface: '#121212',
          elevated: '#1C1C1E',
          border: '#262626',
          muted: '#A8A8A8',
          blue: '#0095F6',
          pink: '#FF3040',
        },
      },
      keyframes: {
        'pop-in': {
          '0%': { opacity: '0', transform: 'scale(0.85) translateY(6px)' },
          '100%': { opacity: '1', transform: 'scale(1) translateY(0)' },
        },
        'heart-burst': {
          '0%': { opacity: '0', transform: 'scale(0.4)' },
          '40%': { opacity: '1', transform: 'scale(1.25)' },
          '70%': { opacity: '1', transform: 'scale(0.95)' },
          '100%': { opacity: '0', transform: 'scale(1.15)' },
        },
        'typing-dot': {
          '0%, 60%, 100%': { transform: 'translateY(0)', opacity: '0.4' },
          '30%': { transform: 'translateY(-4px)', opacity: '1' },
        },
      },
      animation: {
        'pop-in': 'pop-in 0.18s cubic-bezier(0.22, 1, 0.36, 1) forwards',
        'heart-burst': 'heart-burst 0.7s ease-out forwards',
        'typing-dot': 'typing-dot 1.2s infinite ease-in-out',
      },
    },
  },
  plugins: [],
};
