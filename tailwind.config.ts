import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        slate: {
          850: "#1E293B",
          950: "#0F172A",
        },
        brand: {
          dark: "#1E293B",
          darker: "#0F172A",
          blue: "#1A56DB",
          "blue-light": "#3B82F6",
          "blue-dark": "#1E40AF",
        },
        accent: {
          blue: "#1A56DB",
          amber: "#F59E0B",
          "amber-light": "#FBBF24",
          "amber-dark": "#D97706",
        },
        warning: {
          50: "#FFFBEB",
          100: "#FEF3C7",
          200: "#FDE68A",
          300: "#FCD34D",
          400: "#FBBF24",
          500: "#F59E0B",
          600: "#D97706",
          700: "#B45309",
          800: "#92400E",
          900: "#78350F",
        },
        arena: {
          bg: "#0B1120",
          surface: "#1E293B",
          border: "#334155",
          text: "#E2E8F0",
          muted: "#94A3B8",
        },
      },
      fontFamily: {
        heading: ["var(--font-heading)", "system-ui", "sans-serif"],
        body: ["var(--font-body)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "monospace"],
      },
      boxShadow: {
        glow: "0 0 15px rgba(26, 86, 219, 0.5)",
        "glow-amber": "0 0 15px rgba(245, 158, 11, 0.5)",
        "glow-sm": "0 0 8px rgba(26, 86, 219, 0.3)",
      },
      backgroundImage: {
        "gradient-radial": "radial-gradient(var(--tw-gradient-stops))",
        "arena-gradient":
          "linear-gradient(135deg, #0B1120 0%, #1E293B 50%, #0B1120 100%)",
      },
      animation: {
        "pulse-glow": "pulse-glow 2s ease-in-out infinite",
        "slide-up": "slide-up 0.3s ease-out",
        "fade-in": "fade-in 0.2s ease-out",
      },
      keyframes: {
        "pulse-glow": {
          "0%, 100%": { boxShadow: "0 0 8px rgba(26, 86, 219, 0.3)" },
          "50%": { boxShadow: "0 0 20px rgba(26, 86, 219, 0.6)" },
        },
        "slide-up": {
          "0%": { transform: "translateY(10px)", opacity: "0" },
          "100%": { transform: "translateY(0)", opacity: "1" },
        },
        "fade-in": {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" },
        },
      },
    },
  },
  plugins: [],
};

export default config;
