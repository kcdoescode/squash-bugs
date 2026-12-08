import { useEffect } from 'react';
import { X, Video, ExternalLink, Sparkles, Loader2 } from 'lucide-react';
import { DEMO_VIDEO_URL, getEmbedVideoUrl } from '../config/api';

export default function DemoVideoModal({
  isOpen,
  onClose,
  onTryDemo,
  isDemoLoading = false,
  demoError = '',
}) {
  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose?.();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const embedUrl = DEMO_VIDEO_URL ? getEmbedVideoUrl(DEMO_VIDEO_URL) : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#5C4A3D]/40 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="demo-video-modal-title"
        className="bg-[#FDF8EE] w-full max-w-3xl p-6 md:p-8 rounded-[2rem] shadow-2xl border-2 border-white relative"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 mb-5">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-[#F4B976] text-white shadow-sm shrink-0">
              <Video size={20} />
            </div>
            <div>
              <h2
                id="demo-video-modal-title"
                className="text-xl md:text-2xl font-bold text-[#5C4A3D] leading-tight"
              >
                Squash Bugs — Quick Walkthrough
              </h2>
              <p className="text-xs md:text-sm text-[#A88B6E] mt-0.5">
                Multi-tenant Kanban, AI Duplicate Hunter, TL;DR Summary, and Team Controls
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            title="Close"
            className="p-2 rounded-full bg-white text-[#A88B6E] hover:text-[#5C4A3D] border border-[#E5D4C3] transition-colors shadow-sm shrink-0"
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        {DEMO_VIDEO_URL && embedUrl ? (
          <div className="space-y-3">
            <div className="w-full aspect-video rounded-2xl overflow-hidden border-2 border-[#E5D4C3] bg-black/5 shadow-inner">
              <iframe
                src={embedUrl}
                title="Squash Bugs — Quick Walkthrough"
                className="w-full h-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
            <div className="flex justify-end">
              <a
                href={DEMO_VIDEO_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#A88B6E] hover:text-[#5C4A3D] transition-colors"
              >
                <span>Open video in new tab</span>
                <ExternalLink size={13} />
              </a>
            </div>
          </div>
        ) : DEMO_VIDEO_URL ? (
          <div className="bg-white p-8 rounded-3xl border-2 border-[#E5D4C3] text-center space-y-4 shadow-sm">
            <div className="w-14 h-14 mx-auto rounded-full bg-[#FDF8EE] border border-[#E5D4C3] flex items-center justify-center text-[#F4B976]">
              <Video size={26} />
            </div>
            <div>
              <h3 className="text-lg font-bold text-[#5C4A3D]">
                Watch Walkthrough Video
              </h3>
              <p className="text-xs md:text-sm text-[#A88B6E] mt-1 max-w-md mx-auto">
                This video host is best viewed directly in a dedicated browser tab.
              </p>
            </div>
            <a
              href={DEMO_VIDEO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#F4B976] hover:bg-[#EAA962] text-white font-bold text-sm transition-all shadow-md active:scale-95"
            >
              <span>Open Video in New Tab</span>
              <ExternalLink size={16} />
            </a>
          </div>
        ) : (
          <div className="bg-white p-7 md:p-9 rounded-3xl border-2 border-[#E5D4C3] text-center space-y-5 shadow-sm">
            <div className="w-16 h-16 mx-auto rounded-full bg-[#FDF8EE] border border-[#E5D4C3] flex items-center justify-center text-[#F4B976]">
              <Sparkles size={28} />
            </div>
            <div className="space-y-2 max-w-lg mx-auto">
              <h3 className="text-lg md:text-xl font-bold text-[#5C4A3D]">
                Walkthrough video coming soon!
              </h3>
              <p className="text-xs md:text-sm text-[#A88B6E] leading-relaxed">
                Inside the workspace you can drag and drop bugs across Kanban columns, detect duplicates before reporting, generate 1-click AI summaries and fixes, manage workspace invite codes and members, and celebrate squashed bugs.
              </p>
            </div>

            {demoError && (
              <p className="text-xs font-bold text-red-500">{demoError}</p>
            )}

            {onTryDemo && (
              <button
                type="button"
                onClick={onTryDemo}
                disabled={isDemoLoading}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-[#F4B976] hover:bg-[#EAA962] text-white font-bold text-sm transition-all shadow-md active:scale-95 disabled:opacity-70 disabled:cursor-not-allowed"
              >
                {isDemoLoading ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    <span>Loading Demo...</span>
                  </>
                ) : (
                  <>
                    <Sparkles size={16} />
                    <span>Try Live Demo Instead</span>
                  </>
                )}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
