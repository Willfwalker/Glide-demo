/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./app/**/*.{js,jsx,ts,tsx}",
    "./components/**/*.{js,jsx,ts,tsx}",
  ],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: "#1E293B",
          50: "#F8FAFC",
          100: "#F1F5F9",
          200: "#E2E8F0",
          300: "#CBD5E1",
          400: "#94A3B8",
          500: "#64748B",
          600: "#475569",
          700: "#334155",
          800: "#1E293B",
          900: "#0F172A",
        },
        accent: {
          DEFAULT: "#4169E1",
          light: "#5A7FE8",
          dark: "#3457B2",
        },
        glide: {
          blue: "#4169E1",
          "blue-20": "rgba(65, 105, 225, 0.2)",
          "blue-10": "rgba(65, 105, 225, 0.1)",
        },
        background: {
          light: "#FFFFFF",
          dark: "#0F172A",
        },
      },
      fontFamily: {
        sans: ["SpaceMono", "System"],
      },
    },
  },
  plugins: [],
};
