import type { Config } from "tailwindcss";
const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: { sans: ["Poppins", "system-ui", "sans-serif"] },
      borderRadius: { xl: "12px" },
      colors: {
        brand: { DEFAULT: "#1877f2", dark: "#0f5fd0", soft: "#e8f1fe" },
        ink: "#16233a",
      },
      boxShadow: { card: "0 1px 3px rgba(16,35,64,.08), 0 8px 24px -12px rgba(16,35,64,.18)" },
    },
  },
  plugins: [],
};
export default config;
