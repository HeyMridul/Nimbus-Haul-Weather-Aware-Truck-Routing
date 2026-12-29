/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#1a1033",
        sky: {
          100: "#e0f2fe",
          300: "#7dd3fc",
          400: "#38bdf8",
        },
        grass: "#86efac",
        sun: "#fde047",
        coral: "#fb7185",
        grape: "#c084fc",
      },
      fontFamily: {
        sans: ["Nunito", "ui-rounded", "system-ui"],
        display: ["Fredoka", "Nunito", "sans-serif"],
      },
      boxShadow: {
        comic: "0 6px 0 0 #1a1033",
        "comic-sm": "0 4px 0 0 #1a1033",
      },
    },
  },
  plugins: [],
};
