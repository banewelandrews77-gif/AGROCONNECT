'use client';

import React, { createContext, useContext, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle2, AlertCircle, Info, AlertTriangle, X, ExternalLink } from 'lucide-react';

export type ToastType = 'success' | 'error' | 'info' | 'warning';

export interface ToastItem {
  id: string;
  title?: string;
  message: string;
  type: ToastType;
  duration?: number;
  actionLabel?: string;
  actionHref?: string;
}

interface ToastContextType {
  toasts: ToastItem[];
  showToast: (
    message: string,
    type?: ToastType,
    title?: string,
    duration?: number,
    action?: { label: string; href: string }
  ) => void;
  removeToast: (id: string) => void;
  success: (message: string, title?: string) => void;
  error: (message: string, title?: string) => void;
  info: (message: string, title?: string, action?: { label: string; href: string }) => void;
  warning: (message: string, title?: string) => void;
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const router = useRouter();

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (
      message: string,
      type: ToastType = 'info',
      title?: string,
      duration: number = 4000,
      action?: { label: string; href: string }
    ) => {
      const id = `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
      const newToast: ToastItem = {
        id,
        message,
        type,
        title,
        duration,
        actionLabel: action?.label,
        actionHref: action?.href
      };

      setToasts((prev) => [...prev, newToast]);

      if (duration > 0) {
        setTimeout(() => {
          removeToast(id);
        }, duration);
      }
    },
    [removeToast]
  );

  const success = useCallback((message: string, title?: string) => showToast(message, 'success', title), [showToast]);
  const error = useCallback((message: string, title?: string) => showToast(message, 'error', title), [showToast]);
  const info = useCallback(
    (message: string, title?: string, action?: { label: string; href: string }) =>
      showToast(message, 'info', title, action ? 8000 : 4000, action),
    [showToast]
  );
  const warning = useCallback((message: string, title?: string) => showToast(message, 'warning', title), [showToast]);

  return (
    <ToastContext.Provider value={{ toasts, showToast, removeToast, success, error, info, warning }}>
      {children}
      {/* Toast Notification Container */}
      <div className="fixed top-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0">
        {toasts.map((t) => (
          <div
            key={t.id}
            onClick={() => {
              if (t.actionHref) {
                removeToast(t.id);
                router.push(t.actionHref);
              }
            }}
            className={`pointer-events-auto rounded-2xl shadow-xl border p-4 flex items-start gap-3 transition-all animate-slide-up backdrop-blur-md ${
              t.actionHref ? 'cursor-pointer hover:scale-[1.01]' : ''
            } ${
              t.type === 'success'
                ? 'bg-emerald-900/95 border-emerald-700 text-white'
                : t.type === 'error'
                ? 'bg-rose-900/95 border-rose-700 text-white'
                : t.type === 'warning'
                ? 'bg-amber-900/95 border-amber-700 text-white'
                : 'bg-slate-900/95 border-slate-700 text-white'
            }`}
          >
            <div className="shrink-0 mt-0.5">
              {t.type === 'success' && <CheckCircle2 className="w-5 h-5 text-emerald-300" />}
              {t.type === 'error' && <AlertCircle className="w-5 h-5 text-rose-300" />}
              {t.type === 'warning' && <AlertTriangle className="w-5 h-5 text-amber-300" />}
              {t.type === 'info' && <Info className="w-5 h-5 text-blue-300" />}
            </div>

            <div className="flex-1 min-w-0">
              {t.title && <div className="text-xs font-bold uppercase tracking-wider mb-0.5">{t.title}</div>}
              <div className="text-xs font-medium text-slate-100 leading-snug break-words">{t.message}</div>
              {t.actionHref && (
                <div className="mt-2 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-bold shadow-xs">
                  <span>{t.actionLabel || 'Open'}</span>
                  <ExternalLink className="w-3 h-3" />
                </div>
              )}
            </div>

            <button
              onClick={(e) => {
                e.stopPropagation();
                removeToast(t.id);
              }}
              className="shrink-0 text-white/60 hover:text-white p-1 rounded-lg transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
};

export const useToast = (): ToastContextType => {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return context;
};
