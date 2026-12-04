import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          50: "#eef4ff",
          100: "#d9e6ff",
          200: "#b3ccff",
          300: "#80aaff",
          400: "#4d82ff",
          500: "#265df0",
          600: "#1a46c4",
          700: "#16399a",
          800: "#152f78",
          900: "#152a60",
        },
      },
    },
  },
  plugins: [],
};

export default config;
