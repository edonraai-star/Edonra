import React from 'react';

interface PluginBrandLogoProps {
  pluginId: string;
  size?: number;
  className?: string;
}

export const PluginBrandLogo: React.FC<PluginBrandLogoProps> = React.memo(
  ({ pluginId, size = 36, className = '' }) => {
    const style = { width: size, height: size };

    switch (pluginId) {
      case 'google_drive':
        return (
          <div
            style={style}
            className={`flex shrink-0 items-center justify-center rounded-xl bg-slate-50 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 p-1.5 ${className}`}
          >
            <svg viewBox="0 0 24 24" className="h-full w-full" fill="none">
              <path d="M8.5 3.5L2 14.8l3.2 5.4 6.5-11.3L8.5 3.5z" fill="#0066DA" />
              <path d="M15.5 3.5h-7l6.5 11.3h7L15.5 3.5z" fill="#00AC47" />
              <path d="M5.2 20.2h13.6l3.2-5.4H8.4l-3.2 5.4z" fill="#FFBA00" />
            </svg>
          </div>
        );

      case 'gmail':
        return (
          <div
            style={style}
            className={`flex shrink-0 items-center justify-center rounded-xl bg-slate-50 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 p-1.5 ${className}`}
          >
            <svg viewBox="0 0 24 24" className="h-full w-full" fill="none">
              <path d="M2 7v11a2 2 0 002 2h2v-8.5l6 4.5 6-4.5V20h2a2 2 0 002-2V7l-10 7.2L2 7z" fill="#EA4335" />
              <path d="M2 7l4 3v10H4a2 2 0 01-2-2V7z" fill="#4285F4" />
              <path d="M22 7l-4 3v10h2a2 2 0 002-2V7z" fill="#34A853" />
            </svg>
          </div>
        );

      case 'google_calendar':
        return (
          <div
            style={style}
            className={`flex shrink-0 items-center justify-center rounded-xl bg-slate-50 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 p-1.5 ${className}`}
          >
            <svg viewBox="0 0 24 24" className="h-full w-full" fill="none">
              <rect x="3" y="4" width="18" height="17" rx="3" fill="#4285F4" />
              <rect x="6.5" y="7.5" width="11" height="10" rx="1.5" fill="#fff" />
              <text x="12" y="15" textAnchor="middle" fill="#1967D2" fontSize="8" fontWeight="800" fontFamily="sans-serif">31</text>
            </svg>
          </div>
        );

      case 'google_photos':
        return (
          <div
            style={style}
            className={`flex shrink-0 items-center justify-center rounded-xl bg-slate-50 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 p-1.5 ${className}`}
          >
            <svg viewBox="0 0 24 24" className="h-full w-full" fill="none">
              <path d="M12 12H5.5A3.5 3.5 0 019 8.5V12z" fill="#FBBC04" />
              <path d="M12 12V5.5A3.5 3.5 0 0115.5 9H12z" fill="#EA4335" />
              <path d="M12 12h6.5a3.5 3.5 0 01-3.5 3.5H12z" fill="#4285F4" />
              <path d="M12 12v6.5A3.5 3.5 0 018.5 15H12z" fill="#34A853" />
            </svg>
          </div>
        );

      case 'google_gemini':
      case 'google_flow':
      case 'gemini_veo':
        return (
          <div
            style={style}
            className={`flex shrink-0 items-center justify-center rounded-xl bg-sky-50 dark:bg-sky-950/80 border border-sky-200 dark:border-sky-800 p-1.5 ${className}`}
          >
            <svg viewBox="0 0 24 24" className="h-full w-full" fill="none">
              <path
                d="M12 2c1 5.2 4.8 9 10 10-5.2 1-9 4.8-10 10-1-5.2-4.8-9-10-10 5.2-1 9-4.8 10-10z"
                fill={pluginId === 'google_flow' ? '#06B6D4' : '#0284C7'}
              />
            </svg>
          </div>
        );

      case 'google_docs':
        return (
          <div
            style={style}
            className={`flex shrink-0 items-center justify-center rounded-xl bg-blue-50 dark:bg-blue-950/70 border border-blue-200 dark:border-blue-800 p-1.5 ${className}`}
          >
            <svg viewBox="0 0 24 24" className="h-full w-full" fill="none">
              <path d="M6 2h8l5 5v15a1 1 0 01-1 1H6a1 1 0 01-1-1V3a1 1 0 011-1z" fill="#2563EB" />
              <path d="M14 2l5 5h-5V2z" fill="#93C5FD" />
              <path d="M8 11h8M8 14.5h8M8 18h5" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </div>
        );

      case 'google_sheets':
        return (
          <div
            style={style}
            className={`flex shrink-0 items-center justify-center rounded-xl bg-emerald-50 dark:bg-emerald-950/70 border border-emerald-200 dark:border-emerald-800 p-1.5 ${className}`}
          >
            <svg viewBox="0 0 24 24" className="h-full w-full" fill="none">
              <path d="M6 2h8l5 5v15a1 1 0 01-1 1H6a1 1 0 01-1-1V3a1 1 0 011-1z" fill="#16A34A" />
              <rect x="8" y="10" width="8" height="8" rx="1" stroke="#fff" strokeWidth="1.4" />
              <path d="M8 14h8M12 10v8" stroke="#fff" strokeWidth="1.2" />
            </svg>
          </div>
        );

      case 'google_tasks':
      case 'google_picker':
        return (
          <div
            style={style}
            className={`flex shrink-0 items-center justify-center rounded-xl bg-sky-50 dark:bg-sky-950/70 border border-sky-200 dark:border-sky-800 p-1.5 ${className}`}
          >
            <svg viewBox="0 0 24 24" className="h-full w-full" fill="none">
              <circle cx="12" cy="12" r="9.5" fill="#0EA5E9" />
              <path d="M8 12.5l2.8 2.8L16.5 9" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
        );

      case 'google_maps':
        return (
          <div
            style={style}
            className={`flex shrink-0 items-center justify-center rounded-xl bg-emerald-50 dark:bg-emerald-950/70 border border-emerald-200 dark:border-emerald-800 p-1.5 ${className}`}
          >
            <svg viewBox="0 0 24 24" className="h-full w-full" fill="none">
              <path d="M12 2C8.1 2 5 5.1 5 9c0 5.3 7 13 7 13s7-7.7 7-13c0-3.9-3.1-7-7-7z" fill="#10B981" />
              <circle cx="12" cy="9" r="2.7" fill="#fff" />
            </svg>
          </div>
        );

      case 'openai_api':
        return (
          <div
            style={style}
            className={`flex shrink-0 items-center justify-center rounded-xl bg-emerald-950 border border-emerald-800 p-1.5 ${className}`}
          >
            <svg viewBox="0 0 24 24" className="h-full w-full" fill="none">
              <circle cx="12" cy="12" r="7.5" stroke="#10A37F" strokeWidth="1.8" strokeDasharray="4 2" />
              <circle cx="12" cy="12" r="3" fill="#10A37F" />
            </svg>
          </div>
        );

      case 'anthropic_api':
        return (
          <div
            style={style}
            className={`flex shrink-0 items-center justify-center rounded-xl bg-amber-950 border border-amber-800 p-1.5 ${className}`}
          >
            <svg viewBox="0 0 24 24" className="h-full w-full" fill="none">
              <path d="M9 18L13.5 6h2.2L20 18h-2.3l-1-3h-4.4l-1 3H9zm3.9-5h3.2L14.5 8.5 12.9 13zM4 18L8.5 6h2.1L6.1 18H4z" fill="#F59E0B" />
            </svg>
          </div>
        );

      case 'perplexity_api':
        return (
          <div
            style={style}
            className={`flex shrink-0 items-center justify-center rounded-xl bg-cyan-950 border border-cyan-800 p-1.5 ${className}`}
          >
            <svg viewBox="0 0 24 24" className="h-full w-full" fill="none">
              <path d="M12 3v18M5 8l7 4 7-4M5 16l7-4 7 4M6 4l6 4 6-4" stroke="#22D3EE" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
        );

      case 'deepseek_api':
        return (
          <div
            style={style}
            className={`flex shrink-0 items-center justify-center rounded-xl bg-indigo-950 border border-indigo-800 p-1.5 ${className}`}
          >
            <svg viewBox="0 0 24 24" className="h-full w-full" fill="none">
              <path d="M4 13c2-5 7-7 12-5 2 .8 3.5 2.5 4 4.5-2.5 4-7.5 6-12.5 4.2C5.8 16 4.6 14.7 4 13z" fill="#6366F1" />
              <circle cx="15" cy="11.5" r="1.4" fill="#fff" />
            </svg>
          </div>
        );

      case 'grok_api':
        return (
          <div
            style={style}
            className={`flex shrink-0 items-center justify-center rounded-xl bg-slate-900 border border-slate-700 p-1.5 ${className}`}
          >
            <svg viewBox="0 0 24 24" className="h-full w-full" fill="none">
              <circle cx="12" cy="12" r="8" stroke="#E2E8F0" strokeWidth="1.8" />
              <path d="M7 17L17 7" stroke="#38BDF8" strokeWidth="2.2" strokeLinecap="round" />
            </svg>
          </div>
        );

      case 'groq_api':
        return (
          <div
            style={style}
            className={`flex shrink-0 items-center justify-center rounded-xl bg-orange-950 border border-orange-800 p-1.5 ${className}`}
          >
            <svg viewBox="0 0 24 24" className="h-full w-full" fill="none">
              <circle cx="12" cy="12" r="7.5" stroke="#FB923C" strokeWidth="2.2" />
              <path d="M12 12h4.5v4.5" stroke="#FB923C" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </div>
        );

      case 'canva_connect':
        return (
          <div
            style={style}
            className={`flex shrink-0 items-center justify-center rounded-xl bg-cyan-500 border border-cyan-400 p-1.5 ${className}`}
          >
            <svg viewBox="0 0 24 24" className="h-full w-full" fill="none">
              <circle cx="12" cy="12" r="9" fill="#00C4CC" />
              <text x="12" y="15.5" textAnchor="middle" fill="#fff" fontSize="11" fontWeight="800" fontFamily="sans-serif">C</text>
            </svg>
          </div>
        );

      case 'capcut':
        return (
          <div
            style={style}
            className={`flex shrink-0 items-center justify-center rounded-xl bg-slate-900 border border-slate-700 p-1.5 ${className}`}
          >
            <svg viewBox="0 0 24 24" className="h-full w-full" fill="none">
              <path d="M5 7l14 10M5 17L19 7" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" />
              <rect x="4" y="5" width="16" height="14" rx="3" stroke="#38BDF8" strokeWidth="1.4" />
            </svg>
          </div>
        );

      case 'youtube_data_api':
      case 'youtube_studio':
        return (
          <div
            style={style}
            className={`flex shrink-0 items-center justify-center rounded-xl bg-rose-50 dark:bg-rose-950/70 border border-rose-200 dark:border-rose-800 p-1.5 ${className}`}
          >
            <svg viewBox="0 0 24 24" className="h-full w-full" fill="none">
              <rect x="2.5" y="5" width="19" height="14" rx="4" fill="#DC2626" />
              <path d="M10 9l5.5 3-5.5 3V9z" fill="#fff" />
            </svg>
          </div>
        );

      case 'vidiq':
        return (
          <div
            style={style}
            className={`flex shrink-0 items-center justify-center rounded-xl bg-blue-600 border border-blue-500 p-1.5 ${className}`}
          >
            <svg viewBox="0 0 24 24" className="h-full w-full" fill="none">
              <path d="M5 8l7 10 7-10" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
              <circle cx="12" cy="7" r="2" fill="#38BDF8" />
            </svg>
          </div>
        );

      case 'dropbox':
        return (
          <div
            style={style}
            className={`flex shrink-0 items-center justify-center rounded-xl bg-blue-50 dark:bg-blue-950/70 border border-blue-200 dark:border-blue-800 p-1.5 ${className}`}
          >
            <svg viewBox="0 0 24 24" className="h-full w-full" fill="none">
              <path d="M7.5 4L3 7l4.5 3L12 7 7.5 4zM16.5 4L12 7l4.5 3L21 7l-4.5-3zM3 13l4.5 3 4.5-3-4.5-3L3 13zM16.5 10L12 13l4.5 3 4.5-3-4.5-3zM7.5 17.2L12 20l4.5-2.8-4.5-2.9-4.5 2.9z" fill="#0061FF" />
            </svg>
          </div>
        );

      case 'notion_api':
        return (
          <div
            style={style}
            className={`flex shrink-0 items-center justify-center rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 p-1.5 ${className}`}
          >
            <svg viewBox="0 0 24 24" className="h-full w-full" fill="none">
              <rect x="4" y="4" width="16" height="16" rx="2.5" stroke="#0F172A" strokeWidth="1.8" className="dark:stroke-slate-200" />
              <path d="M8.5 16V8l7 8V8" stroke="#0F172A" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className="dark:stroke-slate-200" />
            </svg>
          </div>
        );

      default:
        return (
          <div
            style={style}
            className={`flex shrink-0 items-center justify-center rounded-xl bg-sky-500/10 border border-sky-400/30 text-sky-600 dark:text-sky-300 p-1.5 ${className}`}
          >
            <svg viewBox="0 0 24 24" className="h-full w-full" fill="none">
              <path d="M7 7h10l-10 10h10" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
        );
    }
  }
);
