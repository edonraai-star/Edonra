import React from "react";

export interface EDONRALogoProps {
  size?: "xs" | "sm" | "md" | "lg" | "xl" | "2xl";
  variant?: "glass-dark" | "gradient" | "minimal" | "indigo";
  className?: string;
  withGlow?: boolean;
}

export type AidoLogoProps = EDONRALogoProps;
export type EdonraLogoProps = EDONRALogoProps;

/**
 * EDONRA Brand Logo Component
 * Sleek, modern geometric neural-spark emblem representing intelligence, 
 * precision, and student guidance.
 */
export const EDONRALogo: React.FC<EDONRALogoProps> = React.memo(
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
        "bg-slate-950 text-white border border-slate-800/80 shadow-md shadow-indigo-950/30",
      gradient:
        "bg-gradient-to-br from-indigo-600 via-indigo-700 to-violet-900 text-white shadow-md shadow-indigo-500/25 border border-indigo-400/20",
      indigo:
        "bg-indigo-600 text-white shadow-md shadow-indigo-600/30 border border-indigo-500/30",
      minimal: "bg-slate-900 text-indigo-400 border border-slate-800",
    }[variant];

    return (
      <div
        className={`relative inline-flex items-center justify-center rounded-2xl transition-transform duration-200 ${sizeClasses} ${containerClasses} ${className}`}
      >
        {/* Ambient Glow */}
        {withGlow && (
          <div
            className="absolute -inset-1 -z-10 rounded-2xl bg-gradient-to-r from-indigo-500/25 via-blue-500/20 to-sky-500/25 blur-sm transition-opacity duration-300 group-hover:opacity-100"
            aria-hidden="true"
          />
        )}

        {/* EDONRA Vector Emblem: Modern Neural Spark & E-Nexus */}
        <svg
          viewBox="0 0 48 48"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={`h-full w-full ${iconPadding}`}
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="edonra-grad-primary" x1="8" y1="8" x2="40" y2="40" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#818CF8" />
              <stop offset="50%" stopColor="#6366F1" />
              <stop offset="100%" stopColor="#38BDF8" />
            </linearGradient>

            <linearGradient id="edonra-core-grad" x1="16" y1="16" x2="32" y2="32" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="100%" stopColor="#93C5FD" />
            </linearGradient>
          </defs>

          {/* Geometric Diamond Shell */}
          <path
            d="M24 6L40 16.5V31.5L24 42L8 31.5V16.5L24 6Z"
            stroke="url(#edonra-grad-primary)"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Stylized EDONRA Neural Lines */}
          <path
            d="M16 18H32M16 24H28M16 30H32"
            stroke="#93C5FD"
            strokeWidth="2.2"
            strokeLinecap="round"
          />

          {/* Vertical Synthesis Spine */}
          <path
            d="M16 18V30"
            stroke="url(#edonra-grad-primary)"
            strokeWidth="2.5"
            strokeLinecap="round"
          />

          {/* Central Radiant Spark */}
          <circle cx="34" cy="24" r="2.5" fill="url(#edonra-core-grad)" />
          <circle cx="24" cy="6" r="1.5" fill="#818CF8" />
          <circle cx="24" cy="42" r="1.5" fill="#38BDF8" />
        </svg>
      </div>
    );
  }
);

export const EdonraLogo = EDONRALogo;
export const AidoLogo = EDONRALogo;

