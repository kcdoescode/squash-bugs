import { useEffect } from 'react';
import { AlertTriangle, HelpCircle, X } from 'lucide-react';

export default function ConfirmModal({
  isOpen,
  title,
  message,
  confirmText = 'Confirm',
  cancelText = 'Cancel',
  variant = 'primary',
  isLoading = false,
  onConfirm,
  onCancel,
}) {
  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !isLoading) {
        onCancel?.();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isLoading, onCancel]);

  if (!isOpen) return null;

  const isDanger = variant === 'danger';

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-[#5C4A3D]/40 backdrop-blur-sm p-4"
      onClick={() => {
        if (!isLoading) onCancel?.();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-modal-title"
        className="bg-[#FDF8EE] w-full max-w-md p-6 md:p-7 rounded-[2rem] shadow-2xl border-2 border-white relative"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onCancel}
          disabled={isLoading}
          aria-label="Close confirmation dialog"
          className="absolute top-5 right-5 p-1.5 rounded-full bg-white text-[#A88B6E] hover:text-[#5C4A3D] border border-[#E5D4C3] transition-colors disabled:opacity-50"
        >
          <X size={16} />
        </button>

        <div className="flex items-start gap-3.5 mb-4 pr-8">
          <div
            className={`p-3 rounded-2xl shrink-0 ${
              isDanger
                ? 'bg-red-100 text-red-600'
                : 'bg-[#F4B976]/20 text-[#EAA962]'
            }`}
          >
            {isDanger ? <AlertTriangle size={22} /> : <HelpCircle size={22} />}
          </div>

          <div>
            <h3
              id="confirm-modal-title"
              className="text-lg md:text-xl font-bold text-[#5C4A3D] leading-tight"
            >
              {title}
            </h3>
            <p className="mt-2 text-xs md:text-sm text-[#A88B6E] leading-relaxed">
              {message}
            </p>
          </div>
        </div>

        <div className="flex gap-3 mt-6">
          <button
            type="button"
            onClick={onCancel}
            disabled={isLoading}
            className="flex-1 py-2.5 md:py-3 rounded-full bg-white text-[#A88B6E] font-bold text-sm border-2 border-[#E5D4C3] hover:bg-gray-50 transition-colors disabled:opacity-50"
          >
            {cancelText}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isLoading}
            className={`flex-1 py-2.5 md:py-3 rounded-full text-white font-bold text-sm transition-all shadow-md active:scale-95 disabled:opacity-60 ${
              isDanger
                ? 'bg-red-500 hover:bg-red-600'
                : 'bg-[#F4B976] hover:bg-[#EAA962]'
            }`}
          >
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}
