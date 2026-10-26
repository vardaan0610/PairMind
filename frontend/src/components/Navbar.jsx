import React from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Code2, LogOut, User, FolderCode, Blocks, Settings } from 'lucide-react';
import { getStoredUser, removeAuthToken } from '../services/api';

const AVATAR_COLORS = {
  'avatar-1': 'from-blue-500 to-indigo-600',
  'avatar-2': 'from-emerald-400 to-teal-600',
  'avatar-3': 'from-purple-500 to-pink-600',
  'avatar-4': 'from-amber-400 to-orange-500',
  'avatar-5': 'from-rose-500 to-red-600',
  'avatar-6': 'from-cyan-400 to-blue-600',
  'avatar-7': 'from-lime-400 to-emerald-600',
  'avatar-8': 'from-fuchsia-500 to-indigo-600'
};

export default function Navbar() {
  const navigate = useNavigate();
  const location = useLocation();
  const user = getStoredUser();

  const handleLogout = () => {
    removeAuthToken();
    navigate('/login');
  };

  const isActive = (path) => location.pathname === path;

  const avatarGradient = (user?.avatar && AVATAR_COLORS[user.avatar])
    ? AVATAR_COLORS[user.avatar]
    : 'from-indigo-500 to-purple-600';

  return (
    <nav className="bg-white dark:bg-gray-850 border-b border-gray-200 dark:border-gray-750 sticky top-0 z-40 transition-colors duration-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16 items-center">
          <Link to={user ? "/dashboard" : "/"} className="flex items-center space-x-3 group">
            <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center text-white shadow-xs group-hover:bg-indigo-700 transition">
              <Code2 className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <span className="text-xl font-bold text-gray-900 dark:text-white tracking-tight">PairMind</span>
                <span className="hidden sm:inline-block px-2 py-0.5 text-[10px] font-semibold bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 rounded-full border border-indigo-200 dark:border-indigo-800">
                  B.E. Final Year Project
                </span>
              </div>
            </div>
          </Link>

          <div className="flex items-center space-x-2 sm:space-x-3">
            {user ? (
              <>
                <Link
                  to="/dashboard"
                  className={`flex items-center space-x-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition ${
                    isActive('/dashboard')
                      ? 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400'
                      : 'text-gray-700 dark:text-gray-300 hover:text-indigo-600 hover:bg-gray-50 dark:hover:bg-gray-750'
                  }`}
                >
                  <FolderCode className="w-4 h-4" />
                  <span className="hidden sm:inline">Dashboard</span>
                </Link>

                <Link
                  to="/plugins"
                  className={`flex items-center space-x-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition ${
                    isActive('/plugins')
                      ? 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400'
                      : 'text-gray-700 dark:text-gray-300 hover:text-indigo-600 hover:bg-gray-50 dark:hover:bg-gray-750'
                  }`}
                >
                  <Blocks className="w-4 h-4" />
                  <span>Plugins</span>
                </Link>

                <Link
                  to="/profile"
                  className={`flex items-center space-x-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition ${
                    isActive('/profile')
                      ? 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400'
                      : 'text-gray-700 dark:text-gray-300 hover:text-indigo-600 hover:bg-gray-50 dark:hover:bg-gray-750'
                  }`}
                >
                  <User className="w-4 h-4" />
                  <span>Profile</span>
                </Link>

                <Link
                  to="/settings"
                  className={`flex items-center space-x-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition ${
                    isActive('/settings')
                      ? 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400'
                      : 'text-gray-700 dark:text-gray-300 hover:text-indigo-600 hover:bg-gray-50 dark:hover:bg-gray-750'
                  }`}
                >
                  <Settings className="w-4 h-4" />
                  <span className="hidden sm:inline">Settings</span>
                </Link>

                <div className="h-5 w-px bg-gray-200 dark:bg-gray-700 mx-1"></div>

                <Link
                  to="/profile"
                  className="flex items-center space-x-2 pl-1 group"
                  title="View Profile & Works"
                >
                  <div className={`w-8 h-8 rounded-xl bg-gradient-to-tr ${avatarGradient} text-white font-bold text-xs flex items-center justify-center shadow-xs group-hover:ring-2 ring-indigo-500 transition`}>
                    {user.name ? user.name.charAt(0).toUpperCase() : 'U'}
                  </div>
                  <span className="text-xs font-bold text-gray-800 dark:text-gray-200 hidden lg:inline group-hover:text-indigo-600 transition">
                    {user.name}
                  </span>
                </Link>

                <button
                  onClick={handleLogout}
                  title="Logout"
                  className="p-1.5 text-gray-500 dark:text-gray-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-lg transition ml-1"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="px-4 py-2 text-xs font-semibold text-gray-700 dark:text-gray-300 hover:text-indigo-600 transition"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-xs transition"
                >
                  Get Started
                </Link>
              </>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
}
