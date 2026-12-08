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
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1A1918]/40 p-3 sm:p-6"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="demo-video-modal-title"
        className="bg-white w-full max-w-3xl rounded-3xl border border-[#E8E3D9] shadow-2xl max-h-[90dvh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Sticky Header */}
        <div className="sticky top-0 z-10 bg-white px-5 sm:px-6 py-4 border-b border-[#ECE8DF] flex items-start justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-[#FDF6E9] border border-[#EED9B3] text-[#8F6018] flex items-center justify-center shrink-0">
              <Video size={19} />
            </div>
            <div className="min-w-0">
              <h2
                id="demo-video-modal-title"
                className="text-lg sm:text-xl font-bold tracking-tight text-[#1A1918] leading-tight"
              >
                Squash Bugs — Quick Walkthrough
              </h2>
              <p className="text-xs sm:text-sm text-[#78756E] mt-0.5">
                Multi-tenant Kanban, AI Duplicate Hunter, Summarize, and Team Controls
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            title="Close"
            className="w-9 h-9 rounded-full bg-[#F4F1EA] hover:bg-[#EAE5DA] text-[#78756E] hover:text-[#1A1918] flex items-center justify-center transition-colors shrink-0"
          >
            <X size={17} />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6">
          {DEMO_VIDEO_URL && embedUrl ? (
            <div className="space-y-3">
              <div className="w-full aspect-video rounded-2xl overflow-hidden border border-[#E8E3D9] bg-[#1A1918]">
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
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#78756E] hover:text-[#1A1918] transition-colors"
                >
                  <span>Open video in new tab</span>
                  <ExternalLink size={13} />
                </a>
              </div>
            </div>
          ) : DEMO_VIDEO_URL ? (
            <div className="bg-[#F9F7F3] p-6 sm:p-8 rounded-2xl border border-[#E8E3D9] text-center space-y-4">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-white border border-[#E8E3D9] flex items-center justify-center text-[#DFA142]">
                <Video size={22} />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-[#1A1918]">
                  Watch Walkthrough Video
                </h3>
                <p className="text-xs sm:text-sm text-[#78756E] mt-1 max-w-md mx-auto">
                  This video host is best viewed directly in a dedicated browser tab.
                </p>
              </div>
              <a
                href={DEMO_VIDEO_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#1A1918] hover:bg-[#2F2D2B] text-white font-semibold text-sm transition-colors"
              >
                <span>Open Video in New Tab</span>
                <ExternalLink size={15} />
              </a>
            </div>
          ) : (
            <div className="bg-[#F9F7F3] p-6 sm:p-9 rounded-2xl border border-dashed border-[#DCD6CA] text-center space-y-5">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-white border border-[#E8E3D9] flex items-center justify-center text-[#DFA142]">
                <Sparkles size={24} />
              </div>
              <div className="space-y-2 max-w-lg mx-auto">
                <h3 className="text-lg sm:text-xl font-semibold text-[#1A1918]">
                  Walkthrough video coming soon!
                </h3>
                <p className="text-xs sm:text-sm text-[#78756E] leading-relaxed">
                  Inside the workspace you can drag and drop bugs across Kanban columns, detect duplicates before reporting, generate 1-click AI summaries and fixes, manage workspace invite codes and members, and celebrate squashed bugs.
                </p>
              </div>

              {demoError && (
                <p className="text-xs font-medium text-red-600">{demoError}</p>
              )}

              {onTryDemo && (
                <button
                  type="button"
                  onClick={onTryDemo}
                  disabled={isDemoLoading}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-[#1A1918] hover:bg-[#2F2D2B] text-white font-semibold text-sm transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {isDemoLoading ? (
                    <>
                      <Loader2 size={16} className="animate-spin" />
                      <span>Loading Demo...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles size={16} className="text-[#DFA142]" />
                      <span>Try Live Demo Instead</span>
                    </>
                  )}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
