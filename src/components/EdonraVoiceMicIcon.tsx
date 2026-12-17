import React from 'react';

interface EdonraVoiceMicIconProps {
  state?: 'idle' | 'listening' | 'speaking' | 'thinking';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export const EdonraVoiceMicIcon: React.FC<EdonraVoiceMicIconProps> = ({
  state = 'idle',
  size = 'md',
  className = '',
}) => {
  const dimensionClass =
    size === 'sm' ? 'w-4 h-4' : size === 'lg' ? 'w-8 h-8' : 'w-5 h-5';

  return (
    <div
      className={`relative flex items-center justify-center ${dimensionClass} ${className}`}
      aria-label={`EDONRA Voice AI (${state})`}
    >
      {state === 'idle' && (
        /* Subtle, elegant EDONRA Voice Core with resting aura */
        <div className="relative flex items-center justify-center w-full h-full">
          {/* Subtle outer gradient halo */}
          <div className="absolute inset-0 rounded-full bg-gradient-to-tr from-indigo-500/20 via-rose-500/15 to-amber-500/20 opacity-70 group-hover:opacity-100 transition-opacity" />
          
          {/* Main geometric voice orb */}
          <svg
            viewBox="0 0 24 24"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="w-full h-full text-indigo-600 transition-transform group-hover:scale-105 duration-200"
          >
            {/* Outer resonant sound ring */}
            <circle
              cx="12"
              cy="12"
              r="9.5"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeOpacity="0.35"
              strokeDasharray="2 2"
            />
            {/* Inner dynamic acoustic ring */}
            <circle
              cx="12"
              cy="12"
              r="6.5"
              stroke="url(#edonra-idle-gradient)"
              strokeWidth="1.8"
            />
            {/* Central energy core */}
            <circle cx="12" cy="12" r="3" fill="url(#edonra-core-gradient)" />

            <defs>
              <linearGradient
                id="edonra-idle-gradient"
                x1="4"
                y1="4"
                x2="20"
                y2="20"
                gradientUnits="userSpaceOnUse"
              >
                <stop stopColor="#6366F1" />
                <stop offset="0.5" stopColor="#8B5CF6" />
                <stop offset="1" stopColor="#EC4899" />
              </linearGradient>
              <linearGradient
                id="edonra-core-gradient"
                x1="9"
                y1="9"
                x2="15"
                y2="15"
                gradientUnits="userSpaceOnUse"
              >
                <stop stopColor="#4F46E5" />
                <stop offset="1" stopColor="#7C3AED" />
              </linearGradient>
            </defs>
          </svg>
        </div>
      )}

      {state === 'listening' && (
        /* Dynamic pulsing audio ripple rings for active listening */
        <div className="relative flex items-center justify-center w-full h-full">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60 duration-1000" />
          <svg
            viewBox="0 0 24 24"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="relative w-full h-full text-emerald-600 animate-pulse"
          >
            <circle
              cx="12"
              cy="12"
              r="9.5"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeOpacity="0.4"
            />
            <circle
              cx="12"
              cy="12"
              r="6"
              stroke="#059669"
              strokeWidth="2"
            />
            <circle cx="12" cy="12" r="3" fill="#10B981" />
          </svg>
        </div>
      )}

      {state === 'speaking' && (
        /* Smooth multi-frequency audio harmonic wave animation */
        <div className="flex items-center justify-center gap-[2px] w-full h-full px-0.5">
          <span className="w-[2.5px] bg-indigo-600 rounded-full animate-pulse h-2 duration-300" />
          <span className="w-[2.5px] bg-indigo-500 rounded-full animate-pulse h-4 duration-500 delay-75" />
          <span className="w-[2.5px] bg-purple-600 rounded-full animate-pulse h-5 duration-700 delay-150" />
          <span className="w-[2.5px] bg-rose-500 rounded-full animate-pulse h-3.5 duration-400 delay-100" />
          <span className="w-[2.5px] bg-indigo-600 rounded-full animate-pulse h-2 duration-300 delay-200" />
        </div>
      )}

      {state === 'thinking' && (
        /* Harmonic orbit thinking animation */
        <div className="relative flex items-center justify-center w-full h-full">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="w-full h-full animate-spin text-indigo-600"
            style={{ animationDuration: '2.5s' }}
          >
            <circle
              cx="12"
              cy="12"
              r="8"
              stroke="currentColor"
              strokeWidth="2"
              strokeOpacity="0.2"
            />
            <path
              d="M12 4C16.4183 4 20 7.58172 20 12"
              stroke="url(#edonra-spin-grad)"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <defs>
              <linearGradient id="edonra-spin-grad" x1="12" y1="4" x2="20" y2="12">
                <stop stopColor="#6366F1" />
                <stop offset="1" stopColor="#EC4899" />
              </linearGradient>
            </defs>
          </svg>
        </div>
      )}
    </div>
  );
};
