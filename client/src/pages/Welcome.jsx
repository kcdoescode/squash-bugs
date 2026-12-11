import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Disc, Play, PlayCircle, Loader2, Mail } from 'lucide-react';
import { startDemoSession } from '../config/api';
import DemoVideoModal from '../components/DemoVideoModal';

const GitHubIcon = ({ size = 13 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="currentColor"
    aria-hidden="true"
  >
    <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12Z" />
  </svg>
);

export default function Welcome() {
  const navigate = useNavigate();
  const [isLoadingDemo, setIsLoadingDemo] = useState(false);
  const [demoError, setDemoError] = useState('');
  const [isVideoModalOpen, setIsVideoModalOpen] = useState(false);

  const handleTryLiveDemo = async () => {
    if (isLoadingDemo) return;
    setDemoError('');
    setIsLoadingDemo(true);

    try {
      await startDemoSession();
      navigate('/dashboard');
    } catch (err) {
      setDemoError(
        err?.message && err.message !== 'Failed to fetch'
          ? err.message
          : 'Unable to reach the server. Please try again shortly.'
      );
    } finally {
      setIsLoadingDemo(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F1EA] flex flex-col items-center justify-center px-4 py-8 text-[#1A1918]">
      <div className="w-full max-w-md flex flex-col items-center">
        <div className="mb-7 flex flex-col items-center text-center">
          <div className="w-12 h-12 rounded-2xl bg-[#1A1918] text-[#DFA142] flex items-center justify-center mb-3.5 shadow-[0_2px_10px_rgba(26,25,24,0.12)]">
            <Disc size={24} />
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-[#1A1918]">
            Squash Bugs
          </h1>
          <p className="text-xs font-medium text-[#78756E] mt-1">
            Fast, focused issue tracking for product teams
          </p>
        </div>

        <div className="w-full bg-white rounded-3xl border border-[#E8E3D9] shadow-[0_2px_12px_rgba(26,25,24,0.04)] p-6 sm:p-8 text-center">
          <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-[#1A1918] mb-1.5">
            Welcome
          </h2>
          <p className="text-sm text-[#78756E] mb-6 leading-relaxed">
            Log in to your workspace or launch a live board to squash bugs with AI triage.
          </p>

          <div className="flex flex-col sm:flex-row gap-3 w-full">
            <button
              type="button"
              onClick={() => navigate('/login')}
              className="flex-1 py-3 px-5 rounded-full bg-[#1A1918] hover:bg-[#2F2D2B] text-white font-semibold text-sm transition-colors active:scale-[0.99]"
            >
              Login
            </button>
            <button
              type="button"
              onClick={() => navigate('/signup')}
              className="flex-1 py-3 px-5 rounded-full bg-white border border-[#DCD6CA] hover:bg-[#F4F1EA] text-[#1A1918] font-semibold text-sm transition-colors active:scale-[0.99]"
            >
              Sign Up
            </button>
          </div>

          <div className="flex items-center gap-3 my-6">
            <div className="flex-1 h-px bg-[#ECE8DF]"></div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#78756E] whitespace-nowrap">
              QUICK PREVIEW
            </span>
            <div className="flex-1 h-px bg-[#ECE8DF]"></div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5 w-full">
            <button
              type="button"
              onClick={handleTryLiveDemo}
              disabled={isLoadingDemo}
              className="flex-1 py-2.5 px-4 rounded-full bg-[#FDF6E9] border border-[#EED9B3] text-[#8F6018] hover:bg-[#F9ECD4] font-semibold text-sm transition-colors active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {isLoadingDemo ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  <span>Loading Demo...</span>
                </>
              ) : (
                <>
                  <Play size={15} />
                  <span>Try Live Demo</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setIsVideoModalOpen(true)}
              className="flex-1 py-2.5 px-4 rounded-full bg-[#F4F1EA] hover:bg-[#EAE5DA] text-[#1A1918] font-medium text-sm transition-colors active:scale-[0.99] flex items-center justify-center gap-2"
            >
              <PlayCircle size={16} className="text-[#78756E]" />
              <span>Watch Demo Video</span>
            </button>
          </div>

          {demoError && (
            <p className="mt-3 text-xs font-medium text-red-600">{demoError}</p>
          )}
        </div>

        <footer className="mt-6 text-center">
          <p className="text-xs font-medium text-[#78756E]">
            Built by <span className="text-[#1A1918] font-semibold">Khushi Chauhan</span>
          </p>
          <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2">
            <a
              href="mailto:chauhankm81@gmail.com"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-[#E8E3D9] text-xs font-medium text-[#57534E] hover:border-[#1A1918] hover:text-[#1A1918] transition-colors"
            >
              <Mail size={13} />
              <span>chauhankm81@gmail.com</span>
            </a>
            <a
              href="https://github.com/kcdoescode/squash-bugs"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-[#E8E3D9] text-xs font-medium text-[#57534E] hover:border-[#1A1918] hover:text-[#1A1918] transition-colors"
            >
              <GitHubIcon size={13} />
              <span>GitHub Repo</span>
            </a>
          </div>
          <p className="mt-2.5 text-[11px] font-mono text-[#8C8982]">
            git commit -m &quot;zero bugs harmed, only squashed&quot;
          </p>
        </footer>
      </div>

      <DemoVideoModal
        isOpen={isVideoModalOpen}
        onClose={() => setIsVideoModalOpen(false)}
        onTryDemo={handleTryLiveDemo}
        isDemoLoading={isLoadingDemo}
        demoError={demoError}
      />
    </div>
  );
}
