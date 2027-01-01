import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import BrandLogo from '../components/BrandLogo';

const LoginPage = () => {
  const [email, setEmail] = useState('siva@gmail.com');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const { login, isAuthenticated } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (isAuthenticated) {
      navigate('/dashboard', { replace: true });
    }
  }, [isAuthenticated, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(email, password);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(err.response?.data?.message || 'Invalid email or password.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
      className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-primary"
    >
      {/* Left Dark Panel */}
      <div
        className="hidden lg:flex lg:col-span-6 flex-col justify-between p-12 xl:p-16 cp-dark-grid"
        style={{
          backgroundColor: 'var(--sidebar-bg)',
          color: 'var(--sidebar-text)',
          borderRight: '1px solid var(--sidebar-border)',
        }}
      >
        <div className="flex items-center gap-3">
          <BrandLogo size={36} />
          <span className="font-display font-bold text-xl tracking-tight text-white">
            CareerPulse
          </span>
        </div>

        <div className="max-w-md space-y-6">
          <h2 className="text-4xl font-bold text-white leading-[1.18] tracking-tight">
            All your interviews and daily study plans in one place.
          </h2>
          <p className="text-base leading-relaxed" style={{ color: 'var(--sidebar-muted)' }}>
            Log upcoming rounds, keep notes from companies you have attended, and track what you
            need to finish each day.
          </p>

          <ul className="space-y-2.5 pt-2 text-[15px]" style={{ color: '#D4D4D8' }}>
            <li className="flex items-center gap-3">
              <span
                className="w-1.5 h-1.5 rounded-full shrink-0"
                style={{ backgroundColor: 'var(--accent-primary)' }}
              />
              <span>Upcoming interview schedule &amp; meeting links</span>
            </li>
            <li className="flex items-center gap-3">
              <span
                className="w-1.5 h-1.5 rounded-full shrink-0"
                style={{ backgroundColor: 'var(--accent-primary)' }}
              />
              <span>History of attended companies, rounds, and questions</span>
            </li>
            <li className="flex items-center gap-3">
              <span
                className="w-1.5 h-1.5 rounded-full shrink-0"
                style={{ backgroundColor: 'var(--accent-primary)' }}
              />
              <span>Daily time-blocked routine with quick check-off</span>
            </li>
          </ul>
        </div>

        <p className="text-sm" style={{ color: 'var(--sidebar-muted)' }}>
          CareerPulse
        </p>
      </div>

      {/* Right Sign-in Panel */}
      <div className="lg:col-span-6 flex items-center justify-center p-6 sm:p-12 cp-dot-grid">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
          className="w-full max-w-[430px] cp-card p-8 sm:p-10 shadow-md"
        >
          <div className="flex items-center gap-3 lg:hidden pb-6 mb-6 border-b border-border">
            <BrandLogo size={34} />
            <span className="font-display font-bold text-lg text-text-primary">CareerPulse</span>
          </div>

          <div className="mb-7">
            <h1 className="text-2xl font-bold text-text-primary">Log in</h1>
            <p className="text-[15px] text-text-secondary mt-1.5">
              Sign in with your account to continue.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label
                htmlFor="email"
                className="block text-sm font-medium text-text-primary mb-1.5"
              >
                Email
              </label>
              <input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="cp-input"
              />
            </div>

            <div>
              <label
                htmlFor="password"
                className="block text-sm font-medium text-text-primary mb-1.5"
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  className="cp-input pr-11"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center rounded text-text-muted hover:text-text-primary"
                >
                  {showPassword ? <EyeOff className="w-[18px] h-[18px]" /> : <Eye className="w-[18px] h-[18px]" />}
                </button>
              </div>
            </div>

            {error && (
              <motion.div
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                className="text-sm font-medium px-3.5 py-2.5 rounded-md border"
                style={{
                  backgroundColor: 'var(--danger-soft)',
                  color: 'var(--danger)',
                  borderColor: 'var(--danger)',
                }}
              >
                {error}
              </motion.div>
            )}

            <button type="submit" disabled={submitting} className="cp-btn-primary w-full mt-2">
              {submitting ? (
                <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <span>Log in</span>
              )}
            </button>
          </form>
        </motion.div>
      </div>
    </motion.div>
  );
};

export default LoginPage;
