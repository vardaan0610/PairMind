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
      // Try login first
      let res;
      try {
        res = await api.login(demoEmail, demoPass);
      } catch (loginErr) {
        // If account doesn't exist yet, auto-register for demo convenience!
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
    <div className="min-h-screen bg-gray-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <Link to="/" className="inline-flex items-center space-x-2.5">
          <div className="w-10 h-10 rounded-lg bg-indigo-600 flex items-center justify-center text-white shadow-sm">
            <Code2 className="w-6 h-6" />
          </div>
          <span className="text-2xl font-bold text-gray-900 tracking-tight">PairMind</span>
        </Link>
        <h2 className="mt-4 text-2xl font-bold text-gray-900">Sign in to your account</h2>
        <p className="mt-1 text-sm text-gray-600">
          Or{' '}
          <Link to="/register" className="font-medium text-indigo-600 hover:text-indigo-500">
            register a new student account
          </Link>
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-8 px-6 shadow-sm rounded-xl border border-gray-200 sm:px-10">
          {error && (
            <div className="mb-5 p-3 rounded-lg bg-red-50 border border-red-200 flex items-start space-x-2 text-red-700 text-sm">
              <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form className="space-y-4" onSubmit={handleLogin}>
            <div>
              <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider">
                Email Address
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="developer@college.edu"
                className="mt-1 block w-full px-3.5 py-2.5 bg-white border border-gray-300 rounded-lg text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider">
                Password
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="mt-1 block w-full px-3.5 py-2.5 bg-white border border-gray-300 rounded-lg text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 py-2.5 px-4 border border-transparent rounded-lg shadow-sm text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:opacity-50 transition flex items-center justify-center space-x-2"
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
          <div className="mt-6 pt-6 border-t border-gray-100">
            <span className="block text-xs font-semibold text-gray-500 uppercase tracking-wider text-center mb-3">
              Project Demonstration Quick Login
            </span>
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => loginAsDemo('Vardaan Arora', 'vardaan@pairmind.local', 'DemoPass123!')}
                className="w-full text-left px-3 py-2 rounded-lg border border-gray-200 hover:border-indigo-300 hover:bg-indigo-50/50 transition flex items-center justify-between group"
              >
                <div>
                  <div className="text-xs font-semibold text-gray-900 group-hover:text-indigo-700">Vardaan Arora</div>
                  <div className="text-[11px] text-gray-500">Project Lead / Owner role demo</div>
                </div>
                <span className="text-xs font-medium text-indigo-600">Login &rarr;</span>
              </button>

              <button
                type="button"
                onClick={() => loginAsDemo('Soumya Sinha', 'soumya@pairmind.local', 'DemoPass123!')}
                className="w-full text-left px-3 py-2 rounded-lg border border-gray-200 hover:border-emerald-300 hover:bg-emerald-50/50 transition flex items-center justify-between group"
              >
                <div>
                  <div className="text-xs font-semibold text-gray-900 group-hover:text-emerald-700">Soumya Sinha</div>
                  <div className="text-[11px] text-gray-500">Frontend & Monaco / Editor role demo</div>
                </div>
                <span className="text-xs font-medium text-emerald-600">Login &rarr;</span>
              </button>

              <button
                type="button"
                onClick={() => loginAsDemo('Shreya Kumari', 'shreya@pairmind.local', 'DemoPass123!')}
                className="w-full text-left px-3 py-2 rounded-lg border border-gray-200 hover:border-purple-300 hover:bg-purple-50/50 transition flex items-center justify-between group"
              >
                <div>
                  <div className="text-xs font-semibold text-gray-900 group-hover:text-purple-700">Shreya Kumari</div>
                  <div className="text-[11px] text-gray-500">Backend & Security / Editor role demo</div>
                </div>
                <span className="text-xs font-medium text-purple-600">Login &rarr;</span>
              </button>

              <button
                type="button"
                onClick={() => loginAsDemo('Syed Saif', 'saif@pairmind.local', 'DemoPass123!')}
                className="w-full text-left px-3 py-2 rounded-lg border border-gray-200 hover:border-blue-300 hover:bg-blue-50/50 transition flex items-center justify-between group"
              >
                <div>
                  <div className="text-xs font-semibold text-gray-900 group-hover:text-blue-700">Syed Saif</div>
                  <div className="text-[11px] text-gray-500">WebRTC & Code Runner / Viewer role demo</div>
                </div>
                <span className="text-xs font-medium text-blue-600">Login &rarr;</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
