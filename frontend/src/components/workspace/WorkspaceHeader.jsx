import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Code2, Users, Lock, CheckCircle2, Copy, Check,
  ArrowLeft, Settings, ShieldAlert, ShieldCheck, Eye, LogOut,
  CheckSquare, BarChart2, BookOpen, Sun, Moon
} from 'lucide-react';
import GitHubIcon from '../GitHubIcon';
import { removeAuthToken } from '../../services/api';
import { useSettings } from '../../context/SettingsContext';

export default function WorkspaceHeader({
  project,
  room,
  myRole,
  permissions,
  isSaving,
  activeParticipantsCount,
  onOpenManageParticipants,
  onOpenGitHubPush
}) {
  const navigate = useNavigate();
  const { effectiveTheme, toggleTheme } = useSettings();
  const [copiedCode, setCopiedCode] = useState(false);

  const handleCopyCode = () => {
    if (!room?.room_code) return;
    navigator.clipboard.writeText(room.room_code);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleLogout = () => {
    removeAuthToken();
    navigate('/login');
  };

  const canManage = permissions?.manage_participants || myRole === 'OWNER';
  const canPush = permissions?.push_to_github || myRole === 'OWNER';

  return (
    <header className="h-14 bg-editor-sidebar border-b border-editor-border flex items-center justify-between px-4 text-gray-800 dark:text-gray-200 select-none z-30 transition-colors duration-150">
      {/* Left: Logo, Project Name, Language & Back */}
      <div className="flex items-center space-x-3">
        <Link
          to="/dashboard"
          title="Back to Dashboard"
          className="p-1.5 rounded hover:bg-editor-inactiveTab text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white transition"
        >
          <ArrowLeft className="w-4 h-4" />
        </Link>

        <div className="flex items-center space-x-2">
          <div className="w-7 h-7 rounded bg-blue-600 flex items-center justify-center text-white font-bold text-xs">
            <Code2 className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <span className="font-semibold text-sm text-gray-900 dark:text-gray-100 tracking-tight">
                {project?.name || 'PairMind Workspace'}
              </span>
              <span className="text-[11px] px-1.5 py-0.2 rounded uppercase font-mono font-bold bg-blue-50 text-blue-700 border border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800">
                {project?.language || 'python'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Center: Room Code & Save Status */}
      <div className="hidden md:flex items-center space-x-4">
        {room?.room_code && (
          <button
            onClick={handleCopyCode}
            title="Click to copy invitation room code"
            className="flex items-center space-x-1.5 px-2.5 py-1 rounded bg-editor-inactiveTab hover:bg-editor-border border border-editor-border text-xs text-gray-700 dark:text-gray-300 transition"
          >
            <span className="text-gray-500 dark:text-gray-400 font-mono">Room:</span>
            <span className="font-mono font-bold text-blue-600 dark:text-blue-400 tracking-wider">
              {room.room_code}
            </span>
            {copiedCode ? (
              <Check className="w-3.5 h-3.5 text-emerald-500 dark:text-emerald-400 ml-1" />
            ) : (
              <Copy className="w-3.5 h-3.5 text-gray-400 ml-1" />
            )}
          </button>
        )}

        <div className="flex items-center space-x-1.5 text-xs text-gray-500 dark:text-gray-400">
          {isSaving ? (
            <>
              <span className="w-2 h-2 rounded-full bg-amber-500 animate-ping"></span>
              <span>Saving changes...</span>
            </>
          ) : (
            <>
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 dark:text-emerald-400" />
              <span>All changes saved</span>
            </>
          )}
        </div>
      </div>

      {/* Right: Actions, Permissions & Profile */}
      <div className="flex items-center space-x-2 sm:space-x-2.5">
        {/* Module shortcuts */}
        {project?.id && (
          <div className="hidden lg:flex items-center space-x-1 mr-1">
            <Link
              to={`/projects/${project.id}/management`}
              className="px-2 py-1 rounded hover:bg-editor-inactiveTab text-gray-600 hover:text-gray-900 dark:text-gray-300 dark:hover:text-white transition flex items-center space-x-1 text-xs border border-transparent hover:border-editor-border"
              title="Project Tasks & Kanban"
            >
              <CheckSquare className="w-3.5 h-3.5 text-blue-500 dark:text-blue-400" />
              <span>Tasks</span>
            </Link>
            <Link
              to={`/projects/${project.id}/analytics`}
              className="px-2 py-1 rounded hover:bg-editor-inactiveTab text-gray-600 hover:text-gray-900 dark:text-gray-300 dark:hover:text-white transition flex items-center space-x-1 text-xs border border-transparent hover:border-editor-border"
              title="Team Analytics"
            >
              <BarChart2 className="w-3.5 h-3.5 text-emerald-500 dark:text-emerald-400" />
              <span>Analytics</span>
            </Link>
            <Link
              to={`/projects/${project.id}/docs`}
              className="px-2 py-1 rounded hover:bg-editor-inactiveTab text-gray-600 hover:text-gray-900 dark:text-gray-300 dark:hover:text-white transition flex items-center space-x-1 text-xs border border-transparent hover:border-editor-border"
              title="Documentation Generator"
            >
              <BookOpen className="w-3.5 h-3.5 text-sky-500 dark:text-sky-400" />
              <span>Docs</span>
            </Link>
            <Link
              to="/plugins"
              className="px-2 py-1 rounded hover:bg-editor-inactiveTab text-gray-600 hover:text-gray-900 dark:text-gray-300 dark:hover:text-white transition flex items-center space-x-1 text-xs border border-transparent hover:border-editor-border"
              title="Plugin & Extension System"
            >
              <Settings className="w-3.5 h-3.5 text-gray-600 dark:text-gray-400" />
              <span>Plugins</span>
            </Link>
          </div>
        )}

        {/* Role Badge */}
        <div className="flex items-center space-x-1 text-xs font-semibold">
          {myRole === 'OWNER' && (
            <span className="bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/60 border px-2 py-0.5 rounded flex items-center space-x-1">
              <ShieldCheck className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400" />
              <span>Owner</span>
            </span>
          )}
          {myRole === 'EDITOR' && (
            <span className="bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/60 border px-2 py-0.5 rounded flex items-center space-x-1">
              <Code2 className="w-3.5 h-3.5 text-emerald-500 dark:text-emerald-400" />
              <span>Editor</span>
            </span>
          )}
          {myRole === 'VIEWER' && (
            <span className="bg-slate-100 text-slate-800 border-slate-300 dark:bg-slate-900/60 dark:text-slate-300 dark:border-slate-700 border px-2 py-0.5 rounded flex items-center space-x-1">
              <Eye className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
              <span>Viewer (Read-Only)</span>
            </span>
          )}
        </div>

        {/* Manage Participants Button */}
        {canManage && (
          <button
            onClick={onOpenManageParticipants}
            className="flex items-center space-x-1.5 px-3 py-1.5 rounded bg-editor-inactiveTab hover:bg-editor-border text-xs font-medium text-gray-700 dark:text-gray-200 border border-editor-border transition"
            title="Manage participant roles and permissions"
          >
            <Users className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
            <span className="hidden sm:inline">Manage Participants</span>
            <span className="ml-1 px-1.5 py-0.2 rounded-full text-[10px] bg-blue-600 text-white font-bold">
              {activeParticipantsCount}{room?.max_participants ? `/${room.max_participants}` : ''}
            </span>
          </button>
        )}

        {/* Push to GitHub Button */}
        <button
          onClick={onOpenGitHubPush}
          disabled={!canPush}
          title={canPush ? 'Push project to GitHub' : 'You do not have permission to push to GitHub'}
          className={`flex items-center space-x-1.5 px-3 py-1.5 rounded text-xs font-medium border transition ${
            canPush
              ? 'bg-gray-900 text-white hover:bg-gray-800 border-gray-700 dark:bg-gray-800 dark:hover:bg-gray-700 dark:text-white dark:border-gray-600'
              : 'bg-gray-100 text-gray-400 border-gray-200 dark:bg-gray-800/50 dark:text-gray-500 dark:border-gray-700 cursor-not-allowed'
          }`}
        >
          <GitHubIcon className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Push to GitHub</span>
          {!canPush && <Lock className="w-3 h-3 ml-0.5 text-gray-400" />}
        </button>

        {/* Quick Theme Switcher (1-Click Toggle between Light and Dark) */}
        <button
          onClick={toggleTheme}
          title={`Switch to ${effectiveTheme === 'dark' ? 'Light' : 'Dark'} theme`}
          className="p-2 rounded hover:bg-editor-inactiveTab text-gray-600 hover:text-gray-900 dark:text-gray-300 dark:hover:text-white transition border border-transparent hover:border-editor-border flex items-center justify-center"
          aria-label="Toggle Theme"
        >
          {effectiveTheme === 'dark' ? (
            <Sun className="w-4 h-4 text-amber-400" />
          ) : (
            <Moon className="w-4 h-4 text-gray-700" />
          )}
        </button>

        <button
          onClick={handleLogout}
          title="Sign out"
          className="p-1.5 text-gray-500 hover:text-red-600 hover:bg-red-50 dark:text-gray-400 dark:hover:text-red-400 dark:hover:bg-editor-inactiveTab rounded transition"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
}
