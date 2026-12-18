import React from "react";

export interface LunaZLogoProps {
  size?: "xs" | "sm" | "md" | "lg" | "xl" | "2xl";
  variant?: "glass-dark" | "gradient" | "minimal" | "indigo" | "neon";
  className?: string;
  withGlow?: boolean;
}

export type AidoLogoProps = LunaZLogoProps;

/**
 * LUNA Z Brand Logo Component
 * Sleek geometric hex-diamond and neon Z-nexus emblem.
 */
export const LunaZLogo: React.FC<LunaZLogoProps> = React.memo(
  ({ size = "md", variant = "glass-dark", className = "", withGlow = true }) => {
    const sizeClasses = {
      xs: "h-6 w-6",
      sm: "h-8 w-8",
      md: "h-9 w-9 sm:h-10 sm:w-10",
      lg: "h-12 w-12 sm:h-14 sm:w-14",
      xl: "h-16 w-16 sm:h-20 sm:w-20",
      "2xl": "h-20 w-20 sm:h-24 sm:w-24",
    }[size];

    const iconPadding = {
      xs: "p-1",
      sm: "p-1.5",
      md: "p-2",
      lg: "p-2.5",
      xl: "p-3.5",
      "2xl": "p-4",
    }[size];

    const containerClasses = {
      "glass-dark":
        "bg-slate-950 text-white border border-sky-500/30 shadow-md shadow-sky-950/30",
      gradient:
        "bg-gradient-to-br from-sky-600 via-indigo-700 to-slate-950 text-white shadow-md shadow-sky-500/25 border border-sky-400/30",
      indigo:
        "bg-gradient-to-br from-slate-950 to-indigo-950 text-white shadow-md shadow-sky-500/20 border border-sky-400/40",
      neon:
        "bg-slate-950 text-white border border-sky-400/50 shadow-sm shadow-sky-500/30",
      minimal: "bg-slate-900 text-sky-400 border border-slate-800",
    }[variant];

    return (
      <div
        className={`relative inline-flex items-center justify-center rounded-2xl transition-transform duration-200 ${sizeClasses} ${containerClasses} ${className}`}
      >
        {withGlow && (
          <div
            className="absolute -inset-1 -z-10 rounded-2xl bg-gradient-to-r from-sky-500/25 via-indigo-500/20 to-cyan-400/25 blur-sm"
            aria-hidden="true"
          />
        )}

        <svg
          viewBox="0 0 48 48"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={`h-full w-full ${iconPadding}`}
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="lunaz-grad-primary" x1="8" y1="8" x2="40" y2="40" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#38BDF8" />
              <stop offset="50%" stopColor="#0EA5E9" />
              <stop offset="100%" stopColor="#818CF8" />
            </linearGradient>

            <linearGradient id="lunaz-core-grad" x1="16" y1="16" x2="32" y2="32" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="100%" stopColor="#BAE6FD" />
            </linearGradient>
          </defs>

          {/* Geometric Hex-Diamond Frame */}
          <path
            d="M24 6L40 16.5V31.5L24 42L8 31.5V16.5L24 6Z"
            stroke="url(#lunaz-grad-primary)"
            strokeWidth="2.3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* LUNA Z Vector Glyph */}
          <path
            d="M16 17H32L16 31H32"
            stroke="url(#lunaz-core-grad)"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Orbital Spark Nodes */}
          <circle cx="33" cy="17" r="2.2" fill="#38BDF8" />
          <circle cx="15" cy="31" r="2.2" fill="#818CF8" />
        </svg>
      </div>
    );
  }
);

export const AidoLogo = LunaZLogo;
