import React, { useState } from "react";
import { AuthUser } from "../types";
import {
  X,
  LogOut,
  ShieldCheck,
  Mail,
  User as UserIcon,
  CheckCircle2,
  AlertCircle,
  Sparkles,
} from "lucide-react";
import { performGoogleSignIn, logoutUser } from "../utils/authService";

interface AccountModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: AuthUser | null;
  onAuthChange: (user: AuthUser | null) => void;
}

export const AccountModal: React.FC<AccountModalProps> = React.memo(
  ({ isOpen, onClose, user, onAuthChange }) => {
    const [isLoading, setIsLoading] = useState(false);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);

    if (!isOpen) return null;

    const handleSignIn = async () => {
      setIsLoading(true);
      setErrorMsg(null);
      try {
        const authedUser = await performGoogleSignIn();
        onAuthChange(authedUser);
        setIsLoading(false);
      } catch (err: any) {
        console.error("Sign-in failed:", err);
        setErrorMsg(err.message || "Sign-in cancelled or failed. Please try again.");
        setIsLoading(false);
      }
    };

    const handleLogout = async () => {
      setIsLoading(true);
      try {
        await logoutUser();
        onAuthChange(null);
        setIsLoading(false);
        onClose();
      } catch (e) {
        setIsLoading(false);
        onClose();
      }
    };

    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden p-4">
        {/* Backdrop */}
        <div
          className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs transition-opacity duration-200"
          onClick={onClose}
          aria-hidden="true"
        />

        {/* Dialog card */}
        <div
          id="lunaz-account-modal"
          className="relative z-10 w-full max-w-sm rounded-3xl bg-white dark:bg-slate-900 p-5 sm:p-6 shadow-2xl border border-slate-200/90 dark:border-slate-800 animate-fadeIn"
          role="dialog"
          aria-modal="true"
          aria-labelledby="account-modal-title"
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3.5">
            <div className="flex items-center gap-2">
              <div className="flex h-7 w-7 items-center justify-center rounded-xl bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400">
                <UserIcon className="h-4 w-4" />
              </div>
              <h3
                id="account-modal-title"
                className="text-base font-bold text-slate-900 dark:text-white"
              >
                {user ? "Account Profile" : "Sign In to LUNA Z"}
              </h3>
            </div>
            <button
              type="button"
              id="btn-close-account-modal"
              onClick={onClose}
              className="flex h-8 w-8 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition active:scale-95 touch-manipulation"
              aria-label="Close dialog"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Body */}
          <div className="py-4 space-y-4">
            {errorMsg && (
              <div className="flex items-center gap-2 rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-700">
                <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
                <span>{errorMsg}</span>
              </div>
            )}

            {user ? (
              /* Signed In State */
              <div className="space-y-4">
                <div className="flex items-center gap-3.5 rounded-2xl bg-slate-50 p-3.5 border border-slate-100">
                  {user.picture ? (
                    <img
                      src={user.picture}
                      alt={user.name}
                      className="h-12 w-12 rounded-2xl object-cover ring-2 ring-indigo-500/20 shadow-xs"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-tr from-indigo-600 to-violet-600 text-white font-bold text-lg shadow-xs">
                      {user.name ? user.name.charAt(0).toUpperCase() : "U"}
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    <h4 className="truncate text-sm font-bold text-slate-900 dark:text-white">
                      {user.name || "LUNA Z User"}
                    </h4>
                    <p className="truncate text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                      <Mail className="h-3 w-3 shrink-0 text-slate-400" />
                      <span className="truncate">{user.email}</span>
                    </p>
                    <div className="mt-1.5 flex items-center gap-1">
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.2 text-[10px] font-semibold text-emerald-700 ring-1 ring-emerald-600/20">
                        <CheckCircle2 className="h-3 w-3 text-emerald-500" />
                        Google Connected
                      </span>
                    </div>
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200/80 bg-white p-3.5 text-xs text-slate-600 space-y-2">
                  <div className="flex items-center justify-between text-slate-500">
                    <span>Authentication</span>
                    <span className="font-semibold text-slate-800 flex items-center gap-1">
                      <ShieldCheck className="h-3.5 w-3.5 text-indigo-600" />
                      Google Identity
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-slate-500">
                    <span>Account Security</span>
                    <span className="font-semibold text-emerald-600">Active</span>
                  </div>
                </div>

                {/* Logout Button */}
                <button
                  type="button"
                  id="btn-logout-account"
                  onClick={handleLogout}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl border border-rose-200/80 bg-rose-50/50 py-2.5 text-xs font-bold text-rose-600 transition hover:bg-rose-100/80 hover:text-rose-700 active:scale-98 touch-manipulation cursor-pointer"
                >
                  <LogOut className="h-4 w-4" />
                  <span>Log Out of LUNA Z</span>
                </button>
              </div>
            ) : (
              /* Signed Out State */
              <div className="space-y-4 text-center">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-3xl bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400">
                  <Sparkles className="h-7 w-7" />
                </div>

                <div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                    Welcome to LUNA Z
                  </h4>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 max-w-[260px] mx-auto leading-relaxed">
                    Sign in with Google to sync your chat history, preferences, and connected plugins securely across devices.
                  </p>
                </div>

                {/* Sign in with Google Button with authentic Google G icon */}
                <button
                  type="button"
                  id="btn-google-signin-modal"
                  onClick={handleSignIn}
                  disabled={isLoading}
                  className="flex w-full items-center justify-center gap-3 rounded-2xl border border-slate-200/90 bg-white py-2.5 px-4 text-xs font-bold text-slate-700 shadow-xs transition hover:bg-slate-50 hover:border-slate-300 active:scale-98 touch-manipulation disabled:opacity-50 cursor-pointer"
                >
                  {isLoading ? (
                    <div className="h-4 w-4 rounded-full border-2 border-indigo-600 border-t-transparent animate-spin" />
                  ) : (
                    <svg className="h-4 w-4" viewBox="0 0 24 24">
                      <path
                        fill="#4285F4"
                        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                      />
                    </svg>
                  )}
                  <span>{isLoading ? "Signing in..." : "Continue with Google"}</span>
                </button>

                <p className="text-[11px] text-slate-400">
                  Secure sign-in with your Google account.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }
);
