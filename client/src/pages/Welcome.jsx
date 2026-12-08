import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Disc, Sparkles, PlayCircle, Loader2 } from 'lucide-react';
import { startDemoSession } from '../config/api';
import DemoVideoModal from '../components/DemoVideoModal';

const theme = {
  bg: "bg-[#FDF8EE]",
  textDark: "text-[#5C4A3D]",
  textLight: "text-[#A88B6E]",
  primary: "bg-[#F4B976]",
  primaryHover: "hover:bg-[#EAA962]",
  cardBg: "bg-white/40",
};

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
    <div className={`min-h-screen ${theme.bg} flex flex-col items-center justify-center relative overflow-hidden font-sans`}>
      <div className="absolute top-0 left-0 w-full h-64 bg-[#F4B976]/20 rounded-b-[100%] -translate-y-32 scale-150"></div>
      <div className="absolute bottom-0 right-0 w-96 h-96 bg-[#E5C9A8]/30 rounded-full translate-x-32 translate-y-32"></div>

      <div className="relative z-10 flex flex-col items-center p-8 w-full max-w-md">
        <div className="mb-12 flex flex-col items-center">
          <div className={`p-4 rounded-full ${theme.primary} text-white mb-4 shadow-lg shadow-orange-200/50`}>
            <Disc size={48} />
          </div>
          <h1 className={`text-4xl font-bold ${theme.textDark} tracking-tight`}>Squash Bugs</h1>
          <p className={`${theme.textLight} mt-2 font-medium tracking-widest uppercase text-sm`}>Workspace</p>
        </div>

        <div className={`w-full ${theme.cardBg} backdrop-blur-sm p-8 rounded-[2rem] shadow-xl shadow-[#E5D4C3]/50 border border-white/50 text-center`}>
          <h2 className={`text-3xl font-bold ${theme.textDark} mb-2`}>Welcome!</h2>
          <p className={`${theme.textLight} mb-8`}>Squash bugs in style. Login or create a workspace to get started.</p>
          
          <div className="flex gap-4 w-full">
            <button 
              onClick={() => navigate('/login')}
              className={`flex-1 py-4 rounded-full ${theme.primary} ${theme.primaryHover} text-white font-bold transition-all shadow-md active:scale-95`}
            >
              Login
            </button>
            <button 
              onClick={() => navigate('/signup')}
              className={`flex-1 py-4 rounded-full bg-white text-[#F4B976] border-2 border-[#F4B976] hover:bg-[#FFFDF9] font-bold transition-all shadow-md active:scale-95`}
            >
              Sign Up
            </button>
          </div>

          <div className="flex items-center gap-3 my-6">
            <div className="flex-1 h-px bg-[#E5D4C3]"></div>
            <span className={`text-[11px] font-bold uppercase tracking-wider ${theme.textLight} whitespace-nowrap`}>
              Quick Recruiter Preview
            </span>
            <div className="flex-1 h-px bg-[#E5D4C3]"></div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 w-full">
            <button
              type="button"
              onClick={handleTryLiveDemo}
              disabled={isLoadingDemo}
              className="flex-1 py-3 px-4 rounded-full bg-[#F4B976]/15 hover:bg-[#F4B976]/25 border border-[#F4B976]/60 text-[#5C4A3D] font-bold text-sm transition-all active:scale-95 disabled:opacity-70 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {isLoadingDemo ? (
                <>
                  <Loader2 size={16} className="animate-spin text-[#EAA962]" />
                  <span>Loading Demo...</span>
                </>
              ) : (
                <>
                  <Sparkles size={16} className="text-[#EAA962]" />
                  <span>Try Live Demo</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setIsVideoModalOpen(true)}
              className="flex-1 py-3 px-4 rounded-full bg-white/80 hover:bg-white border-2 border-[#E5D4C3] hover:border-[#F4B976] text-[#5C4A3D] font-bold text-sm transition-all active:scale-95 flex items-center justify-center gap-2"
            >
              <PlayCircle size={16} className="text-[#A88B6E]" />
              <span>Watch Demo Video</span>
            </button>
          </div>

          {demoError && (
            <p className="mt-3 text-xs font-bold text-red-500">{demoError}</p>
          )}
        </div>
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