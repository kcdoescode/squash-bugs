import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  Mail,
  Lock,
  User,
  ArrowLeft,
  KeyRound,
  Building2,
  Eye,
  EyeOff,
  Loader2,
} from 'lucide-react';
import { API_BASE_URL } from '../config/api';

export default function Signup() {
  const navigate = useNavigate();

  const [mode, setMode] = useState('create'); // 'create' or 'join'

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    organizationName: '',
    inviteCode: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isLoading) return;
    setError('');
    setIsLoading(true);

    try {
      const response = await fetch(`${API_BASE_URL}/api/auth/signup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...formData, mode }),
      });

      const data = await response.json();

      if (response.ok) {
        localStorage.setItem('token', data.token);
        localStorage.setItem('user', JSON.stringify(data));
        navigate('/dashboard');
      } else {
        setError(data.message);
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
              Sign Up
            </h1>
            <p className="text-sm text-[#78756E]">
              Join your team to squash bugs
            </p>
          </div>

          {/* Segmented Mode Control */}
          <div className="flex bg-[#F4F1EA] p-1 rounded-full mb-6 border border-[#E8E3D9]">
            <button
              type="button"
              onClick={() => setMode('create')}
              className={`flex-1 py-2 px-3 rounded-full font-semibold text-xs sm:text-sm transition-all ${
                mode === 'create'
                  ? 'bg-[#1A1918] text-white shadow-sm'
                  : 'text-[#78756E] hover:text-[#1A1918]'
              }`}
            >
              Create Workspace
            </button>
            <button
              type="button"
              onClick={() => setMode('join')}
              className={`flex-1 py-2 px-3 rounded-full font-semibold text-xs sm:text-sm transition-all ${
                mode === 'join'
                  ? 'bg-[#1A1918] text-white shadow-sm'
                  : 'text-[#78756E] hover:text-[#1A1918]'
              }`}
            >
              Join Workspace
            </button>
          </div>

          <form className="space-y-4" onSubmit={handleSubmit}>
            {error && (
              <div className="px-4 py-2.5 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium text-center">
                {error}
              </div>
            )}

            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                <User className="text-[#78756E]" size={18} />
              </div>
              <input
                type="text"
                name="name"
                value={formData.name}
                onChange={handleChange}
                required
                placeholder="Full Name"
                className="w-full pl-11 pr-4 py-3.5 bg-[#F8F6F2] border border-[#E5E0D5] rounded-2xl focus:outline-none focus:border-[#1A1918] focus:bg-white text-sm text-[#1A1918] placeholder-[#9C988F] transition-colors"
              />
            </div>

            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                <Mail className="text-[#78756E]" size={18} />
              </div>
              <input
                type="email"
                name="email"
                value={formData.email}
                onChange={handleChange}
                required
                placeholder="Email address"
                className="w-full pl-11 pr-4 py-3.5 bg-[#F8F6F2] border border-[#E5E0D5] rounded-2xl focus:outline-none focus:border-[#1A1918] focus:bg-white text-sm text-[#1A1918] placeholder-[#9C988F] transition-colors"
              />
            </div>

            {mode === 'create' ? (
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                  <Building2 className="text-[#78756E]" size={18} />
                </div>
                <input
                  type="text"
                  name="organizationName"
                  value={formData.organizationName}
                  onChange={handleChange}
                  required={mode === 'create'}
                  placeholder="Organization Name"
                  className="w-full pl-11 pr-4 py-3.5 bg-[#F8F6F2] border border-[#E5E0D5] rounded-2xl focus:outline-none focus:border-[#1A1918] focus:bg-white text-sm text-[#1A1918] placeholder-[#9C988F] transition-colors"
                />
              </div>
            ) : (
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                  <KeyRound className="text-[#78756E]" size={18} />
                </div>
                <input
                  type="text"
                  name="inviteCode"
                  value={formData.inviteCode}
                  onChange={handleChange}
                  required={mode === 'join'}
                  placeholder="Invite Code (e.g. DEMO2026)"
                  className="w-full pl-11 pr-4 py-3.5 bg-[#F8F6F2] border border-[#E5E0D5] rounded-2xl focus:outline-none focus:border-[#1A1918] focus:bg-white text-sm text-[#1A1918] placeholder-[#9C988F] font-mono uppercase tracking-widest transition-colors"
                />
              </div>
            )}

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
                required
                minLength="6"
                placeholder="Password"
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
                  <span>
                    {mode === 'create' ? 'Creating Workspace...' : 'Joining Team...'}
                  </span>
                </>
              ) : mode === 'create' ? (
                'Create Workspace'
              ) : (
                'Join Team'
              )}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-[#78756E]">
            Already have an account?{' '}
            <Link
              to="/login"
              className="font-semibold text-[#1A1918] hover:text-[#8F6018] underline decoration-[#DFA142] decoration-2 underline-offset-4 transition-colors"
            >
              Login
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
