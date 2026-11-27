/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx,ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["'Plus Jakarta Sans'", "system-ui", "sans-serif"],
        heritage: ["'Cinzel'", "serif"],
      },
      colors: {
        heritage: {
          night: "#0a0e17",
          card: "#111726",
          gold: "#f59e0b",
          amber: "#d97706",
          emerald: "#059669",
          terracotta: "#c2410c",
        },
      },
    },
  },
  plugins: [],
};
