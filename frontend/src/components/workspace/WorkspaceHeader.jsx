import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Code2, Users, Lock, CheckCircle2, Copy, Check,
  ArrowLeft, Settings, ShieldAlert, ShieldCheck, Eye, LogOut,
  CheckSquare, BarChart2, BookOpen
} from 'lucide-react';
import GitHubIcon from '../GitHubIcon';
import { removeAuthToken } from '../../services/api';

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
    <header className="h-14 bg-editor-sidebar border-b border-editor-border flex items-center justify-between px-4 text-gray-200 select-none z-30">
      {/* Left: Logo, Project Name, Language & Back */}
      <div className="flex items-center space-x-3">
        <Link
          to="/dashboard"
          title="Back to Dashboard"
          className="p-1.5 rounded hover:bg-editor-inactiveTab text-gray-400 hover:text-white transition"
        >
          <ArrowLeft className="w-4 h-4" />
        </Link>

        <div className="flex items-center space-x-2">
          <div className="w-7 h-7 rounded bg-indigo-600 flex items-center justify-center text-white font-bold text-xs">
            <Code2 className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <span className="font-semibold text-sm text-gray-100 tracking-tight">
                {project?.name || 'PairMind Workspace'}
              </span>
              <span className="text-[11px] px-1.5 py-0.2 rounded uppercase font-mono font-bold bg-indigo-900/60 text-indigo-300 border border-indigo-700">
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
            className="flex items-center space-x-1.5 px-2.5 py-1 rounded bg-editor-inactiveTab hover:bg-editor-border border border-editor-border text-xs text-gray-300 transition"
          >
            <span className="text-gray-400 font-mono">Room:</span>
            <span className="font-mono font-bold text-indigo-400 tracking-wider">
              {room.room_code}
            </span>
            {copiedCode ? (
              <Check className="w-3.5 h-3.5 text-emerald-400 ml-1" />
            ) : (
              <Copy className="w-3.5 h-3.5 text-gray-400 ml-1" />
            )}
          </button>
        )}

        <div className="flex items-center space-x-1.5 text-xs text-gray-400">
          {isSaving ? (
            <>
              <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping"></span>
              <span>Saving changes...</span>
            </>
          ) : (
            <>
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              <span>All changes saved</span>
            </>
          )}
        </div>
      </div>

      {/* Right: Actions, Permissions & Profile */}
      <div className="flex items-center space-x-2.5">
        {/* Module shortcuts */}
        {project?.id && (
          <div className="hidden lg:flex items-center space-x-1 mr-1">
            <Link
              to={`/projects/${project.id}/management`}
              className="px-2 py-1 rounded hover:bg-editor-inactiveTab text-gray-300 hover:text-white transition flex items-center space-x-1 text-xs border border-transparent hover:border-editor-border"
              title="Project Tasks & Kanban"
            >
              <CheckSquare className="w-3.5 h-3.5 text-blue-400" />
              <span>Tasks</span>
            </Link>
            <Link
              to={`/projects/${project.id}/analytics`}
              className="px-2 py-1 rounded hover:bg-editor-inactiveTab text-gray-300 hover:text-white transition flex items-center space-x-1 text-xs border border-transparent hover:border-editor-border"
              title="Team Analytics"
            >
              <BarChart2 className="w-3.5 h-3.5 text-emerald-400" />
              <span>Analytics</span>
            </Link>
            <Link
              to={`/projects/${project.id}/docs`}
              className="px-2 py-1 rounded hover:bg-editor-inactiveTab text-gray-300 hover:text-white transition flex items-center space-x-1 text-xs border border-transparent hover:border-editor-border"
              title="Documentation Generator"
            >
              <BookOpen className="w-3.5 h-3.5 text-purple-400" />
              <span>Docs</span>
            </Link>
            <Link
              to="/plugins"
              className="px-2 py-1 rounded hover:bg-editor-inactiveTab text-gray-300 hover:text-white transition flex items-center space-x-1 text-xs border border-transparent hover:border-editor-border"
              title="Plugin & Extension System"
            >
              <Settings className="w-3.5 h-3.5 text-indigo-400" />
              <span>Plugins</span>
            </Link>
          </div>
        )}

        {/* Role Badge */}
        <div className="flex items-center space-x-1 px-2.5 py-1 rounded text-xs font-semibold border">
          {myRole === 'OWNER' && (
            <span className="bg-amber-950/40 text-amber-300 border-amber-800/60 px-2 py-0.5 rounded flex items-center space-x-1">
              <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
              <span>Owner</span>
            </span>
          )}
          {myRole === 'EDITOR' && (
            <span className="bg-emerald-950/40 text-emerald-300 border-emerald-800/60 px-2 py-0.5 rounded flex items-center space-x-1">
              <Code2 className="w-3.5 h-3.5 text-emerald-400" />
              <span>Editor</span>
            </span>
          )}
          {myRole === 'VIEWER' && (
            <span className="bg-purple-950/40 text-purple-300 border-purple-800/60 px-2 py-0.5 rounded flex items-center space-x-1">
              <Eye className="w-3.5 h-3.5 text-purple-400" />
              <span>Viewer (Read-Only)</span>
            </span>
          )}
        </div>

        {/* Manage Participants Button */}
        {canManage && (
          <button
            onClick={onOpenManageParticipants}
            className="flex items-center space-x-1.5 px-3 py-1.5 rounded bg-editor-inactiveTab hover:bg-editor-border text-xs font-medium text-gray-200 border border-editor-border transition"
            title="Manage participant roles and permissions"
          >
            <Users className="w-3.5 h-3.5 text-indigo-400" />
            <span className="hidden sm:inline">Manage Participants</span>
            <span className="ml-1 px-1.5 py-0.2 rounded-full text-[10px] bg-indigo-600 text-white font-bold">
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
              ? 'bg-gray-800 hover:bg-gray-700 text-white border-gray-600'
              : 'bg-gray-800/50 text-gray-500 border-gray-700 cursor-not-allowed'
          }`}
        >
          <GitHubIcon className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Push to GitHub</span>
          {!canPush && <Lock className="w-3 h-3 ml-0.5 text-gray-500" />}
        </button>

        <button
          onClick={handleLogout}
          title="Sign out"
          className="p-1.5 text-gray-400 hover:text-red-400 hover:bg-editor-inactiveTab rounded transition"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
}
