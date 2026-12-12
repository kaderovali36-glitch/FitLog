/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        tg: {
          bg: 'var(--tg-theme-bg-color, #0f1117)',
          secondary: 'var(--tg-theme-secondary-bg-color, #181b24)',
          text: 'var(--tg-theme-text-color, #f4f6fb)',
          hint: 'var(--tg-theme-hint-color, #8e96a8)',
          link: 'var(--tg-theme-link-color, #4ea8ff)',
          button: 'var(--tg-theme-button-color, #2f80ed)',
          buttonText: 'var(--tg-theme-button-text-color, #ffffff)',
          destructive: 'var(--tg-theme-destructive-text-color, #ff5d5d)',
        },
      },
    },
  },
  plugins: [],
};
