import React, { useEffect, useState } from "react";
import { X, Mail, Lock, LogIn, UserPlus, ShoppingBag, Crown } from "lucide-react";
import { useAuth } from "../context/AuthContext";

interface AuthModalProps {
  isOpen?: boolean;
  onClose?: () => void;
  theme?: "light" | "dark";
}

export default function AuthModal({
  isOpen = true,
  onClose,
  theme = "dark",
}: AuthModalProps) {
  const {
    loginWithGoogle,
    loginWithFacebook,
    loginWithEmail,
    signUpWithEmail,
    resetPassword,
    authModalTab,
    closeAuthModal,
  } = useAuth();

  const [mode, setMode] = useState<"login" | "signup">(authModalTab || "login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [isForgotMode, setIsForgotMode] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setMode(authModalTab || "login");
      setError("");
    }
  }, [isOpen, authModalTab]);

  const handleClose = () => {
    if (onClose) onClose();
    closeAuthModal();
  };

  const handleGoogle = async () => {
    setError("");
    setLoading(true);
    try {
      await loginWithGoogle();
      handleClose();
    } catch (err: any) {
      setError(err?.message || "Google sign-in failed");
    } finally {
      setLoading(false);
    }
  };

  const handleFacebook = async () => {
    setError("");
    setLoading(true);
    try {
      await loginWithFacebook();
      handleClose();
    } catch (err: any) {
      if (
        err?.code === "auth/popup-closed-by-user" ||
        err?.code === "auth/user-cancelled" ||
        err?.code === "auth/cancelled-popup-request"
      ) {
        // cancelled by user
      } else if (err?.code === "auth/operation-not-allowed") {
        setError(
          "Facebook sign-in is not enabled in Firebase Console (Authentication > Sign-in method). Please sign in using Google or Email."
        );
      } else {
        setError(err?.message || "Facebook sign-in failed");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleForgot = async () => {
    if (!email.trim()) {
      setError("Please enter your email address above first.");
      return;
    }
    setError("");
    setSuccessMessage("");
    setLoading(true);
    try {
      await resetPassword(email);
      setSuccessMessage("Password reset email sent! Check your inbox.");
    } catch (err: any) {
      setError(err?.message || "Failed to send password reset email.");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setError("Please enter email and password");
      return;
    }
    setError("");
    setLoading(true);
    try {
      if (mode === "login") {
        await loginWithEmail(email, password);
      } else {
        await signUpWithEmail(email, password);
      }
      handleClose();
    } catch (err: any) {
      let msg = err?.message || "Authentication failed";
      if (err?.code === "auth/invalid-credential" || err?.code === "auth/wrong-password") {
        msg = "Invalid email or password.";
      } else if (err?.code === "auth/user-not-found") {
        msg = "No account found with this email.";
      } else if (err?.code === "auth/email-already-in-use") {
        msg = "This email is already registered. Please login.";
      } else if (err?.code === "auth/weak-password") {
        msg = "Password should be at least 6 characters.";
      }
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  const isLight = theme === "light";

  return (
    <div
      className={`fixed inset-0 z-[150] flex items-center justify-center p-4 backdrop-blur-md animate-in fade-in duration-200 ${
        isLight ? "bg-slate-950/50" : "bg-black/80"
      }`}
    >
      <div
        role="dialog"
        aria-modal="true"
        className={`w-full max-w-sm rounded-3xl p-5 shadow-2xl relative text-left border ${
          isLight
            ? "bg-white border-slate-200 text-slate-900"
            : "bg-[#0c1424] border-slate-800 text-white"
        }`}
      >
        <div
          className={`flex items-center justify-between pb-3 border-b ${
            isLight ? "border-slate-100" : "border-slate-800"
          }`}
        >
          <div className="flex items-center gap-2.5">
            {isLight ? (
              <div className="w-8 h-8 rounded-xl bg-[#1D4ED8] text-white flex items-center justify-center relative shadow-sm">
                <ShoppingBag className="w-4 h-4" />
                <span className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-[#1D4ED8] ring-2 ring-white flex items-center justify-center"><Crown className="w-2 h-2 text-[#FACC15]" /></span>
              </div>
            ) : (
              <span className="text-xl">👑</span>
            )}
            <h3 className={`text-base font-extrabold ${isLight ? "text-slate-900" : "text-white"}`}>
              {isLight
                ? mode === "login"
                  ? "Sign in to KING SHOP"
                  : "Create KING SHOP Account"
                : mode === "login"
                  ? "Sign in to KING"
                  : "Create KING Account"}
            </h3>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={handleClose}
              aria-label="Close Sign In Modal"
              className={`w-8 h-8 rounded-full flex items-center justify-center transition cursor-pointer ${
                isLight
                  ? "bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-900"
                  : "bg-slate-800/80 hover:bg-slate-700 text-slate-400 hover:text-white"
              }`}
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {error && (
          <div
            className={`mt-3 p-2.5 rounded-xl text-xs border ${
              isLight
                ? "bg-rose-50 border-rose-200 text-rose-700"
                : "bg-red-950/60 border-red-500/40 text-red-300"
            }`}
          >
            {error}
          </div>
        )}

        <div className="mt-4 space-y-3">
          <button
            type="button"
            onClick={handleGoogle}
            disabled={loading}
            className={`w-full flex items-center justify-center gap-2.5 py-2.5 rounded-xl text-xs sm:text-sm font-bold active:scale-95 transition cursor-pointer min-h-[44px] ${
              isLight
                ? "bg-white hover:bg-slate-50 text-slate-900 border border-slate-200 shadow-sm"
                : "bg-white hover:bg-slate-100 text-slate-900 shadow-md"
            }`}
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
            </svg>
            Continue with Google
          </button>

          <button
            type="button"
            onClick={handleFacebook}
            disabled={loading}
            className="w-full min-h-[44px] flex items-center justify-center gap-2.5 py-2.5 bg-[#1877F2] hover:bg-[#166fe5] text-white rounded-xl text-xs sm:text-sm font-bold shadow-md active:scale-95 transition cursor-pointer"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="white">
              <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874V12h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
            </svg>
            Continue with Facebook
          </button>

          <div className="flex items-center gap-2 my-2">
            <div className={`h-[1px] flex-1 ${isLight ? "bg-slate-200" : "bg-slate-800"}`} />
            <span className="text-[10px] text-slate-500 uppercase font-bold tracking-wider">
              Or with Email
            </span>
            <div className={`h-[1px] flex-1 ${isLight ? "bg-slate-200" : "bg-slate-800"}`} />
          </div>

          <form onSubmit={handleSubmit} className="space-y-2.5">
            <div>
              <label
                className={`text-[11px] font-bold block mb-1 ${
                  isLight ? "text-slate-700" : "text-slate-400"
                }`}
              >
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className={`w-full min-h-[42px] pl-9 pr-3 py-2 rounded-xl border text-xs focus:outline-none font-medium ${
                    isLight
                      ? "bg-slate-50 text-slate-900 border-slate-200 focus:border-[#1D4ED8] focus:bg-white"
                      : "bg-[#060b14] text-white border-slate-700/80 focus:border-amber-400"
                  }`}
                  required
                />
              </div>
            </div>

            <div>
              <label
                className={`text-[11px] font-bold block mb-1 ${
                  isLight ? "text-slate-700" : "text-slate-400"
                }`}
              >
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className={`w-full min-h-[42px] pl-9 pr-3 py-2 rounded-xl border text-xs focus:outline-none font-medium ${
                    isLight
                      ? "bg-slate-50 text-slate-900 border-slate-200 focus:border-[#1D4ED8] focus:bg-white"
                      : "bg-[#060b14] text-white border-slate-700/80 focus:border-amber-400"
                  }`}
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className={`w-full min-h-[44px] py-2.5 font-extrabold text-xs rounded-xl shadow-md active:scale-95 transition cursor-pointer flex items-center justify-center gap-1.5 mt-2 ${
                isLight
                  ? "bg-[#1D4ED8] hover:bg-[#1E40AF] text-white shadow-blue-700/20"
                  : "bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-500 hover:from-amber-400 text-black shadow-amber-500/20"
              }`}
            >
              {mode === "login" ? (
                <>
                  <LogIn className="w-4 h-4" />
                  <span>{loading ? "Signing in..." : "Sign In with Email"}</span>
                </>
              ) : (
                <>
                  <UserPlus className="w-4 h-4" />
                  <span>{loading ? "Creating..." : "Create Account"}</span>
                </>
              )}
            </button>
          </form>

          <div className="text-center pt-1">
            <button
              type="button"
              onClick={() => {
                setError("");
                setMode(mode === "login" ? "signup" : "login");
              }}
              className={`text-xs hover:underline font-bold cursor-pointer ${
                isLight ? "text-[#1D4ED8]" : "text-amber-400"
              }`}
            >
              {mode === "login"
                ? "Don't have an account? Sign up"
                : "Already have an account? Sign in"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
