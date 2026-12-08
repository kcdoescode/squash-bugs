import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  Mail,
  Lock,
  ArrowLeft,
  Eye,
  EyeOff,
  Loader2,
  Sparkles,
  PlayCircle,
} from 'lucide-react';
import { API_BASE_URL, startDemoSession } from '../config/api';
import DemoVideoModal from '../components/DemoVideoModal';

export default function Login() {
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    email: '',
    password: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isDemoLoading, setIsDemoLoading] = useState(false);
  const [isVideoModalOpen, setIsVideoModalOpen] = useState(false);

  const handleTryDemo = async () => {
    if (isDemoLoading || isLoading) return;
    setError('');
    setIsDemoLoading(true);
    try {
      await startDemoSession();
      navigate('/dashboard');
    } catch (err) {
      setError(
        err?.message && err.message !== 'Failed to fetch'
          ? err.message
          : 'Failed to connect to the server.'
      );
    } finally {
      setIsDemoLoading(false);
    }
  };

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isLoading) return;
    setError('');
    setIsLoading(true);

    try {
      const response = await fetch(`${API_BASE_URL}/api/auth/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(formData),
      });

      const data = await response.json();

      if (response.ok) {
        localStorage.setItem('token', data.token);
        localStorage.setItem('user', JSON.stringify(data));
        navigate('/dashboard');
      } else {
        setError(data.message || 'Invalid email or password');
      }
    } catch {
      setError('Failed to connect to the server.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F1EA] flex flex-col items-center justify-center px-4 py-8 text-[#1A1918]">
      <div className="w-full max-w-md">
        <div className="mb-5">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="w-10 h-10 rounded-full bg-white border border-[#E8E3D9] hover:bg-[#F4F1EA] text-[#1A1918] flex items-center justify-center transition-colors shadow-[0_1px_4px_rgba(26,25,24,0.04)]"
            aria-label="Go back"
          >
            <ArrowLeft size={18} />
          </button>
        </div>

        <div className="w-full bg-white rounded-3xl border border-[#E8E3D9] shadow-[0_2px_12px_rgba(26,25,24,0.04)] p-6 sm:p-8">
          <div className="mb-6 text-center">
            <h1 className="text-2xl font-bold tracking-tight text-[#1A1918] mb-1">
              Welcome back
            </h1>
            <p className="text-sm text-[#78756E]">
              Sign in to your workspace
            </p>
          </div>

          <form className="space-y-4" onSubmit={handleSubmit}>
            {error && (
              <div className="px-4 py-2.5 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium text-center">
                {error}
              </div>
            )}

            {/* Email Input */}
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                <Mail className="text-[#78756E]" size={18} />
              </div>
              <input
                type="email"
                name="email"
                value={formData.email}
                onChange={handleChange}
                placeholder="Email address"
                required
                className="w-full pl-11 pr-4 py-3.5 bg-[#F8F6F2] border border-[#E5E0D5] rounded-2xl focus:outline-none focus:border-[#1A1918] focus:bg-white text-sm text-[#1A1918] placeholder-[#9C988F] transition-colors"
              />
            </div>

            {/* Password Input with Show/Hide Toggle */}
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                <Lock className="text-[#78756E]" size={18} />
              </div>
              <input
                type={showPassword ? 'text' : 'password'}
                name="password"
                value={formData.password}
                onChange={handleChange}
                placeholder="Password"
                required
                className="w-full pl-11 pr-11 py-3.5 bg-[#F8F6F2] border border-[#E5E0D5] rounded-2xl focus:outline-none focus:border-[#1A1918] focus:bg-white text-sm text-[#1A1918] placeholder-[#9C988F] transition-colors"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute inset-y-0 right-0 pr-4 flex items-center text-[#78756E] hover:text-[#1A1918] transition-colors"
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-3.5 mt-2 rounded-full bg-[#1A1918] hover:bg-[#2F2D2B] text-white font-semibold text-sm transition-colors active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {isLoading ? (
                <>
                  <Loader2 size={18} className="animate-spin" />
                  <span>Logging in...</span>
                </>
              ) : (
                'Login'
              )}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-[#78756E]">
            Don&apos;t have an account?{' '}
            <Link
              to="/signup"
              className="font-semibold text-[#1A1918] hover:text-[#8F6018] underline decoration-[#DFA142] decoration-2 underline-offset-4 transition-colors"
            >
              Sign Up
            </Link>
          </p>

          <div className="mt-5 pt-5 border-t border-[#ECE8DF] flex flex-col items-center gap-2.5">
            <button
              type="button"
              onClick={handleTryDemo}
              disabled={isDemoLoading || isLoading}
              className="w-full py-2.5 px-4 rounded-full bg-[#FDF6E9] border border-[#EED9B3] text-[#8F6018] hover:bg-[#F9ECD4] text-xs sm:text-sm font-semibold transition-colors active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {isDemoLoading ? (
                <>
                  <Loader2 size={15} className="animate-spin" />
                  <span>Loading Demo...</span>
                </>
              ) : (
                <>
                  <Sparkles size={15} />
                  <span>Just reviewing? Try 1-Click Live Demo</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setIsVideoModalOpen(true)}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-[#F4F1EA] hover:bg-[#EAE5DA] text-[#1A1918] text-xs font-medium transition-colors"
            >
              <PlayCircle size={14} className="text-[#78756E]" />
              <span>Watch Demo Video</span>
            </button>
          </div>
        </div>
      </div>

      <DemoVideoModal
        isOpen={isVideoModalOpen}
        onClose={() => setIsVideoModalOpen(false)}
        onTryDemo={handleTryDemo}
        isDemoLoading={isDemoLoading}
        demoError={error}
      />
    </div>
  );
}
