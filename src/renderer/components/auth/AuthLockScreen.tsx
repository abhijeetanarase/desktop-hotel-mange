import React, { useState, useEffect } from 'react';
import { LogIn, Terminal, RefreshCw, ShieldCheck, AlertTriangle } from 'lucide-react';

interface AuthLockScreenProps {
  onAuthenticate: (user: { email: string; name: string; role: string; restaurantName: string; token?: string }) => void;
  isSubscriptionExpired?: boolean;
}

export const AuthLockScreen: React.FC<AuthLockScreenProps> = ({ onAuthenticate, isSubscriptionExpired }) => {
  const [isPolling, setIsPolling] = useState(false);
  // Antigravity-style Session Challenge ID: Unique UUID for this specific desktop auth attempt
  const [sessionId] = useState<string>(() => {
    try {
      return crypto.randomUUID();
    } catch {
      return 'desktop-' + Math.random().toString(36).substring(2, 11) + '-' + Date.now();
    }
  });

  // Poll Next.js Token Exchange API with our unique sessionId challenge ONLY when user clicks Sign In
  useEffect(() => {
    if (!isPolling || !sessionId) return;

    let intervalId: NodeJS.Timeout;

    const checkOnlineSession = async () => {
      try {
        const res = await fetch(`http://localhost:3000/api/auth/desktop-token-exchange?sessionId=${encodeURIComponent(sessionId)}`, {
          cache: 'no-store',
        });
        if (res.ok) {
          const data = await res.json();
          if (data && data.authenticated && data.user) {
            onAuthenticate({
              email: data.user.email || 'admin@hotelbilling.cloud',
              name: data.user.name || 'Cloud Manager',
              role: data.user.role || 'admin',
              restaurantName: data.user.restaurantName || 'Grand Hotel & Fine Dining',
              token: data.user.token || data.token || `desktop-auth-jwt-${data.user.email}-${Date.now()}`,
            });
          }
        }
      } catch (err) {
        // Next.js dev server unreached or unauthenticated
      }
    };

    checkOnlineSession();
    intervalId = setInterval(checkOnlineSession, 1500);

    return () => clearInterval(intervalId);
  }, [isPolling, sessionId, onAuthenticate]);

  const handleSignInClick = () => {
    setIsPolling(true);
    const targetUrl = `http://localhost:3000/auth/desktop?sessionId=${encodeURIComponent(sessionId)}`;
    if (window.electronAPI?.openLoginPortal) {
      window.electronAPI.openLoginPortal(targetUrl);
    } else {
      window.open(targetUrl, '_blank');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#0f0f10] text-white flex flex-col items-center justify-center p-4 select-none animate-in fade-in duration-200">
      <div className="w-full max-w-sm bg-[#1e1e1e] border border-vscode-border rounded-2xl shadow-2xl p-8 text-center space-y-6">
        {/* Studio Logo */}
        <div className="w-16 h-16 rounded-2xl bg-vscode-accent mx-auto flex items-center justify-center text-white shadow-xl border border-vscode-statusbar/30 relative">
          <Terminal size={32} />
          <div className="absolute -bottom-1 -right-1 bg-emerald-500 text-zinc-950 rounded-full p-1 shadow">
            <ShieldCheck size={14} />
          </div>
        </div>

        {/* Title */}
        <div className="space-y-1.5">
          <h2 className="text-xl font-extrabold text-white tracking-tight">
            Hotel Billing POS
          </h2>
          {isSubscriptionExpired ? (
            <div className="bg-red-500/20 border border-red-500 text-red-400 p-3.5 rounded-xl text-xs font-semibold flex items-start gap-2.5 text-left">
              <AlertTriangle size={18} className="text-red-400 flex-shrink-0 mt-0.5" />
              <div>
                <span className="font-bold block text-red-300">Subscription Plan Expired</span>
                <span className="text-[11px] opacity-90 block mt-0.5 leading-relaxed">
                  Your POS subscription has ended. Please sign in to renew or activate an active plan.
                </span>
              </div>
            </div>
          ) : (
            <p className="text-xs text-vscode-muted leading-relaxed">
              Please sign in with your Hotel Cloud Account to access the POS application.
            </p>
          )}
          <div className="pt-2">
            <span className="inline-block font-mono text-[10px] bg-vscode-statusbar/40 border border-vscode-border px-2.5 py-0.5 rounded text-vscode-muted">
              CHALLENGE ID: {sessionId.slice(0, 13)}...
            </span>
          </div>
        </div>

        {/* ONLY ONE SIGN IN BUTTON */}
        <div className="pt-2">
          <button
            onClick={handleSignInClick}
            className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm py-3.5 px-4 rounded-xl flex items-center justify-center gap-2.5 shadow-lg shadow-emerald-950/40 transition-all hover:scale-[1.02] active:scale-[0.98]"
          >
            {isPolling ? (
              <>
                <RefreshCw size={18} className="animate-spin text-white" />
                <span>Waiting for Web Login...</span>
              </>
            ) : (
              <>
                <LogIn size={18} />
                <span>Sign In with Cloud</span>
              </>
            )}
          </button>
        </div>

        {/* Status Indicator */}
        <p className="text-[10px] text-vscode-muted font-mono">
          {isPolling
            ? 'Complete login on your browser window. This app will unlock automatically.'
            : 'Click Sign In to launch your browser login portal with challenge verification.'}
        </p>
      </div>
    </div>
  );
};
