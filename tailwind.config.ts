import type { Config } from "tailwindcss";

// The same look as the group's ERP (GemLog OS, Baza-web/BazaWeb): warm paper, a dark side
// menu, gold, and serif titles. `slate` is redefined as a warm grey, so every page follows.
const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-sans)", "ui-sans-serif", "system-ui", "sans-serif"],
        display: ["var(--font-display)", "Georgia", "serif"],
      },
      colors: {
        brand: {
          50: "#fdf7ed", 100: "#faecd2", 200: "#f3d49e", 300: "#eab868", 400: "#dd9a3c",
          500: "#c9801f", 600: "#a66316", 700: "#824a15", 800: "#6b3c17", 900: "#5a3217",
        },
        slate: {
          50: "#faf8f5", 100: "#f3eee7", 200: "#e9e3db", 300: "#d3cac0", 400: "#7d7268",
          500: "#655a50", 600: "#5c5248", 700: "#453c34", 800: "#2d2620", 900: "#1c1917",
        },
        ink: { DEFAULT: "#1c1917", soft: "#cfc9c3", faint: "#a89e95" }, // on the dark menu
      },
      boxShadow: {
        card: "0 1px 3px rgba(28,25,23,.05), 0 8px 24px -10px rgba(28,25,23,.10)",
        lift: "0 2px 6px rgba(28,25,23,.08), 0 16px 32px -12px rgba(166,99,22,.22)",
        gold: "0 4px 14px -4px rgba(166,99,22,.4)",
      },
    },
  },
  plugins: [],
};

export default config;
