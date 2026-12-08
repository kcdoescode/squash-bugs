import { useEffect } from 'react';
import { CheckCircle2, AlertCircle, Sparkles, Info, X } from 'lucide-react';

const TOAST_STYLES = {
  success: {
    icon: CheckCircle2,
    iconClass: 'text-emerald-600',
    dotClass: 'bg-emerald-500',
  },
  error: {
    icon: AlertCircle,
    iconClass: 'text-red-600',
    dotClass: 'bg-red-500',
  },
  ai: {
    icon: Sparkles,
    iconClass: 'text-[#DFA142]',
    dotClass: 'bg-[#DFA142]',
  },
  info: {
    icon: Info,
    iconClass: 'text-[#DFA142]',
    dotClass: 'bg-[#DFA142]',
  },
};

function ToastItem({ toast, onDismiss }) {
  useEffect(() => {
    const timer = setTimeout(() => {
      onDismiss(toast.id);
    }, 3000);
    return () => clearTimeout(timer);
  }, [toast.id, onDismiss]);

  const variant = TOAST_STYLES[toast.type] || TOAST_STYLES.info;
  const Icon = variant.icon;

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-auto flex items-center gap-3 px-4 py-3 rounded-2xl bg-white border border-[#E8E3D9] shadow-[0_6px_20px_rgba(26,25,24,0.10)] transition-all"
    >
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${variant.dotClass}`} />
      <Icon size={17} className={`shrink-0 ${variant.iconClass}`} />
      <p className="text-xs sm:text-sm font-medium text-[#1A1918] flex-1 leading-snug">
        {toast.message}
      </p>
      <button
        type="button"
        onClick={() => onDismiss(toast.id)}
        aria-label="Dismiss notification"
        className="p-1 rounded-full text-[#78756E] hover:text-[#1A1918] hover:bg-[#F4F1EA] transition-colors shrink-0"
      >
        <X size={14} />
      </button>
    </div>
  );
}

export default function ToastContainer({ toasts = [], onDismiss }) {
  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-6 z-[90] flex flex-col gap-2.5 sm:max-w-sm pointer-events-none">
      {toasts.map((toast) => (
        <ToastItem key={toast.id} toast={toast} onDismiss={onDismiss} />
      ))}
    </div>
  );
}
