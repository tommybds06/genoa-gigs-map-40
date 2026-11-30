import type { Config } from "tailwindcss";

export default {
  // `hover:` solo dove c'è un puntatore vero: sul telefono il tocco lasciava
  // gli elementi in hover («appiccicato») finché non si toccava altrove.
  future: { hoverOnlyWhenSupported: true },
  darkMode: ["class"],
  content: ["./pages/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./app/**/*.{ts,tsx}", "./src/**/*.{ts,tsx}"],
  prefix: "",
  theme: {
    container: {
      center: true,
      padding: "1rem",
      screens: {
        "2xl": "1400px",
      },
    },
    extend: {
      fontFamily: {
        sans: ['Outfit', 'system-ui', 'sans-serif'],
      },
      colors: {
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
          // Variante scura leggibile: usare per TESTO arancio e bottoni con label
          // bianca. L'arancio di brand è troppo chiaro (1.9:1 su crema).
          strong: "hsl(var(--primary-strong))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        field: "hsl(var(--field))",
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
        sidebar: {
          DEFAULT: "hsl(var(--sidebar-background))",
          foreground: "hsl(var(--sidebar-foreground))",
          primary: "hsl(var(--sidebar-primary))",
          "primary-foreground": "hsl(var(--sidebar-primary-foreground))",
          accent: "hsl(var(--sidebar-accent))",
          "accent-foreground": "hsl(var(--sidebar-accent-foreground))",
          border: "hsl(var(--sidebar-border))",
          ring: "hsl(var(--sidebar-ring))",
        },
        brand: {
          orange: "hsl(var(--brand-orange))",
          "orange-ink": "hsl(var(--brand-orange-ink))",
          blue: "hsl(var(--brand-blue))",
          "blue-ink": "hsl(var(--brand-blue-ink))",
          amber: "hsl(var(--brand-amber))",
        },
        // Le superfici di carta. `paper` = fondo, `sheet` = la card.
        paper: {
          DEFAULT: "hsl(var(--paper))",
          sheet: "hsl(var(--paper-sheet))",
          sunken: "hsl(var(--paper-sunken))",
          line: "hsl(var(--paper-line))",
        },
        ink: {
          DEFAULT: "hsl(var(--ink))",
          soft: "hsl(var(--ink-soft))",
        },
        employer: {
          DEFAULT: "hsl(var(--employer))",
          foreground: "hsl(var(--employer-foreground))",
          50: "hsl(var(--employer-50))",
          100: "hsl(var(--employer-100))",
          700: "hsl(var(--employer-700))",
          800: "hsl(var(--employer-800))",
        },
        // Stati semantici: NON seguono il dual-theme (un errore è rosso sia per
        // worker che per employer). Le varianti "soft" sono i fondi dei badge.
        success: {
          DEFAULT: "hsl(var(--success))",
          foreground: "hsl(var(--success-foreground))",
          soft: "hsl(var(--success-soft))",
          "soft-foreground": "hsl(var(--success-soft-foreground))",
        },
        warning: {
          DEFAULT: "hsl(var(--warning))",
          foreground: "hsl(var(--warning-foreground))",
          soft: "hsl(var(--warning-soft))",
          "soft-foreground": "hsl(var(--warning-soft-foreground))",
        },
        danger: {
          DEFAULT: "hsl(var(--danger))",
          foreground: "hsl(var(--danger-foreground))",
          soft: "hsl(var(--danger-soft))",
          "soft-foreground": "hsl(var(--danger-soft-foreground))",
        },
        info: {
          soft: "hsl(var(--info-soft))",
          "soft-foreground": "hsl(var(--info-soft-foreground))",
        },
        neutral: {
          DEFAULT: "hsl(var(--neutral))",
          soft: "hsl(var(--neutral-soft))",
          "soft-foreground": "hsl(var(--neutral-soft-foreground))",
        },
      },
      // Scala monotona e prevedibile. Prima era incoerente: rounded-sm (0.75rem)
      // valeva quanto il rounded-xl di default di Tailwind.
      borderRadius: {
        sm: "calc(var(--radius) - 0.5rem)",   /* 0.5rem  */
        md: "calc(var(--radius) - 0.25rem)",  /* 0.75rem */
        lg: "var(--radius)",                  /* 1rem    */
        xl: "calc(var(--radius) + 0.25rem)",  /* 1.25rem */
        "2xl": "calc(var(--radius) + 0.5rem)", /* 1.5rem  */
        "3xl": "calc(var(--radius) + 1rem)",  /* 2rem    */
      },
      // Outfit ha un'x-height generosa: alle misure display serve tracking
      // negativo, ai corpi piccoli interlinea più ariosa.
      fontSize: {
        xs: ["0.75rem", { lineHeight: "1.125rem", letterSpacing: "0.01em" }],
        sm: ["0.875rem", { lineHeight: "1.3125rem", letterSpacing: "0" }],
        base: ["1rem", { lineHeight: "1.5rem", letterSpacing: "-0.005em" }],
        lg: ["1.125rem", { lineHeight: "1.625rem", letterSpacing: "-0.01em" }],
        xl: ["1.25rem", { lineHeight: "1.75rem", letterSpacing: "-0.015em" }],
        "2xl": ["1.5rem", { lineHeight: "1.9375rem", letterSpacing: "-0.02em" }],
        "3xl": ["1.875rem", { lineHeight: "2.25rem", letterSpacing: "-0.025em" }],
        "4xl": ["2.25rem", { lineHeight: "2.5rem", letterSpacing: "-0.03em" }],
      },
      boxShadow: {
        "material-sm": "var(--shadow-sm)",
        "material-md": "var(--shadow-md)",
        "material-lg": "var(--shadow-lg)",
        "material-xl": "var(--shadow-xl)",
      },
      keyframes: {
        "accordion-down": {
          from: { height: "0" },
          to: { height: "var(--radix-accordion-content-height)" },
        },
        "accordion-up": {
          from: { height: "var(--radix-accordion-content-height)" },
          to: { height: "0" },
        },
        "fade-in": {
          from: { opacity: "0", transform: "translateY(8px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
        "scale-in": {
          from: { opacity: "0", transform: "scale(0.95)" },
          to: { opacity: "1", transform: "scale(1)" },
        },
        "pulse-soft": {
          "0%, 100%": { opacity: "1" },
          "50%": { opacity: "0.6" },
        },
      },
      animation: {
        "accordion-down": "accordion-down 0.2s ease-out",
        "accordion-up": "accordion-up 0.2s ease-out",
        "fade-in": "fade-in 0.3s ease-out",
        "scale-in": "scale-in 0.2s ease-out",
        "pulse-soft": "pulse-soft 2s ease-in-out infinite",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
} satisfies Config;
