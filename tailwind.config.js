/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        clinical: {
          50: '#eef4fb',
          100: '#d7e5f5',
          200: '#b0cbea',
          300: '#7ea9db',
          400: '#4b82c7',
          500: '#2c62ac',
          600: '#1f4c8c',
          700: '#1a3d70',
          800: '#17325b',
          900: '#132a4b',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
    },
  },
  plugins: [],
};
