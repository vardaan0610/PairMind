import React from 'react';
import { Routes, Route, Navigate, Link } from 'react-router-dom';
import { getAuthToken } from './services/api';
import { SettingsProvider } from './context/SettingsContext';

import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import DashboardPage from './pages/DashboardPage';
import WorkspacePage from './pages/WorkspacePage';
import ProfileSettingsPage from './pages/ProfileSettingsPage';
import ProfilePage from './pages/ProfilePage';
import PluginsPage from './pages/PluginsPage';
import ProjectManagementPage from './pages/ProjectManagementPage';
import TeamAnalyticsPage from './pages/TeamAnalyticsPage';
import DocumentationPage from './pages/DocumentationPage';

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('[PairMind ErrorBoundary caught error]:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex flex-col items-center justify-center p-6 text-center">
          <div className="bg-white dark:bg-gray-800 p-8 rounded-2xl shadow-lg border border-red-200 dark:border-red-800 max-w-lg w-full">
            <div className="w-12 h-12 rounded-full bg-red-100 dark:bg-red-900/40 text-red-600 dark:text-red-400 flex items-center justify-center mx-auto mb-4">
              <span className="text-xl font-bold">!</span>
            </div>
            <h2 className="text-lg font-bold text-gray-900 dark:text-white">Application Error</h2>
            <p className="text-xs text-gray-600 dark:text-gray-400 mt-2">
              An unexpected error occurred while rendering the page.
            </p>
            <pre className="mt-3 p-3 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 text-xs font-mono rounded-lg text-left overflow-x-auto">
              {this.state.error?.toString()}
            </pre>
            <div className="mt-5 flex justify-center space-x-3">
              <button
                onClick={() => {
                  this.setState({ hasError: false, error: null });
                  window.location.href = '/';
                }}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold transition"
              >
                Go to Home
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function ProtectedRoute({ children }) {
  const token = getAuthToken();
  if (!token) {
    return <Navigate to="/login" replace />;
  }
  return children;
}

export default function App() {
  return (
    <ErrorBoundary>
      <SettingsProvider>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <DashboardPage />
              </ProtectedRoute>
            }
          />
          
          <Route
            path="/workspace/:roomCode"
            element={
              <ProtectedRoute>
                <WorkspacePage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/profile"
            element={
              <ProtectedRoute>
                <ProfilePage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/plugins"
            element={
              <ProtectedRoute>
                <PluginsPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/settings"
            element={
              <ProtectedRoute>
                <ProfileSettingsPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/projects/:projectId/management"
            element={
              <ProtectedRoute>
                <ProjectManagementPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/projects/:projectId/analytics"
            element={
              <ProtectedRoute>
                <TeamAnalyticsPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/projects/:projectId/docs"
            element={
              <ProtectedRoute>
                <DocumentationPage />
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </SettingsProvider>
    </ErrorBoundary>
  );
}
