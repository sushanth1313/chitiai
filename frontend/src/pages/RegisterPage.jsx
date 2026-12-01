import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { User, Mail, Lock, ArrowRight } from 'lucide-react';
import ChittiLogo from '../components/ChittiLogo';
import { useAuth } from '../context/AuthContext';

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    setSubmitting(true);
    try {
      await register(name, email, password);
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.message || 'Registration failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen chitti-canvas-bg flex items-center justify-center p-4">
      <div className="w-full max-w-md p-8 rounded-[28px] bg-white/90 dark:bg-[#181A2E]/95 backdrop-blur-xl border border-white dark:border-indigo-500/20 shadow-[0_20px_50px_rgba(91,77,245,0.12)]">
        <div className="flex flex-col items-center text-center mb-7">
          <ChittiLogo size={54} />
          <h1 className="text-2xl font-bold text-[#1A1833] dark:text-white mt-4">
            Create your Chitti <span className="text-[#5B4DF5]">AI</span> account
          </h1>
          <p className="text-sm text-[#747291] dark:text-slate-400 mt-1">
            Think. Chat. Create.
          </p>
        </div>

        {error && (
          <div className="mb-4 px-3.5 py-2.5 rounded-xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 text-xs font-medium text-rose-600 dark:text-rose-300">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#3C395A] dark:text-slate-300 mb-1.5">
              Full Name
            </label>
            <div className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-[#F6F5FC] dark:bg-[#1F223A] border border-[#E6E2FA] dark:border-slate-700 focus-within:border-[#5B4DF5]">
              <User className="w-4 h-4 text-[#8785A3]" />
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Sushanth"
                className="w-full bg-transparent text-sm text-[#1A1833] dark:text-white focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#3C395A] dark:text-slate-300 mb-1.5">
              Email Address
            </label>
            <div className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-[#F6F5FC] dark:bg-[#1F223A] border border-[#E6E2FA] dark:border-slate-700 focus-within:border-[#5B4DF5]">
              <Mail className="w-4 h-4 text-[#8785A3]" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full bg-transparent text-sm text-[#1A1833] dark:text-white focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#3C395A] dark:text-slate-300 mb-1.5">
              Password
            </label>
            <div className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-[#F6F5FC] dark:bg-[#1F223A] border border-[#E6E2FA] dark:border-slate-700 focus-within:border-[#5B4DF5]">
              <Lock className="w-4 h-4 text-[#8785A3]" />
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
                className="w-full bg-transparent text-sm text-[#1A1833] dark:text-white focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 rounded-xl bg-gradient-to-r from-[#6D5DF6] to-[#4A3CE0] hover:brightness-105 disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-chitti-btn transition-all"
          >
            <span>{submitting ? 'Creating account...' : 'Create Account'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        <p className="text-center text-xs text-[#73718F] dark:text-slate-400 mt-6">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-[#5B4DF5] hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
