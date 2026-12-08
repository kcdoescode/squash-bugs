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
      className="fixed inset-0 z-[80] flex items-center justify-center bg-[#1A1918]/40 p-3 sm:p-6"
      onClick={() => {
        if (!isLoading) onCancel?.();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-modal-title"
        className="bg-white w-full max-w-md rounded-3xl border border-[#E8E3D9] shadow-2xl max-h-[90dvh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-6 overflow-y-auto relative">
          <button
            type="button"
            onClick={onCancel}
            disabled={isLoading}
            aria-label="Close confirmation dialog"
            className="absolute top-5 right-5 w-8 h-8 rounded-full bg-[#F4F1EA] hover:bg-[#EAE5DA] text-[#78756E] hover:text-[#1A1918] flex items-center justify-center transition-colors disabled:opacity-50"
          >
            <X size={15} />
          </button>

          <div className="flex items-start gap-3.5 mb-5 pr-8">
            <div
              className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
                isDanger
                  ? 'bg-red-50 border border-red-200 text-[#DC2626]'
                  : 'bg-[#FDF6E9] border border-[#EED9B3] text-[#8F6018]'
              }`}
            >
              {isDanger ? <AlertTriangle size={19} /> : <HelpCircle size={19} />}
            </div>

            <div>
              <h3
                id="confirm-modal-title"
                className="text-lg font-bold tracking-tight text-[#1A1918] leading-tight"
              >
                {title}
              </h3>
              <p className="mt-1.5 text-sm text-[#78756E] leading-relaxed">
                {message}
              </p>
            </div>
          </div>

          <div className="flex gap-3 mt-6">
            <button
              type="button"
              onClick={onCancel}
              disabled={isLoading}
              className="flex-1 py-2.5 px-4 rounded-full bg-[#F4F1EA] hover:bg-[#EAE5DA] text-[#1A1918] font-semibold text-sm transition-colors disabled:opacity-50"
            >
              {cancelText}
            </button>
            <button
              type="button"
              onClick={onConfirm}
              disabled={isLoading}
              className={`flex-1 py-2.5 px-4 rounded-full text-white font-semibold text-sm transition-colors disabled:opacity-60 ${
                isDanger
                  ? 'bg-[#DC2626] hover:bg-[#B91C1C]'
                  : 'bg-[#1A1918] hover:bg-[#2F2D2B]'
              }`}
            >
              {confirmText}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
