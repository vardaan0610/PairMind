import React from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Code2, LogOut, User, FolderCode, Blocks, Settings, Sun, Moon } from 'lucide-react';
import { getStoredUser, removeAuthToken } from '../services/api';
import { useSettings } from '../context/SettingsContext';

const AVATAR_COLORS = {
  'avatar-1': 'bg-blue-600',
  'avatar-2': 'bg-emerald-600',
  'avatar-3': 'bg-slate-700',
  'avatar-4': 'bg-amber-600',
  'avatar-5': 'bg-rose-600',
  'avatar-6': 'bg-teal-600',
  'avatar-7': 'bg-cyan-600',
  'avatar-8': 'bg-indigo-600'
};

export default function Navbar() {
  const navigate = useNavigate();
  const location = useLocation();
  const user = getStoredUser();
  const { effectiveTheme, toggleTheme } = useSettings();

  const handleLogout = () => {
    removeAuthToken();
    navigate('/login');
  };

  const isActive = (path) => location.pathname === path;

  const avatarColor = (user?.avatar && AVATAR_COLORS[user.avatar])
    ? AVATAR_COLORS[user.avatar]
    : 'bg-blue-600';

  return (
    <nav className="bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-800 sticky top-0 z-40 transition-colors duration-150">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16 items-center">
          <Link to={user ? "/dashboard" : "/"} className="flex items-center space-x-3 group">
            <div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center text-white shadow-xs group-hover:bg-blue-700 transition">
              <Code2 className="w-6 h-6" />
            </div>
            <div>
              <span className="text-xl font-bold text-gray-900 dark:text-white tracking-tight">PairMind</span>
            </div>
          </Link>

          <div className="flex items-center space-x-2 sm:space-x-3">
            {user ? (
              <>
                <Link
                  to="/dashboard"
                  className={`flex items-center space-x-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition ${
                    isActive('/dashboard')
                      ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400'
                      : 'text-gray-700 dark:text-gray-300 hover:text-blue-600 hover:bg-gray-50 dark:hover:bg-gray-800'
                  }`}
                >
                  <FolderCode className="w-4 h-4" />
                  <span className="hidden sm:inline">Dashboard</span>
                </Link>

                <Link
                  to="/plugins"
                  className={`flex items-center space-x-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition ${
                    isActive('/plugins')
                      ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400'
                      : 'text-gray-700 dark:text-gray-300 hover:text-blue-600 hover:bg-gray-50 dark:hover:bg-gray-800'
                  }`}
                >
                  <Blocks className="w-4 h-4" />
                  <span>Plugins</span>
                </Link>

                <Link
                  to="/profile"
                  className={`flex items-center space-x-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition ${
                    isActive('/profile')
                      ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400'
                      : 'text-gray-700 dark:text-gray-300 hover:text-blue-600 hover:bg-gray-50 dark:hover:bg-gray-800'
                  }`}
                >
                  <User className="w-4 h-4" />
                  <span>Profile</span>
                </Link>

                <Link
                  to="/settings"
                  className={`flex items-center space-x-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition ${
                    isActive('/settings')
                      ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400'
                      : 'text-gray-700 dark:text-gray-300 hover:text-blue-600 hover:bg-gray-50 dark:hover:bg-gray-800'
                  }`}
                >
                  <Settings className="w-4 h-4" />
                  <span className="hidden sm:inline">Settings</span>
                </Link>

                {/* 1-Click Theme Switcher */}
                <button
                  onClick={toggleTheme}
                  title={`Switch to ${effectiveTheme === 'dark' ? 'Light' : 'Dark'} theme`}
                  className="p-1.5 rounded-lg text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-gray-800 transition"
                  aria-label="Toggle Theme"
                >
                  {effectiveTheme === 'dark' ? (
                    <Sun className="w-4 h-4 text-amber-400" />
                  ) : (
                    <Moon className="w-4 h-4 text-gray-600" />
                  )}
                </button>

                <div className="h-5 w-px bg-gray-200 dark:bg-gray-800 mx-1"></div>

                <Link
                  to="/profile"
                  className="flex items-center space-x-2 pl-1 group"
                  title="View Profile & Works"
                >
                  <div className={`w-8 h-8 rounded-lg ${avatarColor} text-white font-bold text-xs flex items-center justify-center shadow-xs group-hover:ring-2 ring-blue-500 transition`}>
                    {user.name ? user.name.charAt(0).toUpperCase() : 'U'}
                  </div>
                  <span className="text-xs font-bold text-gray-800 dark:text-gray-200 hidden lg:inline group-hover:text-blue-600 transition">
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
                <button
                  onClick={toggleTheme}
                  title={`Switch to ${effectiveTheme === 'dark' ? 'Light' : 'Dark'} theme`}
                  className="p-1.5 rounded-lg text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-gray-800 transition mr-1"
                  aria-label="Toggle Theme"
                >
                  {effectiveTheme === 'dark' ? (
                    <Sun className="w-4 h-4 text-amber-400" />
                  ) : (
                    <Moon className="w-4 h-4 text-gray-600" />
                  )}
                </button>
                <Link
                  to="/login"
                  className="px-4 py-2 text-xs font-semibold text-gray-700 dark:text-gray-300 hover:text-blue-600 transition"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-xs transition"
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
