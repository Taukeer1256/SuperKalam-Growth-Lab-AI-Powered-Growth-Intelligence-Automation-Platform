import type { Config } from "tailwindcss";
import tailwindcssAnimate from "tailwindcss-animate";

const config: Config = {
  darkMode: ["class"],
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          '"Plus Jakarta Sans"',
          '"DM Sans"',
          '"Manrope"',
          '"Inter"',
          "system-ui",
          "sans-serif",
        ],
      },
      colors: {
        border: "var(--border-subtle)",
        input: "var(--border-subtle)",
        ring: "var(--accent-primary)",
        background: "var(--bg-app)",
        foreground: "var(--text-primary)",
        sidebar: "var(--bg-sidebar)",
        surface: "var(--bg-surface)",
        elevated: "var(--bg-elevated)",
        coral: "var(--coral)",
        mint: "var(--mint)",
        yellow: "var(--yellow)",
        purple: "var(--purple)",
        cyan: "var(--cyan)",
        pastel: {
          purple: "var(--purple-soft)",
          coral: "var(--coral-soft)",
          mint: "var(--mint-soft)",
          yellow: "var(--yellow-soft)",
          cyan: "var(--cyan-soft)",
        },
        primary: {
          DEFAULT: "var(--accent-button)",
          hover: "var(--accent-hover)",
          foreground: "#FFFFFF",
          accent: "var(--accent-primary)",
        },
        secondary: {
          DEFAULT: "var(--bg-elevated)",
          foreground: "var(--text-primary)",
        },
        destructive: {
          DEFAULT: "var(--status-error)",
          foreground: "#FFFFFF",
        },
        muted: {
          DEFAULT: "var(--bg-elevated)",
          foreground: "var(--text-secondary)",
        },
        "text-muted": "var(--text-muted)",
        accent: {
          DEFAULT: "var(--bg-elevated)",
          foreground: "var(--text-primary)",
        },
        card: {
          DEFAULT: "var(--bg-surface)",
          foreground: "var(--text-primary)",
        },
        success: "var(--status-success)",
        warning: "var(--status-warning)",
      },
      boxShadow: {
        soft: "var(--card-shadow)",
        "soft-hover": "var(--card-shadow-hover)",
      },
      borderRadius: {
        xl: "1rem",
        lg: "var(--radius)",
        md: "0.75rem",
        sm: "0.5rem",
      },
    },
  },
  plugins: [tailwindcssAnimate],
};
export default config;
