import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        ink: "#17211b",
        guard: {
          50: "#f2f8f3",
          100: "#e2f0e5",
          200: "#c4e2cc",
          300: "#98cba5",
          400: "#67ad7d",
          500: "#478d60",
          600: "#35734b",
          700: "#2b5c3d",
          800: "#254a33",
          900: "#1f3d2b",
          950: "#0e2117",
        },
      },
      boxShadow: {
        card: "0 1px 2px rgba(16, 24, 40, 0.03), 0 8px 24px rgba(16, 24, 40, 0.04)",
        float: "0 16px 48px rgba(16, 24, 40, 0.16)",
      },
      fontFamily: {
        sans: ["Inter", "ui-sans-serif", "system-ui", "-apple-system", "BlinkMacSystemFont", "Segoe UI", "sans-serif"],
      },
    },
  },
  plugins: [],
};

export default config;
