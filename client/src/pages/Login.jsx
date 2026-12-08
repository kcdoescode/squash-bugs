import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Mail, Lock, ArrowLeft, Eye, EyeOff, Loader2, Sparkles, PlayCircle } from 'lucide-react';
import { API_BASE_URL, startDemoSession } from '../config/api';
import DemoVideoModal from '../components/DemoVideoModal';

const theme = {
  bg: "bg-[#FDF8EE]",
  textDark: "text-[#5C4A3D]",
  textLight: "text-[#A88B6E]",
  primary: "bg-[#F4B976]",
  primaryHover: "hover:bg-[#EAA962]",
  inputBorder: "border-[#E5D4C3]",
};

export default function Login() {
  const navigate = useNavigate();

  // 1. State for inputs, errors, and password visibility
  const [formData, setFormData] = useState({
    email: '',
    password: ''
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

  // 2. Handle typing in form inputs
  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  // 3. Submit credentials to the backend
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
        // Save JWT token and user details, then navigate directly to the dashboard
        localStorage.setItem('token', data.token);
        localStorage.setItem('user', JSON.stringify(data));
        navigate('/dashboard');
      } else {
        // Show server error (e.g., "Invalid email or password")
        setError(data.message || 'Invalid email or password');
      }
    } catch (err) {
      setError('Failed to connect to the server.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className={`min-h-screen ${theme.bg} flex flex-col items-center p-6 relative overflow-hidden font-sans`}>
      <div className="absolute top-[-10%] right-[-10%] w-64 h-64 bg-[#F4B976]/20 rounded-full blur-3xl"></div>

      <div className="w-full max-w-md relative z-10 flex flex-col h-full mt-12">
        <button
          type="button"
          onClick={() => navigate('/')}
          className={`${theme.textDark} mb-8 hover:opacity-70 transition-opacity w-fit`}
          aria-label="Go back"
        >
          <ArrowLeft size={28} />
        </button>

        <div className="mb-10 text-center">
          <h1 className={`text-3xl font-bold ${theme.textDark} mb-2`}>Welcome back.</h1>
          <p className={theme.textLight}>Login to your workspace</p>
        </div>

        <form className="space-y-5" onSubmit={handleSubmit}>
          {error && <div className="text-red-500 text-sm text-center font-bold">{error}</div>}

          {/* Email Input */}
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-5 flex items-center pointer-events-none">
              <Mail className={theme.textLight} size={20} />
            </div>
            <input
              type="email"
              name="email"
              value={formData.email}
              onChange={handleChange}
              placeholder="Email address"
              required
              className={`w-full pl-12 pr-5 py-4 bg-transparent border-2 ${theme.inputBorder} rounded-full focus:outline-none focus:border-[#F4B976] ${theme.textDark} placeholder-[#C0AFA0] transition-colors`}
            />
          </div>

          {/* Password Input with Show/Hide Toggle */}
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-5 flex items-center pointer-events-none">
              <Lock className={theme.textLight} size={20} />
            </div>
            <input
              type={showPassword ? 'text' : 'password'}
              name="password"
              value={formData.password}
              onChange={handleChange}
              placeholder="Password"
              required
              className={`w-full pl-12 pr-12 py-4 bg-transparent border-2 ${theme.inputBorder} rounded-full focus:outline-none focus:border-[#F4B976] ${theme.textDark} placeholder-[#C0AFA0] transition-colors`}
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className={`absolute inset-y-0 right-0 pr-5 flex items-center ${theme.textLight} hover:text-[#5C4A3D] transition-colors`}
            >
              {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
            </button>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className={`w-full py-4 mt-4 rounded-full ${theme.primary} ${theme.primaryHover} text-white font-bold text-lg transition-all shadow-lg shadow-orange-200/50 active:scale-95 disabled:opacity-70 disabled:cursor-not-allowed flex items-center justify-center gap-2`}
          >
            {isLoading ? (
              <>
                <Loader2 size={20} className="animate-spin" />
                <span>Logging in...</span>
              </>
            ) : (
              'Login'
            )}
          </button>
        </form>

        <p className={`mt-6 text-center text-sm ${theme.textLight}`}>
          Don&apos;t have an account?{' '}
          <Link
            to="/signup"
            className="font-bold text-[#5C4A3D] hover:text-[#F4B976] underline decoration-[#F4B976] decoration-2 underline-offset-4 transition-colors"
          >
            Sign Up
          </Link>
        </p>

        <div className="mt-5 flex flex-col items-center gap-2.5">
          <button
            type="button"
            onClick={handleTryDemo}
            disabled={isDemoLoading || isLoading}
            className={`w-full py-3 px-4 rounded-full bg-white/70 hover:bg-white border-2 ${theme.inputBorder} hover:border-[#F4B976] ${theme.textDark} text-xs md:text-sm font-bold transition-all active:scale-95 disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2`}
          >
            {isDemoLoading ? (
              <>
                <Loader2 size={15} className="animate-spin text-[#EAA962]" />
                <span>Loading Demo...</span>
              </>
            ) : (
              <>
                <Sparkles size={15} className="text-[#EAA962]" />
                <span>Just reviewing? Try 1-Click Live Demo</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => setIsVideoModalOpen(true)}
            className={`inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-transparent hover:bg-white/70 border border-transparent hover:border-[#E5D4C3] ${theme.textLight} hover:text-[#5C4A3D] text-xs font-bold transition-all`}
          >
            <PlayCircle size={14} />
            <span>Watch Demo Video</span>
          </button>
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