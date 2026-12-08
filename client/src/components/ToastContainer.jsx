import { useEffect } from 'react';
import { CheckCircle2, AlertCircle, Sparkles, Info, X } from 'lucide-react';

const TOAST_STYLES = {
  success: {
    container: 'bg-white border-green-200 text-[#5C4A3D]',
    icon: CheckCircle2,
    iconClass: 'text-green-500',
  },
  error: {
    container: 'bg-red-50 border-red-200 text-red-700',
    icon: AlertCircle,
    iconClass: 'text-red-500',
  },
  ai: {
    container: 'bg-white border-[#F4B976] text-[#5C4A3D]',
    icon: Sparkles,
    iconClass: 'text-[#F4B976]',
  },
  info: {
    container: 'bg-white border-[#E5D4C3] text-[#5C4A3D]',
    icon: Info,
    iconClass: 'text-[#A88B6E]',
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
      className={`pointer-events-auto flex items-center gap-3 px-4 py-3 rounded-2xl border-2 shadow-lg shadow-[#5C4A3D]/10 backdrop-blur-sm transition-all animate-in fade-in slide-in-from-bottom-2 ${variant.container}`}
    >
      <Icon size={18} className={`shrink-0 ${variant.iconClass}`} />
      <p className="text-xs md:text-sm font-bold flex-1 leading-snug">
        {toast.message}
      </p>
      <button
        type="button"
        onClick={() => onDismiss(toast.id)}
        aria-label="Dismiss notification"
        className="p-1 rounded-full text-[#A88B6E] hover:text-[#5C4A3D] hover:bg-[#FDF8EE] transition-colors shrink-0"
      >
        <X size={14} />
      </button>
    </div>
  );
}

export default function ToastContainer({ toasts = [], onDismiss }) {
  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-4 right-4 z-[90] flex flex-col gap-2.5 max-w-sm w-[calc(100%-2rem)] sm:w-full pointer-events-none">
      {toasts.map((toast) => (
        <ToastItem key={toast.id} toast={toast} onDismiss={onDismiss} />
      ))}
    </div>
  );
}
