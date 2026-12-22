import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Code2, ArrowRight, UserCheck, AlertCircle } from 'lucide-react';
import { api, setAuthToken, setStoredUser } from '../services/api';

export default function LoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e) => {
    if (e) e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const res = await api.login(email, password);
      setAuthToken(res.token);
      setStoredUser(res.user);
      navigate('/dashboard');
    } catch (err) {
      setError(err.message || 'Login failed. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  const loginAsDemo = async (demoName, demoEmail, demoPass) => {
    setError('');
    setLoading(true);
    try {
      let res;
      try {
        res = await api.login(demoEmail, demoPass);
      } catch (loginErr) {
        if (loginErr.status === 401 || loginErr.status === 404) {
          res = await api.register(demoName, demoEmail, demoPass);
        } else {
          throw loginErr;
        }
      }

      setAuthToken(res.token);
      setStoredUser(res.user);
      navigate('/dashboard');
    } catch (err) {
      setError(`Demo sign-in failed: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 text-gray-900 dark:text-gray-100 flex flex-col justify-center py-12 sm:px-6 lg:px-8 transition-colors duration-150">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <Link to="/" className="inline-flex items-center space-x-2.5">
          <div className="w-10 h-10 rounded-lg bg-blue-600 flex items-center justify-center text-white shadow-sm">
            <Code2 className="w-6 h-6" />
          </div>
          <span className="text-2xl font-bold text-gray-900 dark:text-white tracking-tight">PairMind</span>
        </Link>
        <h2 className="mt-4 text-2xl font-bold text-gray-900 dark:text-white">Sign in to your account</h2>
        <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
          Or{' '}
          <Link to="/register" className="font-medium text-blue-600 dark:text-blue-400 hover:underline">
            create a new account
          </Link>
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white dark:bg-gray-900 py-8 px-6 shadow-sm rounded-xl border border-gray-200 dark:border-gray-800 sm:px-10">
          {error && (
            <div className="mb-5 p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 flex items-start space-x-2 text-red-700 dark:text-red-300 text-sm">
              <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form className="space-y-4" onSubmit={handleLogin}>
            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
                Email Address
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="developer@pairmind.com"
                className="mt-1 block w-full px-3.5 py-2.5 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-700 rounded-lg text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
                Password
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="mt-1 block w-full px-3.5 py-2.5 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-700 rounded-lg text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 py-2.5 px-4 border border-transparent rounded-lg shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 transition flex items-center justify-center space-x-2"
            >
              {loading ? (
                <span>Authenticating...</span>
              ) : (
                <>
                  <span>Sign In</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          {/* Quick Demo Login Option */}
          <div className="mt-6 pt-6 border-t border-gray-100 dark:border-gray-800">
            <span className="block text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider text-center mb-3">
              Quick Demo Sign-in
            </span>
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => loginAsDemo('Vardaan Arora', 'vardaan@pairmind.local', 'DemoPass123!')}
                className="w-full text-left px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-800 hover:border-blue-300 dark:hover:border-blue-700 hover:bg-blue-50/50 dark:hover:bg-blue-950/30 transition flex items-center justify-between group"
              >
                <div>
                  <div className="text-xs font-semibold text-gray-900 dark:text-gray-100 group-hover:text-blue-700 dark:group-hover:text-blue-400">Vardaan Arora</div>
                  <div className="text-[11px] text-gray-500 dark:text-gray-400">Project Lead (Owner role)</div>
                </div>
                <span className="text-xs font-medium text-blue-600 dark:text-blue-400">Login &rarr;</span>
              </button>

              <button
                type="button"
                onClick={() => loginAsDemo('Soumya Sinha', 'soumya@pairmind.local', 'DemoPass123!')}
                className="w-full text-left px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-800 hover:border-emerald-300 dark:hover:border-emerald-700 hover:bg-emerald-50/50 dark:hover:bg-emerald-950/30 transition flex items-center justify-between group"
              >
                <div>
                  <div className="text-xs font-semibold text-gray-900 dark:text-gray-100 group-hover:text-emerald-700 dark:group-hover:text-emerald-400">Soumya Sinha</div>
                  <div className="text-[11px] text-gray-500 dark:text-gray-400">Frontend & Monaco (Editor role)</div>
                </div>
                <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">Login &rarr;</span>
              </button>

              <button
                type="button"
                onClick={() => loginAsDemo('Shreya Kumari', 'shreya@pairmind.local', 'DemoPass123!')}
                className="w-full text-left px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-800 hover:border-amber-300 dark:hover:border-amber-700 hover:bg-amber-50/50 dark:hover:bg-amber-950/30 transition flex items-center justify-between group"
              >
                <div>
                  <div className="text-xs font-semibold text-gray-900 dark:text-gray-100 group-hover:text-amber-700 dark:group-hover:text-amber-400">Shreya Kumari</div>
                  <div className="text-[11px] text-gray-500 dark:text-gray-400">Backend & Security (Editor role)</div>
                </div>
                <span className="text-xs font-medium text-amber-600 dark:text-amber-400">Login &rarr;</span>
              </button>

              <button
                type="button"
                onClick={() => loginAsDemo('Syed Saif', 'saif@pairmind.local', 'DemoPass123!')}
                className="w-full text-left px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-800 hover:border-blue-300 dark:hover:border-blue-700 hover:bg-blue-50/50 dark:hover:bg-blue-950/30 transition flex items-center justify-between group"
              >
                <div>
                  <div className="text-xs font-semibold text-gray-900 dark:text-gray-100 group-hover:text-blue-700 dark:group-hover:text-blue-400">Syed Saif</div>
                  <div className="text-[11px] text-gray-500 dark:text-gray-400">WebRTC & Code Runner (Viewer role)</div>
                </div>
                <span className="text-xs font-medium text-blue-600 dark:text-blue-400">Login &rarr;</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
